'use strict';
function roleSelect(name, current, roles, allowAll=false, attrs='') {
  const choices = roles.map(role => [role, role]);
  if (current && !roles.includes(current)) choices.push([current, current + ' (retirado)']);
  if (allowAll) choices.unshift(['', 'Todo el equipo']);
  return sel(name, choices, current, attrs);
}
function roleList(roles) {
  const source = st || wizard;
  return '<div class="tabpanel">' + roles.map(role => {
    const style = C.roleStyle(source,role);
    const swatch = style.color ? '<i class="role-swatch" style="background:' + style.color + '"></i>' : '';
    return '<div class="spread line"><strong>' + swatch + style.order + '. ' + E(role) + '</strong><div class="row">' +
      btn('Editar','style-role','edit','small',role) + btn('Retirar','retire-role','trash','small',role,'',roles.length === 1) + '</div></div>';
  }).join('') + '</div>';
}
function rolesPage() {
  return head('Tipos de puestos', 'Los puestos de este restaurante aparecen en los desplegables de equipo, cobertura y eventos.',
    btn('Añadir puesto', 'new-role', 'plus', 'primary')) + '<section class="panel">' + roleList(st.roles) + '</section>';
}
function wizardRoles() {
  modal('Tipos de puestos', 'Puestos disponibles al configurar tu equipo.', roleList(wizard.roles) + btn('Añadir puesto', 'new-role', 'plus', 'primary'));
}
handlers['wizard-roles'] = () => { captureWizard(); wizardRoles(); };
async function changeRoles(change) {
  if (st) { await mutate(state => { change(state.roles,state); }); return; }
  change(wizard.roles,wizard);
  render();
  wizardRoles();
}
function editRole(existing='') {
  const source = st || wizard, roles = source.roles, style = C.roleStyle(source,existing);
  const position = existing ? roles.indexOf(existing) + 1 : roles.length + 1;
  const body = (existing ? '' : field('Nombre del puesto',inp('name','','text','required maxlength="160" autofocus'))) +
    field('Posición en el cuadrante',inp('position',position,'number','min="1" max="' + (existing ? roles.length : position) + '" required')) +
    field('Color de la fila',inp('color',style.color || '#f4cc69','color')) +
    check('useColor','Aplicar color a toda la fila',!!style.color);
  modal(existing ? 'Editar puesto' : 'Añadir puesto',existing,body,'Guardar puesto',async form => {
    await changeRoles((list,state) => {
      const role = existing || C.addRole(list,form.get('name'));
      list.splice(list.indexOf(role),1);
      list.splice(Number(form.get('position'))-1,0,role);
      state.roleStyles = (state.roleStyles || []).filter(x => x.role !== role);
      if (form.has('useColor')) state.roleStyles.push({role,color:form.get('color'),order:1});
      for (const x of state.roleStyles) if (list.includes(x.role)) x.order = list.indexOf(x.role) + 1;
    });
    if (!st) return false;
  },{setup(form) { form.elements.color.oninput = () => { form.elements.useColor.checked = true; }; }});
}
handlers['new-role'] = () => editRole();
handlers['style-role'] = role => editRole(role);
handlers['retire-role'] = role => {
  const roles = st ? st.roles : wizard.roles;
  if (!roles.includes(role) || roles.length < 2) return;
  const assigned = !st && wizard.week.team.some(p => p.role === role);
  const remaining = roles.filter(r => r !== role);
  const body = assigned ? field('Puesto para las personas que lo tienen seleccionado', roleSelect('replacement', C.defaultTeamRole(remaining), remaining, false, 'required')) :
    '<p>Se quitará de la lista para nuevas asignaciones. Los horarios que ya lo utilizan conservan el puesto.</p>';
  modal('Retirar puesto', role, body, 'Retirar puesto', async form => {
    await changeRoles((list,state) => {
      const index = list.indexOf(role);
      if (index < 0 || list.length < 2) throw Error('Se necesita al menos un puesto disponible.');
      list.splice(index, 1);
      for (const x of state.roleStyles || []) if (list.includes(x.role)) x.order = list.indexOf(x.role) + 1;
      if (assigned) for (const p of wizard.week.team) if (p.role === role) p.role = form.get('replacement');
    });
  });
};
const scopeNote = () => '<p class="hint" style="margin-top:13px">La configuración pertenece a la semana del ' + E(C.fmt(w().key)) + '. Las semanas nuevas pueden heredarla.</p>';
const selectionCount = n => n === 0 ? 'Ningún empleado seleccionado' : n === 1 ? '1 empleado seleccionado' : n + ' empleados seleccionados';
function teamPage() {
  const x = w();
  const picker = x.closed ? '' : '<div class="panelhead"><span id="team-count" aria-live="polite">' + selectionCount(0) + '</span>' +
    btn('Añadir regla a la selección', 'selection-rule', 'layers', '', '', '', true) + '</div>';
  const selectAll = x.closed ? '' : '<th scope="col" class="team-check"><label><input type="checkbox" id="team-all" aria-label="Seleccionar todo el equipo" title="Seleccionar todo el equipo"></label></th>';
  return head('Equipo y reglas', x.closed ? 'Consulta los contratos y las reglas de esta semana definitiva.' : 'Marca a varios empleados para añadirles la misma regla.', btn('Rotación','rotation','history','','','',x.closed) + btn('Reglas generales', 'personrules', 'layers') + btn('Añadir empleado', 'editperson', 'plus', 'primary', '', '', x.closed)) +
    '<section class="panel" id="team-selection">' + picker + '<div class="scroll"><table class="data"><thead><tr>' + selectAll + '<th>Empleado</th><th>Puesto</th><th>Contrato semanal</th><th>Reglas</th><th></th></tr></thead><tbody>' + x.team.map(p => {
    const r = x.rules.filter(r => r.person === p.id);
    const selectPerson = x.closed ? '' : '<td class="team-check"><label><input type="checkbox" name="team-person" value="' + E(p.id) + '" aria-label="Seleccionar a ' + E(p.name) + ', ' + E(p.role) + '"></label></td>';
    return '<tr>' + selectPerson + '<td>' + person(p) + '</td><td>' + E(p.role) + '</td><td>' + C.hours(p.contract) + ' h</td><td>' + btn(r.length + ' ' + (r.length === 1 ? 'regla' : 'reglas'), 'personrules', 'layers', 'small', p.id) + '</td><td>' + btn('Editar', 'editperson', 'edit', 'small', p.id, '', x.closed) + '</td></tr>'
  }).join('') + '</tbody></table></div></section>' + scopeNote()
}
document.addEventListener('change', event => {
  const input = event.target;
  if (!input.matches('#team-all, #team-selection [name="team-person"]')) return;
  const panel = input.closest('#team-selection');
  const all = $('#team-all', panel);
  const boxes = $$('[name="team-person"]', panel);
  if (input === all) for (const box of boxes) box.checked = all.checked;
  const count = boxes.filter(box => box.checked).length;
  all.checked = count === boxes.length;
  all.indeterminate = count > 0 && count < boxes.length;
  $('#team-count', panel).textContent = selectionCount(count);
  $('[data-do="selection-rule"]', panel).disabled = count === 0;
});
handlers['selection-rule'] = () => {
  const ids = $$('#team-selection [name="team-person"]:checked').map(box => box.value);
  if (ids.length) openRuleEditor(ids, '', true);
};
handlers.editperson = pid => {
  const week = w();
  if (week.closed)
    return;
  const p = week.team.find(p => p.id === pid) || {
    id: C.id(),
    name: '',
    role: C.defaultTeamRole(st.roles),
    contract: 2400
  };
  modal(pid ? 'Editar empleado' : 'Añadir empleado', C.span(week.key), field('Nombre', inp('name', p.name, 'text', 'required maxlength="160" autofocus')) + '<div class="fields">' + field('Puesto', roleSelect('role', p.role, st.roles, false, 'required')) + field('Horas semanales de contrato', inp('contract', p.contract / 60, 'number', 'min="0" max="168" step="any" required')) + '</div>', 'Guardar empleado', async f => {
    const data = {
      ...p,
      name: f.get('name').trim(),
      role: f.get('role').trim(),
      contract: Math.round(Number(f.get('contract')) * 60)
    };
    await edit(k => {
      if (pid)
        Object.assign(k.team.find(p => p.id === pid), data);
      else
        k.team.push(data)
    });
    toast('Empleado guardado')
  }, {
    left: pid && week.team.length > 1 ? btn('Quitar de la semana', 'delperson', 'trash', 'danger small', pid) : ''
  })
};
handlers.delperson = pid => {
  const p = w().team.find(p => p.id === pid);
  modal('Quitar a ' + p.name, 'Solo afecta a esta semana.', '<p>Se quitarán sus asignaciones y sus reglas de este cuadrante. Los demás cuadrantes guardados conservan su información.</p>', 'Quitar empleado', async () => {
    await edit(x => {
      C.takeOut(x,new Set([pid]));
    })
  })
};
handlers.personrules = (pid='') => {
  const week = w(), person = week.team.find(p => p.id === pid);
  const general = week.teamRules || [];
  const rules = pid ? week.rules.filter(r => r.person === pid) : general;
  const rows = list => list.map(r => '<div class="spread line"><div><strong>' + E(C.ruleName(r, week)) + '</strong><small style="display:block">' + E(C.when(r)) + '</small></div><div class="row">' + badge(r.hard ? 'Obligatoria' : 'Preferencia', r.hard ? 'neutral' : 'amber') + (!week.closed && (r.person || '') === pid ? ib('Editar regla', 'editrule', 'edit', pid, r.id) : '') + '</div></div>').join('');
  const personal = '<div>' + (rows(rules) || '<p class="sub">' + (pid ? 'Aún no hay reglas personales.' : 'Aún no hay reglas generales.') + '</p>') + '</div>';
  const inherited = pid && general.length ? '<details><summary>Reglas generales que también se aplican (' + general.length + ')</summary>' + rows(general) + '</details>' : '';
  modal(pid ? 'Reglas de ' + person.name : 'Reglas generales', pid ? person.role + ' · ' + C.hours(person.contract) + ' h semanales' : 'Se aplican a cada persona de la plantilla, incluidas las nuevas incorporaciones.',
    personal + (!week.closed ? btn('Añadir regla', 'editrule', 'plus', 'primary', pid) : '') + inherited, '', null, {wide:true});
};
handlers.editrule = (pid, rid) => openRuleEditor(pid ? [pid] : null, rid);
function openRuleEditor(personIds, rid, fromSelection=false) {
  const week = w();
  if (week.closed)
    return;
  const selected = personIds && new Set(personIds);
  const people = selected ? week.team.filter(p => selected.has(p.id)) : [];
  if (selected && (!people.length || people.length !== selected.size)) return;
  const pid = people[0]?.id || '';
  const existing = (selected ? week.rules : week.teamRules || []).find(r => r.id === rid && (r.person || '') === pid);
  if (rid && !existing) return;
  const r = existing || {
    type: selected ? 'fixed' : 'offCount',
    shift: week.shifts.find(s => s.kind === 'work').id,
    hard: true,
    days: [0, 1, 2, 3, 4, 5, 6],
    from: '',
    to: '',
    n: 2,
    op: selected ? 'eq' : 'min'
  };
  const familyChoices = Object.entries(C.families).filter(([key]) => week.shifts.some(s => C.familyOf(s) === key));
  const shiftChoices = [...familyChoices.map(([key,label]) => [C.familyRef(key),label + ' · cualquier horario compatible']),
    ...week.shifts.map(s => [s.id,s.name + (s.kind === 'work' ? ' · ' + C.times(s) : '')])];
  const scope = !r.from && !r.to ? 'always' : r.from === r.to ? 'date' : r.from === week.key && r.to === C.add(week.key, 6) ? 'week' : 'range';
  const body = field('Condición', sel('type', Object.entries(C.rnames), r.type)) + '<div id="rule-shift">' + field('Turno', sel('shift', shiftChoices, C.ruleShift(r,week.shifts))) + '</div><div id="rule-count" class="fields"><div id="rule-op">' + field('Cantidad', sel('op', [['eq', 'Exactamente'], ['min', 'Al menos'], ['max', 'Como máximo']], r.op)) + '</div>' + field('Número de días o turnos', inp('n', r.n ?? 2, 'number', 'min="0" max="7" step="1"')) + '</div><div class="fields">' + field('Prioridad', sel('hard', [['yes', 'Obligatoria'], ['no', 'Preferencia flexible']], r.hard ? 'yes' : 'no')) + field('Cuándo se aplica', sel('scope', [['always', 'Todas las semanas'], ['week', 'Solo esta semana'], ['date', 'Una fecha concreta'], ['range', 'Entre dos fechas']], scope)) + '</div><div id="rule-dates" class="fields"><div>' + field('Desde / fecha', inp('from', r.from || week.key, 'date')) + '</div><div id="rule-to">' + field('Hasta', inp('to', r.to || C.add(week.key, 6), 'date')) + '</div></div><div id="rule-days" class="gap6"><strong>Días de aplicación</strong><div class="daychecks">' + C.short.map((n, d) => '<label>' + inp('d' + d, '1', 'checkbox', (r.days.includes(d) ? 'checked ' : '') + 'aria-label="' + C.days[d] + '"') + '<span>' + n + '</span></label>').join('') + '</div></div><p class="note" id="rule-hint"></p><div id="rule-propagate">' + check('propagate', 'Actualizar también las semanas posteriores que ya estén abiertas', true) + '</div>';
  const recipients = fromSelection ? '<div class="gap6"><ul class="rule-recipients" aria-label="Empleados que recibirán la regla">' +
    people.map(p => '<li>' + E(p.name) + ' · ' + E(p.role) + '</li>').join('') +
    '</ul><p class="hint">Después podrás editar la regla por separado en la ficha de cada persona.</p></div>' : '';
  const applyLabel = 'Aplicar a ' + people.length + (people.length === 1 ? ' empleado' : ' empleados');
  modal(fromSelection ? 'Añadir regla a la selección' : rid ? 'Editar regla' : 'Añadir regla',
    fromSelection ? selectionCount(people.length) : pid ? people[0].name : 'Toda la plantilla',
    recipients + body, fromSelection ? applyLabel : 'Guardar regla', async f => {
    const type = f.get('type'),
      scope = f.get('scope'),
      from = scope === 'always' ? '' : scope === 'week' ? week.key : f.get('from'),
      to = scope === 'always' ? '' : scope === 'date' ? from : scope === 'week' ? C.add(week.key, 6) : f.get('to');
    const data = {
      type,
      hard: f.get('hard') === 'yes',
      days: scope === 'date' ? [0, 1, 2, 3, 4, 5, 6] : C.days.map((_, d) => d).filter(d => f.has('d' + d)),
      from,
      to
    };
    if (['fixed', 'ban', 'only', 'shiftCount'].includes(type)) {
      data.shift = f.get('shift');
      if (!C.isFamily(data.shift)) data.exact = true;
    }
    if (C.counts.includes(type)) {
      data.n = Number(f.get('n'));
      data.op = type === 'maxRun' ? 'max' : type === 'freeRun' ? 'min' : f.get('op')
    }
    if (!data.days.length)
      throw Error('Selecciona al menos un día.');
    if (from && to && to < from)
      throw Error('La fecha final debe ser igual o posterior a la inicial.');
    await mutate(state => C.saveRule(state.weeks, week.key, data, {
      personIds, ruleId: rid, includeLater: scope !== 'week' && f.has('propagate')
    }));
    if (fromSelection) {
      toast('Regla aplicada a ' + people.length + (people.length === 1 ? ' empleado' : ' empleados'));
      return;
    }
    handlers.personrules(pid);
    return false
  }, {
    left: rid ? btn('Eliminar regla', 'delrule', 'trash', 'danger small', pid, rid) : '',
    setup(form) {
      const tips = {
        only: 'Permite librar. En los días en los que trabaje solo podrá hacer el turno elegido.',
        fixed: 'Asigna el turno elegido en cada día marcado. También admite libres y vacaciones.',
        ban: 'Excluye este turno de los días marcados.',
        work: 'Exige un turno de trabajo. El generador elige cuál.',
        offCount: 'Cuenta los días con un turno de tipo Libre dentro de los días marcados.',
        freeRun: 'Busca un bloque de días libres seguidos dentro de los días marcados.',
        maxRun: 'Limita las jornadas consecutivas. Se comprueba también la continuidad con semanas contiguas guardadas.',
        shiftCount: 'Cuenta cuántas veces aparece el turno en los días marcados.'
      };
      const update = () => {
        const t = form.elements.type.value,
          sc = form.elements.scope.value,
          hasShift = ['fixed', 'ban', 'only', 'shiftCount'].includes(t);
        $('#rule-shift').style.display = hasShift ? '' : 'none';
        for (const o of form.elements.shift.options)
          o.disabled = t === 'only' && !week.shifts.some(s => C.matches(s,o.value) && s.kind === 'work');
        if (hasShift && form.elements.shift.selectedOptions[0]?.disabled)
          form.elements.shift.value = week.shifts.find(s => s.kind === 'work').id;
        $('#rule-count').style.display = C.counts.includes(t) ? '' : 'none';
        $('#rule-op').style.display = ['offCount', 'shiftCount'].includes(t) ? '' : 'none';
        $('#rule-dates').style.display = ['date', 'range'].includes(sc) ? '' : 'none';
        $('#rule-to').style.display = sc === 'range' ? '' : 'none';
        $('#rule-days').style.display = sc === 'date' ? 'none' : '';
        $('#rule-propagate').style.display = sc !== 'week' && st.weeks.some(x => x.key > week.key && !x.closed && (!selected || x.team.some(q => selected.has(q.id)))) ? '' : 'none';
        form.elements.from.required = ['date', 'range'].includes(sc);
        form.elements.to.required = sc === 'range';
        form.elements.n.required = C.counts.includes(t);
        $('#rule-hint').textContent = tips[t]
      };
      form.elements.type.onchange = update;
      form.elements.scope.onchange = update;
      update()
    }
  })
}
handlers.delrule = (pid, rid) => {
  const listKey = pid ? 'rules' : 'teamRules';
  const current = w(),
    also = st.weeks.some(x => x.key > current.key && !x.closed && x[listKey]?.some(r => r.id === rid));
  modal('Eliminar regla', C.ruleName(current[listKey].find(r => r.id === rid), current), '<p>La regla se quitará de la configuración de esta semana.</p>' + (also ? check('later', 'Quitar también esta regla de las semanas posteriores abiertas', true) : ''), 'Eliminar regla', async f => {
    await mutate(s => {
      for (const x of s.weeks)
        if (!x.closed && (x.key === current.key || f.has('later') && x.key > current.key))
          x[listKey] = (x[listKey] || []).filter(r => r.id !== rid)
    });
    handlers.personrules(pid);
    return false
  })
};
function shiftsPage() {
  const week = w();
  return head('Tipos de turno', 'Define los horarios, los descansos y las ausencias que utiliza el restaurante.', btn('Añadir turno', 'editshift', 'plus', 'primary', '', '', week.closed)) + '<div class="cards">' + week.shifts.map(s => '<section class="box"><div class="cardhead"><span class="badgecode" style="' + tone(s) + '">' + E(s.code) + '</span>' + (!week.closed ? ib('Editar ' + s.name, 'editshift', 'edit', s.id) : '') + '</div><h2>' + E(s.name) + '</h2><p class="sub">' + E(C.times(s)) + '</p>' + (s.kind === 'work' ? '<small>' + E([C.families[C.familyOf(s)],s.roles?.join(', ') || 'Todos los puestos'].filter(Boolean).join(' · ')) + '</small>' : '') + '<div class="divider" style="margin:15px 0"></div><div class="spread"><small>' + ({
    work: 'Trabajo',
    off: 'Día libre',
    absence: 'Ausencia'
  }[s.kind]) + '</small><b>' + C.hours(C.minutes(s)) + ' h</b></div></section>').join('') + '</div>' + scopeNote()
}
handlers.editshift = sid => {
  const setup = !st && wizard,
    week = setup ? wizard.week : w();
  if (week.closed)
    return;
  const old = week.shifts.find(s => s.id === sid),
    s = old || {
      id: C.id(),
      name: '',
      code: '',
      kind: 'work',
      color: C.colors[week.shifts.length % C.colors.length],
      parts: [['09:00', '17:00']],
      pause: 0,
      credit: 0
    };
  const availableRoles = [...new Set([...(setup ? wizard.roles : st.roles),...(s.roles || [])])];
  const roleFields = '<fieldset class="shift-roles"><legend>Puestos que pueden hacer este turno</legend>' +
    check('allRoles','Todos los puestos',!s.roles?.length) + '<div class="role-options">' +
    availableRoles.map(role => '<label class="check"><input type="checkbox" name="allowedRole" value="' + E(role) + '"' +
      (s.roles?.includes(role) ? ' checked' : '') + '>' + E(role) + '</label>').join('') + '</div></fieldset>';
  const groupField = field('Grupo de turno',sel('family',[['','Horario independiente'],...Object.entries(C.families)],C.familyOf(s)));
  const body = '<div class="fields">' + field('Nombre del turno', inp('name', s.name, 'text', 'required maxlength="160"')) + field('Código para Excel', inp('code', s.code, 'text', 'required maxlength="12"')) + field('Tipo', sel('kind', [['work', 'Trabajo con horario'], ['off', 'Día libre'], ['absence', 'Ausencia o vacaciones']], s.kind)) + field('Color', inp('color', s.color, 'color')) + '</div><div id="workpart" class="stack">' + groupField + roleFields + '<div class="fields">' + field('Entrada', inp('start', s.parts[0]?.[0] || '09:00', 'time')) + field('Salida', inp('end', s.parts[0]?.[1] || '17:00', 'time')) + '</div>' + check('split', 'Turno partido con un segundo tramo', s.parts.length === 2) + '<div class="fields" id="secondpart">' + field('Segunda entrada', inp('start2', s.parts[1]?.[0] || '18:00', 'time')) + field('Segunda salida', inp('end2', s.parts[1]?.[1] || '21:00', 'time')) + '</div>' + field('Pausa no computable (minutos)', inp('pause', s.pause, 'number', 'min="0" max="1439" step="1"')) + '<p class="hint">Una salida anterior a la entrada se cuenta en el día siguiente. La pausa se descuenta de las horas. Para excluir una franja concreta de la cobertura, utiliza los dos tramos.</p></div><div id="creditpart">' + field('Horas computables sin trabajar', inp('credit', s.credit / 60, 'number', 'min="0" max="24" step="any"')) + '</div>';
  modal(old ? 'Editar turno' : 'Añadir turno', setup ? 'Configuración inicial' : C.span(week.key), body, 'Guardar turno', async f => {
    const kind = f.get('kind'),
      snew = {
        id: s.id,
        name: f.get('name').trim(),
        ...(kind === 'work' ? {family:f.get('family'),roles:f.has('allRoles') ? [] : f.getAll('allowedRole')} : {}),
        code: f.get('code').trim(),
        kind,
        color: f.get('color'),
        parts: kind === 'work' ? [[f.get('start'), f.get('end')], ...(f.has('split') ? [[f.get('start2'), f.get('end2')]] : [])] : [],
        pause: kind === 'work' ? Number(f.get('pause')) : 0,
        credit: kind === 'work' ? 0 : Math.round(60 * Number(f.get('credit')))
      };
    if (kind === 'work' && !f.has('allRoles') && !snew.roles.length) throw Error('Selecciona al menos un puesto o marca Todos los puestos.');
    const apply = x => {
      if (kind !== 'work') x.needs = x.needs.filter(n => n.shift !== s.id || n.counts.some(count => count > 0));
      if (old)
        x.shifts[x.shifts.findIndex(q => q.id === s.id)] = snew;
      else
        x.shifts.push(snew)
    };
    if (setup) {
      const temp = C.copy(week);
      apply(temp);
      C.validate({
        format: 'TurnosBell',
        version: 1,
        store: wizard.store,
        active: temp.key,
        weeks: [{
          ...temp,
          team: [{
            id: 'prueba',
            name: 'Equipo',
            role: 'Equipo',
            contract: 0
          }]
        }]
      });
      wizard.week.shifts = temp.shifts;
      render();
      shiftListWizard();
      return false
    }
    await edit(apply);
    toast('Tipo de turno guardado')
  }, {
    left: old && !setup ? btn('Eliminar turno', 'delshift', 'trash', 'danger small', sid) : '',
    setup(form) {
      const update = () => {
        const on = form.elements.kind.value === 'work';
        $('#workpart').style.display = on ? '' : 'none';
        $('.role-options',form).hidden = form.elements.allRoles.checked;
        $('#creditpart').style.display = on ? 'none' : '';
        $('#secondpart').style.display = form.elements.split.checked ? '' : 'none';
        for (const n of ['start', 'end'])
          form.elements[n].required = on;
        for (const n of ['start2', 'end2'])
          form.elements[n].required = on && form.elements.split.checked
      };
      form.elements.allRoles.onchange = update;
      form.elements.kind.onchange = update;
      form.elements.split.onchange = update;
      update()
    }
  })
};
handlers.delshift = sid => {
  const week = w(),
    s = week.shifts.find(s => s.id === sid);
  if ([...week.rules, ...(week.teamRules || [])].some(r => r.shift === sid) || week.needs.some(n => n.shift === sid && n.counts.some(count => count > 0)) || Object.values(week.plan).some(row => row.some(c => c?.s === sid)))
    return message('El turno está en uso', 'Cambia antes las casillas, reglas o mínimos que utilizan «' + s.name + '» en esta semana.');
  modal('Eliminar ' + s.name, '', '<p>Se quitará de los tipos de turno de esta semana.</p>', 'Eliminar turno', () => edit(x => {
    x.needs = x.needs.filter(n => n.shift !== sid);
    x.shifts = x.shifts.filter(s => s.id !== sid)
  }))
};
const dayHeaders = () => C.days.map(day => '<th scope="col" title="' + day + '">' + day.slice(0,3) + '</th>').join('');
function coverageTable(week, plan=week.plan) {
  const needs = C.coverageNeeds(week), work = week.shifts.filter(s => s.kind === 'work');
  const shared = week.needs.filter(n => C.isFamily(n.shift) && !n.role).map(n => ({id:n.shift,name:C.refName(week,n.shift)}));
  const counts = new Map([...work,...shared].map(s => [s.id, Array.from({length:7}, () => new Map())]));
  for (const p of week.team) for (let d=0; d<7; d++) {
    const shift = work.find(s => s.id === plan[p.id]?.[d]?.s);
    if (!shift || !C.allowed(shift,p.role)) continue;
    for (const ref of [shift.id,C.familyRef(C.familyOf(shift))]) {
      const group = counts.get(ref)?.[d];
      if (group) { group.set('',(group.get('') || 0) + 1); group.set(p.role,(group.get(p.role) || 0) + 1); }
    }
  }
  function row(shift, role, minima) {
    return '<tr><th scope="row">' + E(role ? shift.name + ' · ' + role : shift.name) + '</th>' + minima.map((min,d) => {
      const have = counts.get(shift.id)[d].get(role) || 0;
      const description = C.days[d] + ' · ' + shift.name + (role ? ' · ' + role : '') + ' · ' + have + ' asignados de ' + min + ' requeridos';
      return '<td><span class="pill ' + (have < min ? 'amber' : min ? 'green' : 'neutral') + '" title="' + E(description) + '" aria-label="' + E(description) + '">' + have + ' / ' + min + '</span></td>';
    }).join('') + '</tr>';
  }
  const rows = [...work,...shared].map(shift => {
    const own = needs.filter(n => n.shift === shift.id), roles = own.filter(n => n.role);
    const total = C.days.map((_,d) => C.requiredStaff(own,d));
    return row(shift,'',total) + roles.map(n => row(shift,n.role,n.counts)).join('');
  }).join('');
  const service = week.serviceHours || !week.closed ? '<tr><th scope="row">Horario de servicio</th>' + C.days.map((_,d) => {
    const range = C.serviceRange(week,d,needs);
    return '<td>' + (range ? C.serviceTime(range[0]) + '–' + C.serviceTime(range[1]) : '—') + '</td>';
  }).join('') + '</tr>' : '';
  return '<div class="scroll"><table class="data coverage-table"><caption>Personas asignadas / mínimo necesario</caption><thead><tr><th scope="col">Turno</th>' + dayHeaders() + '</tr></thead><tbody>' + rows + service + '</tbody></table></div>';
}
function coveragePage() {
  const week = w(), sm = C.shiftMap(week);
  const roles = week.needs.filter(n => n.role);
  const rows = roles.map(n => '<tr><th scope="row">' + E(C.refName(week,n.shift)) + '</th><td>' + E(n.role) + '</td>' + n.counts.map(c => '<td>' + c + '</td>').join('') + '<td>' + (!week.closed ? ib('Editar mínimo', 'editneed', 'edit', n.id) : '') + '</td></tr>').join('');
  return head('Cobertura', 'Revisa cuántas personas hay en cada turno y si el restaurante queda atendido durante todo el servicio.',
    btn('Mínimos por turno', 'coverage-minima', 'edit', 'primary', '', '', week.closed)) +
    '<div class="stack"><section class="panel"><div class="panelhead"><h2>Cobertura por día</h2></div>' + coverageTable(week) + '</section>' +
    '<section class="panel"><div class="panelhead"><div><h2>Mínimos por puesto</h2><p class="hint">Las personas de cada puesto cuentan dentro del total del turno.</p></div>' + btn('Añadir mínimo por puesto','editneed','plus','','','puesto',week.closed) + '</div>' +
    (rows ? '<div class="scroll"><table class="data"><thead><tr><th>Turno</th><th>Puesto</th>' + dayHeaders() + '<th></th></tr></thead><tbody>' + rows + '</tbody></table></div>' : '') + '</section>' +
    '<section class="box spread"><div class="gap6"><h2>Descanso y contrato</h2><p class="sub">' + C.hours(week.rest) + ' h mínimas entre jornadas · ' + (week.allowOver ? 'Horas extra solo como último recurso' : 'Contrato como máximo') + '</p></div>' + btn('Configurar', 'limits', 'filter', '', '', '', week.closed) + '</section></div>' + scopeNote();
}
handlers['coverage-minima'] = () => {
  const week = w();
  if (week.closed) return;
  const needs = C.coverageNeeds(week), work = week.shifts.filter(s => s.kind === 'work');
  const inputName = (shift,d) => 'min-' + shift.id + '-' + d;
  const rows = work.map(shift => {
    const n = needs.find(n => n.shift === shift.id && !n.role);
    return '<tr><th scope="row">' + E(shift.name) + '<small>' + E(C.times(shift)) + '</small></th>' + C.days.map((day,d) => '<td>' +
      inp(inputName(shift,d),n?.counts[d] ?? 0,'number','min="0" max="9999" step="1" required aria-label="' + E(day + ' · ' + shift.name) + '"') + '</td>').join('') + '</tr>';
  }).join('');
  const hoursRows = C.days.map((day,d) => {
    const own = week.serviceHours?.[d], range = C.serviceRange(week,d,needs);
    const time = (key,label,index) => inp(key+d,own?.[key] || (range ? C.hm(range[index]) : ''),'time','aria-label="' + day + ' · ' + label + '"');
    return '<tr><th scope="row">' + day + '</th><td>' + inp('custom'+d,'1','checkbox',(own ? 'checked ' : '') + 'aria-label="Personalizar el horario del ' + day.toLowerCase() + '"') + '</td><td>' + time('start','Inicio',0) + '</td><td>' + time('end','Fin',1) + '</td></tr>';
  }).join('');
  const body = '<p>Indica el mínimo de personas de cada turno. Pon 0 los días en que ese turno sea opcional.</p>' +
    '<div class="scroll"><table class="data coverage-inputs"><thead><tr><th>Turno</th>' + dayHeaders() + '</tr></thead><tbody>' + rows + '</tbody></table></div>' +
    '<details id="service-settings"><summary>Horario de servicio por día</summary><p class="hint">Se comprueba que haya alguien desde el inicio del primer turno requerido hasta el final del último. Puedes fijar otras horas para cada día. Un fin anterior al inicio cae al día siguiente. Si coinciden, se cubren 24 horas.</p>' +
    '<div class="scroll"><table class="data"><thead><tr><th>Día</th><th>Personalizar</th><th>Desde</th><th>Hasta</th></tr></thead><tbody>' + hoursRows + '</tbody></table></div></details>' +
    btn('Mínimos compartidos por grupo','group-minima','layers');
  modal('Mínimos por turno', C.span(week.key), body, 'Guardar mínimos', async (f,form) => {
    await edit(x => {
      for (const shift of work) {
        const counts = C.days.map((_,d) => Number(f.get(inputName(shift,d))));
        const row = x.needs.find(n => n.shift === shift.id && !n.role);
        if (row) row.counts = counts;
        else if (counts.some(n => n !== (week.needs.some(item => item.shift === C.familyRef(C.familyOf(shift)) && !item.role) ? 0 : 1))) x.needs.push({id:C.id(), shift:shift.id, role:'', counts});
      }
      x.serviceHours = C.days.map((_,d) => f.has('custom'+d) ? {start:f.get('start'+d),end:f.get('end'+d)} : null);
    });
    if (form.dataset.next === 'groups') { handlers['group-minima'](); return false; }
    toast('Mínimos y horario de servicio guardados');
  }, {wide:true, setup(form) {
    const fields = form.elements;
    function updateHours() {
      const general = work.map(shift => ({shift:shift.id,role:'',counts:C.days.map((_,d) => Number(fields[inputName(shift,d)].value))}));
      const draftNeeds = [...general,...needs.filter(n => n.role || C.isFamily(n.shift))];
      const autoWeek = {...week, serviceHours:Array(7).fill(null)};
      C.days.forEach((_,d) => {
        const own = fields['custom'+d].checked, range = C.serviceRange(autoWeek,d,draftNeeds);
        for (const [i,key] of ['start','end'].entries()) {
          const time = fields[key+d];
          time.disabled = !own; time.required = own;
          if (!own) time.value = range ? C.hm(range[i]) : '';
        }
      });
    }
    form.addEventListener('input',updateHours);
    form.addEventListener('change',updateHours);
    form.addEventListener('invalid', event => {if (event.target.closest('#service-settings')) $('#service-settings').open = true;},true);
    updateHours();
  }});
};
handlers['group-minima'] = (_a,_b,button) => {
  const parent = button?.closest('form');
  if (parent) {
    parent.dataset.next = 'groups';
    if (parent.reportValidity()) parent.requestSubmit();
    else delete parent.dataset.next;
    return;
  }
  const week = w();
  const groups = Object.entries(C.families).filter(([key]) => week.shifts.some(s => C.familyOf(s) === key));
  const body = groups.map(([key,label]) => {
    const saved = week.needs.find(n => n.shift === C.familyRef(key) && !n.role);
    const names = week.shifts.filter(s => C.familyOf(s) === key).map(s => s.name).join(', ');
    return '<fieldset><legend>' + E(label) + '</legend>' + check('use-'+key,'Compartir mínimo entre horarios',!!saved) +
      '<p class="hint">' + E(names) + '</p><div class="fields three">' + C.days.map((day,d) =>
        field(day,inp(key+d,saved?.counts[d] ?? 1,'number','min="0" max="9999" step="1" required'))).join('') + '</div></fieldset>';
  }).join('');
  if (!groups.length) return message('Mínimos compartidos','Asigna un grupo a tus horarios en Tipos de turno.');
  modal('Mínimos compartidos por grupo',C.span(week.key),'<p>Al activar un grupo, su mínimo sustituye los mínimos generales de sus horarios. Puedes añadir después mínimos específicos por horario o puesto.</p>' + body,'Guardar mínimos',f => edit(x => {
    for (const [key] of groups) {
      const ref = C.familyRef(key), saved = x.needs.find(n => n.shift === ref && !n.role);
      if (f.has('use-'+key)) {
        const counts = C.days.map((_,d) => Number(f.get(key+d)));
        if (saved) saved.counts = counts;
        else {
          const members = x.shifts.filter(s => C.familyOf(s) === key).map(s => s.id);
          x.needs = x.needs.filter(n => n.role || !members.includes(n.shift));
          x.needs.push({id:C.id(),shift:ref,role:'',counts});
        }
      } else if (saved) x.needs = x.needs.filter(n => n.shift !== ref);
    }
  }),{wide:true});
};
handlers.rotation = () => {
  const week = w(), r = C.rotationSettings(week);
  const body = field('Semanas de historial para alternar turnos y libres',inp('lookback',r.lookback,'number','min="1" max="52" required')) +
    check('enabled','Repartir fines de semana completos de descanso',!!r.every) +
    '<div id="weekend-options" class="fields">' + field('Un sábado y domingo juntos cada cuántas semanas',inp('every',r.every || 4,'number','min="1" max="52" required')) +
    field('Máximo de personas que pueden coincidir',inp('cap',r.cap || '','number','min="1" max="9999" placeholder="Automático"')) + '</div><p id="rotation-cap" class="hint" aria-live="polite"></p>';
  modal('Rotación y fines de semana',C.span(week.key),body,'Guardar rotación',f => edit(x => {
    const every = f.has('enabled') ? Number(f.get('every')) : 0;
    x.rotation = {lookback:Number(f.get('lookback')),every,cap:every ? Number(f.get('cap')) : 0,since:r.every === every ? r.since : x.key};
  }),{setup(form) {
    const toggle = () => { $('#weekend-options').hidden = !form.elements.enabled.checked;
      form.elements.every.disabled = form.elements.cap.disabled = !form.elements.enabled.checked;
      const every = Number(form.elements.every.value), cap = Number(form.elements.cap.value), slots = every * cap;
      $('#rotation-cap').textContent = form.elements.enabled.checked && every && cap && slots < week.team.length ?
        'Con ese máximo pueden librar ' + slots + ' de ' + week.team.length + ' personas en ' + every + ' semanas.' : '';
    };
    form.addEventListener('input',toggle); form.elements.enabled.onchange = toggle; toggle();
  }});
};
handlers.limits = () => {
  const week = w();
  modal('Descanso y contrato', 'Ajustes del generador para esta semana.', field('Descanso mínimo entre jornadas (horas)', inp('rest', week.rest / 60, 'number', 'min="0" max="24" step="any" required')) + check('over', 'Permitir horas extra si faltan personas para cubrir los mínimos o lo exige una regla obligatoria o una casilla bloqueada', week.allowOver), 'Guardar ajustes', f => edit(x => {
    x.rest = Math.round(60 * Number(f.get('rest')));
    x.allowOver = f.has('over')
  }))
};
handlers.editneed = (nid, preset) => {
  const week = w();
  if (week.closed)
    return;
  const n = week.needs.find(n => n.id === nid) || {
    id: C.id(),
    shift: week.shifts.find(s => s.kind === 'work').id,
    role: preset === 'puesto' ? st.roles[0] : '',
    counts: Array(7).fill(1)
  };
  modal(nid ? 'Editar mínimo' : 'Añadir mínimo', 'Número de personas que deben cubrir el turno cada día.', '<div class="fields">' + field('Turno', sel('shift', week.shifts.filter(s => s.kind === 'work').map(s => [s.id, s.name]), n.shift)) + field('Puesto', roleSelect('role', n.role, st.roles, preset !== 'puesto')) + '</div><div class="fields three">' + C.days.map((day, d) => field(day, inp('d' + d, n.counts[d], 'number', 'min="0" max="9999" step="1" required'))).join('') + '</div>', 'Guardar mínimo', f => edit(x => {
    const obj = {
      id: n.id,
      shift: f.get('shift'),
      role: f.get('role'),
      counts: C.short.map((_, d) => Number(f.get('d' + d)))
    };
    if (nid)
      x.needs[x.needs.findIndex(n => n.id === nid)] = obj;
    else
      x.needs.push(obj)
  }), {
    left: nid ? btn('Eliminar mínimo', 'delneed', 'trash', 'small danger', nid) : ''
  })
};
handlers.delneed = nid => modal('Eliminar mínimo', '', '<p>El generador dejará de exigir este mínimo de personal.</p>', 'Eliminar mínimo', () => edit(x => {
  x.needs = x.needs.filter(n => n.id !== nid)
}));
function eventsPage() {
  const week = w();
  const all = st.weeks.some(x => x.events.length);
  return head('Eventos', 'Ajusta el personal previsto para conciertos, partidos y días especiales.', (all ? btn('Reutilizar evento', 'reuseevent', 'copy', '', '', '', week.closed) : '') + btn('Añadir evento', 'editevent', 'plus', 'primary', '', '', week.closed)) + '<section class="panel"><div class="panelhead"><h2>' + E(C.span(week.key)) + '</h2></div>' + (week.events.length ? '<div class="tabpanel">' + [...week.events].sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start)).map(e => '<div class="spread line"><div class="row"><div class="eventdate"><b>' + Number(e.date.slice(8)) + '</b><small>' + E(C.fmt(e.date, {
    month: 'short'
  })) + '</small></div><div><h3>' + E(e.name) + '</h3><span class="hint">' + E(C.fmt(e.date, {
    weekday: 'long'
  }) + ' · ' + e.start + '–' + e.end + ' · ' + (e.role || 'Todo el equipo')) + '</span></div></div><div class="row">' + badge((e.pct > 0 ? '+' : '') + e.pct + ' % ventas', 'neutral') + badge(e.target + ' personas', 'green') + (!week.closed ? ib('Editar evento', 'editevent', 'edit', e.id) : '') + '</div></div>').join('') + '</div>' : empty('event', 'Semana sin eventos', 'Añade una fecha, un horario y el mínimo de personal que quieres tener presente.')) + '</section>'
}
handlers.editevent = eid => eventForm(eid);
handlers.reuseevent = () => {
  const list = orderWeeks().reverse().flatMap(k => k.events.map(e => ({
    week: k,
    e
  })));
  if (!list.length)
    return;
  modal('Reutilizar evento', 'Se copiarán la franja, la previsión y el objetivo de personal.', field('Evento guardado', sel('source', list.map((q, i) => [i, q.e.name + ' · ' + C.fmt(q.e.date, {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  })]), 0)), 'Usar como base', f => {
    const q = list[Number(f.get('source'))],
      d = C.date(q.e.date).getUTCDay();
    eventForm('', {
      ...q.e,
      id: C.id(),
      date: C.add(w().key, (d + 6) % 7)
    });
    return false
  })
};
function eventForm(eid='', template=null) {
  const week = w();
  if (week.closed)
    return;
  const found = week.events.find(e => e.id === eid),
    base = C.forecast(week, week.key, '18:00', '22:00');
  const e = found || template || {
    id: C.id(),
    name: '',
    date: week.key,
    start: '18:00',
    end: '22:00',
    role: '',
    base,
    pct: 25,
    target: Math.ceil(base * 1.25)
  };
  const body = field('Nombre del evento', inp('name', e.name, 'text', 'required maxlength="160" placeholder="Ej. Partido en el barrio"')) + '<div class="fields three">' + field('Fecha', inp('date', e.date, 'date', 'required min="' + week.key + '" max="' + C.add(week.key, 6) + '"')) + field('Desde', inp('start', e.start, 'time', 'required')) + field('Hasta', inp('end', e.end, 'time', 'required')) + '</div>' + field('Puesto que necesita refuerzo', roleSelect('role', e.role, st.roles, true)) + '<div class="fields">' + field('Personal habitual en esa franja', inp('base', e.base, 'number', 'min="0" max="9999" step="1" required')) + field('Variación prevista de ventas (%)', inp('pct', e.pct, 'number', 'min="-100" max="1000" required step="any"')) + '</div><div class="note" id="event-estimate"></div>' + field('Mínimo de personas durante el evento', inp('target', e.target, 'number', 'min="0" max="9999" step="1" required') + '<small>Puedes ajustar la sugerencia. Se comprueba la presencia efectiva en toda la franja y se mantienen los mínimos por turno.</small>');
  modal(found ? 'Editar evento' : 'Añadir evento', C.span(week.key), body, 'Guardar evento', async f => {
    const obj = {
      id: e.id,
      name: f.get('name').trim(),
      date: f.get('date'),
      start: f.get('start'),
      end: f.get('end'),
      role: f.get('role'),
      base: Number(f.get('base')),
      pct: Number(f.get('pct')),
      target: Number(f.get('target'))
    };
    if (obj.start === obj.end)
      throw Error('Indica una franja con entrada y salida diferentes.');
    await edit(x => {
      if (eid)
        x.events[x.events.findIndex(a => a.id === eid)] = obj;
      else
        x.events.push(obj)
    });
    toast('Evento guardado')
  }, {
    left: found ? btn('Eliminar evento', 'delevent', 'trash', 'small danger', eid) : '',
    setup(form) {
      let manual = !!found || !!template,
        manualBase = !!found || !!template;
      const en = form.elements;
      function estimate(update) {
        const n = Math.max(0, Math.ceil(Number(en.base.value) * (1 + Number(en.pct.value) / 100)));
        $('#event-estimate').textContent = 'Sugerencia según la previsión de ventas · ' + n + ' personas.';
        if (update && !manual)
          en.target.value = n
      }
      function range() {
        if (!manualBase && C.validDate(en.date.value))
          en.base.value = C.forecast(week, en.date.value, en.start.value, en.end.value, en.role.value);
        estimate(true)
      }
      for (const k of ['date', 'start', 'end', 'role'])
        en[k].onchange = range;
      en.base.oninput = () => {
        manualBase = true;
        estimate(true)
      };
      en.pct.oninput = () => estimate(true);
      en.target.oninput = () => manual = true;
      estimate(false)
    }
  })
}
handlers.delevent = eid => modal('Eliminar evento', w().events.find(e => e.id === eid).name, '<p>Se quitará su objetivo de personal de esta semana.</p>', 'Eliminar evento', () => edit(x => {
  x.events = x.events.filter(e => e.id !== eid)
}));
