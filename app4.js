/* RL Orçamentos 1.0.8 — Cotações, Revisão orçamentária e Usuários. Usa os globais de app.js/app2.js/app3.js. */
'use strict';
const COTB = 'COTAÇÃO';
const isCot = c => !!c && c.b === COTB;
const cotAll = () => S.base.comps.filter(isCot);
/* 1.0.9: o código fica exatamente como no OrçaFascio (“COTAÇÃO 2096” e “COTAÇÃO  2096” são duas cotações) */
const cotKey = s => String(s == null ? '' : s).trim().toUpperCase();
const cotLoose = s => cotKey(s).replace(/\s+/g, ' ');
const descKey = s => nrm(String(s || '')).replace(/[^a-z0-9]+/g, '');
const COT_RE = /^(COTA[CÇ][AÃ]O|COT)\b/i;
const todayIso = () => new Date().toISOString().slice(0, 10);
const brDate = iso => iso ? iso.split('-').reverse().join('/') : '';
const isoDate = s => { s = String(s || '').trim(); let m = /^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/.exec(s); if (m) { const y = m[3].length === 2 ? '20' + m[3] : m[3]; return `${y}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`; } m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s); return m ? m[0] : ''; };
const cotState = c => { if (!(+c.mp)) return 'sp'; if (c.val && c.val < todayIso()) return 'venc'; if (c.val) return 'ok'; return 'nd'; };
const cotTag = c => { const s = cotState(c); return (s === 'sp' ? `<span class="tag w">${ic('alert')}sem preço</span>` : s === 'venc' ? '<span class="tag cv">vencida</span>' : s === 'ok' ? `<span class="tag ok">válida até ${brDate(c.val)}</span>` : '') + (c.uf && c.uf !== 'RR' ? ` <span class="tag cuf" title="Preço de outro estado">preço ${esc(c.uf)}</span>` : ''); };

/* onde cada cotação é usada: itens de orçamento e composições próprias */
function cotUsage() {
  if (S.cotUse) return S.cotUse;
  const m = new Map(), get = k => { let o = m.get(k); if (!o) m.set(k, o = { rows: 0, here: 0, comps: 0 }); return o; };
  for (const r of S.budget) if (!r.del && r.bank === COTB && r.code) { const o = get(cotKey(r.code)); o.rows++; if (r.pid === S.pid) o.here++; }
  for (const [id, ps] of Object.entries(S.base.parts)) for (const p of ps || []) if (p[0] === 'COMP' && p[2] === COTB) get(cotKey(p[1])).comps++;
  return (S.cotUse = m);
}
function cotChanged() { S.cotUse = null; S.gStats = null; refreshEngine(); }

