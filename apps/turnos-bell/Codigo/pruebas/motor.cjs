const fs = require('node:fs'),
  vm = require('node:vm'),
  assert = require('node:assert/strict');
const ctx = {
  console,
  crypto: globalThis.crypto,
  structuredClone,
  Date,
  Map,
  Set,
  Math,
  performance
};
vm.createContext(ctx);
for (const f of ['model', 'solver'])
  vm.runInContext(fs.readFileSync(require('node:path').join(__dirname, '..', 'app', f + '.js'), 'utf8'), ctx);
const C = vm.runInContext('Core', ctx),
  solve = ctx.solve,
  all = [0, 1, 2, 3, 4, 5, 6],
  p = (id, name, contract=2400, role='Equipo') => ({
    id,
    name,
    contract,
    role
  });
const blank = () => C.blankWeek('2026-12-07', [p('ana', 'Ana'), p('l', 'Lucía'), p('m', 'Marcos', 1920, 'Cocina'), p('s', 'Sara', 1920, 'Cocina'), p('j', 'Juan', 2400)]);
const rule = (person, type, opt) => ({
  id: C.id(),
  person,
  type,
  hard: true,
  days: all,
  from: '',
  to: '',
  ...opt
});
const wrap = w => ({
  format: 'TurnosBell',
  version: 1,
  store: 'Taco Bell',
  active: w.key,
  weeks: [w]
});
function check(name, fn) {
  fn();
  console.log('OK', name)
}
check('calendario ISO, duración nocturna y turno partido', () => {
  assert.equal(C.weekNum('2027-01-01'), 53);
  assert.equal(C.monday('2026-12-13'), '2026-12-07');
  assert.equal(C.minutes(C.defaultShifts()[2]), 480);
  const sp = {
    kind: 'work',
    parts: [['19:00', '23:00'], ['00:00', '02:00']],
    pause: 15
  };
  assert.equal(C.minutes(sp), 345);
  assert.equal(C.segments(sp)[1][1], 1560)
});
check('Ana, regla flexible y bloqueo manual', () => {
  const w = blank();
  w.rules = [rule('ana', 'only', {
    shift: 'open'
  }), rule('ana', 'fixed', {
    shift: 'open',
    days: [0, 1]
  }), rule('ana', 'offCount', {
    op: 'eq',
    n: 2
  }), rule('ana', 'ban', {
    shift: 'open',
    days: [3],
    hard: false
  })];
  C.setCell(w, 'm', 4, 'vac', true);
  C.validate(wrap(w));
  const res = solve(w);
  assert.ok(res.plan, JSON.stringify(res.errors));
  const row = res.plan.ana;
  assert.equal(row[0].s, 'open');
  assert.equal(row[1].s, 'open');
  assert.equal(row[3].s, 'off');
  assert.equal(row.filter(c => c.s === 'off').length, 2);
  assert.equal(res.plan.m[4].s, 'vac');
  assert.equal(res.plan.m[4].lock, true);
  assert.ok(!res.audit.blank);
  assert.ok(!res.audit.issues.some(i => i.kind === 'hard' || i.kind === 'hours'))
});
check('conflicto previo y preferencia puntual', () => {
  const w = blank();
  w.rules = [rule('ana', 'fixed', {
    shift: 'open',
    days: [0]
  }), rule('ana', 'fixed', {
    shift: 'close',
    days: all,
    from: w.key,
    to: w.key
  })];
  const before = JSON.stringify(w);
  const res = solve(w);
  assert.match(res.errors[0], /Ana · Lunes/);
  assert.equal(JSON.stringify(w), before);
  w.rules[1].from = w.rules[1].to = C.add(w.key, 7);
  assert.equal(solve(w).plan.ana[0].s, 'open')
});
check('máximo contractual, descanso entre semanas y día fijo', () => {
  const w = blank();
  w.team = w.team.slice(0, 1);
  const prev = C.nextWeek(w, C.add(w.key, -7));
  C.setCell(prev, 'ana', 6, 'close', true);
  w.rules = [rule('ana', 'fixed', {
    shift: 'open',
    days: [0]
  })];
  assert.ok(solve(w, prev).errors);
  w.rules = [];
  w.team[0].contract = 0;
  w.allowOver = false;
  C.setCell(w, 'ana', 1, 'open', true);
  assert.ok(solve(w, prev).errors);
  w.allowOver = true;
  assert.equal(solve(w, prev).plan.ana[1].s, 'open')
});
check('libres seguidos, cuota de cierres y días consecutivos', () => {
  let w = blank();
  w.team = w.team.slice(0, 1);
  w.rules = [rule('ana', 'freeRun', {
    n: 2,
    op: 'min'
  }), rule('ana', 'shiftCount', {
    shift: 'close',
    n: 2,
    op: 'eq'
  }), rule('ana', 'maxRun', {
    n: 3,
    op: 'max'
  })];
  const res = solve(w);
  assert.ok(res.plan);
  const row = res.plan.ana.map(c => c.s);
  assert.equal(row.filter(s => s === 'close').length, 2);
  assert.ok(row.join(' ').includes('off off'));
  assert.equal(res.audit.issues.filter(i => i.kind === 'hard').length, 0)
});
check('evento supera la plantilla y solicita puesto específico', () => {
  const w = blank();
  w.needs = [{
    id: 'min',
    shift: 'open',
    role: '',
    counts: [1, 1, 1, 1, 1, 1, 1]
  }];
  w.events = [{
    id: 'event',
    name: 'Partido',
    date: C.add(w.key, 5),
    start: '19:00',
    end: '22:00',
    base: 2,
    pct: 50,
    target: 4,
    role: 'Cocina'
  }];
  C.validate(wrap(w));
  const res = solve(w);
  assert.ok(res.plan);
  assert.ok(res.audit.gaps.some(i => i.text.includes('Partido') && i.text.includes('de 4')));
  assert.ok(!res.audit.issues.some(i => i.kind === 'hard'));
  const complete = {
    ...w,
    plan: res.plan
  };
  assert.equal(C.audit(complete).gaps.length, res.audit.gaps.length)
});
check('evento se comprueba por tramo y respeta los cortes del turno partido', () => {
  const w = blank();
  w.team = w.team.slice(0, 1);
  w.shifts[0].parts = [['10:00', '14:00'], ['17:00', '21:00']];
  C.setCell(w, 'ana', 0, 'open', true);
  w.events = [{
    id: 'f',
    name: 'Feria',
    date: w.key,
    start: '13:00',
    end: '18:00',
    base: 1,
    pct: 0,
    target: 1,
    role: ''
  }];
  const a = C.audit(w);
  assert.equal(a.gaps.length, 1);
  assert.match(a.gaps[0].text, /14:00–17:00/)
});
check('clonado sin alterar el histórico y validación de copias', () => {
  const w = blank();
  C.setCell(w, 'ana', 0, 'open', true);
  const z = C.nextWeek(w, C.add(w.key, 7), true);
  z.team[0].contract = 0;
  assert.equal(w.team[0].contract, 2400);
  assert.equal(z.plan.ana[0].lock, false);
  assert.equal(w.plan.ana[0].lock, true);
  assert.throws(() => C.validate({
    ...wrap(w),
    version: 999
  }));
  assert.throws(() => C.validate(wrap({
    ...w,
    plan: {
      ana: [{
        s: 'bad',
        lock: true
      }]
    }
  })))
});
check('evento del domingo de la semana anterior que continúa el lunes', () => {
  const w = blank();
  const prev = C.nextWeek(w, C.add(w.key, -7));
  w.shifts[0].parts = [['00:00', '08:00']];
  prev.events = [{
    id: 'p',
    name: 'Noche especial',
    date: C.add(w.key, -1),
    start: '23:30',
    end: '02:00',
    role: '',
    base: 1,
    pct: 0,
    target: 1
  }];
  const res = solve(w, prev);
  assert.ok(res.plan);
  assert.ok(!res.audit.gaps.length);
  assert.ok(Object.values(res.plan).some(r => r[0].s === 'open'))
});
check('domingo previo fuera del ámbito de una regla de lunes a viernes', () => {
  const w = blank();
  w.team = w.team.slice(0, 1);
  const prev = C.nextWeek(w, C.add(w.key, -7));
  C.setCell(prev, 'ana', 5, 'open', true);
  C.setCell(prev, 'ana', 6, 'open', true);
  w.rules = [rule('ana', 'maxRun', {
    n: 2,
    op: 'max',
    days: [0, 1, 2, 3, 4]
  }), rule('ana', 'fixed', {
    days: [0, 1],
    shift: 'open'
  })];
  assert.ok(solve(w, prev).plan)
});
check('recuperar puestos de plantillas, mínimos y eventos de copias anteriores', () => {
  const w = blank(), state = wrap(w);
  w.needs.push({id:'c', shift:'open', role:'Caja', counts:[1,0,0,0,0,0,0]});
  w.events.push({id:'f', name:'Fiesta', date:w.key, start:'10:00', end:'12:00', role:'Sala', base:1, pct:0, target:1});
  delete w.teamRules;
  const snapshot = JSON.stringify(w);
  C.validate(state);
  assert.deepEqual([...state.roles], ['Equipo','Cocina','Caja','Sala']);
  assert.equal(JSON.stringify(w), snapshot);
  C.addRole(state.roles, '  Jefe   de turno  ');
  assert.equal(C.addRole(state.roles, 'JEFE DE TURNO', true), 'Jefe de turno');
  assert.throws(() => C.addRole(state.roles, 'jefe de turno'));
  state.roles = ['Jefe de turno'];
  assert.deepEqual([...C.validate(state).roles], ['Jefe de turno']);
});
check('regla general acumulable, incorporaciones y choque con una regla personal', () => {
  const w = blank();
  w.teamRules = [{id:'libres', type:'offCount', op:'eq', n:2, days:all, hard:true, from:'', to:''}];
  w.rules = [rule('ana', 'fixed', {shift:'open', days:[0]})];
  w.team.push(p('nuevo', 'Incorporación'));
  const res = solve(w);
  assert.ok(res.plan);
  for (const worker of w.team) assert.equal(res.plan[worker.id].filter(c => c.s==='off').length, 2);
  assert.equal(res.plan.ana[0].s, 'open');
  w.teamRules.push({id:'festivo', type:'fixed', shift:'off', days:all, hard:true, from:w.key, to:w.key});
  assert.match(solve(w).errors.join(' '), /Ana · Lunes.*Regla general/);
  assert.deepEqual(Array.from(C.nextWeek(w, C.add(w.key,7)).teamRules, r => r.id), ['libres']);
  assert.ok(C.audit(w).issues.some(i => i.text.includes('Regla general')));
});
check('regla de selección por identidad, acumulable y editable por persona', () => {
  const w = blank(), state = wrap(w);
  w.team[2].name = 'Ana';
  const prior = rule('m', 'fixed', {shift:'close', days:[0]});
  w.rules.push(prior);
  const fixed = {type:'fixed', shift:'open', hard:true, days:[0], from:'', to:''};
  const selection = {personIds:['ana','l','ana'], includeLater:true};
  C.saveRule(state.weeks, w.key, fixed, selection);
  C.saveRule(state.weeks, w.key, {...fixed, type:'ban', shift:'close', days:[1]}, selection);
  const [ana, lucia] = w.rules.slice(1, 3);
  assert.notEqual(ana.id, lucia.id);
  assert.equal(ana.person, 'ana');
  assert.equal(lucia.person, 'l');
  assert.equal(w.rules.length, 5);
  assert.equal(w.teamRules.length, 0);
  const plan = solve(C.validate(state).weeks[0]).plan;
  assert.equal(plan.ana[0].s, 'open');
  assert.equal(plan.l[0].s, 'open');
  assert.equal(plan.m[0].s, 'close');
  C.saveRule(state.weeks, w.key, {...fixed, shift:'off'}, {personIds:['ana'], ruleId:ana.id});
  assert.equal(w.rules.find(r => r.id === ana.id).shift, 'off');
  assert.equal(w.rules.find(r => r.id === lucia.id).shift, 'open');
  assert.equal(C.rulesFor(w, 'm')[0].id, prior.id);
  C.saveRule(state.weeks, w.key, fixed, {personIds:w.team.map(p => p.id)});
  w.team.push(p('nuevo', 'Ana'));
  assert.equal(C.rulesFor(w, 'nuevo').length, 0);
  assert.equal(w.teamRules.length, 0);
  C.validate(state);
});
check('propagación de una selección, caducidad y semanas definitivas', () => {
  const w = blank(), state = wrap(w);
  const other = offset => C.nextWeek(w, C.add(w.key, offset));
  const past = other(-7), later = other(7), closed = other(14), absent = other(21);
  closed.closed = true;
  later.team = later.team.filter(p => p.id !== 'l');
  later.team.push(p('otra', 'Lucía'));
  absent.team = [p('n', 'Ana')];
  absent.shifts = absent.shifts.filter(s => s.id !== 'open');
  state.weeks.push(past, later, closed, absent);
  const initial = {type:'fixed', shift:'open', hard:false, days:[2,4], from:'', to:''};
  C.saveRule(state.weeks, w.key, initial, {personIds:['ana','l'], includeLater:true});
  assert.equal(w.rules.length, 2);
  assert.equal(later.rules.length, 1);
  const anaId = w.rules.find(r => r.person === 'ana').id;
  assert.equal(later.rules[0].id, anaId);
  assert.equal(later.rules[0].person, 'ana');
  for (const other of [past, closed, absent]) assert.equal(other.rules.length, 0);
  const inherited = C.nextWeek(later, C.add(later.key, 7));
  assert.equal(inherited.rules[0].id, anaId);
  const ends = {...initial, from:w.key, to:C.add(w.key, 4)};
  C.saveRule(state.weeks, w.key, ends, {personIds:['ana'], ruleId:anaId, includeLater:true});
  assert.equal(later.rules.length, 0);
  assert.equal(C.nextWeek(w, later.key).rules.length, 1);
  C.validate(state);
});
check('selección vacía, destinatario ausente y propagación fallida sin guardado parcial', () => {
  const w = blank(), next = C.nextWeek(w, C.add(w.key,7)), weeks = [w,next];
  next.shifts = next.shifts.filter(s => s.id !== 'open');
  const fixed = {type:'fixed', shift:'open', days:[3], hard:true, from:'', to:''};
  const before = JSON.stringify(weeks);
  for (const personIds of [[], ['ana','nadie'], ['ana','l']]) {
    assert.throws(() => C.saveRule(weeks, w.key, fixed, {personIds, includeLater:true}));
    assert.equal(JSON.stringify(weeks), before);
  }
  C.saveRule(weeks, w.key, fixed, {personIds:['ana','l'], includeLater:false});
  assert.equal(w.rules.length, 2);
  assert.equal(next.rules.length, 0);
  const general = {type:'offCount', op:'min', n:2, hard:true, days:all, from:'', to:''};
  C.saveRule(weeks, w.key, general, {personIds:null, includeLater:true});
  assert.equal(next.teamRules[0].id, w.teamRules[0].id);
  assert.equal(Object.hasOwn(w.teamRules[0], 'person'), false);
  next.closed = true;
  assert.throws(() => C.saveRule(weeks, next.key, fixed, {personIds:['ana']}));
});
check('el generador agota las horas disponibles antes de proponer extras', () => {
  const w = C.blankWeek('2026-12-07', [p('a','Ana',0),p('b','Berta',480)]);
  assert.equal(w.allowOver, true);
  w.needs = [{id:'n', shift:'open', role:'', counts:[1,0,0,0,0,0,0]}];
  w.rules = [rule('a','fixed',{days:[0],shift:'open',hard:false})];
  let res=solve(w);
  assert.equal(res.audit.extra,0);
  assert.equal(res.plan.b[0].s,'open');
  w.needs[0].counts[0]=2;
  res=solve(w);
  assert.equal(res.audit.extra,480);
  assert.equal(res.audit.gaps.length,0);
  assert.equal(res.plan.a[0].s,'open');
  assert.ok(res.audit.issues.some(i => i.text.includes('8 h extra')));
  w.allowOver=false;
  res=solve(w);
  assert.equal(res.audit.extra,0);
  assert.equal(res.audit.gaps[0].missing,1);
});
check('puede quedar por debajo y minimiza el exceso al cubrir un refuerzo', () => {
  const w=C.blankWeek('2026-12-07',[p('a','Ana',420),p('b','Berta',0)]);
  const normal=solve(w);
  assert.equal(normal.audit.extra,0);
  assert.equal(normal.audit.under,420);
  w.events.push({id:'refuerzo',name:'Refuerzo',date:w.key,start:'08:00',end:'09:00',role:'',base:0,pct:0,target:1});
  const res=solve(w);
  assert.equal(res.audit.gaps.length,0);
  assert.equal(res.audit.extra,60);
  assert.equal(res.plan.a[0].s,'open');
});
