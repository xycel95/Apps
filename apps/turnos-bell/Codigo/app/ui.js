'use strict';
const C = Core,
  $ = (s, root=document) => root.querySelector(s),
  $$ = (s, root=document) => [...root.querySelectorAll(s)];
const E = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const Ipaths = {
  comment: '<path d="M5 4h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-6 4V6a2 2 0 0 1 2-2zM7 9h10M7 13h7"/>',
  exit: '<path d="M10 4H4v16h6m-2-8h13m-5-5 5 5-5 5"/>',
  grid: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 11h18M9 11v9m6-9v9"/>',
  jobs: '<rect x="3" y="7" width="18" height="14" rx="2"/><path d="M8 7V4h8v3M3 12c5 3 13 3 18 0m-9 0v3"/>',
  team: '<circle cx="9" cy="8" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2m1-15a3 3 0 0 1 0 6m2 3a5 5 0 0 1 3 5"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',
  layers: '<path d="m3 7 9-5 9 5-9 5zM3 12l9 5 9-5M3 17l9 5 9-5"/>',
  event: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18m-9 3v5m-2.5-2.5h5"/>',
  history: '<path d="M3 10a9 9 0 1 1 2 8M3 4v6h6m3-4v6l3 2"/>',
  file: '<path d="M5 3h9l5 5v13H5zM14 3v6h5M8 13h8m-8 4h6"/>',
  store: '<path d="M4 10v10h16V10M2 9l2-6h16l2 6c-1 3-4 3-5 0-1 3-4 3-5 0-1 3-4 3-5 0-1 3-4 3-5 0zm6 11v-6h5v6"/>',
  spark: '<path d="m4 20 9-9 3 3-9 9zM15 2l1.2 3.8L20 7l-3.8 1.2L15 12l-1.2-3.8L10 7l3.8-1.2zM5 4v4M3 6h4m13 7v4m-2-2h4"/>',
  down: '<path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/>',
  up: '<path d="M12 16V4m-5 5 5-5 5 5M3 16v5h18v-5"/>',
  print: '<path d="M7 8V3h10v5M7 17H3V9h18v8h-4M7 14h10v7H7zm10-2h1"/>',
  left: '<path d="m14 5-7 7 7 7"/>',
  right: '<path d="m9 5 7 7-7 7"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  x: '<path d="m6 6 12 12M18 6 6 18"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 1 1 8 0v3"/>',
  check: '<path d="m4 12 5 5L20 6"/>',
  edit: '<path d="m14 5 5 5M4 20l5-1L21 7l-4-4L5 15z"/>',
  bars: '<path d="M4 20h17M7 16v-5m5 5V6m5 10V3"/>',
  alert: '<path d="m12 3 10 18H2zM12 9v5m0 3v.2"/>',
  bell: '<path d="M3 17h18l-3-4V9a6 6 0 0 0-12 0v4zM10 20h4"/>',
  menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',
  copy: '<rect x="8" y="8" width="12" height="13" rx="2"/><path d="M16 8V3H3v13h5"/>',
  folder: '<path d="M3 6h6l2 3h10v11H3z"/>',
  filter: '<path d="M3 6h18M6 12h12m-8 6h4"/>',
  shield: '<path d="m12 2 8 4v6c0 5-4 8-8 10-4-2-8-5-8-10V6zM8 12l3 3 5-6"/>',
  pin: '<path d="m14 3 7 7-4 1-3 5-6-6 5-3zM4 20l6-6"/>',
  trash: '<path d="M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7"/>',
  monitor: '<rect x="2" y="3" width="20" height="14" rx="2"/><path d="M12 17v4m-5 0h10"/>',
  arrow: '<path d="M3 12h17m-6-6 6 6-6 6"/>',
  refresh: '<path d="M20 7v5h-5M4 17v-5h5"/><path d="M5.2 8a7.7 7.7 0 0 1 13-2l1.8 2m-1.2 8a7.7 7.7 0 0 1-13 2l-1.8-2"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2m0-14-2 2M7 17l-2 2"/>'
};
const ic = (k) => '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">' + (Ipaths[k] || '') + '</svg>';
const btn = (label, action, icon='', cls='', a='', b='', disabled=false) => '<button type="button" class="btn ' + cls + '" data-do="' + action + '" data-a="' + E(a) + '" data-b="' + E(b) + '"' + (disabled ? ' disabled' : '') + '>' + (icon ? ic(icon) : '') + E(label) + '</button>';
const ib = (title, act, icon, a='', b='') => '<button type="button" class="iconbtn" data-do="' + act + '" data-a="' + E(a) + '" data-b="' + E(b) + '" title="' + E(title) + '" aria-label="' + E(title) + '">' + ic(icon) + '</button>';
const linkbtn = (label, act, icon='', a='') => '<button class="textbtn" type="button" data-do="' + act + '" data-a="' + E(a) + '">' + (icon ? ic(icon) : '') + E(label) + '</button>';
const field = (label, html, extra='') => '<label class="field ' + extra + '">' + E(label) + html + '</label>';
const inp = (name, value='', type='text', attrs='') => '<input type="' + type + '" name="' + name + '" value="' + E(value) + '" ' + attrs + '>';
const options = (list, val) => list.map(([v, label]) => '<option value="' + E(v) + '"' + (String(v) === String(val) ? ' selected' : '') + '>' + E(label) + '</option>').join('');
const sel = (name, list, val, attrs='') => '<select name="' + name + '" ' + attrs + '>' + options(list, val) + '</select>';
const badge = (s, c='neutral') => '<span class="pill ' + c + '">' + E(s) + '</span>';
const check = (name, label, on=false) => '<label class="check">' + inp(name, '1', 'checkbox', on ? 'checked' : '') + E(label) + '</label>';
const empty = (icon, title, sub, action='') => '<div class="empty">' + ic(icon) + '<h3>' + E(title) + '</h3><p>' + E(sub) + '</p>' + action + '</div>';
const brand = () => '<div class="brand"><img alt="Taco Bell" src="@BELL@"><div><strong>Turnos Bell</strong><small>Planificación de equipo</small></div></div>';
const shade = c => {
  const values = [1, 3, 5].map(i => Math.round(parseInt(c.slice(i, i + 2), 16) * .14 + 255 * .86));
  return 'rgb(' + values.join(',') + ')'
};
const tone = s => '--color:' + s.color + ';--tint:' + shade(s.color);
const initials = name => name.trim().split(/\s+/).slice(0, 2).map(s => s[0]).join('').toUpperCase();
const avatar = p => '<span class="avatar">' + E(initials(p.name)) + '</span>';
const person = p => '<div class="emp">' + avatar(p) + '<div><strong>' + E(p.name) + '</strong><small>' + E(p.role) + '</small></div></div>';
let st = null,
  db = null,
  rev = 0,
  view = 'grid',
  demo = false,
  chain = Promise.resolve(),
  pendingSaves = 0,
  wizard = null,
  modeToken = 0,
  cleanModal = null,
  dismissModal = null,
  toTimer = null;
