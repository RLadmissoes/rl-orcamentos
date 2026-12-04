/* RL Orçamentos — TELAS. Usa o MOTOR (engine.js) e os DADOS (store.js). */
'use strict';
const APP_VERSION = '1.0.1';
const { Engine, STATUS, norm, unitkey, mapKey } = RLEngine;

/* ---------- utilidades ---------- */
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const NF2 = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }), NF4 = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 4 });
const brl = v => NF2.format(+v || 0);
const qfmt = v => NF4.format(+v || 0);
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const parseNum = v => { v = String(v).trim(); if (v.includes(',')) v = v.replace(/\./g, '').replace(',', '.'); return parseFloat(v); };
const hhmm = d => d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
const dmy = iso => { if (!iso) return '—'; const d = new Date(iso); return d.toLocaleDateString('pt-BR') + ' ' + hhmm(d); };
const nrm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const I = {
  alert: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4M12 17h.01"/>',
  check: '<path d="M20 6 9 17l-5-5"/>', x: '<path d="M18 6 6 18M6 6l12 12"/>', chev: '<path d="m6 9 6 6 6-6"/>', up: '<path d="m18 15-6-6-6 6"/>',
  db: '<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14a9 3 0 0 0 18 0V5"/><path d="M3 12a9 3 0 0 0 18 0"/>',
  bld: '<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M9 22v-4h6v4M8 6h.01M12 6h.01M16 6h.01M8 10h.01M12 10h.01M16 10h.01M8 14h.01M12 14h.01M16 14h.01"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
  unlink: '<path d="m18.84 12.25 1.72-1.71a5 5 0 0 0-7.07-7.07l-1.72 1.71M5.17 11.75l-1.71 1.71a5 5 0 0 0 7.07 7.07l1.71-1.71M8 2v3M2 8h3M16 22v-3M22 16h-3"/>',
  pen: '<path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/>', msg: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
  clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>', layers: '<path d="m12 2 10 5-10 5L2 7z"/><path d="m2 17 10 5 10-5"/><path d="m2 12 10 5 10-5"/>',
  spark: '<path d="M12 3l1.9 5.8L20 10l-6.1 1.9L12 18l-1.9-6.1L4 10l6.1-1.2z"/>',
  eyeoff: '<path d="M2 2l20 20M6.6 6.6A13.5 13.5 0 0 0 2 12s3 7 10 7a9.7 9.7 0 0 0 5.4-1.6M10.7 5.1A10.4 10.4 0 0 1 12 5c7 0 10 7 10 7a13 13 0 0 1-1.7 2.7"/>',
  trash: '<path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>', plus: '<path d="M5 12h14M12 5v14"/>', info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>',
  expand: '<path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/>', shrink: '<path d="M4 14h6v6M20 10h-6V4M14 10l7-7M3 21l7-7"/>', list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>'
};
const ic = (n, s) => `<svg class="i" viewBox="0 0 24 24"${s ? ` style="${s}"` : ''}>${I[n]}</svg>`;
const bankPill = b => !b ? '<span class="muted">—</span>' : b === 'SINAPI' ? `<span class="bank sinapi">${ic('db')}SINAPI</span>` : `<span class="bank proprio">${ic('bld')}Próprio</span>`;

/* ---------- estado ---------- */
const S = {
  store: null, eng: null, base: null, projects: [], budget: [], mappings: {}, sugg: {}, compIndex: [],
  pid: null, built: null, disc: 'all', dir: null, lastAuto: 0, sel: null, multi: new Set(), selMode: false, filt: 'all', lvl: 3, q: '', closed: new Set(),
  dMode: 'item', dW: null, wide: false, sugF: 'all', sF: 'all', sQ: '', sTarget: null, sIdx: 0, sPick: null, sGroup: null, undo: [], hist: []
};
const proj = () => S.projects.find(p => p.id === S.pid);
const row = id => S.budget.find(r => r.id === id);
const nowIso = () => new Date().toISOString();

/* ---------- avisos ---------- */
function toast(msg, act, fn, ms) {
  const t = document.createElement('div'); t.className = 'toast';
  t.innerHTML = `<span>${esc(msg)}</span>${act ? `<a>${esc(act)}</a>` : ''}<button class="iconbtn">${ic('x')}</button>`;
  let left = ms || 8000, start = Date.now(), tm; const kill = () => t.remove(); const arm = () => { start = Date.now(); tm = setTimeout(kill, left); };
  t.onmouseenter = () => { clearTimeout(tm); left -= Date.now() - start; }; t.onmouseleave = arm;
  t.querySelector('.iconbtn').onclick = kill; if (act) t.querySelector('a').onclick = () => { fn(); kill(); };
  $('#toasts').appendChild(t); arm();
}
function busy(on, txt) { $('#busy').classList.toggle('on', !!on); if (txt) $('#busyT').textContent = txt; }
function confirmBox(title, html, yes = 'Confirmar') {
  return new Promise(res => {
    $('#mT').textContent = title; $('#mB').innerHTML = html; $('#mYes').textContent = yes; $('#modal').classList.add('on');
    const done = v => { $('#modal').classList.remove('on'); res(v); };
    $('#mYes').onclick = () => done(true); $('#mNo').onclick = () => done(false);
  });
}
function logErr(e, where) { console.error(where, e); try { const l = JSON.parse(localStorage.getItem('rl-erros') || '[]'); l.push([nowIso(), where, String(e && e.message || e)]); localStorage.setItem('rl-erros', JSON.stringify(l.slice(-50))); } catch (_) {} }
window.addEventListener('error', e => logErr(e.error || e.message, 'janela'));
window.addEventListener('unhandledrejection', e => logErr(e.reason, 'promessa'));

/* ---------- carregar ---------- */
async function boot() {
  busy(true, 'Abrindo…');
  try {
    S.store = await new RLStore.Store().init();
    S.store.onSave((ok, err) => {
      $('#saveDot').classList.toggle('bad', !ok);
      $('#saved').textContent = ok ? 'Salvo neste aparelho · ' + hhmm(new Date()) : 'NÃO SALVO — veja o aviso';
      if (!ok) toast('Atenção: a última alteração NÃO foi salva (' + (err && err.message || 'erro') + '). Salve uma cópia em Dados e backup.', null, null, 20000);
    });
    if (!(await S.store.hasData())) { busy(false); go('first'); return; }
    await loadData();
    dailyBackup();
    const last = +localStorage.getItem('rl-last-pid');
    go(S.projects.some(p => p.id === last) ? 'orc' : 'home', last);
  } catch (e) { logErr(e, 'boot'); busy(false); toast('Erro ao abrir: ' + e.message, null, null, 30000); }
  busy(false);
}
async function loadData() {
  const d = await S.store.loadAll();
  S.info = d.info; S.base = d.base; S.projects = d.projects; S.budget = d.budget; S.mappings = d.mappings; S.sugg = d.sugg;
  S.eng = new Engine(d.base); await loadDir();
  S.compIndex = d.base.comps.map(c => ({ c, t: nrm(c.c + ' ' + c.d) }));
  const ls = await S.store.meta('lastSave'); $('#saved').textContent = ls ? 'Salvo neste aparelho · ' + dmy(ls) : 'Dados carregados';
}
async function dailyBackup() {
  try {
    const day = new Date().toISOString().slice(0, 10);
    if (localStorage.getItem('rl-bk-day') === day) return;
    await S.store.keepBackup('automática do dia'); localStorage.setItem('rl-bk-day', day);
  } catch (e) { logErr(e, 'backup diário'); }
}

/* ---------- navegação ---------- */
function go(p, pid) {
  if (p === 'orc' && pid) openProject(pid);
  if (p === 'orc' && !S.pid) p = 'home';
  ['first', 'home', 'orc', 'bases', 'rel', 'dados'].forEach(x => { const el = $('#pg-' + x); if (el) el.style.display = x === p ? (x === 'orc' || x === 'bases' ? 'flex' : 'block') : 'none'; });
  $$('.nav a[data-page]').forEach(a => a.classList.toggle('on', a.dataset.page === p));
  if (p === 'home') renderHome(); if (p === 'orc') render(); if (p === 'bases') renderBases(); if (p === 'dados') renderDados();
  S.page = p;
}
$$('.nav a[data-page]').forEach(a => a.onclick = () => { if (!S.eng && a.dataset.page !== 'dados') return go('first'); go(a.dataset.page); });
$('#navToggle').onclick = () => { const n = $('#nav'); n.classList.toggle('mini'); $('#navToggle .lbl').textContent = n.classList.contains('mini') ? 'Expandir menu' : 'Recolher menu'; setTimeout(applyW, 200); };

