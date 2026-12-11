/* RL Orçamentos — IMPORTAÇÕES (OrçaFascio sintético, composições OrçaFascio, lista QiBuilder) e EXPORTAÇÃO do sintético.
   Funções puras: recebem as linhas lidas do Excel e devolvem o que gravar. Não mexem na tela nem no armazenamento. */
(function (root) {
  'use strict';
  const E = root.RLEngine || require('./engine.js');
  const { norm, unitkey, mapKey } = E;
  const txt = v => (v == null ? '' : String(v)).replace(/\s+/g, ' ').trim();
  const raw = v => (v == null ? '' : String(v)).replace(/^[ \t\r\n]+|[ \t\r\n]+$/g, '');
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
      if (a === 'Composição') { const bank = bankOf(r[2]); const code = codeKey(r[1], bank); cur = { c: code, b: bank, d: txt(r[3]), u: txt(r[C.und]), mp: num(r[C.vu]) || 0, parts: [], c0: raw(r[1]), d0: raw(r[3]) }; /* 1.0.10: c0/d0 = exatamente como no OrçaFascio (o OrçaFascio só aceita de volta se for idêntico) */ if (!res.has(code + '\u0001' + bank)) res.set(code + '\u0001' + bank, cur); else cur = null; continue; }
      if (cur && (a === 'Composição Auxiliar' || a === 'Insumo')) { const bank = bankOf(r[2]), other = bank !== 'SINAPI' && !/pr[oó]pri/i.test(txt(r[2])); cur.parts.push([a === 'Insumo' || other ? 'INS' : 'COMP', codeKey(r[1], bank), bank, txt(r[3]), txt(r[C.und]), num(r[C.q]) || 0, num(r[C.vu]) || 0]); continue; }
      if (/MO sem LS|Valor do BDI|Quant\. =>/.test(String(r[4] || '') + String(r[0] || '') + String(r[2] || ''))) cur = null;
    }
    return res;
  }
  /* composição avulsa exportada do OrçaFascio ("Composição Própria - COMP 836") */
  function parseAvulsa(sheet) {
    const res = new Map(); let head = {}, cur = null;
    for (const r of sheet.rows) {
      if (!r || !r.length) continue;
      const a = txt(r[0]), b = txt(r[1]), v = txt(r[2]) || b;
      if (!cur) {
        if (/^c[oó]digo$/i.test(b) && /descri/i.test(txt(r[2]))) { if (!head.c) return res; cur = { c: codeKey(head.c, 'PRÓPRIO'), b: 'PRÓPRIO', d: head.d || '', u: head.u || '', mp: head.mp || 0, parts: [], c0: head.c0 || '', d0: head.d0 || '' }; /* 1.0.12: texto exato também na avulsa */ res.set(cur.c + '\u0001PRÓPRIO', cur); continue; }
        const v0 = raw(r[2]) || raw(r[1]);
        if (/^c[oó]digo$/i.test(a)) { head.c = v; head.c0 = v0; } else if (/^descri/i.test(a)) { head.d = v; head.d0 = v0; } else if (/^unidade$/i.test(a)) head.u = v;
        else if (/sem desonera/i.test(a)) head.mp = num(r[2] != null ? r[2] : r[1]);
        continue;
      }
      if (a !== 'C' && a !== 'I') continue;
      const m = /^(.*\S)\s+(\S+)$/.exec(b); if (!m) continue;
      const bankTxt = m[2], bank = bankOf(bankTxt), other = bank !== 'SINAPI' && !/pr[oó]pri/i.test(bankTxt);
      const kind = a === 'C' && !other ? 'COMP' : 'INS';
      cur.parts.push([kind, codeKey(m[1], bank), bank, txt(r[2]), txt(r[4]), num(r[7]) || 0, num(r[5]) || 0]);
    }
    return res;
  }
  function isAvulsa(sheet) { return (sheet.rows || []).slice(0, 4).some(r => r && /^composi[cç][aã]o pr[oó]pria/i.test(txt(r[0]))); }
  /* lê um ou vários arquivos (analítico de qualquer orçamento, "Composições com Preço Unitário" ou avulsa) */
  function parseCompFiles(files) {
    const all = new Map(), src = [];
    for (const { name, sheets } of files) for (const sh of sheets) {
      const m = isAvulsa(sh) ? parseAvulsa(sh) : parseCpu(sh); let n = 0;
      for (const [k, c] of m) if (c.b !== 'SINAPI') { all.set(k, c); n++; }
      if (n) src.push({ name, sheet: sh.name, n, tipo: isAvulsa(sh) ? 'avulsa' : 'analítico' });
    }
    return { comps: all, src };
  }
  const normCode = c => { const s = txt(c).toUpperCase(); return /^\d+$/.test(s) ? String(parseInt(s, 10)) : s; };
  const normTxt = s => txt(s).toUpperCase();
  const sig = parts => JSON.stringify((parts || []).map(p => [p[0], normCode(p[1]), p[2], +(+p[5] || 0).toFixed(6), p[2] === 'SINAPI' ? 0 : +(+p[6] || 0).toFixed(4)]).sort((a, b) => (a[1] + a[0]).localeCompare(b[1] + b[0])));
  /* 1.0.4: o OrçaFascio sempre vence — cria, completa e atualiza; nunca apaga */
  function planBase(cpu, comps, parts) {
    const idx = baseIndex(comps); let nextId = comps.reduce((m, c) => Math.max(m, c.id), 0) + 1;
    const create = [], fill = [], update = [], same = [], rawFix = [];
    for (const [k, c] of cpu) {
      const ex = idx.get(k);
      if (!ex) { create.push({ comp: { id: nextId++, c: c.c, b: 'PRÓPRIO', d: c.d, u: c.u, mp: c.mp, from: 'OrçaFascio', c0: c.c0, d0: c.d0 }, parts: c.parts }); continue; }
      if (c.c0 && (ex.c0 !== c.c0 || ex.d0 !== c.d0)) rawFix.push({ comp: ex, c0: c.c0, d0: c.d0 });
      const old = parts[ex.id] || [];
      if (ex.of || !old.length) { fill.push({ comp: ex, parts: c.parts, d: c.d, u: c.u, mp: c.mp }); continue; }
      const what = [];
      if (normTxt(ex.d) !== normTxt(c.d)) what.push('descrição');
      if (normTxt(ex.u) !== normTxt(c.u)) what.push(`unidade ${ex.u} → ${c.u}`);
      if (sig(old) !== sig(c.parts)) {
        const om = new Map(old.map(p => [normCode(p[1]), p])), nm = new Map(c.parts.map(p => [normCode(p[1]), p]));
        for (const [code, p] of nm) { const o = om.get(code); if (!o) what.push('+ ' + code); else { if (o[0] !== p[0]) what.push(`${code}: ${o[0] === 'COMP' ? 'composição auxiliar' : 'insumo'} → ${p[0] === 'COMP' ? 'composição auxiliar' : 'insumo'}`); if (Math.abs((+o[5] || 0) - (+p[5] || 0)) > 1e-6) what.push(`coef. ${code}: ${o[5]} → ${p[5]}`); if (p[2] !== 'SINAPI' && Math.abs((+o[6] || 0) - (+p[6] || 0)) > 1e-4) what.push(`preço ${code}: ${o[6]} → ${p[6]}`); } }
        for (const code of om.keys()) if (!nm.has(code)) what.push('− ' + code);
        if (!what.length) what.push('itens');
      }
      if (what.length) update.push({ comp: ex, parts: c.parts, d: c.d, u: c.u, what }); else same.push(ex);
    }
    return { create, fill, update, same, rawFix };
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
    for (const [k, v] of [['IRRI', 'IRRIGAÇÃO'], ['CLI', 'CLIMATIZAÇÃO'], ['HID', 'HIDRÁULICA'], ['INC', 'INCÊNDIO'], ['PLU', 'PLUVIAL'], ['SAN', 'SANITÁRIA'], ['GAS', 'GÁS'], ['ELE', 'ELÉTRICA']]) if (s.includes('-' + k + '-') || s.startsWith(k + '-') || s.includes('-' + k)) return v;
    return s;
  }
  function isSummarySheet(name) { return /resumo|tudo|geral|total|complet/i.test(name); }
  /* 1.0.4 — leitura pela estrutura da lista (não por nomes fixos):
     títulos (linha com 1 célula) antes do cabeçalho: o último é a CATEGORIA, o anterior é a REDE, os de antes (título da lista/pavimento) são ignorados.
     Rede "Nome (Local)" = sub-rede de um local. */
  function parseQi2(rows) {
    const out = []; let rede = 'Geral', cat = '', headers = null, run = [], pav = '', pav0 = '';
    const isTitle = vals => { const f = vals.filter(v => v); return f.length === 1 && vals[0]; };
    for (const row of rows) {
      const vals = Array.from(row || [], x => (x == null ? '' : String(x).trim()));
      if (!vals.some(v => v)) continue;
      const keys = vals.map(lnorm);
      if (keys.includes('descricao') && keys.includes('quantidade')) {
        headers = {}; keys.forEach((k, i) => { if (!(k in headers)) headers[k] = i; });
        if (run.length) { cat = run[run.length - 1]; if (run.length >= 2) rede = run[run.length - 2]; if (run.length >= 3) { pav = run[run.length - 3]; if (!pav0) pav0 = pav; } }
        run = []; continue;
      }
      if (isTitle(vals)) { const t = keys[0]; if (t.startsWith('lista de materiais') || t.startsWith('altoqi')) continue; run.push(vals[0]); continue; }
      if (!headers) continue;
      const get = k => { const i = headers[k]; return i != null && i < vals.length ? vals[i] : ''; };
      const q = parseFloat(get('quantidade').replace(',', '.')); if (!(q > 0) || !get('descricao') || !get('unidade')) continue;
      const m = /^(.*?)\s*\(([^()]+)\)\s*$/.exec(rede);
      out.push({ rede: m ? m[1].trim() : rede, local: m ? m[2].trim() : '', cat, pav, extra: !!(pav0 && pav && lnorm(pav) !== lnorm(pav0)), d: [cat, get('descricao'), get('item')].filter(Boolean).join(' — '), q, u: get('unidade') });
    }
    return out;
  }
  /* monta os itens: sub-rede com mais de uma rede do mesmo local = item próprio; com uma rede só = subgrupo do pavimento */
  /* abas com bloco de outro pavimento (ex.: PAV 3 traz o PAV. TÉCNICO, que tem aba própria) */
  function extraBlocks(sheets, chosen) {
    const parsed = sheets.filter(sh => chosen.includes(sh.name)).map(sh => ({ sh, list: parseQi2(sh.rows) }));
    const firsts = new Map(parsed.map(({ sh, list }) => [sh.name, lnorm((list.find(e => !e.extra) || {}).pav || '')]));
    const out = [];
    for (const { sh, list } of parsed) {
      const by = new Map(); for (const e of list) if (e.extra) by.set(e.pav, (by.get(e.pav) || 0) + 1);
      for (const [pv, n] of by) { const other = parsed.find(o => o.sh.name !== sh.name && firsts.get(o.sh.name) === lnorm(pv)); out.push({ sheet: sh.name, pav: pv, n, dup: other ? other.sh.name : '' }); }
    }
    return out;
  }
  function buildQi2(sheets, mode, chosen, disc, skip) {
    const parsed = sheets.filter(sh => chosen.includes(sh.name)).map(sh => ({ sh, list: parseQi2(sh.rows).filter(e => !(e.extra && skip && skip.has(sh.name + '\u0001' + e.pav))) }));
    const redesOf = new Map(), sheetsOf = new Map();
    for (const { sh, list } of parsed) for (const e of list) if (e.local) {
      const k = lnorm(e.local); if (!redesOf.has(k)) { redesOf.set(k, new Set()); sheetsOf.set(k, new Set()); }
      redesOf.get(k).add(lnorm(e.rede)); sheetsOf.get(k).add(sh.name);
    }
    const groups = new Map(), order = [], locais = new Map();
    for (const { sh, list } of parsed) for (const e of list) {
      const pav = mode === 'pav' && parsed.length > 1 ? [sh.name] : [];
      let grp;
      if (e.local && redesOf.get(lnorm(e.local)).size > 1) { grp = [e.local].concat(sheetsOf.get(lnorm(e.local)).size > 1 ? pav : [], [e.rede]); locais.set(e.local, 'item'); }
      else if (e.local) { grp = [disc].concat(pav, [e.rede + ' – ' + e.local]); locais.set(e.local, 'sub'); }
      else grp = [disc].concat(pav, [e.rede]);
      const k = grp.join('\u0001') + '\u0002' + e.d + '\u0002' + e.u;
      if (!groups.has(k)) { groups.set(k, { grp, d: e.d, u: e.u, qty: 0, rede: e.rede, local: e.local, sheet: sh.name }); order.push(k); }
      groups.get(k).qty += e.q;
    }
    const items = order.map(k => { const g = groups.get(k); return Object.assign(g, { qty: Math.round(g.qty * 10000) / 10000 }); });
    return { items, locais: [...locais].map(([n, t]) => ({ n, t, redes: [...redesOf.get(lnorm(n))] })) };
  }
  /* conferência: soma das abas de pavimento × aba completa (por rede/local + descrição) */
  function compareSummary(sheets, pavNames, summName) {
    const key = e => lnorm(e.rede + '|' + e.local + '|' + e.d + '|' + e.u);
    const add = (m, list) => list.forEach(e => { const k = key(e); const x = m.get(k) || { e, q: 0 }; x.q += e.q; m.set(k, x); });
    const A = new Map(), B = new Map();
    sheets.filter(s => pavNames.includes(s.name)).forEach(s => add(A, parseQi2(s.rows)));
    const sm = sheets.find(s => s.name === summName); if (!sm) return [];
    add(B, parseQi2(sm.rows));
    const out = [];
    for (const k of new Set([...A.keys(), ...B.keys()])) { const a = A.get(k), b = B.get(k), qa = a ? a.q : 0, qb = b ? b.q : 0; if (Math.abs(qa - qb) > 0.05) { const e = (a || b).e; out.push({ rede: e.rede, local: e.local, d: e.d, u: e.u, pav: Math.round(qa * 100) / 100, comp: Math.round(qb * 100) / 100 }); } }
    return out;
  }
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
    const M = typeof opts.memo === 'function' ? opts.memo : null;
    const RV = opts.rev ? ' – ' + opts.rev : ''; /* 1.0.12: revisão no título e no cabeçalho */
    r({ v: (P.obra || P.name) + RV, s: 9 }); merges.push(M ? 'A1:K1' : 'A1:J1');
    if (opts.header) {
      if (P.ref) r({ v: 'REFERÊNCIAS: ' + P.ref, s: 1 });
      r({ v: 'OBRA :', s: 1 }, P.obra || P.name);
      if (P.local) r({ v: 'LOCAL :', s: 1 }, P.local);
      r({ v: 'ORÇAMENTO :', s: 1 }, 'ORÇAMENTO SINTÉTICO' + RV, '', '', P.bdiText || ('BDI: ' + fmtPct(P.bdi)));
    }
    r({ v: 'Planilha Orçamentária Sintética', s: 1 }); rows.push(null);
    const hdr = rows.length; r(...['Item', 'Código', 'Banco', 'Descrição', 'Und', 'Quant.', 'Valor Unit', 'Valor Unit com BDI', 'Total', 'Peso (%)'].concat(M ? ['Memorial de cálculo'] : []).map(v => ({ v, s: 2 })));
    const isPend = s => s !== 'OK' && s !== 'EXCLUÍDO';
    let pend = 0, totalOut = 0, semOut = 0;
    const total = opts.pend ? B.flat.filter(x => x.kind === 'i' && x.status !== 'EXCLUÍDO').reduce((a, x) => a + (x.status === 'OK' ? x.tot : (x.pb || 0) * (+x.r.qty || 0)), 0) : B.total;
    /* 1.0.10: numeração refeita só com o que sai na planilha (desconsiderados — e pendentes, se não forem junto — não deixam buraco: 5.4.2.1, 5.4.2.2…) */
    const SEP = '\u0001', out = x => x.status !== 'EXCLUÍDO' && (!isPend(x.status) || opts.pend), live = new Set();
    for (const x of B.flat) if (x.kind === 'i' && out(x)) { let k = x.parent; while (k && !live.has(k)) { live.add(k); k = k.split(SEP).slice(0, -1).join(SEP); } }
    const cnt = new Map(), num = new Map(), N = x => { const pk = x.kind === 'g' ? x.key.split(SEP).slice(0, -1).join(SEP) : x.parent, c = (cnt.get(pk) || 0) + 1; cnt.set(pk, c); const pn = num.get(pk); return pn ? pn + '.' + c : String(c); };
    for (let x of B.flat) {
      if (x.kind === 'g' && !live.has(x.key)) continue; /* etapa sem nada exportado não sai */
      if (x.kind === 'g') { num.set(x.key, N(x)); x = Object.assign({}, x, { n: num.get(x.key) }); }
      else if (out(x)) x = Object.assign({}, x, { n: N(x) });
      if (x.kind === 'g') { const sg = x.depth === 1 ? 3 : 4, sn = x.depth === 1 ? 6 : 7; r({ v: x.n, s: sg }, { v: '', s: sg }, { v: '', s: sg }, { v: x.d, s: sg }, { v: '', s: sg }, { v: '', s: sg }, { v: '', s: sg }, { v: '', s: sg }, { v: Math.round(x.total * 100) / 100, s: sn }, { v: total ? x.total / total : 0, s: 8 }, ...(M ? [{ v: M(x) || '', s: 10 }] : [])); continue; }
      if (x.status === 'EXCLUÍDO') continue;
      if (isPend(x.status)) { pend++; if (!opts.pend) continue; }
      const t = x.status === 'OK' ? x.tot : (x.pb || 0) * (+x.r.qty || 0);
      totalOut += t; semOut += x.status === 'OK' ? x.sem : (x.price || 0) * (+x.r.qty || 0);
      const vb = opts.bdiTag && x.r.bdi != null ? `${(Math.round(x.pb * 100) / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2 })} \n (BDI ${fmtPct(x.bdi)})` : x.pb;
      const xc = opts.comp && x.r.code ? opts.comp(x.r.code, x.r.bank) : null; /* 1.0.10: código e descrição exatos da base (como vieram do OrçaFascio), não o texto antigo do item */
      r({ v: x.n, s: 0 }, { v: (xc && xc.c0) || x.r.code || '', s: 0 }, { v: x.r.bank === 'SINAPI' ? 'SINAPI' : x.r.bank ? 'Próprio' : '', s: 0 }, { v: xc ? (xc.d0 || xc.d) : x.r.d, s: 10 }, { v: x.r.u, s: 0 }, { v: +x.r.qty || 0, s: 5 }, { v: x.price, s: 5 }, { v: vb, s: typeof vb === 'number' ? 5 : 10 }, { v: Math.round(t * 100) / 100, s: 5 }, { v: total ? t / total : 0, s: 8 }, ...(M ? [{ v: M(x) || '', s: 10 }] : []));
    }
    rows.push(null);
    if (opts.totals) { r('', '', '', '', '', '', '', { v: 'Total sem BDI', s: 1 }, { v: Math.round(semOut * 100) / 100, s: 5 }); r('', '', '', '', '', '', '', { v: 'Total do BDI', s: 1 }, { v: Math.round((totalOut - semOut) * 100) / 100, s: 5 }); r('', '', '', '', '', '', '', { v: 'Total Geral', s: 1 }, { v: Math.round(totalOut * 100) / 100, s: 5 }); }
    if (pend && !opts.pend) { rows.push(null); r({ v: `Atenção: ${pend} item(ns) pendente(s) (sem vínculo / revisar / custo incompleto) não estão nesta planilha.`, s: 1 }); }
    return { name: 'Sintético', cols: [10, 14, 9, 70, 7, 12, 14, 16, 16, 9].concat(M ? [70] : []), rows, merges, freeze: hdr + 1, pend, total: totalOut };
  }

  const api = { extraBlocks, parseOrcaFascio, parseCpu, planCpu, parseAvulsa, isAvulsa, parseCompFiles, planBase, parseQiSheet, buildQi, parseQi2, buildQi2, compareSummary, guessDiscipline, isSummarySheet, sinteticoSheet, codeKey, num };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.RLImport = api;
})(typeof self !== 'undefined' ? self : globalThis);
