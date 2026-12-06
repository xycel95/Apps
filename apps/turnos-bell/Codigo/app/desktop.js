'use strict';
const APP_VERSION = '@VERSION@';
const launchId = new URLSearchParams(location.hash.split('?')[1] || '').get('ventana');
const desktopSession = /^[0-9a-f]{16}$/.test(launchId || '') ? launchId : '';
function desktopButtons() {
  const choices = [['sistema','Tema del sistema'],['claro','Tema claro'],['oscuro','Tema oscuro']];
  return '<div class="desktop-tools"><label class="theme-control">'+ic('sun')+
    '<span class="sr">Tema de la aplicación</span><select aria-label="Tema de la aplicación" data-theme-choice>'+
    options(choices,Theme.value())+'</select></label>'+
    btn('Sugerencias y errores','feedback','comment','small')+
    '<button type="button" class="btn small update-button" data-do="update" title="Buscar actualizaciones · Versión '+APP_VERSION+'">'+
    ic('refresh')+'<span>Buscar actualizaciones</span></button></div>';
}
document.addEventListener('change', event => {
  if (event.target.matches('[data-theme-choice]')) Theme.select(event.target.value);
});
window.addEventListener('storage', () => {
  document.querySelectorAll('[data-theme-choice]').forEach(s => s.value = Theme.value());
});

