/* RL Orçamentos — 1.0.4: regras por disciplina, linhas agrupadas, gerenciamento (copiar/colar/excluir),
   atualização da base própria e da SINAPI. Usa as funções e o estado (S) de app.js. */
'use strict';
const RR = RLRules;
const KSEP = '\u0001';
const pathOf = r => (r.grp && r.grp.length ? r.grp : [r.disc || 'MANUAL', r.sub || 'Geral']);
const keyOfPath = p => p.join(KSEP);
const underKey = (r, key) => { const k = keyOfPath(pathOf(r)); return k === key || k.startsWith(key + KSEP); };
function setPath(nr, path) { nr.grp = path.slice(); nr.disc = path[0]; nr.sub = path[path.length - 1]; }

/* ================= regras ================= */
async function initRules() {
  let r = null; try { r = await S.store.meta('rules'); } catch (_) {}
  S.rules = r && r.v ? r : RR.DEFAULT(); S.usage = null; S.codeIdx = null;
  /* 1.0.6: regras novas da Climatização entram uma vez nas regras já salvas */
  S.rules.seeded = S.rules.seeded || [];
  if (!S.rules.seeded.includes('cli')) { if (!S.rules.disc.some(d => d.id === 'cli')) S.rules.disc.push(RR.CLI()); S.rules.seeded.push('cli'); if (r && r.v) { try { await S.store.setMeta('rules', S.rules); } catch (_) {} } }
  /* 1.0.10: exaustão e renovação de ar entram nos vínculos fixos da Climatização (só os que ainda não existem; o que você editou fica como está) */
  if (!S.rules.seeded.includes('exa')) { const cli = S.rules.disc.find(d => d.id === 'cli'); if (cli) { const have = new Set((cli.fixos || []).map(f => RR.nrm(f.t))); cli.fixos = (cli.fixos || []).concat(RR.EXA().filter(f => !have.has(RR.nrm(f.t)))); } S.rules.seeded.push('exa'); if (r && r.v) { try { await S.store.setMeta('rules', S.rules); } catch (_) {} } }
}
async function saveRules() { await S.store.setMeta('rules', S.rules); S.sug3 = {}; }
function usage() {
  if (S.usage) return S.usage; const m = new Map();
  for (const r of S.budget) { if (r.del || !r.code) continue; const k = r.code + KSEP + r.bank; m.set(k, (m.get(k) || 0) + 1); }
  return (S.usage = m);
}
function resolveCode(code) {
  if (!S.codeIdx) { S.codeIdx = new Map(); for (const c of S.base.comps) { const k = String(c.c).toUpperCase().replace(/\s+/g, ' ').trim(); const prev = S.codeIdx.get(k); if (!prev || c.b === 'SINAPI') S.codeIdx.set(k, c); } }
  const k = String(code || '').toUpperCase().replace(/\s+/g, ' ').trim();
  return S.codeIdx.get(/^\d+$/.test(k) ? String(parseInt(k, 10)) : k) || null;
}
/* ordem das sugestões: “COMPOSIÇÃO …” por último, sem aviso antes, depois as mais usadas; some SINAPI sem custo e prefixos proibidos */
function prioritize(list) {
  const G = (S.rules && S.rules.geral) || {}, U = usage();
  const ok = list.filter(([cid]) => { const c = S.eng.comps.get(cid); if (!c) return false; if (RR.blocked(S.rules, c)) return false; if (G.hideNoCost !== false && c.b === 'SINAPI' && S.eng.compPrice(cid)[1]) return false; return true; });
  const rank = new Map(ok.map((x, i) => [x[0], i]));
  return ok.sort((a, b) => {
    const ca = S.eng.comps.get(a[0]), cb = S.eng.comps.get(b[0]);
    if (G.compLast !== false) { const la = RR.isLong(ca) ? 1 : 0, lb = RR.isLong(cb) ? 1 : 0; if (la !== lb) return la - lb; }
    const wa = (a[2] || []).length ? 1 : 0, wb = (b[2] || []).length ? 1 : 0; if (wa !== wb) return wa - wb;
    if (G.usage !== false) { const ua = U.get(ca.c + KSEP + ca.b) || 0, ub = U.get(cb.c + KSEP + cb.b) || 0; if (ua !== ub) return ub - ua; }
    return rank.get(a[0]) - rank.get(b[0]);
  });
}
function getSugg(r) {
  if (S.sug3[r.id]) return S.sug3[r.id];
  if (!S.suggester) S.suggester = new RLMatch.Suggester(S.base.comps);
  const old = (S.sugg[r.id] || []).map(x => x[0]).filter(id => S.eng.comps.has(id));
  return (S.sug3[r.id] = prioritize(S.suggester.suggest2(S.searcher, RLMatch.ctxFix(r.odesc || r.d, pathOf(r).join(' ')), r.u, ctxOf(r), old)));
}
const usesTag = c => { const n = usage().get(c.c + KSEP + c.b) || 0; return n ? `<span class="tag ok" title="Quantas vezes você já usou">usada ${n}×</span>` : ''; };