/* ---------- formulário (usado na tela Cotações e na janela “Nova cotação” da busca) ---------- */
const TIPOS = ['Material', 'Equipamento', 'Mão de Obra', 'Serviços', 'Taxas', 'Aluguel', 'Administração', 'Outros'];
function cotFormHtml(c) {
  c = c || {}; const f = (k, lab, v, ex) => `<div class="fld"><small>${lab}</small><input data-cot="${k}" value="${esc(v == null ? '' : v)}" ${ex || ''}></div>`;
  const tp = TIPOS.includes(c.tipo) || !c.tipo ? TIPOS : [c.tipo].concat(TIPOS);
  return `<div class="cotf">
   <div class="grid2">${f('c', 'Código', c.c || nextCotCode())}${f('sec', 'Código secundário', c.sec, 'placeholder="opcional"')}</div>
   <div class="fld"><small>Descrição</small><textarea data-cot="d" rows="2" class="auto">${esc(c.d || '')}</textarea></div>
   <div class="grid3"><div class="fld"><small>Tipo</small><select data-cot="tipo">${tp.map(t => `<option ${t === (c.tipo || 'Material') ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></div>${f('u', 'Unidade', c.u || 'UN')}${f('grp', 'Grupo', c.grp, 'placeholder="opcional"')}</div>
   <div class="grid2">${f('mp', `Valor unitário — ${esc(c.uf || 'RR')} (R$)`, c.mp != null && c.mp !== '' ? brl(+c.mp) : '', 'inputmode="decimal"')}${f('dono', 'Dono', c.dono != null ? c.dono : (RLAuth.me() ? RLAuth.me().n : ''))}</div>
   ${f('obs', 'Observação', c.obs, 'placeholder="ex.: preço com frete, sem instalação"')}
   <details class="cotx" ${c.forn || c.dt || c.val ? 'open' : ''}><summary>Dados da cotação (opcional — servem para avisar cotação vencida)</summary>
    <div class="grid3" style="margin-top:8px">${f('forn', 'Fornecedor', c.forn)}${f('dt', 'Data', brDate(c.dt), 'placeholder="dd/mm/aaaa"')}${f('val', 'Válida até', brDate(c.val), 'placeholder="dd/mm/aaaa"')}</div></details></div>`;
}
function cotRead(box) {
  const o = {}; $$in('[data-cot]', box).forEach(i => o[i.dataset.cot] = i.value.trim());
  o.c = cotKey(o.c); o.mp = parseNum(o.mp) || 0; o.dt = isoDate(o.dt); o.val = isoDate(o.val); return o;
}
function nextCotCode() { let n = 0; for (const c of cotAll()) { const m = /^COTA[CÇ][AÃ]O\s+(\d+)$/i.exec(c.c); if (m) n = Math.max(n, +m[1]); } return 'COTAÇÃO ' + (n + 1); }
async function cotSave(o, old) {
  if (!o.c || !o.d || !o.u) { toast('Preencha código, descrição e unidade.'); return null; }
  const dup = cotAll().find(x => cotKey(x.c) === o.c && (!old || x.id !== old.id)); if (dup) { toast(`Já existe a cotação ${o.c}.`); return null; }
  const u = old ? cotUsage().get(cotKey(old.c)) : null;
  if (old && u && (u.rows || u.comps) && (+old.mp !== +o.mp || old.c !== o.c) && !(await confirmBox('Salvar cotação', `Esta cotação está em <b>${u.rows}</b> item(ns) de orçamento e em <b>${u.comps}</b> composição(ões) própria(s). ${+old.mp !== +o.mp ? `O preço muda de <b>R$ ${brl(+old.mp)}</b> para <b>R$ ${brl(o.mp)}</b> em todos eles.` : ''}${old.c !== o.c ? ` O código muda para <b>${esc(o.c)}</b>.` : ''} Continuar?`, 'Salvar'))) return null;
  const id = old ? old.id : Math.max(0, ...S.base.comps.map(x => x.id)) + 1;
  const nc = Object.assign({}, old || {}, o, { id, b: COTB, edited: nowIso() });
  if (old && +old.mp !== +o.mp) nc.hist = (old.hist || []).concat([{ at: nowIso(), p: +old.mp || 0 }]).slice(-20);
  if (!old) nc.criado = nowIso();
  if (old) S.base.comps[S.base.comps.indexOf(old)] = nc; else S.base.comps.push(nc);
  const rows = [];
  if (old && old.c !== o.c) {
    for (const r of S.budget) if (!r.del && r.bank === COTB && cotKey(r.code) === cotKey(old.c)) { const nr = snap(r); nr.code = o.c; rows.push(nr); }
    for (const ps of Object.values(S.base.parts)) for (const p of ps || []) if (p[0] === 'COMP' && p[2] === COTB && cotKey(p[1]) === cotKey(old.c)) p[1] = o.c;
  }
  cotChanged();
  await commit(rows, [{ pid: 0, action: old ? 'COTAÇÃO EDITADA' : 'COTAÇÃO CRIADA', details: `${o.c} — ${o.d.slice(0, 90)} · R$ ${brl(o.mp)}` }], { base: { comps: S.base.comps, parts: S.base.parts } });
  return nc;
}

/* ---------- tela Cotações ---------- */
let cF = 'all', cSel = null, cNew = false;
function renderCot() {
  const all = cotAll(), U = cotUsage(), td = todayIso();
  const n = { all: all.length, ok: 0, venc: 0, nd: 0, uf: 0, sp: 0, here: 0 };
  for (const c of all) { const s = cotState(c); if (s === 'ok') n.ok++; else if (s === 'venc') n.venc++; else if (s === 'nd') n.nd++; else n.sp++; if (c.uf && c.uf !== 'RR') n.uf++; const u = U.get(cotKey(c.c)); if (u && (S.pid ? u.here : u.rows)) n.here++; }
  $('#cotInfo').textContent = `${all.length.toLocaleString('pt-BR')} cotações`;
  const ch = (k, t) => (k === 'all' || n[k]) ? `<span data-v="${k}" class="${cF === k ? 'on' : ''}">${t} <b>${n[k].toLocaleString('pt-BR')}</b></span>` : '';
  $('#cChips').innerHTML = ch('all', 'Todas') + ch('ok', 'Válidas') + ch('venc', 'Vencidas') + ch('nd', 'Sem data') + ch('uf', 'Outro estado') + ch('sp', 'Sem preço') + ch('here', S.pid ? 'Usadas neste orçamento' : 'Usadas');
  const words = nrm($('#cotQ').value).split(/\s+/).filter(Boolean);
  const list = all.filter(c => {
    if (cF === 'ok' || cF === 'venc' || cF === 'nd' || cF === 'sp') { if (cotState(c) !== cF) return false; }
    if (cF === 'uf' && !(c.uf && c.uf !== 'RR')) return false;
    if (cF === 'here') { const u = U.get(cotKey(c.c)); if (!u || !(S.pid ? u.here : u.rows)) return false; }
    if (words.length) { const t = nrm(c.c + ' ' + (c.sec || '') + ' ' + c.d + ' ' + (c.forn || '') + ' ' + (c.grp || '')); if (!words.every(w => t.includes(w))) return false; }
    return true;
  }).sort((a, b) => (b.id - a.id));
  $('#ctb').innerHTML = list.slice(0, 300).map(c => { const u = U.get(cotKey(c.c)) || {}; const us = [u.rows ? `${u.rows} item(ns)` : '', u.comps ? `${u.comps} comp.` : ''].filter(Boolean).join(' · ');
    return `<tr class="row ${cSel === c.id ? 'sel' : ''}" data-cc="${c.id}"><td>${esc(c.c)}</td><td class="desc">${esc(c.d)} ${cotTag(c)}</td><td>${esc(c.u)}</td><td class="r">${+c.mp ? brl(+c.mp) : '—'}</td><td class="r muted">${us || '—'}</td></tr>`; }).join('')
    + (list.length > 300 ? `<tr><td colspan="5" class="muted" style="padding:10px;text-align:center">Mostrando 300 de ${list.length.toLocaleString('pt-BR')} — use a busca para achar a que procura.</td></tr>` : '')
    || `<tr><td colspan="5" class="muted" style="padding:30px;text-align:center">${all.length ? 'Nada encontrado.' : 'Nenhuma cotação ainda. Use “+ Nova cotação” ou “Importar do OrçaFascio”.'}</td></tr>`;
  const dw = $('#cdrawer'), c = cSel && S.eng.comps.get(cSel);
  if (!cNew && !isCot(c)) { dw.classList.add('hidden'); dw.innerHTML = ''; return; }
  dw.classList.remove('hidden');
  const u = c ? (U.get(cotKey(c.c)) || {}) : {};
  dw.innerHTML = `<div class="dhead"><div style="flex:1;min-width:0"><div class="n">${bankPill(COTB)} ${c ? esc(c.c) : 'Nova cotação'}</div><h3>${c ? esc(c.d) : 'Preencha os dados da cotação'}</h3></div><button class="iconbtn" data-cx="close">${ic('x')}</button></div><div class="dbody"><div class="sb" style="padding-top:12px">
    <div class="row-actions" style="margin:0 0 10px"><button class="btn cotb" data-cx="save">Salvar</button>${c ? `<button class="btn" data-cx="copy">⧉ Copiar</button><button class="btn" data-cx="del" style="color:#B42318">${ic('trash')}Excluir</button>` : ''}</div>
    ${c && (u.rows || u.comps) ? `<div class="muted" style="margin-bottom:8px;font-size:12px">Usada em ${u.rows || 0} item(ns) de orçamento e ${u.comps || 0} composição(ões) própria(s).</div>` : ''}
    <div id="cotBox">${cotFormHtml(c || {})}</div>
    ${c && c.hist && c.hist.length ? `<div class="muted" style="font-size:12px;margin-top:8px"><b>Preços anteriores:</b> ${c.hist.slice().reverse().map(h => `R$ ${brl(h.p)} (até ${dmy(h.at)})`).join(' · ')}</div>` : ''}
    ${c && c.imp ? `<div class="muted" style="font-size:11.5px;margin-top:6px">Importada do OrçaFascio em ${dmy(c.imp)}.</div>` : ''}</div></div>`;
}
function cotNewOpen() { cNew = true; cSel = null; go('cot'); }
async function cotCopy(c) {
  if (!isCot(c)) return toast('Toque numa cotação da lista para copiar.');
  let k = 2, code = c.c + ' (CÓPIA)'; while (cotAll().some(x => cotKey(x.c) === cotKey(code))) code = c.c + ` (CÓPIA ${k++})`;
  const o = Object.assign({}, c); delete o.id; delete o.hist; delete o.imp; o.c = code;
  const nc = await cotSave(o, null); if (!nc) return;
  cSel = nc.id; cNew = false; renderCot(); toast(`Cópia criada: ${code}. Ajuste código, descrição e preço e salve.`);
}
async function cotDelete(c) {
  if (!isCot(c)) return toast('Toque numa cotação da lista para excluir.');
  const k = cotKey(c.c), used = S.budget.filter(r => !r.del && r.bank === COTB && cotKey(r.code) === k);
  const inComp = Object.entries(S.base.parts).filter(([, ps]) => (ps || []).some(p => p[0] === 'COMP' && p[2] === COTB && cotKey(p[1]) === k));
  const byP = new Map(); used.forEach(r => { const p = S.projects.find(x => x.id === r.pid); const n = p ? p.name : '?'; byP.set(n, (byP.get(n) || 0) + 1); });
  const ok = await confirmBox(`Excluir a cotação ${esc(c.c)}?`, `<div>${esc(c.d.slice(0, 160))}</div>${used.length ? `<div class="alert" style="margin-top:8px">${ic('alert')}<div>Está em <b>${used.length} item(ns)</b>: ${[...byP].map(([n, q]) => `${esc(n)} (${q})`).join(' · ')}. Esses itens ficam <b>sem vínculo</b>, sem sumir do orçamento.</div></div>` : ''}${inComp.length ? `<div class="alert" style="margin-top:8px">${ic('alert')}<div>Está dentro de <b>${inComp.length} composição(ões) própria(s)</b>: nelas vira um insumo próprio com o preço atual (R$ ${brl(+c.mp)}).</div></div>` : ''}`, 'Excluir');
  if (!ok) return;
  const oldComps = S.base.comps.slice(), oldParts = JSON.parse(JSON.stringify(inComp.map(([id, ps]) => [id, ps]))), olds = used.map(snap);
  S.base.comps = S.base.comps.filter(x => x.id !== c.id);
  for (const [, ps] of inComp) ps.forEach((p, i) => { if (p[0] === 'COMP' && p[2] === COTB && cotKey(p[1]) === k) ps[i] = ['INS', p[1], 'PRÓPRIO', p[3], p[4], p[5], +c.mp || 0]; });
  const rows = used.map(r => Object.assign(snap(r), { code: '', bank: '', d: r.odesc || r.d, warn: '', reason: 'Cotação excluída' }));
  cotChanged(); cSel = null; cNew = false;
  await commit(rows, [{ pid: 0, action: 'COTAÇÃO EXCLUÍDA', details: `${c.c} — ${c.d.slice(0, 90)}` }].concat(rows.map(r => L(r, 'DESVÍNCULO', c.c + ' excluída'))), { base: { comps: S.base.comps, parts: S.base.parts } });
  renderCot();
  toast(`Cotação ${c.c} excluída.`, 'Desfazer', async () => { S.base.comps = oldComps; for (const [id, ps] of oldParts) S.base.parts[id] = ps; cotChanged(); await commit(olds, [{ pid: 0, action: 'COTAÇÃO RESTAURADA', details: c.c }], { base: { comps: S.base.comps, parts: S.base.parts } }); renderCot(); toast('Cotação restaurada.'); });
}
$('#cotNew').onclick = cotNewOpen;
$('#cotCopy').onclick = () => cotCopy(cSel && S.eng.comps.get(cSel));
$('#cotDel').onclick = () => cotDelete(cSel && S.eng.comps.get(cSel));
$('#cotImp').onclick = () => cotImport();
$('#cotLink').onclick = () => cotCorrelate(null);
let cotQT; $('#cotQ').oninput = () => { clearTimeout(cotQT); cotQT = setTimeout(renderCot, 180); };
$('#cChips').onclick = e => { const v = e.target.closest('[data-v]'); if (v) { cF = v.dataset.v; renderCot(); } };
$('#ctb').onclick = e => { const tr = e.target.closest('[data-cc]'); if (tr) { cSel = +tr.dataset.cc; cNew = false; renderCot(); } };
$('#cdrawer').onclick = async e => {
  const b = e.target.closest('[data-cx]'); if (!b) return; const a = b.dataset.cx, c = cSel && S.eng.comps.get(cSel);
  if (a === 'close') { cSel = null; cNew = false; renderCot(); return; }
  if (a === 'save') { const nc = await cotSave(cotRead($('#cotBox')), c); if (nc) { cSel = nc.id; cNew = false; renderCot(); toast(`Cotação ${nc.c} salva.`); } return; }
  if (a === 'copy') return cotCopy(c);
  if (a === 'del') return cotDelete(c);
};

/* “+ Nova cotação” dentro da busca do orçamento: cadastra e já usa (vincula / troca / insere) */
function cotQuick() {
  const pre = {}; if (S.sTarget) { pre.d = String(S.sTarget.odesc || S.sTarget.d || '').toUpperCase(); pre.u = String(S.sTarget.u || 'UN').toUpperCase(); }
  const m = mx('Nova cotação', `<div id="cqBox">${cotFormHtml(pre)}</div><div class="row-actions" style="margin-top:12px"><div class="grow"></div><button class="btn" data-mx="close">Cancelar</button><button class="btn cotb" id="cqOk">${S.sTarget ? 'Salvar e vincular' : S.sSwap ? 'Salvar e trocar' : S.sJoin ? 'Salvar e juntar' : 'Salvar e inserir'}</button></div>`, true);
  m.querySelector('#cqOk').onclick = async () => { const nc = await cotSave(cotRead(m.querySelector('#cqBox')), null); if (!nc) return; mxClose(); await choose(nc.id); };
}

/* ---------- importar cotações do OrçaFascio (só COTAÇÃO / COT) ---------- */
const pnum = v => typeof v === 'number' ? v : parseNum(String(v == null ? '' : v).replace(/R\$\s*/, ''));
async function cotImport() {
  const f = await pickXlsx(); if (!f) return;
  let sheets; try { sheets = await readXlsFile(f); } catch (err) { return toast('Não consegui ler: ' + err.message); }
  const found = new Map(); let other = 0, head = null;
  for (const sh of sheets) {
    let C = null;
    for (const r of sh.rows) {
      if (!r) continue;
      if (!C) { const h = r.map(x => nrm(x)); const ic0 = h.indexOf('codigo'), id0 = h.findIndex(x => x.startsWith('descri')); if (ic0 >= 0 && id0 >= 0) { C = { c: ic0, d: id0, t: h.indexOf('tipo'), u: h.findIndex(x => x.startsWith('unid')), e: h.findIndex(x => x === 'estado' || x === 'uf' || x === 'local'), p: h.findIndex(x => x.startsWith('valor') && !x.includes('desonerado ') && x.includes('nao desonerado')), p2: h.findIndex(x => x.startsWith('valor')) }; if (C.p < 0) C.p = C.p2; head = true; } continue; }
      const code = cotKey(r[C.c]); if (!code) continue;
      if (!COT_RE.test(code)) { other++; continue; }
      const uf = C.e >= 0 ? String(r[C.e] || '').trim().toUpperCase() : 'RR';
      const o = { c: code, d: String(r[C.d] || '').trim(), tipo: C.t >= 0 ? String(r[C.t] || '').trim() : '', u: C.u >= 0 ? String(r[C.u] || '').trim() : 'UN', uf: uf || 'RR', mp: C.p >= 0 ? pnum(r[C.p]) || 0 : 0 };
      const cur = found.get(code); if (!cur || (o.uf === 'RR' && cur.uf !== 'RR')) found.set(code, o);
    }
  }
  if (!head) return toast('Não achei as colunas Código / Descrição / Valor nesta planilha. Use a lista de insumos exportada do OrçaFascio.', null, null, 10000);
  if (!found.size) return toast('Nenhuma COTAÇÃO / COT nesta planilha.');
  const ex = new Map(cotAll().map(c => [cotKey(c.c), c])); const nw = [], upd = [], same = [];
  for (const o of found.values()) { const c = ex.get(o.c); if (!c) nw.push(o); else if (Math.abs((+c.mp || 0) - o.mp) > 0.004 || c.d !== o.d || (c.uf || 'RR') !== o.uf) upd.push([c, o]); else same.push(o); }
  const nUf = [...found.values()].filter(o => o.uf !== 'RR').length, nSp = [...found.values()].filter(o => !o.mp).length;
  impShow('Importar cotações do OrçaFascio', `<div class="muted" style="margin-bottom:10px">${ic('file', 'vertical-align:-3px')} ${esc(f.name)} · entram só os códigos <b>COTAÇÃO</b> e <b>COT</b>; ${other.toLocaleString('pt-BR')} outra(s) linha(s) ignorada(s).</div>
    <div class="kv4"><div><small>Cotações no arquivo</small><b>${found.size.toLocaleString('pt-BR')}</b></div><div class="g"><small>Novas</small><b>${nw.length.toLocaleString('pt-BR')}</b></div><div><small>Atualizadas</small><b>${upd.length.toLocaleString('pt-BR')}</b></div><div><small>Iguais</small><b>${same.length.toLocaleString('pt-BR')}</b></div></div>
    <div class="muted" style="margin-top:10px">Preço de <b>Roraima</b> quando existe; ${nUf ? `<b>${nUf}</b> só têm preço de outro estado e ficam marcadas com a sigla. ` : ''}${nSp ? `<b>${nSp}</b> vêm sem preço (ficam como custo incompleto se usadas). ` : ''}Nas atualizadas o preço antigo fica no histórico. Nenhum orçamento muda sem você mandar.</div>
    ${upd.length ? `<div class="llist" style="margin-top:8px;max-height:160px">${upd.slice(0, 200).map(([c, o]) => `<div><b>${esc(o.c)}</b> · R$ ${brl(+c.mp || 0)} → <b>R$ ${brl(o.mp)}</b>${(c.uf || 'RR') !== o.uf ? ` · ${esc(o.uf)}` : ''}</div>`).join('')}${upd.length > 200 ? `<div class="muted">… e mais ${upd.length - 200}</div>` : ''}</div>` : ''}
    <div style="display:flex;gap:8px;margin-top:18px"><div class="grow"></div><button class="btn" data-ia="close0">Cancelar</button><button class="btn cotb" data-ia="cotGo">Importar ${(nw.length + upd.length).toLocaleString('pt-BR')} cotação(ões)</button></div>`);
  IA.close0 = () => impClose();
  IA.cotGo = async () => {
    busy(true, 'Gravando cotações…');
    try {
      await S.store.keepBackup('antes de importar cotações');
      let id = Math.max(0, ...S.base.comps.map(x => x.id)); const at = nowIso();
      for (const o of nw) S.base.comps.push(Object.assign({ id: ++id, b: COTB, imp: at, criado: at }, o));
      for (const [c, o] of upd) { const nc = Object.assign({}, c, o, { imp: at, edited: at }); if (Math.abs((+c.mp || 0) - o.mp) > 0.004) nc.hist = (c.hist || []).concat([{ at, p: +c.mp || 0 }]).slice(-20); S.base.comps[S.base.comps.indexOf(c)] = nc; }
      cotChanged();
      await commit([], [{ pid: 0, action: 'COTAÇÕES IMPORTADAS', details: `${f.name}: ${nw.length} novas, ${upd.length} atualizadas` }], { base: { comps: S.base.comps } });
    } catch (err) { busy(false); logErr(err, 'cotações'); return toast('Erro ao importar: ' + err.message); }
    busy(false); impClose(); toast(`${nw.length} cotação(ões) nova(s) e ${upd.length} atualizada(s).`);
    if (S.page === 'cot') renderCot();
    await cotCorrelate(true);
  };
}

/* ---------- ligar as cotações às composições próprias que já as usam (mesmo código) ---------- */
function cotCorrelatePlan() {
  /* liga só quando código E descrição são iguais; mesmo código com outra descrição = outra cotação (de outro dono, por exemplo) */
  const byLoose = new Map(); for (const c of cotAll()) { const k = cotLoose(c.c); if (!byLoose.has(k)) byLoose.set(k, []); byLoose.get(k).push(c); }
  const pickC = (code, desc) => { const L = byLoose.get(cotLoose(code)) || []; const dk = descKey(desc); return { c: L.find(c => descKey(c.d) === dk) || null, other: L[0] || null }; };
  const same = [], diff = [], other = [];
  for (const [id, ps] of Object.entries(S.base.parts)) (ps || []).forEach((p, i) => {
    if (p[0] !== 'INS' || p[2] === 'SINAPI') return; const m = pickC(p[1], p[3]);
    if (m.c) (Math.abs((+p[6] || 0) - (+m.c.mp || 0)) <= 0.004 ? same : diff).push({ id: +id, i, c: m.c, old: +p[6] || 0, pd: p[3] });
    else if (m.other) other.push({ id: +id, i, c: m.other, old: +p[6] || 0, pd: p[3] });
  });
  const wraps = [];
  for (const w of S.base.comps) {
    if (w.b === 'SINAPI' || isCot(w)) continue; const ps = S.base.parts[w.id] || [];
    let m = null;
    if (!ps.length) m = pickC(w.c, w.d); else if (ps.length === 1 && Math.abs((+ps[0][5] || 0) - 1) < 1e-9) m = pickC(ps[0][1], ps[0][3]);
    if (!m || !m.c) continue;
    const rows = S.budget.filter(r => !r.del && r.code === w.c && r.bank === w.b); if (rows.length) wraps.push({ w, c: m.c, rows });
  }
  return { same, diff, other, wraps };
}
async function cotCorrelate(afterImport) {
  const P = cotCorrelatePlan();
  if (!P.same.length && !P.diff.length && !P.wraps.length) { if (!afterImport) toast(`Nenhuma composição própria usa estas cotações com código e descrição iguais — nada a ligar.${P.other.length ? ` (${P.other.length} com mesmo código e outra descrição ficam como estão.)` : ''}`, null, null, 7000); return; }
  const nWr = P.wraps.reduce((a, x) => a + x.rows.length, 0), compsN = new Set(P.same.concat(P.diff).map(x => x.id)).size;
  const cn = id => { const w = S.eng.comps.get(id); return w ? w.c : '?'; };
  const row3 = (x, res) => `<tr><td>${esc(x.c.c)}</td><td>${esc(cn(x.id))}</td><td>${esc(x.pd || '')}</td><td>${esc(x.c.d)}</td><td class="r">${brl(x.old)}${res === 'o' ? ' · ' : ' → '}<b>${brl(+x.c.mp || 0)}</b></td></tr>`;
  impShow('Ligar cotações às composições', `<div class="muted" style="margin-bottom:10px">Só liga quando <b>código e descrição</b> são iguais. Ligada, a composição passa a buscar o preço na cotação: mudou a cotação, mudam as composições.</div>
   <div class="kv4"><div class="g"><small>Ligam (iguais)</small><b>${P.same.length}</b></div><div><small>Mesma peça, preço diferente</small><b>${P.diff.length}</b></div><div><small>Mesmo código, outra cotação</small><b>${P.other.length}</b></div><div><small>Composições “só 1 cotação”</small><b>${P.wraps.length}</b></div></div>
   ${P.diff.length ? `<div style="font-weight:600;margin-top:12px">Mesma peça, preço diferente</div><div class="llist" style="max-height:200px"><table class="ctbl"><tr><th>Código</th><th>Composição</th><th>Descrição na composição</th><th>Descrição da cotação</th><th class="r">Preço</th></tr>${P.diff.slice(0, 300).map(x => row3(x, 'd')).join('')}</table></div>
     <div class="ropts" style="margin-top:6px"><label><input type="radio" name="cdf" value="keep" checked><span><b>Manter o preço antigo</b> nelas (não ligar estas)</span></label><label><input type="radio" name="cdf" value="use"><span>Usar o preço da cotação nestas ${P.diff.length}</span></label></div>` : ''}
   ${P.other.length ? `<details style="margin-top:10px"><summary style="cursor:pointer"><b>${P.other.length}</b> com o mesmo código mas <b>outra descrição</b> — não serão ligadas (ver)</summary><div class="llist" style="max-height:200px"><table class="ctbl"><tr><th>Código</th><th>Composição</th><th>Descrição na composição</th><th>Descrição da cotação</th><th class="r">Preço</th></tr>${P.other.slice(0, 300).map(x => row3(x, 'o')).join('')}</table></div></details>` : ''}
   ${P.wraps.length ? `<label class="check" style="margin-top:10px"><input type="checkbox" id="cWr"><span>Passar os <b>${nWr}</b> item(ns) de orçamento que estão em composições “só 1 cotação” (${P.wraps.slice(0, 4).map(x => esc(x.w.c)).join(', ')}${P.wraps.length > 4 ? '…' : ''}) para a cotação direto</span></label>` : ''}
   <div class="muted" style="margin-top:10px">Itens importados do OrçaFascio com preço do arquivo continuam com o preço do arquivo. Antes de ligar o app guarda uma cópia automática.</div>
   <div style="display:flex;gap:8px;margin-top:18px"><div class="grow"></div><button class="btn" data-ia="close0">Agora não</button><button class="btn cotb" data-ia="corGo">Ligar ${P.same.length} iguais</button></div>`);
  IA.close0 = () => impClose();
  IA.corGo = async () => {
    const keep = ($('input[name="cdf"]:checked') || { value: 'keep' }).value !== 'use', wr = $('#cWr') && $('#cWr').checked;
    await S.store.keepBackup('antes de ligar cotações');
    let n = 0; for (const x of P.same.concat(keep ? [] : P.diff)) { const p = S.base.parts[x.id][x.i]; S.base.parts[x.id][x.i] = ['COMP', x.c.c, COTB, x.c.d, x.c.u || p[4], p[5], 0]; n++; }
    const rows = [], logs = [];
    if (wr) for (const x of P.wraps) for (const r of x.rows) { const nr = snap(r); nr.code = x.c.c; nr.bank = COTB; rows.push(nr); logs.push(L(r, 'VÍNCULO', `${x.w.c} → cotação ${x.c.c}`)); }
    if (rows.length) pushUndo('passar para cotação', rows.map(r => snap(row(r.id))));
    cotChanged();
    await commit(rows, [{ pid: 0, action: 'COTAÇÕES LIGADAS', details: `${n} insumo(s) de composição; ${rows.length} item(ns) passados para a cotação` }].concat(logs), { base: { parts: S.base.parts } });
    impClose(); toast(`${n} insumo(s) ligado(s) às cotações${rows.length ? ` · ${rows.length} item(ns) passados para a cotação` : ''}.`);
    if (S.page === 'cot') renderCot(); else if (S.page === 'orc') render();
  };
}

/* =================== REVISÃO ORÇAMENTÁRIA =================== */
const RV = { vin: ['Vínculo errado', 'A composição não é a mesma peça do item da lista', 'r'], pro: ['Propriedade errada', 'Mesma peça, característica diferente', 'w'], dis: ['Fora da disciplina', 'Composição ou item de outra disciplina ou rede', 'w'], prp: ['Proporção entre serviços', 'Quantidades que não batem entre si', 'b'], cot: ['Cotação vencida', 'Item com cotação fora da validade', 'w'] };
/* aplicação típica da composição (só quando o texto indica uma só) */
const APP_KW = [['CLI', /\b(dreno de ar condicionado|ar condicionado|split|evaporadora|condensadora|refrigerante|refnet)\b/], ['SAN', /\besgoto\b/], ['PLU', /\b(pluvial|calha|condutor vertical)\b/], ['HID', /\b(agua fria|agua quente|reservacao|alimentacao predial)\b/], ['ELE', /\b(eletroduto|disjuntor|quadro de distribuicao|tomada|interruptor|cabo de cobre flexivel|luminaria)\b/], ['INC', /\b(incendio|hidrante|sprinkler|extintor)\b/]];
const APP_OK = { HID: ['HID'], SAN: ['SAN'], PLU: ['PLU', 'SAN'], CLI: ['CLI', 'HID', 'SAN', 'ELE'], ELE: ['ELE'], INC: ['INC', 'HID'], GAS: ['GAS'] };
const appOf = txt => { const n = nrm(txt), hit = APP_KW.filter(([, re]) => re.test(n)).map(([k]) => k); return hit.length === 1 ? hit[0] : null; };
/* aviso de diâmetro só quando não há nenhum diâmetro em comum (descarta leituras como “1/2"” → 1 e 15) */
function dimNoise(w) {
  const m = /^Diâmetro: (.*) × (.*) mm$/.exec(w); if (!m) return false;
  const A = m[1].split(', ').map(Number).filter(x => x >= 10), B = m[2].split(', ').map(Number).filter(x => x >= 10);
  return !A.length || !B.length || A.some(x => B.includes(x));
}
const CONN = /\b(joelho|te|luva|curva|reducao|juncao|adaptador|uniao|bucha|cap|tampao|cotovelo)\b/;
function revRun() {
  const p = proj(); if (!p) return { list: [], at: nowIso(), n: 0 };
  const rows = projRows().filter(r => !r.del), td = todayIso(), F = new Map();
  const add = (k, key, o, r) => { const id = k + '|' + key; let f = F.get(id); if (!f) F.set(id, f = Object.assign({ k, key: id, rows: [] }, o)); if (r) f.rows.push(r); };
  const acked = (r, id) => (r.rvok || []).includes(id);
  for (const r of rows) {
    if (r.excl || !r.code) continue;
    const c = S.eng.comp(r.code, r.bank); if (!c) continue;
    const path = pathOf(r) || [], ctx = path.join(' '), orig = r.odesc || '';
    if (orig) {
      const ws = RLMatch.warnings(orig, c.d, ctx).filter(w => !dimNoise(w));
      /* “Tubos” (plural, do QiBuilder) × conexão: o comparador não pega, a revisão pega */
      if (!ws.some(w => w.startsWith('Tipo:'))) { const segs = String(orig).split(' — '), core = nrm(segs.length >= 3 ? segs.slice(1).join(' ') : orig), ta = RLMatch.signature(orig)[0] || (/\btubos?\b/.test(core) ? 'tubo' : null), tb = RLMatch.signature(c.d)[0]; if (ta && tb && ta !== tb && (ta === 'tubo' || tb === 'tubo')) ws.unshift(`Tipo: ${ta} × ${tb}`); }
      const typ = ws.filter(w => w.startsWith('Tipo:')), pr = ws.filter(w => !w.startsWith('Tipo:'));
      const uw = unitkey(r.u) !== unitkey(c.u) ? `Unidade: ${r.u} × ${c.u}` : '';
      if (typ.length) add('vin', mapKey(orig, r.u) + '|' + c.c + '|' + c.b, { t: typ.join(' · '), a: orig, b: c.d, comp: c, extra: uw }, r);
      else if (pr.length) add('pro', mapKey(orig, r.u) + '|' + c.c + '|' + c.b + '|' + pr.join(), { t: pr.join(' · '), a: orig, b: c.d, comp: c, extra: uw }, r);
    }
    const dk = discCanon(path[0] || ''), base = APP_OK[dk];
    if (base) {
      const ap = appOf(c.d), pl = isPluv(path);
      const okL = pl ? ['PLU', 'SAN'] : base;
      if (ap && !okL.includes(ap)) add('dis', dk + '|' + ap + '|' + c.c + '|' + c.b, { t: `${{ CLI: 'Climatização', SAN: 'Esgoto/sanitário', PLU: 'Pluvial', HID: 'Água fria/quente', ELE: 'Elétrica', INC: 'Incêndio' }[ap]} dentro de ${esc(path[0])}${pl ? ' (rede pluvial)' : ''}`, a: path.join(' › '), b: c.d, comp: c, la: 'Etapa' }, r);
      else if (orig && dk === 'SAN' && !pl && /\bpluvia/.test(nrm(orig))) add('dis', 'plu-in-san|' + mapKey(orig, r.u), { t: 'Item pluvial dentro do Sanitário — erro de projeto?', a: path.join(' › '), b: orig, la: 'Etapa', lb: 'Lista', move: true }, r);
    }
    if (isCot(c) && c.val && c.val < td) add('cot', c.c, { t: `Cotação ${c.c} vencida em ${brDate(c.val)}`, a: orig || r.d, b: `${c.c} · R$ ${brl(+c.mp)}${c.forn ? ' · ' + c.forn : ''}`, comp: c, lb: 'Cotação' }, r);
  }
  /* proporção entre serviços: por disciplina › pavimento (ou disciplina, sem pavimento) */
  const scopes = new Map();
  for (const r of rows) {
    const path = pathOf(r) || []; if (!path.length) continue;
    const sk = path.slice(0, Math.max(1, Math.min(2, path.length - 1))).join(' › ');
    let s = scopes.get(sk); if (!s) scopes.set(sk, s = { tube: new Map(), conn: new Map(), evap: 0, cond: 0, rid: [] });
    const txt = r.odesc || r.d || '', n = nrm(txt), sig = RLMatch.signature(txt), ds = [...(sig[1] || [])];
    s.rid.push(r.id);
    if (/\bevaporadora\b/.test(n)) s.evap += +r.qty || 0; if (/\bcondensadora\b/.test(n)) s.cond += +r.qty || 0;
    if (r.excl || !ds.length) continue;
    if (!/\b(pvc|cpvc|ppr)\b/.test(n) || /isolante|esponjoso|eletroduto|cabo/.test(n)) continue; /* só redes de PVC/CPVC/PPR (água, esgoto, dreno); cobre de refrigeração é brasado, sem conexões na lista */
    const isConn = CONN.test(n) || ['joelho', 'te', 'luva', 'curva', 'juncao', 'adaptador', 'bucha'].includes(sig[0]);
    if (!isConn && /\btubos?\b/.test(n)) ds.forEach(d => s.tube.set(d, (s.tube.get(d) || 0) + (+r.qty || 0)));
    else if (isConn) { const k = ds.slice().sort().join('×'); const o = s.conn.get(k) || { q: 0, ds }; o.q += +r.qty || 0; s.conn.set(k, o); }
  }
  for (const [sk, s] of scopes) {
    const anyRow = s.rid[0];
    for (const [d, q] of s.tube) if (q > 0 && ![...s.conn.values()].some(o => o.ds.includes(d))) add('prp', sk + '|tubo|' + d, { t: 'Tubo sem conexões', scope: sk, msg: `Tubo de <b>${d} mm: ${qfmt(r2(q))} m</b> · conexões de ${d} mm: <b>0</b>`, go: anyRow });
    for (const [k, o] of s.conn) if (o.q > 0 && !o.ds.some(d => s.tube.has(d))) add('prp', sk + '|con|' + k, { t: 'Conexão sem tubo do mesmo diâmetro', scope: sk, msg: `Conexões de <b>${o.ds.join(' × ')} mm: ${qfmt(r2(o.q))}</b> · tubo de ${o.ds.join(' ou ')} mm: <b>0</b>`, go: anyRow });
    if (s.evap > 0 && s.cond > 0 && Math.abs(s.evap - s.cond) > 1e-9) add('prp', sk + '|split', { t: 'Evaporadora × condensadora', scope: sk, msg: `Evaporadoras <b>${qfmt(s.evap)}</b> · condensadoras <b>${qfmt(s.cond)}</b> — no split se espera 1 para 1 (no VRF/VRV não).`, go: anyRow, okLabel: 'Está certo (VRF)' });
  }
  const pk = new Set(p.rvok || []);
  const list = [...F.values()].filter(f => f.k === 'prp' ? !pk.has(f.key) : f.rows.some(r => !acked(r, f.key)));
  list.forEach(f => { if (f.rows.length) f.rows = f.rows.filter(r => !acked(r, f.key)); });
  return { list, at: nowIso(), n: rows.length };
}
let RVS = null, rvF = null;
function openRev() { if (!proj()) return toast('Abra um orçamento primeiro.'); RVS = revRun(); rvF = null; go('rev'); }
function renderRev() {
  if (!RVS) RVS = revRun(); const p = proj(), L0 = RVS.list;
  const cnt = k => L0.filter(f => f.k === k).length, itn = k => L0.filter(f => f.k === k).reduce((a, f) => a + f.rows.length, 0);
  const ks = Object.keys(RV).filter(k => k !== 'cot' || cnt('cot'));
  const loc = f => f.rows.map(r => { const it = S.built.index.get(r.id); return `<span data-rgo="${r.id}" class="rlk">${it ? it.n : '?'} ${esc((pathOf(r) || []).slice(1).join(' › '))} (${qfmt(r.qty)} ${esc(r.u)})</span>`; }).join(' · ');
  const one = f => {
    const n = f.rows.length, ids = f.rows.map(r => r.id).join(',');
    const head = `<div class="top"><span class="tag ${RV[f.k][2] === 'r' ? 'rv' : RV[f.k][2] === 'b' ? 'c' : 'w'}">${esc(f.t)}</span><span class="it">${f.k === 'prp' ? esc(f.scope) : `${n} item(ns)${f.rows[0] ? ' · ' + esc((pathOf(f.rows[0]) || [])[0] || '') : ''}`}</span></div>`;
    const body = f.k === 'prp' ? `<div class="grp">${f.msg}</div>` : `<div class="cmp"><span class="k">${f.la || 'Lista'}</span><span>${esc(f.a)}</span><span class="k">${f.lb || 'Composição'}</span><span>${f.comp && !f.lb ? esc(f.comp.c) + ' · ' : ''}${esc(f.b)}</span></div>${f.extra ? `<div class="grp">Também: ${esc(f.extra)}</div>` : ''}${n ? `<div class="grp"><a data-rloc>ver onde ▾</a></div><div class="locs">${loc(f)}</div>` : ''}`;
    const acts = f.k === 'prp' ? `<button class="btn sm" data-rgo="${f.go}">Ir à etapa</button><button class="btn sm ghost" data-rok="${esc(f.key)}">${f.okLabel || 'Está certo'}</button>`
      : `${f.move ? `<button class="btn sm pri" data-rmv="${ids}">Mover para etapa…</button>` : `<button class="btn sm pri" data-rsw="${ids}">⇄ Trocar${n > 1 ? ` os ${n}` : ''}…</button>`}<button class="btn sm" data-rgo="${f.rows[0].id}">Ir ao item</button><button class="btn sm ghost" data-rok="${esc(f.key)}">Está certo</button>`;
    return `<div class="rvf">${'<div>' + head + body + '</div>'}<div class="acts">${acts}</div></div>`;
  };
  $('#pg-rev').innerHTML = `<div class="rvhd"><div><h2 style="margin:0">Revisão orçamentária</h2><div class="muted">${esc(p ? p.name : '')} · ${RVS.n.toLocaleString('pt-BR')} itens conferidos · revisado em ${dmy(RVS.at)}</div></div><div class="grow"></div>
     <button class="btn" data-rv="back">← Voltar ao orçamento</button><button class="btn" data-rv="again">↻ Revisar de novo</button><button class="btn" data-rv="xls">Salvar relatório (Excel)</button></div>
    <div class="muted" style="margin:4px 0 12px">Reconfere <b>todos</b> os itens vinculados — inclusive os vinculados por regra, pela memória e os já aprovados. A Verificação do topo continua para os avisos do dia a dia.</div>
    <div class="rvcards">${ks.map(k => `<div class="rvcard ${RV[k][2]} ${rvF === k ? 'on' : ''}" data-rvc="${k}"><div class="n">${cnt(k)}</div><div class="t">${RV[k][0]}</div><div class="d">${k === 'prp' ? 'achados' : itn(k) + ' item(ns)'} · ${RV[k][1]}</div></div>`).join('')}</div>
    ${L0.length ? ks.filter(k => cnt(k) && (!rvF || rvF === k)).map(k => `<div class="rvsec"><h3><span class="tag ${RV[k][2] === 'r' ? 'rv' : RV[k][2] === 'b' ? 'c' : 'w'}">${RV[k][0]}</span> ${RV[k][1]}<span class="c">${cnt(k)} achado(s)</span></h3>${L0.filter(f => f.k === k).map(one).join('')}</div>`).join('') : `<div class="pcard" style="text-align:center;padding:30px">${ic('check')} Nenhuma incongruência encontrada.</div>`}
    <div class="muted" style="margin:8px 2px 30px">“Está certo” fica guardado no orçamento: o achado não volta na próxima revisão. “Trocar” troca a composição de todos de uma vez — cada item no seu lugar, mesma quantidade — e dá para desfazer.</div>`;
}
$('#pg-rev').addEventListener('click', async e => {
  const t = e.target; const a = t.closest('[data-rv]');
  if (a) { const v = a.dataset.rv; if (v === 'back') go('orc'); if (v === 'again') { RVS = revRun(); renderRev(); toast('Revisão refeita.'); } if (v === 'xls') revXls(); return; }
  const cd = t.closest('[data-rvc]'); if (cd) { rvF = rvF === cd.dataset.rvc ? null : cd.dataset.rvc; renderRev(); return; }
  if (t.closest('[data-rloc]')) { t.closest('.rvf').classList.toggle('open'); return; }
  const g = t.closest('[data-rgo]'); if (g) { revGo(+g.dataset.rgo); return; }
  const sw = t.closest('[data-rsw]'); if (sw) { const ids = sw.dataset.rsw.split(',').map(Number); go('orc'); S.sel = null; S.sSwap = ids; S.revBack = true; openSearch(); const r0 = row(ids[0]); if (r0) { S.sQ = r0.odesc || r0.d; const i = $('#sIn'); if (i) { i.value = S.sQ; drawSearch(); } } return; }
  const mv = t.closest('[data-rmv]'); if (mv) { const ids = mv.dataset.rmv.split(',').map(Number); go('orc'); await moveToGroup(ids); return; }
  const ok = t.closest('[data-rok]'); if (ok) {
    const key = ok.dataset.rok, f = RVS.list.find(x => x.key === key); if (!f) return;
    if (f.k === 'prp') { const p = proj(); p.rvok = (p.rvok || []).concat([key]); await commit([], [{ pid: p.id, action: 'REVISÃO', details: 'Está certo: ' + f.t + ' · ' + f.scope }], { projects: [p] }); }
    else { const rows = f.rows.map(r => { const nr = snap(r); nr.rvok = (r.rvok || []).concat([key]); return nr; }); await commit(rows, [{ pid: S.pid, action: 'REVISÃO', details: `Está certo: ${f.t} (${rows.length} item(ns))` }]); }
    RVS.list = RVS.list.filter(x => x.key !== key); renderRev(); toast('Marcado como certo — não volta na próxima revisão.');
  }
});
function revGo(id) {
  go('orc'); S.dMode = 'item'; S.sel = id; const it = S.built && S.built.index.get(id);
  if (it) { revealItem(it); if (S.foco.size && !S.foco.has(topKey(it.parent))) S.foco.add(topKey(it.parent)); }
  S.filt = 'all'; render(); const tr = document.querySelector(`#tb tr[data-id="${id}"]`); tr && tr.scrollIntoView({ block: 'center' });
}
async function revXls() {
  const p = proj(); const head = ['Tipo', 'Achado', 'Itens', 'Onde', 'Lista / etapa', 'Composição'];
  const data = [head].concat(RVS.list.map(f => [RV[f.k][0], String(f.t).replace(/<[^>]+>/g, ''), f.k === 'prp' ? '' : f.rows.length, f.k === 'prp' ? f.scope : f.rows.map(r => { const it = S.built.index.get(r.id); return it ? it.n : ''; }).join(', '), f.k === 'prp' ? String(f.msg).replace(/<[^>]+>/g, '') : f.a, f.k === 'prp' ? '' : ((f.comp ? f.comp.c + ' · ' : '') + f.b)]));
  const sh = { name: 'Revisão', rows: data.map((r, i) => r.map(v => ({ v, s: i === 0 ? 1 : 0 }))), cols: [22, 44, 8, 30, 60, 70] };
  try {
    const blob = await RLXlsx.writeXlsx([sh]); const f = new File([blob], `Revisao - ${p.name.replace(/[\\/:*?"<>|]+/g, ' ').slice(0, 70).trim()}_${stamp()}.xlsx`, { type: blob.type });
    if (S.dir && await saveToDir(f)) toast(`Relatório salvo na pasta “${S.dir.name}”: ${f.name}`); else { download(f); toast(`Relatório salvo em Downloads: ${f.name}`); }
  } catch (err) { logErr(err, 'revisão xlsx'); toast('Erro ao gerar: ' + err.message); }
}

/* =================== USUÁRIOS (só o administrador) =================== */
function renderAuthCard() {
  const box = $('#authCard'); if (!box) return;
  const me = RLAuth.me(), act = RLAuth.active();
  const pend = LSget('rl-acesso-pend');
  if (pend && act && JSON.stringify(pend.users) === JSON.stringify(RLAuth.users())) RLAuth.clearDraft();
  const D = RLAuth.draft(), dirty = RLAuth.pendingDiff() || (!act && D.users.length);
  if (act && me && me.r !== 'adm') { box.innerHTML = `<h3>Acesso</h3><div class="row-actions"><span>Conectado como <b>${esc(me.n)}</b> (${esc(me.u)})</span><div class="grow"></div><button class="btn" data-au="out">Sair</button></div><div class="muted">Só o administrador cria usuários e troca senhas.</div>`; return; }
  if (!act && !D.users.length) { box.innerHTML = `<h3>Acesso e usuários</h3><div class="muted">Login desligado: o app abre direto. Ao ativar, você vira o administrador — o único que cria, bloqueia e exclui usuários e define senhas.</div><div class="row-actions"><button class="btn pri" data-au="on">Ativar login…</button></div>`; return; }
  const us = D.users;
  box.innerHTML = `<h3>Acesso e usuários ${act ? '' : '<span class="tag w">ainda não publicado</span>'}</h3>
   <div class="muted">Você (administrador) entra também sem internet. Os demais só entram com internet; a sessão deles dura 8 horas. Bloqueado ou excluído sai do app em até 5 minutos depois de publicado.</div>
   <div class="row-actions" style="margin-top:8px"><button class="btn pri" data-au="new">+ Novo usuário</button><div class="grow"></div>${me ? `<span class="muted">Conectado: <b>${esc(me.n)}</b></span><button class="btn" data-au="out">Sair</button>` : ''}</div>
   <div class="ulist">${us.map((u, i) => `<div class="urow ${u.st === 'bloqueado' ? 'blk' : ''}"><div class="nm"><b>${esc(u.n)}</b><small>${esc(u.u)} · ${u.r === 'adm' ? 'Administrador' : 'Usuário'} · ${u.st === 'bloqueado' ? 'bloqueado' : 'ativo'}${u.criado ? ' · desde ' + brDate(u.criado) : ''}</small></div>
     <button class="btn sm" data-au="pw" data-i="${i}">${u.r === 'adm' ? 'Trocar minha senha' : 'Nova senha'}</button>${u.r === 'adm' ? '' : `<button class="btn sm" data-au="blk" data-i="${i}">${u.st === 'bloqueado' ? 'Desbloquear' : 'Bloquear'}</button><button class="btn sm red" data-au="del" data-i="${i}">Excluir</button>`}</div>`).join('')}</div>
   ${dirty ? `<div class="pendbar">${ic('alert')}<div style="flex:1"><b>Mudanças ainda não valem.</b> Baixe o <b>acesso.js</b> e suba no GitHub (Add file › Upload files, substituindo o antigo). Só depois disso valem para todos.</div><button class="btn sm pri" data-au="dl">Baixar acesso.js</button><button class="btn sm" data-au="undo">Descartar</button></div>` : ''}
   <div class="muted" style="margin-top:8px;font-size:11.5px">Limite honesto: com o app no GitHub público, isto é um cadeado contra uso não autorizado comum. Não impede alguém com conhecimento técnico, e não consegue exigir a rede da Ribeiro.</div>`;
}
const LSget = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (_) { return null; } };
function pwDlg(title, withUser) {
  return new Promise(res => {
    const m = mx(title, `${withUser ? `<div class="fld"><small>Nome</small><input id="auN" autocomplete="off"></div><div class="fld"><small>Usuário (para entrar)</small><input id="auU2" autocapitalize="none" autocomplete="off" placeholder="ex.: yuri"></div>` : ''}
      <div class="fld"><small>Senha (mínimo 6)</small><input id="auP1" type="password" autocomplete="new-password"></div><div class="fld"><small>Repita a senha</small><input id="auP2" type="password" autocomplete="new-password"></div>
      <div class="row-actions" style="margin-top:12px"><div class="grow"></div><button class="btn" data-mx="close">Cancelar</button><button class="btn pri" id="auOk">Salvar</button></div>`);
    let done = false; const fin = v => { if (done) return; done = true; mxClose(); res(v); };
    m.querySelector('#auOk').onclick = () => {
      const p1 = m.querySelector('#auP1').value, p2 = m.querySelector('#auP2').value;
      const u = withUser ? RLAuth.norm(m.querySelector('#auU2').value) : '', n = withUser ? m.querySelector('#auN').value.trim() : '';
      if (withUser && (!u || !/^[a-z0-9._-]+$/.test(u))) return toast('Usuário: só letras sem acento, números, ponto, traço.');
      if (p1.length < 6) return toast('Senha com pelo menos 6 caracteres.'); if (p1 !== p2) return toast('As duas senhas não são iguais.');
      fin({ u, n: n || u, p: p1 });
    };
    const obs = new MutationObserver(() => { if (!document.body.contains(m)) { obs.disconnect(); fin(null); } }); obs.observe(document.body, { childList: true });
  });
}
$('#authCard') && $('#authCard').addEventListener('click', async e => {
  const b = e.target.closest('[data-au]'); if (!b) return; const a = b.dataset.au, i = +b.dataset.i, D = RLAuth.draft();
  if (a === 'out') { if (await confirmBox('Sair', 'Fechar a sessão neste aparelho? Os dados continuam salvos aqui.', 'Sair')) RLAuth.logout(); return; }
  if (a === 'on') { const v = await pwDlg('Ativar login — criar o administrador', true); if (!v) return; D.users = [await RLAuth.makeUser(v.u, v.n, v.p, 'adm')]; RLAuth.saveDraft(D); renderAuthCard(); toast('Administrador criado. Agora baixe o acesso.js e suba no GitHub para ligar o login.', null, null, 8000); return; }
  if (a === 'new') { const v = await pwDlg('Novo usuário', true); if (!v) return; if (D.users.some(x => x.u === v.u)) return toast('Já existe esse usuário.'); D.users.push(await RLAuth.makeUser(v.u, v.n, v.p, 'us')); RLAuth.saveDraft(D); renderAuthCard(); return; }
  if (a === 'pw') { const v = await pwDlg(`Nova senha — ${esc(D.users[i].n)}`, false); if (!v) return; await RLAuth.setPw(D.users[i], v.p); RLAuth.saveDraft(D); renderAuthCard(); toast('Senha trocada. Vale depois de subir o acesso.js.'); return; }
  if (a === 'blk') { D.users[i].st = D.users[i].st === 'bloqueado' ? 'ativo' : 'bloqueado'; RLAuth.saveDraft(D); renderAuthCard(); return; }
  if (a === 'del') { if (!(await confirmBox('Excluir usuário', `Excluir <b>${esc(D.users[i].n)}</b> (${esc(D.users[i].u)})?`, 'Excluir'))) return; D.users.splice(i, 1); RLAuth.saveDraft(D); renderAuthCard(); return; }
  if (a === 'undo') { RLAuth.clearDraft(); renderAuthCard(); return; }
  if (a === 'dl') { const f = new File([RLAuth.fileText(D)], 'acesso.js', { type: 'text/javascript' }); download(f); toast('acesso.js baixado. Suba no GitHub substituindo o antigo.', null, null, 8000); }
});
document.addEventListener('click', e => { const o = e.target.closest('[data-opencot]'); if (o) { cSel = +o.dataset.opencot; cNew = false; go('cot'); } });