const handlers = {};
const w = () => st?.weeks.find(x => x.key === st.active),
  byKey = k => st?.weeks.find(x => x.key === k),
  neighbors = week => [byKey(C.add(week.key, -7)), byKey(C.add(week.key, 7))];
const activeAudit = () => C.audit(w(), ...neighbors(w()),st.weeks);
const weekKey = () => {
  const t = C.today();
  return C.add(C.monday(t), [0, 6].includes(C.date(t).getUTCDay()) ? 7 : 0)
};
const orderWeeks = () => [...st.weeks].sort((a, b) => a.key.localeCompare(b.key));
function toast(msg) {
  const el = $('#notice');
  el.textContent = msg;
  clearTimeout(toTimer);
  toTimer = setTimeout(() => el.textContent = '', 3600)
}
function showError(e) {
  const msg = e?.message || String(e);
  const slot = $('#form-error');
  if ($('#dialog').open && slot) {
    slot.textContent = msg;
    slot.scrollIntoView({
      block: 'nearest'
    })
  } else
    message('Revisa los datos', msg)
}
function closeModal() {
  modeToken++;
  dismissModal = null;
  if (cleanModal) {
    const f = cleanModal;
    cleanModal = null;
    f()
  }
  if ($('#dialog').open)
    $('#dialog').close()
}
function modal(title, subtitle, body, save='', callback=null, opts={}) {
  closeModal();
  dismissModal = opts.onDismiss || null;
  const token = modeToken,
    d = $('#dialog');
  d.className = opts.wide ? 'wide' : '';
  d.innerHTML = '<form id="modal-form"><header class="modhead"><div><h2 id="modal-title">' + E(title) + '</h2>' + (subtitle ? '<p>' + E(subtitle) + '</p>' : '') + '</div>' + ib('Cerrar ventana', 'close', 'x') + '</header><div class="modbody stack">' + body + '<p class="formerr" id="form-error" role="alert"></p></div><footer class="modfoot">' + (opts.left || '') + btn(opts.cancelLabel || (save ? 'Cancelar' : 'Cerrar'), 'close') + (save ? '<button class="btn primary" type="submit">' + E(save) + '</button>' : '') + '</footer></form>';
  d.showModal();
  const form = $('#modal-form');
  form.onsubmit = async ev => {
    ev.preventDefault();
    if (!callback || !form.reportValidity())
      return;
    const submit = $('button[type="submit"]', form);
    if (submit.disabled)
      return;
    submit.disabled = true;
    try {
      const result = await callback(new FormData(form), form);
      if (token === modeToken && result !== false)
        closeModal()
    } catch (e) {
      showError(e)
    } finally {
      submit.disabled = false
    }
  };
  if (opts.setup)
    opts.setup(form);
  return form
}
function message(title, text) {
  modal(title, '', '<p>' + E(text) + '</p>')
}
$('#dialog').addEventListener('cancel', e => {
  e.preventDefault();
  handlers.close()
});
document.addEventListener('click', e => {
  const b = e.target.closest('[data-do]');
  if (!b || b.disabled)
    return;
  const fn = handlers[b.dataset.do];
  if (fn)
    Promise.resolve().then(() => fn(b.dataset.a || '', b.dataset.b || '', b)).catch(showError)
});
handlers.close = () => {
  const after = dismissModal;
  closeModal();
  if (after) after();
};
async function getDb() {
  return new Promise((ok, fail) => {
    const r = indexedDB.open('TurnosBell-archivo', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('datos');
    r.onsuccess = () => ok(r.result);
    r.onerror = () => fail(Error('No se puede abrir el archivo local de horarios. ' + (r.error?.message || '')))
  })
}
async function loadRec(key) {
  return new Promise((ok, fail) => {
    const r = db.transaction('datos').objectStore('datos').get(key);
    r.onsuccess = () => ok(r.result);
    r.onerror = () => fail(r.error)
  })
}
function saveRec(next, fileChange) {
  return new Promise((ok, fail) => {
    const tx = db.transaction('datos', 'readwrite'),
      os = tx.objectStore('datos'),
      r = os.get('actual');
    let mismatch = false;
    r.onsuccess = () => {
      const old = r.result;
      if ((old?.rev || 0) !== rev) {
        mismatch = true;
        tx.abort();
        return
      }
      if (fileChange) {
        os.delete('anterior');
        if (fileChange.config) os.put({...fileChange.config, revision:rev + 1}, 'copia-completa-archivo');
        else os.delete('copia-completa-archivo');
      } else if (old?.data)
        os.put(old, 'anterior');
      os.put({
        rev: rev + 1,
        data: next
      }, 'actual')
    };
    tx.oncomplete = ok;
    tx.onabort = () => {
      const err = Error(mismatch ? 'Otra ventana ha guardado cambios. Ya se ha cargado la última versión. Repite el cambio que estabas haciendo.' : 'El guardado ha fallado. ' + (tx.error?.message || 'Comprueba el espacio disponible.'));
      if (mismatch)
        err.code = 'STALE';
      fail(err)
    }
  })
}
function mutate(fn, fileChange) {
  pendingSaves++;
  const run = async () => {
    const next = C.copy(st);
    const changed = fn(next);
    const result = changed === undefined ? next : changed;
    if (result !== null || !fileChange) C.validate(result);
    if (!demo) {
      if (!db)
        throw Error('El archivo local no está disponible.');
      try {
        await saveRec(result, fileChange);
        rev++
      } catch (e) {
        if (e.code === 'STALE') {
          const fresh = await loadRec('actual');
          st = fresh.data ? C.validate(fresh.data) : null;
          rev = fresh.rev;
          closeModal();
          render()
        }
        throw e
      }
    }
    st = result;
    if (fileChange) { wizard = null; view = 'grid'; }
    render()
  };
  const job = chain.then(run, run).finally(() => { pendingSaves--; });
  chain = job.catch(() => {});
  return job
}
window.addEventListener('beforeunload', event => {
  if (pendingSaves) { event.preventDefault(); event.returnValue = true; }
});
function edit(fn) {
  const key = w().key;
  return mutate(s => {
    const week = s.weeks.find(x => x.key === key);
    if (week.closed)
      throw Error('Reabre la semana desde el cuadrante para modificarla.');
    fn(week)
  })
}
function head(title, sub, actions='') {
  return '<div class="pagehead"><div><h1>' + E(title) + '</h1><p>' + E(sub) + '</p></div><div class="actions">' + actions + '</div></div>'
}
async function startApp() {
  try {
    db = await getDb();
    const rec = await loadRec('actual');
    if (rec) {
      rev = rec.rev;
      st = rec.data ? C.validate(rec.data) : null
    }
    render()
  } catch (e) {
    $('#app').innerHTML = '<div class="hero"><div class="box stack"><h1>Recuperar los horarios</h1><p>' + E(e.message) + '</p>' + btn('Restaurar una copia', 'restore', 'up') + (db ? btn('Recuperar el guardado anterior', 'local-recovery', 'history') : '') + '</div></div>'
  }
}
const nav = [['grid', 'Cuadrante', 'grid'], ['team', 'Equipo y reglas', 'team'], ['roles', 'Tipos de puestos', 'jobs'], ['shifts', 'Tipos de turno', 'clock'], ['coverage', 'Cobertura', 'layers'], ['events', 'Eventos', 'event'], ['history', 'Histórico', 'history'], ['files', 'Archivos', 'file']];
handlers.nav = (v) => {
  view = v;
  render();
  window.scrollTo(0, 0)
};
handlers.menu = () => $('.side').classList.toggle('open');
function render() {
  if (!st) {
    renderSetup();
    return
  }
  const week = w(),
    page = nav.find(n => n[0] === view) || nav[0];
  const body = ({
    grid: dashboard,
    team: teamPage,
    roles: rolesPage,
    shifts: shiftsPage,
    coverage: coveragePage,
    events: eventsPage,
    history: historyPage,
    files: filesPage
  }[view] || dashboard)();
  $('#app').innerHTML = '<div class="layout"><aside class="side">' + brand() + '<nav aria-label="Navegación principal">' + nav.map(([v, l, i]) => (v === 'history' ? '<div class="navline"></div>' : '') + '<button class="navbtn ' + (view === v ? 'active' : '') + '"' + (view === v ? ' aria-current="page"' : '') + ' data-do="nav" data-a="' + v + '">' + ic(i) + l + '</button>').join('') + '</nav><div class="sidefoot"><div class="storeicon">' + ic('store') + '</div><div><strong>' + E(st.store) + '</strong><small>Restaurante</small></div></div></aside><main class="main"><div class="topbar"><div class="row">' + ib('Menú de navegación', 'menu', 'menu').replace('iconbtn', 'iconbtn menu') + '<div class="crumb">Planificación ' + ic('right').replace('class="ico"', 'class="ico" style="width:12px"') + ' <b>' + E(page[1]) + '</b></div></div>' + ('<div class="bar-tools">'+desktopButtons()+(demo ? btn('Salir del ejemplo', 'exitdemo', 'left', 'small') : Backups.buttons())+'</div>') + '</div><div class="mainin">' + (week.closed && !['grid', 'history', 'files', 'roles'].includes(view) ? '<div class="note" style="margin-bottom:14px">Semana cerrada. Puedes reabrirla desde el cuadrante.</div>' : '') + body + '</div></main></div>'
}
function renderSetup() {
  if (wizard?.week && !wizard.roles) wizard.roles = C.rolesFromWeeks([wizard.week]);
  const month = weekKey();
  const left = '<aside class="wbrand">' + brand() + '<div><h2>Turnos iniciales</h2><div class="start-shifts">' + (wizard?.week?.shifts || C.defaultShifts()).filter(s => s.kind === 'work').slice(0, 4).map(s => '<div><strong>' + E(s.name) + '</strong><span>' + E(C.times(s)) + '</span></div>').join('') + '</div></div><div class="row" style="color:#d9c6e1">' + ic('monitor') + '<small style="color:inherit">Guardado en este ordenador</small></div></aside>';
  const step = wizard?.step || 1;
  let form = '';
  if (step === 1) {
    form = '<div class="wstep"><span></span><span></span> Paso 1 de 2</div><div class="gap6"><h1>Configura tu restaurante</h1><p class="sub">Elige el tamaño inicial del equipo y la semana por la que quieres empezar.</p></div><form id="setup1" class="stack">' + field('Nombre del restaurante', inp('store', wizard?.store || 'Taco Bell', 'text', 'required maxlength="160"')) + '<div class="fields">' + field('Número de empleados', inp('count', wizard?.count || 8, 'number', 'min="1" max="9999" step="1" required')) + field('Horas semanales habituales', inp('contract', wizard?.contract ?? 40, 'number', 'min="0" max="168" step="any" required')) + '</div>' + field('Primera semana', inp('date', wizard?.date || month, 'date', 'required') + '<small>La semana empieza el lunes.</small>') + '<div><button type="submit" class="btn primary">Continuar ' + ic('arrow') + '</button></div></form><div class="introfoot">' + linkbtn('Probar con un ejemplo', 'demo', 'grid') + linkbtn('Abrir archivo', 'open-restaurant', 'folder') + '</div>'
  }
  else {
    form = '<div class="wstep second"><span></span><span></span> Paso 2 de 2</div><div class="gap6"><h1>Prepara el equipo</h1><p class="sub">Elige el puesto y las horas de contrato de cada persona.</p></div><form id="setup2" class="stack"><div class="spread"><div><strong>Tipos de puestos</strong><small style="display:block">' + E(wizard.roles.join(' · ')) + '</small></div>' + btn('Gestionar puestos', 'wizard-roles', 'jobs', 'small') + '</div><div class="teamsetup"><div class="fields"><small>Nombre</small><small>Puesto</small><small>Horas</small></div>' + wizard.week.team.map((p, i) => '<div class="fields">' + inp('p' + i, p.name, 'text', 'required maxlength="160" aria-label="Nombre del empleado ' + (i + 1) + '"') + roleSelect('r' + i, p.role, wizard.roles, false, 'required aria-label="Puesto del empleado ' + (i + 1) + '"') + inp('h' + i, p.contract / 60, 'number', 'min="0" max="168" step="any" required aria-label="Horas del empleado ' + (i + 1) + '"') + '</div>').join('') + '</div><div class="spread"><span><strong>Tipos de turno</strong><small style="display:block">' + E(wizard.week.shifts.map(s => s.name).join(' · ')) + '</small></span>' + btn('Configurar', 'wizard-shifts', 'clock', 'small') + '</div><div class="actions">' + btn('Atrás', 'wizard-back', 'left') + '<button class="btn primary" type="submit">Abrir mi cuadrante ' + ic('arrow') + '</button></div></form>'
  }
  $('#app').innerHTML = '<main class="hero"><div class="welcome-tools">'+desktopButtons()+'</div><div class="welcome">' + left + '<section class="wbody">' + form + '</section></div></main>';
  if (step === 1)
    $('#setup1').onsubmit = e => {
      e.preventDefault();
      const f = new FormData(e.target),
        count = Number(f.get('count')),
        date = f.get('date'),
        store = f.get('store').trim();
      if (!store)
        return showError(Error('Escribe el nombre del restaurante.'));
      const contract = Number(f.get('contract'));
      const prior = wizard?.week;
      const roles = wizard?.roles || C.defaultRoles();
      const team = Array.from({
        length: count
      }, (_, i) => prior?.team[i] || {
        id: C.id(),
        name: i === 0 ? 'Ana' : 'Empleado ' + (i + 1),
        role: i === 0 && roles.includes('Gerencia') ? 'Gerencia' : C.defaultTeamRole(roles),
        contract: Math.round(contract * 60)
      });
      const week = prior || C.blankWeek(C.monday(date));
      week.key = C.monday(date);
      week.team = team;
      wizard = {
        step: 2,
        store,
        count,
        date,
        contract,
        roles,
        roleStyles:wizard?.roleStyles || [],
        week
      };
      render()
    };
  else
    $('#setup2').onsubmit = async e => {
      e.preventDefault();
      try {
        captureWizard();
        const s = {
          format: 'TurnosBell',
          version: 1,
          store: wizard.store,
          active: wizard.week.key,
          roles: wizard.roles,
          roleStyles:wizard.roleStyles,
          weeks: [wizard.week]
        };
        await mutate(() => s);
        Backups.firstRestaurant();
        wizard = null;
        toast('Semana creada. Ya puedes asignar turnos.')
      } catch (err) {
        showError(err)
      }
    }
}
function captureWizard() {
  const f = new FormData($('#setup2'));
  wizard.week.team.forEach((p, i) => {
    p.name = String(f.get('p' + i)).trim();
    p.role = String(f.get('r' + i)).trim();
    p.contract = Math.round(Number(f.get('h' + i)) * 60)
  })
}
handlers['wizard-back'] = () => {
  captureWizard();
  wizard.step = 1;
  render()
};
handlers['wizard-shifts'] = () => {
  captureWizard();
  shiftListWizard()
};
function shiftListWizard() {
  modal('Tipos de turno iniciales', 'Configura los horarios antes de abrir el cuadrante.', '<div>' + wizard.week.shifts.map(s => '<div class="spread line"><div><b>' + E(s.name) + '</b><small style="display:block">' + E(C.times(s)) + '</small></div>' + ib('Editar ' + s.name, 'editshift', 'edit', s.id) + '</div>').join('') + '</div>' + btn('Añadir turno', 'editshift', 'plus'))
}
function exampleWeek() {
  const week = C.blankWeek(weekKey());
  week.team = ['Ana', 'Lucía', 'Marcos', 'Sara', 'Pablo', 'Elena', 'Hugo', 'Carla'].map((name, i) => ({
    id: 'demo' + i,
    name,
    role: ['Gerencia', 'Cocina', 'Caja', 'Equipo'][i % 4],
    contract: 2400
  }));
  const all = [0, 1, 2, 3, 4, 5, 6];
  week.rules = [{
    id: 'r1',
    person: 'demo0',
    type: 'only',
    shift: 'open',
    hard: true,
    days: all,
    from: '',
    to: ''
  }, {
    id: 'r2',
    person: 'demo0',
    type: 'fixed',
    shift: 'open',
    hard: true,
    days: [0, 1],
    from: '',
    to: ''
  }, {
    id: 'r3',
    person: 'demo0',
    type: 'offCount',
    op: 'eq',
    n: 2,
    hard: true,
    days: all,
    from: '',
    to: ''
  }];
  week.needs = ['open', 'mid', 'close'].map((s, i) => ({
    id: 'n' + i,
    shift: s,
    role: '',
    counts: i === 1 ? [1, 1, 1, 1, 2, 2, 1] : [1, 1, 1, 1, 1, 2, 1]
  }));
  week.events = [{
    id: 'e1',
    name: 'Partido en el barrio',
    date: C.add(week.key, 5),
    start: '19:00',
    end: '22:00',
    base: 2,
    pct: 50,
    target: 3,
    role: ''
  }];
  C.setCell(week, 'demo0', 0, 'open', true);
  return week
}
async function runWorker(week, prev, next, onProgress=() => {}, onReady=() => {}) {
  const code = $('#model-source').textContent + '\n' + $('#solve-source').textContent + '\nonmessage=e=>{try{postMessage({done:solve(e.data[0],e.data[1],e.data[2],(label,value)=>postMessage({label,value}),e.data[3])})}catch(err){postMessage({error:err.message})}}';
  const url = URL.createObjectURL(new Blob([code], {
    type: 'text/javascript'
  }));
  const worker = new Worker(url);
  let finish;
  return new Promise((ok, fail) => {
    let stopped = false;
    finish = () => {
      if (!stopped) {
        stopped = true;
        worker.terminate();
        URL.revokeObjectURL(url)
      }
    };
    onReady(() => {
      finish();
      ok(null)
    });
    worker.onmessage = e => {
      const r = e.data;
      if (r.done) {
        finish();
        ok(r.done)
      } else if (r.error) {
        finish();
        fail(Error(r.error))
      } else
        onProgress(r.label, r.value)
    };
    worker.onerror = e => {
      finish();
      fail(Error(e.message || 'No se ha podido iniciar el generador.'))
    };
    worker.postMessage([week, prev || null, next || null, C.pastWeeks(week,st?.weeks || [])])
  })
}
handlers.demo = async () => {
  const week = exampleWeek();
  modal('Preparando el ejemplo', 'Equipo ficticio de ocho personas.', '<p id="phase">Generando su primera semana…</p>');
  const result = await runWorker(week, null, null, (l) => {
    if ($('#phase'))
      $('#phase').textContent = l
  }, f => cleanModal = f);
  if (!result)
    return;
  closeModal();
  if (result.plan)
    week.plan = result.plan;
  demo = true;
  st = {
    format: 'TurnosBell',
    version: 1,
    store: 'Taco Bell · Ejemplo',
    roles: C.rolesFromWeeks([week]),
    active: week.key,
    weeks: [week]
  };
  view = 'grid';
  render()
};
handlers.exitdemo = () => {
  demo = false;
  st = null;
  wizard = null;
  view = 'grid';
  render()
};
function metric(label, value, sub, icon, action, a='') {
  return '<button type="button" class="kpi" data-do="' + action + '" data-a="' + a + '"><span class="kpih">' + ic(icon) + E(label) + '</span><strong>' + E(value) + '</strong><small>' + E(sub) + '</small></button>'
}
function issueList(a, withHours=true) {
  const groups = [['Cobertura pendiente', a.gaps.filter(g => g.target.kind !== 'event')], ['Refuerzos pendientes de eventos', a.gaps.filter(g => g.target.kind === 'event')], ['Reglas obligatorias', a.issues.filter(i => i.kind === 'hard')], ['Puestos y rotación',a.issues.filter(i => ['role','rotation','rotation-warning'].includes(i.kind))], ['Preferencias pendientes', a.issues.filter(i => i.kind === 'soft')], ['Diferencias de contrato', withHours ? a.issues.filter(i => i.kind === 'hours') : []]];
  return '<div class="issues">' + (!a.nTargets ? '<p class="note">Aún no hay mínimos de personal. Puedes definirlos en Cobertura.</p>' : '') + (a.blank ? '<p class="note">' + a.blank + ' casillas pendientes de asignar.</p>' : '') + groups.filter(g => g[1].length).map(([name, arr]) => '<h3>' + E(name) + '</h3><ul>' + arr.map(x => '<li>' + E(x.text) + '</li>').join('') + '</ul>').join('') + (a.nTargets && !a.blank && !groups.some(g => g[1].length) ? '<p class="note">Todas las comprobaciones de esta semana están cubiertas.</p>' : '') + '</div>'
}
function dashboard() {
  const week = w(),
    map = C.shiftMap(week),
    a = activeAudit(),
    g = a.gaps.length,
    hard = a.issues.filter(i => i.kind === 'hard'),
    locked = Object.values(week.plan).flat().filter(c => c?.lock).length;
  const acts = btn('Exportar', 'export', 'down') + (week.closed ? btn('Reabrir horario', 'weekstatus', 'edit') : btn('Mínimos por turno', 'coverage-minima', 'layers') + btn('Generar horario', 'generate', 'spark') + btn('Guardar como definitivo', 'weekstatus', 'check', 'primary'));
  const kpis = metric('Equipo', week.team.length, 'Personas en el cuadrante', 'team', 'nav', 'team') + metric('Horas asignadas', C.hours(a.assigned) + ' h', 'De ' + C.hours(a.contract) + ' h contratadas', 'clock', 'audit') + metric('Cobertura', a.nTargets ? Math.min(g ? 99 : 100, Math.round(a.met * 100 / a.nTargets)) + ' %' : '—', a.nTargets ? (g ? g + (g === 1 ? ' aviso de cobertura' : ' avisos de cobertura') : 'Mínimos cubiertos') : 'Configurar mínimos', 'layers', a.nTargets ? 'audit' : 'nav', a.nTargets ? '' : 'coverage') + metric('Eventos', week.events.length, week.events.length ? 'Previstos esta semana' : 'Sin eventos previstos', 'event', 'nav', 'events');
  const toolbar = week.closed ? '' : '<div class="roster-tools">' +
    btn('Añadir a esta semana','roster-add','plus','small') + btn('Quitar selección','roster-remove','trash','small','','',true) +
    btn('Rotación','rotation','history','small') + '</div>';
  const allCheck = week.closed ? '' : '<input type="checkbox" id="roster-all" aria-label="Seleccionar todo el cuadrante"> ';
  const grid = toolbar + '<div class="scroll"><table class="roster"><thead><tr><th class="person">' + allCheck + 'Empleado</th>' + C.days.map((n, d) => '<th class="' + (d >= 5 ? 'weekend' : '') + '">' + E(n) + '<b>' + Number(C.add(week.key, d).slice(8)) + '</b></th>').join('') + '<th class="balance">Horas<br>semanales</th></tr></thead><tbody>' + C.orderedTeam(week,st).map(p => {
    const done = C.total(week, p.id, map);
    const {color} = C.roleStyle(st,p.role);
    const style = color ? ' class="role-row" style="--row-color:' + color + ';--row-ink:' + C.contrastInk(color) + '"' : '';
    const select = week.closed ? '' : '<input type="checkbox" name="roster-person" value="' + E(p.id) + '" aria-label="Seleccionar a ' + E(p.name) + '">';
    return '<tr' + style + '><td class="person"><div class="roster-person">' + select + person(p) + '</div>'  + '</td>' + C.days.map((_, d) => {
      const c = C.cell(week, p.id, d),
        s = C.assignedShift(week,p.id,d,map);
      return '<td><button class="shiftcell ' + (s ? '' : 'blank') + '" style="' + (s ? tone(s) : '') + '" type="button" data-do="cell" data-a="' + E(p.id) + '" data-b="' + d + '" aria-label="' + E(p.name + ', ' + C.days[d] + ', ' + (s ? s.name : 'sin asignar') + (c?.lock ? ', bloqueado' : '')) + '" title="' + E(s ? s.name + ' · ' + C.times(s) : 'Asignar turno') + '">' + (c?.lock ? ic('lock') : '') + '<span>' + E(s ? s.name : '＋') + '</span>' + (s?.kind === 'work' ? '<small>' + E(s.parts.length === 1 ? C.times(s) : 'Turno partido') + '</small>' : '') + '</button></td>'
    }).join('') + '<td class="balance ' + (done === p.contract ? 'exact' : done > p.contract ? 'over' : 'under') + '"><b>' + C.hours(done) + ' h</b><small>de ' + C.hours(p.contract) + ' h</small>' + (done > p.contract ? '<small>+' + C.hours(done - p.contract) + ' h extra</small>' : '') + '</td></tr>'
  }).join('') + '</tbody></table></div>';
  const visible = [...hard, ...a.gaps, ...a.issues.filter(i => i.kind !== 'hard')];
  return head('Cuadrante semanal', 'Planifica los turnos y revisa la cobertura del restaurante.', acts) + '<div class="kpis">' + kpis + '</div><section class="panel"><div class="panelhead"><div class="gap6"><div class="row"><small>Semana ' + C.weekNum(week.key) + '</small><span class="pill status ' + (week.closed ? 'green' : 'neutral') + '">' + ic(week.closed ? 'check' : 'edit') + E(C.scheduleStatus(week)) + '</span></div><h2>' + E(C.span(week.key)) + '</h2></div><div class="row"><div class="arrows">' + ib('Semana anterior', 'weekstep', 'left', '-7') + ib('Semana siguiente', 'weekstep', 'right', '7') + '</div>' + btn('Nueva semana', 'newweek', 'plus', 'small') + ib('Imprimir cuadrante', 'print', 'print') + '</div></div>' + grid + '<div class="legend">' + week.shifts.map(s => '<span><i class="dot" style="color:' + s.color + '"></i>' + E(s.name) + '</span>').join('') + '<span>' + ic('lock') + locked + ' bloqueadas</span></div><details class="coverage-details"><summary>Personal por turno y día</summary>' + coverageTable(week) + '</details></section><div class="below"><section class="box"><div class="spread"><h3 class="smalltitle">' + ic('shield') + 'Revisión del cuadrante</h3>' + linkbtn('Ver detalle', 'audit') + '</div>' + (a.blank ? '<div class="detailrow"><i class="dot" style="color:#aa792d"></i>' + a.blank + ' casillas sin asignar.</div>' : '') + (visible.slice(0, a.blank ? 1 : 2).map(i => '<div class="detailrow"><i class="dot" style="color:#aa792d"></i>' + E(i.text) + '</div>').join('') || (!a.blank ? '<p class="detailrow">Contratos, reglas y cobertura al día.</p>' : '')) + '</section><section class="box"><div class="spread"><h3 class="smalltitle">' + ic('event') + 'Eventos de la semana</h3>' + linkbtn(week.events.length ? 'Ver eventos' : 'Añadir evento', week.events.length ? 'nav' : 'editevent', '', week.events.length ? 'events' : '') + '</div>' + (week.events.length ? week.events.slice(0, 2).map(e => '<div class="detailrow"><i class="dot" style="color:#8f58a7"></i><div>' + E(e.name) + '<small>' + E(C.fmt(e.date, {
    weekday: 'long',
    day: 'numeric'
  }) + ' · ' + e.start + '–' + e.end + ' · ' + e.target + ' personas') + '</small></div></div>').join('') : '<p class="detailrow sub">Añade un refuerzo para una franja concreta.</p>') + '</section></div>'
}
handlers.audit = () => modal('Revisión del cuadrante', C.span(w().key), issueList(activeAudit()), '', null, {
  wide: true
});
handlers.cell = (pid, n) => {
  const week = w(),
    d = Number(n),
    p = week.team.find(p => p.id === pid),
    old = C.cell(week, pid, d);
  let value = old?.s || '';
  const choices = [...week.shifts.filter(s => C.allowed(s,p.role)), {
    id: '',
    name: 'Sin asignar',
    code: '—',
    color: '#777080',
    kind: 'empty'
  }];
  const timeBox = '<div id="cell-times" class="stack"></div>';
  const body = timeBox + '<div class="choicegroup">' + choices.map(s => '<button type="button" class="choice" data-shift="' + E(s.id) + '" aria-pressed="' + (s.id === value) + '"><span class="badgecode" style="' + tone(s) + '">' + E(s.code) + '</span><div><strong>' + E(s.name) + '</strong><small>' + E(s.kind === 'empty' ? 'Dejar pendiente' : C.times(s)) + '</small></div></button>').join('') + '</div>' + check('lock', 'Bloquear esta casilla al generar el horario', old ? old.lock : true);
  if (week.closed)
    return message(p.name + ' · ' + C.days[d], (old ? week.shifts.find(s => s.id === old.s)?.name : 'Sin asignar') + '. La semana está cerrada.');
  modal(p.name + ' · ' + C.days[d], C.fmt(C.add(week.key, d), {
    weekday: 'long',
    day: 'numeric',
    month: 'long'
  }), body, 'Guardar turno', async f => {
    const base = week.shifts.find(s => s.id === value);
    if (base && !C.allowed(base,p.role)) throw Error('Elige un turno compatible con el puesto de ' + p.name + '.');
    const parts = base?.kind === 'work' ? base.parts.map((_,i) => [f.get('start'+i),f.get('end'+i)]) : null;
    const adjusted = parts && JSON.stringify(parts) !== JSON.stringify(base.parts) ? parts : null;
    if (adjusted && !C.validateParts({...base,parts})) throw Error('Revisa las entradas, salidas y la duración de la jornada.');
    await edit(x => C.setCell(x,pid,d,value,value !== '' && f.has('lock'),adjusted));
    toast('Turno guardado')
  }, {
    setup(form) {
      function renderTimes() {
        const base = week.shifts.find(s => s.id === value);
        const box = $('#cell-times');
        if (base?.kind !== 'work') { box.innerHTML = ''; return; }
        const parts = (value === old?.s && old.parts) || base.parts;
        box.innerHTML = parts.map(([a,b],i) => '<div class="fields">' +
          field(i ? 'Segunda entrada' : 'Entrada',inp('start'+i,a,'time','required')) +
          field(i ? 'Segunda salida' : 'Salida',inp('end'+i,b,'time','required')) + '</div>').join('') +
          '<div class="row"><button type="button" class="btn small" id="plus-half">Añadir 30 min a la salida</button>' +
          '<button type="button" class="textbtn" id="base-time">Usar horario habitual</button></div>';
        const lock = () => { form.elements.lock.checked = true; };
        box.oninput = lock;
        $('#plus-half').onclick = () => {
          const end = form.elements['end'+(parts.length-1)];
          if (end.value) end.value = C.hm(C.clock(end.value)+30);
          lock();
        };
        $('#base-time').onclick = () => base.parts.forEach(([a,b],i) => {
          form.elements['start'+i].value = a; form.elements['end'+i].value = b;
        });
      }
      renderTimes();
      let lockChosen = false;
      form.elements.lock.onchange = () => lockChosen = true;
      $$('[data-shift]', form).forEach(b => b.onclick = () => {
        if (value === b.dataset.shift) return;
        value = b.dataset.shift;
        renderTimes();
        if (!lockChosen && value && value !== old?.s)
          form.elements.lock.checked = true;
        $$('[data-shift]', form).forEach(q => q.setAttribute('aria-pressed', String(q === b)));
        form.elements.lock.disabled = !value
      });
      form.elements.lock.disabled = !value
    }
  })
};
document.addEventListener('change',event => {
  if (!event.target.matches('#roster-all,[name="roster-person"]')) return;
  const boxes = $$('[name="roster-person"]'), all = $('#roster-all');
  if (event.target === all) boxes.forEach(b => b.checked = all.checked);
  const selected = boxes.filter(b => b.checked).length;
  all.checked = selected > 0 && selected === boxes.length;
  all.indeterminate = selected > 0 && selected < boxes.length;
  const button = $('[data-do="roster-remove"]');
  button.disabled = !selected;
  button.textContent = selected ? 'Quitar de esta semana (' + selected + ')' : 'Quitar selección';
});
handlers['roster-remove'] = () => {
  const ids = new Set($$('[name="roster-person"]:checked').map(b => b.value));
  if (!ids.size || w().closed) return;
  const names = w().team.filter(p => ids.has(p.id)).map(p => p.name);
  modal('Quitar de esta semana',C.span(w().key),'<p>' + E(names.join(', ')) +
    '</p><p>Se retirarán sus turnos de esta semana. Podrás volver a añadir sus fichas desde el cuadrante.</p>',
    'Quitar de esta semana',() => edit(x => C.takeOut(x,ids)));
};
handlers['roster-add'] = () => {
  const week = w();
  if (week.closed) return;
  const available = C.availableStaff(week,st.weeks);
  const list = available.map(({person:p}) => '<label class="check">' + inp('member',p.id,'checkbox') + E(p.name + ' · ' + p.role) + '</label>').join('');
  modal('Añadir a esta semana',C.span(week.key),(list || '<p>Todas las fichas disponibles ya están en el cuadrante.</p>') +
    btn('Crear empleado','editperson','plus','small'),available.length ? 'Añadir selección' : '',f => {
      const ids = new Set(f.getAll('member'));
      if (!ids.size) throw Error('Selecciona al menos una persona.');
      return edit(x => C.putBack(x,available.filter(entry => ids.has(entry.person.id))));
    });
};
handlers.generate = () => generateWeek(false);
handlers['try-extra'] = () => generateWeek(true);
async function generateWeek(allowExtraOnce) {
  const week = w();
  if (week.closed)
    return;
  const key = week.key;
  modal('Generando propuesta', C.span(key), '<div class="stack"><p id="phase">Revisando reglas, bloqueos y descansos…</p><div class="meter"><span id="bar" style="width:3%"></span></div></div>');
  const res = await runWorker(allowExtraOnce ? {...week, allowOver:true} : week, ...neighbors(week), (t, v) => {
    if ($('#phase')) {
      $('#phase').textContent = t;
      $('#bar').style.width = v + '%'
    }
  }, fn => cleanModal = fn);
  if (!res)
    return;
  closeModal();
  const retryExtra = !week.allowOver && !allowExtraOnce ? btn('Probar con horas extra esta vez', 'try-extra', 'clock') : '';
  if (res.errors) {
    modal('Revisa estas condiciones', 'El cuadrante actual se conserva.', '<ul>' + res.errors.map(t => '<li>' + E(t) + '</li>').join('') + '</ul>' + btn('Ir a equipo y reglas', 'torules', 'team') + retryExtra);
    return
  }
  const a = res.audit;
  const required = [...a.gaps.filter(g => g.target.kind !== 'event'),...a.issues.filter(i => ['role','rotation'].includes(i.kind))];
  const warning = required.length ? '<p class="warn"><strong>Hay condiciones pendientes.</strong> Puedes aplicar el borrador y revisar el detalle.</p>' : '';
  modal('Propuesta de horario', C.span(key), '<div class="row">' + badge(C.hours(a.assigned) + ' h asignadas', 'neutral') + badge(a.extra ? C.hours(a.extra) + ' h extra' : 'Sin horas extra', a.extra ? 'amber' : 'green') + (a.under ? badge(C.hours(a.under) + ' h por debajo de contrato', 'neutral') : '') + badge(!a.nTargets ? 'Sin mínimos de cobertura' : a.gaps.length ? a.gaps.length + (a.gaps.length === 1 ? ' aviso de cobertura' : ' avisos de cobertura') : 'Cobertura completa', a.gaps.length || !a.nTargets ? 'amber' : 'green') + '</div>' + warning + coverageTable(week,res.plan) + proposalTable(week, res.plan) + issueList(a) + (a.gaps.length ? retryExtra : ''), required.length ? 'Aplicar como borrador' : 'Aplicar propuesta', async () => {
    await edit(x => {
      x.plan = res.plan
    });
    toast(required.length ? 'Borrador guardado con cobertura pendiente' : 'Propuesta aplicada')
  }, {
    wide: true
  })
}
function proposalTable(week, plan) {
  const sm = C.shiftMap(week);
  return '<details><summary>Ver propuesta por empleado</summary><div class="scroll"><table class="data"><tr><th>Equipo</th>' + C.short.map(d => '<th>' + d + '</th>').join('') + '</tr>' + week.team.map(p => '<tr><td>' + E(p.name) + '</td>' + plan[p.id].map(c => '<td title="' + E(sm[c.s].name) + '">' + E(sm[c.s].code) + '</td>').join('') + '</tr>').join('') + '</table></div></details>'
}
handlers.torules = () => {
  closeModal();
  handlers.nav('team')
};
handlers.weekstatus = () => {
  const week = w();
  const a = activeAudit();
  const finalizing = !week.closed;
  const missing = [...a.gaps.filter(g => g.target.kind !== 'event'),...a.issues.filter(i => ['rotation','role'].includes(i.kind))];
  if (finalizing && missing.length) {
    modal('Revisa el cuadrante antes de guardarlo como definitivo', C.span(week.key),
      '<p class="warn">El horario sigue en borrador. Revisa las condiciones que aparecen a continuación.</p><ul>' +
      missing.map(g => '<li>' + E(g.text) + '</li>').join('') + '</ul>' + btn('Mínimos por turno','coverage-minima','layers'), '', null, {cancelLabel:'Volver al horario'});
    return;
  }
  modal(finalizing ? 'Guardar horario definitivo' : 'Reabrir horario', C.span(week.key),
    '<p>' + (finalizing ? 'La semana quedará marcada como definitiva en el cuadrante, en el histórico y en las exportaciones.' : 'La semana volverá a borrador para que puedas editarla.') + '</p>' + (finalizing ? issueList(a) : ''),
    finalizing ? 'Guardar como definitivo' : 'Reabrir como borrador', async () => {
      await mutate(s => {
        const x = s.weeks.find(q => q.key === week.key);
        if (finalizing) {
          const findWeek = offset => s.weeks.find(q => q.key === C.add(x.key,offset));
          const review = C.audit(x,findWeek(-7),findWeek(7),s.weeks);
          if (review.gaps.some(g => g.target.kind !== 'event') || review.issues.some(i => ['rotation','role'].includes(i.kind)))
            throw Error('Hay turnos o franjas de servicio pendientes. Revisa la cobertura.');
          x.serviceHours ??= Array(7).fill(null);
        }
        x.closed = finalizing;
      });
      toast(finalizing ? 'Horario guardado como definitivo.' : 'Horario en borrador.');
    }, {cancelLabel: finalizing ? 'Seguir en borrador' : 'Mantener definitivo'});
};
handlers.weekstep = async a => {
  const k = C.add(w().key, Number(a));
  if (byKey(k))
    return handlers.openweek(k);
  handlers.newweek(k)
};
handlers.openweek = async k => {
  view = 'grid';
  await mutate(s => {
    s.active = k
  });
  closeModal()
};
handlers.newweek = (key='') => {
  key = key || C.add(w().key, 7);
  while (byKey(key))
    key = C.add(key, 7);
  const weeks = orderWeeks();
  const pick = k => weeks.filter(x => x.key < k).at(-1)?.key || weeks[0].key;
  modal('Nueva semana', 'Copia el equipo, los tipos de turno, la cobertura y las reglas de una semana guardada.', field('Semana que quieres crear', inp('date', key, 'date', 'required')) + field('Tomar la configuración de', sel('base', weeks.map(x => [x.key, C.span(x.key)]), pick(key))) + check('assign', 'Copiar también las asignaciones como editables') + '<p class="hint">Los eventos se pueden reutilizar desde el apartado Eventos.</p>', 'Crear semana', async f => {
    const k = C.monday(f.get('date'));
    if (byKey(k))
      throw Error('Esta semana ya existe. Ábrela desde el histórico.');
    view = 'grid';
    await mutate(s => {
      const base = s.weeks.find(x => x.key === f.get('base'));
      s.weeks.push(C.nextWeek(base, k, f.has('assign')));
      s.active = k
    });
    toast('Semana creada')
  }, {
    setup(f) {
      f.elements.date.onchange = () => {
        if (C.validDate(f.elements.date.value))
          f.elements.base.value = pick(C.monday(f.elements.date.value))
      }
    }
  })
};
function historyPage() {
  const weeks = orderWeeks().reverse(),
    groups = new Map();
  for (const week of weeks) {
    const y = week.key.slice(0, 4),
      m = week.key.slice(0, 7);
    if (!groups.has(y))
      groups.set(y, new Map());
    const months = groups.get(y);
    if (!months.has(m))
      months.set(m, []);
    months.get(m).push(week)
  }
  return head('Histórico', 'Consulta los cuadrantes guardados y crea semanas a partir de ellos.', btn('Nueva semana', 'newweek', 'plus', 'primary')) + '<div class="stack">' + [...groups].map(([y, months]) => '<section class="box"><h2>' + y + '</h2>' + [...months].map(([m, list]) => '<details open><summary>' + E(C.fmt(m + '-01', {
    month: 'long'
  })) + ' · ' + list.length + ' ' + (list.length === 1 ? 'semana' : 'semanas') + '</summary>' + list.map(x => '<div class="spread library-row"><div><strong>' + E(C.span(x.key)) + '</strong><small style="display:block">' + x.team.length + ' personas · ' + C.hours(x.team.reduce((n, p) => n + C.total(x, p.id), 0)) + ' h asignadas</small></div><div class="row">' + badge(C.scheduleStatus(x), x.closed ? 'green' : 'neutral') + btn('Abrir', 'openweek', 'right', 'small', x.key) + '</div></div>').join('') + '</details>').join('') + '</section>').join('') + '</div>'
}
