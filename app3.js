/* RL Orçamentos 1.0.5 — colunas, memorial de cálculo, medidas da etapa, modelos e Localizar.
   Carregado depois de app.js e app2.js (usa os mesmos globais). */
'use strict';

/* =====================================================================
   COLUNAS — mostrar/ocultar, largura, arrumações prontas, sempre cabendo
   ===================================================================== */
const COLS = [
  { k: 'n', t: 'Item', w: 96, min: 64, fix: 1 },
  { k: 'c', t: 'Código', w: 92, min: 62 },
  { k: 'b', t: 'Banco', w: 84, min: 58 },
  { k: 'd', t: 'Descrição', w: 320, min: 200, fix: 1 },
  { k: 'u', t: 'Und', w: 50, min: 40 },
  { k: 'q', t: 'Quant.', w: 92, min: 62, r: 1 },
  { k: 'vu', t: 'V. unit.', w: 88, min: 62, r: 1 },
  { k: 'bdi', t: 'BDI', w: 64, min: 48, r: 1 },
  { k: 'vub', t: 'V. unit. c/ BDI', w: 112, min: 72, r: 1 },
  { k: 'tot', t: 'Total', w: 106, min: 76, r: 1 },
  { k: 'peso', t: 'Peso', w: 92, min: 56, r: 1 },
  { k: 'mem', t: 'Memorial de cálculo', w: 280, min: 140 },
  { k: 'st', t: 'Situação', w: 132, min: 92, fix: 1 }
];
const COLBY = Object.fromEntries(COLS.map(c => [c.k, c]));
const ALLK = COLS.map(c => c.k);
const PRESETS = {
  'Padrão': null,
  'Vincular': ['n', 'c', 'd', 'u', 'q', 'st'],
  'Conferir preços': ['n', 'c', 'b', 'd', 'u', 'q', 'vu', 'tot', 'st'],
  'Completo': ALLK.slice(),
  'Com memorial': ['n', 'c', 'd', 'u', 'q', 'mem', 'st']
};
const colMode = () => (typeof portrait === 'function' && portrait()) ? 'p' : 'l';
function defaultVis() {
  if (colMode() === 'p') return ['n', 'd', 'u', 'q', 'tot', 'st'];
  if (innerWidth <= 1180) return ALLK.filter(k => !['b', 'peso', 'mem'].includes(k));
  return ALLK.filter(k => k !== 'mem');
}
function colCfg() {
  const key = 'rl-cols-' + colMode();
  if (S.colCfg && S.colCfg.key === key) return S.colCfg;
  let c = null; try { c = JSON.parse(localStorage.getItem(key) || 'null'); } catch (_) {}
  S.colCfg = { key, vis: c && Array.isArray(c.vis) ? c.vis : null, w: (c && c.w) || {} };
  return S.colCfg;
}
function saveColCfg() { const c = colCfg(); localStorage.setItem(c.key, JSON.stringify({ vis: c.vis, w: c.w })); }
function visKeys() {
  const v = new Set(colCfg().vis || defaultVis());
  COLS.forEach(c => { if (c.fix) v.add(c.k); });
  return ALLK.filter(k => v.has(k));
}
const CELLCLS = { d: 'desc', q: 'r', vu: 'r', bdi: 'r', vub: 'r', tot: 'r', peso: 'r', st: 'st', mem: 'memc' };
function tdRow(cells, over) { return visKeys().map(k => `<td class="${(over && over[k]) || CELLCLS[k] || ''}">${cells[k] == null ? '' : cells[k]}</td>`).join(''); }
function measureItemCol() {
  let m = 64; if (S.built) for (const x of S.built.flat) { const v = (x.depth - 1) * 9 + (x.kind === 'g' ? 22 : 0) + String(x.n).length * 7.6 + 22; if (v > m) m = v; }
  S.itemMin = Math.min(220, Math.ceil(m));
}
function drawHead() {
  measureItemCol();
  const ks = visKeys(), th = $('#thr'); if (!th) return;
  th.innerHTML = ks.map(k => { const c = COLBY[k]; return `<th class="${c.r ? 'r' : ''}" data-ck="${k}">${c.t}${`<span class="rz" data-rz="${k}" title="Arraste para mudar a largura · toque duplo volta ao padrão"></span>`}</th>`; }).join('');
  const n = $('#colN'); if (n) n.textContent = `${ks.length}/${COLS.length}`;
  fitCols();
}
/* encaixa a tabela na largura disponível: a Descrição fica com o que sobra */
function fitCols() {
  const tw = $('#tw'), cg = $('#cg'); if (!tw || !cg) return;
  const avail = Math.max(320, tw.clientWidth - 2), ks = visKeys(), cfg = colCfg(), w = {};
  COLBY.n.min = S.itemMin || 64;
  const others = ks.filter(k => k !== 'd');
  for (const k of others) {
    const c = COLBY[k], max = k === 'mem' ? Math.max(c.min, Math.round(avail * 0.5)) : Math.max(Math.round(c.w * 2.5), 200);
    w[k] = Math.round(Math.min(Math.max(+cfg.w[k] || (k === 'n' ? Math.max(c.w, c.min) : c.w), c.min), max));
  }
  const dMin = avail < 760 ? 160 : COLBY.d.min, sum = () => others.reduce((a, k) => a + w[k], 0);
  let rest = avail - sum();
  /* 1.0.9: Descrição com largura escolhida — as outras não encolhem; se passar da tela, rola para o lado */
  if (+cfg.w.d) { w.d = Math.max(dMin, +cfg.w.d, rest); /* 1.0.10: nunca menor que o espaço livre — a tabela sempre volta a encher a tela */ cg.innerHTML = ks.map(k => `<col style="width:${w[k]}px">`).join(''); cg.parentElement.style.width = (sum() + w.d) + 'px'; S.colW = w; return; }
  if (rest < dMin) { /* encolhe as outras (até o mínimo de cada uma) antes de rolar para o lado */
    const need = dMin - rest, slack = others.reduce((a, k) => a + (w[k] - COLBY[k].min), 0);
    if (slack > 0) others.forEach(k => { w[k] = Math.round(w[k] - Math.min(1, need / slack) * (w[k] - COLBY[k].min)); });
    rest = avail - sum();
  }
  w.d = Math.max(dMin, rest);
  cg.innerHTML = ks.map(k => `<col style="width:${w[k]}px">`).join('');
  const tb = cg.parentElement; tb.style.width = (sum() + w.d) + 'px';
  S.colW = w;
}
function colPop(btn) {
  let p = $('#colPop'); if (p) { p.remove(); btn.classList.remove('on'); return; }
  p = document.createElement('div'); p.id = 'colPop'; p.className = 'colpop'; document.body.appendChild(p); btn.classList.add('on');
  const draw = () => {
    const v = new Set(visKeys());
    p.innerHTML = `<div class="ph">Mostrar colunas <span class="muted">· ${colMode() === 'p' ? 'tablet em pé' : 'tela deitada'}, neste aparelho</span></div>` +
      COLS.map(c => `<label class="${c.fix ? 'fix' : ''}"><input type="checkbox" data-c="${c.k}" ${v.has(c.k) ? 'checked' : ''} ${c.fix ? 'disabled' : ''}> ${c.t}</label>`).join('') +
      `<label style="margin-top:6px;border-top:1px solid #DCE1E4;padding-top:8px"><input type="checkbox" data-full ${S.fullDesc ? 'checked' : ''}> Descrição inteira (sem cortar)</label>` +
      `<div class="ph" style="margin-top:6px">Arrumações prontas</div><div class="pre">${Object.keys(PRESETS).map(n => `<button data-p="${n}">${n}</button>`).join('')}</div>
      <div class="muted" style="font-size:11.5px;margin-top:6px">Largura: arraste a borda do título da coluna (toque duplo = padrão). A Descrição ocupa o espaço que sobrar; arrastando a borda dela, fica com a largura que você escolher (toque duplo volta a ocupar o que sobra).</div>`;
  };
  draw();
  const r = btn.getBoundingClientRect(); p.style.top = (r.bottom + 6) + 'px'; p.style.left = Math.max(6, Math.min(r.right - 270, innerWidth - 280)) + 'px';
  p.onchange = e => { if (e.target.hasAttribute('data-full')) { S.fullDesc = e.target.checked; try { localStorage.setItem('rl-fulldesc', S.fullDesc ? '1' : ''); } catch (_) {} document.body.classList.toggle('fulldesc', S.fullDesc); return; } const k = e.target.dataset.c; if (!k) return; const v = new Set(visKeys()); e.target.checked ? v.add(k) : v.delete(k); colCfg().vis = ALLK.filter(x => v.has(x)); saveColCfg(); render(); };
  p.onclick = e => { const n = e.target.closest('[data-p]'); if (!n) return; const pre = PRESETS[n.dataset.p], c = colCfg(); if (!pre) { c.vis = null; c.w = {}; } else c.vis = pre.slice(); saveColCfg(); render(); draw(); };
  setTimeout(() => document.addEventListener('pointerdown', function out(e) { if (!e.target.closest('#colPop') && !e.target.closest('#colBtn')) { p.remove(); btn.classList.remove('on'); document.removeEventListener('pointerdown', out); } }), 0);
}
(() => {
  const btn = $('#colBtn'); if (btn) btn.onclick = e => { e.stopPropagation(); colPop(btn); };
  let drag = null, lastTap = 0, lastK = null;
  document.addEventListener('pointerdown', e => {
    const z = e.target.closest('#thr [data-rz]'); if (!z) return; e.preventDefault(); e.stopPropagation();
    const k = z.dataset.rz, now = Date.now();
    if (now - lastTap < 350 && lastK === k) { delete colCfg().w[k]; saveColCfg(); fitCols(); lastTap = 0; return; }
    lastTap = now; lastK = k;
    drag = { k, x: e.clientX, w: (S.colW && S.colW[k]) || COLBY[k].w }; z.classList.add('act'); try { z.setPointerCapture(e.pointerId); } catch (_) {}
    document.body.classList.add('dragging');
  }, true);
  document.addEventListener('pointermove', e => { if (!drag) return; if (Math.abs(e.clientX - drag.x) < 4 && !drag.moved) return; drag.moved = true; colCfg().w[drag.k] = Math.max(COLBY[drag.k].min, Math.round(drag.w + e.clientX - drag.x)); fitCols(); });
  const end = () => { if (!drag) return; const c = colCfg(); if (drag.moved) { if (S.colW && S.colW[drag.k]) c.w[drag.k] = S.colW[drag.k]; saveColCfg(); } /* 1.0.10: só um toque na borda não grava largura */ drag = null; document.body.classList.remove('dragging'); $$('#thr .rz.act').forEach(x => x.classList.remove('act')); };
  document.addEventListener('pointerup', end); document.addEventListener('pointercancel', end);
  let mode = colMode();
  const refit = () => { if (S.page !== 'orc') return; if (colMode() !== mode) { mode = colMode(); S.colCfg = null; render(); return; } fitCols(); };
  if (window.ResizeObserver) new ResizeObserver(() => requestAnimationFrame(refit)).observe($('#tw')); else addEventListener('resize', refit);
})();

/* =====================================================================
   MEMORIAL DE CÁLCULO + MEDIDAS DA ETAPA
   r.memo = {t, f}          texto e conta próprios do item
   r.mg   = id              texto ligado (p.mg[id] = {t, f}), aplicado a vários itens
   p.em[chave] = {t}         texto da etapa (vale para os itens sem texto próprio, inclusive os que entrarem depois)
   p.med[chave] = [{n,v,u}]  medidas da etapa (as subetapas herdam)
   Na conta, “[#id]” é a quantidade de outro item (guardada pelo id; na tela aparece o número do item).
   ===================================================================== */
