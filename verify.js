/* RL Orçamentos — VERIFICAÇÃO DO ORÇAMENTO (regras decididas em 03/12/2026).
   - Quantidade zerada: nunca pode (todo orçamento).
   - Quantidade diferente da lista: só itens vindos de lista; tem que ser exata; aceita com justificativa.
   - Vínculo divergente (material, diâmetro, ângulo, tipo, característica) — aceita "está certo".
   - Unidade diferente item × composição; possível duplicidade; item acima de 30% do total (informativo). */
(function (root) {
  'use strict';
  const E = root.RLEngine || require('./engine.js');
  const TYPES = {
    zero: { t: 'Quantidade zerada', ack: null },
    qtd: { t: 'Quantidade diferente da lista', ack: 'just' },
    div: { t: 'Vínculo divergente', ack: 'ok' },
    und: { t: 'Unidade diferente', ack: 'ok' },
    dup: { t: 'Possível duplicidade', ack: 'ok' },
    peso: { t: 'Item acima de 30% do total', ack: 'ok' },
    compo: { t: 'Usar código COMP', ack: 'ok' },
    kit: { t: 'Conferência de conjunto', ack: 'ok' },
    ress: { t: 'Ressalva de similaridade', ack: 'ok' },
    lista: { t: 'Pavimentos × lista completa', ack: 'ok' }
  };
  function verify(proj, built, engine, warnings) {
    const out = [], fromOF = proj && proj.src === 'orcafascio';
    const items = built.flat.filter(x => x.kind === 'i' && x.status !== E.STATUS.EXCL);
    const total = built.total;
    const top = it => String(it.parent || '').split('\u0001')[0];
    const ack = (r, k) => r.ack && r.ack[k];
    const seen = new Map();
    for (const it of items) {
      const r = it.r, base = { rid: r.id, n: it.n, top: top(it), d: r.d };
      if (!(+r.qty > 0)) out.push(Object.assign({ k: 'zero', msg: 'Quantidade zerada' }, base));
      if (!fromOF && !r.novo && r.oqty != null && +r.oqty > 0 && Math.abs(+r.qty - +r.oqty) > 1e-9 && !r.just)
        out.push(Object.assign({ k: 'qtd', msg: `Quantidade ${fmt(r.qty)} × lista ${fmt(r.oqty)} ${r.u || ''}` }, base));
      if (r.code) {
        const c = engine.comp(r.code, r.bank);
        if (c) {
          const orig = r.odesc || r.d;
          const byRule = (r.mem && r.mem.length) || /^(Regra|Conjunto)/.test(r.reason || '');
          if (orig !== c.d && !byRule && !ack(r, 'div')) { const w = warnings(orig, c.d, (r.grp || []).join(' ')); if (w.length) out.push(Object.assign({ k: 'div', msg: w.join(' · '), comp: c.c }, base)); }
          if (E.unitkey(r.u) !== E.unitkey(c.u) && !ack(r, 'und')) out.push(Object.assign({ k: 'und', msg: `Item em ${r.u} × composição em ${c.u}`, comp: c.c }, base));
        }
        const key = it.parent + '\u0002' + r.code + '\u0002' + r.bank;
        if (seen.has(key)) { if (!ack(r, 'dup')) out.push(Object.assign({ k: 'dup', msg: `Mesma composição ${r.code} também no item ${seen.get(key)}` }, base)); } else seen.set(key, it.n);
      }
      if (r.code && r.bank !== 'SINAPI' && /^COMPOSI[CÇ][AÃ]O\b/i.test(String(r.code).trim()) && !ack(r, 'compo')) out.push(Object.assign({ k: 'compo', msg: `${r.code}: código com nome completo dá erro no OrçaFascio — procure uma versão “COMP”.`, comp: r.code }, base));
      if (r.kitw && r.kitw.length && !ack(r, 'kit')) out.push(Object.assign({ k: 'kit', msg: r.kitw.join(' · ') }, base));
      if (r.ress && !ack(r, 'ress')) out.push(Object.assign({ k: 'ress', msg: r.ress }, base));
      if (total > 0 && it.tot / total > 0.30 && !ack(r, 'peso')) out.push(Object.assign({ k: 'peso', msg: `${(it.tot / total * 100).toFixed(1).replace('.', ',')}% do total` }, base));
    }
    const ld = (proj && proj.listDiv) || [];
    if (ld.length) {
      const first = items[0];
      ld.forEach((x, i) => { if (x.ok) return; const hit = items.find(it => (it.r.odesc || it.r.d) === x.d || (it.r.mem || []).some(m => m.d === x.d)) || first; if (!hit) return;
        out.push({ k: 'lista', li: i, rid: hit.r.id, n: hit.n, top: top(hit), d: x.d, msg: `${x.local ? x.rede + ' (' + x.local + ')' : x.rede}: ${x.d} — pavimentos ${fmt(x.pav)} × lista completa ${fmt(x.comp)} ${x.u}` }); });
    }
    return out;
  }
  /* alertas já resolvidos (para reabrir) */
  function resolved(proj, built) {
    const out = [];
    for (const it of built.flat) {
      if (it.kind !== 'i') continue; const r = it.r;
      for (const k of Object.keys(r.ack || {})) if (r.ack[k] && TYPES[k]) out.push({ k, rid: r.id, n: it.n, d: r.d, msg: 'marcado como certo' });
      if (r.just) out.push({ k: 'qtd', rid: r.id, n: it.n, d: r.d, msg: 'justificativa: ' + r.just, just: true });
    }
    ((proj && proj.listDiv) || []).forEach((x, i) => { if (x.ok) out.push({ k: 'lista', li: i, rid: null, n: '', d: x.d, msg: 'conferido' }); });
    return out;
  }
  const fmt = v => (+v || 0).toLocaleString('pt-BR', { maximumFractionDigits: 4 });
  const api = { verify, resolved, TYPES };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.RLVerify = api;
})(typeof self !== 'undefined' ? self : globalThis);
