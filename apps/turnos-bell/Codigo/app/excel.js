'use strict';
const Excel = (() => {
  const utf = new TextEncoder(),
    dec = new TextDecoder();
  const xml = s => String(s ?? '').replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const ct = Array.from({
    length: 256
  }, (_, i) => {
    let c = i;
    for (let j = 0; j < 8; j++)
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0
  });
  function crc(data) {
    let c = 0xffffffff;
    for (const b of data)
      c = ct[(c ^ b) & 255] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0
  }
  function bytes(seq) {
    let n = seq.reduce((v, s) => v + s[0], 0),
      raw = new Uint8Array(n),
      view = new DataView(raw.buffer),
      p = 0;
    for (const [size, value] of seq) {
      if (size === 2)
        view.setUint16(p, value, true);
      else
        view.setUint32(p, value, true);
      p += size
    }
    return raw
  }
  function zip(files) {
    let offset = 0,
      cs = 0;
    const local = [],
      central = [];
    for (const [path, body] of Object.entries(files)) {
      const name = utf.encode(path),
        data = utf.encode(body),
        sum = crc(data),
        size = data.length;
      const fields = [[2, 20], [2, 0x800], [2, 0], [2, 0], [2, 33], [4, sum], [4, size], [4, size], [2, name.length], [2, 0]];
      const head = bytes([[4, 0x04034b50], ...fields]);
      local.push(head, name, data);
      const cen = bytes([[4, 0x02014b50], [2, 20], ...fields, [2, 0], [2, 0], [2, 0], [4, 0], [4, offset]]);
      central.push(cen, name);
      cs += cen.length + name.length;
      offset += head.length + name.length + size
    }
    const n = Object.keys(files).length;
    return new Blob([...local, ...central, bytes([[4, 0x06054b50], [2, 0], [2, 0], [2, n], [2, n], [4, cs], [4, offset], [2, 0]])], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    })
  }
  async function unpack(file) {
    if (file.size > 64 * 1024 * 1024)
      throw Error('El libro supera 64 MB. Guarda únicamente las hojas de horarios.');
    const data = new Uint8Array(await file.arrayBuffer()),
      dv = new DataView(data.buffer);
    const u16 = i => dv.getUint16(i, true),
      u32 = i => dv.getUint32(i, true);
    let at = data.length - 22;
    while (at >= Math.max(0, data.length - 65557) && u32(at) !== 0x06054b50)
      at--;
    if (at < Math.max(0, data.length - 65557))
      throw Error('Elige un libro de Excel .xlsx.');
    const count = u16(at + 10),
      out = new Map();
    let off = u32(at + 16);
    if (count > 12000)
      throw Error('Demasiadas entradas en el archivo.');
    for (let i = 0; i < count; i++) {
      if (u32(off) !== 0x02014b50)
        throw Error('El archivo Excel está incompleto.');
      const nl = u16(off + 28),
        el = u16(off + 30),
        cl = u16(off + 32),
        name = dec.decode(data.subarray(off + 46, off + 46 + nl));
      out.set(name, {
        size: u32(off + 24),
        comp: u32(off + 20),
        mode: u16(off + 10),
        start: u32(off + 42),
        sum: u32(off + 16)
      });
      off += 46 + nl + el + cl
    }
    let expanded = 0;
    const cache = new Map();
    return async function read(name) {
      if (cache.has(name))
        return cache.get(name);
      const f = out.get(name);
      if (!f)
        return null;
      if (f.size > 28e6 || expanded + f.size > 90e6)
        throw Error('Las hojas superan el tamaño máximo de lectura.');
      const z = f.start;
      if (u32(z) !== 0x04034b50)
        throw Error('Hoja dañada.');
      const start = z + 30 + u16(z + 26) + u16(z + 28);
      let a = data.subarray(start, start + f.comp);
      if (f.mode === 8) {
        const reader = new Blob([a]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
        let n = 0;
        const chunks = [];
        while (true) {
          const {done, value} = await reader.read();
          if (done)
            break;
          n += value.length;
          if (n > f.size) {
            await reader.cancel();
            throw Error('Tamaño de hoja no válido.')
          }
          chunks.push(value)
        }
        a = new Uint8Array(await new Blob(chunks).arrayBuffer())
      } else if (f.mode !== 0)
        throw Error('Compresión de Excel no admitida.');
      if (a.length !== f.size || crc(a) !== f.sum)
        throw Error('La comprobación de integridad del libro ha fallado.');
      expanded += f.size;
      const doc = new DOMParser().parseFromString(dec.decode(a), 'application/xml');
      if (doc.getElementsByTagName('parsererror').length)
        throw Error('El contenido de la hoja está dañado.');
      cache.set(name, doc);
      return doc
    }
  }
  const main = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main',
    rel = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships',
    pkg = 'http://schemas.openxmlformats.org/package/2006/relationships';
  const decl = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  const col = n => {
    let s = '';
    for (n++; n; n = Math.floor((n - 1) / 26))
      s = String.fromCharCode(65 + (n - 1) % 26) + s;
    return s
  };
  const cell = (value, style=0) => ({
    value,
    style
  });
  function sheet(rows, widths, options={}) {
    const data = rows.map((r, i) => '<row r="' + (i + 1) + '" ht="' + (i === 0 ? 30 : 23) + '" customHeight="1">' + r.map((v, j) => {
      if (v == null)
        return '';
      let {value, style} = typeof v === 'object' ? v : cell(v);
      const tag = '<c r="' + col(j) + (i + 1) + '" s="' + style + '"';
      return typeof value === 'number' ? tag + '><v>' + value + '</v></c>' : tag + ' t="inlineStr"><is><t xml:space="preserve">' + xml(value) + '</t></is></c>'
    }).join('') + '</row>').join('');
    return decl + '<worksheet xmlns="' + main + '"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView workbookViewId="0">' + (options.freeze ? '<pane xSplit="2" ySplit="4" topLeftCell="C5" activePane="bottomRight" state="frozen"/>' : '') + '</sheetView></sheetViews><cols>' + widths.map((w, i) => '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + w + '" customWidth="1"/>').join('') + '</cols><sheetData>' + data + '</sheetData>' + (options.merge ? '<mergeCells count="2"><mergeCell ref="A1:L1"/><mergeCell ref="A2:L2"/></mergeCells>' : '') + '<pageMargins left=".28" right=".28" top=".45" bottom=".45" header=".2" footer=".2"/><pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/></worksheet>'
  }
  function styles(colors) {
    const solid = c => '<fill><patternFill patternType="solid"><fgColor rgb="FF' + c + '"/><bgColor indexed="64"/></patternFill></fill>';
    const shade = hex => [1, 3, 5].map(i => Math.round(parseInt(hex.slice(i, i + 2), 16) * .22 + 255 * .78).toString(16).padStart(2, '0')).join('').toUpperCase();
    const fills = ['<fill><patternFill patternType="none"/></fill>', '<fill><patternFill patternType="gray125"/></fill>', solid('45215D'), solid('F1EDF5'), ...colors.map(c => solid(shade(c)))];
    function xf(f, fill, format=0) {
      return '<xf numFmtId="' + format + '" fontId="' + f + '" fillId="' + fill + '" borderId="0" xfId="0" applyFont="1" applyFill="1" applyNumberFormat="1" applyAlignment="1"><alignment vertical="center" horizontal="' + (fill >= 4 ? 'center' : 'general') + '"/></xf>'
    }
    const xfs = [xf(0, 0), xf(1, 2), xf(2, 3), xf(0, 0, 2), ...colors.map((_, i) => xf(2, 4 + i))];
    return decl + '<styleSheet xmlns="' + main + '"><fonts count="3"><font><sz val="11"/><name val="Calibri"/></font><font><b/><color rgb="FFFFFFFF"/><sz val="14"/><name val="Calibri"/></font><font><b/><color rgb="FF34253D"/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="' + fills.length + '">' + fills.join('') + '</fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="' + xfs.length + '">' + xfs.join('') + '</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>'
  }
  function write(weeks, store, state={roles:[]}) {
    const C = Core,
      files = {},
      names = [],
      palette = [...new Set([...weeks.flatMap(w => w.shifts.map(s => s.color)),...(state.roleStyles || []).map(s => s.color)])],
      cat = [['Semana', 'Código', 'Nombre', 'Tipo', 'Entrada 1', 'Salida 1', 'Entrada 2', 'Salida 2', 'Pausa (min)', 'Horas computables', 'Color'].map(v => cell(v, 2))];
    for (const w of weeks) {
      const map = C.shiftMap(w),
        head = ['Empleado', 'Puesto', ...C.days.map((n, d) => n + ' ' + C.fmt(C.add(w.key, d), {
          day: '2-digit',
          month: '2-digit'
        })), 'Asignadas (h)', 'Contrato (h)', 'Saldo (h)'];
      const rows = [[cell(store + ' · Cuadrante semanal', 1)], [cell(C.span(w.key) + ' · ' + C.scheduleStatus(w), 2)], [], head.map(x => cell(x, 2))];
      let h = 0,
        contract = 0;
      for (const p of C.orderedTeam(w,state)) {
        const sum = C.total(w, p.id, map);
        h += sum;
        contract += p.contract;
        const color = C.roleStyle(state,p.role).color, roleFill = color ? 4 + palette.indexOf(color) : 0;
        rows.push([cell(p.name,roleFill),cell(p.role,roleFill), ...C.days.map((_, d) => {
          const entry = C.cell(w,p.id,d), s = C.assignedShift(w,p.id,d,map);
          const value = entry?.parts ? s.code + ' | ' + C.times(s) : s?.code || '';
          return cell(value,roleFill || (s ? 4 + palette.indexOf(s.color) : 0))
        }), cell(sum / 60,roleFill || 3), cell(p.contract / 60,roleFill || 3), cell((sum-p.contract)/60,roleFill || 3)])
      }
      rows.push([cell('Total equipo', 2), ...Array(8).fill(null), cell(h / 60, 3), cell(contract / 60, 3), cell((h - contract) / 60, 3)], [], [cell('Leyenda', 2), cell('Turno', 2), cell('Horario', 2), cell('Horas', 2)]);
      w.shifts.forEach(s => {
        rows.push([cell(s.code, 4 + palette.indexOf(s.color)), s.name, C.times(s), cell(C.minutes(s) / 60, 3)]);
        cat.push([w.key, s.code, s.name, {
          work: 'Trabajo',
          off: 'Libre',
          absence: 'Ausencia'
        }[s.kind], s.parts[0]?.[0] || '', s.parts[0]?.[1] || '', s.parts[1]?.[0] || '', s.parts[1]?.[1] || '', s.pause, s.credit / 60, s.color])
      });
      names.push(w.key);
      files['xl/worksheets/sheet' + names.length + '.xml'] = sheet(rows, [26, 20, 19, 19, 19, 19, 19, 19, 19, 15, 15, 15], {
        freeze: true,
        merge: true
      })
    }
    names.push('Tipos de turno');
    files['xl/worksheets/sheet' + names.length + '.xml'] = sheet(cat, [17, 12, 23, 16, 14, 14, 14, 14, 16, 20, 14]);
    files['xl/styles.xml'] = styles(palette);
    files['xl/workbook.xml'] = decl + '<workbook xmlns="' + main + '" xmlns:r="' + rel + '"><sheets>' + names.map((n, i) => '<sheet name="' + xml(n) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>').join('') + '</sheets></workbook>';
    files['xl/_rels/workbook.xml.rels'] = decl + '<Relationships xmlns="' + pkg + '">' + names.map((_, i) => '<Relationship Id="rId' + (i + 1) + '" Type="' + rel + '/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>').join('') + '<Relationship Id="styles" Type="' + rel + '/styles" Target="styles.xml"/></Relationships>';
    files['_rels/.rels'] = decl + '<Relationships xmlns="' + pkg + '"><Relationship Id="book" Type="' + rel + '/officeDocument" Target="xl/workbook.xml"/></Relationships>';
    files['[Content_Types].xml'] = decl + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' + names.map((_, i) => '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join('') + '</Types>';
    return zip(files)
  }
  const els = (d, n) => d ? Array.from(d.getElementsByTagNameNS('*', n)) : [];
  function path(base, target) {
    const a = target[0] === '/' ? [] : base.split('/').slice(0, -1);
    for (const q of target.split('/')) {
      if (!q || q === '.')
        continue;
      if (q === '..')
        a.pop();
      else
        a.push(q)
    }
    return a.join('/')
  }
  async function read(file) {
    const get = await unpack(file);
    const root = await get('_rels/.rels'),
      link = els(root, 'Relationship').find(e => e.getAttribute('Type')?.endsWith('/officeDocument'));
    if (!link)
      throw Error('El libro no contiene hojas de Excel.');
    const book = path('', link.getAttribute('Target')),
      parts = book.split('/'),
      fn = parts.pop(),
      relations = await get([...parts, '_rels', fn + '.rels'].join('/')),
      rels = new Map(els(relations, 'Relationship').filter(e => e.getAttribute('TargetMode') !== 'External').map(e => [e.getAttribute('Id'), {
        type: e.getAttribute('Type'),
        to: path(book, e.getAttribute('Target'))
      }]));
    const shared = [...rels.values()].find(e => e.type.endsWith('/sharedStrings'));
    const textOf = n => els(n, 't').map(t => t.textContent).join('');
    const strings = shared ? els(await get(shared.to), 'si').map(textOf) : [];
    const wb = await get(book);
    const sheets = els(wb, 'sheet').map(s => ({
      name: s.getAttribute('name'),
      to: rels.get(s.getAttributeNS(rel, 'id') || s.getAttribute('r:id'))?.to
    })).filter(s => s.to);
    async function rows(s) {
      const doc = await get(s.to);
      if (!doc)
        throw Error('No se puede leer esta hoja.');
      const out = [];
      for (const r of els(doc, 'row')) {
        const ar = [];
        for (const c of els(r, 'c')) {
          const ref = c.getAttribute('r') || '',
            letters = (ref.match(/^[A-Z]+/i) || [''])[0].toUpperCase(),
            colNum = letters ? Array.from(letters).reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1 : ar.length;
          if (colNum > 255)
            continue;
          const t = c.getAttribute('t'),
            v = els(c, 'v')[0]?.textContent ?? '';
          ar[colNum] = t === 'inlineStr' ? textOf(c) : t === 's' ? strings[Number(v)] ?? '' : v
        }
        if (ar.some(v => String(v || '').trim()))
          out.push(ar)
      }
      return out
    }
    return {
      sheets,
      rows
    }
  }
  return {
    write,
    read,
    col
  }
})();