const NFM = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 3 });
const fmtMed = v => NFM.format(+v || 0);
const r2 = v => Math.round((+v || 0) * 100 + 1e-7) / 100;
const rowKey = r => keyOfPath(pathOf(r));
const ancKeys = key => { const p = String(key || '').split(KSEP).filter(Boolean), out = []; for (let i = 1; i <= p.length; i++) out.push(p.slice(0, i).join(KSEP)); return out; };
const escRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const nameRe = n => new RegExp(`(?<![\\p{L}\\d_])${escRe(n)}(?![\\p{L}\\d_])`, 'giu');
const medName = s => String(s || '').normalize('NFC').toUpperCase().trim().replace(/\s+/g, '_').replace(/[^\p{L}\d_]/gu, '');
function medsAt(key, p) {
  p = p || proj(); const m = new Map();
  for (const k of ancKeys(key)) for (const x of ((p.med || {})[k] || [])) if (x.n) m.set(x.n.toUpperCase(), { n: x.n, v: +x.v || 0, u: x.u || '', owner: k });
  return m;
}
function medOwner(key, p) { p = p || proj(); const a = ancKeys(key); for (let i = a.length - 1; i >= 0; i--) if (((p.med || {})[a[i]] || []).length) return a[i]; return null; }
function memoOf(r, p) {
  p = p || proj(); if (!r) return null;
  if (r.memo && (r.memo.t || r.memo.f)) return { t: r.memo.t || '', f: r.memo.f || '', src: 'own' };
  if (r.mg && p.mg && p.mg[r.mg]) return { t: p.mg[r.mg].t || '', f: p.mg[r.mg].f || '', src: 'link', mg: r.mg };
  const a = ancKeys(rowKey(r)); for (let i = a.length - 1; i >= 0; i--) { const e = (p.em || {})[a[i]]; if (e && e.t) return { t: e.t, f: '', src: 'etapa', key: a[i] }; }
  return null;
}
const linkN = mg => projRows().filter(r => !r.del && r.mg === mg && !(r.memo && (r.memo.t || r.memo.f))).length;
const etapaN = key => projRows().filter(r => !r.del && underKey(r, key) && (memoOf(r) || {}).src === 'etapa' && memoOf(r).key === key).length;
const normNums = s => s.replace(/\d{1,3}(?:\.\d{3})+,\d+|\d+,\d+/g, m => m.replace(/\./g, '').replace(',', '.'));
/* calcula uma conta. Devolve { v, disp, miss[], err } */
function calcF(f, key, seen) {
  seen = seen || new Set(); const meds = medsAt(key), miss = []; let err = null;
  let s = normNums(' ' + f + ' '), disp = f;
  s = s.replace(/\[#(\d+)\]/g, (m, id) => { const v = refVal(+id, seen); if (v == null || !isFinite(v)) { err = 'ref'; return 'NaN'; } return '(' + v + ')'; });
  disp = disp.replace(/\[#(\d+)\]/g, (m, id) => { const v = refVal(+id, new Set(seen)); return v == null || !isFinite(v) ? '[item excluído]' : brl(v); });
  s = s.replace(/\[(\d+(?:\.\d+)*)\]/g, () => { err = 'ref'; return 'NaN'; });
  const names = [...meds.keys()].sort((a, b) => b.length - a.length);
  for (const n of names) { const m = meds.get(n); s = s.replace(nameRe(n), '(' + m.v + ')'); disp = disp.replace(nameRe(n), fmtMed(m.v)); }
  s = s.replace(/(?<![\p{L}\d_])(PI|Pi|pi)(?![\p{L}\d_])|π/gu, '(' + Math.PI + ')');
  s = s.replace(/²/g, '**2').replace(/³/g, '**3').replace(/\^/g, '**').replace(/[×·∙]/g, '*').replace(/÷/g, '/').replace(/[−–]/g, '-');
  s = s.replace(/(?<=[\d)\s])[xX](?=[\s\d(])/g, '*');
  for (const m of s.matchAll(/[\p{L}_][\p{L}\d_]*/gu)) if (m[0] !== 'NaN' && !miss.includes(m[0])) miss.push(m[0]);
  if (miss.length) return { v: null, disp, miss, err: 'miss' };
  if (err) return { v: null, disp, miss, err };
  if (!/^[\d.\s+\-*/()eE]*$/.test(s) || !/\d/.test(s)) return { v: null, disp, miss, err: 'syntax' };
  let v; try { v = Function('"use strict";return (' + s + ')')(); } catch (_) { return { v: null, disp, miss, err: 'syntax' }; }
  if (typeof v !== 'number' || !isFinite(v)) return { v: null, disp, miss, err: 'syntax' };
  return { v, disp, miss, err: null };
}
function refVal(id, seen) {
  const r = row(id); if (!r || r.del) return null;
  const m = memoOf(r);
  if (m && m.f && m.src !== 'etapa' && !seen.has(id)) { seen.add(id); const c = calcF(m.f, rowKey(r), seen); if (c.v != null) return c.v; }
  return +r.qty || 0;
}
/* conta escrita no meio do texto (sem campo de conta) */
function findCalc(text) {
  const runs = String(text || '').match(/[\d\s.,+\-−×xX*/÷()²³·]+/g) || []; let best = null;
  for (let s of runs) {
    s = s.trim(); while (s && /^[)\s+\-−×xX*/÷·.,]/.test(s)) s = s.slice(1).trim(); while (s && /[(\s+\-−×xX*/÷·.,]$/.test(s)) s = s.slice(0, -1).trim();
    let bal = 0; for (const ch of s) { if (ch === '(') bal++; if (ch === ')') bal--; } while (bal > 0 && s.startsWith('(')) { s = s.slice(1); bal--; } while (bal < 0 && s.endsWith(')')) { s = s.slice(0, -1); bal++; }
    if ((s.match(/\d+(?:[.,]\d+)*/g) || []).length < 2 || !/[+\-−×xX*·]/.test(s.replace(/^-/, ''))) continue;
    const c = calcF(s, ''); if (c.v == null) continue;
    if (!best || s.length > best.s.length) best = { s, v: c.v };
  }
  return best;
}
/* resultado da conta de um item (conta própria/ligada, ou conta escrita no texto) */
function memoCalc(r, m) {
  m = m || memoOf(r); if (!m || m.src === 'etapa') return null;
  if (m.f) { const c = calcF(m.f, rowKey(r), new Set([r.id])); c.kind = 'f'; return c; }
  const fc = findCalc(m.t); return fc ? { v: fc.v, disp: fc.s, miss: [], err: null, kind: 't' } : null;
}
const calcOk = (c, r) => c && c.v != null && Math.abs(r2(c.v) - r2(r.qty)) < 0.005;
/* texto do memorial pronto (tela e Excel) */
function memoText(r, m, c) {
  m = m || memoOf(r); if (!m) return ''; if (m.src === 'etapa') return m.t;
  c = c || memoCalc(r, m);
  if (!m.f) return m.t;
  const sep = m.t && !/\s$/.test(m.t) ? ' ' : '';
  if (!c || c.v == null) return m.t + sep + c.disp;
  return m.t + sep + c.disp + ' = ' + brl(r2(c.v)) + ' ' + (r.u || '');
}
function memoCell(r) {
  const m = memoOf(r); if (!m) return '';
  if (m.src === 'etapa') return `<span class="inh" title="Texto da etapa">${esc(m.t)}</span>`;
  const c = memoCalc(r, m);
  let h = esc(memoText(r, m, c));
  if (c && c.err === 'miss') h += ` <span class="tag or" title="Medida que não existe mais nesta etapa">falta ${esc(c.miss.join(', '))}</span>`;
  else if (c && c.err === 'ref') h += ' <span class="tag or">item excluído na conta</span>';
  else if (c && c.err) h += ' <span class="tag or">conta inválida</span>';
  else if (c && c.v != null) h += calcOk(c, r) ? ' <span class="okc" title="A conta confere com a quantidade">✓</span>' : ` <span class="badc" title="A conta não confere com a quantidade">≠ ${brl(r2(c.v))}</span>`;
  if (m.src === 'link') h += ` <span class="tag lk" title="Texto ligado a outros itens">ligado</span>`;
  return h;
}
function groupMemoText(key, p) {
  p = p || proj(); const md = (p.med || {})[key] || [], e = (p.em || {})[key];
  const a = md.length ? md.map(x => `${x.n} ${fmtMed(x.v)}${x.u ? ' ' + x.u : ''}`).join(' · ') : '';
  return [a, e && e.t ? e.t : ''].filter(Boolean).join(' — ');
}
function groupMemoCell(key) {
  const p = proj(), md = (p.med || {})[key] || [], e = (p.em || {})[key]; let h = '';
  if (md.length) h += `<span class="meds">${md.map(x => `<b>${esc(x.n)}</b> ${fmtMed(x.v)}${x.u ? ' ' + esc(x.u) : ''}`).join(' · ')}</span>`;
  if (e && e.t) h += `${h ? '<br>' : ''}<span class="inh">${esc(e.t)}</span> <span class="tag lk">vale p/ a etapa</span>`;
  return h;
}
/* para o Excel */
function memoExport(x) {
  if (x.kind === 'g') { const p = proj(), md = (p.med || {})[x.key] || [], e = (p.em || {})[x.key]; return [md.map(m => `${m.n}: ${fmtMed(m.v)}${m.u ? ' ' + m.u : ''}`).join('; '), e && e.t ? e.t : ''].filter(Boolean).join(' — '); }
  return memoText(x.r);
}
const anyMemo = () => { const p = proj(); return projRows().some(r => !r.del && (r.memo || r.mg)) || Object.keys(p.em || {}).length > 0 || Object.keys(p.med || {}).length > 0; };
/* conta: tela ↔ guardado ([1.2.3] ↔ [#id]) */
function toEditF(f) { return String(f || '').replace(/\[#(\d+)\]/g, (m, id) => { const it = S.built && S.built.index.get(+id), r = row(+id); return it && r && !r.del ? `[${it.n}]` : '[item excluído]'; }); }
function fromEditF(f) {
  const map = new Map(); if (S.built) for (const x of S.built.flat) if (x.kind === 'i') map.set(x.n, x.r.id);
  return String(f || '').replace(/\[(\d+(?:\.\d+)*)\]/g, (m, n) => map.has(n) ? `[#${map.get(n)}]` : m);
}
/* ---- gravação ---- */
async function saveMemo(r, t, f, scope) {
  /* scope: 'own' | 'link' (troca o texto ligado) | 'etapa' (troca o texto da etapa) */
  const p = Object.assign({}, proj()), m = memoOf(r, p);
  if (scope === 'link' && m && m.mg) { p.mg = Object.assign({}, p.mg, { [m.mg]: { t, f } }); await saveProj(p, [{ pid: p.id, action: 'MEMORIAL', details: `texto ligado (${linkN(m.mg)} itens): ${t.slice(0, 80)}` }]); return; }
  if (scope === 'etapa' && m && m.key) { p.em = Object.assign({}, p.em, { [m.key]: { t } }); await saveProj(p, [{ pid: p.id, action: 'MEMORIAL', details: `etapa ${m.key.split(KSEP).slice(-1)[0]}: ${t.slice(0, 80)}` }]); return; }
  const old = snap(r), nr = snap(r);
  if (t || f) nr.memo = { t, f }; else delete nr.memo;
  delete nr.mg;
  pushUndo('memorial', [old]); await commit([nr], [L(r, 'MEMORIAL', (t + (f ? ' ' + f : '')).slice(0, 120) || 'apagado')]);
}
async function setEtapaMemo(key, t) {
  const p = Object.assign({}, proj()); p.em = Object.assign({}, p.em); if (t) p.em[key] = { t }; else delete p.em[key];
  await saveProj(p, [{ pid: p.id, action: 'MEMORIAL', details: `etapa ${key.split(KSEP).slice(-1)[0]}: ${t ? t.slice(0, 80) : 'removido'}` }]);
}
async function saveMeds(key, list, renames) {
  const p = Object.assign({}, proj()); p.med = Object.assign({}, p.med);
  const clean = list.filter(x => x.n).map(x => ({ n: medName(x.n), v: +x.v || 0, u: (x.u || '').trim() }));
  if (clean.length) p.med[key] = clean; else delete p.med[key];
  const rows = [], olds = [];
  if (renames && renames.length) {
    const rep = s => renames.reduce((a, [o, n]) => a.replace(nameRe(o), n), s || '');
    const mgs = new Set();
    for (const r of projRows()) if (!r.del && underKey(r, key)) {
      if (r.memo && r.memo.f) { const nf = rep(r.memo.f); if (nf !== r.memo.f) { olds.push(snap(r)); const nr = snap(r); nr.memo.f = nf; rows.push(nr); } }
      if (r.mg) mgs.add(r.mg);
    }
    if (mgs.size) { p.mg = Object.assign({}, p.mg); mgs.forEach(id => { if (p.mg[id] && p.mg[id].f) p.mg[id] = Object.assign({}, p.mg[id], { f: rep(p.mg[id].f) }); }); }
  }
  if (rows.length) { pushUndo('medidas', olds); await commit(rows, [], { projects: [] }); }
  await saveProj(p, [{ pid: p.id, action: 'MEDIDAS', details: `${key.split(KSEP).slice(-1)[0]}: ${clean.map(x => x.n + ' ' + fmtMed(x.v)).join(' · ') || 'sem medidas'}` }]);
}
/* depois de mudar medidas: recalcula e pergunta se atualiza as quantidades */
async function recalcAsk(key, only, why) {
  const diff = [];
  for (const r of projRows()) {
    if (r.del || (key && !underKey(r, key)) || (only && !only.has(r.id))) continue;
    const m = memoOf(r); if (!m || !m.f || m.src === 'etapa') continue;
    const c = memoCalc(r, m); if (c && c.v != null && !calcOk(c, r)) diff.push([r, r2(c.v)]);
  }
  if (!diff.length) return 0;
  const it = r => (S.built.index.get(r.id) || {}).n || '';
  const ok = await confirmBox('Atualizar quantidades?', `${why || 'As medidas mudaram.'} <b>${diff.length}</b> item(ns) ficaram com a conta diferente da quantidade:<div class="llist" style="margin-top:8px;max-height:240px">${diff.slice(0, 40).map(([r, v]) => `<div><b>${it(r)}</b> ${esc(r.d.slice(0, 60))}<br><span class="muted">${qfmt(r.qty)} → <b>${brl(v)}</b> ${esc(r.u)}</span></div>`).join('')}</div>`, 'Atualizar quantidades');
  if (!ok) return 0;
  const olds = diff.map(([r]) => snap(r)), rows = diff.map(([r, v]) => Object.assign(snap(r), { qty: v, ed: true }));
  pushUndo('quantidades pela conta', olds); await commit(rows, diff.map(([r, v]) => L(r, 'EDIÇÃO', `Quantidade ${qfmt(r.qty)} → ${qfmt(v)} (memorial)`)));
  render(); toast(`${rows.length} quantidade(s) atualizada(s) pelo memorial.`, 'Desfazer', doUndo); return rows.length;
}

/* mudou a quantidade de um item: os que usam “qtd” dele na conta podem ficar diferentes */
function dependents(id) {
  const set = new Set([id]), withF = projRows().filter(r => !r.del && (memoOf(r) || {}).f && memoOf(r).src !== 'etapa');
  let grew = true;
  while (grew) { grew = false; for (const r of withF) if (!set.has(r.id) && [...memoOf(r).f.matchAll(/\[#(\d+)\]/g)].some(m => set.has(+m[1]))) { set.add(r.id); grew = true; } }
  set.delete(id); return set;
}
const _setQty0 = setQty;
setQty = async function (r, v) {
  const before = +r.qty; await _setQty0(r, v); const nr = row(r.id);
  if (nr && +nr.qty !== before) { const deps = dependents(r.id); if (deps.size) { const it = S.built.index.get(r.id); await recalcAsk(null, deps, `A quantidade do item ${it ? it.n : ''} mudou e é usada na conta de outros itens.`); } }
};

/* ---- painel do item: seção do memorial ---- */
function memoSec(r) {
  if (S.medFor !== r.id) { S.medFor = r.id; S.medEd = false; }
  const m = memoOf(r), key = rowKey(r), meds = medsAt(key), own = medOwner(key), ownName = own ? groupLabel(own) || own.split(KSEP).slice(-1)[0] : '';
  const t = m && m.src !== 'etapa' ? m.t : '', f = m && m.src !== 'etapa' ? toEditF(m.f) : '';
  const tag = m ? (m.src === 'link' ? `<span class="tag lk">ligado a ${linkN(m.mg)} itens</span>` : m.src === 'etapa' ? '<span class="tag lk">texto da etapa</span>' : '') : '';
  let medBox = '';
  if (meds.size || S.medEd) {
    const list = own ? (proj().med || {})[own] || [] : [];
    medBox = `<div class="medbox"><div><span class="muted">Medidas${own ? ' de ' + esc(ownName) : ''}:</span> ${[...meds.values()].map(x => `<b>${esc(x.n)}</b> ${fmtMed(x.v)}${x.u ? ' ' + esc(x.u) : ''}`).join(' · ') || '<span class="muted">nenhuma</span>'} <a class="lnk" data-mm="medEd">${S.medEd ? 'fechar' : 'editar'}</a></div>
      ${S.medEd ? `<table class="params" data-medkey="${esc(own || key)}">${(own ? list : (proj().med || {})[key] || []).map((x, i) => `<tr><td><input data-mdn="${i}" value="${esc(x.n)}"></td><td><input class="v" data-mdv="${i}" inputmode="decimal" value="${fmtMed(x.v)}"></td><td class="u"><input data-mdu="${i}" value="${esc(x.u || '')}"></td><td><button class="iconbtn" data-mdd="${i}" title="Excluir medida">${ic('trash')}</button></td></tr>`).join('')}</table>
      <button class="btn sm" data-mm="medAdd">+ Nova medida</button> <span class="muted" style="font-size:11.5px">Mudou aqui, vale para todos os itens da etapa.</span>` : ''}</div>`;
  } else medBox = `<div class="muted" style="font-size:12px;margin-bottom:6px">Sem medidas nesta etapa. <a class="lnk" data-mm="medNew">Criar medidas</a> (ex.: LARGURA, COMPRIMENTO, ALTURA) para usar nas contas.</div>`;
  let refs = S.built ? S.built.flat.filter(x => x.kind === 'i' && (own ? underKey(x.r, own) : x.parent === (S.built.index.get(r.id) || {}).parent)) : [];
  { const i = refs.findIndex(x => x.r.id === r.id); refs = refs.filter(x => x.r.id !== r.id); const a = Math.max(0, Math.min(i - 5, refs.length - 10)); refs = refs.slice(a, a + 10); }
  const chips = [...meds.keys()].map(n => `<span data-mins="${esc(n)}">${esc(n)}</span>`).join('') + ['PI', '²', '×', '÷', '+', '−', '(', ')'].map(o => `<span class="op" data-mins="${o}">${o}</span>`).join('') + refs.map(x => `<span class="ref" data-mins="[${x.n}]" title="${esc(x.r.d)}">qtd ${x.n}</span>`).join('') + '<span class="hint">ou digite [nº do item]</span>';
  const body = `${medBox}
    <small class="muted">Texto</small><textarea id="mmT" class="auto" placeholder="${m && m.src === 'etapa' ? esc('Sem texto próprio: usa o da etapa — “' + m.t.slice(0, 80) + '”') : 'Ex.: ÁREA DA ESCAVAÇÃO × PROFUNDIDADE:'}">${esc(t)}</textarea>
    <small class="muted">Conta <span style="font-weight:400">(opcional — toque para inserir)</span></small><div class="mchips">${chips}</div>
    <textarea id="mmF" class="auto mono" placeholder="Ex.: (COMPRIMENTO + FOLGA) × (LARGURA + FOLGA) × ALTURA">${esc(f)}</textarea>
    <div id="mmR"></div>
    <div class="row-actions" style="margin-top:8px"><button class="btn sm pri" data-mm="save">Salvar</button><button class="btn sm" data-mm="etapa" title="Este texto passa a valer para todos os itens da etapa sem texto próprio">Usar para a etapa toda</button>${m && m.src !== 'etapa' ? '<button class="btn sm" data-mm="clear">Apagar</button>' : ''}</div>
    ${m && m.src === 'link' ? `<div class="muted" style="font-size:12px;margin-top:6px">Este texto está em ${linkN(m.mg)} itens. Ao salvar, o app pergunta se troca em todos ou só neste.</div>` : ''}`;
  return sec('memo', 'pen', 'Memorial de cálculo ' + tag, m ? '•' : '', body, !m && !meds.size);
}
function memoLive() {
  const r = row(S.sel), out = $('#mmR'); if (!r || !out) return;
  const t = $('#mmT').value, f = fromEditF($('#mmF').value.trim());
  let c = null;
  if (f) { c = calcF(f, rowKey(r), new Set([r.id])); } else { const fc = findCalc(t); if (fc) c = { v: fc.v, err: null }; }
  if (!c) { out.innerHTML = ''; return; }
  if (c.err === 'miss') { out.innerHTML = `<div class="mres bad">Falta a medida <b>${esc(c.miss.join(', '))}</b> nesta etapa — crie em Medidas ou corrija a conta.</div>`; return; }
  if (c.err) { out.innerHTML = `<div class="mres bad">${c.err === 'ref' ? 'A conta usa um item que não existe (ou foi excluído).' : 'Conta inválida — confira parênteses e sinais.'}</div>`; return; }
  const ok = calcOk(c, r);
  out.innerHTML = `<div class="mres ${ok ? '' : 'bad'}">Resultado = ${brl(r2(c.v))} ${esc(r.u)} · quantidade ${qfmt(r.qty)} ${ok ? '✓ confere' : '— não confere'}</div>${ok ? '' : `<button class="btn sm pri" data-mm="useq" style="margin-top:6px">Usar ${brl(r2(c.v))} como quantidade</button>`}`;
}
async function memoSaveFromDrawer(r) {
  const t = ($('#mmT').value || '').trim(), f = fromEditF(($('#mmF').value || '').trim()), m = memoOf(r);
  const same = m && m.src !== 'etapa' && m.t === t && (m.f || '') === f; if (same) return false;
  if (m && m.src === 'link' && linkN(m.mg) > 1) {
    const all = await confirmBox('Texto ligado', `Este texto está em <b>${linkN(m.mg)} itens</b>. Trocar em todos?<div class="muted" style="margin-top:6px">“Só neste” separa este item dos outros.</div>`, 'Trocar em todos', 'Só neste');
    await saveMemo(r, t, f, all ? 'link' : 'own');
  } else if (m && m.src === 'etapa' && t && !f) {
    const n = etapaN(m.key);
    const all = await confirmBox('Texto da etapa', `Este texto vem da etapa <b>${esc(groupLabel(m.key))}</b> (${n} item(ns) usam). Trocar na etapa (todos) ou só neste item?`, 'Trocar na etapa', 'Só neste');
    await saveMemo(r, t, '', all ? 'etapa' : 'own');
  } else if (m && m.src === 'link') await saveMemo(r, t, f, 'link');
  else await saveMemo(r, t, f, 'own');
  return true;
}
$('#drawer').addEventListener('click', async e => {
  if (S.dMode !== 'item') return; const r = row(S.sel); if (!r) return;
  const ins = e.target.closest('[data-mins]');
  if (ins) { const fa = $('#mmF'), v = ins.dataset.mins, foc = document.activeElement === fa, a = foc ? fa.selectionStart : fa.value.length, b = foc ? fa.selectionEnd : a, pad = /^[\p{L}\[(]/u.test(v) && a > 0 && !/\s|\(/.test(fa.value[a - 1]) ? ' ' : ''; fa.value = fa.value.slice(0, a) + pad + v + fa.value.slice(b); const np = a + pad.length + v.length; fa.focus(); fa.setSelectionRange(np, np); autoGrow(fa); memoLive(); return; }
  const b = e.target.closest('[data-mm]'); if (!b) return; const a = b.dataset.mm;
  try {
    if (a === 'save') { const ch = await memoSaveFromDrawer(r); render(); if (ch) toast('Memorial salvo.', 'Desfazer', doUndo); return; }
    if (a === 'clear') { const m = memoOf(r); await saveMemo(r, '', '', 'own'); render(); toast(m && m.src === 'link' ? 'Memorial apagado deste item (os outros continuam).' : 'Memorial apagado.', 'Desfazer', doUndo); return; }
    if (a === 'etapa') { const t = ($('#mmT').value || '').trim(); if (!t) return toast('Escreva o texto primeiro.'); const key = (S.built.index.get(r.id) || {}).parent; if (!key) return; if (!(await confirmBox('Usar para a etapa toda', `O texto passa a valer para todos os itens de <b>${esc(groupLabel(key))}</b> que não têm memorial próprio — inclusive os que entrarem depois. Mudou na etapa, muda em todos.${$('#mmF').value.trim() ? '<div class="muted" style="margin-top:6px">A conta não vai para a etapa (cada item tem a sua).</div>' : ''}`, 'Usar na etapa'))) return; await setEtapaMemo(key, t); const m = memoOf(r); if (m && m.src === 'own' && m.t === t && !m.f) await saveMemo(r, '', '', 'own'); render(); toast('Texto da etapa salvo.'); return; }
    if (a === 'useq') { const f = fromEditF($('#mmF').value.trim()); await memoSaveFromDrawer(r); const rr = row(r.id), c = f ? calcF(f, rowKey(rr), new Set([rr.id])) : (() => { const fc = findCalc($('#mmT') ? $('#mmT').value : ''); return fc && { v: fc.v }; })(); if (c && c.v != null) await setQty(rr, brl(r2(c.v))); return; }
    if (a === 'medEd') { S.medEd = !S.medEd; secState.memo = false; renderDrawer(); return; }
    if (a === 'medNew') { const k = rowKey(r), p = Object.assign({}, proj()); p.med = Object.assign({}, p.med, { [k]: [{ n: 'LARGURA', v: 0, u: 'm' }] }); await saveProj(p); S.medFor = r.id; S.medEd = true; secState.memo = false; render(); return; }
    if (a === 'medAdd') { const k = $('#drawer [data-medkey]').dataset.medkey, list = ((proj().med || {})[k] || []).slice(); let n = 'NOVA', i = 2; while (list.some(x => x.n === n)) n = 'NOVA_' + i++; list.push({ n, v: 0, u: 'm' }); await saveMeds(k, list); render(); return; }
  } catch (err) { logErr(err, 'memorial'); toast('Erro: ' + err.message); }
});
$('#drawer').addEventListener('click', async e => {
  if (S.dMode !== 'item') return; const d = e.target.closest('[data-mdd]'); if (!d) return;
  const k = $('#drawer [data-medkey]').dataset.medkey, list = ((proj().med || {})[k] || []).slice(), i = +d.dataset.mdd, gone = list[i];
  const used = projRows().filter(r => !r.del && underKey(r, k) && (memoOf(r) || {}).f && nameRe(gone.n).test(memoOf(r).f)).length;
  if (used && !(await confirmBox('Excluir medida', `<b>${esc(gone.n)}</b> é usada na conta de ${used} item(ns). Essas contas ficam marcadas em laranja até você corrigir.`, 'Excluir'))) return;
  list.splice(i, 1); await saveMeds(k, list); render();
});
$('#drawer').addEventListener('change', async e => {
  if (S.dMode !== 'item') return; const t = e.target, tb = t.closest('[data-medkey]'); if (!tb) return;
  const k = tb.dataset.medkey, list = ((proj().med || {})[k] || []).map(x => Object.assign({}, x));
  try {
    if (t.dataset.mdn != null) { const i = +t.dataset.mdn, nw = medName(t.value), old = list[i].n; if (!nw) { t.value = old; return; } if (list.some((x, j) => j !== i && x.n === nw)) { t.value = old; return toast('Já existe uma medida com esse nome.'); } list[i].n = nw; await saveMeds(k, list, nw !== old ? [[old, nw]] : null); render(); return; }
    if (t.dataset.mdv != null) { const v = parseNum(t.value); if (isNaN(v)) { render(); return toast('Valor inválido.'); } list[+t.dataset.mdv].v = v; await saveMeds(k, list); render(); await recalcAsk(k); return; }
    if (t.dataset.mdu != null) { list[+t.dataset.mdu].u = t.value.trim(); await saveMeds(k, list); render(); }
  } catch (err) { logErr(err, 'medidas'); toast('Erro: ' + err.message); }
});
$('#drawer').addEventListener('pointerdown', e => { if (e.target.closest('[data-mins]') && document.activeElement && document.activeElement.id === 'mmF') e.preventDefault(); });
$('#drawer').addEventListener('input', e => { if (e.target.id === 'mmT' || e.target.id === 'mmF') { autoGrow(e.target); memoLive(); } });
$('#drawer').addEventListener('focusout', async e => {
  if (S.dMode !== 'item' || !(e.target.id === 'mmT' || e.target.id === 'mmF')) return;
  if (e.relatedTarget && (e.relatedTarget.id === 'mmT' || e.relatedTarget.id === 'mmF' || e.relatedTarget.closest('[data-mm],[data-mins]'))) return;
  const r = row(S.sel); if (!r) return; const m = memoOf(r);
  if (m && (m.src === 'link' || m.src === 'etapa')) return; /* esses pedem confirmação: só no Salvar */
  if (await memoSaveFromDrawer(r)) toast('Memorial salvo.', 'Desfazer', doUndo);
});
function memoAfterDraw() { const t = $('#mmT'), f = $('#mmF'); if (t) autoGrow(t); if (f) autoGrow(f); memoLive(); }

/* ---- janela genérica (memorial da etapa, modelos, vários) ---- */
function mx(title, html, wide) {
  mxClose(); const m = document.createElement('div'); m.className = 'modal on mx'; m.id = 'mx';
  m.innerHTML = `<div class="box ${wide ? 'wide' : ''}"><div class="mxh"><h3>${esc(title)}</h3><button class="iconbtn" data-mx="close" title="Fechar">${ic('x')}</button></div><div class="mxb">${html}</div></div>`;
  document.body.appendChild(m); m.addEventListener('click', e => { if (e.target.closest('[data-mx="close"]') || e.target === m) mxClose(); });
  return m;
}
function mxClose() { const m = $('#mx'); if (m) m.remove(); }
const medRowsHtml = (list, withDesc) => list.map((x, i) => `<tr data-i="${i}"><td><input data-k="n" value="${esc(x.n)}" data-old="${esc(x.n)}"></td><td><input class="v" data-k="v" inputmode="decimal" value="${fmtMed(x.v)}"></td><td class="u"><input data-k="u" value="${esc(x.u || '')}"></td>${withDesc ? `<td><input data-k="d" value="${esc(x.d || '')}" placeholder="descrição (opcional)"></td>` : ''}<td><button class="iconbtn" data-mrm title="Excluir">${ic('trash')}</button></td></tr>`).join('');
const readMedRows = el => $$in('tr[data-i]', el).map(tr => { const g = k => (tr.querySelector(`[data-k="${k}"]`) || {}).value || ''; return { n: medName(g('n')), v: parseNum(g('v')) || 0, u: g('u').trim(), d: g('d').trim(), old: (tr.querySelector('[data-k="n"]') || {}).dataset.old || '' }; }).filter(x => x.n);
function $$in(sel, el) { return [...(el || document).querySelectorAll(sel)]; }

/* memorial e medidas da etapa (menu ⋯ da etapa) */
function etapaMemo(key) {
  const p = proj(), g = S.built.index.get(key); if (!g) return;
  const list = ((p.med || {})[key] || []).map(x => Object.assign({}, x)), inh = [...medsAt(key).values()].filter(x => x.owner !== key);
  const m = mx(`Memorial e medidas — ${g.n} ${g.d}`, `
    <div class="fld"><small>Texto da etapa</small><textarea id="emT" class="auto" rows="2" placeholder="Ex.: CONFORME LISTA DE MATERIAIS DA PRANCHA HID-02 (QIBUILDER)">${esc(((p.em || {})[key] || {}).t || '')}</textarea></div>
    <div class="muted" style="font-size:12px;margin:4px 0 12px">Vale para todos os itens desta etapa (e subetapas) que não têm memorial próprio — inclusive os que entrarem depois. Mudou aqui, muda em todos.</div>
    <div style="font-weight:600;margin-bottom:4px">Medidas da etapa</div>
    ${inh.length ? `<div class="muted" style="font-size:12px;margin-bottom:6px">Herdadas de cima: ${inh.map(x => `<b>${esc(x.n)}</b> ${fmtMed(x.v)}`).join(' · ')}</div>` : ''}
    <table class="params" id="emM"><tbody>${medRowsHtml(list)}</tbody></table>
    <button class="btn sm" id="emAdd">+ Nova medida</button> <span class="muted" style="font-size:11.5px">ex.: LARGURA, COMPRIMENTO, ALTURA, DIÂMETRO, AFASTAMENTO</span>
    <div class="row-actions" style="margin-top:16px;border-top:1px solid var(--line);padding-top:12px"><button class="btn" id="emSaveModel">Salvar etapa como modelo…</button><button class="btn" id="emApply">Aplicar modelo aqui…</button><div class="grow"></div><button class="btn" data-mx="close">Cancelar</button><button class="btn pri" id="emOk">Salvar</button></div>`, true);
  autoGrow($('#emT'));
  m.addEventListener('click', async e => {
    if (e.target.closest('#emAdd')) { const tb = $('#emM tbody'); const i = tb.children.length; tb.insertAdjacentHTML('beforeend', medRowsHtml([{ n: '', v: 0, u: 'm' }]).replace('data-i="0"', `data-i="${i}"`)); tb.lastElementChild.querySelector('input').focus(); return; }
    const rm = e.target.closest('[data-mrm]'); if (rm) { rm.closest('tr').remove(); return; }
    if (e.target.closest('#emSaveModel')) { mxClose(); return saveAsModel(key); }
    if (e.target.closest('#emApply')) { mxClose(); return modelsDlg(key); }
    if (e.target.closest('#emOk')) {
      const meds = readMedRows($('#emM')), names = meds.map(x => x.n);
      if (new Set(names).size !== names.length) return toast('Há medidas com o mesmo nome.');
      const renames = meds.filter(x => x.old && x.old !== x.n).map(x => [x.old, x.n]);
      const oldV = JSON.stringify(((proj().med || {})[key] || []).map(x => [x.n, +x.v])), et = (m.querySelector('#emT').value || '').trim();
      mxClose();
      try {
        await setEtapaMemo(key, et);
        await saveMeds(key, meds, renames);
        render(); toast('Memorial da etapa salvo.');
        if (JSON.stringify(meds.map(x => [x.n, +x.v])) !== oldV) await recalcAsk(key);
      } catch (err) { logErr(err, 'memorial etapa'); toast('Erro: ' + err.message); }
    }
  });
  m.addEventListener('input', e => { if (e.target.id === 'emT') autoGrow(e.target); });
}

/* memorial para vários itens (barra de seleção) */
function bulkMemo() {
  const ids = [...S.multi].filter(id => row(id)); if (!ids.length) return;
  const withOwn = ids.filter(id => { const m = memoOf(row(id)); return m && m.src !== 'etapa'; }).length;
  const m = mx(`Memorial para ${ids.length} itens`, `
    <div class="fld"><small>Texto</small><textarea id="bmT" class="auto" rows="2" placeholder="Ex.: CONFORME DETALHE 3 DA PRANCHA HID-04"></textarea></div>
    <div class="fld" style="margin-top:8px"><small>Conta (opcional — vale para todos, ex.: LARGURA × ALTURA)</small><textarea id="bmF" class="auto mono" rows="1"></textarea></div>
    <div class="opt" style="margin-top:10px">
      <label><input type="checkbox" id="bmKeep" ${withOwn ? 'checked' : ''}><span><b>Não trocar o texto de quem já tem memorial próprio</b>${withOwn} item(ns) já têm.</span></label>
      <label><input type="checkbox" id="bmDel"><span><b>Apagar o memorial dos selecionados</b>Eles voltam a usar o texto da etapa, se houver.</span></label></div>
    <div class="muted" style="font-size:12px;margin-top:8px">O texto fica <b>ligado</b>: se depois você mudar em um item, o app pergunta se troca em todos.</div>
    <div class="row-actions" style="margin-top:14px"><div class="grow"></div><button class="btn" data-mx="close">Cancelar</button><button class="btn pri" id="bmOk">Aplicar</button></div>`);
  m.addEventListener('input', e => { if (e.target.tagName === 'TEXTAREA') autoGrow(e.target); });
  m.querySelector('#bmOk').onclick = async () => {
    const t = m.querySelector('#bmT').value.trim(), f = fromEditF(m.querySelector('#bmF').value.trim()), keep = m.querySelector('#bmKeep').checked, del = m.querySelector('#bmDel').checked;
    if (!del && !t && !f) return toast('Escreva o texto.');
    const target = ids.map(row).filter(r => del || !keep || !((memoOf(r) || {}).src === 'own' || (memoOf(r) || {}).src === 'link'));
    if (!target.length) { mxClose(); return toast('Nenhum item alterado (todos já têm memorial próprio).'); }
    const olds = target.map(snap), p = Object.assign({}, proj()); let rows;
    if (del) rows = target.map(r => { const n = snap(r); delete n.memo; delete n.mg; return n; });
    else { const id = 'g' + Date.now().toString(36); p.mg = Object.assign({}, p.mg, { [id]: { t, f } }); await saveProj(p); rows = target.map(r => { const n = snap(r); delete n.memo; n.mg = id; return n; }); }
    pushUndo('memorial em vários', olds); await commit(rows, target.map(r => L(r, 'MEMORIAL', del ? 'apagado (vários)' : t.slice(0, 100))));
    mxClose(); S.multi.clear(); S.selMode = false; render();
    toast(del ? `Memorial apagado de ${rows.length} item(ns).` : `Memorial aplicado a ${rows.length} item(ns)${ids.length - rows.length ? ` (${ids.length - rows.length} mantido(s))` : ''}.`, 'Desfazer', doUndo);
  };
}
$('#bMemo').onclick = bulkMemo;

/* referências e chaves ao copiar / renomear / excluir etapas */
function remapRefs(rows, idMap) {
  for (const r of rows) if (r.memo && r.memo.f) r.memo.f = r.memo.f.replace(/\[#(\d+)\]/g, (m, id) => idMap.has(+id) ? `[#${idMap.get(+id)}]` : m);
}
function remapEtapaData(p, from, to, copy) {
  for (const f of (copy ? ['med', 'em'] : ['med', 'em', 'conf'])) {
    const o = Object.assign({}, p[f] || {}); let ch = false;
    for (const k of Object.keys(p[f] || {})) if (k === from || k.startsWith(from + KSEP)) { o[remapKey(k, from, to)] = JSON.parse(JSON.stringify(p[f][k])); if (!copy) delete o[k]; ch = true; }
    if (ch) p[f] = o;
  }
}
function dropEtapaData(p, key) { for (const f of ['med', 'em', 'conf']) { if (!p[f]) continue; const o = Object.assign({}, p[f]); for (const k of Object.keys(o)) if (k === key || k.startsWith(key + KSEP)) delete o[k]; p[f] = o; } }

/* =====================================================================
   MODELOS DE MEMORIAL (guardados neste aparelho, valem para todos os orçamentos)
   item: { s: subetapa, c, b, d, u, t, f }   — na conta, [@3] = quantidade do 4º item do modelo
   ===================================================================== */
const CIS_EST = 'CONFORME ÚLTIMA PRANCHA DO PROJETO ESTRUTURAL';
function DEFAULT_MODELS() {
  const loc = { s: 'LOCAÇÃO', c: '99059', b: 'SINAPI', d: 'LOCAÇÃO CONVENCIONAL DE OBRA, UTILIZANDO GABARITO DE TÁBUAS CORRIDAS PONTALETADAS', u: 'M' };
  const rect = {
    id: 'cis-ret', name: 'Cisterna retangular',
    med: [{ n: 'COMPRIMENTO', v: 3, u: 'm' }, { n: 'LARGURA', v: 2, u: 'm' }, { n: 'ALTURA', v: 2, u: 'm', d: 'profundidade até a laje de fundo' }, { n: 'AFASTAMENTO', v: 1.5, u: 'm', d: 'locação, cada lado' }, { n: 'FOLGA', v: 1.2, u: 'm', d: 'escavação, total' }, { n: 'LASTRO', v: 0.05, u: 'm', d: 'espessura' }],
    items: [
      Object.assign({}, loc, { t: 'PERÍMETRO DE LOCAÇÃO + AFASTAMENTO DE CADA LADO: ', f: '(AFASTAMENTO + COMPRIMENTO + AFASTAMENTO) × 2 + (AFASTAMENTO + LARGURA + AFASTAMENTO) × 2' }),
      { s: 'MOVIMENTO DE TERRA', c: '96523', b: 'SINAPI', d: 'ESCAVAÇÃO MANUAL PARA BLOCO DE COROAMENTO OU SAPATA', u: 'M3', t: 'ÁREA DA ESCAVAÇÃO × PROFUNDIDADE: ', f: '(COMPRIMENTO + FOLGA) × (LARGURA + FOLGA) × ALTURA' },
      { s: 'MOVIMENTO DE TERRA', c: '101616', b: 'SINAPI', d: 'PREPARO DE FUNDO DE VALA (ACERTO DO SOLO NATURAL)', u: 'M2', t: 'ÁREA DA ESCAVAÇÃO: ', f: '(COMPRIMENTO + FOLGA) × (LARGURA + FOLGA)' },
      { s: 'MOVIMENTO DE TERRA', c: '93382', b: 'SINAPI', d: 'REATERRO MANUAL DE VALAS, COM COMPACTADOR DE SOLOS DE PERCUSSÃO', u: 'M3', t: 'VOLUME DE ESCAVAÇÃO − VOLUME DA CISTERNA: ', f: '[@1] − COMPRIMENTO × LARGURA × ALTURA' },
      { s: 'ESTRUTURA DE CONCRETO ARMADO', c: '96616', b: 'SINAPI', d: 'LASTRO DE CONCRETO MAGRO, APLICADO EM BLOCOS DE COROAMENTO OU SAPATAS', u: 'M3', t: 'ÁREA DO FUNDO × ESPESSURA DO LASTRO: ', f: '[@2] × LASTRO' },
      { s: 'ESTRUTURA DE CONCRETO ARMADO', c: '', b: '', d: 'FÔRMA PARA PAREDES E LAJES DA CISTERNA', u: 'M2', t: CIS_EST, f: '' },
      { s: 'ESTRUTURA DE CONCRETO ARMADO', c: '91601', b: 'SINAPI', d: 'ARMAÇÃO DO SISTEMA DE PAREDES DE CONCRETO, VERGALHÃO DE 6,3 MM', u: 'KG', t: CIS_EST, f: '' },
      { s: 'ESTRUTURA DE CONCRETO ARMADO', c: '91602', b: 'SINAPI', d: 'ARMAÇÃO DO SISTEMA DE PAREDES DE CONCRETO, VERGALHÃO DE 8,0 MM', u: 'KG', t: CIS_EST, f: '' },
      { s: 'ESTRUTURA DE CONCRETO ARMADO', c: '103684', b: 'SINAPI', d: 'CONCRETAGEM DE RESERVATÓRIOS, FCK=25 MPA, COM USO DE BOMBA', u: 'M3', t: CIS_EST, f: '' },
      { s: 'IMPERMEABILIZAÇÃO E REVESTIMENTO', c: '98546', b: 'SINAPI', d: 'IMPERMEABILIZAÇÃO DE SUPERFÍCIE COM MANTA ASFÁLTICA, UMA CAMADA, E=4MM', u: 'M2', t: 'IGUAL À ÁREA DE FÔRMA: ', f: '[@5]' },
      { s: 'IMPERMEABILIZAÇÃO E REVESTIMENTO', c: '87879', b: 'SINAPI', d: 'CHAPISCO APLICADO EM ALVENARIAS E ESTRUTURAS DE CONCRETO INTERNAS', u: 'M2', t: 'IGUAL À ÁREA DE FÔRMA: ', f: '[@5]' }
    ]
  };
  const circ = {
    id: 'cis-circ', name: 'Cisterna circular',
    med: [{ n: 'DIÂMETRO', v: 3, u: 'm', d: 'externo' }, { n: 'ALTURA', v: 2, u: 'm', d: 'profundidade até a laje de fundo' }, { n: 'AFASTAMENTO', v: 1.5, u: 'm', d: 'locação, cada lado' }, { n: 'FOLGA', v: 1.2, u: 'm', d: 'escavação, no diâmetro' }, { n: 'LASTRO', v: 0.05, u: 'm', d: 'espessura' }],
    items: rect.items.map(x => Object.assign({}, x))
  };
  circ.items[0].f = '(DIÂMETRO + 2 × AFASTAMENTO) × 4'; circ.items[0].t = 'LOCAÇÃO RETANGULAR EM VOLTA DA CISTERNA (LADO = DIÂMETRO + AFASTAMENTO DE CADA LADO) × 4 LADOS: ';
  circ.items[1].f = 'PI × ((DIÂMETRO + FOLGA) ÷ 2)² × ALTURA'; circ.items[1].t = 'ÁREA CIRCULAR DA ESCAVAÇÃO × PROFUNDIDADE: ';
  circ.items[2].f = 'PI × ((DIÂMETRO + FOLGA) ÷ 2)²'; circ.items[2].t = 'ÁREA CIRCULAR DA ESCAVAÇÃO: ';
  circ.items[3].f = '[@1] − PI × (DIÂMETRO ÷ 2)² × ALTURA';
  const base = {
    id: 'base-res', name: 'Base de reservatório metálico',
    med: [{ n: 'DIÂMETRO', v: 3, u: 'm', d: 'da base' }, { n: 'ALTURA', v: 0.4, u: 'm', d: 'altura da base' }, { n: 'AFASTAMENTO', v: 1, u: 'm', d: 'locação, cada lado' }, { n: 'FOLGA', v: 0.6, u: 'm', d: 'escavação, no diâmetro' }, { n: 'LASTRO', v: 0.05, u: 'm', d: 'espessura' }],
    items: [
      Object.assign({}, loc, { t: 'LOCAÇÃO RETANGULAR EM VOLTA DA BASE (LADO = DIÂMETRO + AFASTAMENTO DE CADA LADO) × 4 LADOS: ', f: '(DIÂMETRO + 2 × AFASTAMENTO) × 4' }),
      { s: 'MOVIMENTO DE TERRA', c: '96523', b: 'SINAPI', d: 'ESCAVAÇÃO MANUAL PARA BLOCO DE COROAMENTO OU SAPATA', u: 'M3', t: 'ÁREA CIRCULAR DA ESCAVAÇÃO × ALTURA DA BASE: ', f: 'PI × ((DIÂMETRO + FOLGA) ÷ 2)² × ALTURA' },
      { s: 'MOVIMENTO DE TERRA', c: '101616', b: 'SINAPI', d: 'PREPARO DE FUNDO DE VALA (ACERTO DO SOLO NATURAL)', u: 'M2', t: 'ÁREA CIRCULAR DA ESCAVAÇÃO: ', f: 'PI × ((DIÂMETRO + FOLGA) ÷ 2)²' },
      { s: 'ESTRUTURA DE CONCRETO ARMADO', c: '96616', b: 'SINAPI', d: 'LASTRO DE CONCRETO MAGRO, APLICADO EM BLOCOS DE COROAMENTO OU SAPATAS', u: 'M3', t: 'ÁREA DO FUNDO × ESPESSURA DO LASTRO: ', f: '[@2] × LASTRO' },
      { s: 'ESTRUTURA DE CONCRETO ARMADO', c: '', b: '', d: 'FÔRMA CIRCULAR DA BASE DO RESERVATÓRIO', u: 'M2', t: 'PERÍMETRO DA BASE × ALTURA: ', f: 'PI × DIÂMETRO × ALTURA' },
      { s: 'ESTRUTURA DE CONCRETO ARMADO', c: '', b: '', d: 'ARMAÇÃO DA BASE DO RESERVATÓRIO', u: 'KG', t: 'CONFORME PROJETO ESTRUTURAL DA BASE', f: '' },
      { s: 'ESTRUTURA DE CONCRETO ARMADO', c: '107276', b: 'SINAPI', d: 'CONCRETAGEM DE RADIER, PISO OU LAJE SOBRE SOLO, FCK 25 MPA', u: 'M3', t: 'ÁREA DA BASE × ALTURA: ', f: 'PI × (DIÂMETRO ÷ 2)² × ALTURA' },
      { s: 'MOVIMENTO DE TERRA', c: '93382', b: 'SINAPI', d: 'REATERRO MANUAL DE VALAS, COM COMPACTADOR DE SOLOS DE PERCUSSÃO', u: 'M3', t: 'VOLUME DE ESCAVAÇÃO − VOLUME DA BASE − LASTRO: ', f: '[@1] − [@6] − [@3]' }
    ]
  };
  return [rect, circ, base];
}
async function getModels() { if (S.models) return S.models; let m = null; try { m = await S.store.meta('memModels'); } catch (_) {} S.models = Array.isArray(m) ? m : DEFAULT_MODELS(); return S.models; }
async function putModels(list) { S.models = list; await S.store.setMeta('memModels', list); }
async function modelsDlg(key) {
  const list = await getModels(), g = key && S.built.index.get(key);
  const m = mx('Modelos de memorial', `<div class="muted" style="margin-bottom:10px">O modelo guarda as medidas (com valores padrão), as composições e as contas. Ao aplicar, o app pede só as medidas.${g ? ` Vai entrar como subetapa de <b>${esc(g.n + ' ' + g.d)}</b>.` : ''}</div>
    <div class="mlist">${list.map((x, i) => `<div class="mrow"><div style="flex:1;min-width:0"><b>${esc(x.name)}</b><div class="muted" style="font-size:12px">${x.med.map(d => d.n).join(', ')} · ${x.items.length} itens</div></div><div class="row-actions" style="margin:0">${g ? `<button class="btn sm pri" data-ma="apply" data-i="${i}">Aplicar</button>` : ''}<button class="btn sm" data-ma="edit" data-i="${i}">Editar</button><button class="btn sm" data-ma="copy" data-i="${i}">Copiar</button><button class="iconbtn" data-ma="del" data-i="${i}" title="Excluir">${ic('trash')}</button></div></div>`).join('') || '<div class="muted">Nenhum modelo.</div>'}</div>
    <div class="row-actions" style="margin-top:12px">${g ? '<button class="btn" data-ma="save">Salvar esta etapa como modelo…</button>' : ''}<button class="btn ghost" data-ma="reset">Restaurar modelos padrão</button><div class="grow"></div><button class="btn" data-mx="close">Fechar</button></div>`, true);
  m.addEventListener('click', async e => {
    const b = e.target.closest('[data-ma]'); if (!b) return; const a = b.dataset.ma, i = +b.dataset.i, x = list[i];
    try {
      if (a === 'apply') { mxClose(); return applyModel(x, key); }
      if (a === 'edit') { mxClose(); return editModel(i, key); }
      if (a === 'copy') { const c = JSON.parse(JSON.stringify(x)); c.id = 'm' + Date.now().toString(36); c.name = x.name + ' (cópia)'; list.splice(i + 1, 0, c); await putModels(list); mxClose(); return modelsDlg(key); }
      if (a === 'del') { if (!(await confirmBox('Excluir modelo', `Excluir o modelo <b>${esc(x.name)}</b>? Os orçamentos que já usaram não mudam.`, 'Excluir'))) return; list.splice(i, 1); await putModels(list); mxClose(); return modelsDlg(key); }
      if (a === 'save') { mxClose(); return saveAsModel(key); }
      if (a === 'reset') { if (!(await confirmBox('Restaurar modelos padrão', 'Os três modelos padrão (Cisterna retangular, Cisterna circular, Base de reservatório metálico) voltam ao original. Os seus modelos continuam.', 'Restaurar'))) return; const d = DEFAULT_MODELS(); const keep = list.filter(y => !d.some(z => z.id === y.id)); await putModels(d.concat(keep)); mxClose(); return modelsDlg(key); }
    } catch (err) { logErr(err, 'modelos'); toast('Erro: ' + err.message); }
  });
}
function evalModel(x, meds) {
  /* calcula as quantidades do modelo com as medidas informadas (para mostrar antes de criar) */
  const vals = [], mm = new Map(meds.map(d => [d.n.toUpperCase(), d.v]));
  const one = (i, seen) => {
    if (vals[i] !== undefined) return vals[i]; const it = x.items[i]; if (!it || !it.f) return (vals[i] = 0);
    if (seen.has(i)) return 0; seen.add(i);
    let s = normNums(' ' + it.f + ' ').replace(/\[@(\d+)\]/g, (m, k) => '(' + one(+k, seen) + ')');
    for (const n of [...mm.keys()].sort((a, b) => b.length - a.length)) s = s.replace(nameRe(n), '(' + mm.get(n) + ')');
    s = s.replace(/(?<![\p{L}\d_])(PI|Pi|pi)(?![\p{L}\d_])|π/gu, '(' + Math.PI + ')').replace(/²/g, '**2').replace(/³/g, '**3').replace(/\^/g, '**').replace(/[×·∙]/g, '*').replace(/÷/g, '/').replace(/[−–]/g, '-').replace(/(?<=[\d)\s])[xX](?=[\s\d(])/g, '*');
    let v = 0; if (/^[\d.\s+\-*/()eE]*$/.test(s)) { try { v = Function('return (' + s + ')')(); } catch (_) { v = 0; } }
    return (vals[i] = isFinite(v) ? r2(v) : 0);
  };
  x.items.forEach((_, i) => one(i, new Set()));
  return vals;
}
function applyModel(x, key) {
  const g = S.built.index.get(key); if (!g) return;
  const m = mx(`Aplicar “${x.name}”`, `<div class="muted" style="margin-bottom:8px">Entra como subetapa de <b>${esc(g.n + ' ' + g.d)}</b>, com ${x.items.length} itens. Informe as medidas:</div>
    <div class="fld"><small>Nome da subetapa</small><input id="amN" value="${esc(x.name.toUpperCase())}"></div>
    <table class="params" id="amM" style="margin-top:8px"><tbody>${x.med.map((d, i) => `<tr data-i="${i}"><td style="white-space:nowrap"><b>${esc(d.n)}</b>${d.d ? `<br><span class="muted" style="font-size:11px">${esc(d.d)}</span>` : ''}</td><td><input class="v" data-k="v" inputmode="decimal" value="${fmtMed(d.v)}"></td><td class="u">${esc(d.u || '')}</td></tr>`).join('')}</tbody></table>
    <div id="amPrev" class="llist" style="margin-top:10px;max-height:230px"></div>
    <div class="muted" style="font-size:12px;margin-top:6px">Itens sem conta (aço, concreto, fôrma conforme projeto) entram com quantidade 0 — digite a quantidade da tabela do projeto. Composições que não existem na sua base entram “sem vínculo”.</div>
    <div class="row-actions" style="margin-top:14px"><div class="grow"></div><button class="btn" data-mx="close">Cancelar</button><button class="btn pri" id="amOk">Criar subetapa com ${x.items.length} itens</button></div>`, true);
  const read = () => x.med.map((d, i) => ({ n: d.n, u: d.u, v: parseNum((m.querySelector(`#amM tr[data-i="${i}"] input`) || {}).value) || 0 }));
  const prev = () => { const vals = evalModel(x, read()); $('#amPrev').innerHTML = x.items.map((it, i) => `<div><b>${esc(it.c || '—')}</b> ${esc(it.d.slice(0, 70))}<br><span class="muted">${it.f ? `${brl(vals[i])} ${esc(it.u)}` : 'quantidade do projeto'}</span></div>`).join(''); };
  prev(); m.addEventListener('input', prev);
  m.querySelector('#amOk').onclick = async () => {
    const name = (m.querySelector('#amN').value || '').trim() || x.name, meds = read();
    const basePath = key.split(KSEP).concat([name]), nk = keyOfPath(basePath);
    if (S.built.index.get(nk)) return toast('Já existe uma subetapa com esse nome aqui.');
    mxClose(); busy(true, 'Criando itens…');
    try {
      const vals = evalModel(x, meds), ids = nextIds(x.items.length), p = Object.assign({}, proj());
      const subs = [...new Set(x.items.map(it => it.s || ''))];
      const rows = x.items.map((it, i) => {
        const path = it.s ? basePath.concat([it.s]) : basePath.slice(), comp = it.c ? S.eng.comp(it.c, it.b || 'SINAPI') : null;
        const f = (it.f || '').replace(/\[@(\d+)\]/g, (mm, k) => ids[+k] ? `[#${ids[+k]}]` : mm);
        return { id: ids[i], pid: S.pid, grp: path, disc: path[0], sub: path[path.length - 1], code: comp ? comp.c : '', bank: comp ? comp.b : '', d: comp ? comp.d : it.d, u: comp ? comp.u : it.u, qty: it.f ? vals[i] : 0, oqty: it.f ? vals[i] : 0, odesc: it.d, src: 'Modelo: ' + x.name, excl: false, reason: comp ? 'Modelo de memorial' : '', warn: '', up: 0, ord: i + 1, obs: '', ed: false, del: false, memo: { t: it.t || '', f }, novo: true };
      });
      p.med = Object.assign({}, p.med, { [nk]: meds.map(d => ({ n: d.n, v: d.v, u: d.u })) });
      p.gord = Object.assign({}, p.gord); p.gord[nk] = 1e9; subs.forEach((s, i) => { if (s) p.gord[keyOfPath(basePath.concat([s]))] = (i + 1) * 10; });
      S.projects[S.projects.findIndex(y => y.id === p.id)] = p;
      revealPath(ancestors(key).concat([key]), 99);
      await commit(rows, [{ pid: p.id, action: 'MODELO', details: `${x.name} aplicado em ${groupLabel(key)} · ${rows.length} itens` }], { projects: [p] });
      busy(false); render();
      const miss = rows.filter(r => !r.code).length;
      toast(`Subetapa “${name}” criada com ${rows.length} itens${miss ? ` · ${miss} sem vínculo para conferir` : ''}.`, null, null, 9000);
      const tr = document.querySelector(`#tb tr[data-id="${rows[0].id}"]`); tr && tr.scrollIntoView({ block: 'center' });
    } catch (err) { busy(false); logErr(err, 'aplicar modelo'); toast('Erro: ' + err.message); }
  };
}
async function saveAsModel(key) {
  const g = S.built.index.get(key); if (!g) return;
  const items = S.built.flat.filter(x => x.kind === 'i' && (x.parent === key || String(x.parent).startsWith(key + KSEP)) && !x.r.del);
  if (!items.length) return toast('A etapa não tem itens.');
  const name = await askText('Salvar etapa como modelo', 'Nome do modelo', g.d, 'Salvar'); if (!name) return;
  const idx = new Map(items.map((x, i) => [x.r.id, i])), meds = [...medsAt(key).values()].map(d => ({ n: d.n, v: d.v, u: d.u }));
  const model = {
    id: 'm' + Date.now().toString(36), name, med: meds,
    items: items.map(x => {
      const r = x.r, m = memoOf(r), rel = String(x.parent).split(KSEP).slice(key.split(KSEP).length);
      const f = m && m.src !== 'etapa' ? (m.f || '').replace(/\[#(\d+)\]/g, (mm, id) => idx.has(+id) ? `[@${idx.get(+id)}]` : brl(refVal(+id, new Set()) || 0)) : '';
      return { s: rel.join(' / '), c: r.code || '', b: r.bank || '', d: r.d, u: r.u, t: m && m.src !== 'etapa' ? m.t : (m ? m.t : ''), f };
    })
  };
  model.items.forEach(it => { if (it.s && it.s.includes(' / ')) it.s = it.s.split(' / ')[0]; });
  const list = await getModels(); list.push(model); await putModels(list);
  toast(`Modelo “${name}” salvo com ${model.items.length} itens e ${meds.length} medidas.`);
}
async function editModel(i, key) {
  const list = await getModels(), x = JSON.parse(JSON.stringify(list[i]));
  const draw = () => `<div class="fld"><small>Nome</small><input id="emdN" value="${esc(x.name)}"></div>
    <div style="font-weight:600;margin:12px 0 4px">Medidas e valores padrão</div><table class="params" id="emdM"><tbody>${medRowsHtml(x.med, true)}</tbody></table><button class="btn sm" id="emdAdd">+ Nova medida</button>
    <div style="font-weight:600;margin:12px 0 4px">Itens (${x.items.length})</div><div class="llist" style="max-height:260px">${x.items.map((it, k) => `<div class="mrow"><div style="flex:1;min-width:0"><span class="muted">${k + 1}.</span> <b>${esc(it.c || '—')}</b> ${esc(it.d.slice(0, 70))}${it.s ? ` <span class="muted">· ${esc(it.s)}</span>` : ''}<br><span class="muted mono" style="font-size:11.5px">${esc(it.t || '')}${it.f ? ' ' + esc(it.f) : ''}</span></div><button class="iconbtn" data-emr="${k}" title="Tirar do modelo">${ic('trash')}</button></div>`).join('')}</div>
    <div class="muted" style="font-size:12px;margin-top:6px">Para mudar composições e contas: aplique o modelo, ajuste os itens no orçamento e use “Salvar etapa como modelo”.</div>
    <div class="row-actions" style="margin-top:14px"><div class="grow"></div><button class="btn" id="emdBack">Voltar</button><button class="btn pri" id="emdOk">Salvar modelo</button></div>`;
  const m = mx('Editar modelo', draw(), true);
  const sync = () => { x.name = (m.querySelector('#emdN').value || '').trim() || x.name; x.med = readMedRows(m.querySelector('#emdM')).map(d => ({ n: d.n, v: d.v, u: d.u, d: d.d })); };
  m.addEventListener('click', async e => {
    if (e.target.closest('#emdAdd')) { sync(); x.med.push({ n: 'NOVA', v: 0, u: 'm' }); m.querySelector('.mxb').innerHTML = draw(); return; }
    const rm = e.target.closest('[data-mrm]'); if (rm) { rm.closest('tr').remove(); return; }
    const ri = e.target.closest('[data-emr]'); if (ri) { sync(); const k = +ri.dataset.emr; x.items.splice(k, 1); x.items.forEach(it => { if (it.f) it.f = it.f.replace(/\[@(\d+)\]/g, (mm, j) => +j === k ? '0' : +j > k ? `[@${+j - 1}]` : mm); }); m.querySelector('.mxb').innerHTML = draw(); return; }
    if (e.target.closest('#emdBack')) { mxClose(); return modelsDlg(key); }
    if (e.target.closest('#emdOk')) { sync(); list[i] = x; await putModels(list); mxClose(); toast('Modelo salvo.'); return modelsDlg(key); }
  });
}

/* =====================================================================
   LOCALIZAR NO ORÇAMENTO (barra própria, separada do Inserir)
   ===================================================================== */
const LOCF = [['all', 'Tudo'], ['item', 'Nº item'], ['cod', 'Composição'], ['txt', 'Palavras'], ['qtd', 'Quantidade']];
function locOpen() {
  if (S.page !== 'orc') return;
  S.loc = S.loc || { q: '', f: 'all', hits: [], cur: 0, list: true };
  $('#fbar').classList.add('on'); $('#locBtn').classList.add('on');
  $('#locF').innerHTML = LOCF.map(([k, t]) => `<span data-lf="${k}" class="${S.loc.f === k ? 'on' : ''}">${t}</span>`).join('');
  const q = $('#locQ'); q.value = S.loc.q; q.focus(); q.select(); if (S.loc.q) locFind(false);
}
function locClose() { S.loc = null; $('#fbar').classList.remove('on'); $('#locBtn').classList.remove('on'); $('#locR').classList.remove('on'); render(); }
function locFind(jump) {
  const L0 = S.loc; if (!L0 || !S.built) return; const q = L0.q.trim(), nq = nrm(q); L0.hits = []; L0.cur = 0; L0.words = [];
  if (q) {
    const F = L0.f, num = /^[\d.,]+$/.test(q), isItem = /^\d+(\.\d+)*$/.test(q), qn = num ? parseNum(q) : NaN, ws = nq.split(/\s+/).filter(Boolean);
    L0.words = num ? [q] : ws;
    const has = s => { const t = nrm(s); return ws.every(w => t.includes(w)); };
    for (const x of S.built.flat) {
      if (x.kind === 'g') {
        if ((F === 'all' || F === 'item') && isItem && x.n === q) L0.hits.push({ g: x.key, w: 'Etapa', f: 'n' });
        else if ((F === 'all' || F === 'txt') && !num && (has(x.d) || has(groupMemoText(x.key)))) L0.hits.push({ g: x.key, w: 'Etapa', f: 'd' });
        continue;
      }
      const r = x.r, mt = memoText(r);
      if ((F === 'all' || F === 'item') && isItem && (x.n === q || x.n.startsWith(q + '.'))) L0.hits.push({ id: r.id, w: 'Nº do item', f: 'n' });
      else if ((F === 'all' || F === 'cod') && r.code && nrm(r.code).replace(/\s+/g, ' ').includes(nq)) L0.hits.push({ id: r.id, w: 'Composição', f: 'c' });
      else if ((F === 'all' || F === 'qtd') && num && !isNaN(qn) && Math.abs(r2(r.qty) - r2(qn)) < 0.005) L0.hits.push({ id: r.id, w: 'Quantidade', f: 'q' });
      else if ((F === 'all' || F === 'txt') && !num && has(r.d)) L0.hits.push({ id: r.id, w: 'Descrição', f: 'd' });
      else if ((F === 'all' || F === 'txt') && !num && r.odesc && has(r.odesc)) L0.hits.push({ id: r.id, w: 'Texto da lista', f: 'o' });
      else if ((F === 'all' || F === 'txt') && mt && (num ? nrm(mt).includes(nq) : has(mt))) L0.hits.push({ id: r.id, w: 'Memorial', f: 'm' });
      else if ((F === 'all' || F === 'txt') && !num && r.obs && has(r.obs)) L0.hits.push({ id: r.id, w: 'Observação', f: 'obs' });
    }
  }
  L0.set = new Set(L0.hits.map(h => h.id != null ? h.id : 'g:' + h.g));
  locList(); if (jump && L0.hits.length) locGo(); else render();
}
function locList() {
  const L0 = S.loc; if (!L0) return; const n = L0.hits.length;
  $('#locN').textContent = n ? `${L0.cur + 1} de ${n}` : L0.q.trim() ? 'Nada' : '';
  const by = new Map(); L0.hits.forEach((h, i) => { if (!by.has(h.w)) by.set(h.w, []); by.get(h.w).push([h, i]); });
  const box = $('#locR');
  box.innerHTML = n ? [...by].map(([w, a]) => `<div class="grp">${w} (${a.length})</div>` + a.map(([h, i]) => {
    if (h.g != null) { const g = S.built.index.get(h.g); return `<div class="ri ${i === L0.cur ? 'cur' : ''}" data-li="${i}"><div class="a"><b>${g ? g.n : ''}</b><span class="w">etapa</span></div><div class="d">${locMk(esc(g ? g.d : ''))}</div></div>`; }
    const it = S.built.index.get(h.id), r = it && it.r; if (!r) return '';
    const txt = h.f === 'o' ? r.odesc : h.f === 'm' ? memoText(r) : h.f === 'obs' ? r.obs : r.d;
    return `<div class="ri ${i === L0.cur ? 'cur' : ''}" data-li="${i}"><div class="a"><b>${it.n}</b>${r.code ? `<span class="bank sinapi" style="font-size:11px">${esc(r.code)}</span>` : '<span class="muted">sem vínculo</span>'}<span class="w">${qfmt(r.qty)} ${esc(r.u)}</span></div><div class="d">${locMk(esc(txt || ''))}</div></div>`;
  }).join('')).join('') : `<div class="muted" style="padding:10px">${L0.q.trim() ? 'Nenhum resultado.' : 'Digite o nº do item, o código, uma palavra ou uma quantidade.'}</div>`;
  box.classList.toggle('on', !!L0.list && !!L0.q.trim()); $('#locList').classList.toggle('on', !!L0.list);
  const c = box.querySelector('.ri.cur'); c && c.scrollIntoView({ block: 'nearest' });
  const b = $('#fbar'); box.style.top = (b.offsetTop + b.offsetHeight + 4) + 'px';
}
function locMk(h) {
  const L0 = S.loc; if (!L0 || !L0.words || !L0.words.length) return h;
  const base = nrm(h), marks = [];
  for (const w of L0.words) { if (!w) continue; let i = -1; const nw = nrm(w); while ((i = base.indexOf(nw, i + 1)) >= 0) { if (!marks.some(([a, b]) => i < b && i + nw.length > a)) marks.push([i, i + nw.length]); } }
  marks.sort((a, b) => b[0] - a[0]); for (const [a, b] of marks) { if (/&[a-z]*$/.test(h.slice(Math.max(0, a - 6), a))) continue; h = h.slice(0, a) + '<mark>' + h.slice(a, b) + '</mark>' + h.slice(b); }
  return h;
}
const locHit = k => !!(S.loc && S.loc.set && S.loc.set.has(k));
const locCur = k => { const L0 = S.loc, h = L0 && L0.hits[L0.cur]; return !!h && (h.id != null ? h.id === k : 'g:' + h.g === k); };
const locField = (id, f) => { if (!S.loc || !S.loc.set || !S.loc.set.has(id)) return false; const h = S.loc.hits.find(x => x.id === id); return h && h.f === f; };
function locGo() {
  const L0 = S.loc, h = L0 && L0.hits[L0.cur]; if (!h) return;
  if (h.id != null) {
    const it = S.built.index.get(h.id); if (!it) return;
    if (S.foco.size && !S.foco.has(topKey(it.parent))) { S.foco.add(topKey(it.parent)); saveFoco(); }
    if (!passes(it)) { S.filt = 'all'; S.q = ''; $('#flt').value = ''; }
    revealItem(it);
    S.sel = h.id; S.multi.clear(); if (S.dMode !== 'search') S.dMode = 'item';
    render(); locList();
    const tr = document.querySelector(`#tb tr[data-id="${h.id}"]`); tr && tr.scrollIntoView({ block: 'center', behavior: 'smooth' });
  } else {
    const g = S.built.index.get(h.g); if (!g) return;
    if (S.foco.size && !S.foco.has(topKey(h.g))) { S.foco.add(topKey(h.g)); saveFoco(); }
    S.filt = 'all'; S.q = ''; $('#flt').value = '';
    revealPath(ancestors(h.g), g.depth);
    render(); locList();
    const tr = [...$$('#tb tr[data-g]')].find(t => t.dataset.g === h.g); tr && tr.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }
}
function locStep(d) { const L0 = S.loc; if (!L0 || !L0.hits.length) return; L0.cur = (L0.cur + d + L0.hits.length) % L0.hits.length; locGo(); }
(() => {
  let t;
  $('#locBtn').onclick = () => { if ($('#fbar').classList.contains('on')) locClose(); else locOpen(); };
  $('#locQ').oninput = e => { S.loc.q = e.target.value; clearTimeout(t); t = setTimeout(() => locFind(true), 260); };
  $('#locQ').onkeydown = e => {
    if (e.key === 'Enter') { e.preventDefault(); clearTimeout(t); if (S.loc.q !== e.target.value || !S.loc.set) { S.loc.q = e.target.value; locFind(true); } else locStep(e.shiftKey ? -1 : 1); }
    if (e.key === 'Escape') { e.stopPropagation(); locClose(); }
  };
  $('#locF').onclick = e => { const c = e.target.closest('[data-lf]'); if (!c) return; S.loc.f = c.dataset.lf; $$('#locF [data-lf]').forEach(x => x.classList.toggle('on', x === c)); locFind(true); };
  $('#locPrev').onclick = () => locStep(-1); $('#locNext').onclick = () => locStep(1);
  $('#locList').onclick = () => { S.loc.list = !S.loc.list; locList(); };
  $('#locX').onclick = locClose;
  $('#locR').onclick = e => { const it = e.target.closest('[data-li]'); if (!it) return; S.loc.cur = +it.dataset.li; locGo(); if (innerWidth < 1000) { S.loc.list = false; locList(); } };
  document.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f' && S.page === 'orc') { e.preventDefault(); if ($('#fbar').classList.contains('on')) { $('#locQ').focus(); $('#locQ').select(); } else locOpen(); } }, true);
})();

/* =====================================================================
   1.0.6 — memória de vínculos por disciplina · itens iguais · juntar itens
   ===================================================================== */
const DISC_KW = [['clima', 'CLI'], ['ar condicionado', 'CLI'], ['incend', 'INC'], ['ppci', 'INC'], ['hidra', 'HID'], ['agua fria', 'HID'], ['sanit', 'SAN'], ['esgoto', 'SAN'], ['pluv', 'PLU'], ['eletri', 'ELE'], ['gas', 'GAS'], ['irriga', 'IRR']];
function discCanon(name) {
  const n = nrm(name || ''); const D = RR.discOf(S.rules, name || '');
  if (D) return String(D.id === 'inc' ? 'INC' : D.id === 'cli' ? 'CLI' : D.nome).toUpperCase();
  const k = DISC_KW.find(([w]) => n.includes(w)); return k ? k[1] : n.toUpperCase().trim();
}
/* rede pluvial tem memória própria (ex.: HID-PLU), para o “esgoto” do pluvial não se misturar com o do sanitário */
const isPluv = path => (path || []).some(t => nrm(t).includes('pluvia'));
const dkOf = (top, path) => { const b = discCanon(top || ''); return b !== 'PLU' && isPluv(path) ? b + '-PLU' : b; };
const memDiscOf = r => { const p = pathOf(r) || []; return dkOf(p[0] || r.disc || '', p.length ? p : (r.grp || [])); };
const memKey = (dk, key) => '@' + dk + '@' + key;
function memGet(discName, d, u, path) { const k = mapKey(d, u), dk = memKey(dkOf(discName, path), k); return S.mappings[dk] != null ? S.mappings[dk] : S.mappings[k]; }
function memLabel(k) { const m = /^@([^@]*)@(.*)$/.exec(k); const t = (m ? m[2] : k).split('|')[0] || k; return m ? `<span class="tag lk">só ${esc(m[1])}</span> ${esc(t)}` : `<span class="tag g">todas</span> ${esc(t)}`; }

/* janela dos itens iguais: separados por disciplina; a mesma vem marcada, as outras não */
function iguaisDlg(r, comp, cands) {
  return new Promise(res => {
    const myTop = (pathOf(r) || [])[0] || '', myDk = memDiscOf(r), by = new Map();
    const gk = o => { const p = pathOf(o) || []; return (p[0] || '') + (isPluv(p) ? '\u0001P' : ''); };
    for (const o of cands) { const t = gk(o); if (!by.has(t)) by.set(t, []); by.get(t).push(o); }
    const myG = gk(r), tops = [...by.keys()].sort((a, b) => (b === myG) - (a === myG));
    const nOf = o => (S.built.index.get(o.id) || {}).n || '';
    const m = mx(`Vincular a ${comp.c} — itens iguais`, `<div class="muted" style="margin-bottom:6px">“${esc((r.odesc || r.d).slice(0, 90))}” (${esc(r.u)}) aparece sem vínculo em mais <b>${cands.length}</b> lugar(es):</div>
      ${tops.map((t, gi) => { const same = memDiscOf(by.get(t)[0]) === myDk, pl = t.endsWith('\u0001P'), tk = pl ? t.slice(0, -2) : t; const g = S.built.index.get(tk); return `<div class="iggrp ${same ? '' : 'other'}"><label class="igh"><input type="checkbox" data-igg="${gi}" ${same ? 'checked' : ''}> ${esc(g ? g.n + ' · ' + g.d : tk)}${pl ? ' <span class="tag lk">rede pluvial</span>' : ''} <span class="tag ${same ? 'ok' : 'w'}">${same ? 'mesma disciplina' : 'outra disciplina'}</span><span class="n">${by.get(t).length} item(ns)</span></label>
        ${by.get(t).map(o => `<label class="igi"><input type="checkbox" data-igi="${o.id}" data-g="${gi}" ${same ? 'checked' : ''}><span>${nOf(o)} · ${esc((pathOf(o) || []).slice(1).join(' › '))} · ${qfmt(o.qty)} ${esc(o.u)}</span></label>`).join('')}</div>`; }).join('')}
      <div style="font-weight:600;margin-top:12px">Lembrar para as próximas listas</div>
      <div class="ropts" style="margin-top:2px"><label><input type="radio" name="igm" value="disc" checked><span>Só em <b>${esc(myDk)}</b></span></label><label><input type="radio" name="igm" value="all"><span>Em todas as disciplinas</span></label><label><input type="radio" name="igm" value="none"><span>Não lembrar</span></label></div>
      <div class="row-actions" style="margin-top:12px"><div class="grow"></div><button class="btn" id="igOne">Só este item</button><button class="btn pri" id="igOk"></button></div>`, true);
    let done = false; const fin = v => { if (done) return; done = true; mxClose(); res(v); };
    const cnt = () => { const n = $$in('[data-igi]:checked', m).length; m.querySelector('#igOk').textContent = n ? `Vincular este + ${n} marcado(s)` : 'Vincular só este'; };
    const memv = () => (m.querySelector('input[name="igm"]:checked') || {}).value || 'disc';
    m.addEventListener('change', e => { const g = e.target.dataset.igg; if (g != null) $$in(`[data-igi][data-g="${g}"]`, m).forEach(c => c.checked = e.target.checked); cnt(); });
    m.querySelector('#igOne').onclick = () => fin({ ids: [], mem: memv() });
    m.querySelector('#igOk').onclick = () => { const ids = $$in('[data-igi]:checked', m).map(c => +c.dataset.igi); const tps = [...new Set(ids.map(id => (pathOf(row(id)) || [])[0]))]; fin({ ids, mem: memv(), tops: tps.join(', ') }); };
    const obs = new MutationObserver(() => { if (!document.body.contains(m)) { obs.disconnect(); fin({ ids: [], mem: memv() }); } }); obs.observe(document.body, { childList: true });
    cnt();
  });
}

/* juntar: no painel do item sem vínculo, composições já usadas na mesma etapa */
function joinBox(r, it) {
  /* compara a descrição do item da lista (sem a categoria e sem as medidas): “Iluminação de emergência” × “Iluminação de emergência” */
  const core = t => { const p = String(t || '').split(' — '); return RR.tokens(p.length >= 3 ? p[1] : p.length === 2 ? p[1] : p[0]).filter(w => !/\d/.test(w) && w.length > 2); };
  const tk = new Set(core(r.odesc || r.d)), seen = new Set();
  const c = S.built.flat.filter(x => x.kind === 'i' && x.parent === it.parent && x.r.id !== r.id && x.r.code && !x.r.excl)
    .filter(x => { const k = x.r.code + KSEP + x.r.bank; if (seen.has(k)) return false; seen.add(k); return true; })
    .map(x => { const w = new Set(core(x.r.odesc || x.r.d)); const sh = [...tk].filter(t => w.has(t)).length; return [x, tk.size ? sh / Math.max(tk.size, w.size || 1) : 0]; })
    .filter(([, sc]) => sc >= 0.5).sort((a, b) => b[1] - a[1]).slice(0, 3);
  if (!c.length) return '';
  return `<div class="joinbox"><div style="font-weight:600;margin-bottom:4px">Juntar com um item desta etapa</div>${c.map(([x]) => { const o = x.r, uw = unitkey(o.u) !== unitkey(r.u); return `<div class="sug" style="margin:0 0 6px"><div class="top1">${bankPill(o.bank)}<b>${esc(o.code)}</b><span class="muted" style="font-size:12px;white-space:nowrap">item ${x.n} · ${qfmt(o.qty)} ${esc(o.u)}</span></div><div class="d">${esc(o.d)}</div>${uw ? `<div class="alert">${ic('alert')}Unidade: ${esc(r.u)} × ${esc(o.u)}</div>` : ''}<div class="meta"><button class="btn sm ${uw ? '' : 'pri'}" data-join="${o.id}">${ic('link')}Juntar → ${qfmt(r2((+o.qty || 0) + (+r.qty || 0)))} ${esc(o.u)}</button></div></div>`; }).join('')}</div>`;
}
async function joinWith(r, o) {
  if (!o || !o.code) return; const comp = S.eng.comp(o.code, o.bank); if (!comp) return toast('Composição não encontrada na base.');
  await doJoin([r.id], comp);
}
async function doJoin(ids, comp) {
  const rs = ids.map(row).filter(x => x && !x.del); if (!rs.length) return;
  const units = new Set(rs.map(x => unitkey(x.u)).concat([unitkey(comp.u)]));
  if (units.size > 1 && !(await confirmBox('Unidades diferentes', `Os itens estão em <b>${[...new Set(rs.map(x => x.u))].map(esc).join(', ')}</b> e a composição em <b>${esc(comp.u)}</b>. Somar as quantidades assim mesmo?`, 'Somar mesmo assim'))) return;
  const olds = [], rows = [], logs = [];
  for (const x of rs) { if (x.code === comp.c && x.bank === comp.b) continue; olds.push(snap(x)); const n = linkRow(x, comp, []); n.reason = 'Juntado na composição'; n.warn = ''; if (x.excl) n.excl = false; rows.push(n); logs.push(L(x, 'VÍNCULO', `${comp.c} — juntado`)); }
  if (rows.length) { pushUndo('juntar itens', olds); await commit(rows, logs); }
  const before = projRows().filter(x => !x.del).length;
  await autoMerge(rs.map(x => x.id));
  const lines = new Set(rs.map(x => row(x.id)).filter(x => x).map(x => { const k = keyOfPath(pathOf(x)); return k; }));
  S.multi.clear(); S.selMode = false; render();
  const kept = rs.map(x => row(x.id)).find(x => x && !x.del); if (kept) S.sel = projRows().find(x => !x.del && x.code === comp.c && x.bank === comp.b && keyOfPath(pathOf(x)) === keyOfPath(pathOf(kept)))?.id ?? null; render();
  toast(`${rs.length} item(ns) juntado(s) em ${comp.c}${lines.size > 1 ? ` · ${lines.size} etapas, uma linha somada em cada` : ' · uma linha somada'}.`, 'Desfazer', async () => { await doUndo(); if (S.undo.length && /juntar/.test(S.undo[S.undo.length - 1].label)) await doUndo(); });
}
function joinDlg() {
  const ids = [...S.multi].filter(id => row(id)); if (ids.length < 2) return toast('Marque 2 ou mais itens.');
  const rs = ids.map(row), seen = new Map();
  rs.forEach(x => { if (x.code) { const k = x.code + KSEP + x.bank; if (!seen.has(k)) seen.set(k, x); } });
  const opts = [...seen.values()].map(x => S.eng.comp(x.code, x.bank)).filter(Boolean);
  const tops = new Set(rs.map(x => keyOfPath(pathOf(x)))), units = [...new Set(rs.map(x => x.u))];
  const sum = rs.reduce((a, x) => a + (+x.qty || 0), 0);
  const m = mx(`Juntar ${ids.length} itens numa composição`, `<div style="font-weight:600;margin-bottom:4px">Composição</div>
    <div class="ropts">${opts.map((c, i) => `<label><input type="radio" name="jc" value="${c.id}" ${i === 0 ? 'checked' : ''}><span><b>${esc(c.c)}</b> ${esc(c.b)} · ${esc(c.u)} — ${esc(c.d.slice(0, 80))}</span></label>`).join('')}<label><input type="radio" name="jc" value="search" ${opts.length ? '' : 'checked'}><span>Buscar outra composição…</span></label></div>
    <div class="llist" style="margin-top:8px;max-height:220px">${rs.map(x => `<div>${(S.built.index.get(x.id) || {}).n || ''} · ${esc((x.odesc || x.d).slice(0, 70))} · <b>${qfmt(x.qty)} ${esc(x.u)}</b></div>`).join('')}</div>
    <div style="margin-top:6px"><b>${tops.size > 1 ? `Os itens estão em ${tops.size} etapas: cada etapa fica com uma linha somada.` : `Fica uma linha só: ${qfmt(r2(sum))} ${esc(units.join('/'))}.`}</b></div>
    ${units.length > 1 ? `<div class="alert" style="margin-top:6px">${ic('alert')}Unidades diferentes: ${units.map(esc).join(', ')} — o app pede confirmação antes de somar.</div>` : ''}
    <div class="row-actions" style="margin-top:14px"><div class="grow"></div><button class="btn" data-mx="close">Cancelar</button><button class="btn pri" id="jOk">Juntar</button></div>`, true);
  m.querySelector('#jOk').onclick = async () => {
    const v = (m.querySelector('input[name="jc"]:checked') || {}).value; mxClose();
    if (v === 'search') { S.sJoin = ids; openSearch(); return; }
    const comp = S.eng.comps.get(+v); if (comp) await doJoin(ids, comp);
  };
}
$('#bJoin').onclick = joinDlg;

/* =====================================================================
   1.0.7 — ocultar desconsiderados no “Todos” · prévia das pendências na etapa
   ===================================================================== */
try { S.hideExcl = localStorage.getItem('rl-hideexcl') === '1'; } catch (_) { S.hideExcl = false; }
try { S.hideCusto = localStorage.getItem('rl-hidecusto') === '1'; } catch (_) { S.hideCusto = false; }
function gStats() {
  if (S.gStats) return S.gStats; const m = new Map();
  if (S.built) for (const x of S.built.flat) {
    if (x.kind !== 'i') continue;
    const st = x.status, ra = S.alertBy && S.alertBy.get(x.r.id), ver = ra && ra.some(a => a.k !== 'zero');
    if (st === STATUS.OK && !ver) continue;
    for (const k of ancestors(x.parent).concat([x.parent])) {
      let o = m.get(k); if (!o) m.set(k, o = { sem: 0, rev: 0, custo: 0, excl: 0, ver: 0 });
      if (st === STATUS.SEM) o.sem++; else if (st === STATUS.REV) o.rev++; else if (st === STATUS.CUSTO) o.custo++; else if (st === STATUS.EXCL) o.excl++;
      if (ver && st !== STATUS.EXCL) o.ver++;
    }
  }
  return (S.gStats = m);
}
function gBadges(x) {
  const o = gStats().get(x.key) || {}; let h = '';
  if (x.pend) h += `<span class="tag w gtag" data-gt="${esc(x.key)}" data-gk="p" style="margin-left:6px">${ic('alert')}${x.pend}</span>`;
  if (o.custo && !S.hideCusto) h += `<span class="tag c gtag" data-gt="${esc(x.key)}" data-gk="c" style="margin-left:6px" title="Custo incompleto">${ic('custo')}${o.custo}</span>`;
  if (o.excl) h += `<span class="tag gx gtag" data-gt="${esc(x.key)}" data-gk="x" style="margin-left:6px">⊘ ${o.excl}</span>`;
  return h;
}
function gTipHtml(key, kind) {
  const o = gStats().get(key) || {}, g = S.built.index.get(key), L0 = (t, n, f) => n ? `<div class="gl" data-gf="${f}">${t}: <b>${n}</b></div>` : '';
  const ex = o.excl ? `<div class="gl" data-gf="excl">Desconsiderados: <b>${o.excl}</b>${S.hideExcl ? ' <span class="m">(ocultos)</span>' : ''}</div>` : '';
  const cu = o.custo ? `<div class="gl" data-gf="custo">Custo incompleto: <b>${o.custo}</b>${S.hideCusto ? ' <span class="m">(avisos ocultos)</span>' : ''}</div>` : '';
  const body = kind === 'x' ? ex : kind === 'c' ? cu : (L0('Sem vínculo', o.sem, 'sem') + L0('Revisar vínculo', o.rev, 'rev') + (o.ver ? `<div class="gl" data-gf="ver">Verificação: <b>${o.ver}</b></div>` : '') + ex) || 'Sem pendências.';
  return `<div class="h">${kind === 'x' ? '' : kind === 'c' ? 'Custo a completar em ' : 'Pendências em '}${g ? esc(g.n + ' ' + g.d) : ''}</div>${body}<div class="m">Toque num tipo para filtrar o orçamento e ir até esta etapa.</div>`;
}
(() => {
  const tip = document.createElement('div'); tip.id = 'gtip'; tip.className = 'gtip'; document.body.appendChild(tip); let cur = null, hideT;
  const show = (el) => {
    clearTimeout(hideT); cur = el; tip.dataset.key = el.dataset.gt; tip.innerHTML = gTipHtml(el.dataset.gt, el.dataset.gk); tip.classList.add('on');
    const r = el.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight;
    tip.style.left = Math.max(6, Math.min(r.left, innerWidth - w - 6)) + 'px'; tip.style.top = (r.bottom + h + 12 > innerHeight ? r.top - h - 6 : r.bottom + 6) + 'px';
  };
  const hide = () => { tip.classList.remove('on'); cur = null; };
  const fine = matchMedia('(hover:hover) and (pointer:fine)').matches;
  $('#tb').addEventListener('mouseover', e => { if (!fine) return; const el = e.target.closest('[data-gt]'); if (el && el !== cur) show(el); });
  $('#tb').addEventListener('mouseout', e => { if (!fine) return; const el = e.target.closest('[data-gt]'); if (el && !el.contains(e.relatedTarget)) hideT = setTimeout(() => { if (!tip.matches(':hover')) hide(); }, 250); });
  tip.addEventListener('mouseleave', () => { if (fine) hideT = setTimeout(hide, 200); });
  $('#tb').addEventListener('click', e => { const el = e.target.closest('[data-gt]'); if (!el) return; e.stopPropagation(); e.preventDefault(); if (cur === el && !fine) hide(); else show(el); }, true);
  tip.addEventListener('click', e => {
    const f = e.target.closest('[data-gf]'); if (!f) return; const key = tip.dataset.key, g = S.built.index.get(key); hide(); if (!g) return;
    if (f.dataset.gf === 'ver') { go('verif'); return; }
    S.filt = f.dataset.gf;
    if (S.foco.size && !S.foco.has(topKey(key))) { S.foco.add(topKey(key)); saveFoco(); }
    S.lvl = 99; S.closed.clear(); render();
    const tr = [...$$('#tb tr[data-g]')].find(t => t.dataset.g === key); tr && tr.scrollIntoView({ block: 'start', behavior: 'smooth' });
  });
  document.addEventListener('pointerdown', e => { if (!e.target.closest('#gtip') && !e.target.closest('[data-gt]')) hide(); });
  $('#tw').addEventListener('scroll', () => { if (!fine) hide(); }, { passive: true });
})();

/* 1.0.8 — trocar a composição de vários itens de uma vez: cada um fica na sua etapa/pavimento, com a mesma quantidade (sem juntar) */
function swapStart() {
  const ids = [...S.multi].filter(id => { const x = row(id); return x && !x.del; });
  if (!ids.length) return toast('Marque os itens que quer trocar.');
  S.sSwap = ids; openSearch();
}
async function doSwap(ids, comp) {
  const rs = ids.map(row).filter(x => x && !x.del); if (!rs.length) return;
  const difU = [...new Set(rs.filter(x => unitkey(x.u) !== unitkey(comp.u)).map(x => x.u))];
  if (difU.length && !(await confirmBox('Unidades diferentes', `Há itens em <b>${difU.map(esc).join(', ')}</b> e a composição <b>${esc(comp.c)}</b> é em <b>${esc(comp.u)}</b>. As quantidades ficam como estão. Trocar assim mesmo?`, 'Trocar mesmo assim'))) return;
  const olds = [], rows = [], logs = [];
  for (const x of rs) {
    if (x.code === comp.c && x.bank === comp.b) continue;
    olds.push(snap(x)); const n = linkRow(x, comp, []); n.qty = x.qty; n.reason = 'Composição trocada'; n.warn = ''; if (x.excl) n.excl = false;
    rows.push(n); logs.push(L(x, 'VÍNCULO', `${x.code || 'sem vínculo'} → ${comp.c} (troca em lote)`));
  }
  if (!rows.length) { toast('Os itens já estão nessa composição.'); return; }
  pushUndo('trocar composição', olds); await commit(rows, logs);
  S.multi.clear(); S.selMode = false; render();
  const tops = new Set(rs.map(x => keyOfPath(pathOf(x))));
  toast(`${rows.length} item(ns) trocado(s) para ${comp.c}${tops.size > 1 ? ` em ${tops.size} etapas` : ''} — cada um no seu lugar, mesma quantidade.`, 'Desfazer', () => doUndo());
}
$('#bSwap').onclick = swapStart;

/* 1.0.9 — descrição inteira, sem o corte em 2 linhas (por aparelho) */
try { S.fullDesc = localStorage.getItem('rl-fulldesc') === '1'; } catch (_) { S.fullDesc = false; }
document.body.classList.toggle('fulldesc', !!S.fullDesc);

/* 1.0.12 — de onde veio o vínculo atual (regra fixa / grupo da disciplina) */
function ruleOf(r) {
  const why = String(r.reason || ''); if (!why.startsWith('Regra:')) return null;
  const top = (pathOf(r) || [])[0] || r.disc || '', D = RR.discOf(S.rules, top); if (!D) return null;
  const tok = new Set(RR.tokens(r.odesc || r.d)), same = code => { const c = S.eng.comp(code, r.bank) || S.eng.comp(code, 'PRÓPRIO') || S.eng.comp(code, 'SINAPI'); return c ? c.c === r.code : RR.nrm(code) === RR.nrm(r.code); };
  if (why === 'Regra: vínculo fixo') {
    const f = (D.fixos || []).filter(f => f.on !== false && RR.has(tok, RR.words(f.t)) && same(f.comp)).sort((a, b) => RR.words(b.t).length - RR.words(a.t).length)[0];
    return f ? { D, f, kind: 'vínculo fixo', label: f.t, old: f.comp } : null;
  }
  const nome = why.slice(7).trim(), G = (D.grupos || []).find(g => g.nome === nome && same(g.comp));
  return G ? { D, f: G, kind: 'grupo', label: G.nome, old: G.comp } : null;
}
/* janela ao trocar a composição de um item já vinculado */
function relinkDlg(r, comp, cands, rule, canMem, remember) {
  return new Promise(res => {
    const myDk = memDiscOf(r), by = new Map();
    const gk = o => { const p = pathOf(o) || []; return (p[0] || '') + (isPluv(p) ? '\u0001P' : ''); };
    for (const o of cands) { const t = gk(o); if (!by.has(t)) by.set(t, []); by.get(t).push(o); }
    const myG = gk(r), tops = [...by.keys()].sort((a, b) => (b === myG) - (a === myG));
    const nOf = o => (S.built.index.get(o.id) || {}).n || '', oc = S.eng.comp(r.code, r.bank);
    const orig = rule ? `<span class="tag lk">regra</span> ${rule.kind} da <b>${esc(rule.D.nome)}</b>` : /previamente aprovada/i.test(r.reason || '') ? '<span class="tag ok">memória</span> vinculado antes por você' : esc(r.reason || 'vínculo manual');
    const m = mx(`Trocar composição — item ${nOf(r)}`, `<div class="muted" style="font-size:12px">Origem do vínculo atual: ${orig}</div>
      <div class="rlchg"><div class="old"><small>antes</small><b>${esc(r.code)}</b><span>${esc(((oc && oc.d) || r.d).slice(0, 90))}</span></div><span class="ar">→</span><div class="new"><small>depois</small><b>${esc(comp.c)}</b><span>${esc(comp.d.slice(0, 90))}</span></div></div>
      ${cands.length ? `<div style="font-weight:600;margin-top:10px">Itens iguais que estão em ${esc(r.code)} (${cands.length})</div>
      ${tops.map((t, gi) => { const same = memDiscOf(by.get(t)[0]) === myDk, pl = t.endsWith('\u0001P'), tk = pl ? t.slice(0, -2) : t; const g = S.built.index.get(tk); return `<div class="iggrp ${same ? '' : 'other'}"><label class="igh"><input type="checkbox" data-igg="${gi}" ${same ? 'checked' : ''}> ${esc(g ? g.n + ' · ' + g.d : tk)}${pl ? ' <span class="tag lk">rede pluvial</span>' : ''} <span class="tag ${same ? 'ok' : 'w'}">${same ? 'mesma disciplina' : 'outra disciplina'}</span><span class="n">${by.get(t).length} item(ns)</span></label>
        ${by.get(t).map(o => `<label class="igi"><input type="checkbox" data-igi="${o.id}" data-g="${gi}" ${same ? 'checked' : ''}><span>${nOf(o)} · ${esc((pathOf(o) || []).slice(1).join(' › '))} · ${qfmt(o.qty)} ${esc(o.u)}</span></label>`).join('')}</div>`; }).join('')}` : ''}
      ${canMem ? `<div style="font-weight:600;margin-top:12px">Tornar padrão para as próximas listas</div>
      <div class="ropts" style="margin-top:2px"><label><input type="radio" name="rlm" value="disc" ${remember !== false ? 'checked' : ''}><span>Só em <b>${esc(myDk)}</b> <span class="muted">— substitui o vínculo aprendido ${esc(r.code)}</span></span></label><label><input type="radio" name="rlm" value="all"><span>Em todas as disciplinas</span></label><label><input type="radio" name="rlm" value="none" ${remember === false ? 'checked' : ''}><span>Não lembrar</span></label></div>` : `<div class="muted" style="font-size:12px;margin-top:10px">Unidade diferente da composição: este vínculo não entra na memória.</div>`}
      ${rule ? `<div class="rlrule"><b>Este vínculo veio de uma regra.</b> A regra vence a memória, então na próxima lista ela traria ${esc(r.code)} de novo.<div style="margin-top:6px">Regra: <code>${esc(rule.label)}</code> → <code>${esc(rule.old)}</code> <span class="muted">(${esc(rule.D.nome)})</span></div>
        <div class="ropts" style="margin-top:4px"><label><input type="radio" name="rlr" value="upd" checked><span><b>Atualizar a regra para ${esc(comp.c)}</b></span></label><label><input type="radio" name="rlr" value="open"><span>Abrir a regra para eu editar <span class="muted">(depois de trocar)</span></span></label><label><input type="radio" name="rlr" value="no"><span>Não mexer na regra <span class="muted">— a troca vale só para este orçamento</span></span></label></div></div>` : ''}
      <div class="row-actions" style="margin-top:12px"><div class="grow"></div><button class="btn" id="rlOne">Só este item</button><button class="btn pri" id="rlOk"></button></div>`, true);
    let done = false; const fin = v => { if (done) return; done = true; mxClose(); res(v); };
    const cnt = () => { const n = $$in('[data-igi]:checked', m).length; m.querySelector('#rlOk').textContent = n ? `Trocar este + ${n} marcado(s)` : 'Trocar só este'; };
    const val = n => (m.querySelector(`input[name="${n}"]:checked`) || {}).value;
    m.addEventListener('change', e => { const g = e.target.dataset.igg; if (g != null) $$in(`[data-igi][data-g="${g}"]`, m).forEach(c => c.checked = e.target.checked); cnt(); });
    m.querySelector('#rlOne').onclick = () => fin({ ids: [], mem: 'none', rule: 'no' });
    m.querySelector('#rlOk').onclick = () => fin({ ids: $$in('[data-igi]:checked', m).map(c => +c.dataset.igi), mem: val('rlm') || 'none', rule: val('rlr') || 'no' });
    const obs = new MutationObserver(() => { if (!document.body.contains(m)) { obs.disconnect(); fin(null); } }); obs.observe(document.body, { childList: true });
    cnt();
  });
}
