using System.Security.Cryptography;
using System.Text.Json;
using System.Text.RegularExpressions;
using Microsoft.Win32;
using UglyToad.PdfPig;
using UglyToad.PdfPig.DocumentLayoutAnalysis.TextExtractor;

namespace CorreoDiario.EdgeApp;

internal sealed partial class OutlookSelection
{
    private sealed record PrintSheet(string Text,int Images,string Language,string[] Body,string? CardDate);
    private sealed record PrintHeader(string Subject,string Address,DateTime Time);

    private static void CheckPdfPolicy()
    {
        foreach(var hive in new[]{RegistryHive.LocalMachine,RegistryHive.CurrentUser})
        foreach(var view in new[]{RegistryView.Registry64,RegistryView.Registry32})
        {
            using var root=RegistryKey.OpenBaseKey(hive,view);
            using var policy=root.OpenSubKey(@"SOFTWARE\Policies\Microsoft\Edge");
            if(policy?.GetValue("PrintingEnabled") is 0) throw Fault("impresion-bloqueada");
            using var denied=policy?.OpenSubKey("PrinterTypeDenyList");
            if(denied!=null && denied.GetValueNames().Any(k=>string.Equals(denied.GetValue(k) as string,"pdf",StringComparison.OrdinalIgnoreCase)))
                throw Fault("impresion-bloqueada");
        }
    }

    private async Task<JsonElement> PrintMenu(string token,CancellationToken ct)
    {
        var args=new {token};
        var menu=await Run("sheet-menu",args,ct);
        await edge.Click(ElementId(menu),ct);
        var result=await Wait(async ()=>
        {
            var item=await Run("sheet-action",args,ct);
            return item.ValueKind==JsonValueKind.Object?item.GetRawText():null;
        },"impresion-hoja",4,ct);
        return JsonSerializer.Deserialize<JsonElement>(result);
    }

    private async Task ClearSheet(string token,bool menuOpen)
    {
        using var timeout=new CancellationTokenSource(TimeSpan.FromSeconds(4));
        try { if(menuOpen && !edge.Invalid) await edge.Escape(timeout.Token); }
        finally { if(!edge.Invalid) await Run("sheet-clear",new {token},timeout.Token); }
    }

    private async Task<bool> HasPrintCommand(CancellationToken ct)
    {
        // This is Outlook's own per-message toolbar. Open it once, when printing
        // this member. Opening and escaping it here needlessly changes the pane.
        if((await Run("sheet-native-toolbar",new {},ct)).ValueKind==JsonValueKind.True) return true;
        string token=Guid.NewGuid().ToString("N");
        try
        {
            bool offered=(await PrintMenu(token,ct)).GetProperty("offered").GetBoolean();
            batchLog?.Event("Reconocer impresión",offered?"menú del mensaje con Imprimir":"menú del mensaje sin Imprimir");
            return offered;
        }
        finally { await ClearSheet(token,true); }
    }

