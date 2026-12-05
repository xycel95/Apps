'use strict';
const Backups = (() => {
  const interval = 5 * 60 * 1000;
  const key = 'copia-completa-archivo';
  const permission = {mode: 'readwrite'};
  const editorTitle = 'Turnos Bell · Cuadrantes';
  const confirmTitle = 'Turnos Bell · Confirmar salida';
  const doneTitle = 'Turnos Bell · Salida confirmada';
  const sessionId = new URLSearchParams(location.hash.split('?')[1] || '').get('ventana');
  let marker = /^[0-9a-f]{16}$/.test(sessionId || '') ? ' [' + sessionId + ']' : '';
  document.title = editorTitle + marker;
  if (marker) setTimeout(() => { document.title = document.title.replace(marker, ''); marker = ''; }, 12000);
  let settings = null, timer = 0, queue = Promise.resolve(), problem = '', ready = false, closing = false;
  const supported = () => typeof window.showSaveFilePicker === 'function';
  const jsonTypes = [{description:'Copia de Turnos Bell', accept:{'application/json':['.json']}}];
  const timestamp = n => new Date(n).toLocaleString('es-ES', {dateStyle:'short', timeStyle:'medium'});
  const label = () => problem ? 'Revisar copia' : settings ? 'Copia cada 5 min' : 'Configurar copia';
  function buttons() {
    return btn('Abrir archivo', 'open-restaurant', 'folder', 'small') + btn('Guardar copia', 'save-complete', 'down', 'small') +
      '<button class="btn small" type="button" data-do="backup-settings" title="Copia automática cada cinco minutos">' +
      ic('clock') + '<span data-backup-label>' + E(label()) + '</span></button>' +
      ib('Salir de Turnos Bell', 'app-exit', 'exit');
  }
  function refresh() {
    for (const el of $$('[data-backup-label]')) {
      el.textContent = label();
      el.parentElement.title = problem || (settings?.last ? 'Última copia completa · ' + timestamp(settings.last) : 'Elegir dónde guardar la copia completa');
    }
    if ($('#backup-status')) $('#backup-status').textContent = status();
  }
  function status() {
    if (problem) return problem;
    if (!settings) return 'Elige dónde guardar el archivo de copia completa.';
    return settings.last ? 'Última copia guardada el ' + timestamp(settings.last) + '.' : 'La primera copia se guardará cuando completes el alta del restaurante.';
  }
  function persist(value) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction('datos', 'readwrite');
      tx.objectStore('datos').put(value, key);
      tx.oncomplete = resolve;
      tx.onabort = () => reject(tx.error || Error('No se pudo recordar la ubicación.'));
    });
  }
  function exclusive(fn) {
    const run = () => navigator.locks ? navigator.locks.request('turnos-bell-copia-completa', fn) : fn();
    const job = queue.then(run, run);
    queue = job.catch(() => {});
    return job;
  }
  function schedule() {
    clearTimeout(timer);
    if (!settings || demo || !st || closing) return;
    const wait = settings.last && !problem ? Math.min(interval, Math.max(100, interval - (Date.now() - settings.last))) : interval;
    timer = setTimeout(() => save('auto').catch(() => {}), wait);
  }
  async function write(config, record) {
    const stream = await config.handle.createWritable();
    try {
      await stream.write(JSON.stringify(record.data, null, 2));
      await stream.close();
    } catch (error) {
      try { await stream.abort(); } catch {}
      throw error;
    }
    const saved = {...config, last:Date.now(), revision:record.rev};
    await persist(saved);
    settings = saved;
    problem = '';
  }
  function describeError(error) {
    if (error.name === 'NotAllowedError' || error.name === 'SecurityError') return 'Hace falta permiso para escribir la copia. Pulsa «Autorizar archivo» o elige otra ubicación.';
    if (error.name === 'NotFoundError') return 'El archivo o su carpeta ya no están disponibles. Elige otra ubicación.';
    return 'No se pudo guardar la copia completa. ' + (error.message || 'Comprueba el espacio disponible y la ubicación.');
  }
  async function save(mode) {
    if (!db || demo || !st) return;
    try {
      await exclusive(async () => {
        await chain;
        const config = await loadRec(key);
        if (!config) throw Error('Elige primero el archivo de copia.');
        settings = config;
        if (mode === 'auto' && !problem && Date.now() >= config.last && Date.now() - config.last < interval) return;
        if (await config.handle.queryPermission(permission) !== 'granted')
          throw new DOMException('Permiso de escritura pendiente', 'NotAllowedError');
        const record = await loadRec('actual');
        if (record?.data) await write(config, record);
      });
    } catch (error) {
      problem = describeError(error);
      throw Error(problem);
    } finally { refresh(); schedule(); }
  }
  async function useFile(handle) {
    await exclusive(async () => {
      await chain;
      const config = {handle, last:0, revision:0};
      const record = !demo && await loadRec('actual');
      if (record?.data) await write(config, record);
      else { await persist(config); settings = config; problem = ''; }
    });
    refresh();
    schedule();
    if (closing) askExit(); else closeModal();
  }
  async function choose() {
    if (!supported()) return settingsDialog(true);
    let handle;
    try {
      handle = await window.showSaveFilePicker({id:'turnos-bell-copia', suggestedName:'TurnosBell_copia_completa.json',types:jsonTypes});
      const file = await handle.getFile();
      if (file.size && (!settings || !await handle.isSameEntry(settings.handle))) {
        if (!st && file.size <= 100 * 1024 * 1024) {
          let previous;
          try { previous = C.validate(JSON.parse(await file.text())); } catch {}
          if (previous) {
            modal('Continuar con esta copia', previous.store, '<p>Este archivo contiene ' + previous.weeks.length +
              (previous.weeks.length === 1 ? ' semana guardada.' : ' semanas guardadas.') +
              ' Puedes recuperar el restaurante y seguir guardando aquí.</p>' + btn('Elegir otro archivo', 'choose-backup', 'folder'),
              'Abrir esta copia', () => activate(handle, false),
              {onDismiss:() => settingsDialog(true)});
            return;
          }
        }
        modal('El archivo ya contiene datos', file.name,
          '<p>La próxima copia sustituirá el contenido de este archivo. Puedes elegir otro nombre para conservarlo.</p>' +
          btn('Elegir otro archivo', 'choose-backup', 'folder'), 'Usar este archivo', () => useFile(handle),
          {onDismiss:() => settingsDialog(!settings)});
        return;
      }
      await useFile(handle);
    } catch (error) {
      if (error.name !== 'AbortError') { problem = describeError(error); refresh(); settingsDialog(!settings); }
    }
  }
  async function readRestaurant(handle) {
    const file = await handle.getFile();
    if (file.size > 100 * 1024 * 1024) throw Error('El archivo supera 100 MB.');
    let data;
    try { data = JSON.parse(await file.text()); } catch { throw Error('El archivo no contiene una copia JSON de Turnos Bell.'); }
    return {data:C.validate(data), modified:file.lastModified};
  }
  async function activate(handle, create) {
    await exclusive(async () => {
      await chain;
      const source = create ? {data:null, modified:0} : await readRestaurant(handle);
      if (create && (await handle.getFile()).size) throw Error('El archivo ya contiene datos. Elige un nombre nuevo.');
      const config = {handle, last:source.modified};
      await mutate(() => source.data, {config});
      settings = {...config, revision:rev};
      problem = '';
    });
    closeModal(); refresh(); schedule();
    if (st) toast('Restaurante abierto · ' + st.store);
  }
  async function switchDialog(handle, create) {
    if (settings && await handle.isSameEntry(settings.handle)) {
      if (create) throw Error('Ese archivo pertenece al restaurante abierto. Elige un nombre nuevo.');
      closeModal(); toast('Este restaurante ya está abierto'); return;
    }
    const target = create ? null : await readRestaurant(handle);
    await chain;
    const dirty = st && (!settings || settings.revision !== rev);
    const info = create ? 'Se abrirá el alta de un nuevo restaurante.' : target.data.store + ' · ' + target.data.weeks.length +
      (target.data.weeks.length === 1 ? ' semana' : ' semanas');
    let busy = false;
    async function change(keep) {
      if (busy) return false;
      busy = true;
      try {
        if (keep && dirty && !settings) {
          await choose();
          if (settings) await switchDialog(handle, create);
          return false;
        }
        if (await handle.requestPermission(permission) !== 'granted') throw Error('Autoriza la escritura para guardar los cambios de esta tienda en su archivo.');
        if (keep && dirty) await save('manual');
        await activate(handle, create);
        return false;
      } finally { busy = false; }
    }
    modal(create ? 'Crear restaurante' : 'Abrir restaurante', handle.name,
      '<p><strong>' + E(info) + '</strong></p>' +
      (dirty ? '<p>Hay cambios de <strong>' + E(st.store) + '</strong> pendientes de copiar. ¿Quieres guardarlos antes de cambiar de tienda?</p>' :
        '<p>Las copias automáticas de este restaurante se guardarán en este archivo.</p>'),
      dirty ? 'Guardar y cambiar' : create ? 'Empezar' : 'Abrir restaurante', () => change(true),
      {left:dirty ? '<button class="btn small" id="switch-without" type="button">Cambiar sin guardar copia</button>' : '',
        setup(form) {const skip = $('#switch-without',form); if (skip) skip.onclick = () => change(false).catch(showError);},
        onDismiss:() => {if (!settings) settingsDialog(true);}});
  }
  async function openRestaurant() {
    if (typeof window.showOpenFilePicker !== 'function') { handlers.restore(); return; }
    try {
      const [handle] = await window.showOpenFilePicker({id:'turnos-bell-copia',types:jsonTypes,multiple:false});
      await switchDialog(handle, false);
    } catch (error) {
      if (error.name !== 'AbortError') showError(error);
    }
  }
  async function newRestaurant() {
    if (!supported()) { settingsDialog(true); return; }
    try {
      const handle = await window.showSaveFilePicker({id:'turnos-bell-copia',suggestedName:'TurnosBell_restaurante.json',types:jsonTypes});
      if ((await handle.getFile()).size) throw Error('Elige un nombre nuevo para crear el restaurante. También puedes abrir el archivo existente.');
      if (!st && !settings) await useFile(handle);
      else await switchDialog(handle, true);
    } catch (error) {
      if (error.name !== 'AbortError') showError(error);
    }
  }
  async function restoreImported(data) {
    await exclusive(async () => {
      await mutate(() => C.copy(data), {config:null});
      settings = null; problem = '';
    });
    schedule(); refresh(); settingsDialog(true);
  }
  async function authorize() {
    if (!settings) return choose();
    try {
      if (await settings.handle.requestPermission(permission) !== 'granted')
        throw new DOMException('Permiso pendiente', 'NotAllowedError');
      if (st) await save('manual'); else problem = '';
      refresh();
      if (closing) askExit(); else closeModal();
    } catch (error) {
      if (error.name === 'NotAllowedError') problem = describeError(error);
      else if (!problem) problem = error.message;
      refresh(); settingsDialog(false);
    }
  }
  function settingsDialog(first=false) {
    const file = settings ? '<p><strong>Archivo</strong> · ' + E(settings.handle.name) + '</p>' : '';
    const action = supported() ? (!st && !settings ? btn('Crear restaurante', 'new-restaurant', 'plus', 'primary') :
      btn(settings ? 'Cambiar ubicación' : 'Elegir ubicación', 'choose-backup', 'folder', settings ? '' : 'primary')) :
      '<p class="note">Abre TurnosBell.exe con Microsoft Edge para elegir un archivo de copia automática. Desde el cuadrante puedes descargar una copia completa.</p>';
    modal(first ? (!st ? 'Archivos de restaurante' : 'Elige dónde guardar la copia') : 'Copia automática', 'Copia completa del restaurante',
      '<p>Elige una carpeta y un nombre de archivo. Mientras Turnos Bell esté abierta, guardará todas las semanas, el equipo, los contratos, las reglas y los eventos cada cinco minutos.</p>' +
      file + '<p id="backup-status" role="status">' + E(status()) + '</p><div class="actions">' +
      (settings && problem ? btn('Autorizar archivo', 'authorize-backup', 'shield', 'primary') : '') + action +
      (!closing ? btn('Abrir archivo', 'open-restaurant', 'folder') : '') +
      (st && !closing && settings && supported() ? btn('Crear restaurante', 'new-restaurant', 'plus') : '') +
      (st && !demo ? btn('Descargar otra copia', 'backup', 'down') : '') + '</div>', '', null,
      {cancelLabel:first && supported() && !settings && !closing ? 'Salir de Turnos Bell' : 'Cerrar',
        onDismiss:() => {if (closing || (first && supported() && !settings)) askExit();}});
  }
  async function manual() {
    if (!supported() && !settings) return handlers.backup();
    if (!settings) return settingsDialog(true);
    try { await save('manual'); toast('Copia completa guardada'); }
    catch { settingsDialog(); }
  }
  function finish() {
    clearTimeout(timer);
    closeModal();
    document.title = doneTitle + marker;
    $('#app').innerHTML = '<main class="hero"><section class="box"><h1>Saliendo de Turnos Bell…</h1></section></main>';
    if (!/^#(escritorio|sin-actualizador)(-salida)?(\?|$)/.test(location.hash)) window.close();
  }
  function backToWork() {
    closing = false;
    document.title = editorTitle + marker;
    if (location.hash.includes('salida')) history.replaceState(null, '', location.href.replace('-salida', ''));
    closeModal(); render(); schedule();
    if (!settings && supported()) settingsDialog(true);
  }
  function askExit() {
    closing = true;
    clearTimeout(timer);
    document.title = confirmTitle + marker;
    if (!st || demo) { finish(); return; }
    modal('¿Guardar una copia antes de salir?', st.store,
      '<p>Puedes actualizar el archivo con todas las semanas y sus datos antes de cerrar Turnos Bell.</p>' +
      (settings ? '<p><strong>Archivo</strong> · ' + E(settings.handle.name) + '</p>' : '') +
      (problem ? '<p class="note" role="alert">' + E(problem) + '</p>' : ''),
      'Guardar y salir', async () => {
        if (!settings || problem) { settingsDialog(!settings); return false; }
        try { await save('manual'); finish(); } catch { settingsDialog(); }
        return false;
      }, {cancelLabel:'Volver al horario', onDismiss:backToWork,
        left:btn('Salir sin guardar copia', 'exit-without-copy', '', 'small')});
  }
  async function start() {
    if (!db) return;
    settings = (await loadRec(key)) || null;
    ready = true;
    if (location.hash.includes('-salida')) { askExit(); return; }
    if (demo) return;
    if (!settings) { settingsDialog(true); return; }
    try {
      if (await settings.handle.queryPermission(permission) !== 'granted')
        throw new DOMException('Permiso pendiente', 'NotAllowedError');
      if (st && Date.now() - settings.last >= interval) await save('auto');
    } catch (error) {
      if (!problem) problem = describeError(error);
      settingsDialog();
    }
    refresh(); schedule();
  }
  function firstRestaurant() {
    if (ready && settings && !demo && st) save('manual').catch(() => {});
  }
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && ready && settings && st && !demo && !closing && Date.now() - settings.last >= interval)
      save('auto').catch(() => {});
  });
  handlers['choose-backup'] = choose;
  handlers['open-restaurant'] = openRestaurant;
  handlers['new-restaurant'] = newRestaurant;
  handlers['authorize-backup'] = authorize;
  handlers['backup-settings'] = () => settingsDialog(!settings);
  handlers['save-complete'] = manual;
  handlers['app-exit'] = askExit;
  handlers['exit-without-copy'] = async () => { await chain; await queue; finish(); };
  return {buttons, start, firstRestaurant, restoreImported};
})();