/* =================== 1.0.9 — SUBIR / DESCER UM NÍVEL DA ETAPA =================== */
async function levelMove(key, dir) {
  const parts = key.split(KSEP), name = parts[parts.length - 1], parentKey = parts.slice(0, -1).join(KSEP);
  let to, prev = null;
  if (dir < 0) { if (parts.length < 2) return toast('Já está no 1º nível.'); to = parts.slice(0, -2).concat([name]).join(KSEP); }
  else {
    const sib = siblingsOf(key), i = sib.findIndex(g => g.key === key); prev = sib[i - 1];
    if (!prev) return toast('Não há etapa acima no mesmo nível.');
    if (S.built.flat.some(x => x.kind === 'i' && x.parent === prev.key)) return toast(`“${prev.d}” tem itens soltos; mova-os para uma subetapa antes.`);
    to = prev.key + KSEP + name;
  }
  if (S.built.index.get(to)) return toast('Já existe uma etapa com esse nome lá.');
  const oldP = JSON.parse(JSON.stringify(proj()));
  const rs = projRows().filter(r => !r.del && underKey(r, key)), olds = rs.map(snap);
  const rows = rs.map(r => { const nr = snap(r); setPath(nr, remapKey(keyOfPath(pathOf(r)), key, to).split(KSEP)); return nr; });
  const p = Object.assign({}, proj());
  if (dir < 0) ensureGord(p, parentKey); else p.gord = Object.assign({}, p.gord || {});
  const go2 = {}; Object.entries(p.gord || {}).forEach(([k, v]) => go2[remapKey(k, key, to)] = v); p.gord = go2;
  p.gord[to] = dir < 0 ? (p.gord[parentKey] || 0) + 5 : 1e9;
  p.egroups = (p.egroups || []).map(e => remapKey(keyOfPath(e), key, to).split(KSEP));
  remapEtapaData(p, key, to, false);
  if (S.foco.has(key)) { S.foco.delete(key); S.foco.add(to); saveFoco(); }
  await commit(rows, [{ pid: p.id, action: 'ETAPA', details: `${dir < 0 ? 'subiu' : 'desceu'} um nível: ${name}` }], { projects: [p] }); S.projects[S.projects.findIndex(x => x.id === p.id)] = p;
  to.split(KSEP).forEach((_, i, a) => S.closed.delete(a.slice(0, i + 1).join(KSEP)));
  if (dir > 0 && S.lvl < 99 && to.split(KSEP).length > S.lvl) S.lvl = Math.min(99, to.split(KSEP).length);
  S.usage = null; render();
  const undoIt = async () => { await commit(olds, [{ pid: oldP.id, action: 'ETAPA', details: 'nível desfeito: ' + name }], { projects: [oldP] }); S.projects[S.projects.findIndex(x => x.id === oldP.id)] = oldP; S.usage = null; render(); toast('Desfeito.'); };
  if (dir < 0) {
    const pp = proj(), restRows = projRows().some(r => !r.del && underKey(r, parentKey));
    const restG = (pp.egroups || []).some(e => { const k = keyOfPath(e); return k !== parentKey && k.startsWith(parentKey + KSEP); });
    const pName = parentKey.split(KSEP).slice(-1)[0], inEg = (pp.egroups || []).some(e => keyOfPath(e) === parentKey);
    if (!restRows && !restG) {
      const del = !inEg || await confirmBox('Etapa ficou vazia', `“<b>${esc(pName)}</b>” ficou sem nada dentro. Excluir? Assim “<b>${esc(name)}</b>” fica com o número dela.`, 'Excluir a vazia');
      if (del) { const p2 = Object.assign({}, pp); p2.gord = Object.assign({}, p2.gord); p2.gord[to] = p2.gord[parentKey] != null ? p2.gord[parentKey] : p2.gord[to]; delete p2.gord[parentKey]; p2.egroups = (p2.egroups || []).filter(e => keyOfPath(e) !== parentKey); dropEtapaData(p2, parentKey); await saveProj(p2); render(); }
      toast(`“${name}” subiu um nível${del && inEg ? ` e “${pName}” (vazia) foi excluída` : ''}.`, 'Desfazer', undoIt, 7000); return;
    }
    toast(`“${name}” subiu um nível — agora logo depois de “${pName}”.`, 'Desfazer', undoIt, 7000);
  } else toast(`“${name}” desceu um nível — agora dentro de “${prev.d}”.`, 'Desfazer', undoIt, 7000);
}

