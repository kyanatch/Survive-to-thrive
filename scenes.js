/* Ending scenes: drawScene(ctx, W, H, t, kind, senderGender, receiverGender). Pure drawing, no DOM. */
(function (root) {
  const TAU = Math.PI * 2;
  const rnd = i => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  const grad = (c, y0, y1, stops) => { const g = c.createLinearGradient(0, y0, 0, y1); stops.forEach(s => g.addColorStop(s[0], s[1])); return g; };
  const glow = (c, x, y, r, rgb, a) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(' + rgb + ',' + a + ')'); g.addColorStop(1, 'rgba(' + rgb + ',0)'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); };
  const disc = (c, x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
  function clouds(c, W, H, t, n, rgba, y0, y1, sz) { c.fillStyle = rgba; for (let i = 0; i < n; i++) { const px = (((rnd(i) + t * (.003 + rnd(i + 9) * .004)) % 1.3) - .15) * W, py = (y0 + rnd(i + 4) * (y1 - y0)) * H, s = (.7 + rnd(i + 7) * .9) * H * sz; [[0, 0, 2.6], [1.8, .3, 2], [-1.8, .35, 1.9], [.6, -.5, 1.7]].forEach(e => { c.beginPath(); c.ellipse(px + e[0] * s, py + e[1] * s, e[2] * s, s * .7, 0, 0, TAU); c.fill(); }); } }
  function waves(c, W, hz, bot, t, col, n) { for (let k = 0; k < n; k++) { const f = Math.pow(k / (n - 1), 1.7), yy = hz + 4 + f * (bot - hz - 6); c.strokeStyle = col.replace('A', (.1 + f * .18).toFixed(2)); c.lineWidth = 1 + f * 1.5; c.beginPath(); for (let x = 0; x <= W; x += 14) { const y2 = yy + Math.sin(x * .012 * (1 + f) + t * 1.4 + k * 1.7) * (1 + f * 5); x ? c.lineTo(x, y2) : c.moveTo(x, y2); } c.stroke(); } }
  function foam(c, W, H, y, t) { const fy = y + Math.sin(t * .8) * H * .012; c.fillStyle = 'rgba(255,248,235,.8)'; c.beginPath(); c.moveTo(0, fy - 4); for (let x = 0; x <= W; x += 12) c.lineTo(x, fy + Math.sin(x * .02 + t * 1.2) * 5); c.lineTo(W, fy - 8); c.closePath(); c.fill(); }
  function hill(c, W, H, base, amp, f, ph, col) { c.fillStyle = col; c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= W; x += 10) c.lineTo(x, base + Math.sin(x * f + ph) * amp + Math.sin(x * f * 2.3 + ph * 1.7) * amp * .4); c.lineTo(W, H); c.closePath(); c.fill(); }
  function palm(c, x, y, h, lean, t, seed) {
    const sw = Math.sin(t * 1.1 + seed) * h * .02, tx = x + lean * h + sw, ty = y - h;
    c.strokeStyle = '#6b4a2b'; c.lineWidth = h * .055; c.lineCap = 'round'; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + lean * h * .1, y - h * .6, tx, ty); c.stroke();
    for (let i = 0; i < 8; i++) { const a = -Math.PI / 2 + (i - 3.5) * .55, L = h * (.42 + rnd(i + seed) * .12), wob = Math.sin(t * 1.6 + i + seed) * L * .05, ex = tx + Math.cos(a) * L + wob, ey = ty + Math.sin(a) * L * .5 + L * .42;
      c.strokeStyle = i % 2 ? '#2c8a46' : '#1f7438'; c.lineWidth = h * .035; c.beginPath(); c.moveTo(tx, ty); c.quadraticCurveTo(tx + Math.cos(a) * L * .6, ty + Math.sin(a) * L * .9 - L * .1, ex, ey); c.stroke(); }
  }
  function pine(c, x, y, h, col) { c.fillStyle = col; for (let i = 0; i < 4; i++) { const w = h * (.32 - i * .06), yy = y - h * (.16 + i * .22); c.beginPath(); c.moveTo(x - w, yy); c.lineTo(x, yy - h * .34); c.lineTo(x + w, yy); c.closePath(); c.fill(); } c.fillRect(x - h * .02, y - h * .12, h * .04, h * .12); }
  /* ---------- Roblox-style characters (front view) with dress-up looks ---------- */
  const SKIN = ['#f6d7b8', '#eec29a', '#d9a273', '#b98055', '#8d5a3b', '#5e3b27'];
  const HAIRC = ['#1c1410', '#4a2e1b', '#c9983a', '#a8421f', '#9aa0a6'];
  const OUTC = ['#c0392b', '#2e86c1', '#27ae60', '#8e44ad', '#f39c12', '#2c3e50'];
  const OUTFITS = ['tee', 'hoodie', 'formal', 'dress'], HAIRS = ['short', 'long', 'none'];
  function defaultLook(g) { return g === 'female' ? { skin: 1, hair: 'long', hairColor: 1, outfit: 'dress', color: 3, glasses: false, beard: false } : g === 'male' ? { skin: 1, hair: 'short', hairColor: 0, outfit: 'tee', color: 1, glasses: false, beard: false } : { skin: 1, hair: 'short', hairColor: 1, outfit: 'hoodie', color: 2, glasses: false, beard: false }; }
  function sanitizeLook(o, g) { const d = defaultLook(g), n = (v, max, dv) => Number.isInteger(v) && v >= 0 && v <= max ? v : dv; o = o && typeof o === 'object' ? o : {}; return { skin: n(o.skin, 5, d.skin), hair: HAIRS.includes(o.hair) ? o.hair : d.hair, hairColor: n(o.hairColor, 4, d.hairColor), outfit: OUTFITS.includes(o.outfit) ? o.outfit : d.outfit, color: n(o.color, 5, d.color), glasses: o.glasses === true, beard: o.beard === true }; }
  const hexRgb = h => [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16));
  const toHex = b => '#' + b.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
  const shade = (h, k) => toHex(hexRgb(h).map(v => v * k));
  const mixc = (h, tint) => { if (!tint || !tint[3]) return h; const b = hexRgb(h); return 'rgb(' + b.map((v, i) => Math.round(v * (1 - tint[3]) + tint[i] * tint[3])).join(',') + ')'; };
  let LOOKS = [defaultLook('other'), defaultLook('other')];
  function person(c, x, y, sc, look, side, t, tint, d) {
    const K = h => mixc(h, tint), sk = SKIN[look.skin], hc = HAIRC[look.hairColor], oc = OUTC[look.color];
    const bob = Math.sin(t * 1.6 + side * 1.3) * .8, sway = Math.sin(t * 1.2 + side) * 1.6, blink = ((t + side * 1.7 + 1) % 4.2) < .13;
    const pants = look.outfit === 'tee' ? '#34507c' : look.outfit === 'hoodie' ? '#3a3f48' : look.outfit === 'formal' ? '#23262e' : sk;
    const longSleeve = look.outfit === 'hoodie' || look.outfit === 'formal';
    c.save(); c.translate(x, y); c.scale(sc, sc);
    const R = (col, x0, y0, w, h, r) => { c.fillStyle = K(col); if (r && c.roundRect) { c.beginPath(); c.roundRect(x0, y0, w, h, r); c.fill(); } else c.fillRect(x0, y0, w, h); };
    c.fillStyle = 'rgba(0,0,0,.26)'; c.beginPath(); c.ellipse(0, 1, 36, 6, 0, 0, TAU); c.fill();
    if (look.hair === 'long') R(hc, -15, -102 + bob, 30, 40, 4);
    R(pants, -16, -36, 15, 36); R(pants, 1, -36, 15, 36); R('#1c1c22', -17, -5, 17, 5, 2); R('#1c1c22', 0, -5, 17, 5, 2);
    c.save(); c.translate(0, bob);
    /* torso + outfit */
    if (look.outfit === 'dress') { R(oc, -17, -74, 34, 24, 2); R(shade(oc, .7), -17, -52, 34, 3); c.fillStyle = K(shade(oc, 1.08)); c.beginPath(); c.moveTo(-17, -50); c.lineTo(17, -50); c.lineTo(27 + sway, -14); c.lineTo(-27 + sway, -14); c.closePath(); c.fill(); }
    else { R(oc, -17, -74, 34, 38, 2); }
    if (look.outfit === 'hoodie') { R(shade(oc, .78), -9, -52, 18, 9, 2); R('#f1ede2', -5, -72, 1.6, 8); R('#f1ede2', 3.4, -72, 1.6, 8); R(shade(oc, .85), -13, -76, 26, 5, 3); }
    if (look.outfit === 'formal') { c.fillStyle = K('#f4f1e8'); c.beginPath(); c.moveTo(-7, -74); c.lineTo(7, -74); c.lineTo(0, -56); c.closePath(); c.fill(); R('#8a1f2a', -2, -72, 4, 17, 1); R(shade(oc, .75), -17, -74, 4, 38); R(shade(oc, .75), 13, -74, 4, 38); }
    /* arms: Roblox-style blocks that rotate at the shoulder */
    const arm = (sx, hang) => {
      const jx = sx * 23, jy = -71;
      let len = 36, ang = 0; if (!hang) { const hx = side * -d, hy = -38 + Math.sin(t * 1.2) * 1.2, vx = hx - jx, vy = hy - jy; len = Math.hypot(vx, vy); ang = Math.atan2(vy, vx) - Math.PI / 2; }
      c.save(); c.translate(jx, jy); c.rotate(ang);
      R(sk, -6, 0, 12, len, 1); R(oc, -6, 0, 12, longSleeve ? len - 9 : 12, 1); if (look.outfit === 'formal') R(shade(oc, .75), -6, 0, 12, len - 9, 1);
      R(sk, -6.5, len - 7, 13, 8, 2); c.restore();
    };
    arm(-1, side !== 1); arm(1, side !== -1);
    /* head */
    R(sk, -13, -100, 26, 26, 5);
    if (look.beard) { c.fillStyle = K(hc); c.beginPath(); c.moveTo(-13, -86); c.lineTo(-13, -80); c.quadraticCurveTo(0, -66, 13, -80); c.lineTo(13, -86); c.quadraticCurveTo(0, -76, -13, -86); c.closePath(); c.fill(); }
    c.fillStyle = K('#1b1b22'); if (blink) { c.fillRect(-9, -88.5, 5, 1.4); c.fillRect(4, -88.5, 5, 1.4); } else { c.fillRect(-9, -91, 5, 5.5); c.fillRect(4, -91, 5, 5.5); }
    c.strokeStyle = K(look.beard ? '#e9c9b8' : '#7a3b2a'); c.lineWidth = 1.8; c.lineCap = 'round'; c.beginPath(); c.moveTo(-5, -84.5); c.quadraticCurveTo(0, -80.5, 5, -84.5); c.stroke();
    if (look.glasses) { c.strokeStyle = K('#1c1c22'); c.lineWidth = 1.5; c.fillStyle = 'rgba(170,215,255,.25)'; [[-12, -92.5], [3, -92.5]].forEach(g => { c.fillRect(g[0], g[1], 9, 8); c.strokeRect(g[0], g[1], 9, 8); }); c.beginPath(); c.moveTo(-3, -89); c.lineTo(3, -89); c.stroke(); }
    if (look.hair !== 'none') { R(hc, -14, -104, 28, 9, 3); R(hc, -14, -104, 4, 17, 2); R(hc, 10, -104, 4, 17, 2); }
    if (look.hair === 'long') { c.fillStyle = K(hc); const sw = sway * .5; [[-1, -15], [1, 10]].forEach(q => { c.beginPath(); c.moveTo(q[1], -100); c.lineTo(q[1] + 5, -100); c.lineTo(q[1] + 5 + sw * q[0], -58); c.lineTo(q[1] + sw * q[0], -58); c.closePath(); c.fill(); }); }
    c.restore(); c.restore();
  }
  function couple(c, W, H, t, fyR, tint) { const sc = H * .0036, cx = W * .5, fy = H * fyR, d = 36; person(c, cx - d * sc, fy, sc, LOOKS[0], -1, t, tint, d); person(c, cx + d * sc, fy, sc, LOOKS[1], 1, t, tint, d); }

  function beach(c, W, H, t) {
    const hz = H * .5, sandY = H * .78, sunR = H * .075, sx = W * .5, sy = hz - sunR * .2 + Math.sin(t * .15) * 3;
    c.fillStyle = grad(c, 0, hz, [[0, '#2b2a5e'], [.35, '#7a3f7e'], [.62, '#e0627a'], [.85, '#f7a258'], [1, '#ffd98a']]); c.fillRect(0, 0, W, hz + 1);
    glow(c, sx, sy, sunR * 6, '255,190,120', .7); disc(c, sx, sy, sunR, '#fff1b8');
    clouds(c, W, H, t, 7, 'rgba(255,170,190,.32)', .06, .3, .05);
    c.fillStyle = grad(c, hz, sandY, [[0, '#f08a5a'], [.35, '#a4506e'], [1, '#2d3a6c']]); c.fillRect(0, hz, W, sandY - hz);
    waves(c, W, hz, sandY, t, 'rgba(255,225,175,A)', 16);
    for (let y = hz + 3; y < sandY - 4; y += 4) { const f = (y - hz) / (sandY - hz), w = (6 + f * sunR * 2.6) * (.45 + .55 * Math.abs(Math.sin(y * .37 + t * 2.2))); c.fillStyle = 'rgba(255,226,150,' + (.75 - f * .4) + ')'; c.fillRect(sx + Math.sin(y * .1 + t * 1.7) * (2 + f * 10) - w / 2, y, w, 2); }
    c.fillStyle = grad(c, sandY, H, [[0, '#f0c898'], [1, '#a97a55']]); c.fillRect(0, sandY, W, H - sandY); foam(c, W, H, sandY, t);
    couple(c, W, H, t, .95, [255, 140, 100, .2]);
  }
  function island(c, W, H, t, sg, rg) {
    const hz = H * .5, sandY = H * .76;
    c.fillStyle = grad(c, 0, hz, [[0, '#3f9ede'], [.6, '#9fd8f0'], [1, '#eaf7fb']]); c.fillRect(0, 0, W, hz + 1);
    glow(c, W * .78, H * .17, H * .5, '255,244,200', .8); disc(c, W * .78, H * .17, H * .045, '#fffbe8');
    clouds(c, W, H, t, 6, 'rgba(255,255,255,.85)', .08, .32, .05);
    [[.2, .2, .07, '#79b8a0'], [.72, .26, .06, '#6fb096']].forEach(a => { const x = a[0] * W, w = a[1] * W, h = a[2] * H; c.fillStyle = a[3]; c.beginPath(); c.moveTo(x - w, hz + 1); c.quadraticCurveTo(x - w * .3, hz - h * 1.3, x, hz - h); c.quadraticCurveTo(x + w * .4, hz - h * 1.1, x + w, hz + 1); c.closePath(); c.fill(); });
    c.fillStyle = grad(c, hz, sandY, [[0, '#6adbd9'], [.45, '#1fa6bf'], [1, '#79e6d6']]); c.fillRect(0, hz, W, sandY - hz);
    waves(c, W, hz, sandY, t, 'rgba(255,255,255,A)', 14);
    for (let i = 0; i < 70; i++) { const x = rnd(i) * W, y = hz + 6 + rnd(i + 1) * (sandY - hz - 12), a = .35 + .5 * Math.max(0, Math.sin(t * 3 + i * 1.7)); c.fillStyle = 'rgba(255,255,255,' + a.toFixed(2) + ')'; c.fillRect(x, y, 2 + rnd(i + 2) * 3, 1.5); }
    c.fillStyle = grad(c, sandY, H, [[0, '#f8ebc9'], [1, '#e2c48e']]); c.fillRect(0, sandY, W, H - sandY); foam(c, W, H, sandY, t);
    palm(c, W * .1, H * .93, H * .56, .22, t, 1); palm(c, W * .93, H * .9, H * .44, -.24, t, 5); palm(c, W * .04, H * 1.0, H * .36, .15, t, 9);
    couple(c, W, H, t, .95, null);
  }
  function countryside(c, W, H, t, sg, rg) {
    const hz = H * .5;
    c.fillStyle = grad(c, 0, hz + H * .1, [[0, '#4e8fd3'], [.55, '#f4c48a'], [1, '#ffe6b8']]); c.fillRect(0, 0, W, hz + H * .12);
    glow(c, W * .25, hz - H * .02, H * .6, '255,215,140', .8); disc(c, W * .25, hz - H * .02, H * .05, '#fff3c8');
    clouds(c, W, H, t, 5, 'rgba(255,205,190,.6)', .08, .3, .05);
    for (let i = 0; i < 4; i++) { const bx = (((t * .02 + i * .27) % 1.2) - .1) * W, by = H * (.16 + i * .045), fl = Math.sin(t * 6 + i * 2) * 4; c.strokeStyle = '#3a3340'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(bx - 7, by + fl); c.quadraticCurveTo(bx - 3, by - 3, bx, by); c.quadraticCurveTo(bx + 3, by - 3, bx + 7, by + fl); c.stroke(); }
    hill(c, W, H, hz, H * .05, .004, 1, '#8fb38f'); hill(c, W, H, hz + H * .08, H * .055, .006, 3, '#6f9f60'); hill(c, W, H, hz + H * .17, H * .05, .005, 5, '#4f8a45');
    c.fillStyle = grad(c, H * .72, H, [[0, '#86b95b'], [1, '#4a8838']]); c.fillRect(0, H * .72, W, H * .28);
    c.strokeStyle = '#6b4a2b'; c.lineWidth = Math.max(2, H * .006); const fy = H * .75; c.beginPath(); c.moveTo(0, fy); c.lineTo(W, fy); c.moveTo(0, fy + H * .025); c.lineTo(W, fy + H * .025); c.stroke(); for (let x = W * .02; x < W; x += W * .07) { c.beginPath(); c.moveTo(x, fy - H * .018); c.lineTo(x, fy + H * .05); c.stroke(); }
    for (let i = 0; i < 150; i++) { const x = rnd(i) * W, y = H * .76 + rnd(i + 3) * H * .24, L = H * .04 * (y / H), sw = Math.sin(t * 1.5 + i * .5) * 3; c.strokeStyle = i % 3 ? 'rgba(170,215,110,.65)' : 'rgba(120,180,80,.7)'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + sw * .5, y - L * .6, x + sw, y - L); c.stroke(); }
    const fc = ['#ffd54f', '#ffffff', '#ff8fb1', '#ffb74d']; for (let i = 0; i < 46; i++) { const x = rnd(i + 50) * W, y = H * .78 + rnd(i + 60) * H * .21; disc(c, x + Math.sin(t * 1.5 + i) * 2, y, 2 + y / H * 2.5, fc[i % 4]); }
    const tx = W * .86, tb = H * .8; c.fillStyle = '#5a3d22'; c.fillRect(tx - H * .015, tb - H * .28, H * .03, H * .28); [[0, -.36, .12], [-.08, -.3, .09], [.08, -.3, .09], [-.03, -.42, .08], [.05, -.4, .08]].forEach((e, i) => { disc(c, tx + e[0] * H + Math.sin(t * 1.2 + i) * 3, tb + e[1] * H, e[2] * H, i % 2 ? '#3f7a3a' : '#4a8a42'); });
    couple(c, W, H, t, .95, [255, 200, 140, .14]);
  }
  function mountain(c, W, H, t, sg, rg) {
    const hz = H * .56;
    c.fillStyle = grad(c, 0, hz, [[0, '#2a2d66'], [.45, '#a85d8c'], [.8, '#f2907f'], [1, '#ffd9a0']]); c.fillRect(0, 0, W, hz + 1);
    for (let i = 0; i < 50; i++) { const y = rnd(i + 20) * hz * .55, a = (1 - y / (hz * .55)) * (.35 + .5 * Math.sin(t * 2 + i)); c.fillStyle = 'rgba(255,255,255,' + Math.max(0, a).toFixed(2) + ')'; c.fillRect(rnd(i) * W, y, 1.6, 1.6); }
    glow(c, W * .5, hz - H * .06, H * .6, '255,190,140', .85);
    const ridge = (x, k) => { let s = 0, n = 0; for (let j = 0; j < 4; j++) { const a = 1 / (1 + j * .8); s += (1 - Math.abs(Math.sin(x * (.0035 + j * .0042) * (1 + k * .25) + k * 2.3 + j * 1.9))) * a; n += a; } return s / n; };
    const layers = [[.42, '#6c5a8e', 0], [.3, '#4a3f72', 1], [.19, '#2d2a4f', 2]];
    const top = (x, l) => hz - H * l[0] * (.35 + .65 * ridge(x * (1200 / Math.max(W, 1)), l[2]));
    layers.forEach(l => { c.fillStyle = l[1]; c.beginPath(); c.moveTo(0, hz); for (let x = 0; x <= W; x += 6) c.lineTo(x, top(x, l)); c.lineTo(W, hz); c.closePath(); c.fill(); if (l[2] === 0) { c.strokeStyle = 'rgba(255,205,170,.35)'; c.lineWidth = 1.5; c.beginPath(); for (let x = 0; x <= W; x += 6) x ? c.lineTo(x, top(x, l)) : c.moveTo(x, top(x, l)); c.stroke(); } });
    c.fillStyle = grad(c, hz, H * .9, [[0, '#f0a58a'], [.4, '#8a5c8e'], [1, '#2a2b58']]); c.fillRect(0, hz, W, H * .9 - hz);
    c.save(); c.globalAlpha = .4; layers.forEach(l => { c.fillStyle = l[1]; c.beginPath(); c.moveTo(0, hz); for (let x = 0; x <= W; x += 6) c.lineTo(x, hz + (hz - top(x, l)) * .55); c.lineTo(W, hz); c.closePath(); c.fill(); }); c.restore();
    for (let k = 0; k < 14; k++) { const y = hz + 6 + k * (H * .26 / 14) + Math.sin(t * 1.2 + k) * 1.5; c.strokeStyle = 'rgba(255,220,190,' + (.1 + k * .008) + ')'; c.lineWidth = 1; c.beginPath(); for (let x = 0; x <= W; x += 14) { const yy = y + Math.sin(x * .02 + t * 1.5 + k) * 1.5; x ? c.lineTo(x, yy) : c.moveTo(x, yy); } c.stroke(); }
    c.fillStyle = grad(c, H * .8, H, [[0, '#26363a'], [1, '#111a1c']]); c.beginPath(); c.moveTo(0, H); c.lineTo(0, H * .84); c.quadraticCurveTo(W * .3, H * .79, W * .5, H * .85); c.quadraticCurveTo(W * .75, H * .79, W, H * .84); c.lineTo(W, H); c.closePath(); c.fill();
    [[.05, .86, .3], [.12, .85, .24], [.2, .84, .16], [.9, .86, .28], [.96, .85, .22], [.82, .84, .15]].forEach(p => pine(c, W * p[0], H * p[1], H * p[2], '#0e1618'));
    couple(c, W, H, t, .97, [110, 70, 140, .3]);
  }

  /* ---------- custom scenes: a typed description becomes drawing parameters ---------- */
  const TIMES = ['dawn', 'day', 'sunset', 'dusk', 'night', 'storm'], BACKS = ['sea', 'lake', 'hills', 'mountains', 'city', 'forest', 'desert'], GROUNDS = ['sand', 'grass', 'snow', 'rock', 'city'];
  const EXTRAS = ['stars', 'moon', 'clouds', 'snowfall', 'rain', 'fireflies', 'lanterns', 'fireworks', 'aurora', 'palms', 'pines', 'flowers', 'birds', 'tree', 'campfire', 'boat', 'lighthouse', 'balloons'];
  const GROUND_FOR = { sea: 'sand', lake: 'grass', hills: 'grass', mountains: 'grass', city: 'city', forest: 'grass', desert: 'sand' };
  function sanitize(o) {
    o = o && typeof o === 'object' ? o : {};
    const back = BACKS.includes(o.back) ? o.back : 'sea';
    return { time: TIMES.includes(o.time) ? o.time : 'sunset', back, ground: GROUNDS.includes(o.ground) ? o.ground : GROUND_FOR[back], extras: Array.isArray(o.extras) ? [...new Set(o.extras.filter(e => EXTRAS.includes(e)))].slice(0, 8) : [] };
  }
  function parse(text) {
    const s = String(text || '').toLowerCase(), p = { time: 'sunset', back: 'sea', extras: [] };
    for (const [k, re] of [['storm', /storm|thunder|lightning/], ['night', /night|midnight|moonlit|moonlight|starry|stars|milky/], ['dusk', /dusk|twilight|evening/], ['dawn', /dawn|sunrise|morning|early/], ['sunset', /sunset|golden hour|sundown/], ['day', /\bday\b|daytime|afternoon|noon|sunny|bright|midday/]]) if (re.test(s)) { p.time = k; break; }
    let matched = false;
    for (const [k, re] of [['mountains', /mountain|peak|alps|himalay|cliff|glacier/], ['city', /\bcity\b|rooftop|skyline|street|town|skyscraper|urban|paris|tokyo|new york|mumbai|delhi|london|bridge/], ['desert', /desert|dune|sahara|camel/], ['forest', /forest|woods|jungle|camp|pine|christmas/], ['lake', /\blake|pond|river|waterfall|lagoon/], ['sea', /beach|\bsea\b|ocean|shore|coast|island|wave|\bbay\b|harbo|sail|boat|lighthouse/], ['hills', /countryside|village|meadow|farm|hill|field|garden|park|grass|valley|orchard|vineyard/]]) if (re.test(s)) { p.back = k; matched = true; break; }
    if (!matched && /snow|winter/.test(s)) p.back = 'hills';
    const snow = /snow|winter|frozen|\bice\b|christmas/.test(s);
    p.ground = snow ? 'snow' : GROUND_FOR[p.back];
    const X = [['stars', /\bstar|milky|night sky/], ['moon', /moon/], ['clouds', /cloud/], ['snowfall', /snow|winter/], ['rain', /rain|drizzle|monsoon|umbrella/], ['fireflies', /firefl/], ['lanterns', /lantern/], ['fireworks', /firework/], ['aurora', /aurora|northern lights/], ['palms', /palm|tropical|coconut|island/], ['pines', /pine|forest|christmas|camp|\bfir\b/], ['flowers', /flower|bloom|blossom|garden|meadow|tulip|lavender|rose/], ['birds', /bird|seagull|dove/], ['tree', /\btree|oak|banyan/], ['campfire', /campfire|bonfire|\bfire\b|camp/], ['boat', /boat|sail|ship|yacht/], ['lighthouse', /lighthouse/], ['balloons', /balloon/]];
    X.forEach(([k, re]) => { if (re.test(s)) p.extras.push(k); });
    if (p.time === 'night') { if (!p.extras.includes('stars')) p.extras.push('stars'); if (!p.extras.includes('moon')) p.extras.push('moon'); }
    if (p.time === 'storm' && !p.extras.includes('rain')) p.extras.push('rain');
    return sanitize(p);
  }
  const hex2 = h => [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16));
  const TC = { dawn: [[255, 170, 140], .25], day: [[255, 255, 255], 0], sunset: [[255, 120, 70], .3], dusk: [[70, 40, 110], .45], night: [[8, 14, 48], .72], storm: [[60, 68, 80], .55] };
  const SKY = { dawn: [[0, '#3b3a78'], [.45, '#c9729a'], [.8, '#ffb48a'], [1, '#ffe2b0']], day: [[0, '#3f9ede'], [.6, '#9fd8f0'], [1, '#eaf7fb']], sunset: [[0, '#2b2a5e'], [.35, '#7a3f7e'], [.62, '#e0627a'], [.85, '#f7a258'], [1, '#ffd98a']], dusk: [[0, '#1a1d4a'], [.5, '#5a3a7a'], [.8, '#b8587a'], [1, '#f0906a']], night: [[0, '#040815'], [.5, '#0d1a45'], [1, '#2a3b7a']], storm: [[0, '#2a2f37'], [.5, '#4b535f'], [1, '#8e98a4']] };
  const CLOUD = { dawn: 'rgba(255,190,190,.45)', day: 'rgba(255,255,255,.85)', sunset: 'rgba(255,170,190,.35)', dusk: 'rgba(140,100,170,.35)', night: 'rgba(60,70,110,.5)', storm: 'rgba(40,45,55,.8)' };
  const PEOPLE = { dawn: '#2a1630', day: '#20263a', sunset: '#2a1630', dusk: '#150c22', night: '#03050c', storm: '#12161c' };
  function ridge(x, k, W) { let s = 0, n = 0; const xx = x * (1200 / Math.max(W, 1)); for (let j = 0; j < 4; j++) { const a = 1 / (1 + j * .8); s += (1 - Math.abs(Math.sin(xx * (.0035 + j * .0042) * (1 + k * .25) + k * 2.3 + j * 1.9))) * a; n += a; } return s / n; }
  function custom(c, W, H, t, sg, rg, params) {
    const p = sanitize(params), has = e => p.extras.includes(e), tm = p.time, night = tm === 'night';
    const tc = h => { const b = hex2(h), [m, a] = TC[tm]; return 'rgb(' + b.map((v, i) => Math.round(v * (1 - a) + m[i] * a)).join(',') + ')'; };
    const hz = H * (p.back === 'city' ? .56 : .5), gy = H * ((p.back === 'sea' || p.back === 'lake') ? .78 : .72);
    c.fillStyle = grad(c, 0, hz, SKY[tm]); c.fillRect(0, 0, W, hz + 1);
    if (has('stars') || night) for (let i = 0; i < 90; i++) { const y = rnd(i + 20) * hz * .8, a = (night ? 1 : .6) * (.3 + .6 * Math.max(0, Math.sin(t * 2 + i))); c.fillStyle = 'rgba(255,255,255,' + a.toFixed(2) + ')'; c.fillRect(rnd(i) * W, y, 1.7, 1.7); }
    if (has('aurora')) for (let k = 0; k < 3; k++) for (let x = 0; x <= W; x += 6) { const y = H * (.1 + k * .06) + Math.sin(x * .004 + t * .3 + k * 2) * H * .05; const g2 = c.createLinearGradient(0, y, 0, y + H * .2); g2.addColorStop(0, k % 2 ? 'rgba(170,110,255,.16)' : 'rgba(110,255,190,.2)'); g2.addColorStop(1, 'rgba(110,255,190,0)'); c.fillStyle = g2; c.fillRect(x, y, 6, H * .2); }
    let cx = W * .5, cy = hz - H * .02, showSun = false;
    if (tm === 'day') { cx = W * .76; cy = H * .17; showSun = true; } else if (tm === 'dawn') { cx = W * .68; cy = hz - H * .01; showSun = true; } else if (tm === 'sunset') { cx = W * .36; cy = hz - H * .015; showSun = true; } else if (tm === 'dusk') { glow(c, W * .5, hz, H * .7, '255,140,110', .5); }
    if (showSun) { glow(c, cx, cy, H * .55, tm === 'day' ? '255,244,200' : '255,190,120', tm === 'day' ? .8 : .7); disc(c, cx, cy, H * .05, tm === 'day' ? '#fffbe8' : '#fff1b8'); }
    if (night || has('moon')) { const mx = night ? W * .76 : W * .2, my = night ? H * .19 : H * .2; glow(c, mx, my, H * .35, '200,215,255', night ? .5 : .25); disc(c, mx, my, H * .04, '#f4f1e0'); disc(c, mx - H * .012, my - H * .01, H * .008, 'rgba(200,200,215,.5)'); disc(c, mx + H * .014, my + H * .012, H * .006, 'rgba(200,200,215,.45)'); }
    if (has('clouds') || ['day', 'storm', 'sunset', 'dawn'].includes(tm)) clouds(c, W, H, t, tm === 'storm' ? 9 : 6, CLOUD[tm], .06, .3, .05);
    if (has('balloons')) for (let k = 0; k < 3; k++) { const bx = W * (.2 + .3 * k) + Math.sin(t * .3 + k) * 8, by = H * (.2 + .05 * k) + Math.cos(t * .4 + k) * 6, r = H * .06; disc(c, bx, by, r, 'hsl(' + (k * 110 + 10) + ',70%,55%)'); c.fillStyle = '#5a3d22'; c.fillRect(bx - r * .18, by + r * 1.15, r * .36, r * .25); c.strokeStyle = '#5a3d22'; c.lineWidth = 1; c.beginPath(); c.moveTo(bx - r * .6, by + r * .8); c.lineTo(bx - r * .18, by + r * 1.15); c.moveTo(bx + r * .6, by + r * .8); c.lineTo(bx + r * .18, by + r * 1.15); c.stroke(); }
    if (has('birds')) for (let i = 0; i < 4; i++) { const bx = (((t * .02 + i * .27) % 1.2) - .1) * W, by = H * (.16 + i * .045), fl = Math.sin(t * 6 + i * 2) * 4; c.strokeStyle = night ? '#c9d2ee' : '#3a3340'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(bx - 7, by + fl); c.quadraticCurveTo(bx - 3, by - 3, bx, by); c.quadraticCurveTo(bx + 3, by - 3, bx + 7, by + fl); c.stroke(); }
    /* field between horizon and ground */
    const snow = p.ground === 'snow', fieldCols = snow ? ['#e8f1f8', '#d3e3ee'] : p.back === 'desert' ? ['#e8c27a', '#d9a95e'] : p.back === 'city' ? ['#3a3f4a', '#2b303b'] : p.back === 'forest' ? ['#2a5a44', '#1f4535'] : p.back === 'mountains' ? ['#5f8a60', '#4a7a4a'] : ['#86b95b', '#5c9a45'];
    if (p.back !== 'sea' && p.back !== 'lake') { c.fillStyle = grad(c, hz, gy, [[0, tc(fieldCols[0])], [1, tc(fieldCols[1])]]); c.fillRect(0, hz, W, H - hz); }
    if (p.back === 'mountains') [['#7d8fb5', .4, 0], ['#5b6f98', .28, 1], ['#3d4f6f', .17, 2]].forEach(l => { c.fillStyle = tc(snow ? '#9fb2cf' : l[0]); c.beginPath(); c.moveTo(0, hz + 2); for (let x = 0; x <= W; x += 6) c.lineTo(x, hz - H * l[1] * (.35 + .65 * ridge(x, l[2], W))); c.lineTo(W, hz + 2); c.closePath(); c.fill(); });
    if (p.back === 'hills') [[hz, .05, .004, 1, '#8fb38f'], [hz + H * .08, .055, .006, 3, '#6f9f60'], [hz + H * .17, .05, .005, 5, '#4f8a45']].forEach(h => hill(c, W, H, h[0], H * h[1], h[2], h[3], tc(snow ? '#dfeaf3' : h[4])));
    if (p.back === 'desert') [[hz, .05, .004, 1, '#efd08e'], [hz + H * .09, .06, .005, 3, '#d9a95e'], [hz + H * .17, .05, .006, 5, '#c48f48']].forEach(h => hill(c, W, H, h[0], H * h[1], h[2], h[3], tc(h[4])));
    if (p.back === 'forest') for (let r = 0; r < 2; r++) for (let x = -10; x < W + 20; x += W * (r ? .035 : .028)) pine(c, x + rnd(x + r) * 14, hz + H * (r ? .07 : .02), H * (.16 + rnd(x * 3 + r) * .1) * (r ? 1.25 : 1), tc(r ? '#1c3d33' : '#2f5a4a'));
    if (p.back === 'city') { for (let x = 0; x < W; x += W * .045) { const bw = W * (.035 + rnd(x) * .03), bh = H * (.1 + rnd(x + 4) * .28); c.fillStyle = tc(rnd(x + 8) > .5 ? '#4a5268' : '#394058'); c.fillRect(x, hz - bh, bw, bh + H * .02); const lit = ['night', 'dusk', 'sunset', 'storm'].includes(tm); for (let wy = hz - bh + 6; wy < hz - 4; wy += 11) for (let wx = x + 4; wx < x + bw - 4; wx += 9) { if (rnd(wx * 7 + wy) > .55) { c.fillStyle = lit ? 'rgba(255,214,120,' + (.5 + .4 * rnd(wx + wy)).toFixed(2) + ')' : 'rgba(255,255,255,.18)'; c.fillRect(wx, wy, 4, 5); } } } }
    if (p.back === 'sea' || p.back === 'lake') {
      const sea = p.back === 'sea'; c.fillStyle = grad(c, hz, gy, [[0, tc(sea ? '#5fd3d6' : '#6fb3c6')], [.5, tc(sea ? '#1fa6bf' : '#3f7f9a')], [1, tc(sea ? '#2b8fa8' : '#2d5f7a')]]); c.fillRect(0, hz, W, gy - hz);
      if (p.ground === 'snow' || p.back === 'lake') { /* distant shore */ hill(c, W, hz + H * .02, hz - H * .005, H * .03, .006, 2, tc(snow ? '#dfeaf3' : '#5f8a60')); c.fillStyle = grad(c, hz, gy, [[0, tc(sea ? '#5fd3d6' : '#6fb3c6')], [.5, tc(sea ? '#1fa6bf' : '#3f7f9a')], [1, tc(sea ? '#2b8fa8' : '#2d5f7a')]]); c.fillRect(0, hz + H * .02, W, gy - hz - H * .02); }
      waves(c, W, hz, gy, t, 'rgba(255,255,255,A)', 14);
      if (showSun || night) for (let y = hz + 3; y < gy - 4; y += 4) { const f = (y - hz) / (gy - hz), w = (5 + f * H * .09) * (.45 + .55 * Math.abs(Math.sin(y * .37 + t * 2.2))); c.fillStyle = night ? 'rgba(220,230,255,' + (.6 - f * .35) + ')' : 'rgba(255,226,150,' + (.7 - f * .4) + ')'; c.fillRect(cx + Math.sin(y * .1 + t * 1.7) * (2 + f * 10) - w / 2, y, w, 2); }
    }
    /* ground */
    const G = { sand: ['#f0d8a8', '#c9a46e'], grass: ['#86b95b', '#4a8838'], snow: ['#f4f9fd', '#cfe0ee'], rock: ['#8a8f96', '#5a6068'], city: ['#3a3f4a', '#232731'] }[p.ground];
    c.fillStyle = grad(c, gy, H, [[0, tc(G[0])], [1, tc(G[1])]]); c.fillRect(0, gy, W, H - gy);
    if (p.ground === 'sand' && (p.back === 'sea')) foam(c, W, H, gy, t);
    if (p.ground === 'grass') for (let i = 0; i < 130; i++) { const x = rnd(i) * W, y = gy + 4 + rnd(i + 3) * (H - gy - 4), L = H * .035 * (y / H), sw = Math.sin(t * 1.5 + i * .5) * 3; c.strokeStyle = tc(i % 3 ? '#aad76e' : '#78b450'); c.lineWidth = 1.4; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + sw * .5, y - L * .6, x + sw, y - L); c.stroke(); }
    if (snow) for (let i = 0; i < 60; i++) { const a = .3 + .5 * Math.max(0, Math.sin(t * 2 + i * 1.7)); c.fillStyle = 'rgba(255,255,255,' + a.toFixed(2) + ')'; c.fillRect(rnd(i) * W, gy + rnd(i + 1) * (H - gy), 2, 2); }
    if (p.ground === 'city') { c.strokeStyle = 'rgba(255,214,120,.18)'; c.lineWidth = 2; for (let k = 0; k < 6; k++) { c.beginPath(); c.moveTo(W * (.1 + k * .16), gy); c.lineTo(W * (-.1 + k * .24), H); c.stroke(); } }
    if (has('flowers') && p.ground === 'grass') { const fc = ['#ffd54f', '#ffffff', '#ff8fb1', '#ffb74d']; for (let i = 0; i < 46; i++) { const y = gy + 8 + rnd(i + 60) * (H - gy - 8); disc(c, rnd(i + 50) * W + Math.sin(t * 1.5 + i) * 2, y, 2 + y / H * 2.5, fc[i % 4]); } }
    /* scenery */
    if (has('palms')) { palm(c, W * .1, H * .93, H * .56, .22, t, 1); palm(c, W * .93, H * .9, H * .44, -.24, t, 5); }
    if (has('pines')) [[.05, .93, .42], [.12, .95, .34], [.9, .93, .4], [.96, .95, .32]].forEach(q => pine(c, W * q[0], H * q[1], H * q[2], tc('#16352c')));
    if (has('tree')) { const tx = W * .86, tb = H * .86; c.fillStyle = tc('#5a3d22'); c.fillRect(tx - H * .015, tb - H * .3, H * .03, H * .3); [[0, -.38, .12], [-.08, -.32, .09], [.08, -.32, .09], [-.03, -.44, .08], [.05, -.42, .08]].forEach((e, i) => disc(c, tx + e[0] * H + Math.sin(t * 1.2 + i) * 3, tb + e[1] * H, e[2] * H, tc(i % 2 ? '#3f7a3a' : '#4a8a42'))); }
    if (has('boat') && (p.back === 'sea' || p.back === 'lake')) { const bx = W * .24 + Math.sin(t * .3) * 6, by = hz + H * .07 + Math.sin(t * 1.2) * 2; c.fillStyle = tc('#2b2b3a'); c.beginPath(); c.moveTo(bx - H * .04, by); c.lineTo(bx + H * .04, by); c.lineTo(bx + H * .025, by + H * .015); c.lineTo(bx - H * .028, by + H * .015); c.closePath(); c.fill(); c.fillStyle = tc('#f4f1e8'); c.beginPath(); c.moveTo(bx, by - H * .005); c.lineTo(bx, by - H * .08); c.lineTo(bx + H * .035, by - H * .005); c.closePath(); c.fill(); }
    if (has('lighthouse')) { const lx = W * .86, lb = hz + H * .03, lh = H * .2; c.fillStyle = tc('#f4f1e8'); c.beginPath(); c.moveTo(lx - lh * .07, lb); c.lineTo(lx - lh * .045, lb - lh); c.lineTo(lx + lh * .045, lb - lh); c.lineTo(lx + lh * .07, lb); c.closePath(); c.fill(); c.fillStyle = tc('#c8453a'); c.fillRect(lx - lh * .06, lb - lh * .55, lh * .12, lh * .12); c.fillStyle = '#ffe9a0'; c.fillRect(lx - lh * .035, lb - lh - lh * .07, lh * .07, lh * .07); if (['night', 'dusk', 'storm'].includes(tm)) { const a = Math.sin(t * .8); const g2 = c.createLinearGradient(lx, 0, lx + (a > 0 ? 1 : -1) * W * .5, 0); g2.addColorStop(0, 'rgba(255,240,170,.5)'); g2.addColorStop(1, 'rgba(255,240,170,0)'); c.fillStyle = g2; const by = lb - lh - lh * .035, d = (a > 0 ? 1 : -1) * W * .5 * Math.abs(a); c.beginPath(); c.moveTo(lx, by); c.lineTo(lx + d, by - H * .05); c.lineTo(lx + d, by + H * .05); c.closePath(); c.fill(); } }
    if (has('campfire')) { const fx = W * .28, fy = H * .94; c.strokeStyle = '#4a2e18'; c.lineWidth = H * .012; c.beginPath(); c.moveTo(fx - H * .04, fy); c.lineTo(fx + H * .04, fy - H * .01); c.moveTo(fx - H * .04, fy - H * .01); c.lineTo(fx + H * .04, fy); c.stroke(); glow(c, fx, fy - H * .04, H * .3, '255,150,60', .55 + .1 * Math.sin(t * 9)); [['#ff7a1a', 1], ['#ffc83a', .62], ['#fff3b0', .32]].forEach((f, i) => { const hh = H * .09 * f[1] * (1 + .15 * Math.sin(t * 8 + i * 2)); c.fillStyle = f[0]; c.beginPath(); c.moveTo(fx - H * .03 * f[1], fy); c.quadraticCurveTo(fx - H * .02 * f[1], fy - hh * .6, fx + Math.sin(t * 6 + i) * 3, fy - hh); c.quadraticCurveTo(fx + H * .02 * f[1], fy - hh * .6, fx + H * .03 * f[1], fy); c.closePath(); c.fill(); }); }
    /* people */
    couple(c, W, H, t, .95, [TC[tm][0][0], TC[tm][0][1], TC[tm][0][2], TC[tm][1] * .6]);
    /* atmosphere on top */
    if (has('fireworks')) for (let k = 0; k < 3; k++) { const u = ((t + k * 1.3) % 4) / 4, fx = W * (.25 + .25 * k) + rnd(k) * 20, fy = H * (.16 + (k % 2) * .1); for (let i = 0; i < 30; i++) { const a = i / 30 * TAU, r = u * H * .17 * (.7 + rnd(i + k) * .3); c.fillStyle = 'hsla(' + (k * 120 + 20) + ',90%,65%,' + Math.pow(1 - u, 1.5).toFixed(2) + ')'; c.fillRect(fx + Math.cos(a) * r, fy + Math.sin(a) * r + u * u * H * .05, 3, 3); } }
    if (has('lanterns')) for (let i = 0; i < 14; i++) { const lx = W * (.08 + rnd(i + 2) * .84) + Math.sin(t * .8 + i) * 10, ly = H * (1.05 - ((t * .03 + rnd(i)) % 1) * 1.1), s2 = H * (.02 + rnd(i + 6) * .015); glow(c, lx, ly, s2 * 4, '255,170,70', .5); c.fillStyle = 'rgba(255,190,90,.95)'; c.fillRect(lx - s2 * .6, ly - s2, s2 * 1.2, s2 * 1.6); c.fillStyle = 'rgba(120,60,20,.9)'; c.fillRect(lx - s2 * .6, ly - s2, s2 * 1.2, s2 * .2); }
    if (has('fireflies')) for (let i = 0; i < 36; i++) { const fx = rnd(i) * W + Math.sin(t * .6 + i * 3) * 30, fy = H * (.55 + rnd(i + 1) * .4) + Math.cos(t * .8 + i) * 15; glow(c, fx, fy, 10, '255,240,140', .5 + .5 * Math.sin(t * 2 + i * 5)); }
    if (has('snowfall') || snow) for (let i = 0; i < 110; i++) { const x = (rnd(i) * W + Math.sin(t * .7 + i) * 20 + W) % W, y = (rnd(i + 5) * H + t * (30 + rnd(i + 9) * 40)) % H; c.fillStyle = 'rgba(255,255,255,.85)'; c.beginPath(); c.arc(x, y, 1 + rnd(i + 3) * 2.2, 0, TAU); c.fill(); }
    if (has('rain')) { c.strokeStyle = 'rgba(190,210,235,.5)'; c.lineWidth = 1; for (let i = 0; i < 150; i++) { const x = (rnd(i) * W + t * 60) % W, y = (rnd(i + 5) * H + t * 520) % H; c.beginPath(); c.moveTo(x, y); c.lineTo(x - 4, y + 14); c.stroke(); } }
    if (tm === 'storm' && (t % 7) < .14) { c.fillStyle = 'rgba(255,255,255,.5)'; c.fillRect(0, 0, W, H); }
  }
  const SCENES = { beach, island, countryside, mountain };
  function drawScene(c, W, H, t, kind, sg, rg, params, looks) { LOOKS = [looks && looks.s ? sanitizeLook(looks.s, sg) : defaultLook(sg), looks && looks.r ? sanitizeLook(looks.r, rg) : defaultLook(rg)]; c.clearRect(0, 0, W, H); if (kind === 'custom') return custom(c, W, H, t, sg, rg, params || parse('')); (SCENES[kind] || beach)(c, W, H, t, sg, rg); }
  drawScene.kinds = ['beach', 'island', 'countryside', 'mountain']; drawScene.parse = parse; drawScene.sanitize = sanitize; drawScene.defaultLook = defaultLook; drawScene.sanitizeLook = sanitizeLook; drawScene.SKIN = SKIN; drawScene.HAIRC = HAIRC; drawScene.OUTC = OUTC; drawScene.person = (c, x, y, sc, look, t) => person(c, x, y, sc, look, 0, t, null, 0);
  root.drawScene = drawScene; if (typeof module !== 'undefined') module.exports = drawScene;
})(typeof window !== 'undefined' ? window : globalThis);
