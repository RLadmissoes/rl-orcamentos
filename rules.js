/* RL Orçamentos — regras por disciplina (1.0.4)
   Conjuntos (uma composição que absorve peças), grupos (palavras → composição, juntando itens),
   vínculos fixos (palavras → composição) e bancos/prefixos. Tudo editável pelo usuário. */
(function (root) {
  'use strict';
  const nrm = s => String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const STOP = new Set(['de', 'da', 'do', 'das', 'dos', 'para', 'p', 'com', 'c', 'em', 'e', 'a', 'o', 'tipo']);
  /* palavras de uma descrição: medidas ficam inteiras (2.1/2, 1/2, 6kg); 2 1/2 vira 2.1/2 */
  function tokens(s) {
    const t = nrm(s).replace(/[“”″"']/g, ' ').replace(/(\d)\s+(\d+\/\d+)/g, '$1.$2').replace(/(\d),(\d)/g, '$1.$2');
    return t.split(/[^a-z0-9./]+/).map(w => w.replace(/^[./]+|[./]+$/g, '')).filter(w => w && !STOP.has(w));
  }
  const words = s => tokens(s);
  function has(descToks, ruleWords) { if (!ruleWords.length) return false; const set = descToks instanceof Set ? descToks : new Set(descToks); return ruleWords.every(w => set.has(w)); }
  const list = s => String(s || '').split(/[;,]/).map(x => x.trim()).filter(Boolean);

  let _id = 1; const uid = p => p + Date.now().toString(36) + (_id++);
  function DEFAULT() {
    const F = (t, comp, obs) => ({ id: uid('f'), on: true, t, comp, obs: obs || '' });
    return {
      v: 1,
      geral: { hideNoCost: true, compLast: true, block: 'CS, SESAU, PMBV, FEC, COTAÇÃO, INHI', usage: true },
      disc: [{
        id: 'inc', nome: 'INCÊNDIO', match: 'INC; INCÊNDIO; INCENDIO; PPCI', on: true,
        kits: [
          { id: uid('k'), on: true, nome: 'Hidrante de parede', comp: 'Comp 1452', gatilho: 'caixa abrigo mangueiras',
            pecas: [{ t: 'adaptador storz', por: '1' }, { t: 'chave storz' }, { t: 'esguicho' }, { t: 'mangueiras', por: 'auto' }, { t: 'niple paralelo' }, { t: 'reducao giratoria storz' }, { t: 'registro globo' }, { t: 'tampao cego 1.1/2' }] },
          { id: uid('k'), on: true, nome: 'Hidrante de recalque', comp: 'COMP 85', gatilho: 'registro gaveta haste ascendente',
            pecas: [{ t: 'tampao cego 2.1/2' }, { t: 'tampao ferro fundido passeio' }, { t: 'adaptador storz', por: '1' }] }],
        grupos: [
          { id: uid('g'), on: true, nome: 'Sinalização de emergência', comp: 'COMP 52', todas: 'placa', alguma: 'rota; saida; escada', mover: '' },
          { id: uid('g'), on: true, nome: 'Sinalização de equipamento', comp: 'COMP 94', todas: 'placa', alguma: 'alarme; bomba; central; extintor; sirene; hidrante; elevador', mover: 'Preventivo' }],
        fixos: [
          F('extintor portatil pqs 6kg', '101909'), F('carreta mec 50l', 'COMP 2151'), F('carreta pqs 20kg', 'COMP 2150'),
          F('autonoma 30 led', '97599'), F('autonoma led 2 farois', '97599', 'Luminária de 2 faróis agrupada na 97599 (preço abaixo do real)'),
          F('acionador bomba', 'COMP 1675'), F('acionador manual', 'COMP 1674'), F('avisador sonoro', 'COMP 93'),
          F('central alarme deteccao', 'COMP 51'), F('painel repertidor', 'COMP 51'), F('painel repetidor', 'COMP 51'), F('quadro metalico comando bombas', 'Comp 1380'),
          F('cotovelo 45 2.1/2', '92389'), F('cotovelo 90 2.1/2', '92390'), F('tubo aco galvanizado 65', '92367'), F('te 2.1/2', '92642'),
          F('luva 2.1/2', '92378'), F('niple duplo 2.1/2', '92377'), F('uniao 2.1/2', '92896'), F('curva macho femea 2.1/2', '105205'),
          F('cotovelo 90 1', '92382'), F('tubo aco galvanizado 25', '97498'), F('te 1', '92637'), F('niple duplo 1', '92369'),
          F('luva macho femea 1', '92370'), F('luva macho femea 3/4', 'COMP 1190'),
          F('bucha reducao 1 x 1/2', '92918'), F('bucha reducao 2.1/2 x 1', 'COMP 1189'), F('te reducao 2.1/2 x 1', 'COMP 1233'),
          F('reducao concentricas 1-3/4', 'COMP 2007'), F('reducao concentrica 1-3/4', 'COMP 2007'), F('adapt cx agua 2.1/2', '94713'),
          F('12.5 cv', 'COMP 1852'), F('bomba sch', 'COMP 1440'), F('bomba schneider', 'COMP 1440'),
          F('manometro', '101917'), F('pressostato', 'COMP 89'), F('vaso expansao 25l', 'COMP 908'),
          F('registro bruto gaveta 1', '94495'), F('registro bruto gaveta 2.1/2', '94499'), F('valvula esfera 3/4', '95249'),
          F('retencao horiz 2.1/2', '99624'), F('retencao vertical 1', '99629'), F('retencao vertical 2.1/2', '103009')],
        ctx: 'hidrante', mangueira: true
      }, CLI()]
    };
  }
  /* 1.0.6 — Climatização (lista Fecomércio): dreno separado da hidráulica, split completo, cobre com isolamento */
  function CLI() {
    const F = (t, comp, obs) => ({ id: uid('f'), on: true, t, comp, obs: obs || '' });
    return {
      id: 'cli', nome: 'CLIMATIZAÇÃO', match: 'CLI; CLIMATIZAÇÃO; CLIMATIZACAO; AR CONDICIONADO; HVAC', on: true,
      kits: [], grupos: [],
      absorve: [
        { id: uid('a'), on: true, t: 'condensadora split 12000', dentro: 'Split completo (COMP 1733)', par: 'evaporadora split 12000', modo: 'total' },
        { id: uid('a'), on: true, t: 'condensadora split 18000', dentro: 'Split completo (COMP 1732)', par: 'evaporadora split 18000', modo: 'total' },
        { id: uid('a'), on: true, t: 'tubo isolante esponjoso', dentro: 'Tubo de cobre com isolamento (mesmo diâmetro)', par: 'tubo cobre', modo: 'bloco' }],
      fixos: [
        F('pvc tubos 25', '89865'), F('pvc tubos 32', '104316'), F('pvc joelho 90 25', '89866'), F('pvc joelho 90 32', '104319'),
        F('pvc te 90 25', '89869'), F('pvc te 90 32', '104324'), F('caixa passagem dreno', 'COMP 2018'),
        F('gwc12atb', 'COMP 1733'), F('gwc18atd', 'COMP 1732'), F('rxq18tatl', 'COMP 1506'),
        F('valvula esfera 3/8', 'COMP 1415'), F('valvula esfera 5/8', 'COMP 1416'),
        F('tubo cobre 1/4', '97327'), F('tubo cobre 3/8', '97328'), F('tubo cobre 1/2', '97329'), F('tubo cobre 5/8', '97330'),
        F('tubo cobre 3/4', 'COMP 67'), F('tubo cobre 7/8', 'COMP 68'), F('tubo cobre 1', 'COMP 1099'), F('tubo cobre 1.1/8', 'COMP 121'),
        F('tubo cobre 1.1/4', 'COMP 120'), F('tubo cobre 1.5/8', 'COMP 123'),
        F('cabo pp tetrapolar 2.5', 'COMP 2050'), F('cabo pp tetrapolar 4.0', 'COMP 2051')].concat(EXA())
    };
  }
  /* 1.0.10 — Exaustão e renovação de ar (lista LISTA-CLI-EXA-FEC): dutos aluminizados, grelhas, difusores, exaustores.
     Insuflador Maxx Ion e Filbox Red ficam separados e sem vínculo fixo (não há composição COMP equivalente); Exaustor Maxx 150 e DF2 8" também. */
  function EXA() {
    const F = (t, comp, obs) => ({ id: uid('f'), on: true, t, comp, obs: obs || '', exa: true });
    return [
      F('duto aluminizado 4', 'COMP 54'), F('duto aluminizado 5', 'COMP 583'), F('duto aluminizado 6', 'COMP 1241'), F('duto aluminizado 8', 'COMP 57'),
      F('duto aluminizado 10', 'COMP 115'), F('duto aluminizado 12', 'COMP 116'), F('duto aluminizado 14', 'COMP 780'), F('duto aluminizado 16', 'COMP 943'),
      F('exaustor sonora 10', 'COMP 1282'), F('exaustor sonora 18', 'COMP 1283'),
      F('grelha metalica fixa 4', 'COMP 1307'), F('grelha metalica fixa 5', 'COMP 1480'), F('grelha metalica fixa 6', 'COMP 1481'), F('grelha metalica fixa 8', 'COMP 670'),
      F('grelha metalica fixa 10', 'COMP 671'), F('grelha metalica fixa 12', 'COMP 672'), F('grelha metalica fixa 14', 'COMP 782'),
      F('df2 difusor 4', 'COMP 1722', 'equivalente: difusor captador DVK 100'), F('df2 difusor 5', 'COMP 1694', 'equivalente: difusor captador DVK 125'), F('df2 difusor 6', 'COMP 1695', 'equivalente: difusor captador DVK 150')];
  }

  function discOf(rules, discName) {
    const d = nrm(discName);
    return (rules.disc || []).find(x => x.on !== false && list(x.match || x.nome).some(m => { const k = nrm(m); return k && (d === k || d.includes(k)); })) || null;
  }
  const codeN = c => String(c || '').toUpperCase().replace(/\s+/g, ' ').trim();
  function blocked(rules, comp) {
    if (!comp || comp.b === 'SINAPI') return false;
    const c = codeN(comp.c);
    return list(rules.geral && rules.geral.block).some(p => { const P = codeN(p); return P && (c === P || c.startsWith(P + ' ') || c.startsWith(P + '-') || (c.startsWith(P) && /\d/.test(c.charAt(P.length)))); });
  }
  const isLong = comp => comp && comp.b !== 'SINAPI' && /^COMPOSI[CÇ][AÃ]O\b/i.test(String(comp.c).trim());

  /* aplica as regras a itens [{grp,d,u,qty}] (na ordem da lista).
     resolve(code) → composição da base ou null. Devolve linhas com code/bank, membros (mem) e avisos. */
  function apply(items, D, resolve) {
    const out = items.map((it, i) => ({ i, grp: it.grp, d: it.d, u: it.u, qty: it.qty, tok: new Set(tokens(it.d)), code: '', bank: '', reason: '', mem: null, abs: false, ress: '', kitw: [] }));
    if (!D) return { rows: out, missing: [] };
    const missing = new Set();
    const gk = r => r.grp.join('\u0001');
    const byG = new Map(); out.forEach(r => { const k = gk(r); if (!byG.has(k)) byG.set(k, []); byG.get(k).push(r); });
    const setComp = (r, code, why) => { const c = resolve(code); if (!c) { missing.add(code); return false; } r.code = c.c; r.bank = c.b; r.cd = c.d; r.cu = c.u; r.reason = why; return true; };
    /* 1) conjuntos, por bloco (mesmo grupo) */
    for (const [, rows] of byG) {
      const shared = new Map();
      for (const K of (D.kits || [])) {
        if (K.on === false) continue;
        const gw = words(K.gatilho), trig = rows.filter(r => !r.abs && !r.code && has(r.tok, gw));
        if (!trig.length) continue;
        const n = trig.reduce((a, r) => a + r.qty, 0), head = trig[0];
        const comp = resolve(K.comp); if (!comp) { missing.add(K.comp); continue; }
        const line = { i: head.i, grp: head.grp, d: comp.d, u: comp.u, qty: n, code: comp.c, bank: comp.b, cd: comp.d, cu: comp.u, reason: 'Conjunto: ' + K.nome, mem: [], kitw: [], ress: '', tok: new Set() };
        trig.forEach(r => { r.abs = true; line.mem.push({ d: r.d, u: r.u, q: r.qty, abs: false, note: 'define a quantidade' }); });
        for (const P of (K.pecas || [])) {
          const pw = words(P.t); if (!pw.length) continue;
          for (const r of rows.filter(x => !x.abs && !x.code && has(x.tok, pw))) {
            const left = shared.has(r) ? shared.get(r) : r.qty;
            let per = P.por === 'auto' ? (r.tok.has('30') ? 1 : r.tok.has('15') ? 2 : 1) : P.por != null && P.por !== '' ? +P.por : null;
            let take = per == null ? left : Math.min(left, n * per);
            if (per != null && P.por === 'auto' && Math.abs(left - n * per) > 1e-9) line.kitw.push(`${r.d}: lista ${left}, esperado ${n * per} (${per} por ${K.nome.toLowerCase()})`);
            if (P.por === 'auto') take = left;
            if (take <= 0) continue;
            line.mem.push({ d: r.d, u: r.u, q: take, abs: true, note: per != null && P.por !== 'auto' ? `${per} por conjunto` : '' });
            const rest = Math.round((left - take) * 10000) / 10000;
            if (rest > 0) shared.set(r, rest); else { shared.delete(r); r.abs = true; }
          }
        }
        out.push(line);
      }
      for (const [r, rest] of shared) { r.qty = rest; r.kitw.push('Sobrou depois dos conjuntos — confira'); }
    }
    let rows = out.filter(r => !r.abs).sort((a, b) => a.i - b.i);
    /* 2) grupos (ex.: placas) — podem mudar de bloco (placa de hidrante → Preventivo do mesmo local) */
    const allG = new Set(rows.map(gk));
    for (const r of rows) {
      if (r.code) continue;
      for (const G of (D.grupos || [])) {
        if (G.on === false) continue;
        const all = words(G.todas), any = list(G.alguma).map(words);
        if ((all.length && !has(r.tok, all)) || (any.length && !any.some(w => has(r.tok, w)))) continue;
        if (!setComp(r, G.comp, 'Regra: ' + G.nome)) break;
        if (G.mover) {
          const last = r.grp[r.grp.length - 1], m = /^(.*?)( – .*)?$/.exec(last), local = m[2] || '';
          if (nrm(m[1]) !== nrm(G.mover)) {
            const cand = r.grp.slice(0, -1).concat([G.mover + local]);
            const k = [...allG].find(x => nrm(x) === nrm(cand.join('\u0001')));
            if (k) { r.from = r.grp; r.grp = k.split('\u0001'); r.moved = true; r.i += 1e6; }
          }
        }
        break;
      }
    }
    /* 3) vínculos fixos (mais específicos primeiro) */
    const fx = (D.fixos || []).filter(f => f.on !== false).map(f => ({ f, w: words(f.t) })).filter(x => x.w.length).sort((a, b) => b.w.length - a.w.length);
    for (const r of rows) {
      if (r.code) continue;
      const hit = fx.find(x => has(r.tok, x.w));
      if (hit && setComp(r, hit.f.comp, 'Regra: vínculo fixo')) { if (hit.f.obs) r.ress = hit.f.obs; }
    }
    /* 4) itens que ficam dentro de outra composição (desconsiderados, com conferência) */
    const meas = tok => [...tok].filter(w => /\d/.test(w)).sort().join(' ');
    for (const A of (D.absorve || [])) {
      if (A.on === false) continue;
      const aw = words(A.t), pw = words(A.par); if (!aw.length) continue;
      const hits = rows.filter(r => !r.code && !r.excl && has(r.tok, aw)); if (!hits.length) continue;
      const why = 'Dentro de: ' + (A.dentro || A.par || 'outra composição');
      if (A.modo === 'bloco') {
        for (const r of hits) {
          const m = meas(r.tok), par = pw.length && rows.find(o => o !== r && !o.excl && gk(o) === gk(r) && has(o.tok, pw) && meas(o.tok) === m);
          if (!par) continue;
          r.excl = true; r.reason = why;
          if (Math.abs(par.qty - r.qty) > 0.005) (par.kitw = par.kitw || []).push(`${r.d}: ${r.qty} ${r.u} na lista × ${par.qty} ${par.u} deste item`);
        }
      } else {
        const ref = pw.length ? rows.filter(o => !o.excl && has(o.tok, pw)) : [];
        const tA = hits.reduce((a, r) => a + r.qty, 0), tP = ref.reduce((a, r) => a + r.qty, 0);
        hits.forEach(r => { r.excl = true; r.reason = why; });
        if (ref.length && Math.abs(tA - tP) > 0.005) (ref[0].kitw = ref[0].kitw || []).push(`Conferência: ${tA} × “${A.t}” na lista para ${tP} × “${A.par}”`);
      }
    }
    return { rows, missing: [...missing] };
  }

  /* junta linhas com a mesma composição no mesmo grupo (posição da 1ª) */
  function merge(rows) {
    const out = [], seen = new Map();
    for (const r of rows.slice().sort((a, b) => a.i - b.i)) {
      if (!r.code) { out.push(r); continue; }
      const k = r.grp.join('\u0001') + '\u0002' + r.code + '\u0002' + r.bank;
      const first = seen.get(k);
      const asMem = x => x.mem ? x.mem : [{ d: x.d, u: x.u, q: x.qty, abs: false, note: x.moved ? 'veio de ' + x.from[x.from.length - 1] : (x.ress || '') }];
      if (!first) { seen.set(k, r); out.push(r); continue; }
      if (!first.mem) first.mem = asMem(first);
      first.mem = first.mem.concat(asMem(r));
      first.qty = Math.round((first.qty + r.qty) * 10000) / 10000;
      if (r.ress && !first.ress) first.ress = r.ress;
      first.kitw = (first.kitw || []).concat(r.kitw || []);
    }
    for (const r of out) if (r.mem && r.mem.length === 1 && !r.mem[0].abs && !String(r.reason).startsWith('Conjunto')) r.mem = null;
    return out;
  }

  const api = { DEFAULT, CLI, EXA, apply, merge, discOf, blocked, isLong, tokens, words, has, list, nrm, uid };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.RLRules = api;
})(typeof self !== 'undefined' ? self : globalThis);
