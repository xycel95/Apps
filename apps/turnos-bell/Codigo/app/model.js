'use strict';
const Core = (() => {
  const days = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
  const short = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
  const colors = ['#8050AF', '#227765', '#A65B14', '#4772A6', '#9E4266', '#5E6577', '#607E2F', '#94534A'];
  const date = s => new Date(s + 'T12:00:00Z');
  const iso = dt => dt.toISOString().slice(0, 10);
  const add = (s, n) => {
    const t = date(s);
    t.setUTCDate(t.getUTCDate() + n);
    return iso(t)
  };
  const monday = s => add(s, -((date(s).getUTCDay() + 6) % 7));
  const today = () => {
    const d = new Date();
    return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-')
  };
  const validDate = s => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && Number.isFinite(+date(s)) && iso(date(s)) === s;
  const fmt = (s, opts={
    day: 'numeric',
    month: 'long'
  }) => date(s).toLocaleDateString('es-ES', {
    ...opts,
    timeZone: 'UTC'
  });
  const span = k => {
    const end = add(k, 6);
    return k.slice(0, 7) === end.slice(0, 7) ? Number(k.slice(8)) + ' – ' + fmt(end, {
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    }) : fmt(k) + ' – ' + fmt(end, {
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    })
  };
  const weekNum = k => {
    const th = date(add(monday(k), 3));
    return Math.ceil(((th - Date.UTC(th.getUTCFullYear(), 0, 1, 12)) / 86400000 + 1) / 7)
  };
  const clock = s => Number(s.slice(0, 2)) * 60 + Number(s.slice(3, 5));
  const hm = n => String(Math.floor(((n % 1440) + 1440) % 1440 / 60)).padStart(2, '0') + ':' + String(((n % 60) + 60) % 60).padStart(2, '0');
  const hours = m => (m / 60).toLocaleString('es-ES', {
    maximumFractionDigits: 2
  });
  const norm = s => String(s ?? '').trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const id = () => globalThis.crypto.randomUUID();
  const copy = o => JSON.parse(JSON.stringify(o));
  const defaultRoles = () => ['Gerencia', 'Equipo'];
  const defaultTeamRole = roles => roles.find(r => norm(r) === 'equipo') || roles[0];
  function rolesFromWeeks(weeks) {
    const found = new Set();
    for (const week of weeks)
      for (const list of [week.team,(week.inactive || []).map(x => x.person),week.needs,week.events])
        for (const item of list)
          if (item.role?.trim()) found.add(item.role);
    return found.size ? [...found] : defaultRoles();
  }
  function addRole(roles, value, reuse=false) {
    const name = value.trim().replace(/\s+/gu, ' ');
    if (!name || name.length > 160) throw Error('Escribe un nombre de puesto de entre 1 y 160 caracteres.');
    const match = roles.find(r => r === name) || roles.find(r => norm(r).replace(/\s+/gu, ' ') === norm(name));
    if (match) {
      if (reuse) return match;
      throw Error('Ya existe el puesto «' + match + '».');
    }
    roles.push(name);
    return name;
  }
  const families = {open:'Apertura', mid:'Intermedio', close:'Cierre'};
  const familyOf = s => s?.kind === 'work' ? s.family ?? (Object.hasOwn(families,s.id) ? s.id : '') : '';
  const familyRef = key => 'grupo:' + key;
  const isFamily = ref => typeof ref === 'string' && ref.startsWith('grupo:') && Object.hasOwn(families,ref.slice(6));
  const matches = (s,ref) => !!s && (isFamily(ref) ? familyOf(s) === ref.slice(6) : s.id === ref);
  const allowed = (s,role) => !s?.roles?.length || s.roles.includes(role);
  const refName = (w,ref) => isFamily(ref) ? families[ref.slice(6)] + ' · cualquier horario' : w.shifts.find(s => s.id === ref)?.name || '';
  // Una regla antigua sobre la apertura estándar se amplía al etiquetar variantes.
  function ruleShift(rule, shifts) {
    if (rule.exact || !Object.hasOwn(families,rule.shift)) return rule.shift;
    const original = shifts.find(s => s.id === rule.shift);
    return familyOf(original) === rule.shift ? familyRef(rule.shift) : rule.shift;
  }
  function rulesForWeek(w, person) {
    return rulesFor(w,person).map(r => r.shift ? {...r,shift:ruleShift(r,w.shifts)} : r);
  }
  function roleStyle(state, role) {
    const index = state.roles?.indexOf(role) ?? -1;
    return state.roleStyles?.find(s => s.role === role) ||
      {role, order:index < 0 ? 10000 : index + 1, color:''};
  }
  function contrastInk(hex) {
    const linear = [1,3,5].map(i => parseInt(hex.slice(i,i+2),16) / 255)
      .map(x => x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4);
    return linear[0]*.2126 + linear[1]*.7152 + linear[2]*.0722 > .179 ? '#000000' : '#ffffff';
  }
  function orderedTeam(week,state) {
    return [...week.team].sort((a,b) => roleStyle(state,a.role).order - roleStyle(state,b.role).order ||
      a.role.localeCompare(b.role,'es'));
  }
  function takeOut(week,ids) {
    if (week.closed) throw Error('Reabre la semana para cambiar el equipo.');
    week.inactive ??= [];
    for (const p of week.team.filter(p => ids.has(p.id))) {
      week.inactive.push({person:p,rules:week.rules.filter(r => r.person === p.id)});
      delete week.plan[p.id];
    }
    week.rules = week.rules.filter(r => !ids.has(r.person));
    week.team = week.team.filter(p => !ids.has(p.id));
  }
  function availableStaff(week,weeks) {
    const candidates = new Map((week.inactive || []).map(x => [x.person.id,x]));
    const other = weeks.filter(w => w.key !== week.key).sort((a,b) =>
      Number(b.key < week.key) - Number(a.key < week.key) ||
      (a.key < week.key ? b.key.localeCompare(a.key) : a.key.localeCompare(b.key)));
    for (const source of other) {
      for (const person of source.team) if (!candidates.has(person.id))
        candidates.set(person.id,{person,rules:source.rules.filter(r => r.person === person.id)});
      for (const entry of source.inactive || []) if (!candidates.has(entry.person.id)) candidates.set(entry.person.id,entry);
    }
    for (const p of week.team) candidates.delete(p.id);
    return [...candidates.values()];
  }
  function putBack(week, entries) {
    if (week.closed) throw Error('Reabre la semana para cambiar el equipo.');
    for (const {person,rules} of entries) {
      if (week.team.some(p => p.id === person.id)) continue;
      week.team.push(copy(person));
      for (const r of rules) if ((!r.to || r.to >= week.key) &&
        (!r.shift || week.shifts.some(s => matches(s,ruleShift(r,week.shifts)))) &&
        !week.rules.some(x => x.id === r.id)) week.rules.push(copy(r));
    }
    const ids = new Set(week.team.map(p => p.id));
    if (week.inactive) week.inactive = week.inactive.filter(x => !ids.has(x.person.id));
  }
  const rulesFor = (week, personId) => [...(week.teamRules || []), ...week.rules.filter(r => r.person === personId)];
  function saveRule(weeks, weekKey, data, {personIds, ruleId, includeLater}) {
    const origin = weeks.find(week => week.key === weekKey);
    if (!origin || origin.closed) throw Error('Esta semana está cerrada.');
    const selected = personIds === null ? null : [...new Set(personIds)];
    const listKey = selected ? 'rules' : 'teamRules';
    if (selected && (!selected.length || selected.some(id => !origin.team.some(p => p.id === id))))
      throw Error('Vuelve a seleccionar los empleados que recibirán la regla.');
    if (ruleId && !(origin[listKey] || []).some(r => r.id === ruleId &&
      (!selected || (selected.length === 1 && r.person === selected[0]))))
      throw Error('La regla ha cambiado. Vuelve a abrirla.');

    const copies = selected ? selected.map(person => ({...data, id: ruleId || id(), person})) : [{...data, id: ruleId || id()}];
    const changes = new Map();
    for (const week of weeks) {
      if (week.key !== weekKey && (!includeLater || week.key < weekKey || week.closed)) continue;
      const members = new Set(week.team.map(p => p.id));
      const recipients = selected ? copies.filter(r => members.has(r.person)) : copies;
      if (!recipients.length) continue;
      const expired = week.key !== weekKey && data.to && data.to < week.key;
      if (!expired && data.shift && !week.shifts.some(s => matches(s,ruleShift(data,week.shifts)) && (data.type !== 'only' || s.kind === 'work')))
        throw Error('El turno no está disponible en la semana del ' + fmt(week.key) + '. Puedes desmarcar la actualización de las semanas posteriores.');
      const rules = new Map((week[listKey] || []).map(r => [r.id, r]));
      for (const r of recipients) {
        if (expired) rules.delete(r.id);
        else rules.set(r.id, copy(r));
      }
      changes.set(week, [...rules.values()]);
    }
    for (const [week, rules] of changes) week[listKey] = rules;
  }
  const scheduleStatus = week => week.closed ? 'Definitivo' : 'Borrador';
  const isTime = s => typeof s === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(s);
  function segments(s) {
    if (!s || s.kind !== 'work')
      return [];
    let last = -1;
    return s.parts.map(([a, b]) => {
      let start = clock(a),
        end = clock(b);
      while (start < last)
        start += 1440;
      while (end <= start)
        end += 1440;
      last = end;
      return [start, end]
    });
  }
  function minutes(s) {
    return !s ? 0 : s.kind === 'work' ? segments(s).reduce((n, [a, b]) => n + b - a, 0) - s.pause : s.credit
  }
  function times(s) {
    return s?.kind === 'work' ? s.parts.map(([a, b]) => a + '–' + b + (clock(b) < clock(a) ? '⁺¹' : '')).join(' / ') : s?.credit ? hours(s.credit) + ' h computables' : 'Sin horario'
  }
  function defaultShifts() {
    return [
    {
      id: 'open',
      name: 'Apertura',
      code: 'A',
      kind: 'work',
      color: colors[1],
      parts: [['07:30', '15:30']],
      pause: 0,
      credit: 0
    },
    {
      id: 'mid',
      name: 'Intermedio',
      code: 'I',
      kind: 'work',
      color: colors[2],
      parts: [['12:00', '20:00']],
      pause: 0,
      credit: 0
    },
    {
      id: 'close',
      name: 'Cierre',
      code: 'C',
      kind: 'work',
      color: colors[0],
      parts: [['18:00', '02:00']],
      pause: 0,
      credit: 0
    },
    {
      id: 'off',
      name: 'Libre',
      code: 'L',
      kind: 'off',
      color: colors[5],
      parts: [],
      pause: 0,
      credit: 0
    },
    {
      id: 'vac',
      name: 'Vacaciones',
      code: 'V',
      kind: 'absence',
      color: colors[3],
      parts: [],
      pause: 0,
      credit: 0
    }
    ]
  }
  function blankWeek(key, team=[]) {
    return {
      key,
      closed: false,
      team,
      shifts: defaultShifts(),
      rules: [],
      teamRules: [],
      needs: [],
      serviceHours: Array(7).fill(null),
      events: [],
      plan: {},
      rest: 720,
      allowOver: true
    }
  }
  function nextWeek(src, key, assign=false) {
    const w = copy(src);
    w.key = key;
    w.closed = false;
    w.serviceHours ??= Array(7).fill(null);
    w.events = [];
    if (w.inactive?.length) putBack(w,[...w.inactive]);
    w.rules = w.rules.filter(r => !r.to || r.to >= key);
    w.teamRules = (w.teamRules || []).filter(r => !r.to || r.to >= key);
    w.plan = assign ? Object.fromEntries(w.team.map(p => [p.id, Array.from({
      length: 7
    }, (_, d) => {
      const s = cell(src, p.id, d)?.s;
      return s ? {
        s,
        lock: false
      } : null
    })])) : {};
    return w
  }
  function cell(w, p, d) {
    return w?.plan?.[p]?.[d] || null
  }
  function setCell(w, p, d, s, lock=false, parts=null) {
    if (!w.plan[p])
      w.plan[p] = Array(7).fill(null);
    w.plan[p][d] = s ? {
      s,
      lock: parts ? true : lock,
      ...(parts ? {parts:copy(parts)} : {})
    } : null
  }
  const shiftMap = w => Object.fromEntries(w.shifts.map(s => [s.id, s]));
  function assignedShift(week,pid,d,map) {
    const entry = cell(week,pid,d);
    if (!entry) return null;
    const shift = map ? map[entry.s] : week.shifts.find(s => s.id === entry.s);
    return shift && entry.parts ? {...shift,parts:entry.parts} : shift;
  }
  function validateParts(shift) {
    if (!Array.isArray(shift.parts) || shift.parts.length < 1 || shift.parts.length > 2 ||
      !shift.parts.every(z => Array.isArray(z) && z.length === 2 && isTime(z[0]) && isTime(z[1]) && z[0] !== z[1])) return false;
    const spans = segments(shift);
    return spans.at(-1)[1] - spans[0][0] <= 1440 && minutes(shift) > 0;
  }
  function total(w, p, m=shiftMap(w)) {
    return Array.from({
      length: 7
    }, (_, d) => minutes(assignedShift(w,p,d,m))).reduce((a, b) => a + b, 0)
  }
  function interval(w, r, d) {
    const dt = add(w.key, d);
    return (!r.from || dt >= r.from) && (!r.to || dt <= r.to) && r.days.includes(((d % 7) + 7) % 7)
  }
  const counts = ['offCount', 'freeRun', 'maxRun', 'shiftCount'];
  const rnames = {
    fixed: 'Turno fijo',
    only: 'Solo este turno al trabajar',
    ban: 'Turno prohibido',
    work: 'Día de trabajo',
    offCount: 'Días libres',
    freeRun: 'Días libres seguidos',
    maxRun: 'Máximo de días trabajados seguidos',
    shiftCount: 'Cantidad de un turno'
  };
  const cmpText = {
    eq: 'exactamente',
    min: 'al menos',
    max: 'como máximo'
  };
  function ruleName(r, w) {
    const s = refName(w,ruleShift(r,w.shifts));
    const value = {
      fixed: s,
      only: s,
      ban: s,
      work: 'Cualquier turno de trabajo',
      offCount: (cmpText[r.op] + ' ' + r.n),
      freeRun: ('al menos ' + r.n),
      maxRun: String(r.n),
      shiftCount: s + ' · ' + cmpText[r.op] + ' ' + r.n
    }[r.type];
    return (r.person ? '' : 'Regla general · ') + rnames[r.type] + ' · ' + value
  }
  function when(r) {
    const ds = r.days.length === 7 ? 'Toda la semana' : r.days.map(d => short[d]).join(' · ');
    if (!r.from && !r.to)
      return ds;
    const range = r.from === r.to ? fmt(r.from, {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric'
    }) : [r.from && fmt(r.from), r.to && fmt(r.to, {
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    })].filter(Boolean).join(' – ');
    return ds + ' · ' + range
  }
  function okDaily(r, s) {
    switch (r.type) {
    case 'fixed':
      return matches(s,r.shift);
    case 'ban':
      return !matches(s,r.shift);
    case 'only':
      return s?.kind !== 'work' || matches(s,r.shift);
    case 'work':
      return s?.kind === 'work';
    default:
      return true
    }
  }
  const delta = (n, op, want) => op === 'eq' ? Math.abs(n - want) : op === 'max' ? Math.max(0, n - want) : Math.max(0, want - n);
  function nearby(prev, next, p, key) {
    const get = (w, d) => {
      if (!w)
        return null;
      return assignedShift(w,p,d)
    };
    return {
      key,
      restBefore: prev?.rest || 0,
      restAfter: next?.rest || 0,
      before: Array.from({
        length: 7
      }, (_, d) => get(prev, d)),
      after: Array.from({
        length: 7
      }, (_, d) => get(next, d))
    }
  }
  function seriesRule(r, row, mask, adj) {
    let n = 0,
      streak = 0,
      peak = 0;
    const hit = s => r.type === 'shiftCount' ? matches(s,r.shift) : r.type === 'maxRun' ? s?.kind === 'work' : s?.kind === 'off';
    if (r.type === 'maxRun' && mask[0]) {
      for (let i = 6; i >= 0 && hit(adj.before[i]) && interval({
        key: adj.key
      }, r, i - 7); i--)
        streak++
    }
    for (let d = 0; d < 7; d++) {
      if (mask[d] && hit(row[d])) {
        n++;
        streak++;
        peak = Math.max(peak, streak)
      } else
        streak = 0
    }
    if (r.type === 'maxRun' && streak && mask[6]) {
      for (let i = 0; i < adj.after.length; i++) {
        if (!hit(adj.after[i]) || !interval({
          key: adj.key
        }, r, i + 7))
          break;
        peak = Math.max(peak, ++streak)
      }
    }
    if (r.type === 'maxRun')
      return Math.max(0, peak - r.n);
    if (r.type === 'freeRun')
      return Math.max(0, r.n - peak);
    return delta(n, r.op, r.n)
  }
  function previousBoundary(adj) {
    for (let d = 6; d >= 0; d--) {
      const a = segments(adj.before[d]);
      if (a.length)
        return (d - 7) * 1440 + a.at(-1)[1]
    }
    return -Infinity
  }
  function nextBoundary(adj) {
    for (let d = 0; d < 7; d++) {
      const a = segments(adj.after[d]);
      if (a.length)
        return (7 + d) * 1440 + a[0][0]
    }
    return Infinity
  }
  // Los definitivos anteriores a 1.4 conservan los mínimos con los que se cerraron.
  const dailyCoverage = week => !!week.serviceHours || !week.closed;
  function coverageNeeds(week) {
    if (!dailyCoverage(week)) return week.needs;
    const explicit = new Set(week.needs.filter(n => !n.role).map(n => n.shift));
    const defaults = week.shifts.filter(s => s.kind === 'work' && !explicit.has(s.id) && !explicit.has(familyRef(familyOf(s))));
    return [...week.needs, ...defaults.map(s => ({shift:s.id, role:'', counts:Array(7).fill(1)}))];
  }
  function requiredStaff(rows, day, role='') {
    const minimum = rows.find(n => n.role === role)?.counts[day] || 0;
    if (role) return minimum;
    return Math.max(minimum, rows.reduce((sum,n) => sum + (n.role ? n.counts[day] : 0), 0));
  }
  function serviceRange(week, day, needs=coverageNeeds(week)) {
    if (!dailyCoverage(week)) return null;
    const custom = week.serviceHours?.[day];
    if (custom) {
      const a = clock(custom.start), b = clock(custom.end);
      return [a, b > a ? b : b + 1440];
    }
    const required = new Set(needs.filter(n => n.counts[day] > 0).map(n => n.shift));
    const spans = week.shifts.filter(s => required.has(s.id)).flatMap(segments);
    for (const ref of required) if (isFamily(ref)) {
      const options = week.shifts.filter(s => matches(s,ref)).map(segments);
      if (!options.length) continue;
      const start = Math.max(...options.map(v => v[0][0])), end = Math.min(...options.map(v => v.at(-1)[1]));
      if (end > start) spans.push([start,end]);
    }
    if (!spans.length) return null;
    return [Math.min(...spans.map(z => z[0])), Math.max(...spans.map(z => z[1]))];
  }
  const serviceTime = minutes => hm(minutes) + (minutes >= 1440 ? ' (+' + Math.floor(minutes / 1440) + ')' : '');
  const serviceGap = t => days[t.d] + ' · Sin personal de ' + serviceTime(t.a - t.d * 1440) + ' a ' + serviceTime(t.b - t.d * 1440) +
    (t.unreachable ? '. Ningún turno de esta semana cubre esa franja.' : '.');
  function targets(w, prev, next) {
    const res = [], needs = coverageNeeds(w), shifts = shiftMap(w);
    for (const n of needs) {
      for (let d = 0; d < 7; d++) if (n.counts[d]) res.push({
        kind:'base', d, shift:n.shift, role:n.role, need:n.counts[d], external:0,
        label:days[d] + ' · ' + refName(w,n.shift) + (n.role ? ' · ' + n.role : '')
      });
    }
    const cuts = new Set(), external = [], localSpans = [];
    for (let day = -1; day <= 7; day++) {
      const week = day === -1 ? prev : day === 7 ? next : w;
      if (!week) continue;
      const offset = day * 1440, local = (day + 7) % 7;
      const slots = new Map(week.shifts.map(s => [s.id, segments(s).map(([a,b]) => [offset + a, offset + b])]));
      for (const spans of slots.values()) for (const [a,b] of spans) {
        cuts.add(a); cuts.add(b);
        if (week === w) localSpans.push([a,b]);
      }
      for (const p of week.team) {
        const c = cell(week,p.id,local);
        if (!c || (week === w && !c.parts)) continue;
        for (const [start,end] of segments(assignedShift(week,p.id,local))) {
          const a = offset + start, b = offset + end;
          cuts.add(a); cuts.add(b);
          if (week === w) localSpans.push([a,b]);
          else external.push({a,b,role:p.role});
        }
      }
    }
    const boundaries = [...cuts].sort((a,b) => a - b);
    function addPeriod(start, end, target) {
      if (start >= end || !target.need) return;
      const points = [start, ...boundaries.filter(value => value > start && value < end), end];
      for (let i=1; i<points.length; i++) {
        const a = points[i-1], b = points[i];
        const present = external.filter(p => p.a <= a && p.b >= b && (!target.role || p.role === target.role)).length;
        let label = target.label;
        if (target.kind === 'event') label += ' · ' + days[(Math.floor(a / 1440) % 7 + 7) % 7] + ' ' + hm(a) + '–' + hm(b) + (target.role ? ' · ' + target.role : '');
        const unreachable = target.kind === 'service' && !present && !localSpans.some(([x,y]) => x <= a && y >= b);
        res.push({...target, a, b, label, external:present, unreachable});
      }
    }
    for (let d=0; d<7; d++) {
      const range = serviceRange(w,d,needs);
      if (range) addPeriod(d*1440 + range[0], d*1440 + range[1], {kind:'service', d, role:'', need:1});
    }
    const adjacent = [...(prev?.events || []).filter(e => e.date === add(w.key,-1) && clock(e.end) < clock(e.start)), ...(next?.events || []).filter(e => e.date === add(w.key,7))];
    const lastReach = Math.max(7*1440, ...localSpans.map(z => z[1]));
    for (const e of [...w.events, ...adjacent]) {
      const d = Math.round((date(e.date) - date(w.key)) / 86400000);
      const a = d*1440 + clock(e.start);
      let b = d*1440 + clock(e.end);
      if (b <= a) b += 1440;
      addPeriod(Math.max(0,a), d >= 7 ? Math.min(b,lastReach) : b, {kind:'event',id:e.id,role:e.role,need:e.target,label:e.name});
    }
    return res;
  }
  function covers(t, p, d, s, parts) {
    if (!s || s.kind !== 'work' || !allowed(s,p.role) || (t.role && t.role !== p.role)) return false;
    if (t.kind === 'base') return t.d === d && matches(s,t.shift);
    return (parts || segments(s)).some(([a,b]) => d*1440 + a <= t.a && d*1440 + b >= t.b);
  }
  // Primero se cubren los turnos vacíos y el horario de servicio. Después, la dotación y los refuerzos.
  const firstPresence = t => t.kind === 'service' || (t.kind === 'base' && !t.role);
  function coverageDeficit(targets, used) {
    const result = {empty:0, staff:0, event:0};
    targets.forEach((t,i) => {
      const missing = Math.max(0, t.need - used[i]);
      if (!missing) return;
      if (!used[i] && firstPresence(t)) result.empty++;
      if (t.kind === 'base') result.staff += missing;
      if (t.kind === 'event') result.event += missing;
    });
    return result;
  }
  const compareDeficit = (a,b) => a.empty - b.empty || a.staff - b.staff || a.event - b.event;
  function forecast(w, dt, start, end, role='') {
    const d = Math.round((date(dt) - date(w.key)) / 86400000);
    if (d < 0 || d > 6 || !isTime(start) || !isTime(end))
      return 0;
    let a = d * 1440 + clock(start),
      b = d * 1440 + clock(end);
    if (b <= a)
      b += 1440;
    const byTime = new Map();
    const points = new Set([a]);
    const slots = [], needs = coverageNeeds(w), service = [], shared = [];
    for (let day = Math.max(0, d - 1); day <= Math.min(6, d + 1); day++) {
      const range = !role && serviceRange(w,day,needs);
      if (range) {
        const start = day*1440 + range[0], end = day*1440 + range[1];
        if (start < b && end > a) { service.push([start,end]); points.add(Math.max(start,a)); }
      }
      for (const ref of new Set(needs.filter(n => isFamily(n.shift)).map(n => n.shift))) {
        const n = requiredStaff(needs.filter(row => row.shift === ref),day,role);
        if (!n) continue;
        const variants = w.shifts.filter(s => matches(s,ref) && (!role || allowed(s,role)));
        const options = variants.map(s => segments(s).map(([x,y]) => [x+day*1440,y+day*1440]));
        for (const list of options) for (const span of list) for (const v of span) if (v>a && v<b) points.add(v);
        if (options.length) shared.push({ref,day,n,options});
      }
      for (const s of w.shifts) {
        const req = needs.filter(n => n.shift === s.id);
        const n = requiredStaff(req,day,role);
        for (const [x, y] of segments(s)) {
          const u = day * 1440 + x,
            v = day * 1440 + y;
          if (n && u < b && v > a) {
            slots.push([u,v,n,familyRef(familyOf(s)),day]);
            if (u > a)
              points.add(u);
            if (v < b)
              points.add(v)
          }
        }
      }
    }
    for (const t of points) {
      const active = slots.filter(([x,y]) => x <= t && t < y);
      let total = active.reduce((sum,q) => sum + q[2],0);
      for (const g of shared) if (g.options.every(list => list.some(([x,y]) => x <= t && t < y))) {
        const specific = active.filter(slot => slot[3] === g.ref && slot[4] === g.day).reduce((sum,q) => sum + q[2],0);
        total += Math.max(0,g.n - specific);
      }
      byTime.set(t, Math.max(total, Number(service.some(([x,y]) => x <= t && t < y))));
    }
    return Math.max(0, ...byTime.values())
  }
  const rotationSettings = week => ({lookback:8,every:0,cap:0,since:week.key,...week.rotation});
  const weeksApart = (a,b) => Math.round((date(a) - date(b)) / 604800000);
  function pastWeeks(week,weeks) {
    const {lookback,every} = rotationSettings(week);
    const start = add(week.key,-7 * Math.max(lookback,every));
    return (weeks || []).filter(w => w && w.key < week.key && w.key >= start).sort((a,b) => b.key.localeCompare(a.key));
  }
  const rotationKey = s => s?.kind === 'off' ? 'libre' : s?.kind === 'work' ? (familyOf(s) || s.id) : '';
  function personHistory(w,p,history) {
    const settings = rotationSettings(w), daysSeen = days.map(() => new Map()), counts = new Map();
    let lastFree = Infinity, earliest = 0;
    for (const week of history) {
      const age = weeksApart(w.key,week.key);
      const row = days.map((_,d) => assignedShift(week,p.id,d));
      if (!row.some(Boolean)) continue;
      earliest = Math.max(earliest,age);
      if (row[5]?.kind === 'off' && row[6]?.kind === 'off') lastFree = Math.min(lastFree,age);
      if (age > settings.lookback) continue;
      const weight = 1 / age;
      row.forEach((s,d) => {
        const key = rotationKey(s);
        if (!key) return;
        daysSeen[d].set(key,(daysSeen[d].get(key) || 0) + weight);
        counts.set(key,(counts.get(key) || 0) + weight);
      });
    }
    const age = Math.min(lastFree,earliest + 1);
    const since = Math.max(0,weeksApart(w.key,settings.since));
    const due = !!settings.every && since + 1 >= settings.every && age >= settings.every;
    return {daysSeen,counts,age,due};
  }
  function weekendQuota(w) {
    const {every,since,cap} = rotationSettings(w);
    if (!every) return 0;
    const phase = ((weeksApart(w.key,since) % every) + every) % every;
    const n = w.team.length;
    return Math.min(cap || n, Math.floor((phase+1)*n/every) - Math.floor(phase*n/every));
  }
  function audit(w, prev=null, next=null, history=prev ? [prev] : []) {
    const map = shiftMap(w),
      ts = targets(w, prev, next),
      actual = ts.map(t => t.external),
      issues = [],
      staff = [];
    const settings = rotationSettings(w), past = pastWeeks(w,history);
    const overdue = [];
    let weekendsOff = 0;
    let blank = 0,
      assigned = 0,
      contract = 0,
      extra = 0, under = 0;
    for (const p of w.team) {
      const row = Array.from({
        length: 7
      }, (_, d) => assignedShift(w,p.id,d,map));
      if (settings.every) {
        const full = row[5]?.kind === 'off' && row[6]?.kind === 'off';
        if (full) weekendsOff++;
        else if (personHistory(w,p,past).due)
          overdue.push({p,row});
      }
      const hoursDone = row.reduce((n, s) => n + minutes(s), 0);
      assigned += hoursDone;
      contract += p.contract;
      extra += Math.max(0, hoursDone - p.contract);
      under += Math.max(0, p.contract - hoursDone);
      staff.push({
        p,
        hours: hoursDone
      });
      const adj = nearby(prev, next, p.id, w.key);
      let last = previousBoundary(adj),
        hasWork = false;
      for (let d = 0; d < 7; d++) {
        const s = row[d];
        if (!s) {
          blank++;
          continue
        }
        if (!allowed(s,p.role)) issues.push({kind:'role',text:p.name + ' · ' + days[d] + ' · ' + s.name + ' no admite el puesto ' + p.role + '.'});
        const parts = segments(s);
        if (parts.length) {
          const a = d * 1440 + parts[0][0];
          const required = hasWork ? w.rest : Math.max(w.rest, adj.restBefore);
          if (a - last < required)
            issues.push({
              kind: 'hard',
              text: p.name + ' · ' + days[d] + ': descanso entre jornadas inferior a ' + hours(required) + ' h.'
            });
          hasWork = true;
          last = d * 1440 + parts.at(-1)[1]
        }
        ts.forEach((t, i) => {
          if (covers(t, p, d, s, parts))
            actual[i]++
        })
      }
      if (row.some(s => s?.kind === 'work') && nextBoundary(adj) - last < Math.max(w.rest, adj.restAfter))
        issues.push({
          kind: 'hard',
          text: p.name + ' · descanso insuficiente antes de la semana siguiente.'
        });
      for (const r of rulesForWeek(w, p.id)) {
        const mask = Array.from({
          length: 7
        }, (_, d) => interval(w, r, d));
        if (!mask.some(Boolean))
          continue;
        const kind = r.hard ? 'hard' : 'soft';
        if (counts.includes(r.type)) {
          if (seriesRule(r, row, mask, adj))
            issues.push({
              kind,
              text: p.name + ' · ' + ruleName(r, w) + ' (' + when(r) + ').'
            })
        }
        else
          for (let d = 0; d < 7; d++)
            if (mask[d] && (!row[d] ? ['fixed', 'work'].includes(r.type) : !okDaily(r, row[d])))
              issues.push({
                kind,
                text: p.name + ' · ' + days[d] + ' · ' + ruleName(r, w) + '.'
              })
      }
      if (hoursDone !== p.contract)
        issues.push({
          kind: 'hours',
          text: p.name + ' · ' + hours(hoursDone) + ' de ' + hours(p.contract) + ' h · ' + hours(Math.abs(hoursDone - p.contract)) + (hoursDone > p.contract ? ' h extra.' : ' h por debajo del contrato.')
        })
    }
    for (const {p,row} of overdue) {
      const details = [];
      for (const d of [5,6]) {
        const shift = row[d];
        if (!shift || shift.kind === 'off') continue;
        const locked = cell(w,p.id,d)?.lock;
        const fixed = rulesForWeek(w,p.id).some(r => r.hard && ['fixed','work'].includes(r.type) && interval(w,r,d));
        const needed = ts.some((t,i) => t.kind !== 'event' && actual[i] <= t.need && covers(t,p,d,shift));
        const why = locked ? 'casilla bloqueada' : fixed ? 'regla obligatoria' : needed ? 'cubre un mínimo de personal' : 'asignado';
        details.push(days[d] + ' · ' + shift.name + ' (' + why + ')');
      }
      issues.push({kind:'rotation',text:p.name + ' · ' + p.role + ' · sábado y domingo pendientes tras ' +
        settings.every + ' semanas.' + (details.length ? ' ' + details.join('. ') + '.' : '')});
    }
    if (settings.every && settings.cap && weekendsOff > settings.cap)
      issues.push({kind:'rotation', text:'Sábado y domingo · libran ' + weekendsOff + ' personas. El máximo configurado es ' + settings.cap + '.'});
    if (settings.every && settings.cap && settings.cap * settings.every < w.team.length)
      issues.push({kind:'rotation-warning',text:'En ' + settings.every + ' semanas hay sitio para ' + settings.cap * settings.every + ' fines de semana libres individuales para ' + w.team.length + ' personas.'});
    const gaps = [];
    ts.forEach((t,i) => {
      const missing = t.need - actual[i];
      if (missing <= 0) return;
      const previous = gaps.at(-1);
      if (t.kind === 'service' && previous?.target.kind === 'service' && previous.target.d === t.d && previous.target.b === t.a && previous.target.unreachable === t.unreachable) {
        previous.target.b = t.b;
        previous.text = serviceGap(previous.target);
        return;
      }
      const text = t.kind === 'service' ? serviceGap(t) : t.label + ' · ' + actual[i] + ' de ' + t.need +
        (missing === 1 ? ' (falta 1 persona).' : ' (faltan ' + missing + ' personas).');
      gaps.push({kind:'gap', missing, text, target:{...t}});
    });
    return {
      issues,
      gaps,
      deficit:coverageDeficit(ts,actual),
      blank,
      assigned,
      contract,
      extra,
      under,
      staff,
      met: ts.filter((t, i) => actual[i] >= t.need).length,
      nTargets: ts.length
    }
  }
  function validate(state) {
    const chk = (b, msg) => {
      if (!b)
        throw Error('Datos no válidos. ' + msg)
    };
    const name = x => typeof x === 'string' && x.trim().length > 0 && x.length <= 160;
    const ident = x => typeof x === 'string' && /^[a-zA-Z0-9_-]{1,100}$/.test(x) && !['__proto__', 'constructor', 'prototype'].includes(x);
    const int = (x, a, b) => Number.isInteger(x) && x >= a && x <= b;
    const unique = (list, field='id') => Array.isArray(list) && new Set(list.map(x => x[field])).size === list.length;
    chk(state?.format === 'TurnosBell' && state.version === 1 && name(state.store) && Array.isArray(state.weeks) && state.weeks.length && unique(state.weeks, 'key'), 'Formato de copia o versión incompatible.');
    for (const w of state.weeks) {
      chk(validDate(w.key) && monday(w.key) === w.key && typeof w.closed === 'boolean' && int(w.rest, 0, 1440) && typeof w.allowOver === 'boolean', 'Semana o descanso.');
      chk(unique(w.team) && w.team.every(p => ident(p.id) && name(p.name) && name(p.role) && int(p.contract, 0, 10080)), 'Empleado, puesto o contrato.');
      chk(unique(w.shifts) && w.shifts.length && new Set(w.shifts.map(s => norm(s.code))).size === w.shifts.length, 'Códigos de turno repetidos.');
      for (const s of w.shifts) {
        chk(ident(s.id) && name(s.name) && name(s.code) && s.code.length <= 12 && /^#[a-fA-F0-9]{6}$/.test(s.color) && ['work', 'off', 'absence'].includes(s.kind) && Array.isArray(s.parts) && int(s.pause, 0, 1439) && int(s.credit, 0, 1440), 'Tipo de turno.');
        chk(s.family === undefined || s.family === '' || Object.hasOwn(families,s.family), 'Grupo de turno.');
        chk(s.roles === undefined || (Array.isArray(s.roles) && s.roles.every(name) && new Set(s.roles).size === s.roles.length), 'Puestos permitidos.');
        if (s.kind === 'work') {
          chk(s.parts.length >= 1 && s.parts.length <= 2 && s.parts.every(z => Array.isArray(z) && z.length === 2 && isTime(z[0]) && isTime(z[1]) && z[0] !== z[1]), 'Horas de entrada y salida.');
          const z = segments(s);
          chk(z.at(-1)[1] - z[0][0] <= 1440 && minutes(s) > 0, 'La pausa o los tramos del turno superan la jornada.')
        } else
          chk(!s.parts.length && !s.pause, 'Un turno sin horario debe tener sus tramos vacíos.')
      }
      chk(w.shifts.some(s => s.kind === 'off') && w.shifts.some(s => s.kind === 'work'), 'Hace falta al menos un turno de trabajo y uno libre.');
      const ppl = new Set(w.team.map(p => p.id)),
        sm = shiftMap(w);
      chk(w.plan && typeof w.plan === 'object' && !Array.isArray(w.plan), 'Cuadrante.');
      for (const [pid, row] of Object.entries(w.plan))
        chk(ppl.has(pid) && Array.isArray(row) && row.length === 7 && row.every(c => c === null || (Object.hasOwn(sm, c?.s) && typeof c.lock === 'boolean' && (c.parts === undefined || (c.lock && sm[c.s].kind === 'work' && validateParts({...sm[c.s],parts:c.parts}))))), 'Asignación sin empleado o turno reconocido.');
      const general = w.teamRules === undefined ? [] : w.teamRules;
      chk(unique(w.rules) && unique(general) && unique(w.needs) && unique(w.events), 'Listas de reglas, cobertura o eventos.');
      chk(w.rules.every(r => ppl.has(r.person)) && general.every(r => !Object.hasOwn(r, 'person')), 'Destinatario de la regla.');
      const rules = [...w.rules, ...general];
      chk(unique(rules), 'Regla repetida.');
      for (const r of rules) {
        chk(ident(r.id) && Object.hasOwn(rnames, r.type) && typeof r.hard === 'boolean' && Array.isArray(r.days) && r.days.length && r.days.every(d => int(d, 0, 6)) && new Set(r.days).size === r.days.length && (!r.from || validDate(r.from)) && (!r.to || validDate(r.to)) && (!r.from || !r.to || r.from <= r.to), 'Regla o fechas.');
        if (['fixed', 'ban', 'only', 'shiftCount'].includes(r.type))
          chk(w.shifts.some(s => matches(s,ruleShift(r,w.shifts)) && (r.type !== 'only' || s.kind === 'work')), 'Turno de una regla.');
        if (counts.includes(r.type))
          chk(int(r.n, 0, 7) && ['min', 'eq', 'max'].includes(r.op), 'Cantidad de una regla.')
      }
      chk(new Set(w.needs.map(n => JSON.stringify([n.shift, n.role]))).size === w.needs.length, 'Mínimo de cobertura duplicado.');
      for (const n of w.needs)
        chk(ident(n.id) && w.shifts.some(s => s.kind === 'work' && matches(s,n.shift)) && typeof n.role === 'string' && n.role.length <= 160 && Array.isArray(n.counts) && n.counts.length === 7 && n.counts.every(c => int(c, 0, 9999)), 'Necesidad de cobertura.');
      if (w.rotation !== undefined) {
        const r = rotationSettings(w);
        chk(int(r.lookback,1,52) && int(r.every,0,52) && int(r.cap,0,9999) && validDate(r.since) && monday(r.since) === r.since,'Rotación de la semana.');
      }
      if (w.inactive !== undefined) {
        chk(Array.isArray(w.inactive) && w.inactive.every(x => x?.person && ident(x.person.id) && !ppl.has(x.person.id) && name(x.person.name) && name(x.person.role) && int(x.person.contract,0,10080) && Array.isArray(x.rules) && x.rules.every(r => r.person === x.person.id && ident(r.id))) && new Set(w.inactive.map(x => x.person.id)).size === w.inactive.length,'Personas retiradas de la semana.');
      }
      if (w.serviceHours !== undefined) chk(Array.isArray(w.serviceHours) && w.serviceHours.length === 7 &&
        w.serviceHours.every(day => day === null || (day && isTime(day.start) && isTime(day.end))), 'Horario de servicio de la semana.');
      for (const e of w.events)
        chk(ident(e.id) && name(e.name) && validDate(e.date) && monday(e.date) === w.key && isTime(e.start) && isTime(e.end) && e.start !== e.end && typeof e.role === 'string' && e.role.length <= 160 && int(e.target, 0, 9999) && int(e.base, 0, 9999) && Number.isFinite(e.pct) && e.pct >= -100 && e.pct <= 1000, 'Evento o previsión.');
    }
    chk(state.weeks.some(w => w.key === state.active), 'Semana seleccionada.');
    if (state.roles === undefined) state.roles = rolesFromWeeks(state.weeks);
    chk(Array.isArray(state.roles) && state.roles.length && state.roles.every(name) && new Set(state.roles).size === state.roles.length, 'Tipos de puestos.');
    if (state.roleStyles !== undefined) chk(Array.isArray(state.roleStyles) && unique(state.roleStyles,'role') &&
      state.roleStyles.every(s => name(s.role) && int(s.order,1,9999) && /^#[a-fA-F0-9]{6}$/.test(s.color)), 'Orden o color de un puesto.');
    return state
  }
  return {
    days,
    short,
    colors,
    date,
    iso,
    add,
    monday,
    today,
    validDate,
    fmt,
    span,
    weekNum,
    clock,
    hm,
    hours,
    norm,
    id,
    copy,
    defaultRoles, defaultTeamRole, rolesFromWeeks, addRole, rulesFor, saveRule, scheduleStatus,
    families, familyOf, familyRef, isFamily, matches, allowed, refName, ruleShift, rulesForWeek,
    roleStyle, contrastInk, orderedTeam, takeOut, availableStaff, putBack, assignedShift, validateParts,
    rotationSettings, pastWeeks, rotationKey, personHistory, weekendQuota,
    isTime,
    segments,
    minutes,
    times,
    defaultShifts,
    blankWeek,
    nextWeek,
    cell,
    setCell,
    shiftMap,
    total,
    interval,
    counts,
    rnames,
    when,
    ruleName,
    okDaily,
    seriesRule,
    nearby,
    previousBoundary,
    nextBoundary,
    coverageNeeds, requiredStaff, serviceRange, serviceTime, firstPresence, coverageDeficit, compareDeficit,
    targets,
    covers,
    forecast,
    audit,
    validate
  }
})();
