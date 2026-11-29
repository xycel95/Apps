using System.Diagnostics;
using System.Text.Json;

namespace CorreoDiario.EdgeApp;

internal sealed record WebRow(string Key, string Text, double Y, double Top, string? ParentKey=null, string[]? ParentTitles=null, string? PanelKey=null, string[]? Subjects=null, bool Changed=false,bool AlreadyOpen=false);
internal sealed record FolderPage(double Top, double Height, bool End, WebRow[] Rows);

internal sealed partial class OutlookSelection
{
    private static WebRow? ConfirmRow(WebRow original,WebRow current)
    {
        if(original.Text==current.Text && !original.Changed) return current;
        var field=current.Key.Split('=',2)[0];
        if(field is not ("data-item-id" or "data-itemid" or "data-message-id" or "data-convid" or "data-conversation-id" or "data-conversationid")) return null;
        var common=(original.Subjects??[]).Intersect(current.Subjects??[],StringComparer.OrdinalIgnoreCase).ToArray();
        return common.Length==0?null:current with {Subjects=common,Changed=true};
    }

    private async Task<WebRow[]?> ReadSelectedRows(string token, int count, Action<string,string> log,
        IProgress<string> progress, CancellationToken ct)
    {
        var start = await Run("rows-start", new { token, count }, ct);
        if (!start.GetProperty("available").GetBoolean())
        {
            log("Leer lista de la carpeta", $"selección {count} · lista con marcas no identificada");
            return null;
        }
        var saved = start.GetProperty("saved").GetDouble();
        log("Comenzar lectura de filas",$"selección {count} · página {(start.GetProperty("visible").GetBoolean()?"visible":"en pausa")}");
        var seen = new Dictionary<string,WebRow>(StringComparer.Ordinal);
        Dictionary<string,WebRow>? firstPass=null;
        var watch = Stopwatch.StartNew();
        var lastGrowth = Stopwatch.StartNew();
        int unchangedAtEnd = 0;
        double previousTop = -1;
        bool ambiguous = false;
        while (watch.Elapsed < TimeSpan.FromMinutes(10) && lastGrowth.Elapsed < TimeSpan.FromMinutes(2))
        {
            ct.ThrowIfCancellationRequested();
            await Task.Delay(260,ct);
            var page = (await Run("rows-page", new { token, count }, ct)).Deserialize<FolderPage>(Json)!;
            var before = seen.Count;
            var inPage = new HashSet<string>(StringComparer.Ordinal);
            foreach (var row in page.Rows)
            {
                if (row.Key.Length==0 || row.Text.Length==0 || !inPage.Add(row.Key)) { ambiguous=true; break; }
                if (!seen.TryGetValue(row.Key,out var first)) { seen.Add(row.Key,row); continue; }
                // Text identities at distinct positions can be two different messages with the same subject.
                var confirmed=ConfirmRow(first,row);
                if (confirmed==null || ((row.Key.StartsWith("texto=") || row.Key.StartsWith("etiqueta=") || row.Key.StartsWith("id=")) &&
                    Math.Abs(first.Y-row.Y)>8)) { ambiguous=true; break; }
                if(confirmed.Changed) seen[row.Key]=confirmed;
            }
            if (ambiguous || seen.Count>count) break;
            if (seen.Count!=before)
            {
                lastGrowth.Restart();
                progress.Report(firstPass==null ? $"Localizados {seen.Count} de {count} seleccionados en la carpeta…" : $"Confirmados {seen.Count} de {count} seleccionados…");
            }
            if (seen.Count==count)
            {
                if(firstPass==null)
                {
                    firstPass=seen;
                    seen=new(StringComparer.Ordinal);
                    await Run("rows-scroll",new {token,top=0},ct);
                    previousTop=-1;
                    unchangedAtEnd=0;
                    continue;
                }
                var checkedRows=seen.Values.Select(row=>firstPass.TryGetValue(row.Key,out var original)?ConfirmRow(original,row):null).ToArray();
                if(checkedRows.Any(row=>row==null))
                {
                    log("Confirmar selección de la carpeta",$"selección {count} · identidades cambiadas entre lecturas");
                    throw Fault("cambio-seleccion");
                }
                log("Leer lista de la carpeta",$"selección {count} · filas identificadas {seen.Count} · dos lecturas coincidentes");
                return checkedRows.Select(row=>row!).OrderBy(row=>row.Y).ToArray();
            }
            if (page.End || page.Top==previousTop)
            {
                if (++unchangedAtEnd>=12) break;
            }
            else unchangedAtEnd=0;
            previousTop=page.Top;
            await Run("rows-scroll", new { token, top=page.Top+Math.Max(50,page.Height*0.65) }, ct);
        }
        log("Leer lista de la carpeta",$"selección {count} · filas identificadas {seen.Count} · identidades ambiguas {(ambiguous?"sí":"no")}");
        await Run("rows-scroll",new { token, top=saved },ct);
        if(firstPass!=null) throw Fault("cambio-seleccion");
        return null;
    }