    private static PrintHeader ReadPrintHeader(PrintSheet sheet,string selected,WebFile[] files)
    {
        // Outlook's own header precedes the body. A second From/Date in a quoted reply is never a source.
        string text=LayoutText(sheet.Text);
        const string prefixes=@"(?:(?:re|rv|fw|fwd)\s*:\s*)*";
        string expected=Regex.Replace(LayoutText(selected),"^"+prefixes,"",RegexOptions.IgnoreCase);
        if(expected.Length is 0 or >998) throw Fault("impresion-asunto");
        // Match the entire known subject first. A subject such as "Solicitud de guardias"
        // is not a From field. When labels have their own lines also check the real boundary.
        var match=Regex.Match(text,@"^(?:Outlook\s+)?(?<subject>"+prefixes+Regex.Escape(expected)+@")\s+(?:Desde|De|From)\s*:?\s+(?<from>.{1,360}?)\s+(?<dateLabel>Fecha|Date|Sent)\s*:?\s+(?<date>.{5,115}?)\s+(?:Para|To|CC|CCO|BCC)\s*:?\s+",RegexOptions.IgnoreCase|RegexOptions.CultureInvariant);
        if(!match.Success) throw Fault("impresion-asunto");
        string subject=match.Groups["subject"].Value;
        var dateLine=Regex.Match(sheet.Text,@"\n[\t \u00a0]*(?:Fecha|Date|Sent)\b(?=[\t :\r\n])",RegexOptions.IgnoreCase);
        if(dateLine.Success)
        {
            var fromLines=Regex.Matches(sheet.Text[..dateLine.Index],@"\n[\t \u00a0]*(?:Desde|De|From)\b(?=[\t :\r\n])",RegexOptions.IgnoreCase);
            if(fromLines.Count>0 && !fromLines.Any(line=>
            {
                string prefix=LayoutText(sheet.Text[..line.Index]);
                return prefix.Equals(subject,StringComparison.OrdinalIgnoreCase) || prefix.Equals("Outlook "+subject,StringComparison.OrdinalIgnoreCase);
            })) throw Fault("impresion-asunto");
        }
        string from=match.Groups["from"].Value;
        var addresses=Regex.Matches(from,@"[\p{L}0-9_.+!%'-]+@[\p{L}0-9.-]+\.[\p{L}]{2,}").Select(m=>m.Value).Distinct(StringComparer.OrdinalIgnoreCase).ToArray();
        if(addresses.Length!=1 || !MimeKit.MailboxAddress.TryParse(from,out var sender) ||
            !string.Equals(sender.Address,addresses[0],StringComparison.OrdinalIgnoreCase)) throw Fault("impresion-cabecera");
        var language=match.Groups["dateLabel"].Value.Equals("Fecha",StringComparison.OrdinalIgnoreCase)?"es-ES":sheet.Language;
        var time=MessageTime(match.Groups["date"].Value,language) ?? throw Fault("fecha-del-correo");
        if(!string.IsNullOrWhiteSpace(sheet.CardDate) && MessageTime(sheet.CardDate,language) is DateTime cardTime &&
            (time.Date!=cardTime.Date || time.Hour!=cardTime.Hour || time.Minute!=cardTime.Minute)) throw Fault("impresion-fecha");
        string rest=LayoutText(text[match.Length..]);
        int headerEnd=rest.Length;
        var bodySeen=false;
        foreach(var part in sheet.Body.Select(LayoutText).Where(x=>x.Length>0))
        {
            // HTML tables and changing line wraps can separate words differently.
            if(!Normalize(rest).Contains(Normalize(part),StringComparison.Ordinal)) throw Fault("impresion-cuerpo");
            int index=rest.IndexOf(part,StringComparison.OrdinalIgnoreCase);
            if(index<0)
            {
                var words=part.Split(' ',StringSplitOptions.RemoveEmptyEntries);
                string prefix=string.Join(" ",words.Take(5));
                index=rest.IndexOf(prefix,StringComparison.OrdinalIgnoreCase);
            }
            if(index>=0) headerEnd=Math.Min(headerEnd,index);
            bodySeen=true;
        }
        if(!bodySeen) throw Fault("impresion-cuerpo");
        var list=Regex.Match(rest[..headerEnd],@"(?:^|\s)(?<n>\d+)\s+(?:archivos? adjuntos?|datos? adjuntos?|attachments?)\b(?:\s*\([^()]{1,48}\))?\s*[:;]?\s*(?<names>.*)$",RegexOptions.IgnoreCase);
        if(!list.Success && files.Length!=0 || list.Success && (!int.TryParse(list.Groups["n"].Value,out int count) || count!=files.Length))
            throw Fault("impresion-adjuntos");
        if(list.Success && files.Length>0)
        {
            string names=list.Groups["names"].Value.Trim().TrimEnd(';').Trim();
            var remaining=files.Select(f=>LayoutText(f.Name)).ToList();
            // Outlook separates file names with semicolons; match whole names, including literal semicolons.
            while(remaining.Count>0)
            {
                string? found=remaining.OrderByDescending(n=>n.Length).FirstOrDefault(n=>
                    names.Equals(n,StringComparison.OrdinalIgnoreCase) || names.StartsWith(n+";",StringComparison.OrdinalIgnoreCase));
                if(found==null) throw Fault("impresion-adjuntos");
                names=names[found.Length..].TrimStart(';').Trim();remaining.Remove(found);
            }
            if(names.Length>0) throw Fault("impresion-adjuntos");
        }
        return new(subject,sender.Address,time);
    }