/* =================== 1.0.9 — CONFERIDO (check manual nas etapas) =================== */
function confSig(key) {
  let h = 5381; const rs = projRows().filter(r => !r.del && underKey(r, key)).sort((a, b) => a.id - b.id);
  for (const r of rs) { const t = `${r.id}|${r.code}|${r.bank}|${r.qty}|${r.excl ? 1 : 0}|${keyOfPath(pathOf(r))};`; for (let i = 0; i < t.length; i++) h = ((h << 5) + h + t.charCodeAt(i)) | 0; }
  return rs.length + ':' + (h >>> 0).toString(36);
}
function confKids(key) {
  const B = S.built; if (!B) return []; if (!B._kids) { B._kids = new Map(); for (const x of B.flat) if (x.kind === 'g') { const pk = x.key.split(KSEP).slice(0, -1).join(KSEP); if (!B._kids.has(pk)) B._kids.set(pk, []); B._kids.get(pk).push(x.key); } }
  return B._kids.get(key) || [];
}
function confState(key, memo) {
  memo = memo || S._cs || (S._cs = new Map()); if (memo.has(key)) return memo.get(key);
  const p = proj(), e = p && p.conf && p.conf[key], ks = confKids(key).map(k => confState(k, memo));
  let s = 'off';
  if (e && e.sig !== confSig(key)) s = 'chg';
  else if (ks.includes('chg')) s = 'chg';
  else if (e && ks.every(k => k === 'on')) s = 'on';
  else if (e || ks.some(k => k !== 'off')) s = 'part';
  memo.set(key, s); return s;
}
function confBox(key) { const s = confState(key); return `<span class="cbk ${s}" data-ck="${esc(key)}" title="${s === 'on' ? 'Conferido' + confWho(key) + ' — toque para desmarcar' : s === 'chg' ? 'Mudou depois de conferido — toque para conferir de novo' : 'Marcar como conferido (manual)'}">${s === 'on' ? '✓' : s === 'part' ? '–' : s === 'chg' ? '!' : ''}</span>`; }
function confWho(key) { const p = proj(), e = p && p.conf && p.conf[key]; return e ? ` por ${e.by || '—'} em ${dmy(e.at)}` : ''; }
function confTop() { const B = S.built; if (!B) return { ok: 0, n: 0, chg: false }; const tops = B.tops.map(t => t.key); const st = tops.map(k => confState(k)); return { ok: st.filter(s => s === 'on').length, n: tops.length, chg: st.includes('chg') }; }
async function confToggle(key) {
  const s = confState(key), p = Object.assign({}, proj()); p.conf = Object.assign({}, p.conf || {});
  const all = [key]; for (let i = 0; i < all.length; i++) all.push(...confKids(all[i]));
  if (s === 'on') { all.forEach(k => delete p.conf[k]); const parts = key.split(KSEP); for (let i = parts.length - 1; i > 0; i--) delete p.conf[parts.slice(0, i).join(KSEP)]; }
  else { const by = RLAuth.me() ? RLAuth.me().n : '', at = nowIso(); all.forEach(k => p.conf[k] = { by, at, sig: confSig(k) }); }
  S._cs = null; await saveProj(p, [{ pid: p.id, action: 'CONFERIDO', details: `${s === 'on' ? 'desmarcado' : 'marcado'}: ${key.split(KSEP).join(' / ')}` }]); render();
}
document.addEventListener('click', e => { const b = e.target.closest('[data-ck]'); if (!b || !b.closest('#tb')) return; e.preventDefault(); e.stopPropagation(); confToggle(b.dataset.ck); }, true);

