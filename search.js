/* RL Orçamentos — BUSCA POR PONTOS + EQUIVALÊNCIAS.
   Não exige todas as palavras: cada palavra que bate soma pontos. O nome da peça pesa mais que tudo,
   material pesa bastante, medidas/ângulo ajudam (com equivalência polegada ↔ mm ↔ DN) e nunca vencem o nome. */
(function (root) {
  'use strict';
  const nrm = s => String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const INCH = { '1/2': '15', '3/4': '20', '1': '25', '1 1/4': '32', '1 1/2': '40', '2': '50', '2 1/2': '65', '3': '80', '4': '100', '5': '125', '6': '150', '3/8': '10', '1/4': '8' };
  const MM2IN = Object.fromEntries(Object.entries(INCH).map(([k, v]) => [v, k]));
  const ABR = { adapt: 'adaptador', sold: 'soldavel', c: 'com', p: 'para', cx: 'caixa', registr: 'registro', reg: 'registro', galv: 'galvanizado', tub: 'tubo', fg: 'galvanizado', pc: '', pca: '', und: '', un: '' };
  const STOP = new Set(['de', 'da', 'do', 'das', 'dos', 'em', 'e', 'a', 'o', 'x', 'mm', 'com', 'para', 'tipo', 'duplo', 'simples', 'classe', 'fornecimento', 'instalacao', 'instalado', 'af', 'ou', 'no', 'na', 'pol']);
  const MATERIALS = ['pvc', 'ppr', 'cpvc', 'pead', 'pex', 'cobre', 'galvanizado', 'latao', 'bronze', 'inox', 'aco', 'ferro'];
  /* equivalências padrão: grupos de palavras que valem como a mesma coisa */
  const DEFAULT_EQ = [
    ['joelho', 'cotovelo'], ['bucha', 'luva'], ['niple', 'nipel'], ['te', 'tee'], ['maleavel', 'galvanizado'],
    ['adaptador', 'conector'], ['caixa', 'cx']
  ];
  const plural = w => (w.length > 4 && w.endsWith('s') && !/(ss|is|us)$/.test(w) ? w.slice(0, -1) : w);

  class Equiv {
    constructor(groups) { this.set(groups || DEFAULT_EQ); }
    set(groups) { this.groups = groups.map(g => g.map(w => nrm(w).trim()).filter(Boolean)).filter(g => g.length > 1); this.map = new Map(); this.groups.forEach((g, i) => g.forEach(w => { if (!this.map.has(w)) this.map.set(w, new Set()); this.map.get(w).add(i); })); }
    canon(w) { const ids = this.map.get(w); return ids ? this.groups[Math.min(...ids)][0] : w; }
    same(a, b) { a = nrm(a); b = nrm(b); if (a === b) return true; const x = this.map.get(a), y = this.map.get(b); return !!(x && y && [...x].some(i => y.has(i))); }
    toText() { return this.groups.map(g => g.join(' = ')).join('\n'); }
    static parse(text) { return String(text || '').split(/\n+/).map(l => l.split(/[=,;]/).map(s => s.trim()).filter(Boolean)).filter(g => g.length > 1); }
  }

  /* fichas (tokens) de uma descrição: palavras canônicas + medidas (_mm, _in) + ângulos (_g) */
  function fichas(s, eq) {
    const t = nrm(s).replace(/(\d)\.(\d\/\d)/g, '$1 $2');
    const set = new Set();
    for (let w of t.match(/[a-z]+/g) || []) { w = ABR[w] !== undefined ? ABR[w] : w; if (!w) continue; w = plural(w); if (STOP.has(w)) continue; set.add(eq ? eq.canon(w) : w); }
    for (const m of t.matchAll(/(\d+)\s*mm\b/g)) set.add(m[1] + '_mm');
    for (const m of t.matchAll(/\bdn\s*(\d+)/g)) set.add(m[1] + '_mm');
    for (const m of t.matchAll(/(?<![\d\/])((?:\d+ )?\d+\/\d+|\d+)\s*(?:"|”|''|pol)/g)) set.add(m[1].trim() + '_in');
    for (const m of t.matchAll(/\b(45|90|180)\s*(?:°|º|graus)/g)) set.add(m[1] + '_g');
    for (const m of t.matchAll(/\b(?:joelho|cotovelo|curva|te|tee)\s+(45|90)\b/g)) set.add(m[1] + '_g');
    for (const w of [...set]) { if (w.endsWith('_in')) { const k = w.slice(0, -3); if (INCH[k]) set.add(INCH[k] + '_mm'); } if (w.endsWith('_mm')) { const k = MM2IN[w.slice(0, -3)]; if (k) set.add(k + '_in'); } }
    return set;
  }
  /* consulta: o que procurar e quanto vale cada coisa */
  function consulta(desc, eq) {
    const s = String(desc || ''); const parts = s.split(/\s+—\s+/).filter(x => x.trim());
    const cat = parts.length >= 3 ? parts[0] : ''; const name = parts.length >= 3 ? parts[1] : (parts.length === 2 ? parts[0] : s);
    const rest = parts.length >= 3 ? parts.slice(2).join(' ') : (parts.length === 2 ? parts[1] : '');
    const all = fichas(s, eq), catF = fichas(cat, eq), nameWords = [...fichas(name, eq)].filter(w => !w.includes('_'));
    const W = new Map();
    for (const f of all) {
      if (f.endsWith('_g')) W.set(f, 3); else if (f.includes('_')) W.set(f, 2);
      else if (MATERIALS.includes(f) || (eq && MATERIALS.some(m => eq.canon(m) === f))) W.set(f, 4);
      else if (catF.has(f) && !nameWords.includes(f)) W.set(f, 0.5); else W.set(f, f.length > 3 ? 2 : 1);
    }
    if (nameWords.length) { W.set(nameWords[0], 8); nameWords.slice(1, 3).forEach(w => { if ((W.get(w) || 0) < 3) W.set(w, 3); }); }
    // medidas que vieram do texto (todas as variantes equivalentes valem a mesma ficha uma vez só)
    return { W, name: nameWords[0] || '', words: [...W.keys()] };
  }

  class Searcher {
    constructor(comps, eq) { this.eq = eq || new Equiv(); this.build(comps); }
    build(comps) {
      this.comps = comps; this.byId = new Map(); this.inv = new Map();
      for (const c of comps) { this.byId.set(c.id, c); for (const f of fichas(c.d, this.eq)) { if (!this.inv.has(f)) this.inv.set(f, []); this.inv.get(f).push(c.id); } for (const f of fichas(c.c, null)) { if (!this.inv.has(f)) this.inv.set(f, []); this.inv.get(f).push(c.id); } }
    }
    setEquiv(eq) { this.eq = eq; this.build(this.comps); }
    /* busca: texto livre ou descrição do item; opts: {bank, limit, exclude:Set(palavras removidas), ctx:'agua fria'...} */
    search(text, opts = {}) {
      const q = consulta(text, this.eq); const W = q.W; (opts.exclude || []).forEach(w => W.delete(w));
      // código digitado direto
      const codeHits = String(text).trim().length >= 3 ? this.comps.filter(c => nrm(c.c) === nrm(String(text).trim())) : [];
      const sc = new Map(), hit = new Map();
      // medidas equivalentes contam uma vez por grupo (25_mm e 1_in são a mesma medida)
      const groupOf = f => { if (f.endsWith('_in')) { const k = f.slice(0, -3); return INCH[k] ? INCH[k] + '_mm' : f; } return f; };
      for (const [f, w] of W) for (const id of this.inv.get(f) || []) {
        const g = groupOf(f), key = id + '|' + g; if (hit.has(key)) continue; hit.set(key, 1);
        sc.set(id, (sc.get(id) || 0) + w);
      }
      const ctx = nrm(opts.ctx || '');
      const boost = c => { const d = nrm(c.d); let b = 0;
        if (/agua fria/.test(ctx)) { if (/ramal|prumada/.test(d)) b += 1.5; if (/dreno de ar|esgoto/.test(d)) b -= 2; }
        if (/alimentacao|recalque/.test(ctx)) { if (/reservacao|recalque|alimentacao/.test(d)) b += 1.5; }
        if (/esgoto/.test(ctx) && /esgoto/.test(d)) b += 1.5; if (/pluvial/.test(ctx) && /pluvial/.test(d)) b += 1.5;
        if (/incendio|hidrante|preventivo/.test(ctx) && /incendio|hidrante/.test(d)) b += 1.5;
        return b; };
      const total = [...W.values()].reduce((a, b) => a + b, 0) || 1;
      let res = [...sc].map(([id, s]) => { const c = this.byId.get(id); return { c, s: s + boost(c) }; });
      if (opts.bank && opts.bank !== 'all') res = res.filter(x => x.c.b === opts.bank);
      res.sort((a, b) => (b.s - a.s) || ((a.c.b !== 'SINAPI') - (b.c.b !== 'SINAPI')) || (a.c.d.length - b.c.d.length));
      const counts = { SINAPI: 0, 'PRÓPRIO': 0, 'COTAÇÃO': 0 }; for (const [id] of sc) { const b = this.byId.get(id).b; counts[b === 'SINAPI' ? 'SINAPI' : b === 'COTAÇÃO' ? 'COTAÇÃO' : 'PRÓPRIO']++; }
      const out = codeHits.map(c => ({ c, s: 999, pct: 100 })).concat(res.slice(0, opts.limit || 60).map(x => ({ c: x.c, s: x.s, pct: Math.max(1, Math.min(99, Math.round(100 * x.s / total))) })));
      return { res: out, counts, words: [...W.keys()].filter(w => !w.includes('_')), measures: [...W.keys()].filter(w => w.includes('_') && !w.endsWith('_in')), q };
    }
  }
  /* rótulo legível de uma ficha */
  const label = f => f.endsWith('_mm') ? f.replace('_mm', ' mm') : f.endsWith('_in') ? f.replace('_in', '"') : f.endsWith('_g') ? f.replace('_g', '°') : f.startsWith('eq') ? f : f;

  const api = { Searcher, Equiv, DEFAULT_EQ, fichas, consulta, label, nrm };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.RLSearch = api;
})(typeof self !== 'undefined' ? self : globalThis);
