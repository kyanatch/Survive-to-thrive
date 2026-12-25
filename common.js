/* =====================================================================
   Shared helpers for every page (Supabase edition).
   Replaces the old Express/SQLite backend. All data access goes through
   the Supabase anon (public) key + Row Level Security + the functions in
   supabase/schema.sql. No secret key is ever used or needed here.
   ===================================================================== */
const $ = id => document.getElementById(id);
const CFG = window.STT_CONFIG || {};
/* a password-reset email link lands on auth.html with "#...type=recovery"; remember that before the Supabase client tidies the address bar */
const STT_RECOVERY = /[#&]type=recovery/.test(location.hash);
const STT_LINK_ERROR = /[#&?]error(_code|_description)?=/.test(location.hash) ? true : false;

/* ---- configuration safety checks ---- */
function cfgProblem() {
  const u = String(CFG.SUPABASE_URL || ''), k = String(CFG.SUPABASE_ANON_KEY || '');
  if (!/^https:\/\//i.test(u) || !k || /YOUR[-_]/i.test(u + k)) return 'setup';
  if (/^sb_secret_/i.test(k)) return 'secret';
  const parts = k.split('.');
  if (parts.length === 3) { try { const pl = JSON.parse(atob(parts[1].replace(/-/g, '+').replace(/_/g, '/'))); if (pl.role && pl.role !== 'anon') return 'secret'; } catch (e) {} }
  return null;
}
const CFG_PROBLEM = cfgProblem();
const CFG_TEXT = CFG_PROBLEM === 'secret'
  ? 'STOP: the key in config.js is a SECRET / service-role key. Never put that in a website. Remove it from config.js, then in Supabase go to Project Settings > API Keys and rotate it. Use only the anon / publishable key.'
  : 'This site is not connected to Supabase yet. Open docs/config.js and paste in your Project URL and anon (publishable) key. See README.md.';
const sb = !CFG_PROBLEM && window.supabase ? window.supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_ANON_KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } }) : null;
function needSb() { if (!sb) throw new Error(CFG_PROBLEM ? CFG_TEXT : 'The Supabase library could not be loaded. Check your internet connection.'); return sb; }

/* ---- small UI helpers (unchanged) ---- */
function toast(msg) { const t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = msg; document.body.appendChild(t); setTimeout(() => t.remove(), 3500); }
function copyText(t, btn) { const done = () => { toast('Link copied!'); if (btn) { const o = btn.textContent; btn.textContent = 'Copied!'; setTimeout(() => btn.textContent = o, 1500); } }; if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(t).then(done, () => fb()); else fb(); function fb() { const i = document.createElement('input'); i.value = t; document.body.appendChild(i); i.select(); try { document.execCommand('copy'); done(); } catch (e) { toast('Please copy the link manually.'); } i.remove(); } }

/* ---- GitHub Pages friendly links: everything is relative to the folder the site lives in ---- */
const GID = /^[A-Za-z0-9_-]{10,40}$/;
const pageUrl = rel => new URL(rel, location.href).href;               // e.g. https://you.github.io/repo/play.html?g=...
const playUrl = id => pageUrl('play.html?g=' + encodeURIComponent(id));
const currentPage = () => (location.pathname.split('/').pop() || 'index.html') + location.search;
const safeNext = n => (typeof n === 'string' && /^[A-Za-z0-9_-]+\.html(\?[A-Za-z0-9_=&%.-]*)?$/.test(n)) ? n : null;

/* ---- turn any Supabase / network error into a friendly message ---- */
function friendly(e, fallback) {
  const m = String((e && e.message) || '');
  if (!m) return fallback || 'Something went wrong.';
  if (/failed to fetch|networkerror|load failed|network request failed/i.test(m)) return 'Cannot reach the server. Check your connection.';
  if (/invalid login credentials/i.test(m)) return 'Incorrect email or password.';
  if (/email not confirmed/i.test(m)) return 'Please confirm your email first. Check your inbox for the link.';
  if (/already registered|already been registered/i.test(m)) return 'That email is already registered. Try logging in.';
  if (/rate limit|too many|over_.*_rate_limit/i.test(m) || (e && e.status === 429)) return 'Too many attempts. Try again in a few minutes.';
  if (/password.*(at least|should be|weak)/i.test(m)) return 'Password must be 8 to 128 characters.';
  if (/jwt|not authenticated|refresh token/i.test(m)) return 'Please log in.';
  if (/permission denied|row-level security/i.test(m)) return 'You do not have access to that.';
  return m;
}
const fail = (e, fb) => { const x = new Error(friendly(e, fb)); if (e && e.status) x.status = e.status; return x; };
async function call(fn, args) { const { data, error } = await needSb().rpc(fn, args); if (error) throw fail(error); return data; }