/* conferido no cartão da tela inicial */
function confHome(p) {
  if (!p.conf || !Object.keys(p.conf).length) return '';
  const B = buildFor(p), tops = B.tops.map(t => t.key); if (!tops.length) return '';
  const rs = S.budget.filter(r => r.pid === p.id && !r.del);
  const sig = key => { let h = 5381; const L = rs.filter(r => { const k = keyOfPath(pathOf(r)); return k === key || k.startsWith(key + KSEP); }).sort((a, b) => a.id - b.id); for (const r of L) { const t = `${r.id}|${r.code}|${r.bank}|${r.qty}|${r.excl ? 1 : 0}|${keyOfPath(pathOf(r))};`; for (let i = 0; i < t.length; i++) h = ((h << 5) + h + t.charCodeAt(i)) | 0; } return L.length + ':' + (h >>> 0).toString(36); };
  let ok = 0, chg = false; for (const k of tops) { const e = p.conf[k]; if (e) { if (e.sig === sig(k)) ok++; else chg = true; } }
  return ok === tops.length ? `<span class="tag ok" style="margin:6px 0 0 4px">✓ Conferido</span>` : `<span class="tag g" style="margin:6px 0 0 4px">Conferido ${ok} de ${tops.length}${chg ? ' · mudou' : ''}</span>`;
}