/* ---------- início ---------- */
function projStats(p) {
  const rows = S.budget.filter(r => r.pid === p.id);
  const b = S.eng.build(rows, p.bdi); const c = b.counts;
  return { total: b.total, pend: c.sem + c.rev + c.custo, itens: c.all - c.excl, ok: c.ok };
}
function renderHome() {
  $('#homeSub').textContent = `${S.projects.length} orçamento(s) neste aparelho · bases de ${S.info && S.info.counts ? S.info.counts.sinapiRef || '' : ''}`;
  $('#homeCards').innerHTML = S.projects.slice().sort((a, b) => b.id - a.id).map(p => {
    const s = projStats(p);
    return `<div class="card" data-pid="${p.id}"><div class="t">${esc(p.name)}</div><div class="muted">${s.itens} itens · BDI ${brl(p.bdi)}%</div><div class="v">R$ ${brl(s.total)}</div>
      ${s.pend ? `<span class="tag w" style="margin-top:6px">${ic('alert')}${s.pend} pendências</span>` : `<span class="tag ok" style="margin-top:6px">${ic('check')}Sem pendências</span>`}</div>`;
  }).join('') || '<div class="muted">Nenhum orçamento no arquivo importado.</div>';
  $$('#homeCards [data-pid]').forEach(c => c.onclick = () => go('orc', +c.dataset.pid));
}

/* ---------- orçamento ---------- */
function openProject(pid) {
  if (S.pid !== pid) { S.sel = null; S.multi.clear(); S.dMode = 'item'; S.filt = 'all'; S.q = ''; $('#flt').value = ''; $$('.fchip').forEach(x => x.classList.toggle('on', x.dataset.f === 'all')); }
  S.pid = pid; localStorage.setItem('rl-last-pid', pid);
  S.disc = localStorage.getItem('rl-disc-' + pid) || 'all';
  // muitas disciplinas: abre mostrando só as etapas (visão geral), sem despejar tudo na tela
  if (!localStorage.getItem('rl-lvl-' + pid)) { const n = new Set(projRows().map(r => r.disc)).size; S.lvl = n > 4 ? 1 : 3; } else S.lvl = +localStorage.getItem('rl-lvl-' + pid);
  setSeg();
}
const projRows = () => S.budget.filter(r => r.pid === S.pid);
const isPend = st => st === STATUS.SEM || st === STATUS.REV || st === STATUS.CUSTO;
function passes(it) {
  const r = it.r;
  if (S.q) { const s = nrm((r.code || '') + ' ' + r.d + ' ' + (r.odesc || '')); if (!S.q.split(/\s+/).every(w => s.includes(w))) return false; }
  switch (S.filt) { case 'sem': return it.status === STATUS.SEM; case 'rev': return it.status === STATUS.REV; case 'custo': return it.status === STATUS.CUSTO; case 'ed': return !!r.ed; case 'excl': return it.status === STATUS.EXCL; }
  return true;
}
function stTag(it) {
  const r = it.r, st = it.status;
  if (st === STATUS.EXCL) return `<span class="tag g">${ic('eyeoff')}Desconsiderado</span>`;
  if (st === STATUS.SEM) return `<span class="tag w">${ic('alert')}Sem vínculo</span>`;
  if (st === STATUS.REV) return `<span class="tag w">${ic('alert')}Revisar vínculo</span>`;
  if (st === STATUS.CUSTO) return `<span class="tag w">${ic('alert')}Custo incompleto</span>`;
  return `<span class="tag ok">${ic('check')}OK</span>${r.ed ? ` <span class="tag ed" title="Editado">${ic('pen')}</span>` : ''}`;
}
function render() {
  const p = proj(); if (!p) return;
  const B = S.built = S.eng.build(projRows(), p.bdi), c = B.counts;
  $('#oName').textContent = p.name; $('#oSub').textContent = 'Orçamento · ' + (S.info && S.info.counts && S.info.counts.sinapiRef || '');
  if (document.activeElement !== $('#bdi')) $('#bdi').value = brl(p.bdi);
  const filtering = S.filt !== 'all' || S.q;
  if (S.disc !== 'all' && !B.tree.some(e => e.key === S.disc)) S.disc = 'all';
  renderDiscBar(B);
  const out = [];
  for (const et of B.tree) {
    if (S.disc !== 'all' && et.key !== S.disc) continue;
    const etItems = et.subs.flatMap(s => s.items);
    if (filtering && !etItems.some(passes)) continue;
    const eOpen = !S.closed.has(et.key) && S.lvl >= 2;
    out.push(`<tr class="row l1" data-g="${esc(et.key)}"><td><span class="tg ${eOpen ? '' : 'closed'}">${ic('chev')}</span>${et.n}</td><td></td><td></td><td class="desc">${esc(et.d)} ${et.pend ? `<span class="tag w" style="margin-left:6px">${ic('alert')}${et.pend}</span>` : ''}</td><td></td><td></td><td></td><td></td><td class="r sub-total">${brl(et.total)}</td><td class="r">${pct(et.total, B.total)}</td><td></td></tr>`);
    if (!eOpen) continue;
    for (const st of et.subs) {
      if (filtering && !st.items.some(passes)) continue;
      const sOpen = !S.closed.has(st.key) && S.lvl >= 3;
      const target = S.dMode === 'search' && !S.sTarget && S.sGroup === st.key;
      out.push(`<tr class="row l2 ${target ? 'target' : ''}" data-g="${esc(st.key)}"><td><span class="tg ${sOpen ? '' : 'closed'}">${ic('chev')}</span>${st.n}</td><td></td><td></td><td class="desc">${esc(st.d)} ${st.pend ? `<span class="tag w" style="margin-left:6px">${ic('alert')}${st.pend}</span>` : ''}</td><td></td><td></td><td></td><td></td><td class="r sub-total">${brl(st.total)}</td><td class="r">${pct(st.total, B.total)}</td><td></td></tr>`);
      if (!sOpen) continue;
      for (const it of st.items) {
        if (!passes(it)) continue;
        const r = it.r, pend = isPend(it.status), ok = it.status === STATUS.OK, peso = B.total ? it.tot / B.total * 100 : 0;
        const cls = ['row', pend ? 'pend' : '', it.status === STATUS.EXCL ? 'excl' : '', (S.sel === r.id || S.multi.has(r.id)) ? 'sel' : ''].join(' ');
        out.push(`<tr class="${cls}" data-id="${r.id}"><td>${it.n}</td><td>${esc(r.code) || '<span class="muted">—</span>'}</td><td>${bankPill(r.bank)}</td>
          <td class="desc"><div class="dl">${esc(r.d)}</div></td><td>${esc(r.u)}</td><td class="r"><span class="qty" data-q="${r.id}">${qfmt(r.qty)}</span></td>
          <td class="r">${r.code ? brl(it.price) : '<span class="muted">—</span>'}</td><td class="r">${r.code ? brl(it.pb) : '<span class="muted">—</span>'}</td>
          <td class="r">${ok ? brl(it.tot) : '<span class="muted">fora do total</span>'}</td>
          <td class="r"><div class="peso">${peso ? `<i style="width:${Math.max(2, Math.min(60, peso * 1.6))}px"></i>` : ''}${peso.toFixed(2).replace('.', ',')}%</div></td><td class="st">${stTag(it)}</td></tr>`);
      }
    }
  }
  paintRows(out);
  const pend = c.sem + c.rev + c.custo, act = c.all - c.excl;
  $('#kTotal').textContent = 'R$ ' + brl(B.total); $('#kSem').textContent = 'R$ ' + brl(B.totalSem); $('#kItens').textContent = act; $('#kPend').textContent = pend;
  $('#kProg').textContent = `${c.ok} de ${act}`; $('#kBar').style.width = (act ? c.ok / act * 100 : 0) + '%';
  $('#navBadge').textContent = pend; $('#navBadge').style.display = pend ? '' : 'none';
  $('#fAll').textContent = c.all; $('#fSem').textContent = c.sem; $('#fRev').textContent = c.rev; $('#fCusto').textContent = c.custo; $('#fEd').textContent = c.ed; $('#fExcl').textContent = c.excl;
  $('#bulk').classList.toggle('on', S.multi.size > 1); $('#bulkN').textContent = S.multi.size + ' selecionados';
  $('#selmode').classList.toggle('on', S.selMode);
  renderDrawer(); applyW();
}
/* desenha a tabela em partes: as primeiras linhas na hora, o resto logo em seguida (tela nunca trava) */
let paintToken = 0;
function paintRows(out) {
  const tb = $('#tb'), tok = ++paintToken, FIRST = 250, STEP = 350;
  if (!out.length) { tb.innerHTML = `<tr><td colspan="11" style="text-align:center;padding:40px" class="muted">Nenhum item neste filtro.</td></tr>`; return; }
  tb.innerHTML = out.slice(0, FIRST).join('');
  let i = FIRST;
  const more = () => { if (tok !== paintToken || i >= out.length) return; tb.insertAdjacentHTML('beforeend', out.slice(i, i + STEP).join('')); i += STEP; setTimeout(more, 0); };
  if (i < out.length) setTimeout(more, 16);
}
/* troca só a seleção, sem redesenhar a tabela */
function refreshSel() {
  $$('#tb tr.sel').forEach(t => t.classList.remove('sel'));
  const ids = new Set(S.multi); if (S.sel) ids.add(S.sel);
  ids.forEach(id => { const t = document.querySelector(`#tb tr[data-id="${id}"]`); t && t.classList.add('sel'); });
  $('#bulk').classList.toggle('on', S.multi.size > 1); $('#bulkN').textContent = S.multi.size + ' selecionados';
  $('#selmode').classList.toggle('on', S.selMode);
  renderDrawer(); applyW();
}
const pct = (a, b) => (b ? a / b * 100 : 0).toFixed(2).replace('.', ',') + '%';
function findIt(id) { if (!S.built) return null; for (const e of S.built.tree) for (const s of e.subs) for (const it of s.items) if (it.r.id === id) return { it, st: s, et: e }; return null; }
function visibleItemIds() { return $$('#tb tr[data-id]').map(t => +t.dataset.id); }

