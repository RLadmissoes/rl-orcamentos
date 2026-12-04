/* RL Orçamentos — IMPORTAÇÕES (OrçaFascio sintético, composições OrçaFascio, lista QiBuilder) e EXPORTAÇÃO do sintético.
   Funções puras: recebem as linhas lidas do Excel e devolvem o que gravar. Não mexem na tela nem no armazenamento. */
(function (root) {
  'use strict';
  const E = root.RLEngine || require('./engine.js');
  const { norm, unitkey, mapKey } = E;
  const txt = v => (v == null ? '' : String(v)).replace(/\s+/g, ' ').trim();
  function num(v) {
    if (typeof v === 'number') return v;
    const m = /^\s*(-?[\d.]+,\d+|-?\d+(?:\.\d+)?)/.exec(String(v == null ? '' : v)); if (!m) return null;
    const s = m[1]; return s.includes(',') ? parseFloat(s.replace(/\./g, '').replace(',', '.')) : parseFloat(s);
  }
  const pct = s => { const m = /([\d]+,\d+|\d+(?:\.\d+)?)\s*%/.exec(String(s || '')); return m ? parseFloat(m[1].replace(',', '.')) : null; };
  const bankOf = b => (/sinapi/i.test(String(b || '')) ? 'SINAPI' : 'PRÓPRIO');
  /* códigos: SINAPI sem zeros à esquerda; próprios com espaços normalizados */
  const codeKey = (code, bank) => { const c = txt(code).toUpperCase(); return bank === 'SINAPI' && /^\d+$/.test(c) ? String(parseInt(c, 10)) : c; };
  function baseIndex(comps) { const m = new Map(); for (const c of comps) m.set(codeKey(c.c, c.b) + '\u0001' + c.b, c); return m; }

  /* ================= SINTÉTICO DO ORÇAFASCIO ================= */
  function parseOrcaFascio(sheet, comps, sinapi, fileName) {
    const rows = sheet.rows; let h = -1;
    for (let i = 0; i < Math.min(rows.length, 60); i++) { const r = rows[i] || []; if (/^item$/i.test(txt(r[0])) && /c[oó]digo/i.test(txt(r[1]))) { h = i; break; } }
    if (h < 0) throw new Error('Não encontrei a linha de títulos (Item, Código, Banco, Descrição…). Confira se é o sintético do OrçaFascio.');
    const head = Array.from(rows[h], txt), col = name => head.findIndex(x => norm(x) === norm(name));
    const C = { item: 0, code: 1, bank: 2, desc: col('Descrição') >= 0 ? col('Descrição') : 3, und: col('Und') >= 0 ? col('Und') : 4, qty: col('Quant.') >= 0 ? col('Quant.') : 5,
      vu: col('Valor Unit') >= 0 ? col('Valor Unit') : 6, vb: col('Valor Unit com BDI') >= 0 ? col('Valor Unit com BDI') : 7, tot: col('Total') >= 0 ? col('Total') : 8 };
    const info = { obra: '', ref: '', bdiText: '', local: '', file: fileName };
    for (let i = 0; i < h; i++) { const r = Array.from(rows[i] || [], txt).filter(Boolean); const t = r.join(' ');
      if (/^OBRA\s*:/i.test(r[0] || '')) info.obra = r[1] || ''; if (/^LOCAL\s*:/i.test(r[0] || '')) info.local = r[1] || '';
      if (/REFER[ÊE]NCIA/i.test(t)) info.ref = t.replace(/^REFER[ÊE]NCIAS?\s*:\s*/i, ''); const b = r.find(x => /BDI/i.test(x) && /%/.test(x)); if (b) info.bdiText = b; }
    const mainBdi = pct(info.bdiText) ?? 0;
    const idx = baseIndex(comps); let nextComp = comps.reduce((m, c) => Math.max(m, c.id), 0) + 1;
    const out = [], newComps = new Map(), gord = {}, stack = [], names = new Map(); let seq = 0, fileTotal = null, groups = 0, maxLv = 0;
    const counts = { found: 0, of: 0, sinapiDiff: 0, bdiDiff: 0 };
    for (let i = h + 1; i < rows.length; i++) {
      const r = rows[i] || []; const it = txt(r[C.item]);
      const tg = Array.from(r).findIndex(v => /^total geral/i.test(txt(v))); if (tg >= 0) { const v = Array.from(r).slice(tg + 1).find(x => typeof x === 'number' || num(x) != null); fileTotal = num(v); continue; }
      if (!/^\d+(\.\d+)*$/.test(it)) continue;
      const lv = it.split('.').length, code = txt(r[C.code]), desc = txt(r[C.desc]);
      if (!code) { // grupo
        stack.length = lv - 1; const parent = stack.join('\u0001');
        const used = names.get(parent) || new Map(); names.set(parent, used); let nm = desc || it; const k = used.get(nm) || 0; used.set(nm, k + 1); if (k) nm = `${nm} (${k + 1})`;
        stack.push(nm); gord[stack.join('\u0001')] = seq++; groups++; maxLv = Math.max(maxLv, lv); continue;
      }
      const path = stack.slice(0, lv - 1);
      const bank = bankOf(r[C.bank]); const vbRaw = r[C.vb]; const vb = num(vbRaw), vu = num(r[C.vu]), qty = num(r[C.qty]) || 0;
      const itemBdi = /BDI/i.test(String(vbRaw)) ? pct(String(vbRaw).replace(/^[^(]*/, '')) : mainBdi;
      const ck = codeKey(code, bank); let comp = idx.get(ck + '\u0001' + bank) || null; let codeOut = ck;
      if (comp) { counts.found++; codeOut = comp.c; if (bank === 'SINAPI' && Math.abs((comp.mp || 0) - (vu || 0)) > 0.005) counts.sinapiDiff++; }
      else if (bank === 'SINAPI') { codeOut = ck; if (!sinapi[ck]) counts.of++; }
      else { counts.of++; if (!newComps.has(ck)) newComps.set(ck, { id: nextComp++, c: ck, b: 'PRÓPRIO', d: desc, u: txt(r[C.und]), mp: vu || 0, of: true, from: 'OrçaFascio' }); }
      if (itemBdi != null && Math.abs(itemBdi - mainBdi) > 1e-9) counts.bdiDiff++;
      out.push({ grp: path, code: codeOut, bank, d: desc, u: txt(r[C.und]), qty, oqty: qty, odesc: desc, onum: it, src: fileName,
        excl: false, reason: 'Importado do OrçaFascio', warn: '', up: 0, ord: seq++, obs: '', ed: false, del: false,
        fp: vu ?? 0, fpb: vb, fbdi: itemBdi ?? mainBdi, bdi: itemBdi != null && Math.abs(itemBdi - mainBdi) > 1e-9 ? itemBdi : null, fround: true, ftot: num(r[C.tot]) });
    }
    if (!out.length) throw new Error('Nenhum item encontrado no arquivo.');
    return { info, mainBdi, items: out, newComps: [...newComps.values()], gord, counts, groups, maxLv: Math.max(maxLv, ...out.map(x => x.onum.split('.').length)), fileTotal };
  }

  /* ================= COMPOSIÇÕES DO ORÇAFASCIO (com preço unitário / analítico) ================= */
  function parseCpu(sheet) {
    const res = new Map(); let cur = null, C = null;
    for (const r of sheet.rows) {
      if (!r || !r.length) continue; const a = txt(r[0]);
      if (/c[oó]digo/i.test(txt(r[1])) && /banco/i.test(txt(r[2]))) { const hd = Array.from(r, txt); C = { und: hd.findIndex(x => /^und/i.test(x)), q: hd.findIndex(x => /^quant/i.test(x)), vu: hd.findIndex(x => /^valor unit/i.test(x)) }; continue; }
      if (!C) continue;
      if (a === 'Composição') { const bank = bankOf(r[2]); const code = codeKey(r[1], bank); cur = { c: code, b: bank, d: txt(r[3]), u: txt(r[C.und]), mp: num(r[C.vu]) || 0, parts: [] }; if (!res.has(code + '\u0001' + bank)) res.set(code + '\u0001' + bank, cur); else cur = null; continue; }
      if (cur && (a === 'Composição Auxiliar' || a === 'Insumo')) { const bank = bankOf(r[2]); cur.parts.push([a === 'Insumo' ? 'INS' : 'COMP', codeKey(r[1], bank), bank, txt(r[3]), txt(r[C.und]), num(r[C.q]) || 0, num(r[C.vu]) || 0]); continue; }
      if (/MO sem LS|Valor do BDI|Quant\. =>/.test(String(r[4] || '') + String(r[0] || '') + String(r[2] || ''))) cur = null;
    }
    return res;
  }
  /* decide o que muda na base própria: completa as "sem abertura", cria as que faltam, (opcional) atualiza as existentes */
  function planCpu(cpu, comps, parts, updateExisting) {
    const idx = baseIndex(comps); let nextId = comps.reduce((m, c) => Math.max(m, c.id), 0) + 1;
    const fill = [], create = [], update = [];
    for (const [k, c] of cpu) {
      if (c.b === 'SINAPI') continue;
      const ex = idx.get(k);
      if (!ex) create.push({ comp: { id: nextId++, c: c.c, b: 'PRÓPRIO', d: c.d, u: c.u, mp: c.mp, from: 'OrçaFascio (composições)' }, parts: c.parts });
      else if (ex.of || !(parts[ex.id] && parts[ex.id].length)) fill.push({ comp: ex, parts: c.parts });
      else if (updateExisting && JSON.stringify(parts[ex.id].map(p => [p[1], +(+p[5]).toFixed(6)])) !== JSON.stringify(c.parts.map(p => [p[1], +(+p[5]).toFixed(6)]))) update.push({ comp: ex, parts: c.parts });
    }
    return { fill, create, update };
  }

  /* ================= LISTA DE MATERIAIS (QiBuilder) ================= */
  const NETWORKS = ['alimentacao', 'agua fria', 'agua quente', 'esgoto', 'ventilacao', 'pluvial', 'preventivo', 'hidrantes', 'hidrantes (existente)', 'agua fria (irrigacao)', 'incendio', 'gas', 'reuso', 'drenagem'];
  const lnorm = s => String(s == null ? '' : s).normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().split(/\s+/).filter(Boolean).join(' ');
  function parseQiSheet(rows) { // porta do qi_import.parse do PC
    let network = 'Geral', category = '', headers = null; const out = [];
    for (const row of rows) {
      const vals = Array.from(row || [], x => (x == null ? '' : String(x).trim())); const keys = vals.map(lnorm);
      if (keys.includes('descricao') && keys.includes('quantidade')) { headers = {}; keys.forEach((k, i) => { if (!(k in headers)) headers[k] = i; }); continue; }
      const filled = vals.filter(v => v);
      if (filled.length === 1 && vals[0]) { const t = keys[0]; if (t.startsWith('lista de materiais') || t.startsWith('altoqi')) continue;
        if (NETWORKS.includes(t)) { network = vals[0]; category = ''; } else category = vals[0]; continue; }
      if (!headers) continue;
      const get = k => { const i = headers[k]; return i != null && i < vals.length ? vals[i] : ''; };
      const q = parseFloat(get('quantidade').replace(',', '.')); if (!(q > 0) || !get('descricao') || !get('unidade')) continue;
      out.push([network, [category, get('descricao'), get('item')].filter(Boolean).join(' — '), q, get('unidade')]);
    }
    return out;
  }
  function guessDiscipline(fileName) {
    const s = String(fileName || '').toUpperCase().replace(/\.XLSX?$/, '');
    for (const [k, v] of [['IRRI', 'IRRIGAÇÃO'], ['HID', 'HIDRÁULICA'], ['INC', 'INCÊNDIO'], ['PLU', 'PLUVIAL'], ['SAN', 'SANITÁRIA'], ['GAS', 'GÁS'], ['ELE', 'ELÉTRICA']]) if (s.includes('-' + k + '-') || s.startsWith(k + '-') || s.includes('-' + k)) return v;
    return s;
  }
  function isSummarySheet(name) { return /resumo|tudo|geral|total/i.test(name); }
  /* sheets: [{name, rows}], mode: 'tudo' | 'pav', chosen: nomes das abas */
  function buildQi(sheets, mode, chosen, disc) {
    const groups = new Map();
    for (const sh of sheets) {
      if (!chosen.includes(sh.name)) continue;
      for (const [network, desc, q, unit] of parseQiSheet(sh.rows)) {
        const grp = mode === 'pav' && sheets.length > 1 ? [disc, sh.name, network] : [disc, network];
        const k = grp.join('\u0001') + '\u0002' + desc + '\u0002' + unit;
        if (!groups.has(k)) groups.set(k, { grp, d: desc, u: unit, qty: 0 }); groups.get(k).qty += q;
      }
    }
    return [...groups.values()].map(g => ({ ...g, qty: Math.round(g.qty * 10000) / 10000 }));
  }

  /* ================= EXPORTAÇÃO DO SINTÉTICO (Excel, padrão OrçaFascio) ================= */
  function sinteticoSheet(proj, built, opts) {
    const B = built, P = proj, rows = [], merges = [];
    const fmtPct = v => (Math.round(v * 100) / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2 }) + '%';
    const r = (...cells) => rows.push(cells);
    r({ v: P.obra || P.name, s: 9 }); merges.push('A1:J1');
    if (opts.header) {
      if (P.ref) r({ v: 'REFERÊNCIAS: ' + P.ref, s: 1 });
      r({ v: 'OBRA :', s: 1 }, P.obra || P.name);
      if (P.local) r({ v: 'LOCAL :', s: 1 }, P.local);
      r({ v: 'ORÇAMENTO :', s: 1 }, 'ORÇAMENTO SINTÉTICO', '', '', P.bdiText || ('BDI: ' + fmtPct(P.bdi)));
    }
    r({ v: 'Planilha Orçamentária Sintética', s: 1 }); rows.push(null);
    const hdr = rows.length; r(...['Item', 'Código', 'Banco', 'Descrição', 'Und', 'Quant.', 'Valor Unit', 'Valor Unit com BDI', 'Total', 'Peso (%)'].map(v => ({ v, s: 2 })));
    const isPend = s => s !== 'OK' && s !== 'EXCLUÍDO';
    let pend = 0, totalOut = 0, semOut = 0;
    const total = opts.pend ? B.flat.filter(x => x.kind === 'i' && x.status !== 'EXCLUÍDO').reduce((a, x) => a + (x.status === 'OK' ? x.tot : (x.pb || 0) * (+x.r.qty || 0)), 0) : B.total;
    for (const x of B.flat) {
      if (x.kind === 'g') { const sg = x.depth === 1 ? 3 : 4, sn = x.depth === 1 ? 6 : 7; r({ v: x.n, s: sg }, { v: '', s: sg }, { v: '', s: sg }, { v: x.d, s: sg }, { v: '', s: sg }, { v: '', s: sg }, { v: '', s: sg }, { v: '', s: sg }, { v: Math.round(x.total * 100) / 100, s: sn }, { v: total ? x.total / total : 0, s: 8 }); continue; }
      if (x.status === 'EXCLUÍDO') continue;
      if (isPend(x.status)) { pend++; if (!opts.pend) continue; }
      const t = x.status === 'OK' ? x.tot : (x.pb || 0) * (+x.r.qty || 0);
      totalOut += t; semOut += x.status === 'OK' ? x.sem : (x.price || 0) * (+x.r.qty || 0);
      const vb = opts.bdiTag && x.r.bdi != null ? `${(Math.round(x.pb * 100) / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2 })} \n (BDI ${fmtPct(x.bdi)})` : x.pb;
      r({ v: x.n, s: 0 }, { v: x.r.code || '', s: 0 }, { v: x.r.bank === 'SINAPI' ? 'SINAPI' : x.r.bank ? 'Próprio' : '', s: 0 }, { v: x.r.d, s: 10 }, { v: x.r.u, s: 0 }, { v: +x.r.qty || 0, s: 5 }, { v: x.price, s: 5 }, { v: vb, s: typeof vb === 'number' ? 5 : 10 }, { v: Math.round(t * 100) / 100, s: 5 }, { v: total ? t / total : 0, s: 8 });
    }
    rows.push(null);
    if (opts.totals) { r('', '', '', '', '', '', '', { v: 'Total sem BDI', s: 1 }, { v: Math.round(semOut * 100) / 100, s: 5 }); r('', '', '', '', '', '', '', { v: 'Total do BDI', s: 1 }, { v: Math.round((totalOut - semOut) * 100) / 100, s: 5 }); r('', '', '', '', '', '', '', { v: 'Total Geral', s: 1 }, { v: Math.round(totalOut * 100) / 100, s: 5 }); }
    if (pend && !opts.pend) { rows.push(null); r({ v: `Atenção: ${pend} item(ns) pendente(s) (sem vínculo / revisar / custo incompleto) não estão nesta planilha.`, s: 1 }); }
    return { name: 'Sintético', cols: [10, 14, 9, 70, 7, 12, 14, 16, 16, 9], rows, merges, freeze: hdr + 1, pend, total: totalOut };
  }

  const api = { parseOrcaFascio, parseCpu, planCpu, parseQiSheet, buildQi, guessDiscipline, isSummarySheet, sinteticoSheet, codeKey, num };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.RLImport = api;
})(typeof self !== 'undefined' ? self : globalThis);