/* ---- who is logged in? ---- */
async function getMe() {
  if (!sb) return null;
  try {
    const { data: { session } } = await sb.auth.getSession(); if (!session) return null;
    const { data: p, error } = await sb.from('profiles').select('id,name,email,role,disabled').eq('id', session.user.id).maybeSingle();
    if (error || !p) return null;
    if (p.disabled) { await sb.auth.signOut(); return null; }       // disabled by an administrator
    return { id: p.id, name: p.name, email: p.email, role: p.role };
  } catch (e) { return null; }
}

const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,255}\.[^\s@]{2,}$/;
const text = (v, min, max) => typeof v === 'string' && v.trim().length >= min && v.trim().length <= max ? v.trim() : null;

const API = {
  /* ---------- accounts ---------- */
  async register(name, email, password) {
    const n = text(name, 1, 60), e = text(email, 3, 320);
    if (!n) throw new Error('Please enter your name.');
    if (!e || !EMAIL.test(e)) throw new Error('Please enter a valid email.');
    if (typeof password !== 'string' || password.length < 8 || password.length > 128) throw new Error('Password must be 8 to 128 characters.');
    const { data, error } = await needSb().auth.signUp({ email: e.toLowerCase(), password, options: { data: { name: n }, emailRedirectTo: pageUrl('auth.html') } });
    if (error) throw fail(error);
    if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) throw new Error('That email is already registered. Try logging in.');
    return { needsConfirm: !data.session };
  },
  async login(email, password) {
    const e = String(email || '').toLowerCase().trim();
    const { error } = await needSb().auth.signInWithPassword({ email: e, password: String(password || '') });
    if (error) throw fail(error);
    const me = await getMe(); if (!me) throw new Error('Incorrect email or password.');
    return { ok: true, role: me.role };
  },
  async logout() { if (sb) await sb.auth.signOut(); },
  async forgot(email) {
    const e = String(email || '').toLowerCase().trim();
    const { error } = await needSb().auth.resetPasswordForEmail(e, { redirectTo: pageUrl('auth.html') });
    if (error && (error.status === 429 || /rate limit/i.test(error.message || ''))) throw fail(error);
    return { ok: true, message: 'If that email is registered, a reset link has been sent.' };   // same answer whether or not the email exists
  },
  async reset(password) {
    if (typeof password !== 'string' || password.length < 8 || password.length > 128) throw new Error('Password must be 8 to 128 characters.');
    const { error } = await needSb().auth.updateUser({ password });
    if (error) throw new Error(/session|jwt|expired|missing/i.test(error.message || '') ? 'This reset link is invalid or has expired.' : friendly(error));
    await sb.auth.signOut(); return { ok: true };
  },

  /* ---------- sender: games ---------- */
  async listGames() {
    const { data, error } = await needSb().from('games').select('id,sender_name,receiver_name,status,created_at,progress(completed,done)').order('created_at', { ascending: false });
    if (error) throw fail(error);
    return { games: data.map(g => { const p = (Array.isArray(g.progress) ? g.progress[0] : g.progress) || { completed: [], done: false };
      return { id: g.id, receiverName: g.receiver_name, senderName: g.sender_name, status: g.status, createdAt: g.created_at, levelsDone: (p.completed || []).length, done: !!p.done }; }) };
  },
  gamePayload(b) {   // same checks the old server did, so errors read the same; the database re-checks everything
    const D = window.drawScene, G = ['female', 'male', 'other', 'unspecified'];
    if (!b || typeof b !== 'object') throw new Error('Invalid request.');
    const sn = text(b.senderName, 1, 40), rn = text(b.receiverName, 1, 40);
    if (!sn) throw new Error("Please enter the sender's name (up to 40 characters).");
    if (!rn) throw new Error("Please enter the receiver's name (up to 40 characters).");
    if (!G.includes(b.senderGender) || !G.includes(b.receiverGender)) throw new Error('Please choose both genders.');
    if (!Array.isArray(b.letters) || b.letters.length !== 6) throw new Error('Exactly six letters are required.');
    const letters = b.letters.map((t, i) => { const v = text(t, 1, 5500); if (!v) throw new Error(`Letter ${i + 1} must be between 1 and 5500 characters.`); return v; });
    const es = ['beach', 'island', 'countryside', 'mountain', 'custom'].includes(b.endingScene) ? b.endingScene : 'beach';
    const em = b.endingMessage == null ? '' : String(b.endingMessage).trim();
    if (em.length > 140) throw new Error('The closing message can be up to 140 characters.');
    const ed = b.endingDescription == null ? '' : String(b.endingDescription).trim();
    if (es === 'custom' && (ed.length < 3 || ed.length > 300)) throw new Error('Please describe your ending in 3 to 300 characters.');
    return { senderName: sn, receiverName: rn, senderGender: b.senderGender, receiverGender: b.receiverGender, letters, endingScene: es, endingMessage: em,
      endingDescription: es === 'custom' ? ed : '', endingParams: es === 'custom' ? D.sanitize(D.parse(ed)) : null,
      senderLook: D.sanitizeLook(b.senderLook, b.senderGender), receiverLook: D.sanitizeLook(b.receiverLook, b.receiverGender) };
  },
  async createGame(body) { return { ok: true, id: await call('create_game', { payload: this.gamePayload(body) }) }; },
  async updateGame(id, body) { if (!GID.test(id)) throw new Error('Game not found.'); return { ok: true, id: await call('update_game', { p_id: id, payload: this.gamePayload(body) }) }; },
  async getGame(id) {
    if (!GID.test(String(id))) throw new Error('Game not found.');
    const { data: g, error } = await needSb().from('games').select('*').eq('id', id).maybeSingle();
    if (error) throw fail(error); if (!g) throw new Error('Game not found.');
    const { data: L, error: e2 } = await sb.from('letters').select('level,content').eq('game_id', id).order('level');
    if (e2) throw fail(e2);
    return { id: g.id, senderName: g.sender_name, senderGender: g.sender_gender, receiverName: g.receiver_name, receiverGender: g.receiver_gender, endingScene: g.ending_scene,
      endingMessage: g.ending_message, endingDescription: g.ending_text, senderLook: g.sender_look, receiverLook: g.receiver_look, letters: L.map(l => l.content) };
  },
  async resetGame(id) { if (!GID.test(id)) throw new Error('Game not found.'); await call('reset_game', { p_id: id }); return { ok: true }; },
  async deleteGame(id) {
    if (!GID.test(id)) throw new Error('Game not found.');
    const { data, error } = await needSb().from('games').delete().eq('id', id).select('id');
    if (error) throw fail(error); if (!data || !data.length) throw new Error('Game not found.');
    return { ok: true };
  },

  /* ---------- receiver (no account; the secret link token is the key) ---------- */
  async playInfo(id) { if (!GID.test(String(id))) throw new Error('This birthday adventure is not available.'); const d = await call('play_info', { p_id: id }); if (!d) throw new Error('This birthday adventure is not available.'); return d; },
  async playLetter(id, n) { return call('play_letter', { p_id: id, p_n: n }); },
  async playStart(id, n) { await call('play_start', { p_id: id, p_n: n }); return { ok: true }; },
  async playComplete(id, n) { return call('play_complete', { p_id: id, p_n: n }); },

  /* ---------- administrator ---------- */
  adminStats() { return call('admin_stats'); },
  async adminUsers() { return { users: (await call('admin_users')) || [] }; },
  async adminGames() { return { games: (await call('admin_games')) || [] }; },
  async adminSetUserDisabled(id, disabled) { await call('admin_set_user_disabled', { p_uid: id, p_disabled: !!disabled }); return { ok: true }; },
  async adminSetGameStatus(ref, disabled) { await call('admin_set_game_status', { p_ref: ref, p_disabled: !!disabled }); return { ok: true }; }
};

