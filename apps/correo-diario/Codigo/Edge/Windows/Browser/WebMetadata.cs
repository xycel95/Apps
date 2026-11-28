using System.Globalization;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace CorreoDiario.EdgeApp;

internal sealed partial class OutlookSelection
{
    private static readonly CultureInfo Spanish=CultureInfo.GetCultureInfo("es-ES");

    private static DateTime? MessageTime(string text,string language)
    {
        var iso=Regex.Match(text,@"\b\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})\b",RegexOptions.IgnoreCase);
        if(iso.Success && DateTimeOffset.TryParse(iso.Value,CultureInfo.InvariantCulture,DateTimeStyles.None,out var absolute))
            return TimeZoneInfo.ConvertTime(absolute,MailReader.Madrid).DateTime;
        var local=Regex.Match(text,@"\b(?:\d{4}-\d{2}-\d{2}|\d{1,2}[-/.]\d{1,2}[-/.]\d{4}|\d{1,2}\s+(?:de\s+)?[\p{L}.]+\s+(?:de\s+)?\d{4})(?:T|[,\s]+(?:a las\s+|at\s+)?)(\d{1,2}:\d{2}(?::\d{2})?(?:\s*[AP]M)?)\b",RegexOptions.IgnoreCase);
        var culture=language.StartsWith("en-US",StringComparison.OrdinalIgnoreCase)?CultureInfo.GetCultureInfo("en-US"):Spanish;
        return local.Success && DateTime.TryParse(local.Value.Replace("a las ","").Replace(" at "," "),culture,DateTimeStyles.AllowWhiteSpaces,out var date)?date:null;
    }

