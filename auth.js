/* RL Orçamentos 1.0.8 — login simples e usuários.
   A lista de usuários fica em acesso.js (publicado no GitHub pelo administrador).
   Senhas: só a “impressão digital” (PBKDF2-SHA256 com sal), nunca o texto.
   Limite: com o app no GitHub público, isto é um cadeado contra uso não autorizado comum — não contra alguém com conhecimento técnico. */
'use strict';
const RLAuth = (() => {
  const LS = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (_) { return null; } };
  const SS = (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} };
  const enc = s => new TextEncoder().encode(s);
  const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf)));
  const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const IT = 150000, ADM_DAYS = 30, USER_HOURS = 8, WATCH_MS = 5 * 60 * 1000;
  async function hash(pw, salt, it) {
    const k = await crypto.subtle.importKey('raw', enc(pw), 'PBKDF2', false, ['deriveBits']);
    return b64(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: unb64(salt), iterations: it || IT }, k, 256));
  }
  const newSalt = () => b64(crypto.getRandomValues(new Uint8Array(16)));
  const sha = async s => b64(await crypto.subtle.digest('SHA-256', enc(s)));
  const parse = txt => { const i = txt.indexOf('{'), j = txt.lastIndexOf('}'); return JSON.parse(txt.slice(i, j + 1)); };
  const norm = s => String(s || '').trim().toLowerCase();

  let A = null, online = false, me = null, watchT = null;
  const users = () => (A && Array.isArray(A.users) ? A.users : []);
  const active = () => users().length > 0;

  /* 1.0.10: com rede lenta/presa o app ficava em tela branca esperando esta conferência — agora desiste em 4 s */
  async function fetchAcesso(ms) {
    const ac = window.AbortController ? new AbortController() : null, t = ac ? setTimeout(() => ac.abort(), ms || 4000) : 0;
    try {
      const r = await fetch('acesso.js?t=' + Date.now(), ac ? { cache: 'no-store', signal: ac.signal } : { cache: 'no-store' });
      if (!r.ok) return null; const a = parse(await r.text()); SS('rl-acesso-cache', a); return a;
    } catch (_) { return null; } finally { clearTimeout(t); }
  }
  async function sessUser() {
    const s = LS('rl-sess'); if (!s || !s.u || Date.now() > s.exp) return null;
    const u = users().find(x => x.u === s.u && x.st !== 'bloqueado'); if (!u) return null;
    if (s.k !== await sha(u.h + '|' + s.exp + '|' + s.u)) return null;
    if (u.r !== 'adm' && !online) return null;
    return u;
  }
  async function startSession(u, keep) {
    const exp = Date.now() + (u.r === 'adm' ? (keep ? ADM_DAYS * 864e5 : 12 * 36e5) : USER_HOURS * 36e5);
    SS('rl-sess', { u: u.u, exp, k: await sha(u.h + '|' + exp + '|' + u.u) });
    if (u.r === 'adm' && !keep) sessionStorage.setItem('rl-sess-tab', '1');
  }

  /* ---------- tela de login ---------- */
  const css = `#authUI{position:fixed;inset:0;z-index:200;display:flex;align-items:center;justify-content:center;background:linear-gradient(160deg,#082D40 0%,#0B4F66 100%);padding:20px;font-family:'Segoe UI',system-ui,sans-serif;color:#17384B}
  #authUI .ab{background:#fff;border-radius:16px;width:min(380px,100%);padding:26px 26px 20px;box-shadow:0 20px 50px rgba(0,0,0,.35)}
  #authUI .lg{display:flex;gap:10px;align-items:center;margin-bottom:18px}#authUI .lg i{width:38px;height:38px;border-radius:10px;background:#005A8A;display:inline-flex;align-items:center;justify-content:center;color:#fff;font-style:normal;font-weight:800;font-size:18px}#authUI .lg b{font-size:17px}
  #authUI label.t{display:block;font-size:12px;color:#52616B;margin:10px 0 4px}
  #authUI input[type=text],#authUI input[type=password]{width:100%;font:inherit;font-size:15px;border:1px solid #C3CAD0;border-radius:9px;padding:10px 12px;outline:none}#authUI input:focus{border-color:#005A8A;box-shadow:0 0 0 3px #DDEFF3}
  #authUI .pw{position:relative}#authUI .pw button{position:absolute;right:6px;top:50%;transform:translateY(-50%);border:0;background:none;cursor:pointer;font-size:13px;color:#52616B}
  #authUI .ck{display:flex;gap:8px;align-items:center;margin:12px 0 4px;font-size:13px}#authUI .ck input{accent-color:#005A8A;width:16px;height:16px}
  #authUI .go{width:100%;margin-top:14px;border:0;border-radius:10px;background:#005A8A;color:#fff;font:inherit;font-weight:700;font-size:15px;padding:11px;cursor:pointer}#authUI .go:disabled{opacity:.6}
  #authUI .er{display:none;background:#FDE7D2;color:#A24D06;border-radius:8px;padding:7px 10px;margin-top:10px;font-size:12.5px}
  #authUI .ft{margin-top:14px;color:#52616B;font-size:11.5px;text-align:center}`;
  function showLogin(msg) {
    return new Promise(res => {
      let ui = document.getElementById('authUI');
      if (!document.getElementById('authCss')) { const st = document.createElement('style'); st.id = 'authCss'; st.textContent = css; document.head.appendChild(st); }
      if (!ui) { ui = document.createElement('div'); ui.id = 'authUI'; document.body.appendChild(ui); }
      const last = LS('rl-last-user') || '';
      ui.innerHTML = `<div class="ab"><div class="lg"><i>R</i><div><b>RL Orçamentos</b><div style="color:#52616B;font-size:12px">Ribeiro Lopes</div></div></div>
        <label class="t">Usuário</label><input type="text" id="auU" autocomplete="username" autocapitalize="none" value="${last.replace(/"/g, '')}">
        <label class="t">Senha</label><div class="pw"><input type="password" id="auP" autocomplete="current-password"><button type="button" id="auSh">mostrar</button></div>
        <label class="ck" id="auKeepL"><input type="checkbox" id="auKeep" checked> Manter conectado neste aparelho por ${ADM_DAYS} dias</label>
        <button class="go" id="auGo">Entrar</button><div class="er" id="auEr"></div>
        <div class="ft">${online ? 'Conectado.' : 'Sem internet: só o administrador entra.'}</div></div>`;
      ui.style.display = 'flex';
      const er = t => { const e = ui.querySelector('#auEr'); e.textContent = t; e.style.display = t ? 'block' : 'none'; };
      if (msg) er(msg);
      const keepL = ui.querySelector('#auKeepL'), uIn = ui.querySelector('#auU'), pIn = ui.querySelector('#auP');
      const syncKeep = () => { const u = users().find(x => x.u === norm(uIn.value)); keepL.style.display = !u || u.r === 'adm' ? '' : 'none'; };
      uIn.oninput = syncKeep; syncKeep();
      ui.querySelector('#auSh').onclick = () => { pIn.type = pIn.type === 'password' ? 'text' : 'password'; };
      (last ? pIn : uIn).focus();
      const go = async () => {
        const lock = LS('rl-lock') || { n: 0, until: 0 };
        if (Date.now() < lock.until) return er(`Muitas tentativas. Aguarde ${Math.ceil((lock.until - Date.now()) / 1000)} s.`);
        const btn = ui.querySelector('#auGo'); btn.disabled = true; btn.textContent = 'Conferindo…';
        try {
          const f = await fetchAcesso(); if (f) { A = f; online = true; } else online = false;
          const u = users().find(x => x.u === norm(uIn.value));
          const ok = u && await hash(pIn.value, u.s, u.it) === u.h;
          if (!ok || u.st === 'bloqueado') {
            lock.n = (lock.n || 0) + 1; if (lock.n >= 5) { lock.until = Date.now() + 60000; lock.n = 0; } SS('rl-lock', lock);
            return er(u && ok && u.st === 'bloqueado' ? 'Usuário bloqueado. Fale com o administrador.' : lock.until > Date.now() ? 'Muitas tentativas. Aguarde 1 minuto.' : 'Usuário ou senha incorretos.');
          }
          if (u.r !== 'adm' && !online) return er('Sem internet. Para usuários, o app só abre conectado.');
          SS('rl-lock', null); SS('rl-last-user', u.u);
          await startSession(u, ui.querySelector('#auKeep').checked);
          me = u; ui.style.display = 'none'; ui.innerHTML = ''; res(u);
        } finally { btn.disabled = false; btn.textContent = 'Entrar'; }
      };
      ui.querySelector('#auGo').onclick = go;
      pIn.onkeydown = e => { if (e.key === 'Enter') go(); };
    });
  }
  function startWatch() {
    clearInterval(watchT);
    watchT = setInterval(async () => {
      if (!me) return;
      const f = await fetchAcesso(); if (f) { A = f; online = true; } else online = false;
      const u = users().find(x => x.u === me.u);
      if (!active()) return; /* login desligado no acesso.js publicado */
      const s = LS('rl-sess');
      if (!u || u.st === 'bloqueado') { logout('Seu acesso foi removido.'); return; }
      if (!s || Date.now() > s.exp) { lockNow('Sessão encerrada. Entre de novo.'); return; }
      if (u.r !== 'adm' && !online) lockNow('Sem internet. Para usuários, o app só funciona conectado.');
    }, WATCH_MS);
  }
  async function lockNow(msg) { SS('rl-sess', null); me = null; await showLogin(msg); startWatch(); window.dispatchEvent(new Event('rl-auth')); }
  function logout(msg) { SS('rl-sess', null); me = null; if (msg) SS('rl-auth-msg', msg); location.reload(); }

  async function gate() {
    const local = LS('rl-acesso-cache') || window.RL_ACESSO || { users: [] };
    if (!(local.users || []).length && !((window.RL_ACESSO || {}).users || []).length) {
      /* login desligado: abre na hora e confere a lista em segundo plano */
      A = local; me = null;
      fetchAcesso().then(f => { if (f) { online = true; A = f; if (active()) lockNow('O login foi ligado. Entre com seu usuário.'); } });
      return;
    }
    const f = await fetchAcesso(); online = !!f;
    A = f || local;
    if (!active()) { me = null; return; }
    me = await sessUser();
    if (!me) { const m = LS('rl-auth-msg'); SS('rl-auth-msg', null); await showLogin(m || ''); }
    startWatch();
  }

  /* ---------- administração ---------- */
  const draft = () => LS('rl-acesso-pend') || JSON.parse(JSON.stringify(A && A.users ? A : { v: 0, users: [] }));
  const saveDraft = d => SS('rl-acesso-pend', d);
  const clearDraft = () => SS('rl-acesso-pend', null);
  async function makeUser(u, n, pw, r) { const s = newSalt(); return { u: norm(u), n: n || u, r: r || 'us', s, it: IT, h: await hash(pw, s, IT), st: 'ativo', criado: new Date().toISOString().slice(0, 10) }; }
  async function setPw(rec, pw) { rec.s = newSalt(); rec.it = IT; rec.h = await hash(pw, rec.s, IT); return rec; }
  function fileText(d) {
    const out = { v: (d.v || 0) + 1, gerado: new Date().toISOString(), users: d.users };
    return `/* RL Orçamentos — lista de acesso. Gerado pelo app em ${new Date().toLocaleString('pt-BR')}.\n   Suba este arquivo no GitHub (Add file > Upload files) junto com os demais.\n   Senhas guardadas só como impressão digital (PBKDF2). Não edite à mão. */\nwindow.RL_ACESSO = ${JSON.stringify(out, null, 1)};\n`;
  }
  const pendingDiff = () => { const p = LS('rl-acesso-pend'); return !!p && JSON.stringify(p.users) !== JSON.stringify(users()); };

  return {
    gate, logout, lockNow, active, online: () => online, me: () => me, isAdm: () => !active() || (me && me.r === 'adm'),
    users, draft, saveDraft, clearDraft, makeUser, setPw, fileText, pendingDiff, norm, hash
  };
})();
