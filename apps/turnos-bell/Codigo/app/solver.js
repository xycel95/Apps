'use strict';
function solve(w, previous=null, following=null, progress=() => {}, history=previous ? [previous] : []) {
  if (!w.team.length) return {errors:['Añade al menos una persona a esta semana antes de generar el cuadrante.']};
  const past = Core.pastWeeks(w,history);
  const normal = solveWeek({...w, allowOver:false}, previous, following,
    (label, value) => progress(label, w.allowOver ? Math.round(value * .55) : value), past);
  if (!w.allowOver || (normal.plan && normal.audit.gaps.every(g => g.target.unreachable))) return normal;
  const withExtra = solveWeek(w, previous, following,
    (label, value) => progress('Revisando posibles horas extra · ' + label, 55 + Math.round(value * .45)), past);
  if (!normal.plan) return withExtra;
  if (!withExtra.plan) return normal;
  return Core.compareDeficit(withExtra.audit.deficit, normal.audit.deficit) < 0 ? withExtra : normal;
}
function solveWeek(w, previous, following, progress, history) {
  const C = Core,
    sh = w.shifts,
    all = C.shiftMap(w),
    idx = new Map(sh.map((s, i) => [s.id, i])),
    target = C.targets(w, previous, following);
  const dur = sh.map(C.minutes),
    ranges = sh.map(C.segments);
  // En una alternativa personal cada objetivo se puede cubrir una vez como máximo.
  const staffWeight = 1 + target.filter(t => t.kind === 'event').length;
  const presenceWeight = (1 + target.filter(t => t.kind === 'base').length) * staffWeight;
  const settings = C.rotationSettings(w), quota = C.weekendQuota(w);
  const weekendCost = count => settings.every ? Math.abs(count - quota) * (w.team.length + 1) : 0;
  const overCap = count => Math.max(0,count - (settings.cap || w.team.length));
  // La deuda de descanso y el cupo son reglas. El reparto anticipado es una preferencia.
  function improves(extra,breaches,contract,cadence,cost) {
    return (extra || breaches || contract || cadence || cost) < 0;
  }
  let seed = 2166136261;
  for (const c of w.key)
    seed = Math.imul(seed ^ c.charCodeAt(0), 16777619);
  const rand = () => {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return (seed >>> 0) / 4294967296
  };
  function shuffle(a) {
    for (let j = a.length - 1; j > 0; j--) {
      const i = Math.floor(rand() * (j + 1));
      [a[i], a[j]] = [a[j], a[i]]
    }
    return a
  }
  // Primero se construyen semanas válidas por persona. Ninguna mejora posterior puede romper sus bloqueos o reglas obligatorias.
  const avail = [],
    errors = [];
  for (const [pi, p] of w.team.entries()) {
    progress('Comprobando reglas · ' + p.name, Math.round(45 * pi / w.team.length));
    const adj = C.nearby(previous, following, p.id, w.key),
      outside = C.nextBoundary(adj),
      rules = C.rulesForWeek(w, p.id);
    const profile = C.personHistory(w,p,history), dayDur = [], dayRanges = [];
    const masks = new Map(rules.map(r => [r, Array.from({
      length: 7
    }, (_, d) => C.interval(w, r, d))]));
    const weekly = rules.filter(r => C.counts.includes(r.type) && masks.get(r).some(Boolean));
    const opts = [],
      soft = [],
      hits = [],
      lockedDays = [];
    for (let d = 0; d < 7; d++) {
      const applicable = rules.filter(r => !C.counts.includes(r.type) && masks.get(r)[d]);
      const hard = applicable.filter(r => r.hard),
        flex = applicable.filter(r => !r.hard);
      const fixed = C.cell(w, p.id, d),
        special = new Set(applicable.filter(r => r.type === 'fixed').map(r => r.shift));
      for (const r of weekly)
        if (r.type === 'shiftCount' && r.op !== 'max' && masks.get(r)[d])
          special.add(r.shift);
      const adjusted = fixed?.parts && C.assignedShift(w,p.id,d,all);
      dayDur[d] = adjusted ? sh.map((s,i) => s.id === fixed.s ? C.minutes(adjusted) : dur[i]) : dur;
      dayRanges[d] = adjusted ? sh.map((s,i) => s.id === fixed.s ? C.segments(adjusted) : ranges[i]) : ranges;
      let ids = sh.map((_, i) => i).filter(i => sh[i].kind === 'work' || sh[i].kind === 'off' || special.has(sh[i].id));
      if (fixed?.lock) {
        ids = [idx.get(fixed.s)];
        lockedDays.push(C.days[d])
      }
      ids = ids.filter(i => C.allowed(sh[i],p.role) && hard.every(r => C.okDaily(r, sh[i])));
      opts.push(shuffle(ids));
      if (!ids.length)
        errors.push(p.name + ' · ' + C.days[d] + ' · puesto ' + p.role + '. ' + [fixed?.lock ? 'Casilla bloqueada en ' + all[fixed.s].name : '', ...hard.map(r => C.ruleName(r, w))].filter(Boolean).join(' / ') + '.');
      soft.push(sh.map(s => flex.filter(r => !C.okDaily(r, s)).length));
      hits.push(sh.map((s,i) => target.flatMap((t, j) => C.covers(t, p, d, s, dayRanges[d][i]) ? [j] : [])));
    }
    if (opts.some(a => !a.length))
      continue;
    const patterns = [],
      hardCount = weekly.filter(r => r.hard && ['offCount', 'shiftCount'].includes(r.type));
    const specialReason = () => [...rules.filter(r => r.hard && masks.get(r).some(Boolean)).map(r => C.ruleName(r, w) + ' (' + C.when(r) + ')'), lockedDays.length ? 'bloqueos en ' + lockedDays.join(', ') : '', 'contrato ' + C.hours(p.contract) + ' h' + (w.allowOver ? ' (exceso permitido)' : ''), 'descanso ' + C.hours(w.rest) + ' h'].filter(Boolean).join(' · ');
    const product = opts.reduce((n, a) => n * a.length, 1);
    // Cotas de las cuotas que todavía se podrían alcanzar en los días restantes.
    const counters = hardCount.map(r => {
      const mask = masks.get(r);
      const isMatch = i => r.type === 'offCount' ? sh[i].kind === 'off' : C.matches(sh[i],r.shift);
      const min = Array(8).fill(0),
        max = Array(8).fill(0);
      for (let d = 6; d >= 0; d--) {
        min[d] = min[d + 1] + Number(mask[d] && opts[d].every(isMatch));
        max[d] = max[d + 1] + Number(mask[d] && opts[d].some(isMatch))
      }
      return {
        r,
        mask,
        isMatch,
        min,
        max
      }
    });
    const initialEnd = C.previousBoundary(adj);
    const reach = Array(8).fill(0);
    for (let d = 6; d >= 0; d--)
      reach[d] = reach[d + 1] + Math.min(...opts[d].map(i => dayDur[d][i]));
    function advance(node, d, i) {
      const h = node.h + dayDur[d][i],
        range = dayRanges[d][i],
        end = range.length ? d * 1440 + range.at(-1)[1] : node.end;
      if ((!w.allowOver && h + reach[d + 1] > p.contract) || (range.length && (d * 1440 + range[0][0] - node.end < (node.end === initialEnd ? Math.max(w.rest, adj.restBefore) : w.rest) || outside - end < Math.max(w.rest, adj.restAfter))))
        return null;
      const ct = [];
      for (let j = 0; j < counters.length; j++) {
        const v = counters[j],
          n = node.ct[j] + Number(v.mask[d] && v.isMatch(i));
        if ((v.r.op !== 'min' && n + v.min[d + 1] > v.r.n) || (v.r.op !== 'max' && n + v.max[d + 1] < v.r.n))
          return null;
        ct.push(n)
      }
      return {
        row: node.row.concat(i),
        h,
        end,
        ct,
        soft: node.soft + soft[d][i]
      }
    }
    const keys = [...new Set(sh.filter(s => s.kind === 'work').map(C.rotationKey))];
    const slots = sh.map(s => keys.indexOf(C.rotationKey(s)));
    const historyCounts = keys.map(key => profile.counts.get(key) || 0);
    const repeats = profile.daysSeen.map(day => sh.map(s => day.get(C.rotationKey(s)) || 0));
    function rotation(row) {
      const current = keys.map(() => 0);
      let score = 0;
      row.forEach((i,d) => {
        score += repeats[d][i] * 5;
        const slot = slots[i];
        if (slot >= 0) score += (historyCounts[slot] + current[slot]++) * .5;
      });
      // Desempata entre horarios equivalentes en contrato y preferencias.
      return score / (score + 10);
    }
    function finish(v) {
      let penalty = v.soft;
      const row = v.row.map(i => sh[i]);
      for (const r of weekly) {
        const violation = C.seriesRule(r, row, masks.get(r), adj);
        if (violation && r.hard)
          return;
        penalty += violation
      }
      const h = Math.abs(p.contract - v.h);
      patterns.push({
        row: v.row,
        weekend: row[5].kind === 'off' && row[6].kind === 'off' ? 1 : 0,
        extra: Math.max(0, v.h - p.contract),
        cost: penalty * 420 + h + rotation(v.row)
      })
    }
    const root = {
      row: [],
      h: 0,
      end: initialEnd,
      ct: counters.map(() => 0),
      soft: 0
    };
    // Con muchos tipos de turno se conserva una muestra diversa de combinaciones intermedias.
    const wide = product > 100000;
    if (!wide) {
      const walk = (d, node) => {
        if (d === 7) {
          finish(node);
          return
        }
        for (const i of opts[d]) {
          const v = advance(node, d, i);
          if (v)
            walk(d + 1, v)
        }
      };
      walk(0, root)
    }
    else {
      let pool = [root];
      for (let d = 0; d < 7; d++) {
        const next = [];
        for (const parent of pool)
          for (const i of opts[d]) {
            const v = advance(parent, d, i);
            if (!v)
              continue;
            if (d === 6) {
              finish(v);
              continue
            }
            v.rank = rand() + Math.min(.4, v.soft * .05) + Math.abs(v.h - p.contract * (d + 1) / 7) / 24000;
            next.push(v)
          }
        if (d < 6)
          pool = next.sort((a, b) => a.rank - b.rank).slice(0, 3000)
      }
    }
    if (!patterns.length) {
      errors.push(p.name + ' · ' + (wide ? 'No se ha encontrado una combinación en la búsqueda ampliada. ' : 'No hay una combinación válida para esta semana. ') + specialReason() + '.');
      continue
    }
    avail.push({
      p,
      hits,
      patterns,
      due:profile.due,
      weekendPriority:settings.every ? Math.min(1,profile.age / settings.every) : 0,
      canRest:patterns.some(a => a.weekend),
      mustRest:patterns.every(a => a.weekend),
      chosen: null
    });
  }
  if (errors.length)
    return {
      errors
    };
  // Entre propuestas con igual cobertura se prioriza el menor exceso contractual.
  let best = null,
    bestDeficit = null,
    bestExtra = Infinity,
    bestCost = Infinity, bestWeekend = Infinity, bestBreaches = Infinity, bestContract = Infinity;
  function alter(emp, pattern, used, sign) {
    if (pattern)
      pattern.row.forEach((s, d) => emp.hits[d][s].forEach(t => used[t] += sign))
  }
  let sorted = [...avail].sort((a, b) => a.patterns.length - b.patterns.length);
  for (let trial = 0; trial <= 5; trial++) {
    let seedRows = null;
    if (trial === 5) {
      if (bestDeficit.empty === target.filter(t => t.unreachable).length && !bestDeficit.staff) break;
      progress('Buscando un reparto que cubra todos los turnos', 98);
      seedRows = coverRequired(w, avail, target, dur);
      if (!seedRows) break;
    }
    if (settings.every && !seedRows) {
      // Partir de un equipo completo evita que una primera asignación ocupe
      // los cupos antes de considerar a quien lleva más semanas esperando.
      const resting = new Set(avail.filter(e => e.mustRest));
      const candidates = shuffle(avail.filter(e => e.canRest && !e.mustRest));
      candidates.sort((a,b) => Number(b.due) - Number(a.due) || b.weekendPriority - a.weekendPriority);
      for (const e of candidates) {
        if (resting.size >= quota && !(e.due && (!settings.cap || resting.size < settings.cap))) break;
        resting.add(e);
      }
      seedRows = avail.map(e => {
        let best = null;
        for (const row of e.patterns) if (row.weekend === Number(resting.has(e)) &&
          (!best || row.extra < best.extra || (row.extra === best.extra && row.cost < best.cost))) best = row;
        return best;
      });
    }
    progress('Ajustando cobertura y contratos', 48 + trial * 10);
    const used = target.map(t => t.external);
    avail.forEach((e,i) => {
      e.chosen = seedRows ? seedRows[i] : null;
      alter(e,e.chosen,used,1);
    });
    let weekendCount = avail.reduce((n,e) => n + (e.chosen?.weekend || 0),0);
    let order = trial === 0 ? [...sorted] : shuffle([...sorted]);
    for (let pass = 0; pass < 7; pass++) {
      let improved = false;
      for (const e of order) {
        const old = e.chosen;
        alter(e, old, used, -1);
        weekendCount -= old?.weekend || 0;
        const breaches = [overCap(weekendCount) + Number(e.due),overCap(weekendCount+1)];
        const weekendRanks = [weekendCost(weekendCount),weekendCost(weekendCount+1) - e.weekendPriority];
        const gain = target.map((t,j) => {
          if (used[j] >= t.need) return 0;
          const first = used[j] === 0 && C.firstPresence(t) ? presenceWeight : 0;
          return first + (t.kind === 'base' ? staffWeight : t.kind === 'event' ? 1 : 0);
        });
        const benefit = e.hits.map(opts => opts.map(js => js.reduce((sum,j) => sum + gain[j], 0)));
        function value(a) {
          let score = 0;
          for (let d = 0; d < 7; d++)
            score += benefit[d][a.row[d]];
          return score
        }
        let winner = old,
          peak = old ? value(old) : -Infinity;
        const patterns = e.patterns,
          k = Math.floor(rand() * patterns.length);
        for (let i = 0; i < patterns.length; i++) {
          const a = patterns[(i + k) % patterns.length],
            v = value(a);
          if (v > peak || (v === peak && improves(a.extra - winner.extra,breaches[a.weekend] - breaches[winner.weekend],
            Math.floor(a.cost) - Math.floor(winner.cost),weekendRanks[a.weekend] - weekendRanks[winner.weekend],a.cost - winner.cost))) {
            peak = v;
            winner = a
          }
        }
        e.chosen = winner;
        weekendCount += winner.weekend;
        alter(e, winner, used, 1);
        if (winner !== old)
          improved = true
      }
      if (!improved)
        break;
      order = shuffle([...order])
    }
    const deficit = C.coverageDeficit(target,used);
    const difference = bestDeficit ? C.compareDeficit(deficit,bestDeficit) : -1;
    const extra = avail.reduce((n, e) => n + e.chosen.extra, 0);
    const weekend = weekendCost(weekendCount) - avail.reduce((n,e) => n + e.chosen.weekend * e.weekendPriority,0);
    const cost = avail.reduce((n, e) => n + e.chosen.cost, 0);
    const breaches = overCap(weekendCount) + avail.filter(e => e.due && !e.chosen.weekend).length;
    const contract = avail.reduce((n,e) => n + Math.floor(e.chosen.cost),0);
    if (difference < 0 || (difference === 0 && improves(extra-bestExtra,breaches-bestBreaches,contract-bestContract,weekend-bestWeekend,cost-bestCost))) {
      bestBreaches = breaches;
      bestContract = contract;
      bestDeficit = deficit;
      bestExtra = extra;
      bestCost = cost;
      bestWeekend = weekend;
      best = Object.fromEntries(avail.map(e => [e.p.id, e.chosen.row.map((i, d) => ({
        ...(C.cell(w,e.p.id,d)?.lock ? C.cell(w,e.p.id,d) : {}),
        s: sh[i].id,
        lock: !!C.cell(w, e.p.id, d)?.lock
      }))]))
    }
    if (!deficit.empty && !deficit.staff && !deficit.event && !extra && !cost)
      break
  }
  const audit = C.audit({
    ...w,
    plan: best
  }, previous, following, history);
  const hard = audit.issues.filter(i => i.kind === 'hard' || i.kind === 'role');
  if (hard.length)
    return {
      errors: hard.map(x => x.text)
    };
  return {
    plan: best,
    audit
  }
}