/* ---------- gravação ---------- */
async function commit(rows, logs, extra = {}) {
  for (const r of rows) { const i = S.budget.findIndex(x => x.id === r.id); if (i >= 0) S.budget[i] = r; else S.budget.push(r); }
  if (extra.mappings) extra.mappings.forEach(([k, v]) => S.mappings[k] = v);
  try { await S.store.save({ rows, logs, projects: extra.projects || [], mappings: extra.mappings || [] }); }
  catch (e) { logErr(e, 'salvar'); }
}
function snap(r) { return JSON.parse(JSON.stringify(r)); }
function pushUndo(label, olds) { S.undo.push({ label, olds }); if (S.undo.length > 50) S.undo.shift(); }
async function doUndo() {
  const u = S.undo.pop(); if (!u) return toast('Nada para desfazer.');
  await commit(u.olds, u.olds.map(o => ({ pid: o.pid, rid: o.id, action: 'DESFEITO', details: u.label })));
  render(); toast('Desfeito: ' + u.label);
}
const L = (r, action, details) => ({ pid: r.pid, rid: r.id, action, details });

async function setQty(r, v) {
  const n = parseNum(v); if (isNaN(n) || n < 0) { toast('Quantidade inválida.'); render(); return; }
  if (n === +r.qty) { render(); return; }
  const old = snap(r), nr = snap(r); nr.qty = n; nr.ed = true;
  pushUndo('quantidade', [old]); await commit([nr], [L(r, 'EDIÇÃO', `Quantidade ${qfmt(old.qty)} → ${qfmt(n)}`)]);
  render(); toast(`Quantidade: ${qfmt(n)} ${r.u}`, 'Desfazer', doUndo);
}
function linkRow(r, comp, warnList) {
  const nr = snap(r);
  nr.code = comp.c; nr.bank = comp.b; nr.d = comp.d; nr.reason = 'Vinculado no tablet';
  const w = (warnList || []).slice(); if (unitkey(r.u) !== unitkey(comp.u)) w.unshift(`Unidade: ${r.u} × ${comp.u}`);
  nr.warn = w.join(' · ');
  return nr;
}
async function link(r, comp, warnList, remember) {
  const old = snap(r), nr = linkRow(r, comp, warnList);
  const rows = [nr], olds = [old], logs = [L(r, 'VÍNCULO', `${comp.c} (${comp.b}) — ${comp.d.slice(0, 80)}${nr.warn ? ' · ATENÇÃO: ' + nr.warn : ''}`)];
  const mappings = [];
  if (remember && !nr.warn) {
    const key = mapKey(r.odesc || r.d, r.u); mappings.push([key, comp.id]);
    // aplica o mesmo vínculo aos itens iguais ainda sem vínculo deste orçamento
    for (const o of projRows()) if (o.id !== r.id && !o.code && !o.excl && !o.del && mapKey(o.odesc || o.d, o.u) === key) {
      olds.push(snap(o)); const n2 = linkRow(o, comp, []); n2.reason = 'Mesmo vínculo (memória)'; rows.push(n2); logs.push(L(o, 'VÍNCULO', `${comp.c} — aplicado pela memória`));
    }
  }
  pushUndo('vínculo', olds); await commit(rows, logs, { mappings });
  return rows.length - 1;
}
async function unlink(r) {
  const old = snap(r), nr = snap(r); nr.code = ''; nr.bank = ''; nr.d = r.odesc || r.d; nr.warn = ''; nr.reason = '';
  pushUndo('desvincular', [old]); await commit([nr], [L(r, 'DESVÍNCULO', `${old.code} removido`)]); render(); toast('Vínculo removido.', 'Desfazer', doUndo);
}
async function toggleEx(ids) {
  const olds = [], rows = [], logs = [];
  for (const id of ids) { const r = row(id); olds.push(snap(r)); const nr = snap(r); nr.excl = !r.excl; rows.push(nr); logs.push(L(r, nr.excl ? 'DESCONSIDERAR' : 'RECONSIDERAR', '')); }
  pushUndo('desconsiderar', olds); await commit(rows, logs); render();
  toast(ids.length > 1 ? `${ids.length} itens alterados.` : (rows[0].excl ? 'Item desconsiderado.' : 'Item reconsiderado.'), 'Desfazer', doUndo);
}
async function move(r, dir) {
  const f = findIt(r.id); if (!f) return; const items = f.st.items, i = items.findIndex(x => x.r.id === r.id), j = i + dir;
  if (!items[j]) return toast('Já está no limite da subetapa.');
  const a = snap(items[i].r), b = snap(items[j].r); const olds = [snap(a), snap(b)];
  // normaliza a ordem da subetapa e troca as duas posições
  const ords = items.map((x, k) => k + 1); const upd = items.map((x, k) => { const n = snap(x.r); n.ord = ords[k]; return n; });
  [upd[i].ord, upd[j].ord] = [upd[j].ord, upd[i].ord];
  pushUndo('mover', items.map(x => snap(x.r))); await commit(upd, [L(r, 'MOVIMENTAÇÃO', dir < 0 ? 'para cima' : 'para baixo')]); render();
}
async function del(r) {
  const ok = await confirmBox('Excluir item', `<div>${esc(r.d)}</div><div class="muted" style="margin-top:6px">Dá para desfazer logo em seguida.</div>`, 'Excluir'); if (!ok) return;
  const old = snap(r), nr = snap(r); nr.del = true; S.sel = null;
  pushUndo('excluir', [old]); await commit([nr], [L(r, 'EXCLUSÃO', r.d.slice(0, 80))]); render(); toast('Item excluído.', 'Desfazer', doUndo);
}
async function keepLink(r) { const old = snap(r), nr = snap(r); nr.warn = ''; pushUndo('confirmar vínculo', [old]); await commit([nr], [L(r, 'VÍNCULO CONFIRMADO', old.warn)]); render(); toast('Vínculo confirmado.'); }
async function setObs(r, txt) { if ((r.obs || '') === txt) return; const nr = snap(r); nr.obs = txt; await commit([nr], [L(r, 'OBSERVAÇÃO', txt.slice(0, 120))]); }
async function setBdi(v) {
  const p = proj(), n = parseNum(v); if (isNaN(n)) { $('#bdi').value = brl(p.bdi); return; }
  if (n === p.bdi) return; const np = Object.assign({}, p, { bdi: n }); S.projects[S.projects.indexOf(p)] = np;
  await commit([], [{ pid: p.id, action: 'BDI', details: `${brl(p.bdi)}% → ${brl(n)}%` }], { projects: [np] }); render(); toast(`BDI geral: ${brl(n)}% — totais recalculados.`);
}
async function setProjObs(txt) { const p = proj(); if ((p.obs || '') === txt) return; const np = Object.assign({}, p, { obs: txt }); S.projects[S.projects.indexOf(p)] = np; await commit([], [], { projects: [np] }); }

