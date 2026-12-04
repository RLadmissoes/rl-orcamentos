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
    peso: { t: 'Item acima de 30% do total', ack: 'ok' }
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
          if (orig !== c.d && !ack(r, 'div')) { const w = warnings(orig, c.d); if (w.length) out.push(Object.assign({ k: 'div', msg: w.join(' · '), comp: c.c }, base)); }
          if (E.unitkey(r.u) !== E.unitkey(c.u) && !ack(r, 'und')) out.push(Object.assign({ k: 'und', msg: `Item em ${r.u} × composição em ${c.u}`, comp: c.c }, base));
        }
        const key = it.parent + '\u0002' + r.code + '\u0002' + r.bank;
        if (seen.has(key)) { if (!ack(r, 'dup')) out.push(Object.assign({ k: 'dup', msg: `Mesma composição ${r.code} também no item ${seen.get(key)}` }, base)); } else seen.set(key, it.n);
      }
      if (total > 0 && it.tot / total > 0.30 && !ack(r, 'peso')) out.push(Object.assign({ k: 'peso', msg: `${(it.tot / total * 100).toFixed(1).replace('.', ',')}% do total` }, base));
    }
    return out;
  }
  const fmt = v => (+v || 0).toLocaleString('pt-BR', { maximumFractionDigits: 4 });
  const api = { verify, TYPES };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.RLVerify = api;
})(typeof self !== 'undefined' ? self : globalThis);