/* ================= 1.0.12 — exportar / importar base própria e cotações (para novos usuários) ================= */
const BASE_KIND = 'base-propria';
function ownComps() { return S.base.comps.filter(c => c.b !== 'SINAPI'); }
async function baseExportDlg() {
  if (!S.eng) return toast('Importe primeiro o arquivo de dados.');
  const own = ownComps(), nP = own.filter(c => c.b !== 'COTAÇÃO').length, nQ = own.length - nP;
  const nM = Object.keys(S.mappings || {}).length, nR = (S.rules && S.rules.disc || []).length;
  const ref = (S.info && S.info.counts && S.info.counts.sinapiRef) || '';
  const opt = (id, on, dis, t, d, n) => `<label class="bxo"><input type="checkbox" id="${id}" ${on ? 'checked' : ''} ${dis ? 'disabled' : ''}><span><b>${t}</b><small>${d}</small></span><span class="n">${n}</span></label>`;
  impShow('Exportar base própria e cotações', `<div class="muted" style="margin-bottom:8px">Gera um arquivo .rlo para mandar a outra pessoa. Vai tudo o que está na sua base agora: o que veio do TUDO e o que você trouxe por avulsa ao longo do tempo. <b>Nenhum orçamento vai junto.</b></div>
    ${opt('bxP', 1, 1, 'Composições próprias', 'com abertura (insumos e auxiliares), código e descrição exatos do OrçaFascio', nP.toLocaleString('pt-BR'))}
    ${opt('bxQ', 1, 0, 'Cotações', 'preço, fornecedor, data, validade e histórico', nQ.toLocaleString('pt-BR'))}
    ${opt('bxR', 1, 0, 'Regras de vínculo', 'climatização, exaustão, incêndio etc.', nR + ' disciplina(s)')}
    ${opt('bxM', 1, 0, 'Memória de vínculos', 'item da lista → composição que você já escolheu. Ajuda o outro a vincular igual a você.', nM.toLocaleString('pt-BR'))}
    ${opt('bxS', 0, 0, 'Base SINAPI', 'marque se a pessoa vai instalar o app do zero. Deixa o arquivo maior.', esc(ref || 'incluída'))}
    <div style="display:flex;gap:8px;margin-top:14px;align-items:center"><div class="grow"></div><button class="btn" data-ia="cancel">Cancelar</button><button class="btn pri" data-ia="bxGo">Exportar</button></div>`);
  IA.cancel = impClose;
  IA.bxGo = async () => {
    const q = $('#bxQ').checked, rl = $('#bxR').checked, mm = $('#bxM').checked, sn = $('#bxS').checked;
    busy(true, 'Gerando arquivo…');
    try {
      const comps = own.filter(c => q || c.b !== 'COTAÇÃO'), ids = new Set(comps.map(c => c.id)), parts = {};
      for (const c of comps) if (S.base.parts[c.id]) parts[c.id] = S.base.parts[c.id];
      const data = { app: 'RL Orcamentos', kind: BASE_KIND, schema: RLStore.SCHEMA, exportedAt: nowIso(), by: (RLAuth.me() || {}).n || '', comps, parts };
      if (rl) data.rules = S.rules;
      if (mm) data.mappings = Object.entries(S.mappings || {}).map(([k, v]) => { const c = S.eng.comps.get(v); return c ? [k, c.c, c.b, v] : null; }).filter(x => x && (x[2] === 'SINAPI' || ids.has(x[3])));
      if (sn) { const sc = S.base.comps.filter(c => c.b === 'SINAPI'), sp = {}; for (const c of sc) if (S.base.parts[c.id]) sp[c.id] = S.base.parts[c.id]; data.sinapi = { comps: sc, parts: sp, ins: S.base.sinapi, info: S.info || null }; }
      const blob = await RLStore.gzipBlob(data); const f = new File([blob], `RL-Orcamentos-base_${stamp()}.rlo`, { type: 'application/octet-stream' });
      busy(false); impClose();
      if (S.dir && await saveToDir(f)) toast(`Base salva na pasta “${S.dir.name}”: ${f.name}`, null, null, 10000); else { download(f); toast(`Base salva em Downloads: ${f.name} (${(f.size / 1024 / 1024).toFixed(1).replace('.', ',')} MB)`, null, null, 10000); }
    } catch (err) { busy(false); logErr(err, 'exportar base'); toast('Erro: ' + err.message, null, null, 12000); }
  };
}
const compSig = (c, parts) => JSON.stringify([String(c.d || ''), String(c.u || ''), c.b === 'COTAÇÃO' || !(parts || []).length ? +(+c.mp || 0).toFixed(4) : 0, c.c0 || '', c.d0 || '', (parts || []).map(p => [p[0], p[1], p[2], +(+p[5] || 0).toFixed(6), p[2] === 'SINAPI' ? 0 : +(+p[6] || 0).toFixed(4)])]);
function localComp(c) { if (c.b === 'COTAÇÃO') return S.base.comps.find(x => x.b === 'COTAÇÃO' && x.c === c.c) || null; const e = S.eng.comp(c.c, c.b); return e && e.b !== 'SINAPI' ? e : null; }
function basePlan(data) {
  const neu = [], dif = [], same = [];
  for (const c of data.comps || []) { const ex = localComp(c), pf = (data.parts || {})[c.id] || []; if (!ex) neu.push({ c, parts: pf }); else if (compSig(ex, S.base.parts[ex.id]) !== compSig(c, pf)) dif.push({ c, ex, parts: pf }); else same.push(ex); }
  return { neu, dif, same };
}
/* aparelho novo (sem dados): o arquivo com SINAPI vira o primeiro arquivo do app */
async function baseImportFresh(data) {
  if (!data.sinapi) return toast('Este arquivo não traz a base SINAPI. Para instalar do zero, peça o arquivo com “Base SINAPI” marcada.', null, null, 15000);
  const comps = data.sinapi.comps.concat(data.comps), parts = Object.assign({}, data.sinapi.parts, data.parts), mappings = {};
  for (const [k, , , id] of data.mappings || []) mappings[k] = id;
  const info = data.sinapi.info || {};
  busy(true, 'Importando…');
  await S.store.importAll({ app: 'RL Orcamentos', schema: data.schema, exportedAt: data.exportedAt, source: 'base de ' + (data.by || 'outro aparelho'), counts: info.counts, base: { comps, parts, sinapi: data.sinapi.ins || {} }, projects: [], budget: [], changes: [], mappings, sugg: {} }, t => busy(true, t));
  if (data.rules) await S.store.setMeta('rules', data.rules);
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
  await loadData(); busy(false); toast('Base importada. Já pode criar orçamentos.', null, null, 10000); go('home');
}
async function baseImportDlg(data, fname) {
  if (!S.eng) return baseImportFresh(data);
  const P = basePlan(data), nQ = (data.comps || []).filter(c => c.b === 'COTAÇÃO' && !localComp(c)).length;
  const L2 = (arr, f) => arr.slice(0, 200).map(f).join('') + (arr.length > 200 ? `<div class="muted">… e mais ${arr.length - 200}</div>` : '');
  impShow('Importar base própria e cotações', `<div class="muted" style="margin-bottom:8px">${ic('file', 'vertical-align:-3px')} ${esc(fname || '')} · enviado${data.by ? ' por ' + esc(data.by) : ''} em ${dmy(data.exportedAt)}</div>
    <div class="kv4"><div class="g"><small>Novas</small><b>${(P.neu.length - nQ).toLocaleString('pt-BR')}</b></div><div><small>Diferentes</small><b>${P.dif.length.toLocaleString('pt-BR')}</b></div><div><small>Iguais</small><b>${P.same.length.toLocaleString('pt-BR')}</b></div><div><small>Cotações novas</small><b>${nQ}</b></div></div>
    ${P.dif.length ? `<div style="font-weight:600;margin-top:10px">Composições que já existem aqui e estão diferentes no arquivo (${P.dif.length})</div>
    <div class="ropts"><label><input type="radio" name="bxd" value="file" checked><span><b>O arquivo vence</b> <span class="muted">— a base fica igual à de quem mandou</span></span></label><label><input type="radio" name="bxd" value="keep"><span><b>Manter as minhas</b> <span class="muted">— só entram as novas</span></span></label></div>
    <details><summary class="muted">Ver as diferentes</summary>${L2(P.dif, x => `<div class="bl"><b>${esc(x.c.c)}</b> ${esc(String(x.c.d).slice(0, 110))}</div>`)}</details>` : ''}
    ${data.rules ? `<div style="font-weight:600;margin-top:10px">Regras de vínculo</div><div class="ropts"><label><input type="radio" name="bxr" value="file" checked><span><b>Usar as do arquivo</b></span></label><label><input type="radio" name="bxr" value="keep"><span><b>Manter as minhas</b></span></label></div>` : ''}
    ${data.mappings ? `<div class="muted" style="margin-top:8px;font-size:12px">Memória de vínculos: ${data.mappings.length.toLocaleString('pt-BR')} no arquivo. Com “o arquivo vence”, ela substitui a deste aparelho nos mesmos itens; com “manter as minhas”, só entram as que faltam.</div>` : ''}
    <div class="note" style="margin:10px 0 0">Nada é apagado: composições e cotações que só existem neste aparelho ficam como estão. Os orçamentos deste aparelho não mudam (os preços deles podem mudar se a composição for atualizada). Uma cópia de segurança é guardada antes.</div>
    <div style="display:flex;gap:8px;margin-top:14px;align-items:center"><div class="grow"></div><button class="btn" data-ia="cancel">Cancelar</button><button class="btn pri" data-ia="bxIn">Importar</button></div>`);
  IA.cancel = impClose;
  IA.bxIn = async () => {
    const win = ((document.querySelector('input[name="bxd"]:checked') || {}).value || 'file') === 'file', rw = ((document.querySelector('input[name="bxr"]:checked') || {}).value || 'file') === 'file';
    busy(true, 'Importando base…');
    try {
      await S.store.keepBackup('antes de importar base própria');
      let nextId = S.base.comps.reduce((m, c) => Math.max(m, c.id), 0) + 1; const idMap = new Map();
      for (const x of P.neu) { const nc = Object.assign({}, x.c, { id: nextId++ }); idMap.set(x.c.id, nc.id); S.base.comps.push(nc); S.base.parts[nc.id] = x.parts; }
      for (const x of P.same) { const fc = (data.comps || []).find(c => localComp(c) === x); if (fc) idMap.set(fc.id, x.id); }
      for (const x of P.dif) { idMap.set(x.c.id, x.ex.id); if (!win) continue; const i = S.base.comps.indexOf(x.ex); const nc = Object.assign({}, x.c, { id: x.ex.id }); if (i >= 0) S.base.comps[i] = nc; S.base.parts[x.ex.id] = x.parts; }
      const maps = [];
      for (const [k, c, b, id] of data.mappings || []) { const lid = b === 'SINAPI' ? (S.eng.comp(c, b) || {}).id : idMap.get(id); if (lid == null) continue; if (win || S.mappings[k] == null) maps.push([k, lid]); }
      if (data.rules && rw) { S.rules = data.rules; await saveRules(); }
      refreshEngine(); await setupSearch(); S.codeIdx = null; S.usage = null;
      await commit([], [{ pid: 0, action: 'BASE PRÓPRIA', details: `Importada de ${data.by || 'outro aparelho'} (${dmy(data.exportedAt)}): ${P.neu.length} novas, ${win ? P.dif.length + ' atualizadas' : P.dif.length + ' mantidas'}` }], { base: { comps: S.base.comps, parts: S.base.parts }, mappings: maps });
      busy(false); impClose(); if (typeof renderBases === 'function' && S.page === 'bases') renderBases();
      toast(`Base importada: ${P.neu.length} novas · ${win ? P.dif.length + ' atualizadas' : P.dif.length + ' mantidas como estavam'}${maps.length ? ' · ' + maps.length + ' vínculos na memória' : ''}.`, null, null, 12000);
    } catch (err) { busy(false); logErr(err, 'importar base'); toast('Erro: ' + err.message, null, null, 15000); }
  };
}

