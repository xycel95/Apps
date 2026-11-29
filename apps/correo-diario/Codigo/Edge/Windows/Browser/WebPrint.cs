using System.Security.Cryptography;
using System.Text.Json;
using System.Text.RegularExpressions;
using Microsoft.Win32;
using UglyToad.PdfPig;
using UglyToad.PdfPig.DocumentLayoutAnalysis.TextExtractor;

namespace CorreoDiario.EdgeApp;

internal sealed partial class OutlookSelection
{
    private sealed record PrintSheet(string Text,int Images,string Language,string[] Body,string? CardDate,
        string? CardSender,bool UniqueCard,string[]? NativeRuns,string? Prelude,int Controls,int ReaderImages,
        bool BodyImagesConfirmed,bool CanRestoreImages);
    private sealed record PrintHeader(string Subject,string Address,DateTime Time,bool NeedsBody);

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

    // Ignore line wrapping and directional marks; keep punctuation, signs, numbers and accents.
    private static string PrintText(string value) => Regex.Replace(LayoutText(value.Normalize(System.Text.NormalizationForm.FormKC))
        .Replace("\u00ad","").Replace("\uFE0F","").Replace("\uFE0E",""),@"[\s\p{Co}]","").ToLowerInvariant();

    private static readonly Regex BodyTokens=new(
        @"[+\-\u2212]?\p{Nd}+(?:[.,]\p{Nd}+)*|[\p{L}\p{M}]+|[^\s\p{Co}]",
        RegexOptions.CultureInvariant);

    private static string SearchTokens(string value)
    {
        string text=LayoutText(value.Normalize(System.Text.NormalizationForm.FormKC)).Replace("\u00ad","")
            .Replace("\uFE0F","").Replace("\uFE0E","").ToLowerInvariant();
        return string.Join(" ",BodyTokens.Matches(text).Select(m=>m.Value));
    }

    private static int MatchedRuns(IEnumerable<string> runs,string text)
    {
        // Match whole tokens. A line ending in 47 cannot confirm 471, -47 or 47,50.
        string target=" "+SearchTokens(text)+" ";
        int cursor=0,matched=0;
        foreach(string run in runs)
        {
            string value=SearchTokens(run);
            if(value.Length==0) continue;
            int at=target.IndexOf(" "+value+" ",cursor,StringComparison.Ordinal);
            if(at<0) break;
            cursor=at+1+value.Length;
            matched++;
        }
        return matched;
    }