/* ================= importar lista (1.0.4) ================= */
async function impLista() {
  const f = await pickXlsx(); if (!f) return;
  let sheets; try { sheets = await readXlsFile(f); } catch (err) { toast('Não consegui ler: ' + err.message); return; }
  sheets = sheets.filter(s => RLImport.parseQi2(s.rows).length);
  if (!sheets.length) { toast('Não encontrei materiais (colunas Descrição / Quantidade / Unidade) nesta planilha.', null, null, 10000); return; }
  const multi = sheets.length > 1, summ = sheets.find(s => RLImport.isSummarySheet(s.name));
  const disc = RLImport.guessDiscipline(f.name);
  /* 1.0.8: com um orçamento aberto, o destino padrão é ele (antes vinha “Orçamento novo”) */
  const openP = proj(), ordP = openP ? [openP].concat(S.projects.filter(p => p !== openP)) : S.projects;
  const opts = ordP.map(p => `<option value="${p.id}" ${p === openP ? 'selected' : ''}>Orçamento: ${esc(p.name)}${p === openP ? ' (aberto)' : ''}</option>`).join('') + `<option value="new" ${openP ? '' : 'selected'}>Orçamento novo</option>`;
  const pavDefault = multi && sheets.filter(s => s !== summ).length > 1;
  impShow('Importar lista de materiais', `<div class="muted" style="margin-bottom:10px">${ic('file', 'vertical-align:-3px')} ${esc(f.name)} · ${sheets.length} aba(s) com materiais</div>
   <div class="opt"><div style="font-weight:600">Como importar <span class="muted" style="font-weight:400">(vale para todas as disciplinas)</span></div>
     ${multi ? `<label><input type="radio" name="qm" value="pav" ${pavDefault ? 'checked' : ''}><span><b>Por pavimento</b>Cada aba marcada vira um pavimento: Disciplina › Pavimento › Rede.</span></label>
     <div class="sheetlist" id="qSheets">${sheets.map(s => `<label><input type="checkbox" value="${esc(s.name)}" ${s === summ ? '' : 'checked'}>${esc(s.name)}</label>`).join('')}</div>` : ''}
     <label><input type="radio" name="qm" value="tudo" ${pavDefault ? '' : 'checked'}><span><b>Tudo junto</b>Uma aba só com a lista inteira: Disciplina › Rede.</span></label>
     <div id="qTudoBox" style="margin:2px 0 4px 26px">Aba: <select id="qTudo" style="font:inherit;padding:4px 6px;border:1px solid #C3CAD0;border-radius:6px">${sheets.map(s => `<option ${s === (summ || sheets[0]) ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select></div></div>
   <table class="map" style="margin-top:12px"><tr><td>Disciplina</td><td><input id="qDisc" style="width:100%;border:1px solid #C3CAD0;border-radius:6px;padding:5px 7px" value="${esc(disc)}"></td></tr>
   <tr><td>Destino</td><td><select id="qDest" style="width:100%">${opts}</select></td></tr>
   <tr id="qNewRow"><td>Nome / BDI</td><td><input id="qName" style="width:68%;border:1px solid #C3CAD0;border-radius:6px;padding:5px 7px" value="${esc(f.name.replace(/\.xlsx?$/i, ''))}"> <input id="qBdi" style="width:28%;border:1px solid #C3CAD0;border-radius:6px;padding:5px 7px" value="0" inputmode="decimal"> %</td></tr></table>
   <div id="qPrev" style="margin-top:12px"></div>
   <div style="display:flex;gap:8px;margin-top:18px"><button class="btn" data-ia="back">Voltar</button><div class="grow"></div><button class="btn pri" data-ia="listaGo">Importar e vincular</button></div>`);
  IA.back = openImport;
  const plan = () => {
    const mode = ($('input[name="qm"]:checked') || {}).value || 'tudo';
    const chosen = mode === 'pav' ? $$('#qSheets input').filter(c => c.checked).map(c => c.value) : [$('#qTudo').value];
    const d = $('#qDisc').value.trim() || 'MANUAL';
    const sk = $$('#qBlk [data-blk]'); const skip = sk.length ? new Set(sk.filter(c => c.checked).map(c => c.dataset.blk)) : null;
    return qiPlan(sheets, mode, chosen, d, summ, skip);
  };
  const prev = () => {
    $('#qNewRow').style.display = $('#qDest').value === 'new' ? '' : 'none';
    const mode = ($('input[name="qm"]:checked') || {}).value; $('#qTudoBox').style.opacity = mode === 'tudo' ? 1 : .45; if ($('#qSheets')) $('#qSheets').style.opacity = mode === 'pav' ? 1 : .45;
    try {
      const P = plan(); if (!P.chosen.length) { $('#qPrev').innerHTML = '<div class="alert">Marque ao menos uma aba.</div>'; return; }
      const pend = P.M.filter(r => !r.code && !r.excl).length, abs = P.M.reduce((a, r) => a + (r.mem ? r.mem.filter(m => m.abs).length : 0), 0) + P.M.filter(r => r.excl).length;
      $('#qPrev').innerHTML = `${P.D ? `<div class="note" style="margin:0 0 8px">${ic('check')} Regras de <b>${esc(P.D.nome)}</b> ativas: conjuntos, grupos e vínculos fixos.</div>` : ''}
       ${P.blocks.length ? `<div class="alert" id="qBlk">${ic('alert')}<div>${P.blocks.map(b => `<label style="display:flex;gap:8px;align-items:flex-start;margin:4px 0"><input type="checkbox" data-blk="${esc(b.sheet + '\u0001' + b.pav)}" ${P.skip.has(b.sheet + '\u0001' + b.pav) ? 'checked' : ''}><span>A aba <b>${esc(b.sheet)}</b> traz também um bloco <b>${esc(b.pav)}</b> (${b.n} linhas)${b.dup ? `, que já tem aba própria (<b>${esc(b.dup)}</b>). <b>Ignorar esse bloco</b> para não contar em dobro.` : '. <b>Ignorar esse bloco</b>.'}</span></label>`).join('')}</div></div>` : ''}
       ${P.locais.length ? `<table class="map"><tr><td colspan="2" style="font-weight:600">Sub-redes encontradas</td></tr>${P.locais.map(l => `<tr><td>${esc(l.n)} <span class="muted">(${l.redes.length} rede${l.redes.length > 1 ? 's' : ''})</span></td><td>${l.t === 'item' ? `Item próprio: <b>${esc(l.n)}</b>` : `Subgrupo do pavimento`}</td></tr>`).join('')}</table>` : ''}
       <div class="kv4"><div><small>Linhas da lista</small><b>${P.nList}</b></div><div><small>Linhas no orçamento</small><b>${P.M.length}</b></div><div><small>Absorvidas em conjuntos</small><b>${abs}</b></div><div class="${pend ? 'w' : 'g'}"><small>Pendências</small><b>${pend}</b></div></div>
       ${P.missing.length ? `<div class="alert">${ic('alert')}<div>Composições das regras que <b>não existem na base</b>: ${P.missing.map(esc).join(', ')}. Esses itens ficam pendentes — atualize a base própria.</div></div>` : ''}
       ${P.div.length ? `<div class="alert">${ic('alert')}<div>A soma dos pavimentos difere da aba <b>${esc(summ.name)}</b> em ${P.div.length} item(ns) — orçado pelos pavimentos; fica na Verificação para você confirmar.</div></div>` : ''}`;
    } catch (err) { logErr(err, 'prévia lista'); $('#qPrev').innerHTML = `<div class="alert">${esc(err.message)}</div>`; }
  };
  ['#qDisc', '#qDest', '#qTudo'].forEach(s => $(s).addEventListener('change', prev)); $('#qPrev').addEventListener('change', e => { if (e.target.dataset.blk != null) prev(); }); $$('input[name="qm"]').forEach(x => x.onchange = prev); $$('#qSheets input').forEach(x => x.onchange = prev);
  prev();
  IA.listaGo = async () => {
    const P = plan(); if (!P.chosen.length) return toast('Marque ao menos uma aba.');
    busy(true, 'Gravando…'); await new Promise(r => setTimeout(r, 30));
    try {
      if (!S.suggester) S.suggester = new RLMatch.Suggester(S.base.comps);
      let pid = +$('#qDest').value, projects = [], p;
      if ($('#qDest').value === 'new') { pid = Math.max(0, ...S.projects.map(x => x.id)) + 1; p = { id: pid, name: $('#qName').value.trim() || f.name, bdi: parseNum($('#qBdi').value) || 0, created: nowIso(), obs: '', gord: {} }; S.projects.push(p); }
      else { p = Object.assign({}, S.projects.find(x => x.id === pid)); p.gord = Object.assign({}, p.gord || {}); S.projects[S.projects.findIndex(x => x.id === pid)] = p; }
      const ids = nextIds(P.M.length); let maxOrd = Math.max(0, ...S.budget.filter(r => r.pid === pid).map(r => +r.ord || 0));
      let g = Math.max(0, ...Object.values(p.gord).map(Number).filter(isFinite));
      const rows = [], sugg = []; let byRule = 0, byMem = 0;
      /* 1.0.10: importando num orçamento que já existe, o pavimento com outro nome vai para o mesmo lugar (“Térreo” = “TÉRREO”, “1º Pavimento” = “PAV 1”, “Pav. Técnico” = “PAV. TEC”) */
      const pavMap = new Map(), pavUsed = new Map();
      if ($('#qDest').value !== 'new') {
        const seen = [].concat(S.budget.filter(r => r.pid === pid && !r.del).map(r => pathOf(r)), (p.egroups || []));
        for (const ph of seen) if (ph && ph.length > 1) { const c = pavCanon(ph[1]); if (c) { const k = nrm(ph[0]) + '|' + c; if (!pavMap.has(k)) pavMap.set(k, ph[1]); } }
      }
      P.M.forEach((m, i) => {
        if (pavMap.size && m.grp && m.grp.length > 1) { const c = pavCanon(m.grp[1]), ex = c && pavMap.get(nrm(m.grp[0]) + '|' + c); if (ex && ex !== m.grp[1]) { pavUsed.set(m.grp[1], ex); m.grp = [m.grp[0], ex].concat(m.grp.slice(2)); } }
        const path = m.grp; for (let k = 1; k <= path.length; k++) { const key = path.slice(0, k).join(KSEP); if (p.gord[key] == null) p.gord[key] = ++g; }
        const kit = String(m.reason || '').startsWith('Conjunto');
        const r = { id: ids[i], pid, grp: path, disc: path[0], sub: path[path.length - 1], code: m.code || '', bank: m.bank || '', d: m.code ? (m.cd || m.d) : m.d, u: kit ? (m.cu || m.u) : m.u, qty: m.qty, oqty: m.qty,
          odesc: m.mem ? m.mem[0].d : m.d, src: f.name, excl: !!m.excl, reason: m.reason || '', warn: '', up: 0, ord: ++maxOrd, obs: '', ed: false, del: false };
        if (m.mem) r.mem = m.mem; if (m.kitw && m.kitw.length) r.kitw = m.kitw; if (m.ress) r.ress = m.ress;
        if (r.code) { if (/^Associa/.test(r.reason)) byMem++; else byRule++; }
        else if (!r.excl) { const sg = S.suggester.suggest(m.d, m.u); if (sg.length) sugg.push([r.id, sg]); }
        rows.push(r);
      });
      if (P.div.length) p.listDiv = (p.listDiv || []).concat(P.div);
      await commit(rows, [{ pid, action: 'IMPORTAÇÃO', details: `Lista ${f.name} (${P.mode === 'pav' ? 'por pavimento: ' + P.chosen.join(', ') : 'tudo: aba ' + P.chosen[0]}): ${P.nList} linhas → ${rows.length} itens · ${byRule} por regra · ${byMem} pela memória` }], { projects: [p], sugg });
      S.usage = null; busy(false); impClose(); go('orc', pid); S.lvl = 99; render();
      const pend = rows.filter(r => !r.code && !r.excl).length;
      toast(`${rows.length} itens no orçamento · ${byRule} por regra · ${byMem} pela memória · ${pend} pendente(s).${pavUsed.size ? ` Pavimentos juntados aos que já existiam: ${[...pavUsed].map(([a, b]) => `“${a}” → “${b}”`).join(' · ')}.` : ''}`, null, null, 12000);
    } catch (err) { busy(false); logErr(err, 'importar lista'); toast('Erro: ' + err.message); }
  };
}
function qiPlan(sheets, mode, chosen, disc, summ, skip) {
  const blocks = mode === 'pav' && chosen.length > 1 ? RLImport.extraBlocks(sheets, chosen) : [];
  if (!skip) skip = new Set(blocks.filter(b => b.dup).map(b => b.sheet + '\u0001' + b.pav));
  const B = RLImport.buildQi2(sheets, mode, chosen, disc, skip);
  const D = RR.discOf(S.rules, disc);
  const A = RR.apply(B.items, D, resolveCode);
  for (const r of A.rows) if (!r.code) {
    if (r.excl) continue;
    const cid = memGet(disc, r.d, r.u, r.grp), c = cid != null && S.eng.comps.get(cid);
    if (c && !RLMatch.warnings(r.d, c.d, (r.grp || []).join(' ')).length && unitkey(r.u) === unitkey(c.u)) { r.code = c.c; r.bank = c.b; r.cd = c.d; r.cu = c.u; r.reason = 'Associação previamente aprovada'; }
  }
  const M = RR.merge(A.rows);
  const div = mode === 'pav' && summ && !chosen.includes(summ.name) ? RLImport.compareSummary(sheets, chosen, summ.name) : [];
  return { B, M, D, missing: A.missing, div, mode, chosen, locais: B.locais, nList: B.items.length, blocks, skip };
}

/* ================= linhas agrupadas ================= */
const memOf = x => x.mem && x.mem.length ? x.mem.map(m => Object.assign({}, m)) : [{ d: x.odesc || x.d, u: x.u, q: +x.qty || 0, abs: false, note: '' }];
function memHtml(r) {
  const m = r.mem || []; const abs = m.filter(x => x.abs).length;
  return `<div class="mem">${m.map(x => `<div class="${x.abs ? 'abs' : ''}"><span>${x.abs ? '⤷ ' : ''}${esc(x.d)}${x.note ? `<br><small>${esc(x.note)}</small>` : ''}</span><span class="q">${qfmt(x.q)} ${esc(x.u || '')}</span></div>`).join('')}</div>
   ${abs ? '<div class="muted" style="font-size:12px;margin-top:6px">Em cinza: peças que estão dentro da composição (não somam na quantidade).</div>' : ''}
   <div style="display:flex;gap:6px;margin-top:8px"><button class="btn sm" data-split>${ic('list')}Separar linhas</button></div>`;
}
/* depois de vincular: junta com a linha que já tem a mesma composição no mesmo grupo */
async function autoMerge(ids) {
  let merged = 0; const olds = [], rows = [], logs = [];
  for (const id of ids) {
    const r = row(id); if (!r || r.del || !r.code) continue;
    const key = keyOfPath(pathOf(r));
    const same = projRows().filter(o => !o.del && !o.excl && o.code === r.code && o.bank === r.bank && keyOfPath(pathOf(o)) === key);
    if (same.length < 2) continue;
    same.sort((a, b) => (+a.ord || 0) - (+b.ord || 0) || a.id - b.id);
    const tgt = same[0]; olds.push(...same.map(snap));
    const nt = snap(tgt); let mem = memOf(tgt), q = +tgt.qty || 0, oq = +(tgt.oqty != null ? tgt.oqty : tgt.qty) || 0;
    for (const o of same.slice(1)) { mem = mem.concat(memOf(o)); q += +o.qty || 0; oq += +(o.oqty != null ? o.oqty : o.qty) || 0; const no = snap(o); no.del = true; rows.push(no); logs.push(L(o, 'AGRUPADO', `junto ao item com ${r.code}`)); merged++; }
    nt.mem = mem; nt.qty = Math.round(q * 10000) / 10000; nt.oqty = Math.round(oq * 10000) / 10000; rows.push(nt); logs.push(L(tgt, 'AGRUPADO', `${same.length} linhas com ${r.code} numa só`));
  }
  if (!rows.length) return 0;
  pushUndo('juntar linhas', olds); await commit(rows, logs); return merged;
}
async function splitRow(r) {
  const mem = r.mem || []; if (mem.length < 2) return;
  const ids = nextIds(mem.length - 1), olds = [snap(r)], rows = [], kit = String(r.reason || '').startsWith('Conjunto');
  const nr = snap(r); delete nr.mem; const m0 = mem[0]; nr.qty = m0.q; nr.oqty = m0.q; nr.odesc = m0.d; rows.push(nr);
  mem.slice(1).forEach((m, i) => {
    const x = { id: ids[i], pid: r.pid, grp: pathOf(r).slice(), disc: pathOf(r)[0], sub: pathOf(r).slice(-1)[0], code: '', bank: '', d: m.d, u: m.u || r.u, qty: m.q, oqty: m.q, odesc: m.d, src: r.src || '', excl: false, reason: '', warn: '', up: 0, ord: (+r.ord || 0) + (i + 1) * 1e-3, obs: '', ed: false, del: false };
    if (!m.abs && !kit) { x.code = r.code; x.bank = r.bank; x.d = r.d; x.u = r.u; x.reason = 'Separado de linha agrupada'; }
    rows.push(x);
  });
  pushUndo('separar linhas', olds); await commit(rows, [L(r, 'SEPARADO', `${mem.length} linhas`)]); render(); toast(`${mem.length} linhas separadas.`, 'Desfazer', doUndo);
}

/* ================= menus do item e da etapa ================= */
function ctxMenu(id, x, y) {
  const r = row(id); S.sel = id; if (!S.multi.has(id) && !S.selMode) S.multi.clear(); S.dMode = 'item'; render();
  const c = $('#ctx'), many = S.multi.size > 1;
  c.innerHTML = `${!many ? `<div data-a="insC">${ic('plus')}Inserir composição</div><div data-a="insQ">${ic('tagc')}Inserir cotação</div><hr>` : ''}${!many ? `<div data-a="link">${ic('link')}${r.code ? 'Trocar composição' : 'Vincular composição'}</div>${r.code ? `<div data-a="unlink">${ic('unlink')}Desvincular</div>` : ''}` : ''}<div data-a="ex">${ic('eyeoff')}${r.excl ? 'Reconsiderar' : 'Desconsiderar'}</div><hr>
   <div data-a="copy">${ic('copy')}Copiar${many ? ` (${S.multi.size})` : ''}</div><div data-a="cut">${ic('cut')}Recortar${many ? ` (${S.multi.size})` : ''}</div>${S.clip ? `<div data-a="paste">${ic('paste')}Colar depois deste (${S.clip.rows.length})</div>` : ''}${!many ? `<div data-a="dup">${ic('copy')}Duplicar</div>` : ''}<div data-a="moveto">${ic('move')}Mover para etapa…</div><hr>
   ${!many ? `<div data-a="up">${ic('up')}Mover para cima</div><div data-a="dn">${ic('chev')}Mover para baixo</div><hr>` : ''}<div data-a="multi">${ic('list')}${S.selMode ? 'Sair da seleção de vários' : 'Selecionar vários'}</div><hr><div data-a="del" class="danger">${ic('trash')}Excluir${many ? ` ${S.multi.size} itens` : ' item'}</div>`;
  showCtx(c, x, y);
  c.onclick = async ev => {
    const a = ev.target.closest('[data-a]')?.dataset.a; if (!a) return; c.style.display = 'none';
    const ids = many ? [...S.multi] : [id];
    if (a === 'insC' || a === 'insQ') { openSearch(); const f = findIt(id); S.sGroup = f ? f.it.parent : S.sGroup; S.sAfter = id; S.sF = a === 'insQ' ? 'COTAÇÃO' : 'all'; S.sel = id; render(); }
    if (a === 'link') openSearch(r); if (a === 'unlink') unlink(r); if (a === 'ex') toggleEx(ids);
    if (a === 'up') move(r, -1); if (a === 'dn') move(r, 1);
    if (a === 'copy') clipSet(ids, false); if (a === 'cut') clipSet(ids, true);
    if (a === 'paste') pasteAt(pathOf(r), +r.ord || 0);
    if (a === 'dup') { clipSet([id], false, true); await pasteAt(pathOf(r), +r.ord || 0); }
    if (a === 'moveto') moveToGroup(ids);
    if (a === 'del') delMany(ids);
    if (a === 'multi') { S.selMode = !S.selMode; if (S.selMode) S.multi.add(id); else S.multi.clear(); render(); }
  };
}
function showCtx(c, x, y) {
  c.style.display = 'block'; const h = c.getBoundingClientRect().height || 320;
  c.style.left = Math.max(4, Math.min(x, innerWidth - 250)) + 'px'; c.style.top = Math.max(4, Math.min(y, innerHeight - h - 8)) + 'px';
  setTimeout(() => document.addEventListener('pointerdown', function out(e) { if (!e.target.closest('#ctx')) { c.style.display = 'none'; document.removeEventListener('pointerdown', out); } }), 0);
}
function groupMenu(key, x, y) {
  const g = S.built.index.get(key); if (!g) return;
  const c = $('#ctx');
  c.innerHTML = `<div class="ctxh">${esc(g.n + ' ' + g.d)}</div><div data-g="new">${ic('plus')}Nova etapa abaixo</div><div data-g="child">${ic('plus')}Nova subetapa dentro</div><div data-g="ren">${ic('edit')}Renomear</div><hr>${(() => { const sib = siblingsOf(key), i = sib.findIndex(s => s.key === key), pv = sib[i - 1], loose = pv && S.built.flat.some(x => x.kind === 'i' && x.parent === pv.key); const up = g.depth > 1, dn = pv && !loose;
     return `<div data-g="lvup" class="${up ? '' : 'dis'}">${ic('up')}<span>Subir um nível<small>${up ? 'sai de dentro de “' + esc(key.split(KSEP).slice(-2, -1)[0]) + '”' : 'já está no 1º nível'}</small></span></div><div data-g="lvdn" class="${dn ? '' : 'dis'}">${ic('chev')}<span>Descer um nível<small>${dn ? 'entra dentro de “' + esc(pv.d) + '”' : pv ? '“' + esc(pv.d) + '” tem itens soltos' : 'não há etapa acima no mesmo nível'}</small></span></div><hr>`; })()}<div data-g="memo">${ic('pen')}Memorial e medidas…</div><div data-g="model">${ic('layers')}Modelos de memorial…</div><hr>
   <div data-g="copy">${ic('copy')}Copiar etapa (com itens)</div>${S.clip ? `<div data-g="paste">${ic('paste')}Colar aqui${S.clip.group ? ' (etapa)' : ` (${S.clip.rows.length} itens)`}</div>` : ''}<div data-g="dup">${ic('copy')}Duplicar etapa</div><hr>
   <div data-g="up">${ic('up')}Mover para cima</div><div data-g="dn">${ic('chev')}Mover para baixo</div><div data-g="sel">${ic('list')}Selecionar itens da etapa</div><hr><div data-g="del" class="danger">${ic('trash')}Excluir etapa…</div>`;
  showCtx(c, x, y);
  c.onclick = async ev => {
    const el = ev.target.closest('[data-g]'); if (!el || el.classList.contains('dis')) return; const a = el.dataset.g; c.style.display = 'none';
    try {
      if (a === 'memo') etapaMemo(key); if (a === 'model') modelsDlg(key);
      if (a === 'new') newGroup(key, false); if (a === 'child') newGroup(key, true); if (a === 'ren') renameGroup(key);
      if (a === 'copy') { const rs = projRows().filter(r => !r.del && underKey(r, key)); S.clip = { group: key, rows: rs.map(snap), cut: false }; updPaste(); toast(`Etapa copiada (${rs.length} itens). Toque e segure em outra etapa → Colar aqui.`); }
      if (a === 'paste') { if (S.clip.group) pasteGroup(key); else pasteAt(key.split(KSEP), Infinity); }
      if (a === 'dup') { const rs = projRows().filter(r => !r.del && underKey(r, key)); S.clip = { group: key, rows: rs.map(snap), cut: false }; await pasteGroup(key); }
      if (a === 'up') moveGroup(key, -1); if (a === 'dn') moveGroup(key, 1);
      if (a === 'lvup') levelMove(key, -1); if (a === 'lvdn') levelMove(key, 1);
      if (a === 'sel') { S.selMode = true; S.multi = new Set(projRows().filter(r => !r.del && underKey(r, key)).map(r => r.id)); render(); }
      if (a === 'del') delGroup(key);
    } catch (err) { logErr(err, 'etapa'); toast('Erro: ' + err.message); }
  };
}
$('#tb').addEventListener('contextmenu', e => { const tr = e.target.closest('tr[data-g]'); if (!tr) return; e.preventDefault(); groupMenu(tr.dataset.g, e.clientX, e.clientY); });
let glpT; $('#tb').addEventListener('touchstart', e => { const tr = e.target.closest('tr[data-g]'); if (!tr) return; const t = e.touches[0]; glpT = setTimeout(() => { S.glp = Date.now(); groupMenu(tr.dataset.g, t.clientX, t.clientY); }, 550); }, { passive: true });
['touchend', 'touchmove'].forEach(ev => $('#tb').addEventListener(ev, () => clearTimeout(glpT), { passive: true }));
$('#tb').addEventListener('click', e => { const gm = e.target.closest('[data-gm]'); if (gm) { e.stopPropagation(); const r = gm.getBoundingClientRect(); groupMenu(gm.closest('tr').dataset.g, r.left, r.bottom + 4); } }, true);

/* ---------- área de transferência ---------- */
function clipSet(ids, cut, silent) {
  const rs = ids.map(row).filter(r => r && !r.del); if (!rs.length) return;
  S.clip = { rows: rs.map(snap), cut, ids: rs.map(r => r.id) }; updPaste();
  if (!silent) toast(`${rs.length} item(ns) ${cut ? 'recortado(s)' : 'copiado(s)'}. Toque num item ou etapa → Colar.`);
}
function updPaste() { const b = $('#pasteBtn'); if (!b) return; b.classList.toggle('hidden', !S.clip); if (S.clip) b.innerHTML = `${ic('paste')}Colar ${S.clip.group ? 'etapa' : S.clip.rows.length}`; }
async function pasteAt(path, afterOrd) {
  if (!S.clip) return; const clip = S.clip;
  if (clip.group) return toast('Para colar uma etapa, toque e segure numa etapa → Colar aqui.');
  const target = keyOfPath(path), inT = projRows().filter(r => !r.del && keyOfPath(pathOf(r)) === target).sort((a, b) => (+a.ord || 0) - (+b.ord || 0));
  if (!isFinite(afterOrd)) afterOrd = inT.length ? +inT[inT.length - 1].ord || 0 : Math.max(0, ...projRows().map(r => +r.ord || 0));
  const next = inT.find(r => (+r.ord || 0) > afterOrd), span = next ? ((+next.ord || 0) - afterOrd) : 1, step = span / (clip.rows.length + 1);
  const rows = [], olds = [], logs = [];
  if (clip.cut) {
    clip.ids.forEach((id, i) => { const r = row(id); if (!r || r.del) return; olds.push(snap(r)); const nr = snap(r); setPath(nr, path); nr.ord = afterOrd + step * (i + 1); rows.push(nr); logs.push(L(r, 'MOVIDO', path.join(' / '))); });
    S.clip = null;
  } else {
    const ids = nextIds(clip.rows.length);
    clip.rows.forEach((o, i) => { const nr = snap(o); nr.id = ids[i]; nr.pid = S.pid; setPath(nr, path); nr.ord = afterOrd + step * (i + 1); delete nr.ack; delete nr.just; rows.push(nr); logs.push(L(nr, 'COLADO', 'cópia de ' + (o.code || o.d.slice(0, 40)))); });
    remapRefs(rows, new Map(clip.rows.map((o, i) => [o.id, ids[i]])));
  }
  if (!rows.length) return;
  pushUndo(clip.cut ? 'mover' : 'colar', olds.length ? olds : rows.map(r => Object.assign(snap(r), { del: true })));
  await commit(rows, logs); S.usage = null; updPaste(); render(); toast(`${rows.length} item(ns) ${clip.cut ? 'movido(s)' : 'colado(s)'} em ${path[path.length - 1]}.`, 'Desfazer', doUndo);
}
function groupChooser(title, exclude) {
  const gs = S.built.flat.filter(x => x.kind === 'g' && (!exclude || !(x.key === exclude || x.key.startsWith(exclude + KSEP))));
  return new Promise(res => {
    confirmBox(title, `<input id="gcQ" placeholder="Procurar etapa" style="width:100%;font:inherit;padding:6px 8px;border:1px solid #C3CAD0;border-radius:8px;margin-bottom:6px"><div class="gchoose" id="gcL">${gs.map(g => `<label data-n="${esc(nrm(g.n + ' ' + g.d))}" style="padding-left:${(g.depth - 1) * 14 + 6}px"><input type="radio" name="gc" value="${esc(g.key)}"> <b>${g.n}</b> ${esc(g.d)}</label>`).join('')}</div>`, 'Escolher')
      .then(ok => { const v = ($('input[name="gc"]:checked') || {}).value; res(ok && v ? v : null); });
    setTimeout(() => { const q = $('#gcQ'); if (q) q.oninput = () => { const t = nrm(q.value); $$('#gcL label').forEach(l => l.style.display = !t || l.dataset.n.includes(t) ? '' : 'none'); }; }, 30);
  });
}
async function moveToGroup(ids) {
  const k = await groupChooser(`Mover ${ids.length} item(ns) para…`); if (!k) return;
  clipSet(ids, true, true); await pasteAt(k.split(KSEP), Infinity);
}
async function delMany(ids) {
  const rs = ids.map(row).filter(r => r && !r.del); if (!rs.length) return;
  if (rs.length > 10) {
    const by = new Map(); rs.forEach(r => { const g = pathOf(r).slice(-1)[0]; by.set(g, (by.get(g) || 0) + 1); });
    if (!(await confirmBox(`Excluir ${rs.length} itens?`, `Você selecionou <b>${rs.length} itens</b> em ${by.size} etapa(s): ${[...by].slice(0, 6).map(([g, n]) => `${esc(g)}: ${n}`).join(' · ')}${by.size > 6 ? ' …' : ''}.<div class="muted" style="margin-top:6px">Dá para desfazer logo depois.</div>`, 'Excluir'))) return;
  }
  const olds = rs.map(snap), rows = rs.map(r => Object.assign(snap(r), { del: true }));
  pushUndo(`excluir ${rs.length} item(ns)`, olds); await commit(rows, rs.map(r => L(r, 'EXCLUSÃO', r.d.slice(0, 80))));
  S.multi.clear(); S.sel = null; S.selMode = false; S.usage = null; render(); toast(rs.length > 1 ? `${rs.length} itens excluídos.` : 'Item excluído.', 'Desfazer', doUndo);
}
async function del(r) { return delMany([r.id]); }

/* ---------- etapas ---------- */
async function saveProj(np, logs) { const i = S.projects.findIndex(p => p.id === np.id); S.projects[i] = np; await commit([], logs || [], { projects: [np] }); }
function siblingsOf(key) {
  const parent = key.split(KSEP).slice(0, -1).join(KSEP), depth = key.split(KSEP).length;
  return S.built.flat.filter(x => x.kind === 'g' && x.depth === depth && (depth === 1 || x.key.startsWith(parent + KSEP)));
}
function ensureGord(p, key) { p.gord = Object.assign({}, p.gord || {}); siblingsOf(key).forEach((g, i) => { p.gord[g.key] = (i + 1) * 10; }); }
async function newGroup(key, child) {
  const name = await askText(child ? 'Nova subetapa' : 'Nova etapa', 'Nome', '', 'Criar'); if (!name) return;
  const base = key.split(KSEP), path = child ? base.concat([name]) : base.slice(0, -1).concat([name]), nk = keyOfPath(path);
  if (S.built.index.get(nk)) return toast('Já existe uma etapa com esse nome aqui.');
  const p = Object.assign({}, proj()); ensureGord(p, key);
  p.egroups = (p.egroups || []).concat([path]);
  if (child) p.gord[nk] = 1e9; else p.gord[nk] = (p.gord[key] || 0) + 5;
  await saveProj(p, [{ pid: p.id, action: 'ETAPA', details: 'nova: ' + path.join(' / ') }]); S.closed.delete(key); render(); toast(`Etapa “${name}” criada. Para pôr itens: busque e insira, cole ou mova itens para ela.`);
}
const remapKey = (k, from, to) => k === from ? to : k.startsWith(from + KSEP) ? to + k.slice(from.length) : k;
async function renameGroup(key) {
  const parts = key.split(KSEP), old = parts[parts.length - 1];
  const name = await askText('Renomear etapa', 'Nome', old, 'Renomear'); if (!name || name === old) return;
  const to = parts.slice(0, -1).concat([name]).join(KSEP); if (S.built.index.get(to)) return toast('Já existe uma etapa com esse nome aqui.');
  const rs = projRows().filter(r => !r.del && underKey(r, key)), olds = rs.map(snap), rows = rs.map(r => { const nr = snap(r); setPath(nr, remapKey(keyOfPath(pathOf(r)), key, to).split(KSEP)); return nr; });
  const p = Object.assign({}, proj()); const go2 = {}; Object.entries(p.gord || {}).forEach(([k, v]) => go2[remapKey(k, key, to)] = v); p.gord = go2;
  p.egroups = (p.egroups || []).map(e => remapKey(keyOfPath(e), key, to).split(KSEP)); remapEtapaData(p, key, to, false);
  if (S.foco.has(key)) { S.foco.delete(key); S.foco.add(to); saveFoco(); }
  pushUndo('renomear etapa', olds); await commit(rows, [{ pid: p.id, action: 'ETAPA', details: `renomeada: ${old} → ${name}` }], { projects: [p] }); S.projects[S.projects.findIndex(x => x.id === p.id)] = p; render();
}
async function pasteGroup(targetKey) {
  const clip = S.clip; if (!clip || !clip.group) return;
  const src = clip.group, srcName = src.split(KSEP).slice(-1)[0], tParts = targetKey.split(KSEP), parent = tParts.slice(0, -1);
  let name = srcName; const exists = n => S.built.index.get(parent.concat([n]).join(KSEP)); if (exists(name)) { name = srcName + ' (cópia)'; let i = 2; while (exists(name)) name = `${srcName} (cópia ${i++})`; }
  const to = parent.concat([name]).join(KSEP), ids = nextIds(clip.rows.length);
  const rows = clip.rows.map((o, i) => { const nr = snap(o); nr.id = ids[i]; nr.pid = S.pid; setPath(nr, remapKey(keyOfPath(pathOf(o)), src, to).split(KSEP)); delete nr.ack; delete nr.just; return nr; });
  remapRefs(rows, new Map(clip.rows.map((o, i) => [o.id, ids[i]])));
  const p = Object.assign({}, proj()); ensureGord(p, targetKey); const base = p.gord[targetKey] || 0; remapEtapaData(p, src, to, true);
  Object.entries(proj().gord || {}).forEach(([k, v]) => { if (k !== src && k.startsWith(src + KSEP)) p.gord[remapKey(k, src, to)] = v; });
  p.gord[to] = base + 5;
  if (!rows.length) p.egroups = (p.egroups || []).concat([to.split(KSEP)]);
  pushUndo('colar etapa', rows.map(r => Object.assign(snap(r), { del: true })));
  await commit(rows, [{ pid: p.id, action: 'ETAPA', details: `colada: ${name} (${rows.length} itens)` }], { projects: [p] }); S.projects[S.projects.findIndex(x => x.id === p.id)] = p;
  S.usage = null; render(); toast(`Etapa “${name}” colada com ${rows.length} itens.`, 'Desfazer', doUndo);
}
async function moveGroup(key, dir) {
  const sib = siblingsOf(key), i = sib.findIndex(g => g.key === key), j = i + dir; if (!sib[j]) return toast('Já está no limite.');
  const p = Object.assign({}, proj()); ensureGord(p, key); [p.gord[sib[i].key], p.gord[sib[j].key]] = [p.gord[sib[j].key], p.gord[sib[i].key]];
  await saveProj(p); render();
}
async function delGroup(key) {
  const rs = projRows().filter(r => !r.del && underKey(r, key)), name = key.split(KSEP).slice(-1)[0];
  let mode = 'del';
  if (rs.length) {
    const ok = await confirmBox('Excluir etapa', `“${esc(name)}” tem <b>${rs.length} item(ns)</b>.<div class="ropts"><label><input type="radio" name="dg" value="del" checked><span>Excluir a etapa e os itens</span></label><label><input type="radio" name="dg" value="move"><span>Mover os itens para outra etapa</span></label></div>`, 'Continuar');
    if (!ok) return; mode = ($('input[name="dg"]:checked') || {}).value || 'del';
  } else if (!(await confirmBox('Excluir etapa', `Excluir a etapa vazia “${esc(name)}”?`, 'Excluir'))) return;
  if (mode === 'move') { const k = await groupChooser('Mover os itens para…', key); if (!k) return; clipSet(rs.map(r => r.id), true, true); await pasteAt(k.split(KSEP), Infinity); }
  else if (rs.length) { pushUndo('excluir etapa', rs.map(snap)); await commit(rs.map(r => Object.assign(snap(r), { del: true })), [{ pid: S.pid, action: 'ETAPA', details: `excluída: ${name} (${rs.length} itens)` }]); }
  const p = Object.assign({}, proj()); p.egroups = (p.egroups || []).filter(e => { const k = keyOfPath(e); return !(k === key || k.startsWith(key + KSEP)); }); dropEtapaData(p, key); await saveProj(p);
  S.usage = null; render(); toast(`Etapa “${name}” excluída.`, rs.length && mode === 'del' ? 'Desfazer' : null, rs.length && mode === 'del' ? doUndo : null);
}

/* ---------- barra de vários ---------- */
const bulkIds = () => [...S.multi].filter(id => row(id));
$('#bCopy').onclick = () => clipSet(bulkIds(), false);
$('#bCut').onclick = () => clipSet(bulkIds(), true);
$('#bMove').onclick = () => moveToGroup(bulkIds());
$('#bDel').onclick = () => delMany(bulkIds());
$('#bUnlink').onclick = async () => {
  const rs = bulkIds().map(row).filter(r => r.code); if (!rs.length) return toast('Nenhum item vinculado na seleção.');
  pushUndo('desvincular', rs.map(snap)); await commit(rs.map(r => Object.assign(snap(r), { code: '', bank: '', d: r.odesc || r.d, warn: '', reason: '' })), rs.map(r => L(r, 'DESVÍNCULO', r.code)));
  S.usage = null; render(); toast(`${rs.length} item(ns) desvinculado(s).`, 'Desfazer', doUndo);
};
$('#pasteBtn').onclick = () => { const r = S.sel && row(S.sel); if (r) return pasteAt(pathOf(r), +r.ord || 0); groupChooser('Colar em…').then(k => k && (S.clip.group ? pasteGroup(k) : pasteAt(k.split(KSEP), Infinity))); };

/* ---------- painel do item: extras ---------- */
$('#drawer').addEventListener('click', async e => {
  if (S.dMode !== 'item') return; const r = row(S.sel); if (!r) return;
  if (e.target.closest('[data-split]')) { splitRow(r); return; }
  const lk = e.target.closest('[data-lok]'); if (lk) { await listOk(+lk.dataset.lok, true); return; }
});
async function listOk(i, ok) { const p = Object.assign({}, proj()); p.listDiv = (p.listDiv || []).map((x, k) => k === i ? Object.assign({}, x, { ok }) : x); await saveProj(p, [{ pid: p.id, action: 'VERIFICAÇÃO', details: (ok ? 'conferido: ' : 'reaberto: ') + (p.listDiv[i] || {}).d }]); render(); }

/* ================= verificação: pendentes e resolvidos ================= */
function renderVerif(dw) {
  dw.classList.remove('hidden');
  const al = S.alerts || [], tops = S.built.tops, res = RLVerify.resolved(proj(), S.built);
  const byTop = new Map(); al.forEach(a => byTop.set(a.top, (byTop.get(a.top) || 0) + 1));
  const list = al.filter(a => S.vDisc === 'all' || a.top === S.vDisc);
  let h = `<div class="dhead"><div style="flex:1"><div class="n">${al.length} alerta(s) · ${res.length} resolvido(s)</div><h3>Verificação do orçamento</h3></div>${wideBtn()}<button class="iconbtn" id="vClose" title="Fechar">${ic('x')}</button></div>
  <div style="padding:10px 14px 0;display:flex;gap:8px;flex-wrap:wrap"><div class="minichips" style="margin:0"><span data-vt="p" class="${S.vTab !== 'r' ? 'on' : ''}">Pendentes <b>${al.length}</b></span><span data-vt="r" class="${S.vTab === 'r' ? 'on' : ''}">Resolvidos <b>${res.length}</b></span></div>
  <select id="vDisc" style="flex:1;min-width:180px;font:inherit;border:1px solid #C3CAD0;border-radius:8px;padding:6px 8px;font-weight:600"><option value="all">Todas as disciplinas (${al.length})</option>${tops.map(t => `<option value="${esc(t.key)}" ${S.vDisc === t.key ? 'selected' : ''}>${t.n} ${esc(t.d)} (${byTop.get(t.key) || 0})</option>`).join('')}</select></div><div class="dbody">`;
  if (S.vTab === 'r') {
    h += res.length ? `<div class="sb" style="padding-top:10px">${res.map(a => `<div class="sres"><div class="a"><b>${a.n || '—'}</b><span class="muted">${RLVerify.TYPES[a.k].t}</span><span class="grow"></span><button class="btn sm" data-reopen="${a.li != null ? 'L' + a.li : a.rid + '|' + a.k + (a.just ? '|j' : '')}">Reabrir</button></div><div class="d">${esc((a.d || '').slice(0, 100))}</div><div class="muted" style="font-size:12px">${esc(a.msg)}</div></div>`).join('')}</div>` : '<div class="sb muted" style="padding-top:14px">Nada resolvido ainda.</div>';
  } else {
    if (!list.length) h += `<div class="sb" style="padding-top:14px"><span class="tag ok">${ic('check')}Nenhum alerta${S.vDisc === 'all' ? '' : ' nesta disciplina'}.</span></div>`;
    for (const k of Object.keys(RLVerify.TYPES)) {
      const g = list.filter(a => a.k === k); if (!g.length) continue;
      h += sec('v_' + k, 'alert', RLVerify.TYPES[k].t, `(${g.length})`, g.map(a => `<div class="sres" data-va="${a.rid}"><div class="a"><b>${a.n}</b>${a.comp ? `<span class="muted">${esc(a.comp)}</span>` : ''}${a.k === 'lista' ? `<span class="grow"></span><button class="btn sm" data-lok="${a.li}">Está certo</button>` : ''}</div><div class="d">${esc((a.d || '').slice(0, 110))}</div><div class="muted" style="font-size:12px;margin-top:3px">${esc(a.msg)}</div></div>`).join(''), false);
    }
  }
  dw.innerHTML = h + '</div>';
  $('#vDisc').onchange = e => { S.vDisc = e.target.value; renderVerif(dw); };
}
$('#drawer').addEventListener('click', async e => {
  if (S.dMode !== 'verif') return;
  const vt = e.target.closest('[data-vt]'); if (vt) { S.vTab = vt.dataset.vt; renderVerif($('#drawer')); return; }
  const lk = e.target.closest('[data-lok]'); if (lk) { e.stopPropagation(); await listOk(+lk.dataset.lok, true); return; }
  const ro = e.target.closest('[data-reopen]'); if (ro) {
    const v = ro.dataset.reopen;
    if (v[0] === 'L') { await listOk(+v.slice(1), false); return; }
    const [rid, k, j] = v.split('|'), r = row(+rid); if (!r) return; const nr = snap(r);
    if (j) delete nr.just; else { nr.ack = Object.assign({}, r.ack); delete nr.ack[k]; }
    pushUndo('reabrir alerta', [snap(r)]); await commit([nr], [L(r, 'VERIFICAÇÃO', 'reaberto: ' + RLVerify.TYPES[k].t)]); render(); toast('Alerta reaberto.', 'Desfazer', doUndo);
  }
}, true);

/* ================= base própria: atualizar pelo OrçaFascio ================= */
function pickFiles(accept, multiple) {
  return new Promise(res => { const inp = document.createElement('input'); inp.type = 'file'; inp.accept = accept; inp.multiple = !!multiple; inp.onchange = () => res([...inp.files]); inp.click(); });
}
async function updateBase() {
  const files = await pickFiles('.xlsx,.xlsm', true); if (!files.length) return;
  busy(true, 'Lendo arquivo(s)…'); let P, plan;
  try {
    const list = []; for (const f of files) list.push({ name: f.name, sheets: await RLXlsx.readXlsx(f) });
    P = RLImport.parseCompFiles(list); plan = RLImport.planBase(P.comps, S.base.comps.filter(c => c.b !== 'COTAÇÃO'), S.base.parts);
  } catch (err) { busy(false); logErr(err, 'base própria'); return toast('Não consegui ler: ' + err.message, null, null, 12000); }
  busy(false);
  if (!P.comps.size) return toast('Não encontrei composições próprias nesses arquivos (analítico do OrçaFascio ou composição avulsa).', null, null, 12000);
  const own = S.base.comps.filter(c => c.b !== 'SINAPI' && c.b !== 'COTAÇÃO').length, onlyApp = own - plan.fill.length - plan.update.length - plan.same.length;
  const effect = baseEffect(plan);
  const L2 = (arr, f) => arr.slice(0, 300).map(f).join('') + (arr.length > 300 ? `<div class="muted">… e mais ${arr.length - 300}</div>` : '');
  impShow('Atualizar base própria', `<div class="muted" style="margin-bottom:8px">${P.src.map(s => `${ic('file', 'vertical-align:-3px')} ${esc(s.name)} · ${s.n} composição(ões) · ${s.tipo}`).join('<br>')}</div>
   <div class="note" style="margin:0 0 10px">O OrçaFascio vence: o que estiver diferente é atualizado pelo arquivo. Composições que só existem no app ficam como estão. O Excel não fica guardado no app.</div>
   <div class="kv4"><div class="g"><small>Novas</small><b>${plan.create.length}</b></div><div><small>Completar (sem abertura)</small><b>${plan.fill.length}</b></div><div><small>Alteradas</small><b>${plan.update.length}</b></div><div><small>Iguais</small><b>${plan.same.length}</b></div></div>
   <div class="muted" style="font-size:12px;margin:-4px 0 8px">Só no app (mantidas): ${Math.max(0, onlyApp).toLocaleString('pt-BR')}</div>
   ${plan.create.length ? `<details open><summary><b>Novas (${plan.create.length})</b></summary>${L2(plan.create, x => `<div class="bl"><b>${esc(x.comp.c)}</b> ${esc(x.comp.d.slice(0, 110))} <span class="muted">${esc(x.comp.u)} · ${x.parts.length} itens</span></div>`)}</details>` : ''}
   ${plan.fill.length ? `<details><summary><b>Completar (${plan.fill.length})</b></summary>${L2(plan.fill, x => `<div class="bl"><b>${esc(x.comp.c)}</b> ${esc(x.comp.d.slice(0, 110))} <span class="muted">sem abertura → ${x.parts.length} itens</span></div>`)}</details>` : ''}
   ${plan.update.length ? `<details><summary><b>Alteradas (${plan.update.length})</b></summary>${L2(plan.update, x => `<div class="bl"><b>${esc(x.comp.c)}</b> ${esc(x.comp.d.slice(0, 90))}<div class="muted" style="font-size:12px">${esc(x.what.slice(0, 6).join(' · '))}${x.what.length > 6 ? ' …' : ''}</div></div>`)}</details>` : ''}
   ${effect.length ? `<table class="map" style="margin-top:10px"><tr><td colspan="3" style="font-weight:600">Efeito nos orçamentos</td></tr>${effect.map(e => `<tr><td>${esc(e.name)}</td><td>${e.n} item(ns)</td><td>${e.of ? '<span class="muted">mantém os preços do arquivo do OrçaFascio</span>' : `R$ ${brl(e.a)} → <b>R$ ${brl(e.b)}</b>`}</td></tr>`).join('')}</table>` : ''}
   <div style="display:flex;gap:8px;margin-top:16px;align-items:center"><span class="muted">Uma cópia de segurança é guardada antes.</span><div class="grow"></div><button class="btn" data-ia="cancel">Cancelar</button><button class="btn pri" data-ia="baseGo" ${plan.create.length + plan.fill.length + plan.update.length + (plan.rawFix || []).length ? '' : 'disabled'}>Aplicar ${plan.create.length + plan.fill.length + plan.update.length} mudança(s)${(plan.rawFix || []).length ? ` + código/descrição exatos em ${plan.rawFix.length}` : ''}</button></div>`);
  IA.cancel = impClose;
  IA.baseGo = async () => {
    busy(true, 'Atualizando a base própria…');
    try {
      await S.store.keepBackup('antes de atualizar a base própria');
      applyBasePlan(plan);
      refreshEngine(); await setupSearch(); S.codeIdx = null;
      await commit([], [{ pid: 0, action: 'BASE PRÓPRIA', details: `${P.src.map(s => s.name).join(', ')}: ${plan.create.length} novas, ${plan.fill.length} completadas, ${plan.update.length} atualizadas` }], { base: { comps: S.base.comps, parts: S.base.parts } });
      busy(false); impClose(); renderBases(); toast(`Base própria atualizada: ${plan.create.length} novas · ${plan.fill.length} completadas · ${plan.update.length} atualizadas.`, null, null, 10000);
    } catch (err) { busy(false); logErr(err, 'atualizar base'); toast('Erro: ' + err.message, null, null, 15000); }
  };
}
function applyBasePlan(plan) {
  for (const x of plan.create) { S.base.comps.push(x.comp); S.base.parts[x.comp.id] = x.parts; }
  for (const x of plan.fill) { const c = x.comp; const nc = Object.assign({}, c, { d: x.d || c.d, u: x.u || c.u }); delete nc.of; S.base.comps[S.base.comps.indexOf(c)] = nc; S.base.parts[c.id] = x.parts; }
  for (const x of plan.update) { const c = x.comp; const nc = Object.assign({}, c, { d: x.d, u: x.u, edited: nowIso() }); delete nc.of; S.base.comps[S.base.comps.indexOf(c)] = nc; S.base.parts[c.id] = x.parts; }
  /* 1.0.10: guarda código e descrição exatamente como no OrçaFascio (também nas que não mudaram) */
  for (const x of plan.rawFix || []) { const i = S.base.comps.findIndex(c => c.id === x.comp.id); if (i >= 0) S.base.comps[i] = Object.assign({}, S.base.comps[i], { c0: x.c0, d0: x.d0 }); }
}
function baseEffect(plan) {
  try {
    const touched = new Set(plan.fill.concat(plan.update).map(x => x.comp.c + KSEP + x.comp.b)); if (!touched.size) return [];
    const base2 = { comps: S.base.comps.slice(), parts: Object.assign({}, S.base.parts), sinapi: S.base.sinapi };
    const save = S.base; S.base = base2; applyBasePlan({ create: plan.create, fill: plan.fill, update: plan.update }); const eng2 = new Engine(S.base); S.base = save;
    const out = [];
    for (const p of S.projects) {
      const rs = S.budget.filter(r => r.pid === p.id && !r.del); const n = rs.filter(r => touched.has(r.code + KSEP + r.bank)).length; if (!n) continue;
      const a = S.eng.build(rs, p.bdi, p.gord).total, b = eng2.build(rs, p.bdi, p.gord).total;
      out.push({ name: p.name, n, a, b, of: p.src === 'orcafascio' && Math.abs(a - b) < 0.005 });
    }
    return out;
  } catch (e) { logErr(e, 'efeito base'); return []; }
}

/* ================= SINAPI: arquivo de atualização (kind 'sinapi') ================= */
async function importSinapi(data) {
  const comps = data.comps || {}, ins = data.insumos || {};
  const byCode = new Map(S.base.comps.filter(c => c.b === 'SINAPI').map(c => [c.c, c]));
  let chg = 0, gain = 0, lose = 0, add = 0, insChg = 0;
  for (const [code, v] of Object.entries(comps)) { const c = byCode.get(code), mp = +v[2] || 0; if (!c) { add++; continue; } if (Math.abs((+c.mp || 0) - mp) > 0.004) { chg++; if (!(+c.mp) && mp) gain++; if (+c.mp && !mp) lose++; } }
  for (const [code, v] of Object.entries(ins)) { const o = S.base.sinapi[code]; if (!o || Math.abs((+o[2] || 0) - (+v[2] || 0)) > 0.004) insChg++; }
  const ok = await confirmBox('Atualizar base SINAPI', `<div>Arquivo: <b>${esc(data.ref || '')}</b> <span class="muted">(${esc(data.source || '')})</span></div>
   <div class="kv4" style="margin-top:10px"><div><small>Composições com custo alterado</small><b>${chg}</b></div><div class="g"><small>Ganham custo</small><b>${gain}</b></div><div><small>Novas na base</small><b>${add}</b></div><div><small>Insumos alterados</small><b>${insChg}</b></div></div>
   ${lose ? `<div class="alert">${ic('alert')}<div>${lose} composição(ões) ficam sem custo (hífen na Caixa).</div></div>` : ''}
   <div class="muted" style="margin-top:8px">Só mudam os preços SINAPI. Orçamentos, base própria, vínculos e histórico continuam. Itens do OrçaFascio mantêm os preços do arquivo.</div>`, 'Aplicar');
  if (!ok) return;
  busy(true, 'Atualizando SINAPI…');
  try {
    await S.store.keepBackup('antes de atualizar a SINAPI');
    let nid = S.base.comps.reduce((m, c) => Math.max(m, c.id), 0) + 1;
    S.base.comps = S.base.comps.map(c => { if (c.b !== 'SINAPI') return c; const v = comps[c.c]; return v ? Object.assign({}, c, { mp: +v[2] || 0 }) : c; });
    for (const [code, v] of Object.entries(comps)) if (!byCode.has(code)) S.base.comps.push({ id: nid++, c: code, b: 'SINAPI', d: v[0], u: v[1], mp: +v[2] || 0 });
    for (const [code, v] of Object.entries(ins)) { const o = S.base.sinapi[code]; S.base.sinapi[code] = [v[0], v[1], +v[2] || 0, data.ref || (o && o[3]) || '']; }
    S.info = Object.assign({}, S.info); S.info.counts = Object.assign({}, S.info.counts, { sinapiComps: S.base.comps.filter(c => c.b === 'SINAPI').length, sinapiPrices: Object.keys(S.base.sinapi).length, sinapiRef: data.ref || (S.info.counts || {}).sinapiRef });
    await S.store.saveBaseAll(S.base, S.info);
    refreshEngine(); await setupSearch(); S.codeIdx = null; busy(false); renderDados();
    toast(`SINAPI atualizada: ${chg} composições com custo novo (${gain} ganharam custo), ${add} novas.`, null, null, 12000);
  } catch (err) { busy(false); logErr(err, 'sinapi'); toast('Erro: ' + err.message, null, null, 15000); }
}

/* ================= composição própria: excluir ================= */
async function delComp(c) {
  const used = S.budget.filter(r => !r.del && r.code === c.c && r.bank === c.b), inOther = S.base.comps.filter(x => (S.base.parts[x.id] || []).some(p => p[0] === 'COMP' && p[1] === c.c && p[2] === c.b));
  const byP = new Map(); used.forEach(r => { const p = S.projects.find(x => x.id === r.pid); const n = p ? p.name : '?'; byP.set(n, (byP.get(n) || 0) + 1); });
  const ok = await confirmBox(`Excluir ${esc(c.c)}?`, `<div>${esc(c.d.slice(0, 160))}</div>${used.length ? `<div class="alert" style="margin-top:8px">${ic('alert')}<div>Está em <b>${used.length} item(ns)</b>: ${[...byP].map(([n, k]) => `${esc(n)} (${k})`).join(' · ')}. Esses itens ficam <b>sem vínculo</b> (pendentes), sem sumir do orçamento.</div></div>` : ''}${inOther.length ? `<div class="alert" style="margin-top:6px">${ic('alert')}<div>É usada dentro de ${inOther.length} outra(s) composição(ões) própria(s) (${inOther.slice(0, 4).map(x => esc(x.c)).join(', ')}…), que ficam com custo incompleto.</div></div>` : ''}`, 'Excluir');
  if (!ok) return;
  await S.store.keepBackup('antes de excluir ' + c.c);
  S.base.comps = S.base.comps.filter(x => x.id !== c.id); const oldParts = S.base.parts[c.id]; delete S.base.parts[c.id];
  const rows = used.map(r => Object.assign(snap(r), { code: '', bank: '', d: r.odesc || r.d, warn: '', reason: 'Composição excluída da base' }));
  refreshEngine(); await setupSearch(); S.codeIdx = null; S.usage = null;
  await commit(rows, [{ pid: 0, action: 'COMPOSIÇÃO EXCLUÍDA', details: `${c.c} — ${c.d.slice(0, 90)}` }].concat(rows.map(r => L(r, 'DESVÍNCULO', c.c + ' excluída da base'))), { base: { comps: S.base.comps, parts: S.base.parts } });
  bSel = null; S.ce = null; renderBases(); toast(`${c.c} excluída da base própria.`);
}

/* ================= Dados: vínculos aprendidos, equivalências, cópias ================= */
function renderMaps() {
  const el = $('#mapList'); if (!el) return;
  const q = nrm(($('#mapQ') || {}).value || ''), all = Object.entries(S.mappings).map(([k, cid]) => ({ k, c: S.eng.comps.get(cid) })).filter(x => !q || nrm(x.k + ' ' + (x.c ? x.c.c + ' ' + x.c.d : '')).includes(q));
  S.mapSel = S.mapSel || new Set();
  el.innerHTML = all.length ? all.slice(0, 200).map(x => `<div class="lrow"><input type="checkbox" data-ms="${esc(x.k)}" ${S.mapSel.has(x.k) ? 'checked' : ''}><div class="grow"><div>${memLabel(x.k)}</div><div class="muted" style="font-size:12px">${x.c ? `${esc(x.c.c)} — ${esc(x.c.d.slice(0, 90))}` : '<span class="tag w">composição não existe mais</span>'}</div></div><button class="iconbtn" data-mdel="${esc(x.k)}" title="Excluir">${ic('trash')}</button></div>`).join('') + (all.length > 200 ? `<div class="muted">… ${all.length - 200} a mais — use a busca.</div>` : '') : '<div class="muted">Nenhum vínculo aprendido.</div>';
  $('#mapN').textContent = Object.keys(S.mappings).length.toLocaleString('pt-BR');
}
async function delMaps(keys) {
  if (!keys.length) return; if (keys.length > 10 && !(await confirmBox('Excluir vínculos aprendidos', `Excluir <b>${keys.length}</b> vínculos aprendidos? Os itens já vinculados nos orçamentos não mudam; só a memória para as próximas importações.`, 'Excluir'))) return;
  const old = keys.map(k => [k, S.mappings[k]]); keys.forEach(k => delete S.mappings[k]); await S.store.deleteMappings(keys); S.mapSel = new Set(); renderMaps();
  toast(`${keys.length} vínculo(s) aprendido(s) excluído(s).`, 'Desfazer', async () => { old.forEach(([k, v]) => S.mappings[k] = v); await S.store.save({ mappings: old }); renderMaps(); });
}
function renderEqList() {
  const el = $('#eqList'); if (!el || !S.eq) return;
  el.innerHTML = S.eq.groups.map((g, i) => `<div class="lrow"><input data-eqi="${i}" value="${esc(g.join(' = '))}" class="grow" style="font:inherit;border:1px solid #C3CAD0;border-radius:6px;padding:5px 8px"><button class="iconbtn" data-eqcopy="${i}" title="Copiar">${ic('copy')}</button><button class="iconbtn" data-eqdel="${i}" title="Excluir">${ic('trash')}</button></div>`).join('') || '<div class="muted">Nenhuma equivalência.</div>';
}
async function eqFromList() { const groups = $$('#eqList [data-eqi]').map(i => i.value.split('=').map(x => x.trim()).filter(Boolean)).filter(g => g.length > 1); await saveEquiv(groups); }
document.addEventListener('click', async e => {
  const t = e.target;
  if (t.closest('[data-mdel]')) { await delMaps([t.closest('[data-mdel]').dataset.mdel]); return; }
  if (t.closest('#mapDelSel')) { await delMaps([...(S.mapSel || [])]); return; }
  if (t.closest('#mapSelAll')) { S.mapSel = new Set($$('#mapList [data-ms]').map(x => x.dataset.ms)); renderMaps(); return; }
  if (t.closest('[data-eqdel]')) { const i = +t.closest('[data-eqdel]').dataset.eqdel; const g = S.eq.groups.filter((_, k) => k !== i); await saveEquiv(g); renderEqList(); toast('Equivalência excluída.'); return; }
  if (t.closest('[data-eqcopy]')) { const i = +t.closest('[data-eqcopy]').dataset.eqcopy; await saveEquiv(S.eq.groups.slice(0, i + 1).concat([S.eq.groups[i].slice()], S.eq.groups.slice(i + 1))); renderEqList(); return; }
  if (t.closest('#eqAdd')) { const g = S.eq.groups.concat([['palavra', 'outra']]); S.eq.set(g); renderEqList(); const ins = $$('#eqList [data-eqi]'); const l = ins[ins.length - 1]; l && (l.focus(), l.select()); return; }
  if (t.closest('#eqSave')) { await eqFromList(); renderEqList(); toast('Equivalências salvas.'); return; }
  if (t.closest('#eqReset')) { await saveEquiv(RLSearch.DEFAULT_EQ); renderEqList(); toast('Equivalências voltaram ao padrão.'); return; }
  const bs = t.closest('[data-bksave]'); if (bs) { const bk = (await S.store.backups()).find(x => x.at === bs.dataset.bksave); if (!bk) return; const blob = await RLStore.gzipBlob(bk.data); const f = new File([blob], `RL-Orcamentos-trabalho_copia_${bk.at.slice(0, 16).replace(/[:T]/g, '-')}.rlo`, { type: 'application/octet-stream' }); if (S.dir && await saveToDir(f)) toast('Cópia salva na pasta.'); else { download(f); toast('Cópia salva em Downloads.'); } return; }
  const bd = t.closest('[data-bkdel]'); if (bd) { if (!(await confirmBox('Excluir cópia', `Excluir a cópia de <b>${dmy(bd.dataset.bkdel)}</b>?`, 'Excluir'))) return; await S.store.deleteBackup(bd.dataset.bkdel); renderDados(); return; }
});
document.addEventListener('change', e => { const m = e.target.closest('[data-ms]'); if (m) { S.mapSel = S.mapSel || new Set(); m.checked ? S.mapSel.add(m.dataset.ms) : S.mapSel.delete(m.dataset.ms); } });
document.addEventListener('input', e => { if (e.target.id === 'mapQ') { clearTimeout(S.mapT); S.mapT = setTimeout(renderMaps, 200); } });

/* ================= editor de regras ================= */
function openRules() {
  S.rDisc = S.rDisc || ((S.rules.disc[0] || {}).id); let el = $('#rulesUI');
  if (!el) { el = document.createElement('div'); el.id = 'rulesUI'; document.body.appendChild(el); el.addEventListener('click', rulesClick); el.addEventListener('change', rulesChange); }
  el.classList.add('on'); drawRules();
}
const curDisc = () => S.rules.disc.find(d => d.id === S.rDisc) || S.rules.disc[0];
function drawRules() {
  const el = $('#rulesUI'), D = curDisc(), G = S.rules.geral;
  const inp = (path, v, ph, w) => `<input data-rp="${path}" value="${esc(v == null ? '' : v)}" placeholder="${esc(ph || '')}" style="${w ? 'width:' + w : 'width:100%'}">`;
  const acts = (kind, i) => `<td class="ra"><label title="Ativa"><input type="checkbox" data-ron="${kind}|${i}" ${D[kind][i].on === false ? '' : 'checked'}></label><button class="iconbtn" data-rcopy="${kind}|${i}" title="Copiar">${ic('copy')}</button><button class="iconbtn" data-rdel="${kind}|${i}" title="Excluir">${ic('trash')}</button></td>`;
  el.innerHTML = `<div class="chead"><b>Regras por disciplina</b><select id="rDisc">${S.rules.disc.map(d => `<option value="${d.id}" ${d.id === (D && D.id) ? 'selected' : ''}>${esc(d.nome)}</option>`).join('')}</select>
   <button class="btn sm" data-r="newDisc">${ic('plus')}Nova disciplina</button>${D ? `<button class="btn sm" data-r="copyDisc">${ic('copy')}Copiar disciplina</button><button class="btn sm" data-r="delDisc">${ic('trash')}Excluir disciplina</button>` : ''}<div class="grow"></div>
   <button class="btn sm" data-r="export">Exportar regras</button><button class="btn sm" data-r="import">Importar regras</button><button class="btn sm" data-r="reset">Voltar ao padrão</button><button class="btn pri" data-r="close">${ic('check')}Salvar e fechar</button></div>
  <div class="cbody">${D ? `
   <div class="card"><div class="rrow"><label>Nome ${inp('nome', D.nome, '', '220px')}</label><label>Vale quando a disciplina contém ${inp('match', D.match, 'ex.: INC; INCÊNDIO', '320px')}</label><label><input type="checkbox" data-rflag="on" ${D.on === false ? '' : 'checked'}> Ativa</label></div><div class="muted" style="font-size:12px">Palavras: todas precisam aparecer na descrição do item (medidas como 2.1/2, 1 x 1/2, 25 entram como palavras). Separe listas com ponto e vírgula.</div></div>
   <div class="card"><h3>Conjuntos <span class="muted">(uma composição que absorve peças)</span></h3><table class="rt"><tr><th>Nome</th><th>Composição</th><th>Item que define a quantidade</th><th>Peças absorvidas (palavras; “/2” = proporção, “/auto” = mangueira 15 m→2, 30 m→1)</th><th></th></tr>
    ${D.kits.map((k, i) => `<tr><td>${inp(`kits.${i}.nome`, k.nome)}</td><td>${inp(`kits.${i}.comp`, k.comp, 'COMP …')}</td><td>${inp(`kits.${i}.gatilho`, k.gatilho)}</td><td>${inp(`kits.${i}.pecasTxt`, (k.pecas || []).map(p => p.t + (p.por ? '/' + p.por : '')).join('; '))}</td>${acts('kits', i)}</tr>`).join('')}</table><button class="btn sm" data-radd="kits">${ic('plus')}Novo conjunto</button></div>
   <div class="card"><h3>Grupos <span class="muted">(palavras → composição; junta numa linha)</span></h3><table class="rt"><tr><th>Nome</th><th>Composição</th><th>Todas as palavras</th><th>Alguma destas</th><th>Levar para a rede</th><th></th></tr>
    ${D.grupos.map((g, i) => `<tr><td>${inp(`grupos.${i}.nome`, g.nome)}</td><td>${inp(`grupos.${i}.comp`, g.comp)}</td><td>${inp(`grupos.${i}.todas`, g.todas)}</td><td>${inp(`grupos.${i}.alguma`, g.alguma)}</td><td>${inp(`grupos.${i}.mover`, g.mover, 'opcional')}</td>${acts('grupos', i)}</tr>`).join('')}</table><button class="btn sm" data-radd="grupos">${ic('plus')}Novo grupo</button></div>
   <div class="card"><h3>Dentro de outra composição <span class="muted">(entram desconsiderados, sem somar; o app confere as quantidades)</span></h3><table class="rt"><tr><th>Itens (palavras)</th><th>Ficam dentro de</th><th>Conferir com (palavras)</th><th>Como conferir</th><th></th></tr>
    ${(D.absorve = D.absorve || []).map((a, i) => `<tr><td>${inp(`absorve.${i}.t`, a.t)}</td><td>${inp(`absorve.${i}.dentro`, a.dentro, 'ex.: Split completo (COMP 1733)')}</td><td>${inp(`absorve.${i}.par`, a.par)}</td><td><select data-rp="absorve.${i}.modo"><option value="total" ${a.modo !== 'bloco' ? 'selected' : ''}>Soma da lista toda</option><option value="bloco" ${a.modo === 'bloco' ? 'selected' : ''}>Mesma medida, mesma rede</option></select></td>${acts('absorve', i)}</tr>`).join('')}</table><button class="btn sm" data-radd="absorve">${ic('plus')}Novo</button></div>
   <div class="card"><h3>Vínculos fixos <span class="muted">(${D.fixos.length})</span> <input id="rfQ" placeholder="Procurar" style="font:inherit;font-weight:400;padding:4px 8px;border:1px solid #C3CAD0;border-radius:6px;margin-left:8px" value="${esc(S.rfQ || '')}"></h3><table class="rt"><tr><th>Palavras do item</th><th>Composição</th><th>Ressalva (opcional)</th><th></th></tr>
    ${D.fixos.map((f, i) => ({ f, i })).filter(x => !S.rfQ || nrm(x.f.t + ' ' + x.f.comp).includes(nrm(S.rfQ))).map(({ f, i }) => `<tr><td>${inp(`fixos.${i}.t`, f.t)}</td><td>${inp(`fixos.${i}.comp`, f.comp)}</td><td>${inp(`fixos.${i}.obs`, f.obs)}</td>${acts('fixos', i)}</tr>`).join('')}</table><button class="btn sm" data-radd="fixos">${ic('plus')}Novo vínculo fixo</button></div>` : '<div class="card muted">Nenhuma disciplina. Crie uma.</div>'}
   <div class="card"><h3>Bancos e prefixos <span class="muted">(todas as disciplinas)</span></h3>
    <label class="opt"><input type="checkbox" data-rg="hideNoCost" ${G.hideNoCost !== false ? 'checked' : ''}> SINAPI sem custo em RR (“-”) não aparece nas sugestões</label>
    <label class="opt"><input type="checkbox" data-rg="compLast" ${G.compLast !== false ? 'checked' : ''}> “COMPOSIÇÃO …” só como última opção (amarela, com alerta para trocar por COMP)</label>
    <label class="opt"><input type="checkbox" data-rg="usage" ${G.usage !== false ? 'checked' : ''}> Priorizar as composições que você mais usa</label>
    <label class="opt">Não sugerir prefixos: <input data-rgv="block" value="${esc(G.block || '')}" style="width:360px"></label></div></div>`;
  const q = $('#rfQ'); if (q) q.oninput = () => { S.rfQ = q.value; const pos = q.selectionStart; drawRules(); const n = $('#rfQ'); n.focus(); n.setSelectionRange(pos, pos); };
}
function setDeep(obj, path, v) { const ps = path.split('.'); let o = obj; for (let i = 0; i < ps.length - 1; i++) o = o[ps[i]]; o[ps[ps.length - 1]] = v; }
function rulesChange(e) {
  const t = e.target, D = curDisc();
  if (t.id === 'rDisc') { S.rDisc = t.value; drawRules(); return; }
  if (t.dataset.rp) { const p = t.dataset.rp; if (p.endsWith('.pecasTxt')) { const i = +p.split('.')[1]; D.kits[i].pecas = RR.list(t.value).map(x => { const m = /^(.*?)\s*\/\s*(\S+)$/.exec(x); return m ? { t: m[1], por: m[2] } : { t: x }; }); } else setDeep(D, p, t.value); S.rDirty = true; }
  if (t.dataset.ron) { const [k, i] = t.dataset.ron.split('|'); D[k][+i].on = t.checked; S.rDirty = true; }
  if (t.dataset.rflag) { D.on = t.checked; S.rDirty = true; }
  if (t.dataset.rg) { S.rules.geral[t.dataset.rg] = t.checked; S.rDirty = true; }
  if (t.dataset.rgv) { S.rules.geral[t.dataset.rgv] = t.value; S.rDirty = true; }
}
async function rulesClick(e) {
  const t = e.target, D = curDisc();
  const add = t.closest('[data-radd]'); if (add) { const k = add.dataset.radd; D[k].push(k === 'kits' ? { id: RR.uid('k'), on: true, nome: 'Novo conjunto', comp: '', gatilho: '', pecas: [] } : k === 'grupos' ? { id: RR.uid('g'), on: true, nome: 'Novo grupo', comp: '', todas: '', alguma: '', mover: '' } : k === 'absorve' ? { id: RR.uid('a'), on: true, t: '', dentro: '', par: '', modo: 'total' } : { id: RR.uid('f'), on: true, t: '', comp: '', obs: '' }); if (k === 'fixos') S.rfQ = ''; S.rDirty = true; drawRules(); const ins = $$(`#rulesUI [data-rp^="${k}.${D[k].length - 1}."]`); ins[0] && ins[0].focus(); return; }
  const cp = t.closest('[data-rcopy]'); if (cp) { const [k, i] = cp.dataset.rcopy.split('|'); const c = JSON.parse(JSON.stringify(D[k][+i])); c.id = RR.uid(k[0]); if (c.nome) c.nome += ' (cópia)'; D[k].splice(+i + 1, 0, c); S.rDirty = true; drawRules(); return; }
  const dl = t.closest('[data-rdel]'); if (dl) { const [k, i] = dl.dataset.rdel.split('|'); const old = D[k][+i]; D[k].splice(+i, 1); S.rDirty = true; drawRules(); toast('Regra excluída.', 'Desfazer', () => { D[k].splice(+i, 0, old); drawRules(); }); return; }
  const r = t.closest('[data-r]'); if (!r) return; const a = r.dataset.r;
  if (a === 'close') { await saveRules(); S.rDirty = false; $('#rulesUI').classList.remove('on'); toast('Regras salvas.'); }
  if (a === 'newDisc') { const n = await askText('Nova disciplina', 'Nome (ex.: HIDRÁULICA)', '', 'Criar'); if (!n) return; const d = { id: RR.uid('d'), nome: n.toUpperCase(), match: n.toUpperCase(), on: true, kits: [], grupos: [], absorve: [], fixos: [] }; S.rules.disc.push(d); S.rDisc = d.id; drawRules(); }
  if (a === 'copyDisc') { const c = JSON.parse(JSON.stringify(D)); c.id = RR.uid('d'); c.nome += ' (cópia)'; S.rules.disc.push(c); S.rDisc = c.id; drawRules(); }
  if (a === 'delDisc') { if (!(await confirmBox('Excluir disciplina', `Excluir as regras de <b>${esc(D.nome)}</b>?`, 'Excluir'))) return; const i = S.rules.disc.indexOf(D), old = D; S.rules.disc.splice(i, 1); S.rDisc = (S.rules.disc[0] || {}).id; drawRules(); toast('Disciplina excluída.', 'Desfazer', () => { S.rules.disc.splice(i, 0, old); S.rDisc = old.id; drawRules(); }); }
  if (a === 'reset') { if (!(await confirmBox('Voltar ao padrão', 'Trocar todas as regras pelas do padrão (incêndio Ribeiro Lopes)? As suas alterações se perdem — exporte antes se quiser guardar.', 'Voltar ao padrão'))) return; S.rules = RR.DEFAULT(); S.rDisc = S.rules.disc[0].id; drawRules(); }
  if (a === 'export') { await saveRules(); const blob = await RLStore.gzipBlob({ app: 'RL Orcamentos', kind: 'regras', exportedAt: nowIso(), rules: S.rules }); const f = new File([blob], `RL-Orcamentos-regras_${stamp()}.rlo`, { type: 'application/octet-stream' }); if (S.dir && await saveToDir(f)) toast('Regras salvas na pasta.'); else { download(f); toast('Regras salvas em Downloads.'); } }
  if (a === 'import') { const [f] = await pickFiles('.rlo,application/octet-stream', false); if (!f) return; try { const d = await RLStore.readFile(f); if (d.kind !== 'regras') return toast('Este arquivo não é de regras.'); if (!(await confirmBox('Importar regras', 'Substituir as regras deste aparelho pelas do arquivo? Orçamentos não mudam.', 'Importar'))) return; S.rules = d.rules; S.rDisc = (S.rules.disc[0] || {}).id; await saveRules(); drawRules(); toast('Regras importadas.'); } catch (err) { toast('Não consegui ler: ' + err.message); } }
}

/* 1.0.10: nome “canônico” do pavimento, para juntar nomes diferentes do mesmo pavimento */
function pavCanon(name) {
  const n = nrm(name).replace(/[º°ª.]/g, ' ').replace(/\s+/g, ' ').trim();
  if (/\bterreo\b/.test(n)) return 'T';
  if (/\btec(nico)?\b/.test(n)) return 'TEC';
  if (/\bcobertura\b/.test(n)) return 'COB';
  if (/\bsubsolo\b/.test(n)) { const d = n.match(/\d+/); return 'SS' + (d ? +d[0] : 1); }
  const ord = { primeiro: 1, segundo: 2, terceiro: 3, quarto: 4, quinto: 5, sexto: 6 };
  for (const [w, v] of Object.entries(ord)) if (new RegExp('\\b' + w + '\\b').test(n)) return 'P' + v;
  if (/\b(pav|pavimento|andar)\b/.test(n)) { const d = n.match(/\d+/); if (d) return 'P' + (+d[0]); }
  return null;
}