/* ================= 1.0.12 — revisões do orçamento (R00, R01…) =================
   Cada revisão é um orçamento guardado com root = id do orçamento original. Só uma fica "em edição" (a cabeça, sem frozen);
   as entregues ficam com frozen = true, os preços daquele dia fixados nas linhas (fp, marcadas com frz) e só para consulta. */
const rqName = p => (p && p.rev) || 'R00';
const rqNum = s => parseInt(String(s || '').replace(/\D/g, ''), 10) || 0;
const rqFmt = n => 'R' + String(n).padStart(2, '0');
const rqRoot = p => (p && p.root) || (p && p.id);
const rqList = root => S.projects.filter(x => rqRoot(x) === root).sort((a, b) => (rqNum(rqName(b)) - rqNum(rqName(a))) || ((a.frozen ? 1 : 0) - (b.frozen ? 1 : 0)) || (b.id - a.id));
const rqHead = root => { const L = rqList(root); return L.find(x => !x.frozen) || L[0]; };
const rqNext = root => rqFmt(Math.max(-1, ...rqList(root).map(x => rqNum(rqName(x)))) + 1);
const rqRows = p => S.budget.filter(r => r.pid === p.id && !r.del);
function rqSig(rows, key) { let h = 5381; const rs = rows.filter(r => !r.del && underKey(r, key)).sort((a, b) => a.id - b.id); for (const r of rs) { const t = `${r.id}|${r.code}|${r.bank}|${r.qty}|${r.excl ? 1 : 0}|${keyOfPath(pathOf(r))};`; for (let i = 0; i < t.length; i++) h = ((h << 5) + h + t.charCodeAt(i)) | 0; } return rs.length + ':' + (h >>> 0).toString(36); }
/* conferências que estavam ok na origem continuam ok na cópia (as linhas copiadas ganham ids novos) */
function rqConf(srcConf, srcRows, dstRows) { const out = {}; for (const [k, e] of Object.entries(srcConf || {})) out[k] = e && e.sig === rqSig(srcRows, k) ? Object.assign({}, e, { sig: rqSig(dstRows, k) }) : e; return out; }
/* fixa os preços do dia nas linhas (para o total da revisão entregue não mudar quando a base mudar) */
function rqFreezeRows(rows, p) {
  return rows.map(r => { const x = snap(r); if (!x.code || x.fp != null) return x; const L = S.eng.line(x, p.bdi); if (L.status !== 'OK') return x; x.fp = L.price; x.fpb = L.pb; x.fbdi = L.bdi; x.frz = 1; delete x.pm; return x; });
}
function rqThaw(x) { if (x.frz) { delete x.fp; delete x.fpb; delete x.fbdi; delete x.frz; } return x; }
const rqClean = p => { const o = Object.assign({}, p); delete o.revAt; delete o.revNote; delete o.frozen; return o; };
/* congela uma cópia da cabeça (com ids novos) */
async function rqFreezeCopy(head, at, note) {
  const src = rqRows(head), fr = rqFreezeRows(src, head);
  const meta = Object.assign({}, head, { frozen: true, rev: rqName(head), root: rqRoot(head), revAt: at || nowIso(), revNote: note || '', from: `Revisão ${rqName(head)} entregue` });
  const pid = await addProject(meta, fr);
  const np = S.projects.find(x => x.id === pid); np.conf = rqConf(head.conf, src, rqRows(np)); await commit([], [], { projects: [np] });
  return np;
}
async function rqNewDlg(head) {
  if (!head || head.frozen) return;
  const next = rqNext(rqRoot(head)), today = new Date().toLocaleDateString('pt-BR');
  const ok = await confirmBox(`Nova revisão — ${esc(head.name)}`, `<div class="muted" style="margin-bottom:8px">A <b>${esc(rqName(head))}</b> (como está agora) fica <b>congelada como entregue</b>. Você continua trabalhando na <b>${esc(next)}</b>, que começa igual a ela.</div>
    <label class="muted">Nome da revisão entregue</label><input id="rqA" value="${esc(rqName(head))}" class="rqin">
    <label class="muted">Data de entrega</label><input id="rqD" value="${today}" class="rqin">
    <label class="muted">Motivo / observação (opcional)</label><input id="rqM" class="rqin">
    <label class="muted">Nome da nova revisão</label><input id="rqB" value="${esc(next)}" class="rqin">
    <div class="muted" style="font-size:12px">A revisão congelada guarda tudo: itens, etapas, memoriais, conferências, BDI e os preços de hoje.</div>`, 'Congelar e criar');
  if (!ok) return;
  const a = ($('#rqA').value || '').trim().toUpperCase() || rqName(head), b = ($('#rqB').value || '').trim().toUpperCase() || next, note = ($('#rqM').value || '').trim();
  const dm = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(($('#rqD').value || '').trim()), at = dm ? new Date(+dm[3], +dm[2] - 1, +dm[1], 12).toISOString() : nowIso();
  busy(true, 'Criando revisão…');
  try {
    await S.store.keepBackup('antes da revisão ' + b + ' de ' + head.name);
    if (a !== rqName(head)) { head.rev = a; }
    await rqFreezeCopy(head, at, note);
    const nh = Object.assign({}, head, { rev: b, root: rqRoot(head), revFrom: a }); Object.assign(head, nh);
    await commit([], [{ pid: head.id, action: 'REVISÃO', details: `${a} congelada${note ? ' (' + note + ')' : ''}; em edição: ${b}` }], { projects: [head] });
    busy(false); if (S.page === 'orc') render(); else renderHome(); toast(`${a} congelada como entregue. Agora você está na ${b}.`, null, null, 8000);
  } catch (err) { busy(false); logErr(err, 'nova revisão'); toast('Erro: ' + err.message, null, null, 12000); }
}
/* retomar a partir de uma revisão antiga: a cabeça atual é congelada e a próxima começa igual à escolhida */
async function rqResume(x) {
  const root = rqRoot(x), head = rqHead(root); if (!head || head === x) return;
  const next = rqNext(root);
  const ok = await confirmBox(`Retomar a partir da ${esc(rqName(x))}`, `<div class="muted" style="margin-bottom:8px">A <b>${esc(rqName(head))}</b> (em edição agora) fica <b>congelada</b>. É criada a <b>${esc(next)}</b>, começando igual à <b>${esc(rqName(x))}</b>, e ela passa a ser a revisão em edição. Nada se perde: todas continuam na lista.</div>
    <label class="muted">Motivo (opcional)</label><input id="rqM" value="voltou para a ${esc(rqName(x))}" class="rqin">`, `Congelar ${esc(rqName(head))} e criar ${esc(next)}`);
  if (!ok) return; const note = ($('#rqM').value || '').trim();
  busy(true, 'Criando revisão…');
  try {
    await S.store.keepBackup(`antes de retomar ${rqName(x)} de ${head.name}`);
    await rqFreezeCopy(head, nowIso(), note);
    const old = rqRows(head).map(r => r.id); await S.store.deleteRows(old); const oldSet = new Set(old); S.budget = S.budget.filter(r => !oldSet.has(r.id));
    const src = rqRows(x), ids = nextIds(src.length), nr = src.map((r, i) => { const c = rqThaw(snap(r)); c.id = ids[i]; c.pid = head.id; return c; });
    const nh = Object.assign(rqClean(x), { id: head.id, name: head.name, rev: next, root, revFrom: rqName(x), created: head.created }); nh.conf = rqConf(x.conf, src, nr);
    S.projects[S.projects.indexOf(head)] = nh;
    await commit(nr, [{ pid: head.id, action: 'REVISÃO', details: `${rqName(head)} congelada${note ? ' (' + note + ')' : ''}; ${next} criada a partir da ${rqName(x)}` }], { projects: [nh] });
    S.sel = null; S.multi.clear(); busy(false); go('orc', head.id); toast(`${next} criada a partir da ${rqName(x)}. Você está editando a ${next}.`, null, null, 8000);
  } catch (err) { busy(false); logErr(err, 'retomar revisão'); toast('Erro: ' + err.message, null, null, 12000); }
}
/* orçamento separado a partir de uma revisão */
async function rqSplit(x) {
  const n = await askText('Criar orçamento separado', 'Nome do novo orçamento', `${x.name} (${rqName(x)})`, 'Criar'); if (!n) return;
  busy(true, 'Criando…'); const src = rqRows(x).map(r => rqThaw(snap(r)));
  const pid = await addProject(Object.assign(rqClean(x), { name: n, root: undefined, rev: undefined, revFrom: undefined, created: nowIso(), from: `Separado da ${rqName(x)} de ${x.name}` }), src);
  const np = S.projects.find(p => p.id === pid); np.conf = rqConf(x.conf, rqRows(x), rqRows(np)); await commit([], [], { projects: [np] });
  busy(false); renderHome(); toast(`Orçamento “${n}” criado.`, 'Abrir', () => go('orc', pid));
}
/* juntar um orçamento (cópia feita antes da 1.0.12) como revisão de outro */
async function rqJoinDlg(c) {
  const others = S.projects.filter(p => !p.frozen && rqRoot(p) !== rqRoot(c));
  if (!others.length) return toast('Não há outro orçamento para juntar.');
  const ok = await confirmBox('Juntar como revisão de…', `<div class="muted" style="margin-bottom:8px"><b>${esc(c.name)}</b> passa a ser a revisão em edição de outro orçamento. O outro (como está) vira revisão entregue.</div>
    <label class="muted">Orçamento principal</label><select id="rqP" class="rqin">${others.sort((a, b) => a.name.localeCompare(b.name)).map(p => `<option value="${p.id}">${esc(p.name)} · ${esc(rqName(p))}</option>`).join('')}</select>
    <label class="muted">O principal (como está) vira</label><input id="rqA" class="rqin">
    <label class="muted">Data de entrega do principal</label><input id="rqD" value="${new Date().toLocaleDateString('pt-BR')}" class="rqin">
    <label class="muted">“${esc(c.name)}” vira</label><input id="rqB" class="rqin">
    <div class="muted" style="font-size:12px">Uma cópia de segurança é guardada antes.</div>`, 'Juntar');
  if (!ok) return;
  const m = S.projects.find(p => p.id === +$('#rqP').value); if (!m) return;
  const a = ($('#rqA').value || '').trim().toUpperCase() || rqName(m), b = ($('#rqB').value || '').trim().toUpperCase() || rqFmt(rqNum(a) + 1);
  const dm = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(($('#rqD').value || '').trim()), at = dm ? new Date(+dm[3], +dm[2] - 1, +dm[1], 12).toISOString() : nowIso();
  busy(true, 'Juntando…');
  try {
    await S.store.keepBackup(`antes de juntar ${c.name} em ${m.name}`);
    const root = rqRoot(m), fr = rqFreezeRows(rqRows(m), m), src = rqRows(m);
    const nm = Object.assign({}, m, { frozen: true, rev: a, root, revAt: at, revNote: m.revNote || '' }); nm.conf = rqConf(m.conf, src, fr);
    S.projects[S.projects.indexOf(m)] = nm;
    const moved = rqList(rqRoot(c)).map(x => { const y = Object.assign({}, x, { root }); if (x === c) Object.assign(y, { rev: b, name: m.name, revFrom: a }); S.projects[S.projects.indexOf(x)] = y; return y; });
    await commit(fr, [{ pid: m.id, action: 'REVISÃO', details: `${a} congelada; “${c.name}” virou ${b}` }], { projects: [nm, ...moved] });
    busy(false); renderHome(); toast(`Pronto: ${a} entregue e ${b} em edição, dentro de “${m.name}”.`, null, null, 9000);
  } catch (err) { busy(false); logErr(err, 'juntar revisão'); toast('Erro: ' + err.message, null, null, 12000); }
}
/* comparar duas revisões */
function rqDiff(A, B) {
  const ba = S.eng.build(rqRows(A), A.bdi, A.gord, A.egroups), bb = S.eng.build(rqRows(B), B.bdi, B.gord, B.egroups);
  const agg = b => { const m = new Map(); for (const x of b.flat) if (x.kind === 'i' && !x.r.excl) { const top = (pathOf(x.r) || [])[0] || ''; const k = (x.r.code || x.r.odesc || x.r.d) + '\u0001' + x.r.bank + '\u0001' + keyOfPath(pathOf(x.r)); const e = m.get(k) || { n: x.n, top, code: x.r.code, d: x.r.d, u: x.r.u, q: 0, t: 0 }; e.q += +x.r.qty || 0; e.t += x.tot || 0; m.set(k, e); } return m; };
  const ma = agg(ba), mb = agg(bb), out = [];
  for (const [k, e] of mb) { const o = ma.get(k); if (!o) out.push({ k: 'add', e, o: null }); else if (Math.abs(o.q - e.q) > 1e-6 || Math.abs(o.t - e.t) > 0.005) out.push({ k: 'chg', e, o }); }
  for (const [k, o] of ma) if (!mb.has(k)) out.push({ k: 'del', e: o, o });
  out.sort((x, y) => String(x.e.n).localeCompare(String(y.e.n), 'pt-BR', { numeric: true }));
  return { ta: ba.total, tb: bb.total, out };
}
function rqCmp(root, ida, idb) {
  const L = rqList(root); if (L.length < 2) return toast('Este orçamento ainda tem uma revisão só.');
  const A = L.find(x => x.id === ida) || L[1], B = L.find(x => x.id === idb) || L[0];
  const D = rqDiff(A, B), dif = D.tb - D.ta, pct = D.ta ? dif / D.ta * 100 : 0;
  const sel = (id, cur) => `<select id="${id}" class="rqsel">${L.map(x => `<option value="${x.id}" ${x === cur ? 'selected' : ''}>${esc(rqName(x))}${x.frozen ? '' : ' (em edição)'}</option>`).join('')}</select>`;
  const lbl = { add: '<span class="tag ok">novo</span>', del: '<span class="tag w">retirado</span>', chg: '' };
  impShow('Comparar revisões', `<div class="row-actions" style="margin:0 0 8px">${sel('rqCa', A)}<span>×</span>${sel('rqCb', B)}<div class="grow"></div><button class="btn sm" id="rqCx">Exportar Excel</button></div>
    <div class="kv4"><div><small>Total ${esc(rqName(A))}</small><b>${brl(D.ta)}</b></div><div><small>Total ${esc(rqName(B))}</small><b>${brl(D.tb)}</b></div><div class="${dif > 0 ? 'w' : 'g'}"><small>Diferença</small><b>${dif >= 0 ? '+ ' : '− '}${brl(Math.abs(dif))} (${pct >= 0 ? '+' : ''}${pct.toFixed(1).replace('.', ',')}%)</b></div><div><small>Itens com diferença</small><b>${D.out.length}</b></div></div>
    <table class="map rqct"><tr><th>Item</th><th>Código</th><th>Descrição</th><th class="r">Quant. ${esc(rqName(A))}</th><th class="r">Quant. ${esc(rqName(B))}</th><th class="r">Diferença R$</th></tr>
    ${D.out.slice(0, 600).map(x => `<tr class="${x.k}"><td>${esc(x.e.n)}</td><td>${esc(x.e.code || '')}</td><td>${esc(String(x.e.d).slice(0, 90))} ${lbl[x.k]}</td><td class="r">${x.k === 'add' ? '—' : qfmt(x.o.q)}</td><td class="r">${x.k === 'del' ? '—' : qfmt(x.e.q)}</td><td class="r">${(t => (t >= 0 ? '+ ' : '− ') + brl(Math.abs(t)))((x.k === 'del' ? 0 : x.e.t) - (x.k === 'add' ? 0 : x.o.t))}</td></tr>`).join('') || '<tr><td colspan="6" class="muted" style="text-align:center;padding:20px">As duas revisões são iguais.</td></tr>'}</table>`);
  $('#rqCa').onchange = $('#rqCb').onchange = () => rqCmp(root, +$('#rqCa').value, +$('#rqCb').value);
  $('#rqCx').onclick = async () => {
    const rows = [[{ v: `${A.name} — comparação ${rqName(A)} × ${rqName(B)}`, s: 9 }], null, [{ v: 'Item', s: 1 }, { v: 'Código', s: 1 }, { v: 'Descrição', s: 1 }, { v: 'Situação', s: 1 }, { v: 'Quant. ' + rqName(A), s: 1 }, { v: 'Quant. ' + rqName(B), s: 1 }, { v: 'Diferença R$', s: 1 }]];
    for (const x of D.out) rows.push([{ v: x.e.n, s: 0 }, { v: x.e.code || '', s: 0 }, { v: x.e.d, s: 10 }, { v: x.k === 'add' ? 'novo' : x.k === 'del' ? 'retirado' : 'alterado', s: 0 }, { v: x.k === 'add' ? '' : x.o.q, s: 5 }, { v: x.k === 'del' ? '' : x.e.q, s: 5 }, { v: Math.round(((x.k === 'del' ? 0 : x.e.t) - (x.k === 'add' ? 0 : x.o.t)) * 100) / 100, s: 5 }]);
    rows.push(null, [{ v: 'Total ' + rqName(A), s: 1 }, '', '', '', '', '', { v: Math.round(D.ta * 100) / 100, s: 5 }], [{ v: 'Total ' + rqName(B), s: 1 }, '', '', '', '', '', { v: Math.round(D.tb * 100) / 100, s: 5 }]);
    const blob = await RLXlsx.writeXlsx([{ name: 'Comparação', rows, cols: [10, 14, 70, 10, 14, 14, 16], merges: ['A1:G1'] }]);
    const f = new File([blob], `Comparacao ${A.name.replace(/[\\/:*?"<>|]+/g, ' ').slice(0, 60).trim()} ${rqName(A)} x ${rqName(B)}_${stamp()}.xlsx`, { type: blob.type });
    if (S.dir && await saveToDir(f)) toast(`Excel salvo na pasta “${S.dir.name}”.`); else { download(f); toast('Excel salvo em Downloads.'); }
  };
}
/* escolha da revisão (ao tocar no orçamento na tela inicial) */
function rqPickHtml(root) {
  const L = rqList(root), head = rqHead(root);
  return `<div class="rqpick">${L.map(x => { const st = rqStats(x); return `<div class="rqr ${x.frozen ? '' : 'ed'}"><b>${esc(rqName(x))}</b>${x.frozen ? `<span class="tag g">entregue ${x.revAt ? dmy(x.revAt).slice(0, 5) : ''}</span>${x.revNote ? `<span class="muted rqn">“${esc(x.revNote)}”</span>` : ''}` : '<span class="tag ok">em edição</span>'}<span class="v">${brl(st.total)}</span>
      ${x.frozen ? `<button class="btn sm" data-rq="view" data-id="${x.id}">Ver</button><button class="btn sm" data-rq="resume" data-id="${x.id}" title="Cria a próxima revisão a partir desta">Retomar desta</button><button class="iconbtn" data-rq="split" data-id="${x.id}" title="Criar orçamento separado a partir desta revisão">${ic('copy')}</button>` : `<button class="btn sm pri" data-rq="edit" data-id="${x.id}">Editar</button>`}</div>`; }).join('')}
    <div class="row-actions" style="margin-top:8px"><button class="btn sm" data-rq="new" data-id="${head.id}">${ic('plus')}Nova revisão</button>${L.length > 1 ? `<button class="btn sm" data-rq="cmp" data-id="${head.id}">Comparar revisões</button>` : ''}</div></div>`;
}
const rqStatsCache = new Map();
function rqStats(p) { return projStats(p); }
async function rqAct(a, id) {
  const p = S.projects.find(x => x.id === id); if (!p) return;
  if (a === 'edit' || a === 'view') return go('orc', id);
  if (a === 'resume') return rqResume(p);
  if (a === 'split') return rqSplit(p);
  if (a === 'new') return rqNewDlg(p);
  if (a === 'cmp') return rqCmp(rqRoot(p));
}
document.addEventListener('click', e => { const b = e.target.closest('[data-rq]'); if (!b) return; e.stopPropagation(); rqAct(b.dataset.rq, +b.dataset.id).catch(err => { busy(false); logErr(err, 'revisão'); toast('Erro: ' + err.message); }); }, true);
function rqShow(root) { impShow('Revisões deste orçamento', rqPickHtml(root)); }