/* ---------- tabela: eventos ---------- */
$('#tb').addEventListener('click', e => {
  const tr = e.target.closest('tr.row'); if (!tr) return;
  if (tr.dataset.g) {
    const k = tr.dataset.g;
    if (S.dMode === 'search' && !S.sTarget && tr.classList.contains('l2')) { S.sGroup = k; render(); return; }
    if (S.closed.has(k)) { S.closed.delete(k); if (S.lvl < 3) { S.lvl = 3; setSeg(); } } else S.closed.add(k);
    render(); return;
  }
  const id = +tr.dataset.id;
  if (S.dMode === 'search' && !S.sTarget) { const f = findIt(id); if (f) S.sGroup = f.st.key; S.sel = id; render(); return; }
  const q = e.target.closest('[data-q]'); if (q && S.sel === id && !S.selMode && !e.ctrlKey && !e.shiftKey) { editQtyInline(q); return; }
  if (S.selMode || e.ctrlKey || e.metaKey) { S.multi.has(id) ? S.multi.delete(id) : S.multi.add(id); if (S.sel && !S.multi.has(S.sel) && !S.selMode) S.multi.add(S.sel); S.sel = id; }
  else if (e.shiftKey && S.sel) { const v = visibleItemIds(), a = v.indexOf(S.sel), b = v.indexOf(id); v.slice(Math.min(a, b), Math.max(a, b) + 1).forEach(x => S.multi.add(x)); }
  else { S.multi.clear(); S.sel = S.sel === id ? null : id; S.dMode = 'item'; }
  refreshSel();
});
$('#tb').addEventListener('dblclick', e => { const q = e.target.closest('[data-q]'); if (q) editQtyInline(q); });
function editQtyInline(q) {
  const r = row(+q.dataset.q); q.innerHTML = `<input value="${qfmt(r.qty)}" inputmode="decimal">`; const inp = q.querySelector('input'); inp.focus(); inp.select();
  let done = false; const fin = ok => { if (done) return; done = true; ok ? setQty(r, inp.value) : render(); };
  inp.onkeydown = ev => { if (ev.key === 'Enter') fin(true); if (ev.key === 'Escape') fin(false); ev.stopPropagation(); }; inp.onblur = () => fin(true);
  inp.onclick = ev => ev.stopPropagation();
}
let lpT; $('#tb').addEventListener('touchstart', e => { const tr = e.target.closest('tr[data-id]'); if (!tr) return; const t = e.touches[0]; lpT = setTimeout(() => ctxMenu(+tr.dataset.id, t.clientX, t.clientY), 550); }, { passive: true });
['touchend', 'touchmove'].forEach(ev => $('#tb').addEventListener(ev, () => clearTimeout(lpT), { passive: true }));
$('#tb').addEventListener('contextmenu', e => { const tr = e.target.closest('tr[data-id]'); if (!tr) return; e.preventDefault(); ctxMenu(+tr.dataset.id, e.clientX, e.clientY); });
function ctxMenu(id, x, y) {
  const r = row(id); S.sel = id; if (!S.multi.has(id) && !S.selMode) S.multi.clear(); S.dMode = 'item'; render();
  const c = $('#ctx');
  c.innerHTML = `<div data-a="link">${ic('link')}${r.code ? 'Trocar composição' : 'Vincular composição'}</div>${r.code ? `<div data-a="unlink">${ic('unlink')}Desvincular</div>` : ''}<div data-a="ex">${ic('eyeoff')}${r.excl ? 'Reconsiderar' : 'Desconsiderar'}</div><hr>
   <div data-a="up">${ic('up')}Mover para cima</div><div data-a="dn">${ic('chev')}Mover para baixo</div><hr><div data-a="multi">${ic('list')}${S.selMode ? 'Sair da seleção de vários' : 'Selecionar vários'}</div><hr><div data-a="del">${ic('trash')}Excluir item</div>`;
  c.style.display = 'block'; c.style.left = Math.min(x, innerWidth - 240) + 'px'; c.style.top = Math.min(y, innerHeight - 300) + 'px';
  c.onclick = ev => {
    const a = ev.target.closest('[data-a]')?.dataset.a; c.style.display = 'none';
    if (a === 'link') openSearch(r); if (a === 'unlink') unlink(r); if (a === 'ex') toggleEx(S.multi.size > 1 ? [...S.multi] : [id]);
    if (a === 'up') move(r, -1); if (a === 'dn') move(r, 1); if (a === 'del') del(r);
    if (a === 'multi') { S.selMode = !S.selMode; if (S.selMode) S.multi.add(id); else S.multi.clear(); render(); }
  };
}
document.addEventListener('click', e => { if (!e.target.closest('#ctx')) $('#ctx').style.display = 'none'; });
$('#selOff').onclick = () => { S.selMode = false; S.multi.clear(); render(); };

/* filtros */
$$('.fchip').forEach(c => c.onclick = () => { $$('.fchip').forEach(x => x.classList.remove('on')); c.classList.add('on'); S.filt = c.dataset.f; if (S.filt !== 'all') { S.lvl = 3; setSeg(); S.closed.clear(); } render(); });
$('#kPendBox').onclick = () => $('.fchip[data-f="sem"]').click();
function renderDiscBar(B) {
  if (B.tree.length < 2) { $('#discbar').innerHTML = ''; return; }
  const allPend = B.tree.reduce((a, e) => a + e.pend, 0);
  $('#discbar').innerHTML = `<span class="dchip ${S.disc === 'all' ? 'on' : ''}" data-disc="all">Todas <small>R$ ${brl(B.total)}</small>${allPend ? `<span class="p">${ic('alert')}${allPend}</span>` : ''}</span>` +
    B.tree.map(e => `<span class="dchip ${S.disc === e.key ? 'on' : ''}" data-disc="${esc(e.key)}">${e.n} ${esc(e.d)} <small>R$ ${brl(e.total)}</small>${e.pend ? `<span class="p">${ic('alert')}${e.pend}</span>` : ''}</span>`).join('');
  const on = $('#discbar .dchip.on'); if (on && S.discScroll !== S.disc) { on.scrollIntoView({ inline: 'nearest', block: 'nearest' }); S.discScroll = S.disc; }
}
$('#discbar').onclick = e => {
  const c = e.target.closest('[data-disc]'); if (!c) return;
  S.disc = c.dataset.disc; localStorage.setItem('rl-disc-' + S.pid, S.disc);
  if (S.disc !== 'all') { S.lvl = 3; S.closed.clear(); setSeg(); }
  $('#tw').scrollTop = 0; render();
};
function setSeg() { $$('#lvl button').forEach(b => b.classList.toggle('on', +b.dataset.l === S.lvl)); }
$$('#lvl button').forEach(b => b.onclick = () => { S.lvl = +b.dataset.l; S.closed.clear(); if (S.pid) localStorage.setItem('rl-lvl-' + S.pid, S.lvl); setSeg(); render(); });
let fltT; $('#flt').oninput = e => { clearTimeout(fltT); fltT = setTimeout(() => { S.q = nrm(e.target.value).trim(); render(); }, 180); };
$('#bdi').onchange = e => setBdi(e.target.value); $('#bdi').onkeydown = e => { if (e.key === 'Enter') e.target.blur(); };

/* seleção múltipla */
$('#bApprove').onclick = async () => {
  const olds = [], rows = [], logs = []; let skip = 0;
  for (const id of S.multi) {
    const r = row(id); const sg = (S.sugg[id] || [])[0]; const comp = sg && S.eng.comps.get(sg[0]);
    if (r.code || r.excl || !comp || (sg[2] && sg[2].length) || unitkey(r.u) !== unitkey(comp.u)) { skip++; continue; }
    olds.push(snap(r)); rows.push(linkRow(r, comp, [])); logs.push(L(r, 'VÍNCULO', `${comp.c} — aprovado em lote`));
  }
  if (rows.length) { pushUndo('aprovação em lote', olds); await commit(rows, logs); }
  S.multi.clear(); render(); toast(`${rows.length} sugestões aprovadas${skip ? ` · ${skip} ficaram para conferir (sem sugestão segura)` : ''}.`, rows.length ? 'Desfazer' : null, doUndo);
};
$('#bExcl').onclick = () => { const ids = [...S.multi]; S.multi.clear(); toggleEx(ids); };
$('#bClear').onclick = () => { S.multi.clear(); S.selMode = false; render(); };

