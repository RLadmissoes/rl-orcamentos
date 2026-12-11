/* RL Orçamentos — DADOS (armazenamento no aparelho, IndexedDB).
   Versões novas do aplicativo NÃO apagam nem reescrevem estes dados.
   Mudanças de estrutura passam por MIGRATIONS, com cópia de segurança antes. */
(function (root) {
  'use strict';
  const DB_NAME = 'rl-orcamentos';
  const SCHEMA = 1;              // versão da estrutura dos dados
  const STORES = ['meta', 'base', 'projects', 'budget', 'changes', 'mappings', 'sugg', 'backups'];

  function open() {
    return new Promise((res, rej) => {
      const rq = indexedDB.open(DB_NAME, SCHEMA);
      rq.onupgradeneeded = e => {
        const db = rq.result;
        // v1: estrutura inicial. Próximas versões: só ADICIONAR (nunca apagar store com dados).
        if (e.oldVersion < 1) {
          db.createObjectStore('meta');
          db.createObjectStore('base');                          // comps / parts / sinapi (blocos grandes)
          db.createObjectStore('projects', { keyPath: 'id' });
          const b = db.createObjectStore('budget', { keyPath: 'id' }); b.createIndex('pid', 'pid');
          const c = db.createObjectStore('changes', { keyPath: 'k', autoIncrement: true }); c.createIndex('pid', 'pid');
          db.createObjectStore('mappings');
          db.createObjectStore('sugg');
          db.createObjectStore('backups', { keyPath: 'at' });
        }
      };
      rq.onsuccess = () => res(rq.result);
      rq.onerror = () => rej(rq.error);
      rq.onblocked = () => rej(new Error('Feche outras abas do aplicativo e tente de novo.'));
    });
  }
  const P = rq => new Promise((res, rej) => { rq.onsuccess = () => res(rq.result); rq.onerror = () => rej(rq.error); });
  function tx(db, stores, mode, fn) {
    return new Promise((res, rej) => {
      const t = db.transaction(stores, mode); let out;
      Promise.resolve(fn(t)).then(v => { out = v; }).catch(err => { try { t.abort(); } catch (_) {} rej(err); });
      t.oncomplete = () => res(out); t.onerror = () => rej(t.error || new Error('Falha ao gravar'));
      t.onabort = () => rej(t.error || new Error('Gravação cancelada'));
    });
  }

  class Store {
    async init() {
      this.db = await open();
      this.listeners = [];
      return this;
    }
    onSave(fn) { this.listeners.push(fn); }
    _saved(ok, err) { this.listeners.forEach(f => f(ok, err)); }

    async meta(key) { return tx(this.db, ['meta'], 'readonly', t => P(t.objectStore('meta').get(key))); }
    async setMeta(key, val) { return tx(this.db, ['meta'], 'readwrite', t => { t.objectStore('meta').put(val, key); }); }
    async hasData() { return !!(await this.meta('dataInfo')); }

    async loadAll() {
      return tx(this.db, STORES, 'readonly', async t => {
        const g = (s, k) => P(t.objectStore(s).get(k)), all = s => P(t.objectStore(s).getAll()), keys = s => P(t.objectStore(s).getAllKeys());
        const [info, comps, parts, sinapi, projects, budget, mk, mv, sk, sv] = await Promise.all([
          g('meta', 'dataInfo'), g('base', 'comps'), g('base', 'parts'), g('base', 'sinapi'),
          all('projects'), all('budget'), keys('mappings'), all('mappings'), keys('sugg'), all('sugg')]);
        const mappings = {}; mk.forEach((k, i) => mappings[k] = mv[i]);
        const sugg = {}; sk.forEach((k, i) => sugg[k] = sv[i]);
        return { info, base: { comps: comps || [], parts: parts || {}, sinapi: sinapi || {} }, projects, budget, mappings, sugg };
      });
    }
    async changes(pid) { return tx(this.db, ['changes'], 'readonly', t => P(t.objectStore('changes').index('pid').getAll(pid))); }

    /* gravação de alterações do orçamento: linhas + registro de histórico, numa transação só */
    async save({ rows = [], projects = [], logs = [], mappings = [], sugg = [], base = null }) {
      try {
        await tx(this.db, ['budget', 'projects', 'changes', 'mappings', 'meta', 'sugg', 'base'], 'readwrite', t => {
          const b = t.objectStore('budget'), p = t.objectStore('projects'), c = t.objectStore('changes'), m = t.objectStore('mappings');
          rows.forEach(r => b.put(r)); projects.forEach(r => p.put(r));
          logs.forEach(l => c.add(Object.assign({ at: new Date().toISOString(), dev: 'tablet' }, l)));
          mappings.forEach(([k, v]) => m.put(v, k));
          sugg.forEach(([k, v]) => t.objectStore('sugg').put(v, k));
          if (base) Object.entries(base).forEach(([k, v]) => t.objectStore('base').put(v, k));
          t.objectStore('meta').put(new Date().toISOString(), 'lastSave');
        });
        this._saved(true);
      } catch (e) { this._saved(false, e); throw e; }
    }

    /* importa um arquivo de dados completo (substitui tudo, com cópia de segurança do trabalho atual antes) */
    async importAll(data, onStep) {
      if (!data || data.app !== 'RL Orcamentos' || !data.base) throw new Error('Arquivo não é de dados do RL Orçamentos.');
      if ((data.schema || 1) > SCHEMA) throw new Error('Arquivo de uma versão mais nova do aplicativo. Atualize o aplicativo primeiro.');
      if (await this.hasData()) { onStep && onStep('Guardando cópia do trabalho atual…'); await this.keepBackup('antes de importar'); }
      onStep && onStep('Gravando bases…');
      await tx(this.db, STORES.filter(s => s !== 'backups'), 'readwrite', t => {
        ['base', 'projects', 'budget', 'changes', 'mappings', 'sugg'].forEach(s => t.objectStore(s).clear());
        const base = t.objectStore('base');
        base.put(data.base.comps, 'comps'); base.put(data.base.parts, 'parts'); base.put(data.base.sinapi, 'sinapi');
        data.projects.forEach(p => t.objectStore('projects').put(p));
        data.budget.forEach(r => t.objectStore('budget').put(r));
        (data.changes || []).forEach(c => { const x = Object.assign({}, c); delete x.k; t.objectStore('changes').add(x); });
        Object.entries(data.mappings || {}).forEach(([k, v]) => t.objectStore('mappings').put(v, k));
        Object.entries(data.sugg || {}).forEach(([k, v]) => t.objectStore('sugg').put(v, +k));
        t.objectStore('meta').put({ importedAt: new Date().toISOString(), exportedAt: data.exportedAt, source: data.source, counts: data.counts, schema: SCHEMA }, 'dataInfo');
      });
      this._saved(true);
    }

    /* junta só o TRABALHO de outro arquivo (orçamentos, vínculos, histórico), mantendo as bases */
    async exportWork() {
      return tx(this.db, ['projects', 'budget', 'changes', 'mappings', 'meta'], 'readonly', async t => {
        const all = s => P(t.objectStore(s).getAll());
        const [projects, budget, changes, mk, mv, info] = await Promise.all([all('projects'), all('budget'), all('changes'),
          P(t.objectStore('mappings').getAllKeys()), all('mappings'), P(t.objectStore('meta').get('dataInfo'))]);
        const mappings = {}; mk.forEach((k, i) => mappings[k] = mv[i]);
        return { app: 'RL Orcamentos', kind: 'trabalho', schema: SCHEMA, exportedAt: new Date().toISOString(), source: 'tablet', baseFrom: info && info.exportedAt, projects, budget, changes, mappings };
      });
    }
    async exportFull() {
      const w = await this.exportWork();
      const d = await this.loadAll();
      return Object.assign(w, { kind: 'completo', base: d.base, sugg: d.sugg, counts: d.info && d.info.counts });
    }

    /* cópias de segurança internas do trabalho (guarda as 10 últimas) */
    async keepBackup(reason) {
      const w = await this.exportWork();
      await tx(this.db, ['backups'], 'readwrite', async t => {
        const s = t.objectStore('backups'); s.put({ at: w.exportedAt, reason, data: w });
        const keys = await P(s.getAllKeys()); keys.sort(); keys.slice(0, Math.max(0, keys.length - 10)).forEach(k => s.delete(k));
      });
    }
    async deleteProject(pid) {
      await tx(this.db, ['projects', 'budget', 'changes'], 'readwrite', async t => {
        t.objectStore('projects').delete(pid);
        const bk = await P(t.objectStore('budget').index('pid').getAllKeys(pid)); bk.forEach(k => t.objectStore('budget').delete(k));
        const ck = await P(t.objectStore('changes').index('pid').getAllKeys(pid)); ck.forEach(k => t.objectStore('changes').delete(k));
      });
      this._saved(true);
    }
    async deleteRows(ids) { await tx(this.db, ['budget'], 'readwrite', t => { ids.forEach(k => t.objectStore('budget').delete(k)); }); this._saved(true); }
    async addChanges(list) { await tx(this.db, ['changes'], 'readwrite', t => { list.forEach(l => { const x = Object.assign({}, l); delete x.k; t.objectStore('changes').add(x); }); }); }
    async deleteBackup(at) { await tx(this.db, ['backups'], 'readwrite', t => { t.objectStore('backups').delete(at); }); }
    async deleteMappings(keys) { await tx(this.db, ['mappings'], 'readwrite', t => { keys.forEach(k => t.objectStore('mappings').delete(k)); }); this._saved(true); }
    async saveBaseAll(base, info) {
      await tx(this.db, ['base', 'meta'], 'readwrite', t => { const b = t.objectStore('base'); b.put(base.comps, 'comps'); b.put(base.parts, 'parts'); b.put(base.sinapi, 'sinapi'); t.objectStore('meta').put(info, 'dataInfo'); });
      this._saved(true);
    }
    async backups() { return tx(this.db, ['backups'], 'readonly', t => P(t.objectStore('backups').getAll())); }
    async restoreWork(w) {
      await this.keepBackup('antes de restaurar');
      await tx(this.db, ['projects', 'budget', 'changes', 'mappings'], 'readwrite', t => {
        ['projects', 'budget', 'changes', 'mappings'].forEach(s => t.objectStore(s).clear());
        w.projects.forEach(p => t.objectStore('projects').put(p));
        w.budget.forEach(r => t.objectStore('budget').put(r));
        w.changes.forEach(c => { const x = Object.assign({}, c); delete x.k; t.objectStore('changes').add(x); });
        Object.entries(w.mappings || {}).forEach(([k, v]) => t.objectStore('mappings').put(v, k));
      });
      this._saved(true);
    }
  }

  /* leitura de arquivo .rlo (JSON, compactado em gzip ou não) */
  async function readFile(file) {
    const buf = new Uint8Array(await file.arrayBuffer());
    let text;
    if (buf[0] === 0x1f && buf[1] === 0x8b) {
      const ds = new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'));
      text = await new Response(ds).text();
    } else text = new TextDecoder().decode(buf);
    return JSON.parse(text);
  }
  async function gzipBlob(obj) {
    const s = new Blob([JSON.stringify(obj)]).stream().pipeThrough(new CompressionStream('gzip'));
    return new Response(s).blob();
  }

  root.RLStore = { Store, readFile, gzipBlob, SCHEMA };
})(self);
