/* RL Orçamentos — MOTOR (cálculo e regras). Não acessa tela nem armazenamento.
   Espelha a lógica do aplicativo do PC (store.py: comp_price / recalc). */
(function (root) {
  'use strict';
  const STATUS = { OK: 'OK', SEM: 'SEM VÍNCULO', REV: 'REVISAR VÍNCULO', CUSTO: 'CUSTO INCOMPLETO', EXCL: 'EXCLUÍDO' };

  // norm() igual ao matching.py: sem acento, minúsculo, só [a-z0-9] separados por espaço
  function norm(s) {
    return (String(s == null ? '' : s).normalize('NFKD').replace(/[^\x00-\x7f]/g, '').toLowerCase().match(/[a-z0-9]+/g) || []).join(' ');
  }
  function unitkey(s) { const n = norm(s); return ['un', 'und', 'pc', 'pca', 'unidade'].includes(n) ? 'un' : n; }
  function mapKey(origDesc, unit) { return norm(origDesc) + '|' + unitkey(unit); }

  class Engine {
    /* base = { comps:[{id,c,b,d,u,mp}], parts:{compId:[[kind,code,bank,desc,unit,coef,price]]}, sinapi:{code:[desc,unit,price,ref]} } */
    constructor(base) { this.setBase(base); }
    setBase(base) {
      this.comps = new Map(); this.byKey = new Map();
      for (const c of base.comps || []) { this.comps.set(c.id, c); this.byKey.set(c.c + '\u0001' + c.b, c); }
      this.parts = base.parts || {}; this.sinapi = base.sinapi || {};
      this.cache = new Map();
    }
    clearCache() { this.cache.clear(); }
    comp(code, bank) { return this.byKey.get(String(code) + '\u0001' + bank) || null; }
    sinapiPrice(code) { const s = this.sinapi[code]; return s ? (+s[2] || 0) : 0; }

    /* custo unitário de uma composição: [preço, faltaPreço] */
    compPrice(id, seen) {
      if (!seen && this.cache.has(id)) return this.cache.get(id);
      seen = seen || new Set();
      if (seen.has(id)) return [0, true];
      seen.add(id);
      const c = this.comps.get(id);
      let out;
      if (!c) out = [0, true];
      else if (c.b === 'SINAPI') out = [+c.mp || 0, !(+c.mp)];
      else {
        const rows = this.parts[id];
        if (!rows || !rows.length) out = [+c.mp || 0, !(+c.mp)];
        else {
          let total = 0, missing = false;
          for (const [kind, code, bank, , , coef, uprice] of rows) {
            let price;
            if (kind === 'COMP') {
              const aux = this.comp(code, bank);
              if (aux) { const [p, bad] = this.compPrice(aux.id, new Set(seen)); price = p; missing = missing || bad; }
              else { price = 0; missing = true; }
            } else if (bank === 'SINAPI') { price = this.sinapiPrice(code); missing = missing || !price; }
            else { price = +uprice || 0; missing = missing || !price; }
            total += (+coef || 0) * price;
          }
          out = [total, missing];
        }
      }
      if (seen.size === 1) this.cache.set(id, out);
      return out;
    }

    /* abertura analítica com preço de cada parte */
    analytic(id) {
      const rows = this.parts[id] || [];
      return rows.map(([kind, code, bank, desc, unit, coef, uprice]) => {
        let price, missing;
        if (kind === 'COMP') { const aux = this.comp(code, bank); [price, missing] = aux ? this.compPrice(aux.id) : [0, true]; }
        else if (bank === 'SINAPI') { price = this.sinapiPrice(code); missing = !price; }
        else { price = +uprice || 0; missing = !price; }
        return { kind, code, bank, desc, unit, coef: +coef || 0, price, missing, sub: (+coef || 0) * price };
      });
    }

    /* preço e situação de uma linha do orçamento (igual ao recalc do PC) */
    item(r) {
      let price = 0, bad = true;
      if (r.code) {
        const c = this.comp(r.code, r.bank);
        if (c) [price, bad] = this.compPrice(c.id);
        else if (r.bank === 'SINAPI') { price = this.sinapiPrice(r.code); bad = !price; }
        else { price = +r.up || 0; bad = !price; }
      } else { price = +r.up || 0; bad = !price; }
      const status = r.excl ? STATUS.EXCL : !r.code ? STATUS.SEM : r.warn ? STATUS.REV : bad ? STATUS.CUSTO : STATUS.OK;
      return { price: r.code ? price : 0, status };
    }

    /* monta a árvore etapa > subetapa > item, numera e totaliza */
    build(rows, bdi) {
      const f = 1 + (+bdi || 0) / 100;
      const live = rows.filter(r => !r.del);
      const groups = new Map();
      for (const r of live) {
        const d = r.disc || 'MANUAL', n = r.sub || 'Geral';
        if (!groups.has(d)) groups.set(d, new Map());
        const g = groups.get(d); if (!g.has(n)) g.set(n, []);
        g.get(n).push(r);
      }
      const dNames = [...groups.keys()].sort((a, b) => a.localeCompare(b, 'pt-BR'));
      const tree = []; let total = 0, totalSem = 0;
      const counts = { all: 0, sem: 0, rev: 0, custo: 0, excl: 0, ok: 0, ed: 0 };
      dNames.forEach((d, i) => {
        const g = groups.get(d);
        const sNames = [...g.keys()].sort((a, b) => a.localeCompare(b, 'pt-BR'));
        const et = { kind: 1, key: d, n: String(i + 1), d, total: 0, pend: 0, subs: [] };
        sNames.forEach((s, j) => {
          const st = { kind: 2, key: d + '\u0001' + s, disc: d, n: `${i + 1}.${j + 1}`, d: s, total: 0, pend: 0, items: [] };
          const items = g.get(s).slice().sort((a, b) => (a.ord - b.ord) || (a.id - b.id));
          items.forEach((r, k) => {
            const { price, status } = this.item(r);
            const pb = price * f, ok = status === STATUS.OK;
            const tot = ok ? pb * (+r.qty || 0) : 0;
            const it = { kind: 3, r, n: `${i + 1}.${j + 1}.${k + 1}`, price, pb, tot, status };
            st.items.push(it); st.total += tot;
            if (ok) { total += tot; totalSem += price * (+r.qty || 0); }
            counts.all++;
            if (status === STATUS.SEM) counts.sem++; else if (status === STATUS.REV) counts.rev++;
            else if (status === STATUS.CUSTO) counts.custo++; else if (status === STATUS.EXCL) counts.excl++; else counts.ok++;
            if (r.ed) counts.ed++;
            if (status !== STATUS.OK && status !== STATUS.EXCL) st.pend++;
          });
          et.total += st.total; et.pend += st.pend; et.subs.push(st);
        });
        tree.push(et);
      });
      return { tree, total, totalSem, counts };
    }
  }

  const api = { Engine, STATUS, norm, unitkey, mapKey };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.RLEngine = api;
})(typeof self !== 'undefined' ? self : this);