/* ---- navigation bar ---- */
async function buildNav(active) {
  const n = $('nav'); if (!n) return null;
  if (CFG_PROBLEM && !$('cfgwarn')) { const w = document.createElement('div'); w.id = 'cfgwarn'; w.setAttribute('role', 'alert'); w.style.cssText = 'background:#6a231c;color:#fff;padding:12px 18px;text-align:center;font:600 .95rem system-ui'; w.textContent = CFG_TEXT; document.body.insertBefore(w, document.body.firstChild); }
  const user = await getMe();
  const a = (h, t, k) => `<a class="l${active === k ? ' on' : ''}" href="${h}">${t}</a>`;
  n.innerHTML = '<a class="brand" href="index.html">SURVIVE TO THRIVE</a>' + a('index.html', 'Home', 'home') + a('how-to-play.html', 'How to Play', 'how') +
    (user ? a('dashboard.html', 'My Games', 'dash') + (user.role === 'admin' ? a('admin.html', 'Admin', 'admin') : '') + '<a class="btn sm ghost" href="#" id="lo">Log out</a>' : '<a class="btn sm gold" href="auth.html">Login / Get Started</a>');
  const lo = $('lo'); if (lo) lo.onclick = async e => { e.preventDefault(); try { await API.logout(); } catch (x) {} location.href = 'index.html'; };
  return user;
}
async function requireLogin(active) { const u = await buildNav(active); if (!u) { location.href = 'auth.html?next=' + encodeURIComponent(currentPage()); return null; } return u; }