const UpdateUI = (() => {
  const releaseRoot = 'https://raw.githubusercontent.com/xycel95/Apps/turnos-bell/apps/turnos-bell/';
  const sessionKey = 'turnos-bell.aviso-actualizacion';
  const savedFormKey = 'turnos-bell.reapertura';
  let startupChecked = false, lookup = null, offeredVersion = '';
  const versionPattern = /^(?:0|[1-9]\d{0,4})(?:\.(?:0|[1-9]\d{0,4})){2}$/;
  function validVersion(version) {
    return typeof version === 'string' && versionPattern.test(version) &&
      version.split('.').every(part => Number(part) <= 65535);
  }
  function newer(version) {
    if (!validVersion(version)) return false;
    const installed = APP_VERSION.split('.').map(Number);
    const published = version.split('.').map(Number);
    for (let i = 0; i < installed.length; i++) {
      if (published[i] !== installed[i]) return published[i] > installed[i];
    }
    return false;
  }
  async function readChannel() {
    if (navigator.onLine === false) throw Error('red');
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    try {
      const response = await fetch(releaseRoot + 'actualizaciones/estable.txt', {
        signal: controller.signal, credentials: 'omit', cache: 'no-store', redirect: 'error', referrerPolicy: 'no-referrer'
      });
      if (!response.ok) throw Error('red');
      const text = await response.text();
      const fields = text.split('\n');
      const version = fields[1]?.slice(8);
      if (text.length > 200 || fields.length !== 5 || fields[0] !== 'TurnosBell/1' ||
          fields[1] !== 'version=' + version || !validVersion(version) ||
          !/^size=[1-9]\d{0,7}$/.test(fields[2]) || Number(fields[2].slice(5)) > 40 * 1024 * 1024 ||
          !/^sha256=[0-9a-f]{64}$/.test(fields[3]) || fields[4] !== '') throw Error('canal');
      return version;
    } finally { clearTimeout(timer); }
  }
  function checkChannel() {
    if (!lookup) lookup = readChannel().finally(() => { lookup = null; });
    return lookup;
  }
  function showOffer(version = '') {
    offeredVersion = newer(version) ? version : '';
    $('#update-version').textContent = offeredVersion;
    $('#update-offer').hidden = !offeredVersion;
    if (desktopSession) {
      try { localStorage.setItem(sessionKey, JSON.stringify({session: desktopSession, version: offeredVersion})); }
      catch { /* La comprobación de esta ventana también funciona sin almacenamiento. */ }
    }
  }
  let manualRequested = false;
  async function checkOnOpen() {
    if (startupChecked || !desktopSession || location.protocol !== 'file:' ||
        !/^#(?:escritorio|sin-actualizador)\?/.test(location.hash)) return;
    startupChecked = true;
    try {
      const previous = JSON.parse(localStorage.getItem(sessionKey));
      if (previous?.session === desktopSession) {
        if (navigator.onLine !== false) showOffer(previous.version);
        return;
      }
    } catch { /* Una sesión nueva puede comprobar igualmente el canal. */ }
    showOffer();
    try {
      const version = await checkChannel();
      if (!manualRequested && navigator.onLine !== false) showOffer(version);
    } catch { /* Un fallo de red al arrancar no interrumpe el cuadrante. */ }
  }
  function dismissOffer() {
    const hadFocus = $('#update-offer').contains(document.activeElement);
    showOffer();
    if (hadFocus) document.querySelector('[data-do="update"]')?.focus();
  }
  async function manualCheck() {
    manualRequested = true;
    showOffer();
    const form = modal('Buscar actualizaciones', 'Turnos Bell ' + APP_VERSION,
      '<p role="status">Consultando la versión publicada…</p>');
    try {
      const version = await checkChannel();
      if (!form.isConnected || !$('#dialog').open) return;
      if (newer(version)) {
        closeModal(); showOffer(version);
        $('#update-offer [data-do="install-update"]').focus();
      } else message('Ya tienes la última versión', 'Turnos Bell ' + APP_VERSION + ' está al día.');
    } catch (error) {
      if (form.isConnected && $('#dialog').open)
        message('No se pudo comprobar la versión', error.message === 'canal' ? errors.canal :
          'Comprueba la conexión a Internet y vuelve a intentarlo cuando quieras.');
    }
  }
  const progress = {
    buscando:'Consultando la versión publicada en GitHub…',
    descargando:'Descargando y comprobando la nueva versión…',
    instalando:'Instalando la actualización…'
  };
  const errors = {
    red:'No se pudo consultar o descargar la versión publicada en GitHub. Comprueba la conexión e inténtalo de nuevo.',
    canal:'La información de versión publicada tiene un formato que esta aplicación no reconoce.',
    integridad:'La descarga no coincide con la versión, el tamaño o la huella SHA-256 publicados.',
    disco:'Windows no ha podido guardar la descarga. Comprueba el espacio disponible y los permisos de la carpeta local.',
    instalacion:'No se ha podido activar la nueva versión. Vuelve a abrir Turnos Bell para recuperar la versión disponible.',
    ocupado:'Ya hay una comprobación en otra ventana. Espera a que termine antes de repetirla.'
  };
  function reloadAndKeepForm() {
    const fields = {};
    for (const id of ['setup1','setup2']) {
      const form = document.getElementById(id);
      if (form) for (const [k,v] of new FormData(form)) if (typeof v==='string') fields[k]=v;
    }
    const resume = {wizard:st?null:wizard,fields,view,demo:demo?st:null};
    try { sessionStorage.setItem(savedFormKey,JSON.stringify(resume)); }
    catch {
      if (Object.keys(fields).length) {
        message('Actualización instalada','Se abrirá la nueva versión cuando vuelvas a entrar. Puedes terminar de configurar tu equipo en esta ventana.');
        return;
      }
    }
    location.reload();
  }
  function resume() {
    let saved;
    try {
      const raw=sessionStorage.getItem(savedFormKey);
      sessionStorage.removeItem(savedFormKey);
      if (!raw) return;
      saved=JSON.parse(raw);
    } catch { return; }
    if (!st && saved.demo) { st=C.validate(saved.demo);demo=true; }
    if (!st && saved.wizard) {
      wizard=saved.wizard;
      // Antes de 1.2 el puesto podía estar escrito en el formulario y aún sin confirmar.
      if (wizard.week && !wizard.roles) {
        wizard.roles=C.rolesFromWeeks([wizard.week]);
        wizard.week.team.forEach((person, i) => {
          const field='r'+i, name=saved.fields?.[field];
          if (typeof name==='string' && name.trim() && name.length<=160)
            saved.fields[field]=C.addRole(wizard.roles,name,true);
        });
      }
    }
    if (nav.some(([key])=>key===saved.view)) view=saved.view;
    render();
    const form=document.querySelector('#setup1,#setup2');
    if (form) for (const [name,val] of Object.entries(saved.fields||{})) {
      const input=form.elements.namedItem(name);
      if(input && typeof val==='string') input.value=val;
    }
    toast('Turnos Bell '+APP_VERSION+' está lista.');
  }
  function install() {
    if (!offeredVersion) return;
    const versionToInstall = offeredVersion;
    dismissOffer();
    if (!desktopSession || location.protocol!=='file:' || location.hash.startsWith('#sin-actualizador')) {
      const link = document.createElement('a');
      link.href = releaseRoot + 'descargas/versiones/' + versionToInstall + '/TurnosBell.exe';
      link.target = '_blank'; link.rel = 'noopener noreferrer';
      link.textContent = 'Descargar TurnosBell.exe';
      modal('Actualizar Turnos Bell', 'Versión ' + versionToInstall,
        '<p>Descarga y abre el ejecutable para usar la nueva versión.</p>' + link.outerHTML);
      return;
    }
    const random=new Uint8Array(16);
    crypto.getRandomValues(random);
    const token=[...random].map(x=>x.toString(16).padStart(2,'0')).join('');
    modal('Actualizar Turnos Bell','Turnos Bell '+APP_VERSION,
      '<p id="update-status" role="status">Abriendo el actualizador de Windows…</p>'+
      '<p class="hint" id="update-hint">Si Edge pide permiso para abrir Turnos Bell, elige «Abrir».</p>');
    let polling=true, timer=0, pending=null;
    const began=Date.now();
    const stop=()=>{polling=false;clearTimeout(timer);if(pending){pending.onload=pending.onerror=null;pending.remove();pending=null;}};
    cleanModal=stop;
    function finish(title,detail) { stop();message(title,detail); }
    function poll() {
      if (!polling) return;
      if (Date.now()-began>120000) {
        finish('Comprobación sin respuesta','Windows no ha comunicado el resultado. Puedes volver a buscar actualizaciones o abrir TurnosBell.exe de nuevo.');
        return;
      }
      const css=document.createElement('link');
      css.rel='stylesheet';
      css.href='turnos-update-'+token+'.css?t='+Date.now();
      pending=css;
      const next=()=>{css.remove();pending=null;if(polling) timer=setTimeout(poll,650);};
      css.onerror=next;
      css.onload=()=>{
        if (!polling) return;
        const style=getComputedStyle(document.documentElement);
        const id=style.getPropertyValue('--tb-solicitud').trim();
        const state=style.getPropertyValue('--tb-estado').trim();
        const raw=style.getPropertyValue('--tb-version').trim();
        const version=/^v\d{1,5}_\d{1,5}_\d{1,5}$/.test(raw)?raw.slice(1).replaceAll('_','.'):'';
        if(id!=='t'+token || !version) {next();return;}
        if(Object.hasOwn(progress,state)) {
          $('#update-status').textContent=progress[state];$('#update-hint').textContent='Puedes seguir usando el cuadrante si cierras esta ventana.';
        } else if(state==='aldia') {
          if(version!==APP_VERSION) {stop();chain.then(reloadAndKeepForm);return;}
          finish('Ya tienes la última versión','Turnos Bell '+version+' está al día.');return;
        } else if(state==='listo') {
          stop();$('#update-status').textContent='Versión '+version+' instalada. Abriendo el cuadrante…';
          chain.then(reloadAndKeepForm);return;
        } else if(Object.hasOwn(errors,state)) {
          finish('Actualización pendiente',errors[state]);return;
        }
        next();
      };
      document.head.append(css);
    }
    timer=setTimeout(poll,450);
    /* El clic abre el manejador por usuario. El único argumento es un identificador de estado. */
    const link=document.createElement('a');
    link.href='xycel-turnosbell://actualizar/'+token;
    document.body.append(link);link.click();link.remove();
  }
  return {checkOnOpen,manualCheck,dismissOffer,install,resume};
})();
handlers.update=UpdateUI.manualCheck;
handlers['dismiss-update']=UpdateUI.dismissOffer;
handlers['install-update']=UpdateUI.install;
