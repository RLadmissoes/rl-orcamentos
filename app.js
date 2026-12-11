/* RL Orçamentos — TELAS. Usa o MOTOR (engine.js) e os DADOS (store.js). */
'use strict';
const APP_VERSION = '1.0.12';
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
  custo: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M14 10.6c-.4-.7-1.1-1-1.9-1-1.1 0-1.9.6-1.9 1.4 0 2 3.9 1.1 3.9 3.1 0 .9-.9 1.5-2 1.5-.9 0-1.7-.4-2.1-1.1M12 8.3v1.3M12 15.6v1.3" stroke-width="1.7"/>',
  tagc: '<path d="M12.6 2.6A2 2 0 0 0 11.2 2H4a2 2 0 0 0-2 2v7.2a2 2 0 0 0 .6 1.4l8.7 8.7a2.4 2.4 0 0 0 3.4 0l6.6-6.6a2.4 2.4 0 0 0 0-3.4z"/><circle cx="7.5" cy="7.5" r="1"/>',
  eye: '<path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>',
  eyeoff: '<path d="M2 2l20 20M6.6 6.6A13.5 13.5 0 0 0 2 12s3 7 10 7a9.7 9.7 0 0 0 5.4-1.6M10.7 5.1A10.4 10.4 0 0 1 12 5c7 0 10 7 10 7a13 13 0 0 1-1.7 2.7"/>',
  trash: '<path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>', plus: '<path d="M5 12h14M12 5v14"/>', info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>',
  file: '<path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5z"/><path d="M14 2v6h6"/>',
  copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>', cut: '<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M20 4 8.12 15.88M14.47 14.48 20 20M8.12 8.12 12 12"/>', paste: '<rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/>', move: '<path d="M5 12h14M13 6l6 6-6 6"/>', edit: '<path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/>',
  expand: '<path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/>', shrink: '<path d="M4 14h6v6M20 10h-6V4M14 10l7-7M3 21l7-7"/>', list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>'
};
const ic = (n, s) => `<svg class="i" viewBox="0 0 24 24"${s ? ` style="${s}"` : ''}>${I[n]}</svg>`;
const bankPill = b => !b ? '<span class="muted">—</span>' : b === 'COTAÇÃO' ? `<span class="bank cot">${ic('tagc')}Cotação</span>` : b === 'SINAPI' ? `<span class="bank sinapi">${ic('db')}SINAPI</span>` : `<span class="bank proprio">${ic('bld')}Próprio</span>`;

