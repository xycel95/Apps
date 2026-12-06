'use strict';
(() => {
  const channel = 'https://raw.githubusercontent.com/xycel95/Apps/turnos-bell/apps/turnos-bell/actualizaciones/sugerencias.txt';
  const types = {
    sugerencia: {label:'Sugerencia', hint:'Se enviará tu sugerencia.', sent:'Sugerencia enviada'},
    cambio: {label:'Propuesta de cambio', hint:'Se enviará tu propuesta de cambio.', sent:'Propuesta de cambio enviada'},
    error: {label:'Error', hint:'Se enviará tu aviso de error.', sent:'Aviso de error enviado'}
  };
  const responses = {
    datos: 'Revisa el tipo de aviso y escribe un mensaje de hasta 4.000 caracteres.',
    limite: 'El servicio ha alcanzado su límite de envíos. Tu texto sigue aquí para intentarlo más tarde.',
    ocupado: 'Hay otro envío en curso. Vuelve a pulsar Enviar dentro de unos segundos.',
    pendiente: 'El servicio aún no ha confirmado tu aviso. Puedes reintentarlo conservando este mensaje.',
    servicio: 'El servicio de correo está temporalmente indisponible. Puedes volver a intentarlo con el mismo texto.'
  };
  let draft = {type:'sugerencia', text:'', id:''};

  function randomId() {
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    return Array.from(bytes, byte => byte.toString(16).padStart(2,'0')).join('');
  }

  // Google presenta la respuesta dentro de uno o más marcos aislados. Solo
  // aceptamos la confirmación de nuestro propio envío y de ese marco concreto.
  function isReceiptFrame(source, frame) {
    for (let depth=0; source && depth<6; depth++) {
      if (source===frame) return true;
      if (source===source.parent) break;
      source=source.parent;
    }
    return false;
  }

  async function send(report, signal) {
    const config = await fetch(channel,{signal, credentials:'omit', referrerPolicy:'no-referrer', cache:'no-store'});
    if (!config.ok) throw new Error(responses.servicio);
    const deployment = (await config.text()).trim();
    if (!/^[A-Za-z0-9_-]{30,180}$/.test(deployment)) throw new Error(responses.servicio);
    const attempt = randomId();
    const frame = document.createElement('iframe');
    frame.hidden = true;
    frame.name = 'tb-feedback-'+attempt;
    frame.title = 'Confirmación del envío';
    frame.referrerPolicy = 'no-referrer';
    frame.setAttribute('sandbox','allow-forms allow-scripts allow-same-origin');
    const envelope = document.createElement('form');
    envelope.hidden = true;
    envelope.method = 'POST';
    envelope.acceptCharset = 'UTF-8';
    envelope.target = frame.name;
    envelope.action = 'https://script.google.com/macros/s/'+deployment+'/exec';
    const fields = {id:report.id, intento:attempt, tipo:report.type, version:APP_VERSION, mensaje:report.text};
    for (const [name,value] of Object.entries(fields)) {
      const input = document.createElement('input');
      input.type='hidden'; input.name=name; input.value=value;
      envelope.append(input);
    }
    document.body.append(frame,envelope);
    try {
      return await new Promise((resolve,reject) => {
        function cleanup() {
          window.removeEventListener('message',onReceipt);
          signal.removeEventListener('abort',onAbort);
        }
        function onAbort() { cleanup(); reject(new Error('Espera finalizada.')); }
        function onReceipt(event) {
          if (!/^https:\/\/(?:script\.google\.com|(?:[a-z0-9-]+\.)*script\.googleusercontent\.com|[a-z0-9-]+-script\.googleusercontent\.com)$/.test(event.origin)) return;
          const result = event.data;
          if (result?.app!=='TurnosBell' || result.id!==report.id || result.intento!==attempt ||
              !isReceiptFrame(event.source,frame.contentWindow)) return;
          cleanup();
          if (result.estado==='enviado') resolve();
          else reject(new Error(Object.hasOwn(responses,result.estado) ? responses[result.estado] : responses.servicio));
        }
        window.addEventListener('message',onReceipt);
        signal.addEventListener('abort',onAbort,{once:true});
        if (signal.aborted) { onAbort(); return; }
        try { envelope.submit(); }
        catch (error) { cleanup(); reject(error); }
      });
    } finally { envelope.remove(); frame.remove(); }
  }

  handlers.feedback = () => {
    const choices = Object.entries(types).map(([id,type])=>[id,type.label]);
    const body = field('Tipo de aviso',sel('tipo',choices,draft.type,'aria-describedby="feedback-hint"')) +
      field('Mensaje','<textarea name="mensaje" rows="6" required maxlength="4000" autofocus>'+E(draft.text)+'</textarea>') +
      '<p class="hint" id="feedback-hint" aria-live="polite">'+E(types[draft.type].hint)+'</p>'+
      '<p id="feedback-status" role="status" aria-live="polite"></p>';
    let active = true;
    let request;
    const form = modal('Sugerencias y errores','',body,'Enviar',async (_,form) => {
      remember();
      const type = form.elements.tipo.value, text = form.elements.mensaje.value.trim();
      if (!text) throw new Error('Escribe un mensaje antes de enviarlo.');
      if (!draft.id) draft.id=randomId();
      const report = {id:draft.id,type,text};
      const status = $('#feedback-status',form);
      $('#form-error',form).textContent='';
      status.textContent='Enviando mensaje…';
      form.elements.tipo.disabled=true;
      form.elements.mensaje.readOnly=true;
      request=new AbortController();
      const timeout=setTimeout(()=>request.abort(),40000);
      try {
        await send(report,request.signal);
        if (active) {
          draft={type:'sugerencia',text:'',id:''};
          message(types[type].sent,'Gracias por escribir.');
        }
      } catch (error) {
        if (active) {
          const detail = Object.values(responses).includes(error.message) ? error.message :
            'No se ha podido confirmar el envío. Comprueba la conexión y vuelve a pulsar Enviar. Tu mensaje sigue aquí.';
          $('#form-error',form).textContent=detail;
        }
      } finally {
        clearTimeout(timeout);
        status.textContent='';
        form.elements.tipo.disabled=false;
        form.elements.mensaje.readOnly=false;
      }
      return false;
    });
    function remember() {
      const type=form.elements.tipo.value, text=form.elements.mensaje.value;
      if (type!==draft.type) $('#feedback-hint',form).textContent=types[type].hint;
      if (type!==draft.type || text.trim()!==draft.text.trim()) draft.id='';
      draft.type=type; draft.text=text;
    }
    form.addEventListener('input',remember);
    form.addEventListener('change',remember);
    cleanModal=()=>{ active=false; if (request) request.abort(); };
  };
})();