    private async Task<string> FolderName(string title,DiagnosticLog log,CancellationToken ct)
    {
        if(nativeProof is { } proof && title==proof.Title && (await Run("proof-bound",new {},ct)).GetBoolean())
            return MessageFolders.Name(proof.LocalTime,proof.Sender,title);
        var token=Guid.NewGuid().ToString("N");
        var meta=await Run("metadata",new {token},ct);
        if(meta.ValueKind!=JsonValueKind.Object) throw Fault("cabecera-nombre");
        var dates=meta.GetProperty("dates").Deserialize<string[]>(Json)!;
        var language=meta.GetProperty("language").GetString() ?? "es";
        var times=dates.Select(d=>MessageTime(d,language)).OfType<DateTime>()
            .Select(t=>new DateTime(t.Year,t.Month,t.Day,t.Hour,t.Minute,0)).Distinct().ToArray();

        string sender=meta.GetProperty("sender").GetString() ?? "";
        bool header=false,profile=false,disclosure=false;
        var trigger=sender.Length==0?await Run("details-start",new {token},ct):default;
        if(trigger.ValueKind==JsonValueKind.Object)
        {
            // Finish each menu in its own operation, even if its header lacks an RFC Date.
            var result=await MessageDetails(ct,token,trigger);
            header=true;
            if(result.ValueKind==JsonValueKind.Object && result.GetProperty("subject").GetString() is {Length:>0} rawSubject &&
                !SameSubject(rawSubject,title)) throw Fault("cambio-mensaje");
            if(result.ValueKind==JsonValueKind.Object && MimeKit.MailboxAddress.TryParse(result.GetProperty("sender").GetString(),out var mailbox))
            {
                sender=mailbox.Address;
                if(times.Length!=1 && MimeKit.Utils.DateUtils.TryParse(result.GetProperty("date").GetString(),out var sentTime))
                    return MessageFolders.Name(TimeZoneInfo.ConvertTime(sentTime,MailReader.Madrid).DateTime,sender,title);
            }
        }
        if(sender.Length==0)
        {
            string person=meta.GetProperty("person").GetString() ?? "";
            var args=new {token,person};
            var control=meta.GetProperty("canOpen").GetBoolean()?await Run("sender-open",args,ct):default;
            if(control.ValueKind==JsonValueKind.Object)
            {
                profile=true;
                try
                {
                    await edge.Click(ElementId(control),ct);
                    sender=await Wait(async ()=>(await Run("sender-value",args,ct)).GetString(),"direccion-del-remitente",4,ct);
                }
                catch(WebExportException e) when(e.Code=="direccion-del-remitente")
                {
                    var probe=await Run("sender-probe",args,ct);
                    if(probe.ValueKind==JsonValueKind.Object)
                        log.Event("Ficha del remitente",$"tarjeta vinculada {probe.GetProperty("card").GetBoolean()} · marcos {probe.GetProperty("frames")} · legibles {probe.GetProperty("readable")} · zonas de perfil {probe.GetProperty("shadows")} · campos de correo {probe.GetProperty("fields")}");
                }
                finally { await CloseDisclosure("sender-close",args); }
            }
        }
        if(sender.Length==0)
        {
            var args=new {token};
            var more=await Run("sender-details",args,ct);
            if(more.ValueKind==JsonValueKind.Object)
            {
                disclosure=true;
                try
                {
                    await edge.Click(ElementId(more),ct);
                    sender=await Wait(async ()=>(await Run("sender-details-value",args,ct)).GetString(),"direccion-del-remitente",2,ct);
                }
                catch(WebExportException e) when(e.Code=="direccion-del-remitente") { }
                finally { await CloseDisclosure("sender-details-close",args); }
            }
        }
        if(sender.Length>0 && times.Length==1) return MessageFolders.Name(times[0],sender,title);
        // Read only From and Date in Outlook's message-details dialog; never inspect the signature.
        var details=header?default:await MessageDetails(ct,Guid.NewGuid().ToString("N"));
        if(details.ValueKind==JsonValueKind.Object)
        {
            if(details.GetProperty("subject").GetString() is {Length:>0} rawSubject &&
                !SameSubject(rawSubject,title)) throw Fault("cambio-mensaje");
            if(!MimeKit.MailboxAddress.TryParse(details.GetProperty("sender").GetString(),out var address) ||
                sender.Length>0 && !sender.Equals(address.Address,StringComparison.OrdinalIgnoreCase))
                throw Fault("direccion-del-remitente");
            if(!MimeKit.Utils.DateUtils.TryParse(details.GetProperty("date").GetString(),out var sent))
                throw Fault("fecha-del-correo");
            return MessageFolders.Name(times.Length==1?times[0]:TimeZoneInfo.ConvertTime(sent,MailReader.Madrid).DateTime,address.Address,title);
        }
        log.Event("Identificar remitente y fecha",$"intentos · detalles {(header?"sí":"no")} · ficha {(profile?"sí":"no")} · cabecera desplegada {(disclosure?"sí":"no")} · fechas distintas {times.Length}");
        throw Fault(times.Length==1?"direccion-del-remitente":"fecha-del-correo");
    }

    private static string DecodeField(string value) => MimeKit.Utils.Rfc2047.DecodeText(System.Text.Encoding.UTF8.GetBytes(value));
    private static bool SameSubject(string field,string title)
    {
        string Clean(string text)=>Regex.Replace(Regex.Replace(text,@"[\u200e\u200f\u202a-\u202e]",""),@"\s+"," ").Trim();
        return string.Equals(Clean(DecodeField(field)),Clean(title),StringComparison.OrdinalIgnoreCase);
    }

