/* RL Orçamentos — leitura e gravação de Excel (.xlsx) direto no aparelho, sem bibliotecas externas. */
(function (root) {
  'use strict';
  const td = new TextDecoder();
  const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
  const unxml = s => s.replace(/&(#x?[0-9a-fA-F]+|amp|lt|gt|quot|apos);/g, (m, e) => e[0] === '#' ? String.fromCodePoint(e[1] === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)) : ENT[e]);

  /* ---------- ZIP (leitura) ---------- */
  async function inflateRaw(bytes) {
    const s = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    return new Uint8Array(await new Response(s).arrayBuffer());
  }
  function readZipDir(buf) {
    const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
    let eocd = -1;
    for (let i = buf.length - 22; i >= Math.max(0, buf.length - 70000); i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    if (eocd < 0) throw new Error('Arquivo não é um Excel (.xlsx) válido.');
    const n = dv.getUint16(eocd + 10, true); let p = dv.getUint32(eocd + 16, true); const files = {};
    for (let k = 0; k < n; k++) {
      const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true), nlen = dv.getUint16(p + 28, true), elen = dv.getUint16(p + 30, true), clen = dv.getUint16(p + 32, true), off = dv.getUint32(p + 42, true);
      const name = td.decode(buf.subarray(p + 46, p + 46 + nlen)); files[name] = { method, csize, off }; p += 46 + nlen + elen + clen;
    }
    return { files, get: async name => {
      const f = files[name]; if (!f) return null;
      const lh = f.off, nl = dv.getUint16(lh + 26, true), el = dv.getUint16(lh + 28, true), start = lh + 30 + nl + el;
      const data = buf.subarray(start, start + f.csize);
      return td.decode(f.method === 0 ? data : await inflateRaw(data));
    } };
  }

  /* ---------- XLSX (leitura) → { abas: [{name, rows:[[valores]]}] } ---------- */
  function colIdx(ref) { let n = 0; for (const ch of ref) { const c = ch.charCodeAt(0); if (c < 65) break; n = n * 26 + (c - 64); } return n - 1; }
  async function readXlsx(file) {
    const z0 = readZipDir(new Uint8Array(await file.arrayBuffer()));
    /* 1.0.12: o QiBuilder grava as marcações com prefixo (<x:row>, <x:c>); o Excel, sem. Tira o prefixo para ler os dois jeitos */
    const z = { get: async n => { const t = await z0.get(n); return t == null ? t : t.replace(/<(\/?)[A-Za-z_][\w.-]*:(?=[A-Za-z_])/g, '<$1'); } };
    const wb = await z.get('xl/workbook.xml'); if (!wb) throw new Error('Arquivo não é um Excel (.xlsx) válido.');
    const rels = (await z.get('xl/_rels/workbook.xml.rels')) || '';
    const relMap = {}; rels.replace(/<Relationship\b[^>]*>/g, t => { const id = /Id="([^"]+)"/.exec(t), tg = /Target="([^"]+)"/.exec(t); if (id && tg) relMap[id[1]] = tg[1]; return ''; });
    const sheets = []; wb.replace(/<sheet\b[^>]*>/g, t => { const nm = /name="([^"]*)"/.exec(t), rid = /r:id="([^"]+)"/.exec(t) || /\bid="([^"]+)"/.exec(t); sheets.push({ name: unxml(nm ? nm[1] : 'Aba'), target: rid && relMap[rid[1]] }); return ''; });
    const ssx = await z.get('xl/sharedStrings.xml'); const ss = [];
    if (ssx) { const re = /<si>([\s\S]*?)<\/si>/g; let m; while ((m = re.exec(ssx))) { let t = ''; m[1].replace(/<t\b[^>]*>([\s\S]*?)<\/t>/g, (a, b) => { t += b; return ''; }); ss.push(unxml(t)); } }
    const out = [];
    for (const sh of sheets) {
      let path = (sh.target || '').replace(/^\//, ''); if (!path.startsWith('xl/')) path = 'xl/' + path;
      const x = await z.get(path); if (!x) continue;
      const rows = []; const reRow = /<row\b([^>]*)>([\s\S]*?)<\/row>/g; let m;
      while ((m = reRow.exec(x))) {
        const rn = /\br="(\d+)"/.exec(m[1]); const ri = rn ? +rn[1] - 1 : rows.length; const row = [];
        const reC = /<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g; let c;
        while ((c = reC.exec(m[2]))) {
          const a = c[1], body = c[2] || ''; const r = /\br="([A-Z]+)\d+"/.exec(a); const t = /\bt="([^"]+)"/.exec(a);
          let v = null;
          if (t && t[1] === 'inlineStr') { let s = ''; body.replace(/<t\b[^>]*>([\s\S]*?)<\/t>/g, (q, b) => { s += b; return ''; }); v = unxml(s); }
          else { const vv = /<v>([\s\S]*?)<\/v>/.exec(body); if (vv) { const raw = vv[1]; if (t && t[1] === 's') v = ss[+raw]; else if (t && (t[1] === 'str' || t[1] === 'e')) v = unxml(raw); else if (t && t[1] === 'b') v = raw === '1'; else v = +raw; } }
          if (v !== null && v !== '') row[r ? colIdx(r[1]) : row.length] = v;
        }
        rows[ri] = row;
      }
      for (let i = 0; i < rows.length; i++) if (!rows[i]) rows[i] = [];
      out.push({ name: sh.name, rows });
    }
    return out;
  }

  /* ---------- ZIP (gravação) ---------- */
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crc32 = b => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  async function deflateRaw(bytes) { const s = new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate-raw')); return new Uint8Array(await new Response(s).arrayBuffer()); }
  async function zip(entries) { // entries: [[nome, texto]]
    const te = new TextEncoder(), parts = [], cen = []; let off = 0;
    for (const [name, text] of entries) {
      const raw = te.encode(text), data = await deflateRaw(raw), nm = te.encode(name), crc = crc32(raw);
      const h = new DataView(new ArrayBuffer(30)); h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 8, true);
      h.setUint32(14, crc, true); h.setUint32(18, data.length, true); h.setUint32(22, raw.length, true); h.setUint16(26, nm.length, true);
      parts.push(new Uint8Array(h.buffer), nm, data);
      const c = new DataView(new ArrayBuffer(46)); c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(10, 8, true);
      c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, raw.length, true); c.setUint16(28, nm.length, true); c.setUint32(42, off, true);
      cen.push(new Uint8Array(c.buffer), nm); off += 30 + nm.length + data.length;
    }
    const csize = cen.reduce((a, b) => a + b.length, 0), e = new DataView(new ArrayBuffer(22));
    e.setUint32(0, 0x06054b50, true); e.setUint16(8, entries.length, true); e.setUint16(10, entries.length, true); e.setUint32(12, csize, true); e.setUint32(16, off, true);
    return new Blob([...parts, ...cen, new Uint8Array(e.buffer)], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }

  /* ---------- XLSX (gravação) ----------
     sheet = { name, cols:[larguras], rows:[ [ {v, s} | valor ] ], merges:['A1:J1'] }
     estilos (s): 0 normal, 1 negrito, 2 cabeçalho tabela, 3 nível 1, 4 nível 2+, 5 número 2 casas, 6 número 2 casas negrito nível1, 7 número negrito nível 2+, 8 % 2 casas, 9 título grande, 10 texto quebra */
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const colName = i => { let s = ''; i++; while (i) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; };
  const STYLES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<numFmts count="2"><numFmt numFmtId="164" formatCode="#,##0.00"/><numFmt numFmtId="165" formatCode="0.00%"/></numFmts>
<fonts count="3"><font><sz val="10"/><name val="Arial"/></font><font><b/><sz val="10"/><name val="Arial"/></font><font><b/><sz val="13"/><name val="Arial"/></font></fonts>
<fills count="5"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFDCE8EF"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFC9DEE9"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE9F0F4"/></patternFill></fill></fills>
<borders count="2"><border/><border><left style="thin"><color rgb="FFC3CAD0"/></left><right style="thin"><color rgb="FFC3CAD0"/></right><top style="thin"><color rgb="FFC3CAD0"/></top><bottom style="thin"><color rgb="FFC3CAD0"/></bottom></border></borders>
<cellStyleXfs count="1"><xf/></cellStyleXfs>
<cellXfs count="11">
<xf fontId="0" borderId="1" applyBorder="1"><alignment vertical="center"/></xf>
<xf fontId="1" applyFont="1"/>
<xf fontId="1" fillId="2" borderId="1" applyFont="1" applyFill="1" applyBorder="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
<xf fontId="1" fillId="3" borderId="1" applyFont="1" applyFill="1" applyBorder="1"><alignment vertical="center"/></xf>
<xf fontId="1" fillId="4" borderId="1" applyFont="1" applyFill="1" applyBorder="1"><alignment vertical="center"/></xf>
<xf numFmtId="164" fontId="0" borderId="1" applyNumberFormat="1" applyBorder="1"><alignment vertical="center"/></xf>
<xf numFmtId="164" fontId="1" fillId="3" borderId="1" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"><alignment vertical="center"/></xf>
<xf numFmtId="164" fontId="1" fillId="4" borderId="1" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"><alignment vertical="center"/></xf>
<xf numFmtId="165" fontId="0" borderId="1" applyNumberFormat="1" applyBorder="1"><alignment vertical="center"/></xf>
<xf fontId="2" applyFont="1"/>
<xf fontId="0" borderId="1" applyBorder="1"><alignment vertical="center" wrapText="1"/></xf>
</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
  async function writeXlsx(sheets) {
    const files = [];
    const ct = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((s, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`;
    files.push(['[Content_Types].xml', ct]);
    files.push(['_rels/.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`]);
    files.push(['xl/workbook.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${sheets.map((s, i) => `<sheet name="${esc(s.name.slice(0, 31))}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`]);
    files.push(['xl/_rels/workbook.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((s, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`]);
    files.push(['xl/styles.xml', STYLES]);
    sheets.forEach((sh, si) => {
      const out = [];
      sh.rows.forEach((row, ri) => {
        if (!row) return;
        const cells = row.map((cell, ci) => {
          if (cell == null || cell === '') return '';
          const o = typeof cell === 'object' ? cell : { v: cell }; const ref = colName(ci) + (ri + 1); const s = o.s ? ` s="${o.s}"` : '';
          if (o.v == null || o.v === '') return o.s ? `<c r="${ref}"${s}/>` : '';
          if (typeof o.v === 'number' && isFinite(o.v)) return `<c r="${ref}"${s}><v>${o.v}</v></c>`;
          return `<c r="${ref}"${s} t="inlineStr"><is><t xml:space="preserve">${esc(o.v)}</t></is></c>`;
        }).join('');
        out.push(`<row r="${ri + 1}">${cells}</row>`);
      });
      const cols = sh.cols ? `<cols>${sh.cols.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols>` : '';
      const merges = sh.merges && sh.merges.length ? `<mergeCells count="${sh.merges.length}">${sh.merges.map(m => `<mergeCell ref="${m}"/>`).join('')}</mergeCells>` : '';
      const pane = sh.freeze ? `<sheetViews><sheetView workbookViewId="0"><pane ySplit="${sh.freeze}" topLeftCell="A${sh.freeze + 1}" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>` : '';
      files.push([`xl/worksheets/sheet${si + 1}.xml`, `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">${pane}${cols}<sheetData>${out.join('')}</sheetData>${merges}</worksheet>`]);
    });
    return zip(files);
  }

  root.RLXlsx = { readXlsx, writeXlsx };
})(typeof self !== 'undefined' ? self : globalThis);
