/* RL Orçamentos — SUGESTÃO DE COMPOSIÇÕES. Porta fiel do matching.py do aplicativo do PC
   (tipo de peça, diâmetros, ângulo, material, atributos) + pontuação por palavras em comum. */
(function (root) {
  'use strict';
  const E = root.RLEngine || (typeof require !== 'undefined' ? require('./engine.js') : null);
  const norm = E.norm, unitkey = E.unitkey;
  const memo = (f) => { const m = new Map(); return s => { s = String(s == null ? '' : s); if (m.has(s)) return m.get(s); const v = f(s); if (m.size > 200000) m.clear(); m.set(s, v); return v; }; };
  const words = n => n ? n.split(' ') : [];
  const all = (re, s, g = 1) => [...s.matchAll(re)].map(m => m[g]);
  const setEq = (a, b) => a.size === b.size && [...a].every(x => b.has(x));

  const TYP1 = ['joelho', 'luva', 'curva', 'registro', 'adaptador', 'bucha', 'tubo', 'bomba', 'valvula', 'ralo', 'sifao', 'torneira', 'te'];
  const sig1 = s => {
    const n = norm(s), raw = s.toLowerCase(), ws = words(n);
    let typ = TYP1.find(t => new RegExp('\\b' + t + '\\b').test(n)) || null;
    if (!typ && ws.includes('adapt')) typ = 'adaptador';
    const dims = new Set(all(/\b(?:dn\s*)?(\d+)\s*mm\b/g, n)); all(/\b(\d+)\s*x\s*\d+\s*mm/g, n).forEach(d => dims.add(d));
    const angle = all(/\b(45|90)\s*(?:°|graus|sold|curta|longa|[-,])/g, raw)[0] || null;
    const material = ['cpvc', 'ppr', 'pvc', 'cobre', 'galvanizado'].find(t => ws.includes(t)) || null;
    return [typ, dims, angle, material];
  };
  const TYP2 = /\b(juncao|joelho|luva|curva|registro|adaptador|bucha|tubo|bomba|valvula|ralo|sifao|torneira|te|montante|dreno|calha|caixa|anel)\b/g;
  const sig2 = s => {
    const n = norm(s), raw = s.toLowerCase(); let [typ, dims, angle, material] = sig1(s);
    const types = all(TYP2, n); if (types.length) typ = types[0];
    const ds = new Set(dims); for (const m of raw.matchAll(/\b(\d+)\s*(?:mm\s*)?[-x×]\s*(\d+)\s*mm\b/g)) { ds.add(m[1]); ds.add(m[2]); }
    const angles = all(/\b(45|90)\s*(?:[°º]|graus)/g, raw); if (angles.length) angle = angles[0];
    return [typ, ds, angle, material];
  };
  const INCH = { '1/2': '15', '3/4': '20', '1': '25', '1 1/4': '32', '1 1/2': '40', '2': '50', '2 1/2': '65', '3': '80', '4': '100', '5': '125', '6': '150' };
  const FAM = [['acionador_bomba', /acionador.*bomba/], ['acionador_manual', /acionador manual|botoeira.*alarme/], ['central_alarme', /central.*(?:alarme|deteccao)/], ['avisador', /avisador|sirene/], ['luminaria_emergencia', /luminaria.*emergencia|autonoma.*led/], ['extintor', /extintor/], ['placa', /placa.*(?:fotoluminescente|sinalizacao)/], ['reservatorio', /reservatorio/], ['vaso_expansao', /vaso de expansao/], ['quadro_bomba', /quadro.*(?:comando|bomba)/], ['abrigo', /abrigo.*hidrante/], ['mangueira', /mangueira/], ['esguicho', /esguicho/]];
  const signature = memo(s => {
    const n = norm(s); let [t, d, a, m] = sig2(s); const raw = s.toLowerCase(); const ds = new Set(d);
    /* tipo da peça: na lista do QiBuilder o 1º trecho é a categoria (ex.: "PVC soldável azul c/ bucha latão — Joelho 90…"),
       e "com bucha de latão" é característica, não o tipo */
    const segs = String(s).split(' — '), core = segs.length >= 3 ? segs.slice(1).join(' ') : String(s);
    const nc = norm(core).replace(/\b(?:c|com)\s+bucha(?:\s+de)?(?:\s+(?:latao|metalica|bronze))?\b/g, ' ');
    const tys = all(TYP2, nc); if (tys.length) t = tys[0];
    if (/\bcotovelo\b/.test(nc)) t = 'joelho';
    if (/\badapt\b/.test(n) && t === 'registro') t = 'adaptador';
    for (const [f, re] of FAM) if (re.test(n)) { t = f; break; }
    if (t === 'joelho' && !a) { const z = /\b(?:joelho|cotovelo)\s+(45|90)\b/.exec(n); a = z ? z[1] : null; }
    if (n.includes('ferro maleavel')) m = 'ferro_maleavel'; else if (/aco galvanizado|ferro galvanizado/.test(n)) m = 'galvanizado';
    if (!['pvc', 'cpvc', 'ppr'].includes(m) && ['joelho', 'luva', 'curva', 'registro', 'adaptador', 'bucha', 'tubo', 'valvula', 'te', 'esguicho', 'mangueira'].includes(t)) {
      for (const v of all(/(?<![\d/])((?:\d+[ .-]+)?\d+\/\d+|\d+)\s*(?:["”″]|pol(?:egadas?)?\b)/g, raw)) { const k = v.trim().replace(/[. -]+/g, ' '); if (INCH[k]) ds.add(INCH[k]); }
      all(/\bdn\s*(\d+)\b/g, n).forEach(x => ds.add(x));
    }
    return [t, ds, a, m];
  });
  const ATTR_P = [['massa', /(\d+(?:[.,]\d+)?)\s*kg\b/], ['capacidade', /(\d+(?:[.,]\d+)?)\s*(?:litros|l)\b/], ['lumens', /(\d+)\s*(?:lumens|lm)\b/], ['leds', /(\d+)\s*led/], ['potencia', /(\d+(?:[.,]\d+)?)\s*(?:cv|hp)\b/]];
  const ATTR_W = [['valvula', ['retencao', 'esfera', 'borboleta']], ['registro', ['gaveta', 'pressao', 'esfera']], ['orientacao', ['vertical', 'horizontal']], ['extintor', ['abc', 'bc', 'co2', 'agua']], ['material', ['polietileno', 'ferro maleavel', 'aco galvanizado']], ['conexao', ['soldavel', 'roscavel', 'flangeado']]];
  const attributes = memo(s => {
    const n = norm(s), raw = s.toLowerCase(), t = signature(s)[0], out = {};
    for (const [k, re] of ATTR_P) { const z = re.exec(raw); if (z) out[k] = z[1].replace(',', '.'); }
    for (const [k, ws] of ATTR_W) { if (['valvula', 'registro', 'extintor'].includes(k) && t !== k) continue; for (const w of ws) if (new RegExp('\\b' + w + '\\b').test(n)) { out[k] = w; break; } }
    return out;
  });
  const sorted = s => [...s].sort();
  let EQ = null; const MATN = { ferro_maleavel: 'maleavel' };
  const same = (a, b) => !!(EQ && EQ.same(MATN[a] || a, MATN[b] || b));
  function setEquiv(eq) { EQ = eq; }
  /* 1.0.7: no QiBuilder a rede pluvial usa “PVC esgoto”; se o item está numa rede/etapa pluvial, “esgoto” vale como pluvial */
  const nz = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  function ctxFix(text, ctx) { text = String(text || ''); return ctx && nz(ctx).includes('pluvia') ? text.replace(/esgoto/gi, 'pluvial') : text; }
  function warnings(a, b, ctx) {
    a = ctxFix(a, ctx); b = String(b || '');
    const x = signature(a), y = signature(b), out = [];
    for (const [i, label] of [[0, 'Tipo'], [2, 'Ângulo'], [3, 'Material']]) if (x[i] && y[i] && x[i] !== y[i] && !(i !== 2 && same(x[i], y[i]))) out.push(`${label}: ${x[i]} × ${y[i]}`);
    if (x[1].size && y[1].size && !setEq(x[1], y[1])) out.push('Diâmetro: ' + sorted(x[1]).join(', ') + ' × ' + sorted(y[1]).join(', ') + ' mm');
    const na = norm(a), nb = norm(b);
    const opp = { soldavel: 'roscavel', roscavel: 'soldavel', esgoto: 'agua fria', 'agua fria': 'esgoto' };
    for (const w of ['soldavel', 'roscavel', 'esgoto', 'agua fria']) if (na.includes(w) && nb.includes(opp[w]) && !nb.includes(w)) out.push('Conexão/aplicação: ' + w + ' × ' + opp[w]);
    if (na.includes('esgoto') && ['reservacao', 'agua fria', 'agua pluvial'].some(w => nb.includes(w)) && !nb.includes('esgoto')) out.push('Aplicação incompatível com esgoto');
    if (na.includes('pluvial') && nb.includes('esgoto') && !nb.includes('pluvial')) out.push('Aplicação incompatível com pluvial');
    for (const mk of ['luva de correr', 'juncao simples', 'serie reforcada', 'corrugado', 'perfurado']) if (na.includes(mk) && !nb.includes(mk)) out.push('Característica ausente: ' + mk);
    if (/\bbucha (?:de )?latao\b/.test(na) && /\b(joelho|te|luva)\b/.test(nb) && !/\bbucha\b/.test(nb)) out.push('Característica ausente: bucha de latão');
    if (na.includes('esgoto') && ['prumada de agua', 'dreno de ar condicionado', 'alambrado', 'dreno subsuperficial'].some(t => nb.includes(t))) out.push('Aplicação incompatível');
    if (na.includes('galvanizado') && nb.includes('alambrado')) out.push('Aplicação incompatível');
    const xa = attributes(a), ya = attributes(b);
    for (const k in xa) if (k in ya && ya[k] !== xa[k] && !same(String(xa[k]).split(' ').pop(), String(ya[k]).split(' ').pop())) out.push(`${k}: ${xa[k]} × ${ya[k]}`);
    return [...new Set(out)];
  }

  const STOP = new Set(['de', 'da', 'do', 'das', 'dos', 'em', 'com', 'para', 'e', 'a', 'o', 'tipo', 'x', 'mm', 'pc', 'pca', 'und', 'un', 'fornecimento', 'instalacao', 'inclusive', 'af']);
  class Suggester {
    constructor(comps) {
      this.comps = comps; this.byType = new Map(); this.tok = new Map(); this.inv = new Map();
      for (const c of comps) {
        const t = signature(c.d)[0]; if (!this.byType.has(t)) this.byType.set(t, []); this.byType.get(t).push(c);
        const ws = new Set(words(norm(c.d))); this.tok.set(c.id, ws);
        for (const w of ws) if (w.length > 2 && !/^\d+$/.test(w)) { if (!this.inv.has(w)) this.inv.set(w, []); this.inv.get(w).push(c.id); }
      }
      this.byId = new Map(comps.map(c => [c.id, c]));
    }
    strict(desc, unit) {
      const x = signature(desc); if (!x[0]) return [];
      const tokens = new Set(words(norm(desc))), at = attributes(desc), res = [];
      const types = [...this.byType.keys()].filter(t => t === x[0] || (t && same(t, x[0])));
      for (const r of types.flatMap(t => this.byType.get(t) || [])) {
        const y = signature(r.d);
        if (x[1].size && !setEq(x[1], y[1])) continue;
        if ([2, 3].some(i => x[i] && y[i] && x[i] !== y[i] && !(i === 3 && same(x[i], y[i])))) continue;
        if (warnings(desc, r.d).length) continue;
        if (unit && unitkey(unit) !== unitkey(r.u)) continue;
        const bt = attributes(r.d);
        if (Object.entries(at).some(([k, v]) => ['massa', 'capacidade', 'lumens', 'leds', 'potencia', 'valvula', 'registro', 'extintor', 'orientacao'].includes(k) && bt[k] !== v)) continue;
        if (['tubo', 'joelho', 'luva', 'curva', 'te', 'adaptador', 'bucha', 'registro', 'valvula'].includes(x[0]) && !x[1].size) continue;
        let score = [...tokens].filter(w => this.tok.get(r.id).has(w)).length + 3 * Object.entries(at).filter(([k, v]) => bt[k] === v).length;
        res.push([score, r]);
      }
      return res.map((z, i) => [z, i]).sort((p, q) => ((p[0][1].b !== 'SINAPI') - (q[0][1].b !== 'SINAPI')) || (q[0][0] - p[0][0]) || (p[1] - q[1])).slice(0, 5).map(z => z[0][1].id);
    }
    /* com a busca por pontos (1.0.3): estritas primeiro, depois as melhores da busca, até 6 por base */
    suggest2(searcher, desc, unit, ctx, extra = []) {
      const strict = this.strict(desc, unit), R = searcher.search(desc, { ctx, limit: 80 }).res, pct = new Map(R.map(x => [x.c.id, x.pct]));
      const out = [], seen = new Set();
      const add = (id, s) => { if (seen.has(id) || !this.byId.has(id)) return; seen.add(id); out.push([id, Math.max(1, Math.min(99, s)), warnings(desc, this.byId.get(id).d)]); };
      for (const id of strict.concat(extra)) add(id, Math.min(99, (pct.get(id) || 70) + 5));
      for (const bank of ['SINAPI', 'PRÓPRIO']) { let k = 0; for (const x of R) { if (x.c.b !== bank) continue; if (k >= 6) break; add(x.c.id, x.pct); k++; } }
      for (const [id, sc] of this.suggest(desc, unit)) if (out.length < 16) add(id, Math.min(sc, 80));
      out.sort((p, q) => ((p[2].length > 0) - (q[2].length > 0)) || (q[1] - p[1]));
      return out.slice(0, 14);
    }
    /* [[compId, nota 1–99, [avisos]]] — igual ao gerador do PC */
    suggest(desc, unit, extra = []) {
      const ws = new Set(words(norm(desc))); if (!ws.size) return [];
      const parts = String(desc).split(/\s+—\s+/).filter(x => x.trim());
      const name = new Set(words(norm(parts.length >= 3 ? parts[1] : parts.length === 2 ? parts[parts.length - 1] : desc)));
      const key = new Set([...name].filter(w => w.length > 2 && !/^\d+$/.test(w) && !STOP.has(w)));
      const weight = new Map(); for (const w of ws) if (!STOP.has(w)) weight.set(w, key.has(w) ? 3 : 1);
      const totalW = [...weight.values()].reduce((a, b) => a + b, 0) || 1;
      const strict = this.strict(desc, unit);
      const pool = new Map();
      for (const w of (key.size ? key : ws)) if (w.length > 2 && !/^\d+$/.test(w)) for (const id of this.inv.get(w) || []) pool.set(id, (pool.get(id) || 0) + 1);
      const score = id => { const t = this.tok.get(id); let got = 0; for (const [w, v] of weight) if (t.has(w)) got += v; let extraN = 0; for (const w of t) if (!ws.has(w)) extraN++; return Math.round(100 * got / totalW * (0.85 + 0.15 / (1 + extraN / 12))); };
      const need = key.size ? Math.max(1, Math.min(key.size, 2)) : 2;
      const cand = [...pool].filter(([, n]) => n >= need).map(([id]) => id);
      const sc = new Map(cand.map(id => [id, score(id)]));
      const ranked = cand.sort((a, b) => (sc.get(b) - sc.get(a)) || ((this.byId.get(a).b !== 'SINAPI') - (this.byId.get(b).b !== 'SINAPI')));
      const out = [], seen = new Set();
      const add = (id, s) => { if (seen.has(id) || !this.byId.has(id)) return; seen.add(id); out.push([id, Math.max(1, Math.min(99, s)), warnings(desc, this.byId.get(id).d)]); };
      for (const id of strict.concat(extra)) add(id, Math.min(99, (sc.has(id) ? sc.get(id) : score(id)) + 10));
      for (const bank of ['SINAPI', 'PRÓPRIO']) { let k = 0; for (const id of ranked) { if (this.byId.get(id).b !== bank) continue; if (k >= 6) break; add(id, sc.get(id)); k++; } }
      out.sort((p, q) => ((p[2].length > 0) - (q[2].length > 0)) || (q[1] - p[1]));
      return out.slice(0, 12);
    }
  }
  const api = { signature, attributes, warnings, ctxFix, Suggester, setEquiv };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.RLMatch = api;
})(typeof self !== 'undefined' ? self : globalThis);