    private async Task<bool> BindOfficialHeader(string token,WebRow row,string? before,CancellationToken ct)
    {
        var proof=Guid.NewGuid().ToString("N");
        var candidate=await Run("rows-native-begin",new {token,row.Key,row.ParentKey,before,proof},ct);
        if(candidate.ValueKind!=JsonValueKind.String) return false;
        string title=candidate.GetString()!;
        try
        {
            var header=await MessageDetails(ct,proof,proof:proof);
            if(header.ValueKind!=JsonValueKind.Object ||
                !SameSubject(header.GetProperty("subject").GetString()!,title) ||
                !MimeKit.MailboxAddress.TryParse(header.GetProperty("sender").GetString(),out var from) ||
                !MimeKit.Utils.DateUtils.TryParse(header.GetProperty("date").GetString(),out var date) || !from.Address.Contains('@')) return false;
            var local=TimeZoneInfo.ConvertTime(date,MailReader.Madrid).DateTime;
            nativeProof=new(proof,title,from.Address,local.ToString("dd/MM/yyyy HH:mm",Spanish),
                DecodeField(header.GetProperty("to").GetString()!),DecodeField(header.GetProperty("cc").GetString()!),local);
            if((await Run("proof-bound",new {},ct)).GetBoolean()) return true;
            nativeProof=null;
            return false;
        }
        finally
        {
            if(nativeProof==null && !edge.Invalid)
            {
                using var clear=new CancellationTokenSource(TimeSpan.FromSeconds(3));
                await Run("proof-clear",new {proof},clear.Token);
            }
        }
    }

    private static string ElementId(JsonElement el)=>el.GetProperty("element-6066-11e4-a52e-4f735466cecf").GetString()!;
    private async Task CloseDisclosure(string operation, object args)
    {
        using var cleanup=new CancellationTokenSource(TimeSpan.FromSeconds(4));
        var close=await Run(operation,args,cleanup.Token);
        if(close.ValueKind==JsonValueKind.Object) await edge.Click(ElementId(close),cleanup.Token);
        else await edge.Escape(cleanup.Token);
        await Run("control-clear",args,cleanup.Token);
    }

    private async Task<JsonElement> MessageDetails(CancellationToken ct,string token,JsonElement trigger=default,string? proof=null)
    {
        var args=new {token,proof};
        if(trigger.ValueKind!=JsonValueKind.Object) trigger=await Run("details-start",args,ct);
        if(trigger.ValueKind!=JsonValueKind.Object)
        {
            batchLog?.Event("Detalles del mensaje","menú del mensaje sin identificar");
            return default;
        }
        string stage="menú del mensaje";
        try
        {
            await edge.Click(ElementId(trigger),ct);
            for(int step=0;step<2;step++)
            {
                var item=await Wait(async ()=>
                {
                    var v=await Run("details-action",new {token,submenu=step!=0},ct);
                    return v.ValueKind==JsonValueKind.Object?v.GetRawText():null;
                },"cabecera-nombre",2,ct);
                var action=JsonSerializer.Deserialize<JsonElement>(item);
                var element=ElementId(action.GetProperty("element"));
                if(action.GetProperty("kind").GetString()=="details")
                {
                    await edge.Click(element,ct);stage="ventana de detalles";break;
                }
                stage="submenú Ver";
                // Some Fluent menus open on pointer entry and close again when clicked.
                await edge.Hover(element,ct);
                bool shown=false;
                for(int probeDelay=0;probeDelay<4 && !shown;probeDelay++)
                {
                    await Task.Delay(120,ct);
                    shown=(await Run("details-action",new {token,submenu=true},ct)).ValueKind==JsonValueKind.Object;
                }
                if(!shown) await edge.Click(element,ct);
            }
            string data=await Wait(async ()=>
            {
                var m=await Run("details-values",args,ct);
                return m.ValueKind==JsonValueKind.Object?m.GetRawText():null;
            },"cabecera-nombre",3,ct);
            batchLog?.Event("Detalles del mensaje","cabecera oficial leída");
            return JsonSerializer.Deserialize<JsonElement>(data);
        }
        catch(WebExportException e) when(e.Code=="cabecera-nombre") { batchLog?.Event("Detalles del mensaje","se detuvo en "+stage);return default; }
        finally { await CloseDisclosure("details-close",args); }
    }
}