/* ---------- painel lateral ---------- */
const secState = {};
function sec(key, icon, title, cnt, body, closed) { const c = secState[key] ?? closed; return `<div class="sec ${c ? 'closed' : ''}" data-sec="${key}"><div class="sh">${ic(icon, 'color:#005A8A')}${title} <span class="cnt">${cnt || ''}</span><svg class="i chev" viewBox="0 0 24 24">${I.chev}</svg></div><div class="sb">${body}</div></div>`; }
const wideBtn = () => `<button class="iconbtn" id="dWide" title="${S.wide ? 'Reduzir painel' : 'Ampliar painel'}">${ic(S.wide ? 'shrink' : 'expand')}</button>`;
function analyticHtml(comp) {
  const rows = S.eng.analytic(comp.id); const [tot, bad] = S.eng.compPrice(comp.id);
  if (!rows.length) return `<div class="muted">${comp.b === 'SINAPI' ? 'Abertura analítica não está na base importada; custo unitário da tabela sintética: ' : 'Sem insumos cadastrados; preço informado: '}<b>R$ ${brl(tot)}</b>${bad ? ` <span class="tag w">${ic('alert')}sem preço</span>` : ''}</div>`;
  return `<table class="mini"><thead><tr><th>Código</th><th>Descrição</th><th>Und</th><th class="r">Coef.</th><th class="r">Preço</th><th class="r">Subtotal</th></tr></thead><tbody>${rows.map(p => `<tr><td>${esc(p.code)}${p.kind === 'COMP' ? '<br><span class="muted" style="font-size:10.5px">aux.</span>' : ''}</td><td>${esc(p.desc)}${p.missing ? ` <span class="tag w">${ic('alert')}sem preço</span>` : ''}</td><td>${esc(p.unit)}</td><td class="r">${String(p.coef).replace('.', ',')}</td><td class="r">${brl(p.price)}</td><td class="r">${brl(p.sub)}</td></tr>`).join('')}</tbody><tfoot><tr><td colspan="5">Custo unitário${comp.b === 'SINAPI' ? ' (sintético SINAPI: ' + brl(tot) + ')' : ''}</td><td class="r">${brl(comp.b === 'SINAPI' ? rows.reduce((a, p) => a + p.sub, 0) : tot)}</td></tr></tfoot></table>`;
}
function renderDrawer() {
  const dw = $('#drawer');
  if (S.dMode === 'search') { renderSearch(dw); return; }
  const r = S.sel && row(S.sel); const f = r && findIt(r.id);
  if (!r || !f || (S.multi.size > 1)) { dw.classList.add('hidden'); dw.innerHTML = ''; return; }
  dw.classList.remove('hidden');
  const it = f.it, p = proj();
  let h = `<div class="dhead"><div style="flex:1;min-width:0"><div class="n">Item ${it.n} · ${bankPill(r.bank)} ${esc(r.code || '')}</div><h3>${esc(r.d)}</h3><div style="margin-top:6px">${stTag(it)}</div></div>${wideBtn()}<button class="iconbtn" id="dClose" title="Fechar">${ic('x')}</button></div><div class="dbody">`;
  h += `<div class="sb" style="padding-top:12px"><div class="grid4"><div class="fld"><small>Und</small><div class="ro">${esc(r.u)}</div></div><div class="fld"><small>Quantidade</small><input id="dQty" value="${qfmt(r.qty)}" inputmode="decimal"></div><div class="fld"><small>V. unit.</small><div class="ro">${r.code ? brl(it.price) : '—'}</div></div><div class="fld"><small>BDI</small><div class="ro">${brl(p.bdi)}%</div></div></div>
    <div class="orig">Origem: <b>${esc(r.disc)} / ${esc(r.sub)}</b>${r.src ? ` · ${esc(r.src)}` : ''}<br>Texto original: <b>${esc(r.odesc || r.d)}</b>${r.oqty != null && +r.oqty !== +r.qty ? `<br>Quantidade original: <b>${qfmt(r.oqty)}</b>` : ''}</div></div>`;
  if (it.status === STATUS.SEM || it.status === STATUS.REV) {
    let s = '';
    if (it.status === STATUS.REV) s += `<div class="alert">${ic('alert')}<div><b>Atenção:</b> ${esc(r.warn)}. Confira se a composição atual serve ou troque.</div></div><div style="display:flex;gap:6px;margin:8px 0 10px;flex-wrap:wrap"><button class="btn sm" data-keep>${ic('check')}Manter vínculo atual</button><button class="btn sm" data-search>${ic('search')}Trocar composição</button></div>`;
    const sg = (S.sugg[r.id] || []).filter(x => S.eng.comps.has(x[0]));
    if (sg.length) {
      const cS = sg.filter(x => S.eng.comps.get(x[0]).b === 'SINAPI').length;
      s += `<div class="minichips" data-sugf><span data-v="all" class="${S.sugF === 'all' ? 'on' : ''}">Todas <b>${sg.length}</b></span><span data-v="SINAPI" class="${S.sugF === 'SINAPI' ? 'on' : ''}">${ic('db', 'width:12px;height:12px')}SINAPI <b>${cS}</b></span><span data-v="PRÓPRIO" class="${S.sugF === 'PRÓPRIO' ? 'on' : ''}">${ic('bld', 'width:12px;height:12px')}Própria <b>${sg.length - cS}</b></span></div><div class="sugs">`;
      const shown = sg.filter(x => S.sugF === 'all' || S.eng.comps.get(x[0]).b === S.sugF);
      if (!shown.length) s += `<div class="muted">Nenhuma sugestão desta base.</div>`;
      shown.forEach(([cid, sc, w]) => {
        const c = S.eng.comps.get(cid), [pr, prBad] = S.eng.compPrice(cid), k = sg.findIndex(x => x[0] === cid);
        const uw = unitkey(c.u) !== unitkey(r.u) ? [`Unidade: ${r.u} × ${c.u}`] : [];
        const ws = uw.concat(w || []);
        s += `<div class="sug"><div class="top1">${bankPill(c.b)}<b>${esc(c.c)}</b><span class="muted">· ${esc(c.u)} ·</span> ${prBad ? `<span class="tag w">${ic('alert')}sem preço na base</span>` : `<span class="muted">R$ ${brl(pr)}</span>`}<span class="score" title="Semelhança com o texto original">${sc}%<i><b style="width:${sc}%"></b></i></span></div><div class="d">${esc(c.d)}</div>${ws.map(x => `<div class="alert">${ic('alert')}${esc(x)}</div>`).join('')}<div class="meta"><button class="btn sm ${k === 0 && !ws.length ? 'pri' : ''}" data-use="${cid}">${ic('link')}Usar esta</button>${k === 0 ? '<span>Mais parecida</span>' : ''}</div></div>`;
      });
      s += '</div>';
    } else if (it.status === STATUS.SEM) s += `<div class="muted" style="margin-bottom:8px">Nenhuma composição parecida foi encontrada automaticamente.</div>`;
    if (it.status === STATUS.SEM) s += `<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px"><button class="btn sm" data-search>${ic('search')}Buscar outra</button></div>`;
    s += `<label class="check"><input type="checkbox" ${localStorage.getItem('rl-remember') === '0' ? '' : 'checked'} id="remember">Lembrar este vínculo (e aplicar aos itens iguais deste orçamento)</label>`;
    h += sec('sug', 'spark', it.status === STATUS.REV ? 'Revisar vínculo' : 'Sugestões de composição', sg.length ? `(${sg.length})` : '', s, false);
  }
  if (r.code) {
    const comp = S.eng.comp(r.code, r.bank);
    let s = comp ? analyticHtml(comp) : `<div class="muted">Composição ${esc(r.code)} não está nas bases importadas.</div>`;
    if (it.status === STATUS.CUSTO) s = `<div class="alert" style="margin-bottom:8px">${ic('alert')}Há insumo sem preço na base. O item fica fora do total até o preço ser informado (no PC, na base própria).</div>` + s;
    s += `<div style="display:flex;gap:6px;margin-top:10px;flex-wrap:wrap"><button class="btn sm" data-search>${ic('search')}Trocar composição</button><button class="btn sm" data-unlink>${ic('unlink')}Desvincular</button></div>`;
    h += sec('comp', 'layers', 'Composição analítica', comp ? `(${(S.base.parts[comp.id] || []).length} itens)` : '', s, false);
  }
  h += sec('obs', 'msg', 'Observação do item', r.obs ? '•' : '', `<textarea class="auto" id="obs" placeholder="Escreva uma observação…">${esc(r.obs || '')}</textarea>`, !r.obs);
  h += sec('hist', 'clock', 'Histórico', '', `<ul class="hist" id="histList"><li class="muted">Carregando…</li></ul>`, true);
  h += `</div><div class="dfoot"><button class="btn sm ghost" data-ex>${ic(r.excl ? 'check' : 'eyeoff')}${r.excl ? 'Reconsiderar' : 'Desconsiderar'}</button><div class="grow"></div><button class="btn sm ghost" data-mv="-1" title="Mover para cima">${ic('up')}</button><button class="btn sm ghost" data-mv="1" title="Mover para baixo">${ic('chev')}</button><button class="btn sm ghost" data-del title="Excluir item">${ic('trash')}</button></div>`;
  dw.innerHTML = h;
  const ta = $('#obs'); if (ta) { autoGrow(ta); ta.oninput = () => autoGrow(ta); ta.onblur = () => setObs(row(r.id), ta.value); }
  const dq = $('#dQty'); if (dq) dq.onchange = () => setQty(row(r.id), dq.value);
  const rm = $('#remember'); if (rm) rm.onchange = () => localStorage.setItem('rl-remember', rm.checked ? '1' : '0');
  if (!(secState.hist ?? true)) loadHist(r);
}
async function loadHist(r) {
  const all = await S.store.changes(r.pid); const mine = all.filter(c => c.rid === r.id).reverse();
  const el = $('#histList'); if (!el) return;
  el.innerHTML = mine.length ? mine.map(c => `<li><span class="dt">${dmy(c.at)}</span><span>${esc(c.action)}${c.details ? ' — ' + esc(c.details) : ''}${c.dev === 'tablet' ? ' <span class="muted">(tablet)</span>' : ''}</span></li>`).join('') : '<li class="muted">Sem registros para este item.</li>';
}
function autoGrow(t) { t.style.height = 'auto'; const m = 8 * 19 + 14; t.style.height = Math.min(t.scrollHeight, m) + 'px'; t.style.overflowY = t.scrollHeight > m ? 'auto' : 'hidden'; }
$('#drawer').addEventListener('click', async e => {
  if (S.dMode === 'search') { searchClick(e); return; }
  const r = row(S.sel); if (!r) return; const t = e.target;
  if (t.closest('#dClose')) { S.sel = null; render(); return; }
  if (t.closest('#dWide')) { toggleWide(); return; }
  const sh = t.closest('.sh'); if (sh) { const s = sh.parentElement; s.classList.toggle('closed'); secState[s.dataset.sec] = s.classList.contains('closed'); if (s.dataset.sec === 'hist' && !secState.hist) loadHist(r); return; }
  const sf = t.closest('[data-sugf] [data-v]'); if (sf) { S.sugF = sf.dataset.v; renderDrawer(); return; }
  const u = t.closest('[data-use]');
  if (u) {
    const cid = +u.dataset.use, comp = S.eng.comps.get(cid), w = ((S.sugg[r.id] || []).find(x => x[0] === cid) || [])[2] || [];
    const n = await link(r, comp, w, $('#remember') ? $('#remember').checked : true); const lr = row(r.id);
    render(); toast(`Vinculado a ${comp.c}${n ? ` · e mais ${n} item(ns) iguais` : ''}${lr.warn ? ' · ficou em “Revisar vínculo”' : ''}`, 'Desfazer', doUndo); nextPending(r.id); return;
  }
  if (t.closest('[data-search]')) { openSearch(r); return; }
  if (t.closest('[data-unlink]')) { unlink(r); return; }
  if (t.closest('[data-keep]')) { keepLink(r); return; }
  if (t.closest('[data-ex]')) { toggleEx([r.id]); return; }
  const mv = t.closest('[data-mv]'); if (mv) { move(r, +mv.dataset.mv); return; }
  if (t.closest('[data-del]')) { del(r); return; }
});
function nextPending(fromId) {
  const ids = visibleItemIds(); const i = ids.indexOf(fromId);
  const nx = ids.slice(i + 1).concat(ids.slice(0, i)).find(id => { const f = findIt(id); return f && f.it.status === STATUS.SEM; });
  if (nx) setTimeout(() => { S.sel = nx; render(); const tr = document.querySelector(`#tb tr[data-id="${nx}"]`); tr && tr.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, 300);
}

/* ---------- busca no painel lateral ---------- */
function openSearch(target) {
  S.dMode = 'search'; S.sTarget = target || null; S.sPick = null; S.sIdx = 0; S.sF = 'all';
  const cur = S.sel && findIt(S.sel);
  if (!S.sTarget) { const et0 = S.built && (S.built.tree.find(e => e.key === S.disc) || S.built.tree[0]); S.sGroup = cur ? cur.st.key : (et0 && et0.subs[0] ? et0.subs[0].key : null); }
  S.sQ = S.sTarget ? (S.sTarget.odesc || S.sTarget.d).split(/\s+/).slice(0, 3).join(' ') : '';
  $('#drawer').innerHTML = ''; render();
  setTimeout(() => { const i = $('#sIn'); if (i) { i.focus(); i.select(); } }, 30);
}
function closeSearch() { S.dMode = 'item'; S.sPick = null; if (S.sTarget) S.sel = S.sTarget.id; S.sTarget = null; $('#drawer').innerHTML = ''; render(); }
function groupLabel(key) { if (!S.built) return ''; for (const e of S.built.tree) for (const s of e.subs) if (s.key === key) return `${s.n} ${s.d}`; return ''; }
function searchComps(q, bank, limit = 80) {
  const t = nrm(q).split(/\s+/).filter(Boolean); if (!t.length) return { res: [], cS: 0, cP: 0 };
  const res = []; let cS = 0, cP = 0;
  for (const x of S.compIndex) { if (t.every(w => x.t.includes(w))) { if (x.c.b === 'SINAPI') cS++; else cP++; if ((bank === 'all' || x.c.b === bank) && res.length < limit) res.push(x.c); } }
  return { res, cS, cP };
}
function renderSearch(dw) {
  dw.classList.remove('hidden');
  if (!$('#sIn')) {
    dw.innerHTML = `<div class="dhead"><div style="flex:1"><div class="n">Busca nas bases</div><h3>Buscar composição</h3></div>${wideBtn()}<button class="iconbtn" id="sClose" title="Fechar">${ic('x')}</button></div>
    <div class="sbox">${ic('search', 'color:#52616B')}<input id="sIn" placeholder="Código ou descrição" value="${esc(S.sQ)}" enterkeyhint="search"></div>
    <div class="smode" id="sMode"></div><div style="padding:0 14px" id="sChips"></div><div class="dbody" style="padding-top:0"><div class="slist" id="sList"></div></div>
    <div class="dfoot muted" style="font-size:11.5px" id="sFoot"></div>`;
    const i = $('#sIn'); let tm;
    i.oninput = () => { clearTimeout(tm); tm = setTimeout(() => { S.sQ = i.value; S.sIdx = 0; S.sPick = null; drawSearch(); }, 150); };
    i.onkeydown = e => { const res = searchComps(S.sQ, S.sF).res; if (e.key === 'ArrowDown') { S.sIdx = Math.min(S.sIdx + 1, res.length - 1); drawSearch(); e.preventDefault(); } if (e.key === 'ArrowUp') { S.sIdx = Math.max(S.sIdx - 1, 0); drawSearch(); e.preventDefault(); } if (e.key === 'Enter' && res[S.sIdx]) choose(res[S.sIdx].id); if (e.key === 'Escape') { closeSearch(); e.stopPropagation(); } };
  } else { const w = $('#dWide'); if (w) w.outerHTML = wideBtn(); }
  $('#sMode').innerHTML = S.sTarget ? `${ic('link')}Vincular ao item: “${esc((S.sTarget.odesc || S.sTarget.d).slice(0, 70))}” (${esc(S.sTarget.u)})` : `${ic('plus')}Inserir em&nbsp;<b>${esc(groupLabel(S.sGroup))}</b>`;
  $('#sFoot').textContent = S.sTarget ? '' : 'Para mudar o destino, toque numa subetapa ou num item da tabela.';
  drawSearch();
}
function drawSearch() {
  const { res, cS, cP } = searchComps(S.sQ, S.sF);
  $('#sChips').innerHTML = `<div class="minichips" data-sf><span data-v="all" class="${S.sF === 'all' ? 'on' : ''}">Todas <b>${cS + cP}</b></span><span data-v="SINAPI" class="${S.sF === 'SINAPI' ? 'on' : ''}">${ic('db', 'width:12px;height:12px')}SINAPI <b>${cS}</b></span><span data-v="PRÓPRIO" class="${S.sF === 'PRÓPRIO' ? 'on' : ''}">${ic('bld', 'width:12px;height:12px')}Própria <b>${cP}</b></span></div>`;
  const tU = S.sTarget ? unitkey(S.sTarget.u) : null;
  $('#sList').innerHTML = res.map((c, i) => {
    const [pr, bad] = S.eng.compPrice(c.id);
    return `<div class="sres ${i === S.sIdx ? 'on' : ''}" data-c="${c.id}"><div class="a">${bankPill(c.b)}<b>${esc(c.c)}</b><span class="muted">${esc(c.u)}</span>${tU && unitkey(c.u) !== tU ? `<span class="tag w">${ic('alert')}und. diferente</span>` : ''}<span class="p">${bad ? `<span class="tag w">${ic('alert')}sem preço</span>` : 'R$ ' + brl(pr)}</span></div><div class="d">${esc(c.d)}</div>${S.sPick === c.id ? `<div class="ins">Quantidade <input id="qIn" value="1" inputmode="decimal"> <span class="muted">${esc(c.u)}</span><div class="grow"></div><button class="btn sm" data-cancel>Cancelar</button><button class="btn sm pri" data-ins>${ic('plus')}Inserir</button></div>` : ''}</div>`;
  }).join('') || `<div class="muted" style="padding:14px">${S.sQ.trim() ? 'Nada encontrado. Tente o código ou outra palavra.' : 'Digite parte do código ou da descrição.'}</div>`;
  const on = $('#sList .on'); on && on.scrollIntoView({ block: 'nearest' });
  const q = $('#qIn'); if (q) { q.focus(); q.select(); q.onkeydown = e => { if (e.key === 'Enter') insertPick(); if (e.key === 'Escape') { S.sPick = null; drawSearch(); e.stopPropagation(); } }; }
}
async function choose(cid) {
  const comp = S.eng.comps.get(cid);
  if (S.sTarget) {
    const t = row(S.sTarget.id); const n = await link(t, comp, [], localStorage.getItem('rl-remember') !== '0');
    const lr = row(t.id); toast(`Vinculado a ${comp.c}${n ? ` · e mais ${n} iguais` : ''}${lr.warn ? ' · ficou em “Revisar vínculo” (' + lr.warn + ')' : ''}`, 'Desfazer', doUndo); closeSearch(); return;
  }
  if (!S.sGroup) return toast('Toque numa subetapa da tabela para escolher onde inserir.');
  S.sPick = cid; drawSearch();
}
async function insertPick() {
  const comp = S.eng.comps.get(S.sPick), n = parseNum($('#qIn').value); if (isNaN(n) || n <= 0) return toast('Informe a quantidade.');
  const [disc, sub] = S.sGroup.split('\u0001');
  const maxOrd = Math.max(0, ...projRows().filter(r => r.disc === disc && r.sub === sub).map(r => +r.ord || 0));
  const id = Math.max(900000000, ...S.budget.map(r => r.id)) + 1;
  const r = { id, pid: S.pid, disc, sub, code: comp.c, bank: comp.b, d: comp.d, u: comp.u, qty: n, oqty: n, odesc: comp.d, src: 'Inserido no tablet', excl: false, reason: 'Inserido manualmente', warn: '', up: 0, ord: maxOrd + 1, obs: '', ed: false, del: false, novo: true };
  pushUndo('inserir', [Object.assign({}, r, { del: true })]);
  await commit([r], [L(r, 'INSERÇÃO', `${comp.c} · ${qfmt(n)} ${comp.u}`)]); S.sPick = null; render();
  const tr = document.querySelector(`#tb tr[data-id="${id}"]`); if (tr) { tr.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); tr.querySelectorAll('td').forEach(td => { td.style.transition = 'background 1.2s'; td.style.background = '#FCE3B8'; setTimeout(() => td.style.background = '', 900); }); }
  toast(`Inserido em ${groupLabel(S.sGroup)}: ${comp.c} · ${qfmt(n)} ${comp.u}`, 'Desfazer', async () => { const x = row(id); if (x) { const nr = snap(x); nr.del = true; await commit([nr], [L(x, 'EXCLUSÃO', 'inserção desfeita')]); render(); } });
  const si = $('#sIn'); if (si) { si.focus(); si.select(); }
}
function searchClick(e) {
  const t = e.target;
  if (t.closest('#sClose')) { closeSearch(); return; }
  if (t.closest('#dWide')) { toggleWide(); return; }
  const f = t.closest('[data-sf] [data-v]'); if (f) { S.sF = f.dataset.v; S.sIdx = 0; S.sPick = null; drawSearch(); return; }
  if (t.closest('[data-cancel]')) { S.sPick = null; drawSearch(); return; }
  if (t.closest('[data-ins]')) { insertPick(); return; }
  if (t.closest('.ins')) return;
  const it = t.closest('[data-c]'); if (it) choose(+it.dataset.c);
}
$('#openSearch').onclick = () => openSearch();