    private static PrintHeader ReadPrintHeader(PrintSheet sheet,string selected,WebFile[] files,DiagnosticLog? log=null,bool allowRecovery=false)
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
        var cardTime=string.IsNullOrWhiteSpace(sheet.CardDate)?null:MessageTime(sheet.CardDate,language);
        if(cardTime is DateTime when && (time.Date!=when.Date || time.Hour!=when.Hour || time.Minute!=when.Minute))
            throw Fault("impresion-fecha");
        bool independentIdentity=sheet.UniqueCard && cardTime.HasValue && !string.IsNullOrWhiteSpace(sheet.CardSender) &&
            (PrintText(sheet.CardSender)==PrintText(sender.Name??"") || LayoutText(sheet.CardSender).Equals(sender.Address,StringComparison.OrdinalIgnoreCase));
        string rest=LayoutText(text[match.Length..]);
        var runs=sheet.Body.Where(t=>PrintText(t).Length>0).ToArray();
        var native=sheet.NativeRuns?.Where(t=>PrintText(t).Length>0).ToArray();
        // Trust the boundary only when it also describes this exact native outer header.
        bool structured=native!=null && !string.IsNullOrWhiteSpace(sheet.Prelude) &&
            PrintText(text).StartsWith(PrintText(sheet.Prelude),StringComparison.Ordinal) &&
            PrintText(sheet.Prelude).StartsWith(PrintText(match.Value),StringComparison.Ordinal);
        string printed=structured?string.Join(" ",native!):rest;
        int matched=MatchedRuns(runs,printed);
        bool imageOrEmpty=structured && independentIdentity && (sheet.ReaderImages>0 && sheet.BodyImagesConfirmed ||
            sheet.ReaderImages==0 && native!.Length==0 && files.Length>0);
        bool needsBody=false;
        if(matched!=runs.Length || runs.Length==0 && !imageOrEmpty)
        {
            log?.Event("Comparar cuerpo impreso",$"bloques del panel {matched}/{runs.Length} · bloques de la hoja {native?.Length.ToString()??"sin delimitar"} · controles de lectura {sheet.Controls} · remitente y minuto confirmados {(independentIdentity?"sí":"no")} · imágenes del cuerpo {sheet.ReaderImages}");
            // The native print omitted whole visible paragraphs. Only use the complete
            // card if its separate sender and timestamp prove its identity and every
            // printed paragraph and picture is represented in the card we will use.
            needsBody=allowRecovery && structured && independentIdentity && sheet.CanRestoreImages &&
                native!.Length>0 && PrintText(printed).Length>=12 && MatchedRuns(native,string.Join(" ",runs))==native.Length;
            if(!needsBody) throw Fault("impresion-cuerpo");
        }
        string front;
        if(structured) front=sheet.Prelude!;
        else
        {
            int end=rest.Length;
            foreach(string run in runs)
            {
                var words=LayoutText(run).Split(' ',StringSplitOptions.RemoveEmptyEntries);
                int at=rest.IndexOf(string.Join(" ",words.Take(5)),StringComparison.OrdinalIgnoreCase);
                if(at>=0) {end=at;break;}
            }
            front=rest[..end];
        }
        var list=Regex.Match(front,@"(?:^|\s)(?<n>\d+)\s+(?:archivos? adjuntos?|datos? adjuntos?|attachments?)\b(?:\s*\([^()]{1,48}\))?\s*[:;]?\s*(?<names>.*)$",RegexOptions.IgnoreCase);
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
        return new(subject,sender.Address,time,needsBody);
    }

    private Task<PrintSheet> WaitForSheet(string token,CancellationToken ct) => Wait(async ()=>
    {
        var data=await Run("sheet-result",new {token},ct);
        return data.ValueKind==JsonValueKind.Object?data.Deserialize<PrintSheet>(Json):null;
    },"impresion-hoja",12,ct);

    private static string? PrintedPdfError(byte[] bytes,PrintSheet sheet,DiagnosticLog log)
    {
        using var pdf=PdfDocument.Open(bytes);
        var pages=pdf.GetPages().ToArray();
        var expected=Normalize(sheet.Text);
        if(pages.Length==0 || expected.Length==0) return "pdf-texto";
        string drawn=Normalize(string.Concat(pages.Select(p=>p.Text)));
        if(drawn!=expected && Normalize(string.Concat(pages.Select(p=>ContentOrderTextExtractor.GetText(p))))!=expected)
        {
            log.Event("Comprobar PDF impreso",$"texto de la hoja {expected.Length} · texto del PDF {drawn.Length} · páginas {pages.Length}");
            return "pdf-texto";
        }
        int images=pages.Sum(p=>p.NumberOfImages);
        if(images>=sheet.Images) return null;
        log.Event("Comprobar PDF impreso",$"imágenes visibles distintas {sheet.Images} · imágenes en PDF {images}");
        return "pdf-imagen";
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
            await Run("sheet-arm",new {token,names=files.Select(f=>f.Name).ToArray()},ct);
            await edge.Click(ElementId(action.GetProperty("element")),ct);
            menuOpen=false;
            var sheet=await WaitForSheet(token,ct);
            header=ReadPrintHeader(sheet,selected,files,log,true);
            if(header.NeedsBody)
            {
                if(!(await Run("sheet-complete-body",args,ct)).GetBoolean()) throw Fault("impresion-cuerpo");
                var complete=await WaitForSheet(token,ct);
                var checkedHeader=ReadPrintHeader(complete,selected,files,log);
                if(checkedHeader!=header with {NeedsBody=false} || !sheet.Body.SequenceEqual(complete.Body) ||
                    !complete.BodyImagesConfirmed || !complete.CanRestoreImages) throw Fault("impresion-identidad");
                sheet=complete;
                log.Event("Completar hoja de Outlook","cabecera confirmada y cuerpo completo de la tarjeta comprobado");
            }
            var bytes=await edge.Pdf(ct);
            var problem=PrintedPdfError(bytes,sheet,log);
            if(problem=="pdf-texto" && (await Run("sheet-numbers",args,ct)).GetInt32()>0)
            {
                var numbered=await WaitForSheet(token,ct);
                if(!sheet.Body.SequenceEqual(numbered.Body) || sheet.Images!=numbered.Images) throw Fault("impresion-identidad");
                problem=PrintedPdfError(bytes,numbered,log);
                if(problem==null) log.Event("Comprobar PDF impreso","numeración de listas confirmada en el PDF original");
                sheet=numbered;
            }
            if(problem!=null)
            {
                if(!(await Run("sheet-flow",args,ct)).GetBoolean()) throw Fault(problem);
                var reflowed=await WaitForSheet(token,ct);
                if(PrintText(reflowed.Text)!=PrintText(sheet.Text) || reflowed.Images!=sheet.Images ||
                    !sheet.Body.SequenceEqual(reflowed.Body)) throw Fault(problem);
                bytes=await edge.Pdf(ct);
                if(PrintedPdfError(bytes,reflowed,log) is string reason) throw Fault(reason);
                log.Event("Comprobar PDF impreso","contenido completo comprobado al ajustar la disposición a la página");
            }
            string path=Path.Combine(staging,"Correo.pdf");
            await File.WriteAllBytesAsync(path,bytes,ct);
            if(Convert.ToHexString(SHA256.HashData(bytes))!=MailReader.FileHash(path).ToUpperInvariant())
                throw new IOException("La copia del PDF no coincide.");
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