/* ---------- estado ---------- */
const S = {
  store: null, eng: null, base: null, projects: [], budget: [], mappings: {}, sugg: {}, compIndex: [],
  pid: null, built: null, foco: new Set(), dir: null, lastAuto: 0, sel: null, multi: new Set(), selMode: false, filt: 'all', lvl: 3, q: '', closed: new Set(),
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
  $$('#toasts .toast').forEach(o => o.remove()); /* uma mensagem por vez, sempre no mesmo lugar */
  $('#toasts').appendChild(t); arm();
}
function busy(on, txt) { $('#busy').classList.toggle('on', !!on); if (txt) $('#busyT').textContent = txt; }
function confirmBox(title, html, yes = 'Confirmar', no) {
  return new Promise(res => {
    $('#mT').textContent = title; $('#mB').innerHTML = html; $('#mYes').textContent = yes; $('#mNo').textContent = no || 'Cancelar'; $('#modal').classList.add('on');
    const done = v => { S.famPick = $$('#mB [data-fi]').filter(x => x.checked).map(x => +x.dataset.fi); $('#modal').classList.remove('on'); res(v); };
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
  S.eng = new Engine(d.base); S.eng.setOf(d.base.comps.filter(c => c.of).map(c => c.c + '\u0001' + c.b)); S.suggester = null; await loadDir();
  await setupSearch(); await initRules();
  const ls = await S.store.meta('lastSave'); $('#saved').textContent = ls ? 'Salvo neste aparelho · ' + dmy(ls) : 'Dados carregados';
}
async function setupSearch() {
  let groups = null; try { groups = await S.store.meta('equiv'); } catch (_) {}
  S.eq = new RLSearch.Equiv(groups || RLSearch.DEFAULT_EQ); RLMatch.setEquiv(S.eq);
  S.searcher = new RLSearch.Searcher(S.base.comps, S.eq); S.suggester = null; S.sug3 = {}; S.famIdx = null;
}
async function saveEquiv(groups) { S.eq.set(groups); await S.store.setMeta('equiv', S.eq.groups); S.searcher.setEquiv(S.eq); S.sug3 = {}; }
/* sugestões calculadas no aparelho com a busca nova (cache por item) */
function ctxOf(r) { return ((r.grp && r.grp.length ? r.grp : [r.disc, r.sub]) || []).join(' '); }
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
  ['first', 'home', 'orc', 'bases', 'cot', 'rev', 'rel', 'dados'].forEach(x => { const el = $('#pg-' + x); if (el) el.style.display = x === p ? (x === 'orc' || x === 'bases' || x === 'cot' ? 'flex' : 'block') : 'none'; });
  $$('.nav a[data-page]').forEach(a => a.classList.toggle('on', a.dataset.page === p));
  if (p === 'home') renderHome(); if (p === 'orc') render(); if (p === 'bases') renderBases(); if (p === 'cot') renderCot(); if (p === 'rev') renderRev(); if (p === 'dados') renderDados();
  S.page = p;
}
document.addEventListener('pointerdown', e => { const n = $('#nav'); if (n.classList.contains('open') && !e.target.closest('#nav')) n.classList.remove('open'); });
(() => { let t; $$('.nav a[data-tip]').forEach(a => { a.addEventListener('touchstart', () => { t = setTimeout(() => { if (!$('#nav').classList.contains('open') && matchMedia('(max-width:1180px)').matches) toast(a.dataset.tip, null, null, 1500); }, 450); }, { passive: true }); ['touchend', 'touchmove', 'touchcancel'].forEach(ev => a.addEventListener(ev, () => clearTimeout(t), { passive: true })); }); })();
$$('.nav a[data-page]').forEach(a => a.onclick = () => { $('#nav').classList.remove('open'); if (!S.eng && a.dataset.page !== 'dados') return go('first'); go(a.dataset.page); });
$('#navToggle').onclick = () => { const n = $('#nav'); if (matchMedia('(max-width:1180px)').matches) { n.classList.toggle('open'); return; } n.classList.toggle('mini'); $('#navToggle .lbl').textContent = n.classList.contains('mini') ? 'Expandir menu' : 'Recolher menu'; setTimeout(applyW, 200); };

/* ---------- início ---------- */
function buildFor(p) { return S.eng.build(S.budget.filter(r => r.pid === p.id), p.bdi, p.gord, p.egroups); }
function projStats(p) { const b = buildFor(p), c = b.counts; return { total: b.total, pend: c.sem + c.rev, itens: c.all - c.excl, ok: c.ok }; }
function renderHome() {
  const heads = S.projects.filter(p => !p.frozen || rqHead(rqRoot(p)) === p);
  $('#homeSub').textContent = `${heads.length} orçamento(s) neste aparelho · base ${S.info && S.info.counts ? S.info.counts.sinapiRef || '' : ''}`;
  const hq = nrm(($('#hq') && $('#hq').value) || '');
  /* 1.0.12: lista enxuta — uma linha por orçamento, com a revisão atual; tocar abre a escolha da revisão */
  const list = heads.slice().sort((a, b) => b.id - a.id).filter(p => !hq || nrm(p.name + ' ' + (p.obra || '') + ' ' + (p.local || '')).includes(hq));
  $('#homeCards').innerHTML = `<div class="hlist">${list.length ? `<div class="hh"><span>Orçamento</span><span>Revisão</span><span>Situação</span><span class="r">Total</span><span></span></div>` : ''}${list.map(p => {
    const s = projStats(p), root = rqRoot(p), n = rqList(root).length, open = S.hOpen === root;
    return `<div class="hr ${open ? 'open' : ''}" data-root="${root}" data-pid="${p.id}"><div class="hn"><b>${esc(p.name)}</b><small class="muted">${s.itens} itens · ${esc(p.ref || ('BDI ' + brl(p.bdi) + '%'))}</small></div>
      <div><span class="tag ${p.frozen ? 'g' : 'ok'}">${esc(rqName(p))}</span> <small class="muted">${p.frozen ? 'entregue' : 'em edição'}${n > 1 ? ` · ${n} revisões` : ''}</small></div>
      <div>${s.pend ? `<span class="tag w">${ic('alert')}${s.pend} pendências</span>` : `<span class="tag ok">${ic('check')}Sem pendências</span>`}${confHome(p)}</div>
      <div class="r"><b>R$ ${brl(s.total)}</b></div><div><button class="iconbtn cmenu" data-pm="${p.id}" title="Opções">⋯</button></div></div>${open ? rqPickHtml(root) : ''}`;
  }).join('')}</div><div class="card" data-act="openImport" style="border-style:dashed;display:flex;align-items:center;justify-content:center;gap:8px;color:#005A8A;font-weight:600;min-height:64px;margin-top:12px">${ic('plus')}Importar orçamento ou lista</div>`;
  $$('#homeCards .hr').forEach(c => c.onclick = e => { const m = e.target.closest('[data-pm]'); if (m) { e.stopPropagation(); projMenu(+m.dataset.pm, m); return; } const r = +c.dataset.root; S.hOpen = S.hOpen === r ? null : r; renderHome(); });
}
let hqT; $('#hq').oninput = () => { clearTimeout(hqT); hqT = setTimeout(renderHome, 150); };
function projMenu(pid, el) {
  closeCtx(); const p = S.projects.find(x => x.id === pid); if (!p) return;
  const m = document.createElement('div'); m.className = 'ctx'; m.id = 'pmenu';
  m.innerHTML = `<div data-pa="open">Abrir (${esc(rqName(p))})</div><div data-pa="newrev">Nova revisão…</div><div data-pa="ren">Renomear</div><div data-pa="dup">Duplicar (orçamento separado)</div><div data-pa="join">Juntar como revisão de…</div><div data-pa="file">Salvar este orçamento como arquivo (.rlo)</div><div data-pa="xls">Exportar Excel (sintético)</div><div class="sep"></div><div data-pa="del" class="danger">Excluir…</div>`;
  document.body.appendChild(m); const r = el.getBoundingClientRect(); m.style.left = Math.min(r.left, innerWidth - 300) + 'px'; m.style.top = Math.min(r.bottom + 4, innerHeight - 260) + 'px';
  m.onclick = async e => { const a = e.target.closest('[data-pa]'); if (!a) return; closeCtx(); try { await projAction(a.dataset.pa, p); } catch (err) { busy(false); logErr(err, 'orçamento'); toast('Erro: ' + err.message); } };
  setTimeout(() => document.addEventListener('pointerdown', closeCtxOut, { once: true }), 0);
}
function closeCtx() { const m = $('#pmenu'); m && m.remove(); }
function closeCtxOut(e) { if (!e.target.closest('#pmenu')) closeCtx(); else document.addEventListener('pointerdown', closeCtxOut, { once: true }); }
function askText(title, label, val, yes) {
  return confirmBox(title, `<label class="muted">${label}</label><input id="askT" value="${esc(val || '')}" style="width:100%;font:inherit;padding:8px 10px;border:1px solid #C3CAD0;border-radius:8px;margin-top:6px">`, yes).then(ok => ok ? ($('#askT').value || '').trim() : null);
}

async function projAction(a, p) {
  if (a === 'open') return go('orc', p.id);
  if (a === 'newrev') return rqNewDlg(p);
  if (a === 'join') return rqJoinDlg(p);
  if (a === 'ren') { setTimeout(() => { const i = $('#askT'); i && (i.focus(), i.select()); }, 50); const n = await askText('Renomear orçamento', 'Nome', p.name, 'Renomear'); if (!n || n === p.name) return; const all = rqList(rqRoot(p)); all.forEach(x => x.name = n); await commit([], [{ pid: p.id, action: 'RENOMEAR', details: n }], { projects: all.map(x => Object.assign({}, x)) }); renderHome(); return; }
  if (a === 'dup') { const n = await askText('Duplicar orçamento', 'Nome da cópia', p.name + ' (cópia)', 'Duplicar'); if (!n) return; busy(true, 'Duplicando…'); const pid = await addProject(Object.assign(rqClean(p), { name: n, created: nowIso(), root: undefined, rev: undefined, revFrom: undefined }), S.budget.filter(r => r.pid === p.id && !r.del).map(r => rqThaw(snap(r)))); busy(false); renderHome(); toast(`Cópia criada: ${n}`); return pid; }
  if (a === 'file') return saveProjFile(p);
  if (a === 'xls') { go('orc', p.id); return exportCheck(); }
  if (a === 'del') {
    const n = S.budget.filter(r => r.pid === p.id && !r.del).length, grp = rqList(rqRoot(p));
    setTimeout(() => { const i = $('#askT'); i && i.focus(); }, 50);
    const t = await askText('Excluir orçamento', `Excluir <b>${esc(p.name)}</b> (${n} itens${grp.length > 1 ? `, com as ${grp.length} revisões` : ''}) deste aparelho? Uma cópia de segurança do trabalho é guardada antes (em Dados e backup). Para confirmar, digite <b>EXCLUIR</b>:`, '', 'Excluir');
    if (t == null) return; if (t.toUpperCase() !== 'EXCLUIR') return toast('Não excluído — digite EXCLUIR para confirmar.');
    busy(true, 'Excluindo…'); await S.store.keepBackup('antes de excluir ' + p.name);
    for (const x of grp) { await S.store.deleteProject(x.id); S.projects = S.projects.filter(y => y.id !== x.id); S.budget = S.budget.filter(r => r.pid !== x.id); if (S.pid === x.id) { S.pid = null; localStorage.removeItem('rl-last-pid'); } }
    busy(false); renderHome(); toast(`Orçamento “${p.name}” excluído. Cópia guardada em Dados e backup.`);
  }
}
async function addProject(p, rows, changes) {
  const pid = Math.max(0, ...S.projects.map(x => x.id)) + 1, ids = nextIds(rows.length), map = new Map();
  const np = Object.assign({}, p, { id: pid });
  const nr = rows.map((r, i) => { const x = snap(r); map.set(r.id, ids[i]); x.id = ids[i]; x.pid = pid; return x; });
  S.projects.push(np); S.budget.push(...nr);
  await commit(nr, [{ pid, action: 'CRIADO', details: p.from || `Cópia de ${p.name}` }], { projects: [np] });
  if (changes && changes.length) await S.store.addChanges(changes.map(c => Object.assign({}, c, { pid, rid: map.get(c.rid) || c.rid })));
  return pid;
}
async function saveProjFile(p) {
  busy(true, 'Gerando arquivo…');
  const rows = S.budget.filter(r => r.pid === p.id && !r.del), keys = new Set(rows.filter(r => r.code && r.bank !== 'SINAPI').map(r => r.code + '\u0001' + r.bank));
  // composições próprias usadas (com as auxiliares próprias)
  const comps = [], parts = {}, seen = new Set(), add = c => { if (!c || seen.has(c.id)) return; seen.add(c.id); comps.push(c); const pr = S.base.parts[c.id]; if (pr) { parts[c.id] = pr; pr.forEach(x => { if (x[0] === 'COMP' && x[2] !== 'SINAPI') add(S.eng.comp(x[1], x[2])); }); } };
  keys.forEach(k => { const [c, b] = k.split('\u0001'); add(S.eng.comp(c, b)); });
  const changes = await S.store.changes(p.id);
  const data = { app: 'RL Orcamentos', kind: 'orcamento', schema: RLStore.SCHEMA, exportedAt: nowIso(), source: 'tablet', project: p, rows, changes, comps, parts };
  const blob = await RLStore.gzipBlob(data); const f = new File([blob], `RL-Orcamento_${p.name.replace(/[^\p{L}\d ._-]+/gu, '').trim().slice(0, 60)} ${rqName(p)}_${stamp()}.rlo`, { type: 'application/octet-stream' });
  busy(false);
  if (S.dir && await saveToDir(f)) return toast(`Orçamento salvo na pasta “${S.dir.name}”: ${f.name}`);
  download(f); toast(`Arquivo salvo em Downloads: ${f.name}`);
}
$('#projIn').onchange = async e => {
  const f = e.target.files[0]; if (!f) return;
  try {
    busy(true, 'Lendo arquivo…'); const d = await RLStore.readFile(f); busy(false);
    if (d.kind !== 'orcamento' || !d.project) return toast('Este arquivo não é de um orçamento. Para arquivos de dados ou de trabalho, use Dados e backup.');
    const n = await askText('Abrir orçamento de arquivo', `Orçamento <b>${esc(d.project.name)}</b> (${d.rows.length} itens, de ${dmy(d.exportedAt)}). Ele entra como um orçamento novo, sem mexer nos que já estão aqui. Nome:`, S.projects.some(p => p.name === d.project.name) ? d.project.name + ' (arquivo)' : d.project.name, 'Abrir');
    if (!n) return;
    busy(true, 'Gravando…');
    // composições próprias que ainda não existem aqui entram na base própria (com novo id)
    let nid = Math.max(0, ...S.base.comps.map(c => c.id)) + 1, added = 0; const idMap = new Map();
    for (const c of d.comps || []) { if (S.eng.comp(c.c, c.b)) continue; const nc = Object.assign({}, c, { id: nid++ }); idMap.set(c.id, nc.id); S.base.comps.push(nc); added++; }
    for (const [oid, nid2] of idMap) if (d.parts[oid]) S.base.parts[nid2] = d.parts[oid];
    if (added) { refreshEngine(); await commit([], [], { base: { comps: S.base.comps, parts: S.base.parts } }); }
    const pid = await addProject(Object.assign({}, d.project, { name: n, from: `Aberto do arquivo ${f.name}`, root: undefined, frozen: undefined, revAt: undefined, revNote: undefined }), d.rows, d.changes);
    busy(false); renderHome(); toast(`Orçamento “${n}” aberto${added ? ` · ${added} composição(ões) própria(s) adicionada(s) à base` : ''}.`, 'Abrir', () => go('orc', pid));
  } catch (err) { busy(false); logErr(err, 'abrir orçamento'); toast('Não foi possível abrir: ' + err.message, null, null, 15000); }
};

/* ---------- orçamento ---------- */
function openProject(pid) {
  if (S.pid !== pid) { S.sel = null; S.multi.clear(); S.dMode = 'item'; S.filt = 'all'; S.q = ''; $('#flt').value = ''; S.closed.clear(); }
  S.pid = pid; localStorage.setItem('rl-last-pid', pid);
  try { S.foco = new Set(JSON.parse(localStorage.getItem('rl-foco-' + pid) || '[]')); } catch (_) { S.foco = new Set(); }
  const saved = localStorage.getItem('rl-lvl-' + pid);
  if (saved) S.lvl = +saved; else { const tops = new Set(projRows().map(r => (r.grp && r.grp[0]) || r.disc)).size; S.lvl = tops > 4 ? 1 : 99; }
}
const projRows = () => S.budget.filter(r => r.pid === S.pid);
const isPend = st => st === STATUS.SEM || st === STATUS.REV || st === STATUS.CUSTO;
function passes(it) {
  const r = it.r;
  if (S.q) { const s = nrm((r.code || '') + ' ' + r.d + ' ' + (r.odesc || '') + ' ' + (r.onum || '')); if (!S.q.split(/\s+/).every(w => s.includes(w))) return false; }
  if (S.filt === 'all' && S.hideExcl && it.status === STATUS.EXCL) return false;
  switch (S.filt) { case 'sem': return it.status === STATUS.SEM; case 'rev': return it.status === STATUS.REV; case 'custo': return it.status === STATUS.CUSTO; case 'ed': return !!r.ed; case 'excl': return it.status === STATUS.EXCL; case 'of': return it.of && it.status !== STATUS.EXCL; case 'bdi': return r.bdi != null; }
  return true;
}
function stTag(it) {
  const r = it.r, st = it.status;
  if (st === STATUS.EXCL) return `<span class="tag g">${ic('eyeoff')}Desconsiderado</span>`;
  if (st === STATUS.SEM) return `<span class="tag w">${ic('alert')}Sem vínculo</span>`;
  if (st === STATUS.REV) return `<span class="tag w">${ic('alert')}Revisar vínculo</span>`;
  if (st === STATUS.CUSTO) return S.hideCusto ? `<span class="tag cm" title="Aviso de custo incompleto oculto">Custo incompleto</span>` : `<span class="tag c" title="Composição com algum insumo sem preço">${ic('custo')}Custo incompleto</span>`;
  if (it.of) return `<span class="tag of" title="Composição só do OrçaFascio, sem abertura no app">${ic('file')}Do OrçaFascio</span>${r.ed ? ` <span class="tag ed">${ic('pen')}</span>` : ''}`;
  return `<span class="tag ok">${ic('check')}OK</span>${r.ed ? ` <span class="tag ed" title="Editado">${ic('pen')}</span>` : ''}`;
}
const topKey = k => String(k).split('\u0001')[0];
const ancestors = k => { const p = String(k).split('\u0001'), out = []; for (let i = 1; i < p.length; i++) out.push(p.slice(0, i).join('\u0001')); return out; };
function renderHeader(B) {
  const p = proj(), c = B.counts;
  $('#oName').textContent = p.name; $('#oName').title = p.name;
  { const ch = $('#oRev'); if (ch) { ch.textContent = rqName(p) + (p.frozen ? ' · entregue' : ''); ch.classList.toggle('fz', !!p.frozen); ch.onclick = () => rqShow(rqRoot(p)); }
    const fb = $('#frzBar'), hd = rqHead(rqRoot(p)); document.body.classList.toggle('frz', !!p.frozen);
    if (fb) { fb.style.display = p.frozen ? '' : 'none'; if (p.frozen) { fb.innerHTML = `🔒 <b>${esc(rqName(p))} é uma revisão entregue${p.revAt ? ' em ' + dmy(p.revAt).slice(0, 10) : ''}.</b> Dá para ver, localizar e exportar, mas não editar.${p.revNote ? ` <span class="muted">“${esc(p.revNote)}”</span>` : ''} ${hd && hd !== p ? `<button class="btn sm pri" data-rq="edit" data-id="${hd.id}">Ir para a ${esc(rqName(hd))} (em edição)</button>` : ''}<button class="btn sm" data-rq="resume" data-id="${p.id}">Retomar desta</button>`; } } }
  $('#oSub').textContent = p.ref ? (p.src === 'orcafascio' ? 'OrçaFascio · ' : '') + p.ref : (S.info && S.info.counts && S.info.counts.sinapiRef || '');
  let tf = B.total;
  if (S.foco.size) tf = B.tops.filter(t => S.foco.has(t.key)).reduce((a, t) => a + t.total, 0);
  $('#kTotL').textContent = S.foco.size ? 'Total do foco' : 'Total';
  $('#kTotal').innerHTML = 'R$ ' + brl(tf) + (S.foco.size ? ` <span class="sub">de R$ ${brl(B.total)}</span>` : '');
  const pend = c.sem + c.rev;
  { const cf = confTop(), kb = $('#kConfBox'); if (kb) { kb.classList.toggle('ck', cf.n > 0 && cf.ok === cf.n); kb.classList.toggle('chg', cf.chg); $('#kConf').textContent = cf.n && cf.ok === cf.n ? '✓ Orçamento conferido' : `${cf.ok} de ${cf.n}${cf.chg ? ' · mudou' : ''}`; } }
  $('#kCusto').textContent = c.custo; $('#kCustoBox').style.display = c.custo && !S.hideCusto ? '' : 'none';
  $('#kItens').textContent = (c.all - c.excl).toLocaleString('pt-BR'); $('#kPend').textContent = pend; $('#kPendBox').style.display = pend ? '' : 'none';
  const al = S.alerts || []; $('#kVer').textContent = al.length; $('#kVerBox').style.display = al.length ? '' : 'none';
  $('#kOf').textContent = c.of; $('#kOfBox').style.display = c.of ? '' : 'none';
  const bdis = [...new Set(projRows().filter(r => r.bdi != null && !r.del).map(r => +r.bdi))];
  $('#kBdi').textContent = brl(p.bdi) + '%' + (bdis.length ? ' · ' + bdis.slice(0, 2).map(b => brl(b) + '%').join(' · ') : '');
  $('#navBadge').textContent = pend; $('#navBadge').style.display = pend ? '' : 'none';
  // foco
  const tops = B.tops; const one = S.foco.size === 1 ? tops.find(t => S.foco.has(t.key)) : null;
  $('#focoBtn').textContent = S.foco.size ? 'Foco: ' + (one ? one.n + ' ' + one.d : S.foco.size + ' etapas') + ' ▾' : 'Todas as etapas ▾';
  $('#focoBtn').classList.toggle('on', S.foco.size > 0); $('#focoClear').style.display = S.foco.size ? '' : 'none';
  // chips de filtro (só os que existem)
  const chip = (f, label, n, w) => (f === 'all' || n) ? `<span class="fchip ${w ? 'w' : ''} ${S.filt === f ? 'on' : ''}" data-f="${f}">${label}${f === 'all' ? '' : ` <span class="n">${n}</span>`}</span>` : '';
  $('#chips').innerHTML = chip('all', 'Todos', 1) + chip('sem', 'Sem vínculo', c.sem, 1) + chip('rev', 'Revisar vínculo', c.rev, 1) + (c.custo ? `<span class="dz dzc"><span class="fchip c ${S.filt === 'custo' ? 'on' : ''}" data-f="custo">${ic('custo')}Custo incompleto <span class="n">${c.custo}</span></span><button class="eye ${S.hideCusto ? 'off' : ''}" data-eyec title="${S.hideCusto ? 'Avisos de custo incompleto ocultos — toque para mostrar' : 'Ocultar os avisos de custo incompleto'}">${ic(S.hideCusto ? 'eyeoff' : 'eye')}</button></span>` : '') + chip('of', 'Do OrçaFascio', c.of) + chip('bdi', 'BDI diferenciado', c.bdi) + chip('ed', 'Editados', c.ed) + (c.excl ? `<span class="dz">${chip('excl', 'Desconsiderados', c.excl)}<button class="eye ${S.hideExcl ? 'off' : ''}" data-eye title="${S.hideExcl ? 'Desconsiderados ocultos no Todos — toque para mostrar' : 'Ocultar os desconsiderados no Todos'}">${ic(S.hideExcl ? 'eyeoff' : 'eye')}</button></span>` : '');
  // níveis
  const md = Math.max(1, B.maxDepth); let seg = '';
  for (let i = 1; i <= Math.min(md, 5); i++) seg += `<button data-l="${i}" class="${S.lvl === i ? 'on' : ''}">${i === 1 ? 'Nível 1' : i}</button>`;
  seg += `<button data-l="99" class="${S.lvl >= 99 || S.lvl > md ? 'on' : ''}">Tudo</button>`; $('#lvl').innerHTML = seg;
}
function render() {
  const p = proj(); if (!p) return; S.gStats = null;
  const B = S.built = S.eng.build(projRows(), p.bdi, p.gord, p.egroups); S._cs = null;
  S.alerts = RLVerify.verify(proj(), B, S.eng, RLMatch.warnings); S.alertBy = new Map(); for (const a of S.alerts) { if (!S.alertBy.has(a.rid)) S.alertBy.set(a.rid, []); S.alertBy.get(a.rid).push(a); }
  renderHeader(B); drawHead();
  const filtering = S.filt !== 'all' || !!S.q;
  const showItems = S.lvl >= 99 || S.lvl > B.maxDepth;
  const has = new Set();
  if (filtering || S.foco.size) for (const x of B.flat) if (x.kind === 'i' && passes(x) && (!S.foco.size || S.foco.has(topKey(x.parent)))) { if (x.parent) { has.add(x.parent); ancestors(x.parent).forEach(a => has.add(a)); } }
  const out = []; const tot = S.foco.size ? B.tops.filter(t => S.foco.has(t.key)).reduce((a, t) => a + t.total, 0) : B.total;
  let hideUnder = null;
  for (const x of B.flat) {
    const key = x.kind === 'g' ? x.key : x.parent;
    if (hideUnder && (key === hideUnder || String(key).startsWith(hideUnder + '\u0001'))) continue; else hideUnder = null;
    if (S.foco.size && !S.foco.has(topKey(key))) continue;
    if (x.kind === 'g') {
      if (x.depth > S.lvl) continue;
      if ((filtering || S.foco.size) && !has.has(x.key) && filtering) continue;
      const open = !S.closed.has(x.key) && (x.depth < S.lvl || showItems);
      const target = S.dMode === 'search' && !S.sTarget && S.sGroup === x.key;
      const gh = locHit('g:' + x.key), gc = gh && locCur('g:' + x.key);
      out.push(`<tr class="row g${Math.min(x.depth, 6)} ${target ? 'target' : ''} ${gh ? 'hit' : ''} ${gc ? 'cur' : ''}" data-g="${esc(x.key)}">${tdRow({ n: `<span class="ind" style="width:${(x.depth - 1) * 9}px"></span><span class="tg ${open ? '' : 'closed'}">${ic('chev')}</span>${x.n}`, d: `${confBox(x.key)}${gh ? locMk(esc(x.d)) : esc(x.d)} <span class="gm" data-gm title="Opções da etapa">⋯</span> ${gBadges(x)}`, tot: brl(x.total), peso: pct(x.total, tot), mem: groupMemoCell(x.key) }, { tot: 'r sub-total' })}</tr>`);
      if (!open) hideUnder = x.key;
      continue;
    }
    /* 1.0.9: o item aparece quando a etapa dele está aberta no nível escolhido (antes só aparecia em “Tudo” se o orçamento tivesse etapas mais fundas noutro lugar) */
    if (!(showItems || x.depth <= S.lvl) || !passes(x)) continue;
    const r = x.r, pend = isPend(x.status), ok = x.status === STATUS.OK, peso = tot ? x.tot / tot * 100 : 0;
    const ra = S.alertBy && S.alertBy.get(r.id), zero = !(+r.qty > 0);
    const yel = RLRules.isLong({ c: r.code, b: r.bank });
    const lh = locHit(r.id), mk = (f, h) => lh && locField(r.id, f) ? locMk(h) : h;
    const cls = ['row', (pend && x.status !== STATUS.CUSTO) || zero ? 'pend' : '', x.status === STATUS.CUSTO && !S.hideCusto && !zero ? 'pc' : '', x.status === STATUS.EXCL ? 'excl' : '', yel ? 'yel' : '', (S.sel === r.id || S.multi.has(r.id)) ? 'sel' : '', lh ? 'hit' : '', lh && locCur(r.id) ? 'cur' : ''].join(' ');
    out.push(`<tr class="${cls}" data-id="${r.id}">${tdRow({
      n: `<span class="ind" style="width:${(x.depth - 1) * 9}px"></span>${mk('n', x.n)}`, c: r.code ? mk('c', esc(r.code)) : '<span class="muted">—</span>', b: bankPill(r.bank),
      d: `<div class="dl">${mk('d', esc(r.d))}</div>${r.mem && r.mem.length ? `<span class="tag g">${r.mem.length} itens da lista</span>` : ''}${yel ? '<span class="tag y">trocar por COMP</span>' : ''}`, u: esc(r.u),
      q: `<span class="qty ${zero ? 'qz' : ''} ${lh && locField(r.id, 'q') ? 'qhit' : ''}" data-q="${r.id}">${zero ? ic('alert') : ''}${qfmt(r.qty)}</span>`,
      vu: r.code ? brl(x.price) : '<span class="muted">—</span>', bdi: r.bdi != null ? `<span class="tag bdi2">${brl(x.bdi)}%</span>` : brl(x.bdi) + '%', vub: r.code ? brl(x.pb) : '<span class="muted">—</span>',
      tot: ok ? brl(x.tot) : '<span class="muted">fora do total</span>', peso: `<div class="peso">${peso ? `<i style="width:${Math.max(2, Math.min(50, peso * 1.6))}px"></i>` : ''}${peso.toFixed(2).replace('.', ',')}%</div>`,
      mem: lh && locField(r.id, 'm') ? locMk(memoCell(r)) : memoCell(r),
      st: `${stTag(x)}${ra && ra.some(a => a.k !== 'zero') ? ` <span class="tag w" title="${esc(ra.map(a => RLVerify.TYPES[a.k].t + ': ' + a.msg).join('\n'))}">⚑ ${ra.length}</span>` : ''}` })}</tr>`);
  }
  paintRows(out);
  $('#bulk').classList.toggle('on', S.multi.size > 1); $('#bulkN').textContent = S.multi.size + ' selecionados';
  $('#selmode').classList.toggle('on', S.selMode);
  renderDrawer(); applyW();
}
/* desenha a tabela em partes: as primeiras linhas na hora, o resto logo em seguida (tela nunca trava) */
let paintToken = 0;
function paintRows(out) {
  const tb = $('#tb'), tok = ++paintToken, FIRST = 250, STEP = 400;
  if (!out.length) { tb.innerHTML = `<tr><td colspan="${visKeys().length}" style="text-align:center;padding:40px" class="muted">Nenhum item nesta visualização.</td></tr>`; return; }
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
function findIt(id) { if (!S.built) return null; const it = S.built.index.get(id); return it ? { it, st: { key: it.parent } } : null; }
function visibleItemIds() { return $$('#tb tr[data-id]').map(t => +t.dataset.id); }

/* ---------- gravação ---------- */
async function commit(rows, logs, extra = {}) {
  { const p = proj(); if (S.page === 'orc' && p && p.frozen && !S.rqAllow && (rows.some(r => r.pid === p.id) || (extra.projects || []).some(x => x.id === p.id))) { toast(`${rqName(p)} é uma revisão entregue: só consulta. Para mudar, use a revisão em edição.`, null, null, 8000); throw new Error('Revisão entregue: só consulta.'); } }
  S.usage = null; for (const r of rows) { const i = S.budget.findIndex(x => x.id === r.id); if (i >= 0) S.budget[i] = r; else S.budget.push(r); }
  if (extra.mappings) extra.mappings.forEach(([k, v]) => S.mappings[k] = v);
  if (extra.sugg) extra.sugg.forEach(([k, v]) => S.sugg[k] = v);
  try { await S.store.save({ rows, logs, projects: extra.projects || [], mappings: extra.mappings || [], sugg: extra.sugg || [], base: extra.base || null }); }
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
  if (r.code !== comp.c || r.bank !== comp.b) { nr.fp = null; nr.fpb = null; }
  const w = (warnList || []).slice(); if (unitkey(r.u) !== unitkey(comp.u)) w.unshift(`Unidade: ${r.u} × ${comp.u}`);
  nr.warn = w.join(' · ');
  return nr;
}
async function link(r, comp, warnList, remember) {
  const old = snap(r), nr = linkRow(r, comp, warnList);
  const rows = [nr], olds = [old], logs = [L(r, 'VÍNCULO', `${comp.c} (${comp.b}) — ${comp.d.slice(0, 80)}${nr.warn ? ' · ATENÇÃO: ' + nr.warn : ''}`)];
  const mappings = []; S.lastIguais = ''; S.lastRuleUpd = '';
  /* 1.0.12: trocar a composição de um item que já estava vinculado — itens iguais na composição antiga, tornar padrão e regra */
  if (r.code && (r.code !== comp.c || r.bank !== comp.b)) {
    const key = mapKey(r.odesc || r.d, r.u);
    const cands = projRows().filter(o => o.id !== r.id && !o.del && o.code === r.code && o.bank === r.bank && mapKey(o.odesc || o.d, o.u) === key);
    const rule = ruleOf(r);
    const pick = await relinkDlg(r, comp, cands, rule, !nr.warn, remember);
    if (!pick) return -1;
    if (!nr.warn) { if (pick.mem === 'disc') mappings.push([memKey(memDiscOf(r), key), comp.id]); else if (pick.mem === 'all') mappings.push([key, comp.id]); }
    for (const id of pick.ids) { const o = row(id); if (!o) continue; olds.push(snap(o)); const n2 = linkRow(o, comp, []); n2.qty = o.qty; n2.reason = 'Composição trocada (itens iguais)'; rows.push(n2); logs.push(L(o, 'VÍNCULO', `${o.code} → ${comp.c} — item igual ao ${((S.built.index.get(r.id) || {}).n) || ''}`)); }
    if (rule && pick.rule === 'upd') { rule.f.comp = comp.c; await saveRules(); S.codeIdx = null; logs.push({ pid: S.pid, action: 'REGRA', details: `${rule.D.nome}: “${rule.f.t || rule.f.nome || ''}” ${rule.old} → ${comp.c}` }); }
    S.lastRule = rule && pick.rule === 'open' ? rule.D.id : '';
    S.lastRuleUpd = rule && pick.rule === 'upd' ? rule.D.nome : '';
    pushUndo('trocar composição', olds); await commit(rows, logs, { mappings });
    S.lastMerge = await autoMerge(rows.map(x => x.id));
    if (S.lastRule) setTimeout(() => { S.rDisc = S.lastRule; openRules(); }, 300);
    return rows.length - 1;
  }
  if (remember && !nr.warn) {
    const key = mapKey(r.odesc || r.d, r.u);
    /* 1.0.6: itens iguais (mesmo texto da lista + unidade) — o app mostra onde estão e você escolhe */
    const cands = projRows().filter(o => o.id !== r.id && !o.code && !o.excl && !o.del && mapKey(o.odesc || o.d, o.u) === key);
    const pick = cands.length ? await iguaisDlg(r, comp, cands) : { ids: [], mem: 'disc' };
    if (pick.mem === 'disc') mappings.push([memKey(memDiscOf(r), key), comp.id]); else if (pick.mem === 'all') mappings.push([key, comp.id]);
    for (const id of pick.ids) { const o = row(id); if (!o) continue; olds.push(snap(o)); const n2 = linkRow(o, comp, []); n2.reason = 'Mesmo vínculo (itens iguais)'; rows.push(n2); logs.push(L(o, 'VÍNCULO', `${comp.c} — item igual ao ${((S.built.index.get(r.id) || {}).n) || ''}`)); }
    S.lastIguais = pick.tops || '';
  }
  pushUndo('vínculo', olds); await commit(rows, logs, { mappings });
  S.lastMerge = await autoMerge(rows.map(x => x.id));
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
  const f = findIt(r.id); if (!f) return;
  const items = S.built.flat.filter(x => x.kind === 'i' && x.parent === f.it.parent);
  const i = items.findIndex(x => x.r.id === r.id), j = i + dir;
  if (!items[j]) return toast('Já está no limite do grupo.');
  const ords = items.map(x => +x.r.ord || 0).sort((a, b) => a - b);
  const upd = items.map((x, k) => { const n = snap(x.r); n.ord = ords[k] + (k > 0 && ords[k] === ords[k - 1] ? k * 1e-6 : 0); return n; });
  [upd[i].ord, upd[j].ord] = [upd[j].ord, upd[i].ord];
  pushUndo('mover', items.map(x => snap(x.r))); await commit(upd, [L(r, 'MOVIMENTAÇÃO', dir < 0 ? 'para cima' : 'para baixo')]); render();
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
  if (S.glp && Date.now() - S.glp < 700) return;
  if (tr.dataset.g) {
    const k = tr.dataset.g;
    if (S.dMode === 'search' && !S.sTarget) { S.sGroup = k; S.sAfter = null; render(); return; }
    const g = S.built.index.get(k);
    const showAll = S.lvl >= 99 || S.lvl > S.built.maxDepth, isOpen = t => !S.closed.has(t.key) && (t.depth < S.lvl || showAll);
    if (g && isOpen(g)) S.closed.add(k);
    else if (g && g.depth >= S.lvl && !showAll) {
      /* 1.0.6: sobe o nível, mas só abre o caminho tocado — o que estava fechado continua fechado */
      const was = new Set(S.built.flat.filter(t => t.kind === 'g' && isOpen(t)).map(t => t.key));
      S.lvl = g.depth + 1 > S.built.maxDepth ? 99 : g.depth + 1; S.closed.clear();
      for (const t of S.built.flat) if (t.kind === 'g' && t.key !== k && !was.has(t.key)) S.closed.add(t.key);
    } else S.closed.delete(k);
    render(); return;
  }
  const id = +tr.dataset.id;
  if (S.dMode === 'search' && !S.sTarget) { const f = findIt(id); if (f) { S.sGroup = f.st.key; S.sAfter = id; } S.sel = id; render(); return; }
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
document.addEventListener('click', e => { if (!e.target.closest('#ctx')) $('#ctx').style.display = 'none'; });
$('#selOff').onclick = () => { S.selMode = false; S.multi.clear(); render(); };

/* filtros */
$('#kPendBox').onclick = () => { S.filt = 'sem'; S.lvl = 99; S.closed.clear(); render(); };
$('#kCustoBox').onclick = () => { S.filt = 'custo'; S.lvl = 99; S.closed.clear(); render(); };

/* ---------- foco em etapas, níveis, filtros ---------- */
function setSeg() { /* níveis são desenhados em renderHeader */ }
/* 1.0.10: ao pular para um item/etapa (Localizar, Verificação, Revisão…), abre SÓ o caminho dele — o que estava fechado continua fechado
   (antes o app subia para “Tudo” e abria todas as etapas) */
function revealPath(keys, lvl) {
  const B = S.built; if (!B) return;
  const showAll = S.lvl >= 99 || S.lvl > B.maxDepth, isOp = t => !S.closed.has(t.key) && (t.depth < S.lvl || showAll);
  const keep = new Set(B.flat.filter(t => t.kind === 'g' && isOp(t)).map(t => t.key)); keys.forEach(k => k && keep.add(k));
  if (lvl > S.lvl) S.lvl = lvl;
  S.closed.clear(); for (const t of B.flat) if (t.kind === 'g' && !keep.has(t.key)) S.closed.add(t.key);
}
function revealItem(it) { revealPath(ancestors(it.parent).concat([it.parent]), 99); }
function saveFoco() { localStorage.setItem('rl-foco-' + S.pid, JSON.stringify([...S.foco])); }
function focoMenu() {
  const tops = S.built ? S.built.tops : [];
  $('#focoMenu').innerHTML = '<div style="font-weight:600;padding:4px 8px 6px">Escolha as etapas para focar</div>' + tops.map(t => `<label><input type="checkbox" value="${esc(t.key)}" ${S.foco.has(t.key) ? 'checked' : ''}><span class="tt">${t.n} ${esc(t.d)}</span><small>R$ ${brl(t.total)}${t.pend ? ` · ${t.pend} pend.` : ''}</small></label>`).join('') +
    '<div class="acts"><button class="btn sm" data-fa="all">Todas</button><button class="btn sm" data-fa="none">Nenhuma</button><div class="grow"></div><button class="btn sm pri" data-fa="ok">Aplicar</button></div>';
}
$('#focoBtn').onclick = e => { e.stopPropagation(); const m = $('#focoMenu'); if (!m.classList.contains('open')) focoMenu(); m.classList.toggle('open'); };
$('#focoMenu').onclick = e => {
  e.stopPropagation(); const a = e.target.closest('[data-fa]'); if (!a) return; const cbs = [...$('#focoMenu').querySelectorAll('input')];
  if (a.dataset.fa === 'all') cbs.forEach(c => c.checked = true); if (a.dataset.fa === 'none') cbs.forEach(c => c.checked = false);
  if (a.dataset.fa === 'ok') { const v = cbs.filter(c => c.checked).map(c => c.value); S.foco = new Set(v.length === cbs.length ? [] : v); saveFoco(); $('#focoMenu').classList.remove('open'); if (S.foco.size && S.lvl < 2) { S.lvl = 99; } $('#tw').scrollTop = 0; render(); toast(S.foco.size ? `Foco em ${S.foco.size} etapa(s). Fica lembrado neste orçamento.` : 'Mostrando o orçamento completo.'); }
};
$('#focoClear').onclick = () => { S.foco.clear(); saveFoco(); render(); };
$('#chips').onclick = e => { if (e.target.closest('[data-eyec]')) { S.hideCusto = !S.hideCusto; try { localStorage.setItem('rl-hidecusto', S.hideCusto ? '1' : ''); } catch (_) {} S.gStats = null; render(); toast(S.hideCusto ? 'Avisos de custo incompleto ocultos neste aparelho (os itens continuam na lista).' : 'Avisos de custo incompleto visíveis de novo.'); return; } if (e.target.closest('[data-eye]')) { S.hideExcl = !S.hideExcl; try { localStorage.setItem('rl-hideexcl', S.hideExcl ? '1' : ''); } catch (_) {} render(); toast(S.hideExcl ? 'Desconsiderados ocultos na vista Todos (o ⊘ cinza nas etapas mostra quantos há).' : 'Desconsiderados visíveis de novo.'); return; } const c = e.target.closest('[data-f]'); if (!c) return; S.filt = c.dataset.f; if (S.filt !== 'all') { S.lvl = 99; S.closed.clear(); } render(); };
$('#lvl').onclick = e => { const b = e.target.closest('[data-l]'); if (!b) return; S.lvl = +b.dataset.l; S.closed.clear(); if (S.pid) localStorage.setItem('rl-lvl-' + S.pid, S.lvl); render(); };
$('#fullBtn').onclick = () => { document.body.classList.add('full'); setTimeout(applyW, 50); };
$('#fullExit').onclick = () => { document.body.classList.remove('full'); setTimeout(applyW, 50); };
$('#kBdiBox').onclick = () => editBdi();
$('#moreBtn').onclick = e => { e.stopPropagation(); $('#expMenu').classList.remove('open'); $('#moreMenu').classList.toggle('open'); };
$('#moreMenu').onclick = e => { const x = e.target.closest('[data-x]'); if (!x) return; $('#moreMenu').classList.remove('open'); if (x.dataset.x === 'bdi') editBdi(); if (x.dataset.x === 'rename') renameProj(); if (x.dataset.x === 'prices') updatePrices(); if (x.dataset.x === 'rev') openRev(); if (x.dataset.x === 'newrev') rqNewDlg(proj()); if (x.dataset.x === 'revs') rqShow(rqRoot(proj())); };
$('#expBtn').onclick = e => { e.stopPropagation(); $('#moreMenu').classList.remove('open'); $('#expMenu').classList.toggle('open'); };
$('#expMenu').onclick = e => { const x = e.target.closest('[data-x]'); if (!x) return; $('#expMenu').classList.remove('open'); if (x.dataset.x === 'sint') exportCheck(); if (x.dataset.x === 'work') saveCopy(false); };
document.addEventListener('click', e => { if (!e.target.closest('.dd')) $$('.menu.open').forEach(m => m.classList.remove('open')); });
let fltT; $('#flt').oninput = e => { clearTimeout(fltT); fltT = setTimeout(() => { S.q = nrm(e.target.value).trim(); render(); }, 180); };

/* seleção múltipla */
$('#bApprove').onclick = async () => {
  const olds = [], rows = [], logs = []; let skip = 0;
  for (const id of S.multi) {
    const r = row(id); const sg = getSugg(r)[0]; const comp = sg && S.eng.comps.get(sg[0]);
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
  if (comp.b === 'COTAÇÃO') return `<div class="kv" style="font-size:13px"><div>Cotação</div><div><b>${esc(comp.c)}</b> ${cotTag(comp)}</div><div>Preço</div><div><b>${+comp.mp ? 'R$ ' + brl(+comp.mp) + ' / ' + esc(comp.u) : 'sem preço'}</b>${comp.uf && comp.uf !== 'RR' ? ' (' + esc(comp.uf) + ')' : ''}</div>${comp.forn ? `<div>Fornecedor</div><div>${esc(comp.forn)}</div>` : ''}${comp.dt ? `<div>Data</div><div>${brDate(comp.dt)}</div>` : ''}${comp.obs ? `<div>Observação</div><div>${esc(comp.obs)}</div>` : ''}</div><div style="margin-top:6px"><a style="cursor:pointer;color:#005A8A" data-opencot="${comp.id}">Abrir na tela de Cotações</a></div>`;
  if (!rows.length) return `<div class="muted">${comp.b === 'SINAPI' ? 'Abertura analítica não está na base importada; custo unitário da tabela sintética: ' : 'Sem insumos cadastrados; preço informado: '}<b>R$ ${brl(tot)}</b>${bad ? ` <span class="tag w">${ic('alert')}sem preço</span>` : ''}</div>`;
  return `<table class="mini"><thead><tr><th>Código</th><th>Descrição</th><th>Und</th><th class="r">Coef.</th><th class="r">Preço</th><th class="r">Subtotal</th></tr></thead><tbody>${rows.map(p => `<tr><td>${esc(p.code)}${p.kind === 'COMP' ? '<br><span class="muted" style="font-size:10.5px">aux.</span>' : ''}</td><td>${esc(p.desc)}${p.missing ? ` <span class="tag w">${ic('alert')}sem preço</span>` : ''}</td><td>${esc(p.unit)}</td><td class="r">${String(p.coef).replace('.', ',')}</td><td class="r">${brl(p.price)}</td><td class="r">${brl(p.sub)}</td></tr>`).join('')}</tbody><tfoot><tr><td colspan="5">Custo unitário${comp.b === 'SINAPI' ? ' (sintético SINAPI: ' + brl(tot) + ')' : ''}</td><td class="r">${brl(comp.b === 'SINAPI' ? rows.reduce((a, p) => a + p.sub, 0) : tot)}</td></tr></tfoot></table>`;
}
function renderDrawer() {
  const dw = $('#drawer');
  if (S.dMode === 'search') { renderSearch(dw); return; }
  if (S.dMode === 'verif') { renderVerif(dw); return; }
  const r = S.sel && row(S.sel); const f = r && findIt(r.id);
  if (!r || !f || (S.multi.size > 1)) { dw.classList.add('hidden'); dw.innerHTML = ''; return; }
  dw.classList.remove('hidden');
  const it = f.it, p = proj();
  let h = `<div class="dhead"><div style="flex:1;min-width:0"><div class="n">Item ${it.n} · ${bankPill(r.bank)} ${esc(r.code || '')}</div><h3>${esc(r.d)}</h3><div style="margin-top:6px">${stTag(it)}</div></div>${wideBtn()}<button class="iconbtn" id="dClose" title="Fechar">${ic('x')}</button></div><div class="dbody">`;
  h += `<div class="sb" style="padding-top:12px"><div class="grid4"><div class="fld"><small>Und</small><div class="ro">${esc(r.u)}</div></div><div class="fld"><small>Quantidade</small><input id="dQty" value="${qfmt(r.qty)}" inputmode="decimal"></div><div class="fld"><small>V. unit.</small><div class="ro">${r.code ? brl(it.price) : '—'}</div></div><div class="fld"><small>BDI</small><div class="ro">${brl(it.bdi)}%${r.bdi != null ? ' <span class="muted" style="font-weight:400">do item</span>' : ''}</div></div></div>
    ${r.fp != null && r.pm !== 'base' && r.code ? (() => { const c = S.eng.comp(r.code, r.bank); const bp = c && !it.of ? S.eng.compPrice(c.id)[0] : null; return `<div class="cmp"><span>Preço unitário (do OrçaFascio)</span><b>R$ ${brl(r.fp)}</b>${bp != null ? `<span>Mesma composição na base do app</span><b>R$ ${brl(bp)}</b>` : ''}${r.onum && r.onum !== it.n ? `<span>Item no arquivo original</span><b>${esc(r.onum)}</b>` : ''}</div>`; })() : ''}
    ${it.of ? `<div class="alert" style="background:#ECEEF1;color:#3E4A56">${ic('file')}<div><b>Composição só existe no OrçaFascio.</b> Está na base própria do app com o preço do arquivo e <b>sem insumos</b>. O item entra no total normalmente. Para completar a abertura: Importar › Composições do OrçaFascio.</div></div>` : ''}
    <div class="orig">Origem: <b>${esc((r.grp && r.grp.length ? r.grp : [r.disc, r.sub]).join(' / '))}</b>${r.src ? ` · ${esc(r.src)}` : ''}<br>Texto original: <b>${esc(r.odesc || r.d)}</b>${r.oqty != null && +r.oqty !== +r.qty ? `<br>Quantidade original: <b>${qfmt(r.oqty)}</b>` : ''}</div></div>`;
  h += memoSec(r);
  if (r.mem && r.mem.length) h += sec('mem', 'list', 'Itens da lista dentro desta linha', `(${r.mem.length})`, memHtml(r), false);
  if (it.status === STATUS.SEM || it.status === STATUS.REV) {
    let s = '';
    if (it.status === STATUS.REV) s += `<div class="alert">${ic('alert')}<div><b>Atenção:</b> ${esc(r.warn)}. Confira se a composição atual serve ou troque.</div></div><div style="display:flex;gap:6px;margin:8px 0 10px;flex-wrap:wrap"><button class="btn sm" data-keep>${ic('check')}Manter vínculo atual</button><button class="btn sm" data-search>${ic('search')}Trocar composição</button></div>`;
    const sg = getSugg(r).filter(x => S.eng.comps.has(x[0]));
    const jb = ''; /* 1.0.7: quadro “Juntar com um item desta etapa” retirado a pedido (juntar fica pela seleção de vários) */
    if (!sg.length) s += jb;
    if (sg.length) {
      const cS = sg.filter(x => S.eng.comps.get(x[0]).b === 'SINAPI').length;
      s += `<div class="minichips" data-sugf><span data-v="all" class="${S.sugF === 'all' ? 'on' : ''}">Todas <b>${sg.length}</b></span><span data-v="SINAPI" class="${S.sugF === 'SINAPI' ? 'on' : ''}">${ic('db', 'width:12px;height:12px')}SINAPI <b>${cS}</b></span><span data-v="PRÓPRIO" class="${S.sugF === 'PRÓPRIO' ? 'on' : ''}">${ic('bld', 'width:12px;height:12px')}Própria <b>${sg.length - cS}</b></span>${it.status === STATUS.SEM ? `<button class="btn sm topsearch" data-search>${ic('search')}Buscar outra</button>` : ''}</div>${jb}<div class="sugs">`;
      const shown = sg.filter(x => S.sugF === 'all' || S.eng.comps.get(x[0]).b === S.sugF);
      if (!shown.length) s += `<div class="muted">Nenhuma sugestão desta base.</div>`;
      shown.forEach(([cid, sc, w]) => {
        const c = S.eng.comps.get(cid), [pr, prBad] = S.eng.compPrice(cid), k = sg.findIndex(x => x[0] === cid);
        const uw = unitkey(c.u) !== unitkey(r.u) ? [`Unidade: ${r.u} × ${c.u}`] : [];
        const ws = uw.concat(w || []);
        s += `<div class="sug"><div class="top1">${bankPill(c.b)}<b>${esc(c.c)}</b><span class="score" title="Semelhança com o texto original">${sc}%<i><b style="width:${sc}%"></b></i></span></div><div class="sub1"><span>${esc(c.u)}${prBad ? '' : ` · R$ ${brl(pr)}`}</span>${prBad ? `<span class="tag w">${ic('alert')}sem preço na base</span>` : ''}${usesTag(c)}</div><div class="d">${esc(c.d)}</div>${ws.map(x => `<div class="alert">${ic('alert')}${esc(x)}</div>`).join('')}<div class="meta"><button class="btn sm ${k === 0 && !ws.length ? 'pri' : ''}" data-use="${cid}">${ic('link')}Usar esta</button>${k === 0 ? '<span>Mais parecida</span>' : ''}</div></div>`;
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
  const ra = (S.alertBy && S.alertBy.get(r.id)) || [];
  if (ra.length || r.just) {
    let s = '';
    for (const a of ra) {
      s += `<div class="alert" style="margin-bottom:6px">${ic('alert')}<div style="flex:1"><b>${RLVerify.TYPES[a.k].t}:</b> ${esc(a.msg)}${a.k === 'zero' ? '<br><span class="muted">Informe a quantidade — item com quantidade zerada não pode ficar no orçamento.</span>' : ''}</div></div>`;
      if (a.k === 'qtd') s += `<div style="display:flex;gap:6px;margin:0 0 10px"><input id="justTx" placeholder="Justificativa (ex.: agrupei com o item 1.2.3)" style="flex:1;border:1px solid #C3CAD0;border-radius:6px;padding:6px 8px"><button class="btn sm pri" data-just>Justificar</button></div>`;
      else if (a.k === 'lista') s += `<div style="margin:0 0 10px"><button class="btn sm" data-lok="${a.li}">Está certo</button></div>`;
      else if (a.k === 'compo') s += `<div style="margin:0 0 10px;display:flex;gap:6px"><button class="btn sm" data-search>${ic('search')}Buscar versão COMP</button><button class="btn sm" data-ack="compo">Manter assim</button></div>`;
      else if (a.k !== 'zero') s += `<div style="margin:0 0 10px"><button class="btn sm" data-ack="${a.k}">${a.k === 'peso' || a.k === 'ress' ? 'Ciente' : 'Está certo, ignorar'}</button></div>`;
    }
    if (r.just) s += `<div class="muted" style="font-size:12px">Justificativa da quantidade: <b>${esc(r.just)}</b> <a style="cursor:pointer;color:#005A8A" data-unjust>remover</a></div>`;
    if (S.fromVerif) s += `<div style="margin-top:6px"><a style="cursor:pointer;color:#005A8A;font-weight:600" data-backverif>← Voltar à verificação</a></div>`;
    h += sec('alerts', 'alert', 'Verificação', ra.length ? `(${ra.length})` : '', s, false);
  }
  h += sec('obs', 'msg', 'Observação do item', r.obs ? '•' : '', `<textarea class="auto" id="obs" placeholder="Escreva uma observação…">${esc(r.obs || '')}</textarea>`, !r.obs);
  h += sec('hist', 'clock', 'Histórico', '', `<ul class="hist" id="histList"><li class="muted">Carregando…</li></ul>`, true);
  h += `</div><div class="dfoot"><button class="btn sm ghost" data-ex>${ic(r.excl ? 'check' : 'eyeoff')}${r.excl ? 'Reconsiderar' : 'Desconsiderar'}</button><div class="grow"></div><button class="btn sm ghost" data-mv="-1" title="Mover para cima">${ic('up')}</button><button class="btn sm ghost" data-mv="1" title="Mover para baixo">${ic('chev')}</button><button class="btn sm ghost" data-del title="Excluir item">${ic('trash')}</button></div>`;
  dw.innerHTML = h;
  const ta = $('#obs'); if (ta) { autoGrow(ta); ta.oninput = () => autoGrow(ta); ta.onblur = () => setObs(row(r.id), ta.value); }
  const dq = $('#dQty'); if (dq) dq.onchange = () => setQty(row(r.id), dq.value);
  const rm = $('#remember'); if (rm) rm.onchange = () => localStorage.setItem('rl-remember', rm.checked ? '1' : '0');
  if (!(secState.hist ?? true)) loadHist(r);
  memoAfterDraw();
}
async function loadHist(r) {
  const all = await S.store.changes(r.pid); const mine = all.filter(c => c.rid === r.id).reverse();
  const el = $('#histList'); if (!el) return;
  el.innerHTML = mine.length ? mine.map(c => `<li><span class="dt">${dmy(c.at)}</span><span>${esc(c.action)}${c.details ? ' — ' + esc(c.details) : ''}${c.dev === 'tablet' ? ' <span class="muted">(tablet)</span>' : ''}</span></li>`).join('') : '<li class="muted">Sem registros para este item.</li>';
}
function autoGrow(t) { t.style.height = 'auto'; const m = 8 * 19 + 14; t.style.height = Math.min(t.scrollHeight, m) + 'px'; t.style.overflowY = t.scrollHeight > m ? 'auto' : 'hidden'; }
$('#drawer').addEventListener('click', async e => {
  if (S.dMode === 'search') { searchClick(e); return; }
  if (S.dMode === 'verif') {
    if (e.target.closest('#vClose')) { S.dMode = 'item'; S.fromVerif = false; S.sel = null; render(); return; }
    if (e.target.closest('#dWide')) { toggleWide(); return; }
    const sh = e.target.closest('.sh'); if (sh) { const s = sh.parentElement; s.classList.toggle('closed'); secState[s.dataset.sec] = s.classList.contains('closed'); return; }
    const va = e.target.closest('[data-va]'); if (va) { const id = +va.dataset.va; S.dMode = 'item'; S.sel = id; const it = S.built.index.get(id); if (it) { revealItem(it); if (S.foco.size && !S.foco.has(topKey(it.parent))) S.foco.add(topKey(it.parent)); } S.filt = 'all'; render(); const tr = document.querySelector(`#tb tr[data-id="${id}"]`); tr && tr.scrollIntoView({ block: 'center' }); const al = $('#drawer [data-sec="alerts"]'); al && al.scrollIntoView({ block: 'start' }); }
    return;
  }
  const r = row(S.sel); if (!r) return; const t = e.target;
  if (t.closest('#dClose')) { S.sel = null; render(); return; }
  if (t.closest('#dWide')) { toggleWide(); return; }
  const sh = t.closest('.sh'); if (sh) { const s = sh.parentElement; s.classList.toggle('closed'); secState[s.dataset.sec] = s.classList.contains('closed'); if (s.dataset.sec === 'hist' && !secState.hist) loadHist(r); return; }
  const sf = t.closest('[data-sugf] [data-v]'); if (sf) { S.sugF = sf.dataset.v; renderDrawer(); return; }
  const u = t.closest('[data-use]');
  if (u) {
    const cid = +u.dataset.use, comp = S.eng.comps.get(cid), w = (getSugg(r).find(x => x[0] === cid) || [])[2] || [];
    const n = await link(r, comp, w, $('#remember') ? $('#remember').checked : true); if (n < 0) return; const lr = row(r.id);
    render(); toast(`Vinculado a ${comp.c}${n ? ` · e mais ${n} item(ns) iguais${S.lastIguais ? ' (' + S.lastIguais + ')' : ''}` : ''}${S.lastMerge ? ' · juntado com a linha igual da etapa' : ''}${lr && lr.warn ? ' · ficou em “Revisar vínculo”' : ''}${S.lastRuleUpd ? ' · regra da ' + S.lastRuleUpd + ' atualizada' : ''}`, 'Desfazer', doUndo);
    await learnEquiv(w); if (row(r.id) && !row(r.id).del && !(await offerFamily(row(r.id), comp))) nextPending(r.id); return;
  }
  if (t.closest('[data-search]')) { openSearch(r); return; }
  const jn = t.closest('[data-join]'); if (jn) { await joinWith(r, row(+jn.dataset.join)); return; }
  if (t.closest('[data-just]')) { const tx = ($('#justTx').value || '').trim(); if (!tx) return toast('Escreva a justificativa.'); const old = snap(r), nr = snap(r); nr.just = tx; pushUndo('justificar', [old]); await commit([nr], [L(r, 'JUSTIFICATIVA', `Quantidade ${qfmt(r.qty)} × lista ${qfmt(r.oqty)}: ${tx}`)]); render(); toast('Justificativa registrada.'); return; }
  if (t.closest('[data-unjust]')) { const old = snap(r), nr = snap(r); delete nr.just; pushUndo('justificativa', [old]); await commit([nr], [L(r, 'JUSTIFICATIVA', 'removida')]); render(); return; }
  const ak = t.closest('[data-ack]'); if (ak) { const old = snap(r), nr = snap(r); nr.ack = Object.assign({}, r.ack, { [ak.dataset.ack]: true }); pushUndo('verificação', [old]); await commit([nr], [L(r, 'VERIFICAÇÃO', RLVerify.TYPES[ak.dataset.ack].t + ' — marcado como certo')]); render(); toast('Alerta resolvido.', 'Desfazer', doUndo); return; }
  if (t.closest('[data-backverif]')) { openVerif(); return; }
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

/* ---------- aprender por família ---------- */
const famKey = s => nrm(s).replace(/\b(joelho|curva|cotovelo|te)\s+(45|90)\b/g, '$1 $2 graus').replace(/\b(45|90)\s*(?:graus|[°º])/g, (m, a) => a === '45' ? ' angq ' : ' angn ').replace(/\b(dn|de|x|mm|pol|polegadas?)\b/g, ' ').replace(/\d+(?:[.,/]\d+)*\s*(?:["”″])?/g, '#').replace(/[^a-z#]+/g, ' ').replace(/(# )+#/g, '#').replace(/\s+/g, ' ').trim();
const dimsOf = s => [...RLMatch.signature(s)[1]].sort().join('x');
function famIndex() {
  if (S.famIdx) return S.famIdx; const m = new Map();
  for (const c of S.eng.comps.values()) { const k = c.b + '\u0001' + famKey(c.d); if (!m.has(k)) m.set(k, []); m.get(k).push(c); }
  return (S.famIdx = m);
}
async function offerFamily(r, comp) {
  if (!r || !comp) return false;
  const fk = famKey(r.odesc || r.d), fam = famIndex().get(comp.b + '\u0001' + famKey(comp.d)) || [];
  if (fam.length < 2) return false;
  const byDim = new Map(); for (const c of fam) { const d = dimsOf(c.d); if (d && !byDim.has(d)) byDim.set(d, c); }
  const cand = projRows().filter(o => o.id !== r.id && !o.code && !o.excl && !o.del && famKey(o.odesc || o.d) === fk);
  if (!cand.length) return false;
  const par = it => (S.built.index.get(it) || {}).parent, myP = par(r.id);
  const items = cand.map(o => { const d = dimsOf(o.odesc || o.d), c = d && byDim.get(d); return { o, c, w: c ? RLMatch.warnings(o.odesc || o.d, c.d, pathOf(o).join(' ')) : [], same: par(o.id) === myP, g: groupLabel(par(o.id)) }; }).sort((a, b) => b.same - a.same);
  const okN = items.filter(x => x.c).length;
  const html = `<div class="muted" style="margin-bottom:8px">Você vinculou <b>${esc((r.odesc || r.d).slice(0, 70))}</b> a <b>${esc(comp.c)}</b>. Há ${cand.length} item(ns) da mesma família com outras medidas. Proposta:</div>
  <div class="famlist">${items.map((x, i) => `<label class="famrow ${x.c ? '' : 'no'}"><input type="checkbox" data-fi="${i}" ${x.c && !x.w.length && x.same ? 'checked' : ''} ${x.c ? '' : 'disabled'}><div><div>${esc((x.o.odesc || x.o.d).slice(0, 90))} <span class="muted">· ${qfmt(x.o.qty)} ${esc(x.o.u)}${x.same ? '' : ` · <b>${esc(x.g)}</b> (outra etapa — confira)`}</span></div>${x.c ? `<div class="muted" style="font-size:12px">→ ${bankPill(x.c.b)} <b>${esc(x.c.c)}</b> ${esc(x.c.d.slice(0, 90))}${x.w.length ? ` <span class="tag w">${esc(x.w.join(' · '))}</span>` : ''}</div>` : `<div style="font-size:12px;color:#8A4F0E">Esta medida não existe nessa família — vincule pela busca.</div>`}</div></label>`).join('')}</div>`;
  const box = confirmBox('Vincular a família', html, `Vincular os marcados`);
  const ok = await box; if (!ok) return true;
  const sel = S.famPick || []; const rows = [], olds = [], logs = [];
  for (const i of sel) { const x = items[i]; if (!x || !x.c) continue; olds.push(snap(x.o)); const nr = linkRow(x.o, x.c, x.w); nr.reason = 'Família (' + comp.c + ')'; rows.push(nr); logs.push(L(x.o, 'VÍNCULO', `${x.c.c} (${x.c.b}) — pela família de ${comp.c}`)); }
  if (!rows.length) return true;
  pushUndo('família', olds); await commit(rows, logs); render(); toast(`${rows.length} item(ns) da família vinculados.`, 'Desfazer', doUndo); nextPending(r.id);
  return true;
}

/* ---------- modo conferência ---------- */
function confQueue() {
  const B = S.built; const out = [];
  for (const it of B.flat) { if (it.kind !== 'i') continue; const st = it.status; if (!isPend(st)) continue; if (S.foco.size && !S.foco.has(topKey(it.parent))) continue; if (S.cSkip && S.cSkip.has(it.r.id)) continue; out.push(it); }
  return out;
}
function openConf() {
  S.cSkip = new Set(); S.cHist = []; S.cDone = 0; S.cF = S.cF || 'all'; S.cSearch = false;
  let el = $('#conf'); if (!el) { el = document.createElement('div'); el.id = 'conf'; document.body.appendChild(el); el.addEventListener('click', confClick); el.addEventListener('input', confInput); }
  el.classList.add('on'); S.cCur = (confQueue()[0] || {}).r; S.cCur = S.cCur && S.cCur.id; drawConf();
}
function closeConf() { $('#conf').classList.remove('on'); S.cCur = null; render(); }
function drawConf() {
  const el = $('#conf'), q = confQueue(), tot = q.length + S.cDone;
  if (S.cCur && !q.find(it => it.r.id === S.cCur)) S.cCur = q[0] && q[0].r.id;
  if (!S.cCur) S.cCur = q[0] && q[0].r.id;
  const head = `<div class="chead"><div><b>Modo conferência</b> <span class="muted">${S.foco.size ? 'disciplinas em foco' : 'todo o orçamento'}</span></div><div class="cprog"><i style="width:${tot ? S.cDone / tot * 100 : 100}%"></i></div><span class="muted">${S.cDone} feitos · ${q.length} restantes</span><button class="btn" data-c="close">${ic('x')}Sair</button></div>`;
  if (!S.cCur) { el.innerHTML = head + `<div class="cbody"><div class="cend"><h2>${ic('check')} Conferência concluída</h2><p>${S.cDone} item(ns) resolvidos nesta rodada${S.cSkip.size ? `, ${S.cSkip.size} pulado(s)` : ''}.</p><button class="btn pri" data-c="close">Voltar ao orçamento</button>${S.cSkip.size ? ' <button class="btn" data-c="again">Rever os pulados</button>' : ''}</div></div>`; return; }
  const r = row(S.cCur), it = S.built.index.get(r.id);
  let sg = getSugg(r); if (S.cF !== 'all') sg = sg.filter(x => { const c = S.eng.comps.get(x[0]); return c && (S.cF === 'SINAPI' ? c.b === 'SINAPI' : c.b !== 'SINAPI'); });
  let body = `<div class="citem"><div class="muted">Item ${it.n} · ${esc(groupLabel(it.parent))}</div><h2>${esc(r.odesc || r.d)}</h2><div class="cmeta"><span>${qfmt(r.qty)} ${esc(r.u)}</span>${r.code ? `<span>vinculado a ${bankPill(r.bank)} <b>${esc(r.code)}</b>${r.warn ? ` <span class="tag w">${esc(r.warn)}</span>` : ''}</span>` : ''}</div></div>
  <div class="cbar"><div class="seg" data-cf>${['all', 'SINAPI', 'PROPRIA'].map(v => `<button data-v="${v}" class="${S.cF === v ? 'on' : ''}">${v === 'all' ? 'Todas' : v === 'SINAPI' ? 'SINAPI' : 'Própria'}</button>`).join('')}</div>
  <button class="btn" data-c="search">${ic('search')}Buscar outra</button><span style="flex:1"></span><button class="btn" data-c="prev" ${S.cHist.length ? '' : 'disabled'}>‹ Anterior</button><button class="btn" data-c="excl">Desconsiderar</button><button class="btn" data-c="skip">Pular ›</button></div>`;
  if (S.cSearch) body += `<div class="csearch"><input id="cq" value="${esc(S.cQ != null ? S.cQ : (r.odesc || r.d))}" placeholder="Buscar composição"><div id="cres"></div></div>`;
  body += `<div class="ccards">${sg.length ? sg.slice(0, 8).map(([cid, sc, w], i) => { const c = S.eng.comps.get(cid); if (!c) return ''; const pr = S.eng.compPrice(c.id)[0]; return `<div class="ccard ${i === 0 && !w.length ? 'best' : ''}"><div class="ct">${bankPill(c.b)} <b>${esc(c.c)}</b> <span class="muted">${esc(c.u)} · R$ ${brl(pr)}</span></div><div class="cd">${esc(c.d)}</div>${w.length ? `<div class="tag w">${esc(w.join(' · '))}</div>` : ''}<button class="btn pri" data-cuse="${c.id}">Usar esta</button></div>`; }).join('') : '<div class="muted" style="padding:20px">Nenhuma sugestão para este filtro. Use “Buscar outra”.</div>'}</div>`;
  el.innerHTML = head + `<div class="cbody">${body}</div>`;
  if (S.cSearch) { confSearch(); const i = $('#cq'); i.focus(); }
}
function confSearch() {
  const r = row(S.cCur), q = $('#cq').value; S.cQ = q;
  const res = searchComps(q, S.cF === 'all' ? null : S.cF === 'SINAPI' ? 'SINAPI' : 'PRÓPRIO', 12, null, ctxOf(r));
  const words = res.words || [];
  $('#cres').innerHTML = (res.res || []).map(c => `<div class="sres" data-cuse="${c.id}"><div class="a">${bankPill(c.b)}<b>${esc(c.c)}</b><span class="muted">${esc(c.u)} · ${res.pct.get(c.id) || ''}%</span></div><div class="d">${hilite(c.d, words)}</div></div>`).join('') || '<div class="muted">Nada encontrado.</div>';
}
let cqT; function confInput(e) { if (e.target.id === 'cq') { clearTimeout(cqT); cqT = setTimeout(confSearch, 200); } }
async function confClick(e) {
  const t = e.target, b = t.closest('[data-c]'), a = b && b.dataset.c;
  const r = S.cCur && row(S.cCur);
  if (a === 'close') return closeConf();
  if (a === 'again') { S.cSkip = new Set(); S.cCur = null; return drawConf(); }
  const f = t.closest('[data-cf] [data-v]'); if (f) { S.cF = f.dataset.v; return drawConf(); }
  if (!r) return;
  if (a === 'search') { S.cSearch = !S.cSearch; S.cQ = null; return drawConf(); }
  if (a === 'skip') { S.cSkip.add(r.id); S.cHist.push(r.id); S.cCur = null; S.cSearch = false; return drawConf(); }
  if (a === 'prev') { const id = S.cHist.pop(); if (id != null) { S.cSkip.delete(id); S.cCur = id; S.cSearch = false; } return drawConf(); }
  if (a === 'excl') { await toggleEx([r.id]); S.cDone++; S.cHist.push(r.id); S.cCur = null; S.cSearch = false; render(); return drawConf(); }
  const u = t.closest('[data-cuse]');
  if (u) {
    const comp = S.eng.comps.get(+u.dataset.cuse); if (!comp) return;
    const w = RLMatch.warnings(r.odesc || r.d, comp.d, pathOf(r).join(' '));
    const n = await link(r, comp, w, localStorage.getItem('rl-remember') !== '0'); if (n < 0) return; S.cDone += 1 + n; S.cHist.push(r.id); S.cSearch = false; render();
    toast(`Vinculado a ${comp.c}${n ? ` · e mais ${n} iguais` : ''}`, 'Desfazer', async () => { await doUndo(); drawConf(); });
    await learnEquiv(w); const before = confQueue().length; await offerFamily(row(r.id), comp); S.cDone += Math.max(0, before - confQueue().length);
    S.cCur = null; drawConf();
  }
}

/* aprender equivalência: vinculou peça de outro tipo/material → pergunta se vale daqui para frente */
async function learnEquiv(w) {
  const m = (w || []).map(x => /^(Tipo|Material): (\S+) × (\S+)$/.exec(x)).find(Boolean); if (!m) return;
  const a = m[2].replace('ferro_maleavel', 'maleavel'), b = m[3].replace('ferro_maleavel', 'maleavel'); if (S.eq.same(a, b)) return;
  if (await confirmBox('Aprender equivalência', `Você vinculou um item de <b>${esc(a)}</b> a uma composição de <b>${esc(b)}</b>.<br><br>Considerar <b>${esc(a)} = ${esc(b)}</b> daqui para frente na busca e nas sugestões?`, 'Sim, considerar')) { await saveEquiv(S.eq.groups.concat([[a, b]])); toast(`Equivalência salva: ${a} = ${b}`); }
}
/* ---------- verificação do orçamento ---------- */
function openVerif() { S.dMode = 'verif'; S.fromVerif = true; if (S.vDisc == null) S.vDisc = S.foco.size === 1 ? [...S.foco][0] : 'all'; $('#drawer').innerHTML = ''; render(); }
$('#kVerBox').onclick = () => openVerif();
$('#confBtn').onclick = () => { if (!confQueue().length) return toast('Nenhum item pendente' + (S.foco.size ? ' nas disciplinas em foco.' : '.')); openConf(); };

/* ---------- busca no painel lateral ---------- */
function openSearch(target) {
  S.dMode = 'search'; S.sTarget = target || null; S.sPick = null; S.sIdx = 0; S.sF = 'all';
  const cur = S.sel && findIt(S.sel);
  if (!S.sTarget) { const firstG = S.built && S.built.flat.find(x => x.kind === 'g' && (!S.foco.size || S.foco.has(topKey(x.key)))); S.sGroup = cur ? cur.it.parent : (firstG ? firstG.key : null); }
  S.sQ = S.sTarget ? (S.sTarget.odesc || S.sTarget.d) : ''; S.sEx = new Set();
  $('#drawer').innerHTML = ''; render();
  setTimeout(() => { const i = $('#sIn'); if (i) { i.focus(); i.select(); } }, 30);
}
function closeSearch() { S.sJoin = null; S.sSwap = null; S.revBack = false; S.sAfter = null; S.dMode = 'item'; S.sPick = null; if (S.sTarget) S.sel = S.sTarget.id; S.sTarget = null; $('#drawer').innerHTML = ''; render(); }
function groupLabel(key) { const g = S.built && S.built.index.get(key); return g ? `${g.n} ${g.d}` : ''; }
function searchComps(q, bank, limit = 80, ex, ctx) {
  if (!String(q || '').trim()) return { res: [], cS: 0, cP: 0, words: [], pct: new Map() };
  const cot = bank === 'COTAÇÃO' || bank === 'all' || !bank;
  const R = S.searcher.search(q, { bank: bank === 'COTAÇÃO' ? 'all' : bank, limit, exclude: ex, ctx });
  /* 1.0.8: cotações também por trecho de código/descrição/fornecedor (ex.: “cot 1252”, “refnet a72”) */
  const ws = nrm(q).split(/\s+/).filter(w => w && !(ex && ex.has(w))), ch = [];
  if (ws.length) for (const c of S.base.comps) if (c.b === 'COTAÇÃO') { const t = nrm(c.c + ' ' + (c.sec || '') + ' ' + c.d + ' ' + (c.forn || '')); if (ws.every(w => t.includes(w))) ch.push(c); }
  const fromR = R.res.map(x => x.c), seen = new Set(), res = [];
  const pushU = c => { if (!seen.has(c.id)) { seen.add(c.id); res.push(c); } };
  /* as cotações que têm todas as palavras digitadas vêm primeiro */
  if (bank === 'COTAÇÃO') { ch.forEach(pushU); fromR.filter(c => c.b === 'COTAÇÃO').forEach(pushU); }
  else { if (cot) ch.slice(0, 30).forEach(pushU); fromR.forEach(pushU); }
  const cC = new Set(fromR.filter(c => c.b === 'COTAÇÃO').map(c => c.id).concat(ch.map(c => c.id))).size;
  return { res: res.slice(0, Math.max(limit, 30)), cS: R.counts.SINAPI, cP: R.counts['PRÓPRIO'], cC, words: R.words, measures: R.measures, pct: new Map(R.res.map(x => [x.c.id, x.pct])) };
}
const sCtx = () => S.sTarget ? ctxOf(S.sTarget) : (S.sGroup || '').split('\u0001').join(' ');
function hilite(text, words) {
  /* 1.0.9: números também (ex.: 90, 25, 150) — inteiros, sem pegar pedaço de outro número */
  let h = esc(text); const ws = words.filter(w => w.length > 2 || /^\d+([.,]\d+)?$/.test(w)).map(w => w.replace(/[.*+?^${}()|[\]\\]/g, ''));
  if (!ws.length) return h;
  const base = RLSearch.nrm(h); const marks = [];
  for (const w of ws) { const re = new RegExp(/^\d/.test(w) ? '(?<![\\d,.])' + w + '(?![\\d])' : '\\b' + w, 'g'); let m; while ((m = re.exec(base))) marks.push([m.index, m.index + w.length]); }
  marks.sort((a, b) => b[0] - a[0]); for (const [a, b] of marks) h = h.slice(0, a) + '<b>' + h.slice(a, b) + '</b>' + h.slice(b);
  return h;
}
function renderSearch(dw) {
  dw.classList.remove('hidden');
  if (!$('#sIn')) {
    dw.innerHTML = `<div class="dhead"><div style="flex:1"><div class="n">Busca nas bases</div><h3>Buscar composição</h3></div>${wideBtn()}<button class="iconbtn" id="sClose" title="Fechar">${ic('x')}</button></div>
    <div class="sbox">${ic('search', 'color:#52616B')}<input id="sIn" placeholder="Código ou descrição" value="${esc(S.sQ)}" enterkeyhint="search"></div>
    <div class="scot"><button class="btn sm cotb" id="sCotNew">+ Nova cotação</button><span class="muted">cadastra e já usa neste item</span></div><div class="smode" id="sMode"></div><div style="padding:0 14px" id="sChips"></div><div class="dbody" style="padding-top:0"><div class="slist" id="sList"></div></div>
    <div class="dfoot muted" style="font-size:11.5px" id="sFoot"></div>`;
    const i = $('#sIn'); let tm;
    i.oninput = () => { clearTimeout(tm); tm = setTimeout(() => { S.sQ = i.value; S.sEx = new Set(); S.sIdx = 0; S.sPick = null; drawSearch(); }, 150); };
    i.onkeydown = e => { const res = searchComps(S.sQ, S.sF, 80, S.sEx, sCtx()).res; if (e.key === 'ArrowDown') { S.sIdx = Math.min(S.sIdx + 1, res.length - 1); drawSearch(); e.preventDefault(); } if (e.key === 'ArrowUp') { S.sIdx = Math.max(S.sIdx - 1, 0); drawSearch(); e.preventDefault(); } if (e.key === 'Enter' && res[S.sIdx]) choose(res[S.sIdx].id); if (e.key === 'Escape') { closeSearch(); e.stopPropagation(); } };
  } else { const w = $('#dWide'); if (w) w.outerHTML = wideBtn(); }
  $('#sMode').innerHTML = S.sSwap ? `${ic('link')}Trocar a composição de ${S.sSwap.length} item(ns) — toque na nova composição` : S.sJoin ? `${ic('link')}Juntar ${S.sJoin.length} itens numa composição — toque na composição` : S.sTarget ? `${ic('link')}Vincular ao item: “${esc((S.sTarget.odesc || S.sTarget.d).slice(0, 70))}” (${esc(S.sTarget.u)})` : S.sAfter && row(S.sAfter) ? `${ic('plus')}Inserir abaixo de&nbsp;<b>${esc((findIt(S.sAfter) || { it: { n: '' } }).it.n)}</b>&nbsp;— ${esc(String(row(S.sAfter).d).slice(0, 50))}… · ${esc(groupLabel(S.sGroup))}` : `${ic('plus')}Inserir em&nbsp;<b>${esc(groupLabel(S.sGroup))}</b>`;
  $('#sFoot').textContent = S.sTarget || S.sJoin || S.sSwap ? '' : 'Para mudar o destino, toque numa subetapa ou num item da tabela.';
  drawSearch();
}
function drawSearch() {
  const { res, cS, cP, cC, words, measures, pct } = searchComps(S.sQ, S.sF, 80, S.sEx, sCtx());
  const allW = S.sQ.trim() ? RLSearch.consulta(S.sQ, S.eq).words.concat(S.sQ.match(/\d+(?:[.,]\d+)?/g) || []) : [];
  $('#sChips').innerHTML = (allW.length ? `<div class="wchips" data-wc>${allW.map(w => `<span class="${S.sEx.has(w) ? 'off' : ''}" data-w="${esc(w)}" title="${S.sEx.has(w) ? 'Tocar para usar de novo' : 'Tocar para tirar da busca'}">${esc(RLSearch.label(w))}${S.sEx.has(w) ? '' : ' ✕'}</span>`).join('')}</div>` : '') + `<div class="minichips" data-sf><span data-v="all" class="${S.sF === 'all' ? 'on' : ''}">Todas <b>${cS + cP + (cC || 0)}</b></span><span data-v="SINAPI" class="${S.sF === 'SINAPI' ? 'on' : ''}">${ic('db', 'width:12px;height:12px')}SINAPI <b>${cS}</b></span><span data-v="PRÓPRIO" class="${S.sF === 'PRÓPRIO' ? 'on' : ''}">${ic('bld', 'width:12px;height:12px')}Própria <b>${cP}</b></span><span data-v="COTAÇÃO" class="${S.sF === 'COTAÇÃO' ? 'on' : ''}">${ic('tagc', 'width:12px;height:12px')}Cotação <b>${cC || 0}</b></span></div>`;
  const tU = S.sTarget ? unitkey(S.sTarget.u) : null;
  $('#sList').innerHTML = res.map((c, i) => {
    const [pr, bad] = S.eng.compPrice(c.id);
    return `<div class="sres ${i === S.sIdx ? 'on' : ''}" data-c="${c.id}"><div class="a">${bankPill(c.b)}<b>${esc(c.c)}</b><span class="muted">${esc(c.u)}</span>${pct.get(c.id) ? `<span class="muted" style="font-size:11px">${pct.get(c.id) >= 99 && pct.get(c.id) === 100 ? '' : pct.get(c.id) + '%'}</span>` : ''}${tU && unitkey(c.u) !== tU ? `<span class="tag w">${ic('alert')}und. diferente</span>` : ''}<span class="p">${bad ? `<span class="tag w">${ic('alert')}sem preço</span>` : 'R$ ' + brl(pr)}</span></div><div class="d">${hilite(c.d, words || [])}</div>${S.sPick === c.id ? `<div class="ins">Quantidade <input id="qIn" value="1" inputmode="decimal"> <span class="muted">${esc(c.u)}</span><div class="grow"></div><button class="btn sm" data-cancel>Cancelar</button><button class="btn sm pri" data-ins>${ic('plus')}Inserir</button></div>` : ''}</div>`;
  }).join('') || `<div class="muted" style="padding:14px">${S.sQ.trim() ? 'Nada encontrado. Tente o código ou outra palavra.' : 'Digite parte do código ou da descrição.'}</div>`;
  const on = $('#sList .on'); on && on.scrollIntoView({ block: 'nearest' });
  const q = $('#qIn'); if (q) { q.focus(); q.select(); q.onkeydown = e => { if (e.key === 'Enter') insertPick(); if (e.key === 'Escape') { S.sPick = null; drawSearch(); e.stopPropagation(); } }; }
}
async function choose(cid) {
  const comp = S.eng.comps.get(cid);
  if (S.sJoin) { const ids = S.sJoin; S.sJoin = null; closeSearch(); await doJoin(ids, comp); return; }
  if (S.sSwap) { const ids = S.sSwap; S.sSwap = null; closeSearch(); await doSwap(ids, comp); if (S.revBack) { S.revBack = false; RVS = revRun(); go('rev'); } return; }
  if (S.sTarget) {
    const t = row(S.sTarget.id); const n = await link(t, comp, [], localStorage.getItem('rl-remember') !== '0'); if (n < 0) return;
    const lr = row(t.id); toast(`Vinculado a ${comp.c}${n ? ` · e mais ${n} iguais` : ''}${lr.warn ? ' · ficou em “Revisar vínculo” (' + lr.warn + ')' : ''}${S.lastRuleUpd ? ' · regra da ' + S.lastRuleUpd + ' atualizada' : ''}`, 'Desfazer', doUndo); closeSearch(); return;
  }
  if (!S.sGroup) return toast('Toque numa subetapa da tabela para escolher onde inserir.');
  S.sPick = cid; drawSearch();
}
async function insertPick() {
  const comp = S.eng.comps.get(S.sPick), n = parseNum($('#qIn').value); if (isNaN(n) || n <= 0) return toast('Informe a quantidade.');
  const grp = S.sGroup.split('\u0001'), disc = grp[0], sub = grp[grp.length - 1];
  const sibs = S.built.flat.filter(x => x.kind === 'i' && x.parent === S.sGroup);
  let maxOrd = sibs.length ? Math.max(...sibs.map(x => +x.r.ord || 0)) : 0, ordFix = [];
  /* 1.0.9: inserir logo abaixo do item escolhido (botão direito › Inserir…) */
  const ai = S.sAfter ? sibs.findIndex(x => x.r.id === S.sAfter) : -1;
  if (ai >= 0) { sibs.forEach((x, i) => { if (+x.r.ord !== (i + 1) * 10) { const nr = snap(row(x.r.id)); nr.ord = (i + 1) * 10; ordFix.push(nr); } }); maxOrd = (ai + 1) * 10 + 4; }
  const id = Math.max(900000000, ...S.budget.map(r => r.id)) + 1;
  const r = { id, pid: S.pid, disc, sub, grp, code: comp.c, bank: comp.b, d: comp.d, u: comp.u, qty: n, oqty: n, odesc: comp.d, src: 'Inserido no tablet', excl: false, reason: 'Inserido manualmente', warn: '', up: 0, ord: maxOrd + 1, fround: proj().src === 'orcafascio' || undefined, obs: '', ed: false, del: false, novo: true };
  pushUndo('inserir', [Object.assign({}, r, { del: true })]);
  if (ai >= 0) { r.ord = maxOrd + 1; S.sAfter = id; }
  await commit(ordFix.concat([r]), [L(r, 'INSERÇÃO', `${comp.c} · ${qfmt(n)} ${comp.u}`)]); S.sPick = null; render();
  const tr = document.querySelector(`#tb tr[data-id="${id}"]`); if (tr) { tr.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); tr.querySelectorAll('td').forEach(td => { td.style.transition = 'background 1.2s'; td.style.background = '#FCE3B8'; setTimeout(() => td.style.background = '', 900); }); }
  toast(`Inserido em ${groupLabel(S.sGroup)}: ${comp.c} · ${qfmt(n)} ${comp.u}`, 'Desfazer', async () => { const x = row(id); if (x) { const nr = snap(x); nr.del = true; await commit([nr], [L(x, 'EXCLUSÃO', 'inserção desfeita')]); render(); } });
  const si = $('#sIn'); if (si) { si.focus(); si.select(); }
}
function searchClick(e) {
  const t = e.target;
  if (t.closest('#sClose')) { closeSearch(); return; }
  if (t.closest('#sCotNew')) { cotQuick(); return; }
  if (t.closest('#dWide')) { toggleWide(); return; }
  const f = t.closest('[data-sf] [data-v]'); if (f) { S.sF = f.dataset.v; S.sIdx = 0; S.sPick = null; drawSearch(); return; }
  const wc = t.closest('[data-wc] [data-w]'); if (wc) { const w = wc.dataset.w; S.sEx.has(w) ? S.sEx.delete(w) : S.sEx.add(w); S.sIdx = 0; S.sPick = null; drawSearch(); return; }
  if (t.closest('[data-cancel]')) { S.sPick = null; drawSearch(); return; }
  if (t.closest('[data-ins]')) { insertPick(); return; }
  if (t.closest('.ins')) return;
  const it = t.closest('[data-c]'); if (it) choose(+it.dataset.c);
}
$('#openSearch').onclick = () => openSearch();

/* ---------- divisão arrastável ---------- */
function workW() { return $('#pg-orc .work').getBoundingClientRect().width; }
const portrait = () => matchMedia('(orientation:portrait) and (max-width:900px)').matches;
function applyW() {
  const dw = $('#drawer'), hid = dw.classList.contains('hidden'); $('#split').classList.toggle('off', hid);
  if (hid) { dw.style.width = ''; dw.classList.remove('wide'); return; }
  if (portrait()) { dw.style.width = ''; dw.classList.remove('wide'); S.wide = false; if (S.dH) dw.style.setProperty('--dh', S.dH + 'px'); return; }
  if (S.dW) { S.dW = Math.max(300, Math.min(S.dW, workW() - 240)); dw.style.width = S.dW + 'px'; } else dw.style.width = '';
  S.wide = dw.getBoundingClientRect().width > 560; dw.classList.toggle('wide', S.wide);
  const b = $('#dWide'); if (b) { b.title = S.wide ? 'Reduzir painel' : 'Ampliar painel'; b.innerHTML = ic(S.wide ? 'shrink' : 'expand'); }
}
function toggleWide() { if (portrait()) { const wk = $('#pg-orc .work').getBoundingClientRect(); S.dH = S.dH && S.dH > wk.height * 0.6 ? Math.round(wk.height * 0.4) : Math.round(wk.height * 0.75); $('#drawer').style.setProperty('--dh', S.dH + 'px'); return; } const W = workW(), cur = $('#drawer').getBoundingClientRect().width, steps = [1 / 3, 1 / 2, 2 / 3].map(f => Math.round(W * f)); const nx = steps.find(v => v > cur + 20) || steps[0]; S.dW = nx; localStorage.setItem('rl-dw', S.dW); applyW(); }
(() => {
  const sp = $('#split'); let on = false, lastTap = 0;
  sp.addEventListener('pointerdown', e => {
    const now = Date.now(); if (now - lastTap < 320) { lastTap = 0; toggleWide(); return; } lastTap = now;
    on = true; sp.setPointerCapture(e.pointerId); sp.classList.add('drag'); document.body.classList.add('dragging'); $('#drawer').style.transition = 'none'; e.preventDefault();
  });
  sp.addEventListener('pointermove', e => { if (!on) return; const r = $('#drawer').getBoundingClientRect();
    if (portrait()) { const wk = $('#pg-orc .work').getBoundingClientRect(); S.dH = Math.max(160, Math.min(r.bottom - e.clientY - 6, wk.height - 140)); $('#drawer').style.setProperty('--dh', S.dH + 'px'); return; }
    S.dW = r.right - e.clientX - 6; applyW(); });
  const end = () => { if (!on) return; on = false; sp.classList.remove('drag'); document.body.classList.remove('dragging'); $('#drawer').style.transition = ''; localStorage.setItem('rl-dw', S.dW || ''); localStorage.setItem('rl-dh', S.dH || ''); };
  sp.addEventListener('pointerup', end); sp.addEventListener('pointercancel', end);
  addEventListener('resize', applyW);
  S.dW = +localStorage.getItem('rl-dw') || null; S.dH = +localStorage.getItem('rl-dh') || null;
})();

/* ---------- composições (consulta) ---------- */
let bF = 'all', bSel = null;
function renderBases() {
  const BC = S.base.comps.filter(c => c.b !== 'COTAÇÃO'), n = BC.length, nS = BC.filter(c => c.b === 'SINAPI').length;
  $('#baseInfo').textContent = `${nS.toLocaleString('pt-BR')} SINAPI · ${(n - nS).toLocaleString('pt-BR')} próprias`;
  const q = $('#bq').value; const { res, cS, cP } = q.trim() ? (R => ({ res: R.res.filter(c => c.b !== 'COTAÇÃO'), cS: R.cS, cP: R.cP }))(searchComps(q, bF, 200)) : { res: BC.filter(c => bF === 'all' || c.b === bF).slice(0, 200), cS: nS, cP: n - nS };
  $('#bChips').innerHTML = `<span data-v="all" class="${bF === 'all' ? 'on' : ''}">Todas <b>${cS + cP}</b></span><span data-v="SINAPI" class="${bF === 'SINAPI' ? 'on' : ''}">SINAPI <b>${cS}</b></span><span data-v="PRÓPRIO" class="${bF === 'PRÓPRIO' ? 'on' : ''}">Própria <b>${cP}</b></span>`;
  $('#btb').innerHTML = res.map(c => { const [p, bad] = S.eng.compPrice(c.id); return `<tr class="row ${bSel === c.id ? 'sel' : ''}" data-c="${c.id}"><td>${bankPill(c.b)}</td><td>${esc(c.c)}</td><td class="desc">${esc(c.d)}</td><td>${esc(c.u)}</td><td class="r">${bad ? `<span class="tag w">${ic('alert')}sem preço</span>` : brl(p)}</td></tr>`; }).join('') || '<tr><td colspan="5" class="muted" style="padding:30px;text-align:center">Nada encontrado.</td></tr>';
  const dw = $('#bdrawer'), c = bSel && S.eng.comps.get(bSel);
  if (S.ce) { drawCompEditor(dw); return; }
  if (!c) { dw.classList.add('hidden'); dw.innerHTML = ''; return; }
  dw.classList.remove('hidden'); dw.classList.remove('wide');
  const own = c.b !== 'SINAPI', used = S.budget.filter(r => !r.del && r.code === c.c && r.bank === c.b).length;
  dw.innerHTML = `<div class="dhead"><div style="flex:1;min-width:0"><div class="n">${bankPill(c.b)} ${esc(c.c)} · ${esc(c.u)}</div><h3>${esc(c.d)}</h3></div><button class="iconbtn" id="bClose">${ic('x')}</button></div><div class="dbody"><div class="sb" style="padding-top:12px">
    <div class="row-actions" style="margin:0 0 10px">${own ? '<button class="btn pri" data-ce="edit">Editar</button>' : ''}<button class="btn" data-ce="copy">${own ? 'Duplicar' : 'Copiar como própria'}</button>${own ? '<button class="btn" data-ce="del" style="color:#B42318">' + ic('trash') + 'Excluir</button>' : ''}</div>
    ${own ? '' : '<div class="muted" style="margin-bottom:8px;font-size:12px">Composição SINAPI: só consulta. Para mudar, copie como própria.</div>'}${used ? `<div class="muted" style="margin-bottom:8px;font-size:12px">Usada em ${used} item(ns) de orçamento.</div>` : ''}${analyticHtml(c)}</div></div>`;
}
/* ---------- editor de composição própria ---------- */
function startComp(src, mode) {
  const base = src ? { c: mode === 'edit' ? src.c : nextOwnCode(), d: mode === 'edit' ? src.d : src.d, u: src.u } : { c: nextOwnCode(), d: '', u: 'un' };
  const parts = src ? (S.base.parts[src.id] || []).map(x => x.slice()) : [];
  if (src && !parts.length && src.b === 'SINAPI') { /* SINAPI sem abertura: vira um insumo com o preço dela */ }
  S.ce = { id: mode === 'edit' ? src.id : null, from: src && mode !== 'edit' ? src : null, ...base, parts, mp: src && !(S.base.parts[src.id] || []).length ? +src.mp || 0 : 0, q: '' };
  if (src && mode !== 'edit' && src.b === 'SINAPI' && !parts.length) S.ce.parts = [['COMP', src.c, 'SINAPI', src.d, src.u, 1, 0]];
  bSel = src ? src.id : bSel; renderBases();
}
function nextOwnCode() { let n = 0; for (const c of S.base.comps) if (c.b !== 'SINAPI') { const m = /^RL\s*(\d+)$/i.exec(c.c); if (m) n = Math.max(n, +m[1]); } return 'RL ' + String(n + 1).padStart(3, '0'); }
function partPrice(p) {
  const [kind, code, bank, , , , up] = p;
  if (kind === 'COMP') { const a = S.eng.comp(code, bank); return a ? S.eng.compPrice(a.id)[0] : 0; }
  return bank === 'SINAPI' ? S.eng.sinapiPrice(code) : (+up || 0);
}
function drawCompEditor(dw) {
  const e = S.ce, tot = e.parts.length ? e.parts.reduce((a, p) => a + (+p[5] || 0) * partPrice(p), 0) : +e.mp || 0;
  const inp = (k, v, st) => `<input data-cf="${k}" value="${esc(v)}" style="${st || ''}">`;
  dw.classList.remove('hidden'); dw.classList.add('wide');
  dw.innerHTML = `<div class="dhead"><div style="flex:1"><div class="n">${e.id ? 'Editando composição própria' : 'Nova composição própria'}${e.from ? ` · a partir de ${esc(e.from.c)}` : ''}</div><h3>${esc(e.d || 'Sem descrição')}</h3></div><button class="iconbtn" data-ce="cancel" title="Cancelar">${ic('x')}</button></div>
  <div class="dbody"><div class="sb ced" style="padding-top:12px">
    <div class="grid3"><div class="fld"><small>Código</small>${inp('c', e.c)}</div><div class="fld" style="grid-column:span 2"><small>Unidade</small>${inp('u', e.u)}</div></div>
    <div class="fld"><small>Descrição</small><textarea data-cf="d" class="auto" rows="2">${esc(e.d)}</textarea></div>
    <table class="mini cet"><thead><tr><th>Código</th><th>Descrição</th><th>Und</th><th class="r">Coef.</th><th class="r">Preço</th><th class="r">Subtotal</th><th></th></tr></thead><tbody>
    ${e.parts.map((p, i) => { const pr = partPrice(p), own = p[0] === 'INS' && p[2] !== 'SINAPI'; return `<tr><td>${esc(p[1])}<br><span class="muted" style="font-size:10.5px">${p[0] === 'COMP' ? 'comp.' : 'insumo'} ${p[2] === 'SINAPI' ? 'SINAPI' : 'próprio'}</span></td><td>${own ? `<input data-pd="${i}" value="${esc(p[3])}" style="width:100%">` : esc(p[3])}</td><td>${own ? `<input data-pu="${i}" value="${esc(p[4])}" style="width:46px">` : esc(p[4])}</td>
      <td class="r"><input data-pc="${i}" inputmode="decimal" value="${String(p[5]).replace('.', ',')}" style="width:80px;text-align:right"></td><td class="r">${own ? `<input data-pp="${i}" inputmode="decimal" value="${brl(p[6])}" style="width:84px;text-align:right">` : brl(pr)}</td><td class="r" data-sub="${i}">${brl((+p[5] || 0) * pr)}</td><td style="white-space:nowrap"><button class="iconbtn" data-pmv="${i}|-1" title="Subir">${ic('up')}</button><button class="iconbtn" data-pmv="${i}|1" title="Descer">${ic('chev')}</button><button class="iconbtn" data-pcp="${i}" title="Copiar">${ic('copy')}</button><button class="iconbtn" data-pr="${i}" title="Excluir">${ic('trash')}</button></td></tr>`; }).join('') || '<tr><td colspan="7" class="muted" style="text-align:center;padding:14px">Sem itens — adicione insumos ou composições abaixo.</td></tr>'}
    </tbody><tfoot><tr><td colspan="5">Custo unitário</td><td class="r"><b id="ceTot">${brl(tot)}</b></td><td></td></tr></tfoot></table>
    <div class="fld" style="margin-top:10px"><small>Adicionar insumo ou composição (SINAPI ou própria)</small><input id="ceQ" placeholder="Código ou descrição" value="${esc(e.q)}"></div>
    <div id="ceRes" class="ceres"></div>
    <div class="row-actions"><button class="btn" data-ce="newins">+ Insumo próprio novo</button>${S.ceClip && S.ceClip.length ? `<button class="btn" data-ce="pastep">${ic('paste')}Colar ${S.ceClip.length} item(ns)</button>` : ''}<div class="grow"></div><button class="btn" data-ce="cancel">Cancelar</button><button class="btn pri" data-ce="save">Salvar composição</button></div>
  </div></div>`;
  ceSearch();
}
function ceSearch() {
  const q = S.ce.q, out = $('#ceRes'); if (!out) return; if (q.trim().length < 2) { out.innerHTML = ''; return; }
  const words = nrm(q).split(/\s+/).filter(Boolean), hits = [];
  for (const [code, v] of Object.entries(S.base.sinapi)) { const t = nrm(code + ' ' + v[0]); if (words.every(w => t.includes(w))) { hits.push(['INS', code, 'SINAPI', v[0], v[1], +v[2] || 0]); if (hits.length >= 12) break; } }
  const cr = searchComps(q, 'all', 12); (cr.res || []).forEach(cc => { hits.push(['COMP', cc.c, cc.b, cc.d, cc.u, S.eng.compPrice(cc.id)[0]]); });
  S.ceHits = hits;
  out.innerHTML = hits.map((x, i) => `<div class="sres" data-ca="${i}"><div class="a">${x[2] === 'SINAPI' ? '<span class="bank sinapi">SINAPI</span>' : x[2] === 'COTAÇÃO' ? '<span class="bank cot">Cotação</span>' : '<span class="bank proprio">Própria</span>'}<b>${esc(x[1])}</b><span class="muted">${x[0] === 'INS' ? 'insumo' : 'composição'} · ${esc(x[4])} · R$ ${brl(x[5])}</span></div><div class="d">${esc(x[3])}</div></div>`).join('') || '<div class="muted">Nada encontrado.</div>';
}
function ceRead() {
  const e = S.ce; if (!e) return;
  $$('#bdrawer [data-cf]').forEach(i => e[i.dataset.cf] = i.value.trim());
  $$('#bdrawer [data-pc]').forEach(i => e.parts[+i.dataset.pc][5] = parseNum(i.value) || 0);
  $$('#bdrawer [data-pp]').forEach(i => e.parts[+i.dataset.pp][6] = parseNum(i.value) || 0);
  $$('#bdrawer [data-pd]').forEach(i => e.parts[+i.dataset.pd][3] = i.value.trim());
  $$('#bdrawer [data-pu]').forEach(i => e.parts[+i.dataset.pu][4] = i.value.trim());
}
async function ceSave() {
  ceRead(); const e = S.ce;
  if (!e.c || !e.d || !e.u) return toast('Preencha código, descrição e unidade.');
  const dup = S.base.comps.find(x => x.b === 'PRÓPRIO' && x.c.toUpperCase() === e.c.toUpperCase() && x.id !== e.id); if (dup) return toast(`Já existe uma composição própria com o código ${e.c}.`);
  if (!e.parts.length && !(+e.mp)) return toast('Adicione pelo menos um insumo ou composição.');
  const old = e.id && S.eng.comps.get(e.id), used = old ? S.budget.filter(r => !r.del && r.code === old.c && r.bank === old.b) : [];
  if (old && used.length && !(await confirmBox('Salvar alterações', `Esta composição está em <b>${used.length}</b> item(ns) de orçamento. O preço deles passa a usar a nova composição${old.c !== e.c ? ' e o código muda para <b>' + esc(e.c) + '</b>' : ''}. Continuar?`, 'Salvar'))) return;
  const id = e.id || Math.max(0, ...S.base.comps.map(x => x.id)) + 1;
  const nc = Object.assign({}, old || {}, { id, c: e.c, b: 'PRÓPRIO', d: e.d, u: e.u, mp: e.parts.length ? 0 : +e.mp, edited: nowIso() }); delete nc.of;
  if (old) S.base.comps[S.base.comps.indexOf(old)] = nc; else S.base.comps.push(nc);
  if (e.parts.length) S.base.parts[id] = e.parts.map(p => p.slice()); else delete S.base.parts[id];
  refreshEngine();
  const rows = [], logs = [{ pid: 0, action: old ? 'COMPOSIÇÃO EDITADA' : 'COMPOSIÇÃO CRIADA', details: `${e.c} — ${e.d.slice(0, 90)}${e.from ? ' (cópia de ' + e.from.c + ')' : ''}` }];
  if (old && old.c !== e.c) for (const r of used) { const nr = snap(r); nr.code = e.c; rows.push(nr); }
  await commit(rows, logs, { base: { comps: S.base.comps, parts: S.base.parts } });
  S.ce = null; bSel = id; renderBases(); toast(`Composição ${e.c} salva na base própria.`);
}
$('#newComp').onclick = () => startComp(null, 'new');
$('#bdrawer').addEventListener('input', e => { if (e.target.id === 'ceQ') { S.ce.q = e.target.value; clearTimeout(S.ceT); S.ceT = setTimeout(ceSearch, 200); } });
$('#bdrawer').addEventListener('change', e => { if (S.ce && e.target.closest('[data-pc],[data-pp]')) { ceRead(); let t = 0; S.ce.parts.forEach((p, i) => { const v = (+p[5] || 0) * partPrice(p); t += v; const td = $(`#bdrawer [data-sub="${i}"]`); if (td) td.textContent = brl(v); }); $('#ceTot').textContent = brl(t); } });
let bqT; $('#bq').oninput = () => { clearTimeout(bqT); bqT = setTimeout(renderBases, 180); };
$('#bChips').onclick = e => { const v = e.target.closest('[data-v]'); if (v) { bF = v.dataset.v; renderBases(); } };
$('#btb').onclick = e => { const tr = e.target.closest('[data-c]'); if (tr) { if (S.ce && !confirm('Descartar a edição da composição?')) return; S.ce = null; bSel = +tr.dataset.c; renderBases(); } };
$('#bdrawer').onclick = async e => {
  if (e.target.closest('#bClose')) { bSel = null; S.ce = null; renderBases(); return; }
  const b = e.target.closest('[data-ce]'), a = b && b.dataset.ce, cur = bSel && S.eng.comps.get(bSel);
  if (a === 'edit') return startComp(cur, 'edit');
  if (a === 'copy') return startComp(cur, 'copy');
  if (a === 'cancel') { S.ce = null; renderBases(); return; }
  if (a === 'del') return delComp(cur);
  if (a === 'pastep') { ceRead(); S.ce.parts.push(...S.ceClip.map(x => x.slice())); return drawCompEditor($('#bdrawer')); }
  if (a === 'save') return ceSave();
  if (a === 'newins') { ceRead(); S.ce.parts.push(['INS', 'INS ' + String(S.ce.parts.length + 1).padStart(2, '0'), 'PRÓPRIO', 'Insumo próprio', 'un', 1, 0]); return drawCompEditor($('#bdrawer')); }
  const pm = e.target.closest('[data-pmv]'); if (pm) { ceRead(); const [i, d] = pm.dataset.pmv.split('|').map(Number), j = i + d, P = S.ce.parts; if (P[j]) [P[i], P[j]] = [P[j], P[i]]; return drawCompEditor($('#bdrawer')); }
  const pc = e.target.closest('[data-pcp]'); if (pc) { ceRead(); S.ceClip = [S.ce.parts[+pc.dataset.pcp].slice()]; drawCompEditor($('#bdrawer')); toast('Item copiado — use “Colar” nesta ou em outra composição.'); return; }
  const rm = e.target.closest('[data-pr]'); if (rm) { ceRead(); S.ce.parts.splice(+rm.dataset.pr, 1); return drawCompEditor($('#bdrawer')); }
  const ad = e.target.closest('[data-ca]'); if (ad) { ceRead(); const x = S.ceHits[+ad.dataset.ca]; S.ce.parts.push([x[0], x[1], x[2], x[3], x[4], 1, x[0] === 'INS' && x[2] !== 'SINAPI' ? x[5] : 0]); S.ce.q = ''; drawCompEditor($('#bdrawer')); toast('Adicionado — ajuste o coeficiente.'); }
};

/* ---------- dados e backup ---------- */
async function renderDados() {
  try { renderAuthCard(); } catch (_) {}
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
  renderEqList(); renderMaps();
  const lc = localStorage.getItem('rl-last-copy');
  $('#dirInfo').innerHTML = canPickDir
    ? (S.dir ? `<div>Cópias vão para a pasta <b>${esc(S.dir.name)}</b>. Com a pasta escolhida, o app também deixa uma cópia automática lá ao minimizar ou fechar (no máximo a cada 10 minutos).</div><div class="row-actions"><button class="btn" data-act="pickDir">Trocar pasta…</button><button class="btn ghost" data-act="forgetDir">Esquecer pasta</button></div>`
             : `<div class="muted">Escolha uma pasta (por exemplo Documentos\\RL Orcamentos, ou uma pasta do OneDrive) para as cópias irem sempre para lá.</div><div class="row-actions"><button class="btn pri" data-act="pickDir">Escolher pasta…</button></div>`)
    : `<div class="muted">No tablet Android o navegador não deixa fixar uma pasta. As cópias vão para <b>Downloads</b>; para mandar direto para uma pasta do Drive, use <b>Compartilhar…</b> e escolha a pasta.</div>`;
  $('#dirInfo').innerHTML += `<div class="muted" style="margin-top:8px">Última cópia salva: ${lc ? dmy(lc) : 'nenhuma ainda'}</div>`;
  const bks = await S.store.backups(); bks.sort((a, b) => b.at.localeCompare(a.at));
  $('#bkList').innerHTML = bks.map(b => `<div style="display:flex;align-items:center;gap:8px;padding:5px 0;border-bottom:1px solid #EDF2F5"><span style="width:140px">${dmy(b.at)}</span><span class="muted" style="flex:1">${esc(b.reason)}</span><button class="btn sm" data-bk="${b.at}">Restaurar</button><button class="btn sm" data-bksave="${b.at}">Salvar como arquivo</button><button class="iconbtn" data-bkdel="${b.at}" title="Excluir">${ic('trash')}</button></div>`).join('') || '<div class="muted">Nenhuma ainda.</div>';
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
    if (a === 'openImport') openImport();
    if (a === 'openProjFile') { $('#projIn').value = ''; $('#projIn').click(); }
    if (a === 'newProj') {
      const ok = await confirmBox('Novo orçamento', `<label class="muted">Nome</label><input id="npN" style="width:100%;font:inherit;padding:8px 10px;border:1px solid #C3CAD0;border-radius:8px;margin:4px 0 10px"><label class="muted">BDI (%)</label><input id="npB" inputmode="decimal" value="25,00" style="width:100%;font:inherit;padding:8px 10px;border:1px solid #C3CAD0;border-radius:8px;margin-top:4px">`, 'Criar');
      if (!ok) return; const name = ($('#npN').value || '').trim() || 'Orçamento novo', bdi = parseNum($('#npB').value) || 0;
      const pid = await addProject({ name, bdi, created: nowIso(), obs: '', from: 'Criado no aparelho' }, []); renderHome(); go('orc', pid); toast('Orçamento criado. Use a busca (lupa) para inserir composições ou importe uma lista.');
    }
    if (a === 'saveEq') { await saveEquiv(RLSearch.Equiv.parse($('#eqText').value)); toast('Equivalências salvas.'); renderDados(); }
    if (a === 'resetEq') { await saveEquiv(RLSearch.DEFAULT_EQ); toast('Equivalências voltaram ao padrão.'); renderDados(); }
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
    if (data.kind === 'sinapi') { if (!S.eng) return toast('Importe primeiro o arquivo de dados completo.'); await importSinapi(data); return; }
    if (data.kind === 'base-propria') { await baseImportDlg(data, f.name); return; }
    if (data.kind === 'regras') { S.rules = data.rules; await saveRules(); toast('Regras importadas.'); return; }
    if (data.kind === 'orcamento') return toast('Arquivo de orçamento: abra pelo Início › Abrir orçamento de arquivo.');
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

/* ---------- importações (Excel no próprio aparelho) ---------- */
function pickXlsx() {
  return new Promise(res => { const inp = $('#xlsIn'); inp.value = ''; inp.onchange = () => res(inp.files[0] || null); inp.click(); });
}
function impShow(title, html) { $('#impT').textContent = title; $('#impBody').innerHTML = html; $('#imp').classList.add('on'); }
function impClose() { $('#imp').classList.remove('on'); }
$('#impX').onclick = impClose;
function nextIds(n) { let id = Math.max(900000000, ...S.budget.map(r => r.id)); return Array.from({ length: n }, () => ++id); }
function refreshEngine() { S.codeIdx = null; S.eng = new Engine(S.base); S.eng.setOf(S.base.comps.filter(c => c.of).map(c => c.c + '\u0001' + c.b)); S.searcher = new RLSearch.Searcher(S.base.comps, S.eq); S.suggester = null; S.sug3 = {}; S.famIdx = null; }
const typeCard = (k, icon, t, d, dest) => `<div class="type" data-imp="${k}"><div class="ti">${ic(icon)}</div><div><b>${t}</b>${d}<br><span class="dest">${dest}</span></div></div>`;
function openImport() {
  if (!S.eng) { toast('Importe primeiro o arquivo de dados (.rlo) com as bases.'); go('first'); return; }
  impShow('Importar', `<div style="font-weight:600;margin-bottom:4px">O que você vai importar?</div><div class="muted" style="margin-bottom:14px">Cada importação vai para um lugar. Nada é apagado: antes de gravar o app mostra um resumo.</div><div class="types">
    ${typeCard('sint', 'layers', 'Orçamento sintético do OrçaFascio', 'Itemização completa (todos os níveis), códigos, quantidades, preços e BDI de cada item.', 'Vai para: um orçamento novo')}
    ${typeCard('lista', 'list', 'Lista de materiais (QiBuilder)', 'Tudo junto ou por pavimento. O app vincula pela memória e sugere composições.', 'Vai para: o orçamento aberto ou um novo')}
    ${typeCard('cpu', 'bld', 'Composições do OrçaFascio', 'Arquivo “Composições com Preço Unitário” ou “Orçamento Analítico”: insumos e auxiliares.', 'Vai para: base própria do app (completa as “sem abertura”)')}
  </div>`);
}
$('#impBody').addEventListener('click', e => {
  const t = e.target.closest('[data-imp]'); if (t) { ({ sint: impSint, lista: impLista, cpu: () => { impClose(); updateBase(); } })[t.dataset.imp](); return; }
  const a = e.target.closest('[data-ia]'); if (a && IA[a.dataset.ia]) IA[a.dataset.ia](a);
});
const IA = {};
async function readXlsFile(file) { busy(true, 'Lendo planilha…'); try { return await RLXlsx.readXlsx(file); } finally { busy(false); } }

/* --- sintético OrçaFascio --- */
async function impSint() {
  const f = await pickXlsx(); if (!f) return;
  let P;
  try { const sh = await readXlsFile(f); P = RLImport.parseOrcaFascio(sh[0], S.base.comps, S.base.sinapi, f.name); }
  catch (err) { logErr(err, 'ler sintético'); toast('Não consegui ler: ' + err.message, null, null, 15000); return; }
  const C = P.counts, sum = P.items.reduce((a, r) => a + (r.ftot || 0), 0);
  impShow('Importar orçamento sintético', `<div class="muted" style="margin-bottom:10px">${ic('file', 'vertical-align:-3px')} ${esc(f.name)}</div>
   <table class="map"><tr><td>Obra</td><td><b>${esc(P.info.obra || '—')}</b></td></tr><tr><td>Referência</td><td>${esc(P.info.ref || '—')}</td></tr>
   <tr><td>BDI</td><td>${esc(P.info.bdiText || brl(P.mainBdi) + '%')} <span class="muted">(${C.bdiDiff} item(ns) com BDI diferente, lido item a item)</span></td></tr>
   <tr><td>Estrutura</td><td>${P.groups} grupos · até <b>${P.maxLv} níveis</b></td></tr><tr><td>Itens</td><td><b>${P.items.length.toLocaleString('pt-BR')}</b> · total R$ ${brl(P.fileTotal != null ? P.fileTotal : sum)}</td></tr></table>
   <div class="res"><div><small class="muted">Encontrados na base do app</small><b>${C.found.toLocaleString('pt-BR')}</b></div><div><small class="muted">Só no OrçaFascio</small><b>${C.of.toLocaleString('pt-BR')}</b><small class="muted">${P.newComps.length} composições novas</small></div><div class="${C.sinapiDiff ? 'w' : ''}"><small class="${C.sinapiDiff ? '' : 'muted'}">Preço SINAPI diferente da base do app</small><b>${C.sinapiDiff.toLocaleString('pt-BR')}</b></div></div>
   <div class="opt"><div style="font-weight:600">Preços</div>
     <label><input type="radio" name="pm" value="keep" checked><span><b>Manter os preços do OrçaFascio</b>O orçamento fica idêntico ao arquivo. Dá para atualizar pela base do app depois (menu ⋯).</span></label>
     <label><input type="radio" name="pm" value="base"><span><b>Recalcular pela base do app</b>Usa os preços da base atual (${esc(S.info && S.info.counts ? S.info.counts.sinapiRef : '')}) — o total pode mudar.</span></label></div>
   <div class="opt"><div style="font-weight:600">Composições que só existem no OrçaFascio (${P.newComps.length})</div>
     <label><input type="checkbox" checked disabled><span><b>Criar na base própria do app</b>Com código, descrição, unidade e preço do arquivo, marcadas “sem abertura”. Ficam disponíveis para outros orçamentos.</span></label>
     <label><input type="checkbox" id="impCpuToo"><span><b>Completar logo depois com o arquivo de composições</b>Em seguida o app pede o “Composições com Preço Unitário” ou o “Analítico” do OrçaFascio.</span></label></div>
   <table class="map" style="margin-top:12px"><tr><td>Nome do orçamento</td><td><input id="impName" style="width:100%;border:1px solid #C3CAD0;border-radius:6px;padding:5px 7px" value="${esc(P.info.obra || f.name.replace(/\.xlsx?$/i, ''))}"></td></tr></table>
   <div style="display:flex;gap:8px;margin-top:18px"><button class="btn" data-ia="back">Voltar</button><div class="grow"></div><button class="btn pri" data-ia="sintGo">Importar como orçamento novo</button></div>`);
  IA.back = openImport;
  IA.sintGo = async () => {
    const mode = ($('input[name="pm"]:checked') || {}).value || 'keep', cpuToo = $('#impCpuToo').checked, name = $('#impName').value.trim() || 'Orçamento importado';
    busy(true, 'Gravando orçamento…');
    try {
      await S.store.keepBackup('antes de importar sintético');
      const pid = Math.max(0, ...S.projects.map(p => p.id)) + 1, ids = nextIds(P.items.length);
      const p = { id: pid, name, bdi: P.mainBdi, created: nowIso(), obs: '', gord: P.gord, ref: P.info.ref, bdiText: P.info.bdiText, obra: P.info.obra, local: P.info.local, src: 'orcafascio', file: f.name };
      const rows = P.items.map((r, i) => Object.assign(r, { id: ids[i], pid, disc: r.grp[0] || 'MANUAL', sub: r.grp[r.grp.length - 1] || 'Geral', pm: mode === 'base' ? 'base' : undefined }));
      S.projects.push(p); S.base.comps.push(...P.newComps); refreshEngine();
      await commit(rows, [{ pid, action: 'IMPORTAÇÃO', details: `Sintético OrçaFascio: ${f.name} · ${rows.length} itens · ${P.newComps.length} composições novas na base própria` }], { projects: [p], base: P.newComps.length ? { comps: S.base.comps } : null });
      busy(false); impClose(); go('orc', pid);
      toast(`Orçamento importado: ${rows.length.toLocaleString('pt-BR')} itens · total R$ ${brl(S.built.total)}${P.fileTotal != null ? (Math.abs(S.built.total - P.fileTotal) < 0.01 ? ' (igual ao arquivo)' : ' (arquivo: R$ ' + brl(P.fileTotal) + ')') : ''}`, null, null, 12000);
      if (cpuToo) setTimeout(() => impCpu(), 400);
    } catch (err) { busy(false); logErr(err, 'importar sintético'); toast('Erro ao importar: ' + err.message, null, null, 15000); }
  };
}

/* --- composições OrçaFascio (CPU / analítico) --- */
async function impCpu() {
  const f = await pickXlsx(); if (!f) return;
  let cpu; try { const sh = await readXlsFile(f); cpu = RLImport.parseCpu(sh[0]); } catch (err) { logErr(err, 'ler composições'); toast('Não consegui ler: ' + err.message); return; }
  if (!cpu.size) { toast('Não encontrei composições neste arquivo. Use “Composições com Preço Unitário” ou “Orçamento Analítico” do OrçaFascio.', null, null, 12000); return; }
  const plan0 = RLImport.planCpu(cpu, S.base.comps, S.base.parts, false), plan1 = RLImport.planCpu(cpu, S.base.comps, S.base.parts, true);
  const ofLeft = S.base.comps.filter(c => c.of).length;
  impShow('Composições do OrçaFascio', `<div class="muted" style="margin-bottom:10px">${ic('file', 'vertical-align:-3px')} ${esc(f.name)}</div>
   <div class="res"><div><small class="muted">Composições no arquivo</small><b>${cpu.size.toLocaleString('pt-BR')}</b></div><div><small class="muted">Completam as “sem abertura”</small><b>${plan0.fill.length}</b><small class="muted">de ${ofLeft} sem abertura</small></div><div><small class="muted">Novas na base própria</small><b>${plan0.create.length}</b></div></div>
   <div class="opt"><label><input type="checkbox" checked disabled><span><b>Completar as “sem abertura” e criar as que faltam</b>Insumos e auxiliares com coeficientes.</span></label>
   <label><input type="checkbox" id="cpuUpd"><span><b>Atualizar também ${plan1.update.length} composição(ões) próprias que já existem e estão diferentes</b>Por padrão as existentes não mudam.</span></label></div>
   <div class="muted" style="margin-top:10px">${ic('info', 'vertical-align:-3px')} Os coeficientes entram como estão no arquivo; insumos SINAPI usam o preço da base do app; insumos próprios usam o preço do arquivo. Orçamentos importados mantêm o preço do OrçaFascio até você mandar atualizar.</div>
   <div style="display:flex;gap:8px;margin-top:18px"><div class="grow"></div><button class="btn pri" data-ia="cpuGo">Gravar na base própria</button></div>`);
  IA.cpuGo = async () => {
    const plan = $('#cpuUpd').checked ? plan1 : plan0; busy(true, 'Gravando composições…');
    try {
      for (const x of plan.fill.concat(plan.update)) { S.base.parts[x.comp.id] = x.parts; x.comp.of = false; }
      for (const x of plan.create) { S.base.comps.push(x.comp); S.base.parts[x.comp.id] = x.parts; }
      refreshEngine();
      await commit([], [{ pid: S.pid || 0, action: 'BASE PRÓPRIA', details: `${f.name}: ${plan.fill.length} completadas, ${plan.create.length} novas, ${plan.update.length} atualizadas` }], { base: { comps: S.base.comps, parts: S.base.parts } });
      busy(false); impClose(); if (S.page === 'orc') render();
      toast(`Base própria: ${plan.fill.length} completadas · ${plan.create.length} novas · ${plan.update.length} atualizadas.`, null, null, 10000);
    } catch (err) { busy(false); logErr(err, 'gravar composições'); toast('Erro: ' + err.message); }
  };
}

/* --- lista de materiais QiBuilder --- */

/* ---------- exportar sintético (Excel) ---------- */
async function exportCheck() {
  const al = S.alerts || [], z = al.filter(a => a.k === 'zero'), q = al.filter(a => a.k === 'qtd'), dv = al.filter(a => a.k === 'div');
  if (z.length || q.length || dv.length) {
    const tops = new Map(S.built.tops.map(t => [t.key, t.n + ' ' + t.d]));
    const per = arr => { const m = new Map(); arr.forEach(a => m.set(a.top, (m.get(a.top) || 0) + 1)); return [...m].map(([k, n]) => `${n} em ${esc(tops.get(k) || k)}`).join(', '); };
    const ok = await confirmBox('Antes de exportar', `${z.length ? `<div class="alert">${ic('alert')}<div><b>${z.length} item(ns) com quantidade zerada</b> — ${per(z)}.</div></div>` : ''}${q.length ? `<div class="alert" style="margin-top:6px">${ic('alert')}<div><b>${q.length} quantidade(s) diferente(s) da lista sem justificativa</b> — ${per(q)}.</div></div>` : ''}${dv.length ? `<div class="alert" style="margin-top:6px">${ic('alert')}<div><b>${dv.length} vínculo(s) divergente(s) não conferido(s)</b> — ${per(dv)}.</div></div>` : ''}<div class="muted" style="margin-top:10px">Você pode exportar mesmo assim, ou ver os itens antes.</div>`, 'Exportar mesmo assim');
    if (!ok) { openVerif(); return; }
  }
  exportDialog();
}
function exportDialog() {
  const pend = S.built ? S.built.counts.sem + S.built.counts.rev + S.built.counts.custo : 0;
  const semExato = S.built ? new Set(S.built.flat.filter(x => x.kind === 'i' && x.r.code && x.r.bank === 'PRÓPRIO' && x.status !== 'EXCLUÍDO').map(x => S.eng.comp(x.r.code, x.r.bank)).filter(c => c && !c.c0).map(c => c.c)) : new Set();
  impShow('Exportar orçamento sintético', `${semExato.size ? `<div class="alert" style="margin-bottom:10px">${ic('alert')}<div><b>${semExato.size} composição(ões) própria(s) sem o código/descrição exatos do OrçaFascio</b> (ex.: ${[...semExato].slice(0, 4).map(esc).join(', ')}). O OrçaFascio só aceita se for idêntico (maiúsculas, espaços). Antes de exportar, atualize a base: <b>Composições › Atualizar base própria</b> com o arquivo “Composições com Preço Unitário” do OrçaFascio.</div></div>` : ''}<div class="muted" style="margin-bottom:10px">Colunas do OrçaFascio: Item, Código, Banco, Descrição, Und, Quant., Valor Unit, Valor Unit com BDI, Total, Peso (%) — e, se marcar, Memorial de cálculo.</div>
   <div class="opt">
     <label><input type="checkbox" id="xH" checked><span><b>Cabeçalho com obra, local, referência e BDI</b></span></label>
     <label><input type="checkbox" id="xB" checked><span><b>Mostrar “(BDI x%)” nos itens com BDI diferenciado</b>Como o OrçaFascio faz.</span></label>
     <label><input type="checkbox" id="xT" checked><span><b>Total sem BDI, total do BDI e total geral</b></span></label>
     <label><input type="checkbox" id="xP"><span><b>Incluir os ${pend} item(ns) pendente(s)</b>Por padrão ficam fora, com aviso no fim da planilha.</span></label>
     <label><input type="checkbox" id="xM" ${anyMemo() ? 'checked' : ''}><span><b>Coluna “Memorial de cálculo”</b>Medidas na linha da etapa e cada conta com os números já trocados. Itens sem texto próprio levam o da etapa. O “✓ confere” não vai para o Excel.</span></label>
     ${S.foco.size ? `<label><input type="checkbox" id="xF" checked><span><b>Só as etapas em foco (${S.foco.size})</b></span></label>` : ''}
   </div>
   <div style="display:flex;gap:8px;margin-top:18px"><div class="grow"></div><button class="btn pri" data-ia="expGo">Gerar Excel</button></div>`);
  IA.expGo = async () => {
    busy(true, 'Gerando Excel…');
    try {
      const p = proj(); let B = S.built;
      if ($('#xF') && $('#xF').checked) B = S.eng.build(projRows().filter(r => S.foco.has(((r.grp && r.grp.length ? r.grp : [r.disc]))[0])), p.bdi, p.gord, p.egroups);
      const sh = RLImport.sinteticoSheet(p, B, { rev: rqName(p), comp: (c, b) => S.eng.comp(c, b), header: $('#xH').checked, bdiTag: $('#xB').checked, totals: $('#xT').checked, pend: $('#xP').checked, memo: $('#xM') && $('#xM').checked ? memoExport : null });
      const blob = await RLXlsx.writeXlsx([sh]);
      const f = new File([blob], `Sintetico - ${p.name.replace(/[\\/:*?"<>|]+/g, ' ').slice(0, 80).trim()} - ${rqName(p)}_${stamp()}.xlsx`, { type: blob.type });
      busy(false); impClose();
      if (S.dir && await saveToDir(f)) toast(`Excel salvo na pasta “${S.dir.name}”: ${f.name}`); else { download(f); toast(`Excel salvo em Downloads: ${f.name}${sh.pend && !$('#xP') ? '' : ''}`); }
    } catch (err) { busy(false); logErr(err, 'exportar'); toast('Erro ao gerar: ' + err.message); }
  };
}

/* ---------- BDI, nome, preços ---------- */
async function editBdi() {
  const p = proj(); if (!p) return;
  const ok = await confirmBox('BDI do orçamento', `<div class="muted" style="margin-bottom:8px">Vale para os itens sem BDI próprio${S.built && S.built.counts.bdi ? ` (${S.built.counts.bdi} item(ns) têm BDI diferenciado e não mudam)` : ''}.</div><input id="mBdi" inputmode="decimal" value="${brl(p.bdi)}" style="width:120px;border:2px solid #005A8A;border-radius:6px;padding:6px 8px;font-size:15px"> %`, 'Aplicar');
  if (ok) await setBdi($('#mBdi').value);
}
async function renameProj() {
  const p = proj(); const ok = await confirmBox('Renomear orçamento', `<input id="mName" value="${esc(p.name)}" style="width:100%;border:2px solid #005A8A;border-radius:6px;padding:6px 8px">`, 'Salvar');
  if (!ok) return; const n = $('#mName').value.trim(); if (!n) return; const all = rqList(rqRoot(p)); all.forEach(x => x.name = n); await commit([], [{ pid: p.id, action: 'NOME', details: n }], { projects: all.map(x => Object.assign({}, x)) }); render();
}
async function updatePrices() {
  const p = proj(), rs = projRows().filter(r => !r.del && r.fp != null && r.pm !== 'base' && r.code);
  if (!rs.length) return toast('Este orçamento já usa os preços da base do app.');
  const test = projRows().map(r => rs.includes(r) ? Object.assign({}, r, { pm: 'base' }) : r), Bn = S.eng.build(test, p.bdi, p.gord, p.egroups);
  const ok = await confirmBox('Atualizar preços pela base do app', `<div>${rs.length.toLocaleString('pt-BR')} itens passam a usar o preço da base atual (${esc(S.info && S.info.counts ? S.info.counts.sinapiRef : '')}).</div><div class="cmp" style="margin-top:10px"><span>Total atual</span><b>R$ ${brl(S.built.total)}</b><span>Total com a base do app</span><b>R$ ${brl(Bn.total)}</b></div><div class="muted" style="margin-top:8px">Itens “Do OrçaFascio” sem abertura continuam com o preço do arquivo. Dá para desfazer.</div>`, 'Atualizar');
  if (!ok) return;
  const olds = rs.map(snap), news = rs.map(r => Object.assign(snap(r), { pm: 'base' }));
  pushUndo('atualizar preços', olds); await commit(news, [{ pid: p.id, action: 'PREÇOS', details: `${rs.length} itens atualizados pela base do app` }]); render();
  toast(`Preços atualizados. Total: R$ ${brl(S.built.total)}`, 'Desfazer', doUndo);
}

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

RLAuth.gate().then(boot);