/* ---------- divisão arrastável ---------- */
function workW() { return $('#pg-orc .work').getBoundingClientRect().width; }
function applyW() {
  const dw = $('#drawer'), hid = dw.classList.contains('hidden'); $('#split').classList.toggle('off', hid);
  if (hid) { dw.style.width = ''; return; }
  if (S.dW) { S.dW = Math.max(300, Math.min(S.dW, workW() - 240)); dw.style.width = S.dW + 'px'; } else dw.style.width = '';
  S.wide = dw.getBoundingClientRect().width > 560; dw.classList.toggle('wide', S.wide);
  const b = $('#dWide'); if (b) { b.title = S.wide ? 'Reduzir painel' : 'Ampliar painel'; b.innerHTML = ic(S.wide ? 'shrink' : 'expand'); }
}
function toggleWide() { S.dW = S.wide ? null : Math.round(workW() * 0.62); localStorage.setItem('rl-dw', S.dW || ''); applyW(); }
(() => {
  const sp = $('#split'); let on = false, lastTap = 0;
  sp.addEventListener('pointerdown', e => {
    const now = Date.now(); if (now - lastTap < 320) { lastTap = 0; toggleWide(); return; } lastTap = now;
    on = true; sp.setPointerCapture(e.pointerId); sp.classList.add('drag'); document.body.classList.add('dragging'); $('#drawer').style.transition = 'none'; e.preventDefault();
  });
  sp.addEventListener('pointermove', e => { if (!on) return; const r = $('#drawer').getBoundingClientRect(); S.dW = r.right - e.clientX - 6; applyW(); });
  const end = () => { if (!on) return; on = false; sp.classList.remove('drag'); document.body.classList.remove('dragging'); $('#drawer').style.transition = ''; localStorage.setItem('rl-dw', S.dW || ''); };
  sp.addEventListener('pointerup', end); sp.addEventListener('pointercancel', end);
  addEventListener('resize', applyW);
  S.dW = +localStorage.getItem('rl-dw') || null;
})();