    // The first activation consumes the original multi-selection even if its panel fails to load.
    private bool selectionUntouched;
    private JsonElement? activeRow;
    private WebRow? expandedByUs;

    private object RowArgs(string token, WebRow row, int count) =>
        new {token,row.Key,row.Text,row.ParentKey,row.ParentTitles,row.Subjects,row.Changed,first=selectionUntouched,count};

    private async Task<JsonElement> LocateRow(string token, WebRow row, int count, CancellationToken ct)
    {
        var args=RowArgs(token,row,count);
        var found=await Run("rows-inspect",args,ct);
        if(found.ValueKind==JsonValueKind.Object) return found;
        await Run("rows-scroll",new {token,top=row.Top},ct);
        for(int pass=0;pass<4;pass++)
        {
            await Task.Delay(110,ct);
            found=await Run("rows-inspect",args,ct);
            if(found.ValueKind==JsonValueKind.Object) return found;
        }
        // Expanding conversations and Outlook's changing row heights can shift the saved viewport.
        await Run("rows-scroll",new {token,top=0},ct);
        var timer=Stopwatch.StartNew();
        while(timer.Elapsed<TimeSpan.FromSeconds(35))
        {
            await Task.Delay(200,ct);
            found=await Run("rows-inspect",args,ct);
            if(found.ValueKind==JsonValueKind.Object) return found;
            var page=await Run("rows-metrics",new {token},ct);
            if(page.GetProperty("end").GetBoolean()) break;
            await Run("rows-scroll",new {token,top=page.GetProperty("top").GetDouble()+Math.Max(40,page.GetProperty("height").GetDouble()*0.7)},ct);
        }
        throw Fault("fila-ausente");
    }

    private async Task<WebRow[]> ReadMembers(string token, WebRow parent, JsonElement context, CancellationToken ct)
    {
        var args=new {token,parent.Key,expanded=false};
        if(!context.GetProperty("expanded").GetBoolean())
        {
            var control=await Run("rows-toggle",args,ct);
            if(control.ValueKind!=JsonValueKind.Object) throw Fault("hilo-sin-desglose");
            await edge.Click(control.GetProperty("element-6066-11e4-a52e-4f735466cecf").GetString()!,ct);
            selectionUntouched=false;
            expandedByUs=parent;
        }
        WebRow[]? previous=null;
        var titles=context.GetProperty("titles").Deserialize<string[]>(Json);
        return await Wait(async ()=>
        {
            var result=await Run("rows-members",args,ct);
            var current=result.ValueKind==JsonValueKind.Array?result.Deserialize<WebRow[]>(Json):null;
            if(current is {Length:>0} && previous!=null && current.Select(r=>(r.Key,r.Text)).SequenceEqual(previous.Select(r=>(r.Key,r.Text))))
                return current.Select(r=>r with { ParentTitles=titles }).ToArray();
            previous=current;
            return null;
        },"hilo-sin-desglose",5,ct);
    }

    private async Task CloseOwnGroup(string token, CancellationToken ct)
    {
        if(expandedByUs is not { } group) return;
        expandedByUs=null;
        var args=new {token,group.Key,expanded=true};
        var button=await Run("rows-toggle",args,ct);
        if(button.ValueKind==JsonValueKind.Object) await edge.Click(button.GetProperty("element-6066-11e4-a52e-4f735466cecf").GetString()!,ct);
    }

    private async Task<string[]?> CurrentPrintedGroup(string token,WebRow row,JsonElement context,CancellationToken ct)
    {
        activeRow=context;
        paneMember=null;
        string ticket=Guid.NewGuid().ToString("N");
        var displayed=await Run("rows-print-plan",new {token,row.Key,row.ParentKey,ticket,alreadyVisible=true},ct);
        if(displayed.ValueKind!=JsonValueKind.Array) return null;
        var keys=displayed.Deserialize<string[]>(Json)!;
        paneMember=keys[0];
        try { return await HasPrintCommand(ct)?keys:null; }
        finally { paneMember=null; }
    }