// Si un cambio individual no basta, se reservan turnos conjuntamente. Cada
// reserva mantiene al menos una semana completa válida para esa persona.
function coverRequired(week, employees, targets, durations) {
  const shifts = new Map(week.shifts.map((s,i) => [s.id,i]));
  const needs = Core.coverageNeeds(week), contractedMinutes = employees.reduce((sum,e) => sum + e.p.contract,0);
  let requiredMinutes = 0;
  for (let d=0; d<7; d++) {
    let headcount = 0;
    for (const [shift,index] of shifts) {
      const rows = needs.filter(n => n.shift === shift);
      const n = Core.requiredStaff(rows,d);
      headcount += n;
      requiredMinutes += n * durations[index];
    }
    if (headcount > employees.length) return null;
  }
  if (!week.allowOver && requiredMinutes > contractedMinutes && !Object.values(week.plan).some(row => row.some(c => c?.parts))) return null;
  const used = targets.map(t => t.external);
  const choices = targets.map(() => []);
  const domains = employees.map(e => e.patterns);
  const caches = employees.map(() => new Map());
  const booked = employees.map(() => Array(7).fill(-1));
  employees.forEach((e,p) => e.hits.forEach((day,d) => day.forEach((hits,s) => {
    for (const t of hits) if (targets[t].kind !== 'event') choices[t].push({p,d,s});
  })));
  function possible(p,d,s) {
    const key = d * shifts.size + s;
    if (!caches[p].has(key)) caches[p].set(key, domains[p].some(row => row.row[d] === s));
    return caches[p].get(key);
  }
  let attempts = 0;
  const deadline = performance.now() + 1500;
  function search() {
    if (++attempts > 2500 || performance.now() > deadline) return null;
    let options = null, slack = Infinity;
    for (let t=0; t<targets.length; t++) {
      const remaining = targets[t].need - used[t];
      if (remaining <= 0 || targets[t].kind === 'event' || targets[t].unreachable) continue;
      const available = choices[t].filter(({p,d,s}) => booked[p][d] < 0 && possible(p,d,s));
      const spare = new Set(available.map(a => a.p)).size - remaining;
      if (spare < 0) return null;
      if (spare < slack || (spare === slack && available.length < options.length)) {
        slack = spare;
        options = available;
      }
    }
    if (!options) return domains.map(rows => rows.reduce((best,row) =>
      row.extra < best.extra || (row.extra === best.extra && row.cost < best.cost) ? row : best));
    function rank({p,d,s}) {
      const hits = employees[p].hits[d][s].filter(t => targets[t].kind !== 'event' && used[t] < targets[t].need).length;
      return hits*3 + Number(booked[p][d-1] === s) + Number(booked[p][d+1] === s);
    }
    options.sort((a,b) => rank(b) - rank(a));
    for (const {p,d,s} of options) {
      if (attempts > 2500 || performance.now() > deadline) break;
      const before = domains[p], cache = caches[p], hits = employees[p].hits[d][s];
      domains[p] = before.filter(row => row.row[d] === s);
      caches[p] = new Map();
      booked[p][d] = s;
      for (const t of hits) used[t]++;
      const complete = search();
      if (complete) return complete;
      for (const t of hits) used[t]--;
      booked[p][d] = -1;
      domains[p] = before;
      caches[p] = cache;
    }
    return null;
  }
  return search();
}
