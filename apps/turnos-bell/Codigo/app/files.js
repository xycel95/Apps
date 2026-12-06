'use strict';
function fileCard(icon, title, desc, buttons) {
  return '<section class="box stack"><div class="smalltitle">' + ic(icon) + '<h2>' + E(title) + '</h2></div><p class="sub">' + E(desc) + '</p><div class="actions">' + buttons + '</div></section>'
}
function filesPage() {
  return head('Archivos', 'Exporta el cuadrante o lleva todo el historial a otro ordenador.') + '<div class="cards" style="grid-template-columns:repeat(auto-fit,minmax(265px,1fr))">' + fileCard('grid', 'Excel', 'Exporta una semana o un mes. También puedes leer un cuadrante anterior y revisar sus equivalencias.', btn('Exportar Excel', 'excelout', 'down') + btn('Importar Excel', 'excelin', 'up')) + fileCard('print', 'Cuadrante para compartir', 'Prepara la semana completa, un día o el horario individual de una persona para el corcho o WhatsApp.', btn('Imprimir o guardar PDF', 'print', 'print') + btn('Guardar imagen', 'png', 'down')) + fileCard('shield', 'Copia completa', 'Incluye el restaurante, las semanas, los contratos, las reglas y los eventos. Restaura el archivo en otro equipo para continuar.', btn('Guardar copia', 'backup', 'down') + btn('Restaurar copia', 'restore', 'up')) + fileCard('history', 'Último guardado anterior', 'Puedes revisar y recuperar el estado que había antes del último cambio guardado en este ordenador.', btn('Revisar guardado anterior', 'local-recovery', 'history', '', '', '', demo)) + '</div>'
}
function download(blob, name) {
  const url = URL.createObjectURL(blob),
    a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000)
}
handlers.export = () => modal('Exportar cuadrante', C.span(w().key), '<div class="stack">' + btn('Exportar a Excel', 'excelout', 'grid') + btn('Imprimir o guardar como PDF', 'print', 'print') + btn('Guardar como imagen PNG', 'png', 'down') + '</div>');
handlers.excelout = () => {
  const week = w(),
    months = [...new Set(orderWeeks().map(x => x.key.slice(0, 7)))].reverse();
  modal('Exportar a Excel', 'El archivo incluye el cuadrante, las horas de contrato y la leyenda de turnos.', field('Periodo', sel('scope', [['week', 'Semana seleccionada'], ['month', 'Todas las semanas de un mes']], 'week')) + '<div id="excel-month">' + field('Mes', sel('month', months.map(m => [m, C.fmt(m + '-01', {
    month: 'long',
    year: 'numeric'
  })]), week.key.slice(0, 7))) + '<small>Se incluyen las semanas cuyo lunes pertenece a este mes.</small></div>', 'Descargar Excel', f => {
    const monthly = f.get('scope') === 'month',
      q = monthly ? orderWeeks().filter(x => x.key.startsWith(f.get('month'))) : [week];
    download(Excel.write(q,st.store,st), 'Cuadrante_' + (monthly ? f.get('month') : week.key) + '.xlsx');
    toast('Archivo Excel preparado')
  }, {
    setup(form) {
      const change = () => $('#excel-month').style.display = form.elements.scope.value === 'month' ? '' : 'none';
      form.elements.scope.onchange = change;
      change()
    }
  })
};
handlers.backup = () => {
  download(new Blob([JSON.stringify(st, null, 2)], {
    type: 'application/json'
  }), 'TurnosBell_copia_' + C.today() + '.json');
  toast('Copia completa preparada')
};
function fileDialog(title, desc, accept, cb) {
  modal(title, desc, field('Selecciona el archivo', '<input type="file" name="file" accept="' + accept + '" required>'), 'Continuar', async (f, form) => {
    const file = form.elements.file.files[0];
    if (!file)
      throw Error('Selecciona un archivo.');
    await cb(file);
    return false
  })
}
function restorePreview(data, title, source='') {
  C.validate(data);
  modal(title, source, '<div class="box gap6"><h2>' + E(data.store) + '</h2><p>' + data.weeks.length + ' semanas · ' + E(C.span(data.active)) + ' seleccionada</p></div><p>' + (st ? 'La restauración sustituirá los datos actuales por los de esta copia. Puedes guardar primero tu copia actual.' : 'La copia recuperará todos los cuadrantes y su configuración en este equipo.') + '</p>' + (st ? btn('Descargar mi copia actual', 'backup', 'down', 'small') : ''), 'Restaurar estos datos', async () => {
    if (demo)
      demo = false;
    view = 'grid';
    if (source) await Backups.restoreImported(data);
    else await mutate(() => C.copy(data));
    toast('Copia restaurada')
  })
}
handlers.restore = () => fileDialog('Restaurar una copia', 'Selecciona el archivo .json de Turnos Bell.', '.json,application/json', async file => {
  if (file.size > 100 * 1024 * 1024)
    throw Error('La copia supera 100 MB.');
  let data;
  try {
    data = JSON.parse(await file.text())
  } catch {
    throw Error('El archivo no contiene una copia JSON legible.')
  }
  restorePreview(data, 'Revisar copia de seguridad', file.name)
});
handlers['local-recovery'] = async () => {
  if (!db)
    return;
  const back = await loadRec('anterior');
  if (!back)
    return message('Guardado anterior', 'Aún no hay una versión anterior disponible.');
  restorePreview(back.data, 'Recuperar el guardado anterior')
};
function printModel(week, scope, d, pid) {
  const sm = C.shiftMap(week),
    team = C.orderedTeam(week,st).filter(p => scope !== 'person' || p.id === pid),
    store = st.store;
  let title = C.span(week.key),
    heads = [],
    rows = [];
  const describe = s => s ? [s.name, s.kind === 'work' ? C.times(s) : s.credit ? C.hours(s.credit) + ' h computables' : ''] : ['Sin asignar', ''];
  if (scope === 'day') {
    title = C.fmt(C.add(week.key, d), {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    });
    heads = ['Empleado', 'Puesto', 'Turno', 'Horario', 'Horas'];
    const list = team.map(p => ({
      p,
      s: C.assignedShift(week,p.id,d,sm)
    })).sort((a, b) => C.roleStyle(st,a.p.role).order - C.roleStyle(st,b.p.role).order || (C.segments(a.s)[0]?.[0] ?? 2000) - (C.segments(b.s)[0]?.[0] ?? 2000) || a.p.name.localeCompare(b.p.name, 'es'));
    rows = list.map(({p,s}) => [{
      t: p.name
    }, {
      t: p.role
    }, {
      t: s?.name || 'Sin asignar',
      color: s?.color
    }, {
      t: s ? C.times(s) : '—'
    }, {
      t: C.hours(C.minutes(s)) + ' h'
    }].map(c => ({...c,color:C.roleStyle(st,p.role).color || c.color})))
  }
  else if (scope === 'person') {
    const p = team[0];
    title = p.name + ' · ' + C.span(week.key);
    heads = ['Día', 'Turno', 'Horario', 'Horas'];
    rows = C.days.map((n, d) => {
      const s = C.assignedShift(week,p.id,d,sm);
      return [{
        t: n + ' ' + C.fmt(C.add(week.key, d), {
          day: '2-digit',
          month: '2-digit'
        })
      }, {
        t: s?.name || 'Sin asignar',
        color: s?.color
      }, {
        t: s ? C.times(s) : '—'
      }, {
        t: C.hours(C.minutes(s)) + ' h'
      }]
    })
  }
  else {
    heads = ['Equipo', ...C.days.map((n, d) => n + ' ' + Number(C.add(week.key, d).slice(8))), 'Horas'];
    rows = team.map(p => [{
      t: p.name,
      sub: p.role
    }, ...C.days.map((_, d) => {
      const s = C.assignedShift(week,p.id,d,sm),
        [t, sub] = describe(s);
      return {
        t,
        sub,
        color: s?.color
      }
    }), {
      t: C.hours(C.total(week, p.id, sm)) + ' h'
    }])
  }
  if (scope === 'week' || scope === 'person') {
    rows.forEach((row,i) => {
      const color = C.roleStyle(st,team[scope === 'person' ? 0 : i].role).color;
      if (color) row.forEach(cell => cell.color = color);
    });
  }
  return {
    store,
    title,
    heads,
    rows,
    scope,
    caption: C.scheduleStatus(week)
  }
}
const reportLogo = '@EXPORT_BELL@';
async function sendPrint(model) {
  $('#paper').innerHTML = '<header class="paper-header"><img src="' + reportLogo + '" alt="Taco Bell"><div><p>' + E(model.store) + ' · ' + E(model.caption) + '</p><h1>' + E(model.title) + '</h1></div></header><table><thead><tr>' + model.heads.map(h => '<th>' + E(h) + '</th>').join('') + '</tr></thead><tbody>' + model.rows.map(row => '<tr>' + row.map(c => '<td style="' + (c.color ? 'background:' + shade(c.color) : '') + '">' + E(c.t) + (c.sub ? '<small>' + E(c.sub) + '</small>' : '') + '</td>').join('') + '</tr>').join('') + '</tbody></table><p>⁺¹ indica que la salida es al día siguiente.</p>';
  await $('#paper .paper-header img').decode();
  closeModal();
  window.print()
}
async function imageReport(model, name) {
  const widths = model.scope === 'week' ? [180, 131, 131, 131, 131, 131, 131, 131, 75] : model.scope === 'day' ? [260, 210, 210, 350, 125] : [240, 240, 350, 120];
  const canvas = document.createElement('canvas'),
    ctx = canvas.getContext('2d');
  const wrap = (t, width, font) => {
    ctx.font = font;
    let out = [],
      line = '';
    for (const part of String(t || '').split(' ')) {
      if (ctx.measureText(line + (line ? ' ' : '') + part).width > width && line) {
        out.push(line);
        line = ''
      }
      for (const ch of part) {
        if (ctx.measureText(line + ch).width > width && line) {
          out.push(line);
          line = ''
        }
        line += ch
      }
      line += ' '
    }
    if (line.trim())
      out.push(line.trim());
    return out
  };
  const cells = model.rows.map(row => row.map((c, i) => ({
    ...c,
    lines: wrap(c.t, widths[i] - 16, '600 14px Arial'),
    subs: wrap(c.sub, widths[i] - 16, '12px Arial')
  })));
  const heights = cells.map(row => Math.max(46, ...row.map(c => c.lines.length * 18 + c.subs.length * 15 + 14)));
  const width = widths.reduce((a, b) => a + b, 0) + 48;
  const storeLines = wrap(model.store + ' · ' + model.caption, width - 122, 'bold 16px Arial');
  const titleLines = wrap(model.title, width - 122, 'bold 24px Arial');
  const headerHeight = Math.max(86, 28 + 20 * storeLines.length + 29 * titleLines.length);
  const height = headerHeight + 71 + heights.reduce((a, b) => a + b, 0);
  const factor = Math.min(2, Math.floor(16000 / Math.max(width, height)));
  if (factor < 1)
    throw Error('El cuadrante es demasiado alto para una sola imagen. Exporta un día, un empleado o utiliza el PDF.');
  canvas.width = width * factor;
  canvas.height = height * factor;
  ctx.scale(factor, factor);
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = '#43244f';
  ctx.fillRect(0, 0, width, headerHeight);
  const logo = new Image();
  logo.src = reportLogo;
  await logo.decode();
  ctx.drawImage(logo, 24, (headerHeight - 52) / 2, 52, 52);
  ctx.fillStyle = '#ead8f1';
  ctx.font = 'bold 16px Arial';
  storeLines.forEach((line, i) => ctx.fillText(line, 92, 26 + 20 * i));
  ctx.fillStyle = 'white';
  ctx.font = 'bold 24px Arial';
  titleLines.forEach((line, i) => ctx.fillText(line, 92, 35 + 20 * storeLines.length + 29 * i));
  let y = headerHeight + 10,
    x = 24;
  model.heads.forEach((s, i) => {
    ctx.fillStyle = '#f0ebf3';
    ctx.fillRect(x, y, widths[i] - 1, 32);
    ctx.fillStyle = '#3e3044';
    ctx.font = 'bold 12px Arial';
    ctx.fillText(s, x + 7, y + 20);
    x += widths[i]
  });
  y += 32;
  cells.forEach((row, index) => {
    x = 24;
    row.forEach((c, i) => {
      ctx.fillStyle = c.color ? shade(c.color) : index % 2 ? '#f8f7f9' : '#fff';
      ctx.fillRect(x, y, widths[i] - 1, heights[index] - 1);
      let top = y + 19;
      ctx.fillStyle = '#2a2131';
      ctx.font = '600 14px Arial';
      for (const l of c.lines) {
        ctx.fillText(l, x + 7, top);
        top += 18
      }
      ctx.fillStyle = '#5e5565';
      ctx.font = '12px Arial';
      for (const l of c.subs) {
        ctx.fillText(l, x + 7, top);
        top += 15
      }
      x += widths[i]
    });
    y += heights[index]
  });
  ctx.fillStyle = '#5e5565';
  ctx.font = '11px Arial';
  ctx.fillText('⁺¹ indica que la salida es al día siguiente.', 24, y + 18);
  return new Promise((ok, fail) => canvas.toBlob(blob => {
    if (!blob)
      return fail(Error('No se ha podido crear la imagen.'));
    download(blob, name);
    ok()
  }, 'image/png'))
}
function reportDialog(mode) {
  const week = w();
  modal(mode === 'png' ? 'Guardar imagen' : 'Imprimir cuadrante', mode === 'png' ? 'Imagen PNG del horario seleccionado.' : 'En la ventana de impresión puedes elegir una impresora o «Guardar como PDF».', field('Qué quieres exportar', sel('scope', [['week', 'Semana completa'], ['day', 'Un día concreto'], ...(week.team.length ? [['person','Horario individual']] : [])], 'week')) + '<div id="print-day">' + field('Día', sel('day', C.days.map((n, d) => [d, n + ' ' + C.fmt(C.add(week.key, d))]), 0)) + '</div><div id="print-person">' + field('Empleado', sel('person', week.team.map(p => [p.id, p.name]), week.team[0]?.id || '')) + '</div>', mode === 'png' ? 'Descargar imagen' : 'Abrir impresión', async f => {
    const m = printModel(week, f.get('scope'), Number(f.get('day')), f.get('person'));
    if (mode === 'png') {
      await imageReport(m, 'Cuadrante_' + week.key + '_' + (m.scope === 'week' ? 'semana' : m.scope === 'day' ? C.days[Number(f.get('day'))] : 'individual') + '.png');
      toast('Imagen preparada')
    } else
      await sendPrint(m)
  }, {
    setup(form) {
      const update = () => {
        $('#print-day').style.display = form.elements.scope.value === 'day' ? '' : 'none';
        $('#print-person').style.display = form.elements.scope.value === 'person' ? '' : 'none'
      };
      form.elements.scope.onchange = update;
      update()
    }
  })
}
handlers.print = () => reportDialog('print');
handlers.png = () => reportDialog('png');
const valText = (ar, i) => String(i < 0 ? '' : ar?.[i] ?? '').trim();
const numHours = (v, fallback) => {
  if (!String(v).trim())
    return fallback;
  const a = Number(String(v).trim().replace(/\s*h$/i, '').replace(',', '.'));
  if (!Number.isFinite(a) || a < 0 || a > 168)
    throw Error('Horas de contrato no válidas: ' + v);
  return Math.round(a * 60)
};
function headerMap(row) {
  const vals = row.map(v => C.norm(v)),
    find = fn => vals.findIndex(v => fn(v || ''));
  const ab = [['l', 'lu', 'lun'], ['m', 'ma', 'mar'], ['x', 'mi', 'mie'], ['j', 'ju', 'jue'], ['v', 'vi', 'vie'], ['s', 'sa', 'sab'], ['d', 'do', 'dom']];
  return {
    emp: find(v => /^(emplead[oa]s?|nombre|trabajador(?:a|es)?|equipo|persona|personal|colaborador)/.test(v)),
    role: find(v => /^(puesto|rol|categoria)/.test(v)),
    hours: find(v => /contrat/.test(v)),
    days: C.days.map((n, d) => find(v => {
      const key = v.split(/[\s\d./_-]/)[0];
      return key === C.norm(n) || ab[d].includes(key)
    }))
  }
}
function timesFrom(v) {
  const simple = String(v).trim().replace(/\s+/g, '').replace(/[⁺¹]/g, '').split('/');
  if (simple.length > 2)
    return null;
  const out = [];
  for (const part of simple) {
    const m = part.match(/^(\d{1,2})[:.](\d{2})[-–—a](\d{1,2})[:.](\d{2})$/i);
    if (!m)
      return null;
    const a = m[1].padStart(2, '0') + ':' + m[2],
      b = m[3].padStart(2, '0') + ':' + m[4];
    if (!C.isTime(a) || !C.isTime(b) || a === b)
      return null;
    out.push([a, b])
  }
  return out
}
function readCatalog(rows, key) {
  if (!rows)
    return [];
  return rows.slice(1).filter(r => r[0] === key && r[1] && r[2]).map(r => {
    const kind = {
      Trabajo: 'work',
      Libre: 'off',
      Ausencia: 'absence'
    }[r[3]];
    if (!kind)
      return null;
    const parts = kind === 'work' ? [[r[4], r[5]], ...(r[6] && r[7] ? [[r[6], r[7]]] : [])] : [];
    return {
      id: C.id(),
      name: String(r[2]),
      code: String(r[1]),
      kind,
      color: /^#[0-9a-f]{6}$/i.test(r[10]) ? r[10] : C.colors[0],
      parts,
      pause: Number(r[8]) || 0,
      credit: Math.round((Number(r[9]) || 0) * 60)
    }
  }).filter(Boolean)
}
handlers.excelin = () => fileDialog('Importar un cuadrante', 'Admite libros .xlsx con una fila por empleado y una columna por día. Podrás elegir la hoja, asociar columnas y revisar los cambios.', '.xlsx', async file => {
  const book = await Excel.read(file);
  if (!book.sheets.length)
    throw Error('El libro no contiene hojas.');
  const sheets = book.sheets.filter(s => s.name !== 'Tipos de turno');
  if (!sheets.length)
    throw Error('No hay ninguna hoja de cuadrante.');
  const catalogSheet = book.sheets.find(s => s.name === 'Tipos de turno');
  const cat = catalogSheet ? await book.rows(catalogSheet) : null;
  modal('Elegir hoja y semana', file.name, field('Hoja del libro', sel('sheet', sheets.map((s, i) => [i, s.name]), 0)) + field('Semana de destino', inp('week', C.validDate(sheets[0].name) ? sheets[0].name : w().key, 'date', 'required') + '<small>Si la semana no existe se creará al confirmar.</small>'), 'Revisar columnas', async f => {
    const sh = sheets[Number(f.get('sheet'))],
      rs = await book.rows(sh);
    if (rs.length < 2)
      throw Error('La hoja no contiene empleados.');
    importCols(rs, C.monday(f.get('week')), readCatalog(cat, sh.name), sh.name);
    return false
  }, {
    setup(form) {
      form.elements.sheet.onchange = () => {
        const key = sheets[Number(form.elements.sheet.value)].name;
        if (C.validDate(key))
          form.elements.week.value = key
      }
    }
  })
});
function importCols(rs, key, cat, title) {
  if (byKey(key)?.closed)
    throw Error('La semana de destino está cerrada. Reábrela en el cuadrante o elige otra fecha.');
  let header = rs.findIndex(row => {
    const m = headerMap(row);
    return m.emp >= 0 && m.days.some(v => v >= 0)
  });
  if (header < 0)
    header = 0;
  const ncols = Math.max(1, ...rs.slice(0, 100).map(row => row.length));
  const stops = /^(total(?: equipo)?|totales|leyenda|tipos de turno)$/i;
  function mapping(form) {
    const ix = Number(form.elements.header.value),
      row = rs[ix],
      m = headerMap(row),
      poss = Array.from({
        length: ncols
      }, (_, i) => [i, Excel.col(i) + ' · ' + (row[i] || '—')]);
    $('#columns').innerHTML = '<div class="fields">' + field('Nombre del empleado', sel('emp', [['', 'Elige columna'], ...poss], m.emp, 'required')) + field('Puesto', sel('role', [[-1, 'Usar el puesto de la ficha'], ...poss], m.role)) + field('Horas de contrato', sel('hours', [[-1, 'Usar horas de la ficha'], ...poss], m.hours)) + field('Contrato para empleados nuevos (h)', inp('fallback', 40, 'number', 'min="0" max="168" step="any" required')) + '</div><div class="fields three">' + C.days.map((d, i) => field(d, sel('c' + i, [['', 'Elige columna'], ...poss], m.days[i], 'required'))).join('') + '</div>';
    let end = rs.slice(ix + 1).findIndex(r => stops.test(valText(r, Math.max(0, m.emp))));
    end = end < 0 ? rs.length : ix + 1 + end;
    form.elements.start.value = ix + 2;
    form.elements.end.value = end
  }
  modal('Asociar columnas', title + ' · ' + C.span(key), field('Fila de cabecera', sel('header', rs.map((r, i) => [i, (i + 1) + ' · ' + r.filter(Boolean).slice(0, 5).join(' | ').slice(0, 100)]), header)) + '<div id="columns" class="stack"></div><div class="fields">' + field('Primera fila de empleado', inp('start', header + 2, 'number', 'min="1" max="' + rs.length + '" step="1" required')) + field('Última fila de empleado', inp('end', rs.length, 'number', 'min="1" max="' + rs.length + '" step="1" required')) + '</div><p class="hint">La numeración de esta vista omite las filas completamente vacías.</p>', 'Ver equivalencias', f => {
    const ds = C.days.map((_, i) => Number(f.get('c' + i))),
      emp = Number(f.get('emp')),
      role = Number(f.get('role')),
      hours = Number(f.get('hours')),
      first = Number(f.get('start')) - 1,
      end = Number(f.get('end'));
    if (new Set([emp, ...ds, ...[role, hours].filter(i => i >= 0)]).size !== 8 + [role, hours].filter(i => i >= 0).length)
      throw Error('Cada día, nombre y dato de empleado debe usar una columna diferente.');
    if (end <= first)
      throw Error('Revisa el intervalo de filas.');
    const data = rs.slice(first, end).filter(r => valText(r, emp) && !stops.test(valText(r, emp))).map(r => ({
      name: valText(r, emp),
      role: valText(r, role),
      contract: valText(r, hours) ? numHours(r[hours], 0) : null,
      cells: ds.map(i => valText(r, i))
    }));
    if (!data.length)
      throw Error('No se han encontrado empleados en las filas elegidas.');
    importReview(data, key, cat, Math.round(Number(f.get('fallback')) * 60));
    return false
  }, {
    wide: true,
    setup(form) {
      form.elements.header.onchange = () => mapping(form);
      mapping(form)
    }
  })
}
function importReview(rows, key, cat, fallback) {
  const existing = byKey(key),
    base = existing || (orderWeeks().filter(x => x.key < key).at(-1) || w()),
    preview = existing ? C.copy(existing) : C.nextWeek(base, key);
  function excelEntry(value) {
    const split = value.lastIndexOf(' | ');
    if (split > 0) {
      const parts = timesFrom(value.slice(split+3));
      if (parts) return {code:value.slice(0,split),parts};
    }
    return {code:value,parts:null};
  }
  const values = [...new Set(rows.flatMap(r => r.cells.map(v => excelEntry(v).code)).filter(Boolean))],
    defs = new Map();
  const matchSig = s => JSON.stringify([s.kind, s.parts, s.pause, s.credit]);
  const matchShift = v => preview.shifts.find(s => [s.code, s.name, C.times(s)].some(n => C.norm(n) === C.norm(v)) || (timesFrom(v) && JSON.stringify(s.parts) === JSON.stringify(timesFrom(v))));
  function mapValue(v, i) {
    const meta = cat.find(s => [s.name, s.code].some(n => C.norm(n) === C.norm(v))),
      match = matchShift(v),
      times = timesFrom(v);
    let def = meta || (times ? {
      id: C.id(),
      name: v,
      code: 'T' + (i + 1),
      color: C.colors[i % C.colors.length],
      kind: 'work',
      parts: times,
      pause: 0,
      credit: 0
    } : null);
    if (def)
      defs.set(i, def);
    const preferred = meta && match && matchSig(meta) !== matchSig(match) ? 'create' : match?.id || (def ? 'create' : '');
    return field(v, sel('v' + i, [['', 'Elige una equivalencia'], ...preview.shifts.map(s => [s.id, s.name + ' · ' + C.times(s)]), ...(def ? [['create', 'Crear tipo de turno · ' + def.name]] : []), ['blank', 'Dejar sin asignar']], preferred, 'required'))
  }
  const mapHTML = values.map(mapValue).join('');
  const peopleHTML = rows.map((r, i) => {
    const found = preview.team.filter(p => C.norm(p.name) === C.norm(r.name));
    return field(r.name, sel('p' + i, [['', 'Elige el empleado'], ...preview.team.map(p => [p.id, p.name + ' · ' + p.role]), ['add', 'Añadir como empleado nuevo'], ['skip', 'Omitir esta fila']], found.length === 1 ? found[0].id : found.length ? '' : 'add', 'required'))
  }).join('');
  modal('Revisar importación', C.span(key), '<div class="note">' + rows.length + ' filas de empleados · ' + values.length + ' valores de turno · ' + (existing ? 'Semana existente' : 'Semana nueva') + '</div><p>Se reemplazarán las siete casillas de cada empleado incluido. Las celdas vacías quedarán sin asignar. Los demás empleados conservarán sus horarios.</p><details open><summary>Equivalencias de turnos</summary><div class="fields">' + (mapHTML || '<p>Todos los turnos están vacíos.</p>') + '</div></details><details open><summary>Empleados</summary><div class="fields">' + peopleHTML + '</div></details>' + check('lock', 'Bloquear los turnos importados al generar', true) + check('contracts', 'Actualizar puesto y contrato de empleados existentes con los datos del Excel', false), 'Importar cuadrante', async f => {
    const choices = rows.map((r, i) => f.get('p' + i));
    if (choices.every(s => s === 'skip'))
      throw Error('Incluye al menos una fila.');
    const assigned = choices.filter(s => !['add', 'skip'].includes(s));
    if (new Set(assigned).size !== assigned.length)
      throw Error('Dos filas apuntan al mismo empleado. Elige a quién corresponde cada una.');
    view = 'grid';
    await mutate(state => {
      let week = state.weeks.find(x => x.key === key);
      if (week?.closed) throw Error('Reabre el horario definitivo antes de importar sobre esa semana.');
      if (!week) {
        week = C.copy(preview);
        state.weeks.push(week)
      }
      const codes = new Map();
      values.forEach((v, i) => {
        let sid = f.get('v' + i);
        if (sid === 'create') {
          const def = C.copy(defs.get(i)),
            root = def.code;
          let n = 2;
          while (week.shifts.some(s => C.norm(s.code) === C.norm(def.code)))
            def.code = root.slice(0, 8) + n++;
          def.id = C.id();
          week.shifts.push(def);
          sid = def.id
        }
        codes.set(v, sid === 'blank' ? '' : sid)
      });
      rows.forEach((r, i) => {
        const choice = choices[i];
        if (choice === 'skip')
          return;
        let p = week.team.find(p => p.id === choice);
        if (choice === 'add') {
          p = {
            id: C.id(),
            name: r.name,
            role: r.role ? C.addRole(state.roles, r.role, true) : C.defaultTeamRole(state.roles),
            contract: r.contract ?? fallback
          };
          week.team.push(p)
        } else if (f.has('contracts')) {
          if (r.role)
            p.role = C.addRole(state.roles, r.role, true);
          if (r.contract !== null)
            p.contract = r.contract
        }
        r.cells.forEach((v,d) => {
          const {code,parts} = excelEntry(v), sid = codes.get(code), shift = week.shifts.find(s => s.id === sid);
          if (shift && !C.allowed(shift,p.role)) throw Error(p.name + ' · ' + C.days[d] + ' · el turno no admite su puesto.');
          if (parts && shift && (shift.kind !== 'work' || !C.validateParts({...shift,parts})))
            throw Error(p.name + ' · ' + C.days[d] + ' · revisa el horario personalizado.');
          C.setCell(week,p.id,d,sid || '',f.has('lock'),shift ? parts : null);
        })
      });
      state.active = key
    });
    toast('Cuadrante importado')
  }, {
    wide: true
  })
}