/* ---------- composições (consulta) ---------- */
let bF = 'all', bSel = null;
function renderBases() {
  const n = S.base.comps.length, nS = S.base.comps.filter(c => c.b === 'SINAPI').length;
  $('#baseInfo').textContent = `${nS.toLocaleString('pt-BR')} SINAPI · ${(n - nS).toLocaleString('pt-BR')} próprias`;
  const q = $('#bq').value; const { res, cS, cP } = q.trim() ? searchComps(q, bF, 200) : { res: S.base.comps.filter(c => bF === 'all' || c.b === bF).slice(0, 200), cS: nS, cP: n - nS };
  $('#bChips').innerHTML = `<span data-v="all" class="${bF === 'all' ? 'on' : ''}">Todas <b>${cS + cP}</b></span><span data-v="SINAPI" class="${bF === 'SINAPI' ? 'on' : ''}">SINAPI <b>${cS}</b></span><span data-v="PRÓPRIO" class="${bF === 'PRÓPRIO' ? 'on' : ''}">Própria <b>${cP}</b></span>`;
  $('#btb').innerHTML = res.map(c => { const [p, bad] = S.eng.compPrice(c.id); return `<tr class="row ${bSel === c.id ? 'sel' : ''}" data-c="${c.id}"><td>${bankPill(c.b)}</td><td>${esc(c.c)}</td><td class="desc">${esc(c.d)}</td><td>${esc(c.u)}</td><td class="r">${bad ? `<span class="tag w">${ic('alert')}sem preço</span>` : brl(p)}</td></tr>`; }).join('') || '<tr><td colspan="5" class="muted" style="padding:30px;text-align:center">Nada encontrado.</td></tr>';
  const dw = $('#bdrawer'), c = bSel && S.eng.comps.get(bSel);
  if (!c) { dw.classList.add('hidden'); dw.innerHTML = ''; return; }
  dw.classList.remove('hidden');
  dw.innerHTML = `<div class="dhead"><div style="flex:1;min-width:0"><div class="n">${bankPill(c.b)} ${esc(c.c)} · ${esc(c.u)}</div><h3>${esc(c.d)}</h3></div><button class="iconbtn" id="bClose">${ic('x')}</button></div><div class="dbody"><div class="sb" style="padding-top:12px">${analyticHtml(c)}</div></div>`;
}
let bqT; $('#bq').oninput = () => { clearTimeout(bqT); bqT = setTimeout(renderBases, 180); };
$('#bChips').onclick = e => { const v = e.target.closest('[data-v]'); if (v) { bF = v.dataset.v; renderBases(); } };
$('#btb').onclick = e => { const tr = e.target.closest('[data-c]'); if (tr) { bSel = +tr.dataset.c; renderBases(); } };
$('#bdrawer').onclick = e => { if (e.target.closest('#bClose')) { bSel = null; renderBases(); } };