    private async Task<(string Folder,int Files)> ExportPrinted(string staging,string batch,WebRow row,DiagnosticLog log,CancellationToken ct)
    {
        string token=Guid.NewGuid().ToString("N");
        var args=new {token};
        var rowArgs=new {token=batch,row.Key,row.ParentKey};
        var selected=(await Run("rows-print-current",rowArgs,ct)).GetString() ?? throw Fault("impresion-identidad");
        var files=(await Run("sheet-files",new {bindFiles=true},ct)).Deserialize<WebFile[]>(Json)!;
        if(files.Any(f=>string.IsNullOrWhiteSpace(f.Name))) throw Fault("nombre-adjunto");
        PrintHeader header;
        bool menuOpen=true;
        try
        {
            var action=await PrintMenu(token,ct);
            log.Event("Reconocer impresión",action.GetProperty("offered").GetBoolean()?"menú del mensaje con Imprimir":"menú del mensaje sin Imprimir");
            if(!action.GetProperty("offered").GetBoolean()) throw Fault("impresion-bloqueada");
            await Run("sheet-arm",args,ct);
            await edge.Click(ElementId(action.GetProperty("element")),ct);
            menuOpen=false;
            var sheet=await Wait(async ()=>
            {
                var data=await Run("sheet-result",args,ct);
                return data.ValueKind==JsonValueKind.Object?data.Deserialize<PrintSheet>(Json):null;
            },"impresion-hoja",12,ct);
            header=ReadPrintHeader(sheet,selected,files);
            string path=Path.Combine(staging,"Correo.pdf");
            var bytes=await edge.Pdf(ct);
            await File.WriteAllBytesAsync(path,bytes,ct);
            if(Convert.ToHexString(SHA256.HashData(bytes))!=MailReader.FileHash(path).ToUpperInvariant()) throw new IOException("La copia del PDF no coincide.");
            using var pdf=PdfDocument.Open(path);
            var pages=pdf.GetPages().ToArray();
            var text=Normalize(sheet.Text);
            if(!pages.Any() || string.IsNullOrEmpty(text) || Normalize(string.Concat(pages.Select(p=>p.Text)))!=text &&
                Normalize(string.Concat(pages.Select(p=>ContentOrderTextExtractor.GetText(p))))!=text) throw Fault("pdf-texto");
            if(sheet.Images>pages.Sum(p=>p.NumberOfImages)) throw Fault("pdf-imagen");
        }
        finally { await ClearSheet(token,menuOpen); }
        for(int i=0;i<files.Length;i++) await SaveFile(files[i],i,false,staging,ct);
        if((await Run("rows-print-current",rowArgs,ct)).GetString()!=selected) throw Fault("impresion-identidad");
        var after=(await Run("sheet-files",new {bindFiles=false},ct)).Deserialize<WebFile[]>(Json)!;
        WebMessage Check(WebFile[] f)=>new("",[],"",f,0);
        if(Difference(Check(files),Check(after))!=null) throw Fault("cambio-adjunto");
        log.Event("Comprobar hoja de Outlook",$"PDF y cabecera comprobados · adjuntos {files.Length}");
        return (MessageFolders.Name(header.Time,header.Address,header.Subject),files.Length);
    }
}
