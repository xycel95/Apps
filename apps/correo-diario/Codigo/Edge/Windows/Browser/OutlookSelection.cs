using System.Diagnostics;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using UglyToad.PdfPig;
using UglyToad.PdfPig.DocumentLayoutAnalysis.TextExtractor;

namespace CorreoDiario.EdgeApp;

internal sealed record WebState(string Kind, int Count, string[] Keys)
{
    internal WebRow[] Rows { get; init; } = [];
}
internal sealed record WebFile(string Name, string Key, bool Mail,string Id,string Size,string Binding);
internal sealed record WebMessage(string Title, string[] Headers, string Body, WebFile[] Files, int Images);
internal sealed record WebResult(string Folder, int Total, int Saved, int Attachments, bool Cancelled, string? Problem, int UnresolvedGroups, string[] Pending);

internal sealed partial class OutlookSelection(EdgeSession session)
{
    private readonly EdgeSession edge = session;
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);
    private static readonly string Page = LoadScript("OutlookPage.js") + "\n" + LoadScript("OutlookRows.js") + "\n" + LoadScript("OutlookReading.js") + "\n" + LoadScript("OutlookControls.js") + "\n" + LoadScript("OutlookPrint.js") + "\n" + LoadScript("PrintContent.js");
    private int expectedDraft;
    private string? paneMember;
    private string? fileToken;
    private sealed record OfficialHeader(string Token,string Title,string Sender,string DateText,string To,string Cc,DateTime LocalTime);
    private OfficialHeader? nativeProof;
    private DiagnosticLog? batchLog;
    private string origin = "";

    private static string LoadScript(string name)
    {
        using var resource = typeof(OutlookSelection).Assembly.GetManifestResourceStream("CorreoDiario." + name)!;
        using var reader = new StreamReader(resource);
        return reader.ReadToEnd();
    }

    private static WebExportException Fault(string code) => new(code, code switch
    {
        "fuera-del-correo" or "origen" => "Abre tu buzón en la ventana de exportación de Edge.",
        "reenviar" => "Outlook no muestra una acción única de Reenviar. Pulsa Reenviar en esa ventana y deja abierto el borrador con los mensajes adjuntos.",
        "cambio-seleccion" or "cambio-lote" => "La selección o el borrador ha cambiado. Comprueba los correos en la ventana de exportación.",
        "cantidad" => "La cantidad de correos que entregó Outlook no coincide con la selección. Consulta los dos contadores en el diagnóstico.",
        "borrador-vacío" => "Outlook abrió un borrador sin correos adjuntos. Vuelve a la pestaña de conversaciones seleccionadas que aparece al pie de Outlook.",
        "lista-cambiada" or "fila-cambiada" or "fila-ambigua" => "La lista de la carpeta cambió o contiene filas que no se pueden distinguir. Revisa la selección en Outlook.",
        "fila-ausente" => "Outlook ya no muestra esta fila en la carpeta.",
        "panel-regiones-ambiguas" => "Outlook muestra zonas de lectura que no se han podido atribuir a un solo correo.",
        "direccion-del-remitente" => "La cabecera y la ficha del remitente no muestran una dirección verificable.",
        "fecha-del-correo" => "La cabecera no muestra una fecha con hora inequívoca.",
        "descarga-bloqueada" or "descarga-ambigua" => "El menú del adjunto no tiene una descarga local habilitada e inequívoca.",
        "cambio-hilo" => "Las tarjetas de la conversación cambiaron durante la lectura.",
        "hilo-sin-desglose" or "panel-hilo-incompleto" or "panel-varios-cuerpos" => "Outlook no mostró todos los mensajes del hilo por separado. Puedes reintentar esos correos en la vista por mensajes.",
        "panel-cuerpo-sin-identificar" => "Se abrió la fila, pero no se pudo identificar el cuerpo del mensaje.",
        "panel-cabecera-sin-identificar" => "Se identificó el cuerpo, pero no se pudo verificar su cabecera.",
        "panel-asunto-distinto" or "panel-identidad-distinta" => "El mensaje mostrado no coincide con la fila elegida.",
        "panel-anterior" or "panel-cargando" => "Outlook conservó el panel anterior o dejó el mensaje en carga.",
        "panel-fila-fuera-de-vista" or "panel-fila-sin-marca-activa" or "panel-seleccion-multiple" => "Outlook no confirmó cuál era la fila abierta.",
        "seleccion" => "Marca varios correos en la ventana de exportación de Edge o abre un único mensaje completo.",
        "borrador" => "El borrador debe contener la selección como elementos de Outlook. Vuelve a la carpeta, marca los correos y pulsa Exportar selección web.",
        "vista-abierta" => "Cierra la vista previa del adjunto hasta ver las tarjetas del borrador y vuelve a exportar.",
        "imagen" => "Hay una imagen que Outlook aún no ha cargado en el cuerpo del mensaje.",
        "cuerpo-incrustado" => "El cuerpo contiene un documento incrustado que no se puede verificar en el PDF.",
        "protegido" => "Outlook indica que el mensaje tiene restricciones.",
        "descarga" => "Outlook no ofrece Descargar para este adjunto. Puede ser un vínculo o un archivo protegido.",
        "descarga-incierta" => "Edge no ha entregado el adjunto identificable en la carpeta temporal. Comprueba la configuración de descargas del equipo.",
        "adjunto-correo" => "El propio mensaje contiene otro correo adjunto que requiere revisión.",
        "impresion-bloqueada" => "La impresión a PDF está deshabilitada en Outlook o en la configuración de Edge.",
        "impresion-hoja" or "impresion-origen" => "Outlook no entregó una hoja de impresión identificable para este mensaje.",
        "impresion-identidad" or "impresion-cabecera" => "La hoja impresa no confirma el asunto, la dirección o la fecha del mensaje seleccionado.",
        "impresion-asunto" => "El asunto de la hoja de Outlook difiere de la fila seleccionada.",
        "impresion-cuerpo" => "El texto completo del mensaje no se pudo confirmar en la hoja de Outlook.",
        "impresion-fecha" => "La fecha del mensaje abierto difiere de la que imprime Outlook.",
        "impresion-hilo" => "Outlook cambió la conversación y no se pudo confirmar qué mensaje estaba abierto.",
        "impresion-adjuntos" => "Los nombres o el número de adjuntos de la hoja impresa no coinciden con los del mensaje.",
        "impresion-imagen" or "impresion-contenido" or "impresion-tamano" => "Edge no pudo reproducir íntegramente la hoja de Outlook.",
        "pdf-texto" => "El texto extraído del PDF no coincide con el mensaje mostrado por Outlook.",
        "pdf-imagen" => "El PDF no contiene todas las imágenes que muestra Outlook.",
        "cambio-mensaje" => "La vista del mensaje cambió durante la exportación.",
        "cerrar-vista" => "Outlook no ha cerrado la vista previa. Abre el borrador antes de volver a intentarlo.",
        "preview" or "acciones-correo" => "Outlook no ofrece la vista previa del correo seleccionado.",
        "lista-adjuntos" or "nombre-adjunto" or "acciones-adjunto" or "cambio-adjunto" => "No se ha podido identificar la lista completa de adjuntos de este correo.",
        _ => "La vista de Outlook no permite comprobar el mensaje. Copia el diagnóstico para identificar la fase."
    });

    private async Task<JsonElement> Run(string operation, object args, CancellationToken ct)
    {
        var result = await edge.Evaluate(Page, [origin, operation, args, (object?)activeRow ?? new {}, (object?)paneMember ?? "",fileToken ?? "",(object?)nativeProof ?? false], ct);
        if (result.ValueKind == JsonValueKind.Object && result.TryGetProperty("error", out var code)) throw Fault(code.GetString()!);
        return result;
    }
    internal async Task<(int Visible,int Marked,int? Total)> InspectWebSelection(CancellationToken ct)
    {
        var url=await edge.Current(ct);
        var reply=await edge.Evaluate(Page,[url.IsFile?"null":url.GetLeftPart(UriPartial.Authority),"selection-summary",new {},new {},"","",""],ct);
        if(!reply.TryGetProperty("visible",out var visible)) throw Fault("seleccion");
        int total=reply.GetProperty("total").GetInt32(), marked=reply.GetProperty("marked").GetInt32();
        return (visible.GetInt32(),marked,total>0?total:marked==1?1:null);
    }
    internal Task InspectOpenPanel(DiagnosticLog log,CancellationToken ct) =>
        RecordPanel("lectura directa",Guid.NewGuid().ToString("N"),log,ct,true);

    private async Task RecordPanel(string reason,string token,DiagnosticLog log,CancellationToken ct,bool current=false)
    {
        try
        {
            JsonElement p;
            if(current)
            {
                var url=await edge.Current(ct);
                p=await edge.Evaluate(Page,[url.IsFile?"null":url.GetLeftPart(UriPartial.Authority),"probe-panel",new {token},new {},""],ct);
            }
            else p=await Run("probe-panel",new {token},ct);
            string N(string field)=>p.GetProperty(field).GetInt32().ToString();
            string B(string field)=>p.GetProperty(field).GetBoolean()?"sí":"no";
            log.Event(current?"Panel abierto ahora":"Estructura del panel",reason+" · cuerpos "+N("bodies")+" · documentos "+N("documents")+
                " · tarjetas "+N("groups")+" · cabeceras propias "+N("ownHeaders")+" · identidades "+N("withIds")+
                " · secciones citadas "+N("quoted")+" · plegadas "+N("closed")+" · cantidad anunciada "+N("expected")+
                " · secciones unidas "+N("joined")+" · vínculo de cita "+p.GetProperty("quoteReason").GetString()+
                " · identidades de mensaje "+N("nativeIds")+" · cuerpos inactivos "+N("inactive")+" · partes del mismo cuerpo "+N("sections")+
                " · cabeceras externas "+N("sharedHeaders")+" · disposición "+p.GetProperty("shape").GetString()+
                " · panel delimitado "+B("scope")+" · desglose "+p.GetProperty("reason").GetString()+
                " · marca Para "+B("recipient")+" · campos De "+N("nativeSenders")+" · controles de remitente "+N("senderControls")+
                " · dirección visible "+B("address")+" · fecha visible "+B("date")+
                " · menús de mensaje "+N("printMenus")+" · asunto para imprimir "+p.GetProperty("printSubject").GetString()+
                " · árbol de controles "+p.GetProperty("structure").GetString());
        }
        catch(Exception) when(!ct.IsCancellationRequested) { log.Event(current?"Panel abierto ahora":"Estructura del panel","medición no disponible"); }
    }
    private async Task<WebState> State(CancellationToken ct) => (await Run("state",new {},ct)).Deserialize<WebState>(Json)!;
    private static async Task<T> Wait<T>(Func<Task<T?>> get, string failure, int seconds, CancellationToken ct) where T : class
    {
        var watch = Stopwatch.StartNew();
        do
        {
            ct.ThrowIfCancellationRequested();
            var value = await get();
            if (value != null) return value;
            await Task.Delay(160, ct);
        } while (watch.Elapsed < TimeSpan.FromSeconds(seconds));
        throw Fault(failure);
    }
    private async Task Click(string task, object args, string failure, CancellationToken ct)
    {
        var element = await Wait(async () =>
        {
            var value = await Run(task, args, ct);
            return value.ValueKind == JsonValueKind.Object && value.TryGetProperty("element-6066-11e4-a52e-4f735466cecf", out var id) ? id.GetString() : null;
        },failure,6,ct);
        await edge.Click(element,ct);
    }

    private async Task<WebState> Prepare(string token, Action<string,string> log, IProgress<string> progress, CancellationToken ct)
    {
        var url = await edge.Current(ct);
        origin = url.IsFile ? "null" : url.GetLeftPart(UriPartial.Authority);
        var state = await State(ct);
        log("Reconocer vista de Outlook",$"vista {state.Kind} · contador {state.Count} · tarjetas {state.Keys.Length}");
        if (state.Kind is "selection" or "draft" or "single" or "open-row") edge.SendToBackground(ct);
        if (state.Kind=="open-row")
        {
            var current=await Run("rows-current",new {token},ct);
            if(!current.GetProperty("available").GetBoolean()) throw Fault("panel-regiones-ambiguas");
            selectionUntouched=false;
            expectedDraft=0;
            return state with {Kind="rows",Count=1,Rows=[current.GetProperty("row").Deserialize<WebRow>(Json)!]};
        }
        if (state.Kind == "selection")
        {
            var rows = await ReadSelectedRows(token,state.Count,log,progress,ct);
            if (rows != null)
            {
                expectedDraft=0;
                return state with { Kind="rows", Rows=rows };
            }
            expectedDraft = state.Count;
            log("Preparar selección web", $"selección de Outlook {expectedDraft} · lectura mediante borrador");
            await Click("forward",new { count=expectedDraft },"reenviar",ct);
            state=await AwaitDraft(log,progress,ct);
        }
        if (state.Kind == "draft")
        {
            log("Leer lote web",$"elementos de Outlook {state.Count} · esperados {(expectedDraft>0?expectedDraft:state.Count)}");
            if (state.Count < 1 || state.Keys.Length != state.Count || expectedDraft > 0 && expectedDraft != state.Count) throw Fault("cantidad");
            return state;
        }
        if (state.Kind == "single") { expectedDraft = 0; return state with { Count = 1 }; }
        throw Fault(state.Kind switch { "compose" when state.Count==0 => "borrador-vacío", "compose" => "borrador", "preview" => "vista-abierta", _ => "seleccion" });
    }

    private async Task<WebState> AwaitDraft(Action<string,string> log, IProgress<string> progress, CancellationToken ct)
    {
        var clock=Stopwatch.StartNew();
        var idle=Stopwatch.StartNew();
        int peak=0;
        WebState last;
        do
        {
            ct.ThrowIfCancellationRequested();
            last=await State(ct);
            if(last.Kind=="draft" && last.Count==expectedDraft) return last;
            if(last.Kind=="draft" && last.Count>peak)
            {
                peak=last.Count;
                idle.Restart();
                progress.Report($"Outlook ha preparado {peak} de {expectedDraft} elementos…");
            }
            if(last.Kind=="draft" && last.Count>expectedDraft) break;
            await Task.Delay(300,ct);
        } while(idle.Elapsed.TotalSeconds<30 && clock.Elapsed.TotalMinutes<4);
        log("Comprobar entrega del borrador",$"vista {last.Kind} · seleccionados {expectedDraft} · tarjetas {last.Keys.Length} · elementos en la lista {(last.Kind is "compose" or "draft" ? last.Count : 0)} · máximo {peak}");
        throw Fault(last.Kind=="compose" && last.Count==0 && peak==0 ? "borrador-vacío" : "cantidad");
    }

    private async Task<WebMessage> Info(bool dialog, CancellationToken ct,bool bindFiles=false)
    {
        bool imagePending = false;
        var timer = Stopwatch.StartNew();
        while (timer.Elapsed.TotalSeconds < 12)
        {
            ct.ThrowIfCancellationRequested();
            try
            {
                var v = await Run("info",new { dialog,bindFiles },ct);
                if (v.ValueKind==JsonValueKind.Object) return v.Deserialize<WebMessage>(Json)!;
            }
            catch(WebExportException e) when(e.Code=="imagen") { imagePending = true; }
            await Task.Delay(200,ct);
        }
        throw Fault(imagePending ? "imagen" : "preview");
    }

    private static string Normalize(string text) => Regex.Replace(text.Normalize(NormalizationForm.FormKC).Replace("\uFE0E","").Replace("\uFE0F","").ToLowerInvariant(), @"[^\p{L}\p{M}\p{N}]", "");
    private static string LayoutText(string value) =>
        Regex.Replace(Regex.Replace(value.Normalize(NormalizationForm.FormC),@"[\u200B\u200E\u200F\u202A-\u202E\u2066-\u2069]",""),@"\s+"," ").Trim();

    private static string SizeText(string value)
    {
        var match=Regex.Match(value,@"^\s*(\d+(?:[,.]\d+)?)\s*([a-z]+)\s*$",RegexOptions.IgnoreCase);
        if(match.Success && decimal.TryParse(match.Groups[1].Value.Replace(',','.'),System.Globalization.CultureInfo.InvariantCulture,out var size))
            return size.ToString("G29",System.Globalization.CultureInfo.InvariantCulture)+match.Groups[2].Value.ToUpperInvariant();
        return LayoutText(value);
    }

    private static string? Difference(WebMessage a,WebMessage b)
    {
        if(LayoutText(a.Title)!=LayoutText(b.Title)) return "asunto";
        if(LayoutText(a.Body)!=LayoutText(b.Body)) return "cuerpo";
        if(a.Images!=b.Images) return "imágenes";
        if(!a.Headers.Select(LayoutText).SequenceEqual(b.Headers.Select(LayoutText))) return "cabecera";
        if(a.Files.Length!=b.Files.Length) return $"lista de adjuntos (cantidad {a.Files.Length}/{b.Files.Length})";
        var remaining=b.Files.ToList();
        foreach(var f in a.Files)
        {
            var bound=remaining.Where(c=>f.Binding.Length>0 && c.Binding==f.Binding).ToArray();
            var named=remaining.Where(c=>LayoutText(c.Name)==LayoutText(f.Name) && c.Mail==f.Mail).ToArray();
            if(named.Length==0) return "lista de adjuntos (nombre o tipo)";
            bool Compatible(WebFile c) =>
                (f.Id.Length==0 || c.Id.Length==0 || f.Id==c.Id) &&
                (f.Size.Length==0 || c.Size.Length==0 || SizeText(f.Size)==SizeText(c.Size));
            var candidates=named.Where(Compatible).Where(c=>
                (c.Binding.Length==0 || f.Binding.Length==0 || c.Binding==f.Binding) &&
                (f.Binding.Length>0 && c.Binding==f.Binding || f.Id.Length>0 && c.Id==f.Id ||
                 f.Size.Length>0 && c.Size.Length>0 && SizeText(c.Size)==SizeText(f.Size))).ToArray();
            if(bound.Length==1) candidates=candidates.Where(c=>c==bound[0]).ToArray();
            if(candidates.Length!=1) return candidates.Length==0?"lista de adjuntos (identidad o tamaño)":"lista de adjuntos (correspondencia ambigua)";
            remaining.Remove(candidates[0]);
        }
        return null;
    }

    private async Task VerifyReading(WebMessage expected,bool dialog,DiagnosticLog log,CancellationToken ct)
    {
        string? difference=null;
        for(int pass=0;pass<3;pass++)
        {
            if(pass>0) await Task.Delay(220,ct);
            difference=Difference(expected,await Info(dialog,ct));
            if(difference==null) return;
        }
        log.Event("Comprobar contenido","campo distinto · "+difference);
        throw Fault("cambio-mensaje");
    }

    private async Task WritePdf(WebMessage message, string path, bool dialog, DiagnosticLog log,CancellationToken ct)
    {
        var token = Guid.NewGuid().ToString("N");
        byte[] bytes;
        try
        {
            var printing = await Run("print",new { token,dialog },ct);
            if(printing.ValueKind!=JsonValueKind.Object) throw Fault("cambio-mensaje");
            if(Difference(message,printing.Deserialize<WebMessage>(Json)!) is string field)
            {
                log.Event("Comprobar contenido","al preparar el PDF · campo distinto · "+field);
                throw Fault("cambio-mensaje");
            }
            bytes = await edge.Pdf(ct);
        }
        finally
        {
            using var reset = new CancellationTokenSource(TimeSpan.FromSeconds(4));
            await Run("clear",new { token },reset.Token);
        }
        ct.ThrowIfCancellationRequested();
        await VerifyReading(message,dialog,log,ct);
        await File.WriteAllBytesAsync(path,bytes,ct);
        if (!CryptographicOperations.FixedTimeEquals(SHA256.HashData(bytes), Convert.FromHexString(MailReader.FileHash(path)))) throw new IOException("No se ha podido comprobar el PDF en el destino.");
        using var pdf = PdfDocument.Open(path);
        if (pdf.NumberOfPages<1) throw Fault("pdf-texto");
        var pages = pdf.GetPages().ToArray();
        var expected = Normalize(string.Join(" ",new[] {message.Title}.Concat(message.Headers).Append(message.Body)));
        if (Normalize(string.Concat(pages.Select(p=>p.Text)))!=expected &&
            Normalize(string.Concat(pages.Select(p=>ContentOrderTextExtractor.GetText(p))))!=expected) throw Fault("pdf-texto");
        if (message.Images>0 && pages.Sum(p=>p.NumberOfImages)<message.Images) throw Fault("pdf-imagen");
    }

    private static bool SourceMail(string name) => Path.GetExtension(name).ToLowerInvariant() is ".eml" or ".msg";
    private static string FileName(string name)
    {
        var ext = Path.GetExtension(name);
        if (ext.Length is 0 or > 16) return MailReader.SafeName(name,240);
        return MailReader.SafeName(name[..^ext.Length],226) + "." + MailReader.SafeName(ext[1..],15);
    }
    private static bool BrowserName(string actual, string suggested)
    {
        if(actual.Equals(suggested,StringComparison.OrdinalIgnoreCase)) return true;
        var withoutCopy=Regex.Replace(Path.GetFileNameWithoutExtension(actual),@" \(\d+\)$","")+ Path.GetExtension(actual);
        var expected=MailReader.SafeName(suggested,240);
        return withoutCopy.Equals(expected,StringComparison.OrdinalIgnoreCase) || actual.Equals(expected,StringComparison.OrdinalIgnoreCase);
    }

    private async Task SaveFile(WebFile file, int index, bool dialog, string staging, CancellationToken ct)
    {
        if(file.Mail || SourceMail(file.Name)) throw Fault("adjunto-correo");
        if(Directory.EnumerateFileSystemEntries(edge.Downloads).Any()) { edge.Invalid=true; throw Fault("descarga-incierta"); }
        var token=Guid.NewGuid().ToString("N");
        var args=new {token,index,key=file.Key,name=file.Name,id=file.Id,size=file.Size,binding=file.Binding,dialog};
        var action=await Run("file-start",args,ct);
        if(action.GetProperty("mode").GetString()=="thumbnail")
        {
            await edge.Hover(ElementId(action.GetProperty("element")),ct);
            string result=await Wait(async ()=>
            {
                var updated=await Run("file-start",args,ct);
                return updated.GetProperty("mode").GetString()=="thumbnail"?null:updated.GetRawText();
            },"acciones-adjunto",4,ct);
            action=JsonSerializer.Deserialize<JsonElement>(result);
        }
        bool direct=action.GetProperty("mode").GetString()=="direct";
        bool awaitingFile=false;
        try
        {
            awaitingFile=direct;
            await edge.Click(action.GetProperty("element").GetProperty("element-6066-11e4-a52e-4f735466cecf").GetString()!,ct);
            if(!direct)
            {
                var element=await Wait(async ()=>
                {
                    var candidate=await Run("file-action",args,ct);
                    return candidate.ValueKind==JsonValueKind.Object ? candidate.GetProperty("element-6066-11e4-a52e-4f735466cecf").GetString() : null;
                },"descarga",5,ct);
                awaitingFile=true;
                await edge.Click(element,ct);
            }
            string? received=null;
            var timer=Stopwatch.StartNew();
            while(timer.Elapsed.TotalMinutes<3 && received==null)
            {
                ct.ThrowIfCancellationRequested();
                var files=Directory.GetFiles(edge.Downloads);
                if(files.Length==1 && BrowserName(Path.GetFileName(files[0]),file.Name) && !SourceMail(files[0]))
                {
                    try { using var exclusive=File.Open(files[0],FileMode.Open,FileAccess.Read,FileShare.None); received=files[0]; }
                    catch(IOException) { }
                }
                if(received==null) await Task.Delay(240,ct);
            }
            if(received==null) throw Fault("descarga-incierta");
            var name=FileName(file.Name);
            var target=Path.Combine(staging,name);
            for(int n=2;File.Exists(target);n++) target=Path.Combine(staging,Path.GetFileNameWithoutExtension(name)+" ("+n+")"+Path.GetExtension(name));
            using(var input=File.OpenRead(received))
            await using(var output=new FileStream(target,FileMode.CreateNew,FileAccess.Write,FileShare.None))
            { await input.CopyToAsync(output,ct); output.Flush(true); }
            if(MailReader.FileHash(received)!=MailReader.FileHash(target)) throw new IOException("La copia del adjunto no coincide.");
            File.Delete(received);
            awaitingFile=false;
        }
        finally
        {
            if(awaitingFile) edge.Invalid=true;
            else
            {
                using var reset=new CancellationTokenSource(TimeSpan.FromSeconds(3));
                if(!direct && (await Run("file-menu-visible",args,reset.Token)).ValueKind==JsonValueKind.True) await edge.Escape(reset.Token);
                await Run("control-clear",args,reset.Token);
            }
        }
    }

    internal async Task<WebResult> Export(string destination, IProgress<string> progress, DiagnosticLog log, CancellationToken ct)
    {
        var token=Guid.NewGuid().ToString("N");
        try { return await ExportBatch(destination,progress,log,token,ct); }
        finally
        {
            using var cleanup=new CancellationTokenSource(TimeSpan.FromSeconds(3));
            try { if(origin.Length>0 && !edge.Invalid) await Run("rows-clear",new {token},cleanup.Token); }
            catch(Exception error) { log.Fault("Retirar marcas de lectura",error); }
        }
    }

    private async Task<WebResult> ExportBatch(string destination,IProgress<string> progress,DiagnosticLog log,string token,CancellationToken ct)
    {
        // Check printing and the destination before changing the selection in this window.
        CheckPdfPolicy();
        Directory.CreateDirectory(destination);
        string runId=Guid.NewGuid().ToString("N");
        var probe=Path.Combine(destination,".CorreoDiario-"+runId+".tmp");
        using(var file=new FileStream(probe,FileMode.CreateNew,FileAccess.Write,FileShare.None,1,FileOptions.DeleteOnClose)) { }
        activeRow=null;
        nativeProof=null;
        batchLog=log;
        paneMember=null;
        expandedByUs=null;
        selectionUntouched=true;
        WebState state;
        try { state=await Prepare(token,log.Event,progress,ct); }
        catch(WebExportException error) when(!edge.Invalid)
        {
            await RecordPanel(error.Code,token,log,ct);
            throw;
        }
        bool direct=state.Kind=="rows";
        bool draft=state.Kind=="draft";
        string root=Path.GetFullPath(destination);
        string[] panePlan=[];
        var pending=new List<string>();
        int saved=0,attachments=0,processed=0;
        var queue=state.Rows.ToList();
        int total=state.Count;
        int unresolvedGroups=0;
        var reasons=new Dictionary<string,int>();
        bool cancelled=false;
        string? problem=null;
        string phase="Preparar lote web";
        try
        {
            for(int index=0;index<total;index++)
            {
                ct.ThrowIfCancellationRequested();
                progress.Report($"En curso · elemento {index+1} de {total} · guardados {saved} · pendientes {pending.Count}");
                string? staging=null;
                string heading=$"Correo {index+1}";
                bool opened=false;
                try
                {
                    if(direct)
                    {
                        phase="Abrir correo de la lista";
                        var row=queue[index];
                        heading=row.Text;
                        if(row.PanelKey!=null) await UsePaneMember(token,row,panePlan,ct);
                        else
                        {
                            if(expandedByUs!=null && expandedByUs.Key!=row.ParentKey) await CloseOwnGroup(token,ct);
                            var context=await LocateRow(token,row,state.Count,ct);
                            bool group=context.GetProperty("group").GetBoolean();
                            string[]? groupOnScreen=null;
                            if(group)
                            {
                                phase="Leer mensajes de la conversación";
                                try
                                {
                                    var members=await ReadMembers(token,row,context,ct);
                                    queue.RemoveAt(index);queue.InsertRange(index,members);
                                    total=queue.Count;
                                    log.Event(phase,$"mensajes identificados {members.Length}");
                                    index--;
                                    continue;
                                }
                                catch(WebExportException error) when(error.Code=="hilo-sin-desglose")
                                {
                                    try
                                    {
                                        var groupProbe=await Run("rows-group-probe",new {token,row.Key},ct);
                                        log.Event("Desglose de la fila",$"control {groupProbe.GetProperty("control")} · desplegado {groupProbe.GetProperty("expanded")} · anunciados {groupProbe.GetProperty("announced")} · anunciados en panel {groupProbe.GetProperty("paneAnnounced")} · miembros visibles {groupProbe.GetProperty("visible")} · identificados {groupProbe.GetProperty("keys")}");
                                    }
                                    catch(Exception) when(!ct.IsCancellationRequested && !edge.Invalid)
                                    { log.Event("Desglose de la fila","medición no disponible"); }
                                    groupOnScreen=await CurrentPrintedGroup(token,row,context,ct);
                                    if(groupOnScreen==null) await CloseOwnGroup(token,ct);
                                }
                            }
                            phase="Abrir correo de la lista";
                            var membersInPane=groupOnScreen ?? await OpenSelectedRow(token,row,state.Count,context,ct);
                            if(membersInPane!=null)
                            {
                                panePlan=membersInPane;
                                queue.RemoveAt(index);
                                queue.InsertRange(index,panePlan.Select(k=>row with { PanelKey=k }));
                                total=queue.Count;index--;
                                log.Event("Desglosar panel",$"mensajes identificados {panePlan.Length}");
                                continue;
                            }
                            if(group && !(context.GetProperty("memberCount") is {ValueKind:JsonValueKind.Number} count && count.GetInt32()==1)) throw Fault("hilo-sin-desglose");
                        }
                    }
                    if(draft)
                    {
                        phase="Abrir vista previa de Outlook";
                        await Click("card",new {index,count=state.Count,key=state.Keys[index]},"acciones-correo",ct);
                        await Click("menu",new {type="preview"},"preview",ct);
                        opened=true;
                    }
                    if(direct && paneMember?.StartsWith("imprimir:",StringComparison.Ordinal)==true)
                    {
                        phase="Imprimir el mensaje desde Outlook";
                        fileToken=Guid.NewGuid().ToString("N");
                        staging=MessageFolders.CreateStage(root);
                        var printed=await ExportPrinted(staging,token,queue[index],log,ct);
                        ct.ThrowIfCancellationRequested();
                        MessageFolders.Publish(staging,root,printed.Folder,ct);
                        attachments+=printed.Files;
                        saved++;
                        processed=index+1;
                        continue;
                    }
                    phase="Leer cuerpo y adjuntos en Outlook";
                    fileToken=Guid.NewGuid().ToString("N");
                    var mail=await Info(draft,ct,true);
                    heading=mail.Title;
                    phase="Identificar remitente y fecha";
                    string stem=await FolderName(mail.Title,log,ct);
                    staging=MessageFolders.CreateStage(root);
                    phase="Imprimir y comprobar PDF web";
                    await WritePdf(mail,Path.Combine(staging,"Correo.pdf"),draft,log,ct);
                    phase="Descargar adjunto web";
                    for(int a=0;a<mail.Files.Length;a++) await SaveFile(mail.Files[a],a,draft,staging,ct);
                    phase="Verificar contenido después de los adjuntos";
                    await VerifyReading(mail,draft,log,ct);
                    if(direct)
                    {
                        phase="Confirmar la fila después de los adjuntos";
                        var final=await Run("rows-ready",new {token,queue[index].Key,queue[index].ParentKey,final=true},ct);
                        if(final.GetString()!="listo")
                        {
                            log.Event(phase,"estado · "+final.GetString());
                            throw Fault("cambio-mensaje");
                        }
                    }
                    if(direct && queue[index].PanelKey!=null)
                    {
                        var finalPlan=await Run("rows-plan",new {token},ct);
                        if(finalPlan.ValueKind!=JsonValueKind.Array || !panePlan.SequenceEqual(finalPlan.Deserialize<string[]>(Json)!)) throw Fault("cambio-hilo");
                    }
                    ct.ThrowIfCancellationRequested();
                    MessageFolders.Publish(staging,root,stem,ct);
                    attachments+=mail.Files.Length;
                    saved++;
                }
                catch(OperationCanceledException) when(ct.IsCancellationRequested) { throw; }
                catch(Exception error)
                {
                    log.Fault(phase,error);
                    problem=error is WebExportException ? error.Message : "Comprueba el diagnóstico de la operación.";
                    pending.Add($"{index+1}. {heading} · {problem}");
                    if(error is WebExportException web)
                    {
                        if(!edge.Invalid && !reasons.ContainsKey(web.Code) && reasons.Count<8)
                        {
                            if(direct && web.Code=="fila-cambiada")
                            {
                                try
                                {
                                    var r=await Run("rows-probe",RowArgs(token,queue[index],state.Count),ct);
                                    log.Event("Estructura de fila",$"identificada {r.GetProperty("found")} · identificador de Outlook {r.GetProperty("strong")} · texto idéntico {r.GetProperty("same")} · campos originales {r.GetProperty("snapshot")} · coincidentes {r.GetProperty("common")}");
                                }
                                catch(Exception) when(!ct.IsCancellationRequested) { log.Event("Estructura de fila","medición no disponible"); }
                            }
                            else await RecordPanel(web.Code,token,log,ct);
                        }
                        reasons[web.Code]=reasons.GetValueOrDefault(web.Code)+1;
                        if(web.Code is "hilo-sin-desglose" or "panel-hilo-incompleto") unresolvedGroups++;
                    }
                    if((!direct && !opened) || edge.Invalid || error is not WebExportException ||
                        ((WebExportException)error).Code is "origen" or "cambio-lote" or "lista-cambiada" or "cambio-seleccion")
                    { processed=index+1; break; }
                }
                finally
                {
                    if(nativeProof!=null)
                    {
                        var proof=nativeProof.Token; nativeProof=null;
                        using var clearProof=new CancellationTokenSource(TimeSpan.FromSeconds(3));
                        try { if(!edge.Invalid) await Run("proof-clear",new {proof},clearProof.Token); }
                        catch(Exception error) { log.Fault("Retirar vínculo de cabecera",error); }
                    }
                    if(staging!=null && Directory.Exists(staging)) Directory.Delete(staging,true);
                    if(fileToken!=null)
                    {
                        using var clear=new CancellationTokenSource(TimeSpan.FromSeconds(3));
                        try { if(!edge.Invalid) await Run("release-files",new {},clear.Token); }
                        catch(Exception error) { log.Fault("Retirar marcas de adjuntos",error); }
                        finally { fileToken=null; }
                    }
                }
                processed=index+1;
                if(opened)
                {
                    phase="Cerrar vista previa web";
                    await Click("close",new {},"cerrar-vista",ct);
                    await Wait(async()=> (await State(ct)).Kind=="draft" ? "ok":null,"cerrar-vista",8,ct);
                }
            }
        }
        catch(OperationCanceledException) when(ct.IsCancellationRequested) { cancelled=true; }
        catch(Exception error) { log.Fault(phase,error); problem=error is WebExportException ? error.Message : "Revisa el diagnóstico de la operación."; }
        if(!ct.IsCancellationRequested && !edge.Invalid && expandedByUs!=null)
        {
            try { await CloseOwnGroup(token,ct); }
            catch(Exception error) { log.Fault("Cerrar desglose de la lista",error); }
        }
        if(saved!=total || cancelled || problem!=null)
        {
            if(processed<total)
            {
                log.Event("Interrupción del lote",$"verificados {saved} · intentados con error {pending.Count} · sin terminar {total-processed}");
                for(int i=processed;i<total;i++)
                {
                    string label=direct && i<queue.Count?queue[i].Text:$"Correo {i+1}";
                    pending.Add($"{i+1}. {label} · Sin terminar");
                }
            }
        }
        if(saved==total && problem==null) expectedDraft=0;
        if(reasons.Count>0) log.Event("Pendientes del lote",string.Join(" · ",reasons.Select(p=>$"{p.Key} {p.Value}")));
        log.Event("Lote de Outlook web",$"verificados {saved}/{total} · adjuntos {attachments} · cancelado {(cancelled?"sí":"no")}");
        if(unresolvedGroups>0) problem=$"Quedan {unresolvedGroups} conversaciones por desglosar. Pulsa Ver pendientes.";
        else if(problem!=null && processed==total && total>1) problem="Pulsa Ver pendientes.";
        return new(root,total,saved,attachments,cancelled,problem,unresolvedGroups,pending.ToArray());
    }
}