    private async Task<string[]?> OpenSelectedRow(string token, WebRow row, int count, JsonElement context, CancellationToken ct)
    {
        var args=RowArgs(token,row,count);
        if(context.GetProperty("group").GetBoolean() && !row.AlreadyOpen && !selectionUntouched &&
            await CurrentPrintedGroup(token,row,context,ct) is { } existing) return existing;
        if(row.AlreadyOpen)
        {
            activeRow=context;
            paneMember=null;
            return await WaitForRow(token,row,null,ct);
        }
        if((await Run("rows-position",args,ct)).GetBoolean()) await Task.Delay(160,ct);
        var before=(await Run("rows-before",args,ct)).GetString();
        paneMember=null;
        try
        {
            var element=await Run("rows-open",args,ct);
            await edge.Click(ElementId(element),ct);
        }
        catch(WebExportException error) when(error.Code=="stale element reference")
        {
            // Edge may redraw the list between returning the element and acting on it.
            // Reacquire only the original key and witness, then verify the actual pane below.
            await Run("rows-reopen",args,ct);
        }
        selectionUntouched=false;
        activeRow=context;
        return await WaitForRow(token,row,before,ct);
    }

    private async Task<string[]?> WaitForRow(string token, WebRow row, string? before, CancellationToken ct)
    {
        var timer=Stopwatch.StartNew();
        var stable=Stopwatch.StartNew();
        string reason="cargando",last="";
        bool attemptedHeader=false,printChecked=false;
        string ticket=Guid.NewGuid().ToString("N");
        string[]? previous=null;
        while(timer.Elapsed<TimeSpan.FromSeconds(10))
        {
            ct.ThrowIfCancellationRequested();
            if(!printChecked && paneMember==null)
            {
                var candidate=await Run("rows-print-plan",new {token,row.Key,row.ParentKey,before,ticket},ct);
                if(candidate.ValueKind==JsonValueKind.String && candidate.GetString()=="cantidad-incompleta")
                {
                    if(timer.Elapsed.TotalSeconds>=2) throw Fault("panel-hilo-incompleto");
                    await Task.Delay(160,ct);
                    continue;
                }
                if(candidate.ValueKind==JsonValueKind.Array)
                {
                    var keys=candidate.Deserialize<string[]>(Json)!;
                    paneMember=keys[0];
                    try
                    {
                        if(await HasPrintCommand(ct)) return keys;
                        printChecked=true;
                    }
                    finally { paneMember=null; }
                }
            }
            reason=(await Run("rows-ready",new {token,row.Key,row.ParentKey,before,bind=true},ct)).GetString()!;
            if(reason=="listo") return null;
            if(reason!=last) { stable.Restart(); last=reason; previous=null; }
            if(reason=="desglosar-panel")
            {
                var plan=await Run("rows-plan",new {token},ct);
                var keys=plan.ValueKind==JsonValueKind.Array ? plan.Deserialize<string[]>(Json) : null;
                if(keys is {Length:>1} && previous!=null && previous.SequenceEqual(keys)) return keys;
                previous=keys;
            }
            if(reason=="hilo-incompleto" && !attemptedHeader && stable.Elapsed.TotalMilliseconds>=350)
            {
                attemptedHeader=true;
                if(await BindOfficialHeader(token,row,before,ct)) continue;
            }
            if(stable.Elapsed.TotalSeconds>=1.5 && reason is ("regiones-ambiguas" or "hilo-incompleto")) break;
            await Task.Delay(180,ct);
        }
        throw Fault("panel-"+reason);
    }

    private async Task UsePaneMember(string token, WebRow row, string[] expected, CancellationToken ct)
    {
        var args=new {token,row.Key,row.ParentKey};
        if(row.PanelKey?.StartsWith("imprimir:",StringComparison.Ordinal)==true)
        {
            paneMember=row.PanelKey;
            await Wait(async ()=>
            {
                var current=await Run("rows-print-current",args,ct);
                return current.ValueKind==JsonValueKind.String?current.GetString():null;
            },"impresion-hilo",2,ct);
            return;
        }
        var plan=await Run("rows-plan",args,ct);
        if(plan.ValueKind!=JsonValueKind.Array || !expected.SequenceEqual(plan.Deserialize<string[]>(Json)!)) throw Fault("cambio-hilo");
        paneMember=row.PanelKey;
        var trigger=await Run("rows-expand-card",args,ct);
        if(trigger.ValueKind==JsonValueKind.Object)
            await edge.Click(trigger.GetProperty("element-6066-11e4-a52e-4f735466cecf").GetString()!,ct);
        await WaitForRow(token,row,null,ct);
    }
}
