/* RL Orçamentos — MOTOR (cálculo e regras). Não acessa tela nem armazenamento.
   Espelha a lógica do aplicativo do PC (store.py: comp_price / recalc). */
(function (root) {
  'use strict';
  const STATUS = { OK: 'OK', SEM: 'SEM VÍNCULO', REV: 'REVISAR VÍNCULO', CUSTO: 'CUSTO INCOMPLETO', EXCL: 'EXCLUÍDO' };

  // norm() igual ao matching.py: sem acento, minúsculo, só [a-z0-9] separados por espaço
  function norm(s) {
    return (String(s == null ? '' : s).normalize('NFKD').replace(/[^\x00-\x7f]/g, '').toLowerCase().match(/[a-z0-9]+/g) || []).join(' ');
  }
  /* OrçaFascio trunca centavos (não arredonda) */
  const trunc2 = v => Math.trunc(v * 100 + (v >= 0 ? 1e-7 : -1e-7)) / 100;
  /* código normalizado: espaços únicos, maiúsculo; SINAPI sem zeros à esquerda */
  const ckey = (code, bank) => { const c = String(code == null ? '' : code).replace(/\s+/g, ' ').trim().toUpperCase(); return bank === 'SINAPI' && /^\d+$/.test(c) ? String(parseInt(c, 10)) : c; };
  function unitkey(s) { const n = norm(s); return ['un', 'und', 'pc', 'pca', 'unidade'].includes(n) ? 'un' : n; }
  function mapKey(origDesc, unit) { return norm(origDesc) + '|' + unitkey(unit); }

  class Engine {
    /* base = { comps:[{id,c,b,d,u,mp}], parts:{compId:[[kind,code,bank,desc,unit,coef,price]]}, sinapi:{code:[desc,unit,price,ref]} } */
    constructor(base) { this.setBase(base); }
    setBase(base) {
      this.comps = new Map(); this.byKey = new Map();
      this.byNorm = new Map();
      for (const c of base.comps || []) { this.comps.set(c.id, c); this.byKey.set(c.c + '\u0001' + c.b, c); this.byNorm.set(ckey(c.c, c.b) + '\u0001' + c.b, c); }
      this.parts = base.parts || {}; this.sinapi = base.sinapi || {};
      this.cache = new Map();
    }
    clearCache() { this.cache.clear(); }
    comp(code, bank) { return this.byKey.get(String(code) + '\u0001' + bank) || this.byNorm.get(ckey(code, bank) + '\u0001' + bank) || null; }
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

    /* preço de uma linha considerando o modo do orçamento:
       linhas importadas do OrçaFascio guardam o preço do arquivo (fp) e, enquanto o BDI não mudar, o unitário com BDI do arquivo (fpb) */
    line(r, projBdi) {
      const bdi = (r.bdi != null ? +r.bdi : +projBdi || 0);
      let price, status;
      if (r.fp != null && r.pm !== 'base' && r.code) {
        price = +r.fp || 0;
        status = r.excl ? STATUS.EXCL : r.warn ? STATUS.REV : STATUS.OK;
      } else ({ price, status } = this.item(r));
      let pb;
      if (r.fpb != null && r.pm !== 'base' && r.fbdi != null && Math.abs(r.fbdi - bdi) < 1e-9) pb = +r.fpb;
      else pb = r.fround ? trunc2(price * (1 + bdi / 100)) : price * (1 + bdi / 100);
      const ok = status === STATUS.OK;
      const tot = ok ? (r.fround ? trunc2(pb * (+r.qty || 0)) : pb * (+r.qty || 0)) : 0;
      return { price, pb, tot, bdi, status, sem: ok ? (r.fround ? trunc2(price * (+r.qty || 0)) : price * (+r.qty || 0)) : 0 };
    }

    /* árvore com níveis livres: cada linha tem grp = [etapa, subetapa, ...] (linhas antigas: [disc, sub]).
       Ordem dos grupos: proj.gord (ordem do arquivo) ou alfabética; itens por ord. Numeração refeita sempre. */
    build(rows, bdi, gord, egroups) {
      gord = gord || {};
      const root = { key: '', kids: new Map(), items: [], depth: 0 };
      for (const path of (egroups || [])) { /* etapas criadas vazias */
        let node = root, key = '';
        for (let i = 0; i < path.length; i++) { key = key ? key + '\u0001' + path[i] : path[i]; if (!node.kids.has(path[i])) node.kids.set(path[i], { key, d: path[i], kids: new Map(), items: [], depth: i + 1 }); node = node.kids.get(path[i]); }
      }
      for (const r of rows) {
        if (r.del) continue;
        const path = r.grp && r.grp.length ? r.grp : [r.disc || 'MANUAL', r.sub || 'Geral'];
        let node = root, key = '';
        for (let i = 0; i < path.length; i++) {
          key = key ? key + '\u0001' + path[i] : path[i];
          if (!node.kids.has(path[i])) node.kids.set(path[i], { key, d: path[i], kids: new Map(), items: [], depth: i + 1 });
          node = node.kids.get(path[i]);
        }
        node.items.push(r);
      }
      const flat = [], index = new Map();
      let total = 0, totalSem = 0;
      const counts = { all: 0, sem: 0, rev: 0, custo: 0, excl: 0, ok: 0, ed: 0, of: 0, bdi: 0 };
      const ofSet = this.ofSet || new Set();
      const walk = (node, prefix) => {
        const groups = [...node.kids.values()];
        const alpha = groups.slice().sort((a, b) => a.d.localeCompare(b.d, 'pt-BR'));
        const kids = groups.map(g => ({ g, o: gord[g.key] != null ? gord[g.key] : 1e15 + alpha.indexOf(g) }))
          .concat(node.items.map(r => ({ r, o: r.ord != null ? +r.ord : 1e15 + r.id })))
          .sort((a, b) => (a.o - b.o) || ((a.r ? a.r.id : 0) - (b.r ? b.r.id : 0)));
        let tot = 0, pend = 0, n = 0;
        kids.forEach((k, i) => {
          const num = prefix ? prefix + '.' + (i + 1) : String(i + 1);
          if (k.g) {
            const gi = { kind: 'g', key: k.g.key, d: k.g.d, depth: k.g.depth, n: num, total: 0, pend: 0, nItems: 0 };
            flat.push(gi); index.set(k.g.key, gi);
            const res = walk(k.g, num); gi.total = res.tot; gi.pend = res.pend; gi.nItems = res.n;
            tot += res.tot; pend += res.pend; n += res.n;
          } else {
            const r = k.r, L = this.line(r, bdi);
            const it = { kind: 'i', r, n: num, depth: node.depth + 1, parent: node.key, price: L.price, pb: L.pb, tot: L.tot, sem: L.sem, bdi: L.bdi, status: L.status, of: ofSet.has(r.code + '\u0001' + r.bank) };
            flat.push(it); index.set(r.id, it);
            tot += L.tot; n++;
            total += L.tot; totalSem += L.sem;
            counts.all++;
            if (L.status === STATUS.SEM) counts.sem++; else if (L.status === STATUS.REV) counts.rev++;
            else if (L.status === STATUS.CUSTO) counts.custo++; else if (L.status === STATUS.EXCL) counts.excl++; else counts.ok++;
            if (r.ed) counts.ed++; if (it.of && L.status !== STATUS.EXCL) counts.of++; if (r.bdi != null) counts.bdi++;
            if (L.status !== STATUS.OK && L.status !== STATUS.EXCL && L.status !== STATUS.CUSTO) pend++;
          }
        });
        return { tot, pend, n };
      };
      walk(root, '');
      const tops = flat.filter(x => x.kind === 'g' && x.depth === 1);
      const maxDepth = flat.reduce((m, x) => x.kind === 'g' ? Math.max(m, x.depth) : m, 0);
      return { flat, index, tops, maxDepth, total, totalSem, counts };
    }
    /* composições criadas a partir do OrçaFascio que ainda não têm abertura */
    setOf(list) { this.ofSet = new Set(list || []); }
  }

  const api = { Engine, STATUS, norm, unitkey, mapKey };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.RLEngine = api;
})(typeof self !== 'undefined' ? self : globalThis);