/* ---------- dados e backup ---------- */
async function renderDados() {
  const i = S.info || {}, c = i.counts || {};
  const est = navigator.storage && navigator.storage.estimate ? await navigator.storage.estimate() : null;
  const pers = navigator.storage && navigator.storage.persisted ? await navigator.storage.persisted() : false;
  $('#dInfo').innerHTML = S.eng ? `<div>Arquivo importado em</div><div>${dmy(i.importedAt)}</div><div>Gerado no PC em</div><div>${dmy(i.exportedAt)}</div>
    <div>Bases</div><div>${(c.sinapiComps || 0).toLocaleString('pt-BR')} composições SINAPI · ${(c.ownComps || 0).toLocaleString('pt-BR')} próprias · ${(c.sinapiPrices || 0).toLocaleString('pt-BR')} preços SINAPI ${c.sinapiRef ? '(' + esc(c.sinapiRef) + ')' : ''}</div>
    <div>Orçamentos</div><div>${S.projects.length} · ${S.budget.filter(r => !r.del).length.toLocaleString('pt-BR')} itens</div>
    <div>Memória de vínculos</div><div>${Object.keys(S.mappings).length.toLocaleString('pt-BR')}</div>
    <div>Espaço usado</div><div>${est ? (est.usage / 1048576).toFixed(1) + ' MB' : '—'}</div>
    <div>Proteção contra limpeza</div><div>${pers ? `<span class="tag ok">${ic('check')}Ativa</span>` : `<span class="tag w">${ic('alert')}Não ativa</span> <button class="btn sm" data-act="persist">Ativar</button>`}</div>` : '<div>Sem dados</div><div>Importe o arquivo de dados.</div>';
  $('#appInfo').innerHTML = `<div>Versão</div><div>${APP_VERSION}</div><div>Funciona sem internet</div><div>${navigator.serviceWorker && navigator.serviceWorker.controller ? `<span class="tag ok">${ic('check')}Sim</span>` : `<span class="tag w">${ic('alert')}Ainda não — abra o app instalado uma vez com internet</span>`}</div><div>Erros registrados</div><div>${JSON.parse(localStorage.getItem('rl-erros') || '[]').length}</div>`;
  const lc = localStorage.getItem('rl-last-copy');
  $('#dirInfo').innerHTML = canPickDir
    ? (S.dir ? `<div>Cópias vão para a pasta <b>${esc(S.dir.name)}</b>. Com a pasta escolhida, o app também deixa uma cópia automática lá ao minimizar ou fechar (no máximo a cada 10 minutos).</div><div class="row-actions"><button class="btn" data-act="pickDir">Trocar pasta…</button><button class="btn ghost" data-act="forgetDir">Esquecer pasta</button></div>`
             : `<div class="muted">Escolha uma pasta (por exemplo Documentos\\RL Orcamentos, ou uma pasta do OneDrive) para as cópias irem sempre para lá.</div><div class="row-actions"><button class="btn pri" data-act="pickDir">Escolher pasta…</button></div>`)
    : `<div class="muted">No tablet Android o navegador não deixa fixar uma pasta. As cópias vão para <b>Downloads</b>; para mandar direto para uma pasta do Drive, use <b>Compartilhar…</b> e escolha a pasta.</div>`;
  $('#dirInfo').innerHTML += `<div class="muted" style="margin-top:8px">Última cópia salva: ${lc ? dmy(lc) : 'nenhuma ainda'}</div>`;
  const bks = await S.store.backups(); bks.sort((a, b) => b.at.localeCompare(a.at));
  $('#bkList').innerHTML = bks.map(b => `<div style="display:flex;align-items:center;gap:8px;padding:5px 0;border-bottom:1px solid #EDF2F5"><span style="width:140px">${dmy(b.at)}</span><span class="muted" style="flex:1">${esc(b.reason)}</span><button class="btn sm" data-bk="${b.at}">Restaurar</button></div>`).join('') || '<div class="muted">Nenhuma ainda.</div>';
}
$('#bkList').onclick = async e => {
  const b = e.target.closest('[data-bk]'); if (!b) return;
  if (!(await confirmBox('Restaurar cópia', `Voltar o trabalho para <b>${dmy(b.dataset.bk)}</b>? O trabalho atual é guardado antes como outra cópia.`, 'Restaurar'))) return;
  const bk = (await S.store.backups()).find(x => x.at === b.dataset.bk); busy(true, 'Restaurando…');
  try { await S.store.restoreWork(bk.data); await loadData(); toast('Cópia restaurada.'); } catch (err) { logErr(err, 'restaurar'); toast('Erro: ' + err.message); }
  busy(false); renderDados();
};
function stamp() { const d = new Date(), p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}`; }
async function makeFile(full) {
  const data = full ? await S.store.exportFull() : await S.store.exportWork();
  const blob = await RLStore.gzipBlob(data);
  return new File([blob], `RL-Orcamentos-${full ? 'completo' : 'trabalho'}_${stamp()}.rlo`, { type: 'application/octet-stream' });
}
const canPickDir = 'showDirectoryPicker' in window;
async function loadDir() { try { S.dir = await S.store.meta('dirHandle') || null; } catch (_) { S.dir = null; } }
async function pickDir() {
  const h = await window.showDirectoryPicker({ id: 'rl-orcamentos', mode: 'readwrite', startIn: 'documents' });
  await S.store.setMeta('dirHandle', h); S.dir = h; toast(`Pasta escolhida: ${h.name}. As cópias vão ser salvas lá.`); renderDados();
}
async function saveToDir(file, silent) {
  if (!S.dir) return false;
  let perm = await S.dir.queryPermission({ mode: 'readwrite' });
  if (perm !== 'granted' && !silent) perm = await S.dir.requestPermission({ mode: 'readwrite' });
  if (perm !== 'granted') return false;
  const fh = await S.dir.getFileHandle(file.name, { create: true }); const w = await fh.createWritable(); await w.write(file); await w.close();
  return true;
}
async function saveCopy(full) {
  busy(true, 'Gerando arquivo…'); const f = await makeFile(full); busy(false);
  if (S.dir && await saveToDir(f)) { toast(`Cópia salva na pasta “${S.dir.name}”: ${f.name}`); localStorage.setItem('rl-last-copy', nowIso()); return; }
  download(f); toast(`Arquivo salvo em Downloads: ${f.name} (${(f.size / 1024).toFixed(0)} KB)`); localStorage.setItem('rl-last-copy', nowIso());
}
// no PC, com pasta escolhida: cópia automática do trabalho ao sair/minimizar (no máximo a cada 10 min)
document.addEventListener('visibilitychange', async () => {
  if (document.visibilityState !== 'hidden' || !S.dir || !S.eng || Date.now() - S.lastAuto < 600000) return;
  S.lastAuto = Date.now();
  try { const d = await S.store.exportWork(); const blob = await RLStore.gzipBlob(d); await saveToDir(new File([blob], 'RL-Orcamentos-trabalho_AUTOMATICO.rlo'), true); } catch (e) { logErr(e, 'cópia automática'); }
});
function download(file) { const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000); }
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-act]'); if (!b) return; const a = b.dataset.act;
  try {
    if (a === 'import') { $('#fileIn').value = ''; $('#fileIn').click(); }
    if (a === 'exportWork' || a === 'exportFull') await saveCopy(a === 'exportFull');
    if (a === 'pickDir') await pickDir();
    if (a === 'forgetDir') { await S.store.setMeta('dirHandle', null); S.dir = null; renderDados(); toast('Pasta esquecida. As cópias voltam a ir para Downloads.'); }
    if (a === 'shareWork') { const f = await makeFile(false); if (navigator.canShare && navigator.canShare({ files: [f] })) await navigator.share({ files: [f], title: f.name }); else { download(f); toast('Compartilhar não disponível aqui; arquivo salvo em Downloads.'); } }
    if (a === 'persist') { const ok = navigator.storage && await navigator.storage.persist(); toast(ok ? 'Proteção ativada: o sistema não apaga os dados sozinho.' : 'O navegador não liberou. Instale o app na tela inicial e tente de novo.'); renderDados(); }
    if (a === 'checkUpdate') { const r = navigator.serviceWorker && await navigator.serviceWorker.getRegistration(); if (r) { await r.update(); toast(r.waiting ? 'Há versão nova — toque em Atualizar no topo.' : 'Você está na versão mais recente (ou sem internet agora).'); if (r.waiting) $('#updbar').classList.add('on'); } else toast('Abra pelo app instalado com internet para ativar as atualizações.'); }
  } catch (err) { busy(false); if (err.name !== 'AbortError') { logErr(err, a); toast('Erro: ' + err.message); } }
});
$('#fileIn').onchange = async e => {
  const f = e.target.files[0]; if (!f) return;
  try {
    busy(true, 'Lendo arquivo…'); const data = await RLStore.readFile(f); busy(false);
    if (data.kind === 'trabalho' && !data.base) {
      if (!S.eng) return toast('Este arquivo só tem o trabalho. Importe primeiro o arquivo de dados completo.');
      if (!(await confirmBox('Restaurar trabalho', `Substituir os orçamentos deste aparelho pelo trabalho de <b>${dmy(data.exportedAt)}</b>? As bases continuam. Uma cópia do atual é guardada antes.`, 'Substituir'))) return;
      busy(true, 'Restaurando…'); await S.store.restoreWork(data);
    } else {
      if (S.eng && !(await confirmBox('Importar dados', `Substituir <b>tudo</b> neste aparelho pelo arquivo gerado em <b>${dmy(data.exportedAt)}</b>? Uma cópia do trabalho atual é guardada antes (em Dados e backup).`, 'Importar'))) return;
      busy(true, 'Importando…'); await S.store.importAll(data, t => busy(true, t));
      if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
    }
    await loadData(); busy(false); toast('Dados importados.'); go('home');
  } catch (err) { busy(false); logErr(err, 'importar'); toast('Não foi possível importar: ' + err.message, null, null, 20000); }
};

/* ---------- teclado ---------- */
document.addEventListener('keydown', e => {
  const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName);
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k' && S.page === 'orc') { e.preventDefault(); if (S.dMode === 'search') $('#sIn').focus(); else openSearch(); return; }
  if (e.key === 'Escape') { if (S.dMode === 'search') { closeSearch(); return; } if (S.sel || S.multi.size) { S.sel = null; S.multi.clear(); S.selMode = false; render(); } return; }
  if (typing || S.page !== 'orc') return;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); doUndo(); return; }
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    const v = visibleItemIds(); if (!v.length) return; e.preventDefault();
    if (e.altKey && S.sel) { move(row(S.sel), e.key === 'ArrowDown' ? 1 : -1); return; }
    let i = v.indexOf(S.sel); i = e.key === 'ArrowDown' ? Math.min(i + 1, v.length - 1) : Math.max(i - 1, 0); S.sel = v[i]; S.multi.clear(); S.dMode = 'item'; refreshSel();
    const tr = document.querySelector(`#tb tr[data-id="${S.sel}"]`); tr && tr.scrollIntoView({ block: 'nearest' });
  }
  if (e.key === 'Delete' && S.sel) del(row(S.sel));
});

/* ---------- atualização do aplicativo (dados não são tocados) ---------- */
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('sw.js').then(reg => {
    const show = () => $('#updbar').classList.add('on');
    if (reg.waiting) show();
    reg.addEventListener('updatefound', () => { const w = reg.installing; w && w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) show(); }); });
    $('#updGo').onclick = () => { if (reg.waiting) reg.waiting.postMessage('skip'); };
  }).catch(e => logErr(e, 'sw'));
  let reloaded = false; navigator.serviceWorker.addEventListener('controllerchange', () => { if (!reloaded) { reloaded = true; location.reload(); } });
}

boot();
