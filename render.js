// Ritar ön på en canvas. Läser simuleringen men ändrar den aldrig.
const Render = (() => {
  let cv, g, W = 0, H = 0, D = 1, U = 20, OX = 0, OY = 0, land = null, still = false, hits = [];
  const P = (x, y, z = 0) => [OX + (x - y) * U, OY + (x + y) * U * .5 - z * U];
  const poly = (pts, fill) => { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); g.fillStyle = fill; g.fill(); };
  const TAU = Math.PI * 2, mix = (a, b, t) => a + (b - a) * t, clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
  const hash = n => { n = Math.sin(n * 127.1) * 43758.5453; return n - Math.floor(n); };
  const shore = a => 7.75 + .85 * Math.cos(a - 3.86) + .3 * Math.sin(3 * a + 1) + .16 * Math.sin(5 * a);
  const blob = (k, z, dx = 0, dy = 0, rf = shore) => Array.from({ length: 96 }, (_, i) => { const a = i / 96 * TAU, r = rf(a) * k; return P(dx + Math.cos(a) * r, dy + Math.sin(a) * r, z); });
  const extrude = (k, z0, z1, side, top, dx, dy, rf) => { for (let z = z0; z < z1; z += 1.2 / U) poly(blob(k, z, dx, dy, rf), side); poly(blob(k, z1, dx, dy, rf), top); };
  const hillR = a => 2.7 + .3 * Math.sin(2 * a + 1) + .15 * Math.sin(5 * a);

  const LOOK = {
    torsten: { coat: '#f2b61f', dark: '#c98a10', hat: 'sou', skin: '#e2a883', hair: '#d9d4c8' },
    maj: { coat: '#c8412f', dark: '#96291d', hat: 'bun', skin: '#f0c4a0', hair: '#7b3f1f', apron: 1 },
    ingrid: { coat: '#22436b', dark: '#142c4a', hat: 'cap', skin: '#eab893', hair: '#e3c26d' },
    vera: { coat: '#6d3f7e', dark: '#4b2859', hat: 'specs', skin: '#c98d66', hair: '#241a1f' },
    elis: { coat: '#2f8f86', dark: '#1c645e', hat: 'hair', skin: '#f0c9ac', hair: '#a8551f' },
  };
  const HOUSES = [
    { id: 'bageri', x: 2.4, y: -3.1, w: 2.5, d: 1.9, h: 1.35, c: ['#b23a27', '#84261a'], r: ['#5b5450', '#443e3c'], n: 'Bageriet' },
    { id: 'handel', x: -3, y: -1, w: 2.4, d: 1.8, h: 1.45, c: ['#e3ab3f', '#b57f24'], r: ['#a4452f', '#7c3122'], n: 'Handelsboden' },
    { id: 'redaktion', x: -1.4, y: 4.1, w: 2.2, d: 1.7, h: 1.4, c: ['#dfe7e6', '#a9bbbd'], r: ['#3f5963', '#2d434c'], n: 'Redaktionen' },
    { id: 'sjobod', x: 5, y: .1, w: 1.9, d: 1.5, h: 1.05, c: ['#97301f', '#6c2015'], r: ['#6b6459', '#4e483f'], n: 'Sjöboden' },
    { id: 'fyrstuga', x: -5.5, y: -3.6, w: 1.5, d: 1.3, h: .95, z: 1.5, c: ['#f1efe8', '#bfc4c4'], r: ['#b23a27', '#84261a'] },
  ];
  const TREES = [];
  for (let i = 0; i < 420 && TREES.length < 46; i++) {
    const wood = i % 3, a = wood ? 2.2 + hash(i) * 1.15 : hash(i) * TAU, r = shore(a) * (wood ? .45 + hash(i + 900) * .36 : .62 + hash(i + 900) * .2);
    const x = Math.cos(a) * r, y = Math.sin(a) * r;
    if (HOUSES.some(h => Math.abs(h.x - x) < h.w / 2 + .75 && Math.abs(h.y - y) < h.d / 2 + .75) || TREES.some(t => Math.hypot(t.x - x, t.y - y) < .62)) continue;
    if (Math.hypot(x + 4.6, y + 4.2) < 3.3 || HOUSES.some(h => x - h.x > -.5 && y - h.y > 0 && Math.hypot(h.x - x, h.y - y) < 2.6)) continue;
    if (Sim.EDGES.some(([p, q]) => { const A = Sim.NODES[p], B = Sim.NODES[q], dx = B[0] - A[0], dy = B[1] - A[1], t = clamp(((x - A[0]) * dx + (y - A[1]) * dy) / (dx * dx + dy * dy), 0, 1); return Math.hypot(A[0] + dx * t - x, A[1] + dy * t - y) < .62; })) continue;
    if (Math.hypot(x, y) < 1.7) continue;
    TREES.push({ x, y, s: .8 + hash(i + 50) * .5, birch: hash(i + 77) > (wood ? .75 : .45) });
  }

  function ground() {
    const c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height;
    const old = g; g = c.getContext('2d'); g.setTransform(D, 0, 0, D, 0, 0);
    const sea = g.createLinearGradient(0, 0, 0, H); sea.addColorStop(0, '#2c8a93'); sea.addColorStop(1, '#125a6b');
    g.fillStyle = sea; g.fillRect(0, 0, W, H);
    [[1.42, '#2b8a92'], [1.27, '#3c9ea0'], [1.14, '#62b9b0']].forEach(([k, f]) => poly(blob(k, 0), f));
    extrude(1.02, 0, .16, '#c9a564', '#ecd193');
    poly(blob(.93, .17), '#e3c17c');
    extrude(.875, .17, .5, '#7a5836', '#7fae4d');
    poly(blob(.8, .5, -.15, -.15), '#8dbb55');
    for (let i = 0; i < 26; i++) { const a = hash(i + 5) * TAU, r = hash(i + 31) * 6; const [x, y] = P(Math.cos(a) * r, Math.sin(a) * r, .5); g.fillStyle = i % 2 ? '#9ac65f' : '#79a748'; g.beginPath(); g.ellipse(x, y, U * (.4 + hash(i) * .7), U * (.2 + hash(i) * .3), 0, 0, TAU); g.fill(); }
    // stigar
    g.lineCap = g.lineJoin = 'round';
    const paths = Sim.EDGES.filter(e => !e.includes('hav') && e[1] !== 'brygga');
    for (const [w, col, oy] of [[.62, '#6c9540', .06], [.52, '#d9bd84', 0]]) { g.strokeStyle = col; for (const [a, b] of paths) {
      const A = Sim.NODES[a], B = Sim.NODES[b]; if (b === 'fyr') continue;
      const p = P(A[0], A[1], .5 - oy), q = P(B[0], B[1], Math.min(B[2], .5) - oy); g.lineWidth = U * w; g.beginPath(); g.moveTo(...p); g.lineTo(...q); g.stroke(); } }
    { const [x, y] = P(0, 0, .5); g.fillStyle = '#d9bd84'; g.beginPath(); g.ellipse(x, y, U * 1.75, U * .88, 0, 0, TAU); g.fill(); g.strokeStyle = '#c4a468'; g.lineWidth = 1; for (const k of [.6, 1.1]) { g.beginPath(); g.ellipse(x, y, U * k, U * k / 2, 0, 0, TAU); g.stroke(); } }
    // berget med fyren
    extrude(1, .5, 1.05, '#77746f', '#8b8882', -4.75, -4.1, hillR); extrude(.93, 1.05, 1.5, '#6a6762', '#86b351', -4.75, -4.1, hillR);
    g.strokeStyle = '#d9bd84'; g.lineWidth = U * .42; g.beginPath(); g.moveTo(...P(-2.2, -2.1, .5)); g.lineTo(...P(-2.95, -2.75, 1.05)); g.lineTo(...P(-3.9, -3.5, 1.5)); g.stroke();
    // strandstenar
    for (let i = 0; i < 34; i++) { const a = hash(i + 200) * TAU, r = shore(a) * (.98 + hash(i + 300) * .1), [x, y] = P(Math.cos(a) * r, Math.sin(a) * r, .08), s = U * (.1 + hash(i + 400) * .2); g.fillStyle = '#69716f'; g.beginPath(); g.ellipse(x, y, s, s * .65, 0, 0, TAU); g.fill(); g.fillStyle = '#939b96'; g.beginPath(); g.ellipse(x - s * .2, y - s * .25, s * .65, s * .35, 0, 0, TAU); g.fill(); }
    // bryggan
    for (let x = 6.7; x < 9.7; x += .9) for (const y of [-.75, 0]) { const a = P(x, y, .4), b = P(x, y, -.15); g.strokeStyle = '#4a3625'; g.lineWidth = U * .11; g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); }
    poly([P(6.4, .05, .28), P(9.8, .05, .28), P(9.8, .05, .4), P(6.4, .05, .4)], '#6f5237');
    poly([P(9.8, -.85, .28), P(9.8, .05, .28), P(9.8, .05, .4), P(9.8, -.85, .4)], '#573f29');
    poly([P(6.4, -.85, .4), P(9.8, -.85, .4), P(9.8, .05, .4), P(6.4, .05, .4)], '#a98359');
    g.strokeStyle = '#80603f'; g.lineWidth = 1; for (let x = 6.6; x < 9.8; x += .24) { g.beginPath(); g.moveTo(...P(x, -.85, .4)); g.lineTo(...P(x, .05, .4)); g.stroke(); }
    g = old; land = c;
  }

  // ---------- byggnader ----------
  const lamps = [];
  function house(h, dark) {
    const z = h.z || .5, x0 = h.x - h.w / 2, x1 = h.x + h.w / 2, y0 = h.y - h.d / 2, y1 = h.y + h.d / 2, t = z + h.h, rz = t + h.d * .52, o = .16;
    poly([P(x1, y0, z), P(x1 + .7, y0 + .1, z), P(x1 + .7, y1 + .3, z), P(x0 + .5, y1 + .3, z), P(x0, y1, z)], 'rgba(30,45,20,.22)');
    poly([P(x0, y1, z), P(x1, y1, z), P(x1, y1, t), P(x0, y1, t)], h.c[0]);
    poly([P(x1, y0, z), P(x1, y1, z), P(x1, y1, t), P(x1, h.y, rz), P(x1, y0, t)], h.c[1]);
    g.strokeStyle = 'rgba(0,0,0,.09)'; g.lineWidth = 1; for (let x = x0 + .22; x < x1; x += .22) { g.beginPath(); g.moveTo(...P(x, y1, z)); g.lineTo(...P(x, y1, t)); g.stroke(); }
    g.strokeStyle = h.c[0][1] === 'd' || h.id === 'fyrstuga' ? '#8b9b9d' : '#f4efe3'; g.lineWidth = Math.max(1.2, U * .075);
    for (const [x, y] of [[x0, y1], [x1, y1], [x1, y0]]) { g.beginPath(); g.moveTo(...P(x, y, z)); g.lineTo(...P(x, y, t)); g.stroke(); }
    const win = (a, b, c, d, face) => {
      const q = (u, v) => face ? P(x1, u, v) : P(u, y1, v), pts = [q(a, c), q(b, c), q(b, d), q(a, d)];
      poly([q(a - .07, c - .07), q(b + .07, c - .07), q(b + .07, d + .07), q(a - .07, d + .07)], '#f4efe3'); poly(pts, '#38505c');
      const m = q((a + b) / 2, c), n = q((a + b) / 2, d); g.strokeStyle = '#f4efe3'; g.lineWidth = Math.max(1, U * .05); g.beginPath(); g.moveTo(...m); g.lineTo(...n); g.stroke();
      if (dark) lamps.push({ pts, id: h.id });
    };
    const mz = z + h.h * .42, tz = z + h.h * .8;
    win(x0 + .28, x0 + .72, mz, tz); if (h.w > 1.6) win(x1 - .72, x1 - .28, mz, tz); win(h.y - .24, h.y + .24, mz, tz, 1);
    poly([P(h.x - .22, y1, z), P(h.x + .22, y1, z), P(h.x + .22, y1, z + .85), P(h.x - .22, y1, z + .85)], h.id === 'handel' ? '#7c3122' : '#2f5d58');
    poly([P(x0 - o, y0 - o, t - .1), P(x1 + o, y0 - o, t - .1), P(x1 + o, h.y, rz), P(x0 - o, h.y, rz)], h.r[1]);
    poly([P(x0 - o, y1 + o, t - .12), P(x1 + o, y1 + o, t - .12), P(x1 + o, h.y, rz), P(x0 - o, h.y, rz)], h.r[0]);
    g.strokeStyle = 'rgba(255,255,255,.13)'; g.lineWidth = 1; for (let i = 1; i < 5; i++) { const k = i / 5; g.beginPath(); g.moveTo(...P(x0 - o, mix(y1 + o, h.y, k), mix(t - .12, rz, k))); g.lineTo(...P(x1 + o, mix(y1 + o, h.y, k), mix(t - .12, rz, k))); g.stroke(); }
    g.strokeStyle = '#f4efe3'; g.lineWidth = Math.max(1.2, U * .07); g.beginPath(); g.moveTo(...P(x1 + o, y1 + o, t - .12)); g.lineTo(...P(x1 + o, h.y, rz)); g.lineTo(...P(x1 + o, y0 - o, t - .1)); g.stroke();
    // skorsten
    const cx = h.x - h.w * .22, cy = h.y + .1, a = .15;
    poly([P(cx - a, cy + a, rz - .25), P(cx + a, cy + a, rz - .25), P(cx + a, cy + a, rz + .38), P(cx - a, cy + a, rz + .38)], '#a5533c');
    poly([P(cx + a, cy - a, rz - .2), P(cx + a, cy + a, rz - .25), P(cx + a, cy + a, rz + .38), P(cx + a, cy - a, rz + .38)], '#7a3a29');
    h.smoke = P(cx, cy, rz + .45);
    if (h.id === 'handel') { for (let i = 0; i < 6; i++) { const u = x0 + .1 + i * (h.w - .2) / 6, v = u + (h.w - .2) / 6; poly([P(u, y1, z + 1.12), P(v, y1, z + 1.12), P(v, y1 + .42, z + .92), P(u, y1 + .42, z + .92)], i % 2 ? '#f4efe3' : '#c8412f'); } }
  }
  function lighthouse(lit) {
    const [x, y] = P(-4.7, -4.9, 1.5), s = U, h = 4.3 * s, b = .72 * s, t = .46 * s;
    g.fillStyle = 'rgba(30,45,20,.25)'; g.beginPath(); g.ellipse(x + s * .5, y + s * .1, s * 1.1, s * .42, 0, 0, TAU); g.fill();
    const lim = (k) => mix(b, t, k), band = (k0, k1, l, d) => { for (const [f, u0, u1] of [[l, -1, 1], [d, .25, 1]]) { g.beginPath(); g.moveTo(x + lim(k0) * u0, y - h * k0); g.quadraticCurveTo(x + lim(k0) * (u0 + u1) / 2, y - h * k0 + (u0 < 0 ? lim(k0) * .62 : lim(k0) * .4), x + lim(k0) * u1, y - h * k0); g.lineTo(x + lim(k1) * u1, y - h * k1); g.quadraticCurveTo(x + lim(k1) * (u0 + u1) / 2, y - h * k1 + (u0 < 0 ? lim(k1) * .62 : lim(k1) * .4), x + lim(k1) * u0, y - h * k1); g.closePath(); g.fillStyle = f; g.fill(); } };
    for (let i = 4; i >= 0; i--) i % 2 ? band(i / 5, (i + 1) / 5, '#c8412f', '#96291d') : band(i / 5, (i + 1) / 5, '#f6f3ea', '#c3c9c9');
    const ty = y - h;
    g.fillStyle = '#2c3438'; g.beginPath(); g.ellipse(x, ty, t * 1.45, t * .62, 0, 0, TAU); g.fill();
    g.fillStyle = lit ? '#fff3b0' : '#6d8790'; g.fillRect(x - t * .75, ty - s * .75, t * 1.5, s * .72);
    g.strokeStyle = '#2c3438'; g.lineWidth = Math.max(1, s * .06); for (const u of [-.75, -.25, .25, .75]) { g.beginPath(); g.moveTo(x + t * u, ty); g.lineTo(x + t * u, ty - s * .75); g.stroke(); }
    g.strokeStyle = '#2c3438'; g.beginPath(); g.ellipse(x, ty - s * .28, t * 1.4, t * .55, 0, 0, Math.PI); g.stroke();
    g.fillStyle = '#b23a27'; g.beginPath(); g.moveTo(x - t * 1.05, ty - s * .72); g.quadraticCurveTo(x - t * .7, ty - s * 1.35, x, ty - s * 1.45); g.quadraticCurveTo(x + t * .7, ty - s * 1.35, x + t * 1.05, ty - s * .72); g.closePath(); g.fill();
    g.fillStyle = '#7f2519'; g.beginPath(); g.moveTo(x + t * .3, ty - s * .72); g.quadraticCurveTo(x + t * .35, ty - s * 1.3, x, ty - s * 1.45); g.quadraticCurveTo(x + t * .7, ty - s * 1.35, x + t * 1.05, ty - s * .72); g.fill();
    return [x, ty - s * .38];
  }
  function tree(t, wind) {
    const [x, y] = P(t.x, t.y, .5), s = U * t.s, sw = Math.sin(wind + t.x * 2) * s * .035;
    g.fillStyle = 'rgba(30,45,20,.22)'; g.beginPath(); g.ellipse(x + s * .25, y + s * .04, s * .5, s * .2, 0, 0, TAU); g.fill();
    if (t.birch) {
      g.strokeStyle = '#eceade'; g.lineWidth = s * .11; g.beginPath(); g.moveTo(x, y); g.lineTo(x + sw, y - s * 1.1); g.stroke();
      for (const [dx, dy, r, c] of [[.1, -1.15, .46, '#5f8f3a'], [-.14, -1.3, .42, '#79ab45'], [-.06, -1.6, .34, '#93c257']]) { g.fillStyle = c; g.beginPath(); g.ellipse(x + dx * s + sw * 1.5, y + dy * s, r * s, r * s * .95, 0, 0, TAU); g.fill(); }
    } else {
      g.fillStyle = '#5a3f28'; g.fillRect(x - s * .06, y - s * .3, s * .12, s * .3);
      for (let i = 0; i < 3; i++) { const w = s * (.52 - i * .12), b = y - s * (.22 + i * .48), h = s * .78, q = sw * (i + 1) * .7;
        g.fillStyle = ['#2f6b45', '#37794c', '#428955'][i]; g.beginPath(); g.moveTo(x + q, b - h); g.quadraticCurveTo(x - w * .4, b - h * .35, x - w, b); g.quadraticCurveTo(x, b + w * .35, x + w, b); g.quadraticCurveTo(x + w * .4, b - h * .35, x + q, b - h); g.fill();
        g.fillStyle = 'rgba(12,45,38,.28)'; g.beginPath(); g.moveTo(x + q, b - h); g.quadraticCurveTo(x + w * .1, b - h * .3, x + w * .15, b + w * .16); g.quadraticCurveTo(x + w * .6, b + w * .12, x + w, b); g.quadraticCurveTo(x + w * .4, b - h * .35, x + q, b - h); g.fill(); }
    }
  }
  function boat(x, y, bob, k = 1, col = '#e9e4d6') {
    const [cx, cy] = P(x, y, 0), s = U * k; g.save(); g.translate(cx, cy + bob); g.rotate(bob * .012);
    g.fillStyle = 'rgba(255,255,255,.25)'; g.beginPath(); g.ellipse(0, s * .12, s * 1.05, s * .3, 0, 0, TAU); g.fill();
    g.fillStyle = col; g.beginPath(); g.moveTo(-s * .95, -s * .3); g.quadraticCurveTo(-s * .8, s * .22, 0, s * .22); g.quadraticCurveTo(s * .7, s * .22, s * 1.05, -s * .42); g.quadraticCurveTo(0, -s * .12, -s * .95, -s * .3); g.fill();
    g.fillStyle = '#2f6f8a'; g.beginPath(); g.moveTo(-s * .95, -s * .3); g.quadraticCurveTo(0, -s * .12, s * 1.05, -s * .42); g.lineTo(s * .99, -s * .3); g.quadraticCurveTo(0, s * .02, -s * .92, -s * .17); g.fill();
    g.restore();
  }
  function ship(t, bob) {
    const [x, y] = P(11 + (1 - t) * 5, -2.4 - (1 - t) * 2, 0), s = U; g.save(); g.translate(x, y + bob);
    g.fillStyle = '#5a3322'; g.fillRect(-s * .06, -s * 4.2, s * .12, s * 3.6);
    g.fillStyle = '#f6efdc'; g.beginPath(); g.moveTo(-s * .12, -s * 4); g.quadraticCurveTo(-s * 1.9, -s * 2.2, -s * 1.7, -s * .95); g.lineTo(-s * .12, -s * .95); g.fill();
    g.fillStyle = '#dccfae'; g.beginPath(); g.moveTo(s * .14, -s * 3.8); g.quadraticCurveTo(s * 1.2, -s * 2, s * 1.6, -s * .9); g.lineTo(s * .14, -s * .95); g.fill();
    g.fillStyle = '#7f2519'; g.beginPath(); g.moveTo(-s * 1.9, -s * .75); g.quadraticCurveTo(-s * 1.7, s * .3, -s * .6, s * .32); g.lineTo(s * .8, s * .32); g.quadraticCurveTo(s * 1.6, s * .2, s * 2.2, -s * .9); g.quadraticCurveTo(0, -s * .45, -s * 1.9, -s * .75); g.fill();
    g.fillStyle = '#f2b61f'; g.beginPath(); g.moveTo(-s * 1.88, -s * .6); g.quadraticCurveTo(0, -s * .28, s * 2.1, -s * .7); g.lineTo(s * 2.03, -s * .56); g.quadraticCurveTo(0, -s * .13, -s * 1.84, -s * .46); g.fill(); g.restore();
  }

  // ---------- figurer ----------
  function person(g, id, x, y, s, o = {}) {
    const L = LOOK[id], step = o.walk ? Math.sin(o.walk) : 0, by = o.walk ? Math.abs(step) * s * .05 : 0, f = o.flip ? -1 : 1;
    g.save(); g.translate(x, y); g.scale(f, 1);
    g.fillStyle = 'rgba(20,30,20,.28)'; g.beginPath(); g.ellipse(s * .06, 0, s * .3, s * .11, 0, 0, TAU); g.fill();
    g.strokeStyle = '#2c2a2e'; g.lineCap = 'round'; g.lineWidth = s * .12;
    for (const k of [-1, 1]) { g.beginPath(); g.moveTo(k * s * .09, -s * .3); g.lineTo(k * s * .09 + step * k * s * .13, -s * .03); g.stroke(); }
    g.translate(0, -by);
    g.fillStyle = L.dark; g.beginPath(); g.roundRect(-s * .25, -s * .82, s * .5, s * .6, [s * .2, s * .2, s * .08, s * .08]); g.fill();
    g.fillStyle = L.coat; g.beginPath(); g.roundRect(-s * .25, -s * .82, s * .38, s * .6, [s * .2, s * .08, s * .04, s * .08]); g.fill();
    if (L.apron) { g.fillStyle = '#fbf7ec'; g.beginPath(); g.roundRect(-s * .15, -s * .64, s * .32, s * .4, s * .05); g.fill(); }
    if (id === 'elis') { g.fillStyle = '#f6f0e0'; g.beginPath(); g.moveTo(-s * .08, -s * .82); g.lineTo(s * .12, -s * .82); g.lineTo(s * .02, -s * .6); g.fill(); }
    if (id === 'ingrid') { g.fillStyle = '#e9b93a'; for (const q of [-.68, -.54, -.4]) { g.beginPath(); g.arc(s * .03, s * q, s * .027, 0, TAU); g.fill(); } }
    if (id === 'vera') { g.fillStyle = '#fbf7ec'; g.save(); g.translate(s * .22, -s * .5); g.rotate(-.2); g.fillRect(-s * .08, -s * .11, s * .17, s * .22); g.restore(); }
    g.strokeStyle = L.dark; g.lineWidth = s * .11; g.beginPath(); g.moveTo(-s * .2, -s * .68); g.lineTo(-s * .27 - step * s * .06, -s * (o.talk ? .52 + .1 * Math.sin(o.talk) : .42)); g.stroke();
    const hy = -s * 1.02;
    if (L.hat === 'bun') { g.fillStyle = L.hair; g.beginPath(); g.arc(-s * .1, hy - s * .25, s * .12, 0, TAU); g.fill(); }
    if (L.hat === 'specs' || L.hat === 'cap') { g.fillStyle = L.hair; g.beginPath(); g.roundRect(-s * .25, hy - s * .2, s * .42, s * .42, s * .14); g.fill(); }
    g.fillStyle = L.skin; g.beginPath(); g.arc(0, hy, s * .215, 0, TAU); g.fill();
    g.fillStyle = L.hair;
    if (L.hat === 'sou') { g.beginPath(); g.arc(s * .03, hy + s * .06, s * .2, .1, Math.PI - .1); g.fill(); }
    if (/bun|hair|specs/.test(L.hat)) { g.beginPath(); g.arc(-s * .02, hy - s * .03, s * .235, Math.PI * .9, Math.PI * 1.88); g.quadraticCurveTo(0, hy - s * .13, -s * .23, hy + s * .04); g.fill(); }
    if (L.hat === 'sou') { g.fillStyle = L.coat; g.beginPath(); g.arc(0, hy - s * .07, s * .22, Math.PI, 0); g.fill(); g.fillStyle = L.dark; g.beginPath(); g.ellipse(-s * .04, hy - s * .07, s * .34, s * .075, -.12, 0, TAU); g.fill(); }
    if (L.hat === 'cap') { g.fillStyle = L.dark; g.beginPath(); g.arc(0, hy - s * .08, s * .22, Math.PI, 0); g.fill(); g.beginPath(); g.ellipse(s * .12, hy - s * .07, s * .2, s * .05, 0, 0, TAU); g.fill(); g.fillStyle = '#e9b93a'; g.fillRect(-s * .2, hy - s * .13, s * .4, s * .045); }
    g.fillStyle = '#211c1c'; const bl = o.blink ? .1 : 1; for (const k of [.02, .14]) { g.beginPath(); g.ellipse(s * k, hy, s * .026, s * .036 * bl, 0, 0, TAU); g.fill(); }
    if (L.hat === 'specs') { g.strokeStyle = '#f2b61f'; g.lineWidth = s * .025; for (const k of [0, .155]) { g.beginPath(); g.arc(s * k, hy, s * .07, 0, TAU); g.stroke(); } }
    const m = (o.mood || 0) / 100; g.strokeStyle = '#7c3a2c'; g.lineWidth = s * .03; g.beginPath(); g.moveTo(s * .02, hy + s * .1); g.quadraticCurveTo(s * .08, hy + s * (.1 + clamp(m * .14 + .02, -.06, .08)), s * .15, hy + s * .1); g.stroke();
    g.restore();
  }
  function bubble(x, y, text, color) {
    g.font = '600 13.5px "Familjen Grotesk", system-ui, sans-serif'; const max = Math.min(220, W * .56), words = text.split(' '), lines = ['']; g.textAlign = 'left';
    for (const w of words) { const t = lines[lines.length - 1]; if (t && g.measureText(t + ' ' + w).width > max) lines.push(w); else lines[lines.length - 1] = t ? t + ' ' + w : w; }
    const w = Math.max(...lines.map(l => g.measureText(l).width)) + 20, h = lines.length * 17 + 13, bx = clamp(x - w / 2, 8, W - w - 8), byy = Math.max(64, y - h - 9);
    g.fillStyle = color; g.beginPath(); g.roundRect(bx - 1.5, byy - 1.5, w + 3, h + 3, 11.5); g.fill();
    g.fillStyle = '#fffdf7'; g.beginPath(); g.roundRect(bx, byy, w, h, 10); g.fill();
    if (byy + h < y) { g.beginPath(); g.moveTo(clamp(x - 6, bx + 8, bx + w - 20), byy + h - 1); g.lineTo(x, y); g.lineTo(clamp(x + 6, bx + 20, bx + w - 8), byy + h - 1); g.fill(); }
    g.fillStyle = '#1d2326'; lines.forEach((l, i) => g.fillText(l, bx + 10, byy + 19 + i * 17));
    return { x: bx, y: byy, w, h };
  }

  const flips = {};
  function draw(S, frac, now, sel) {
    if (!W) return;
    const T = still ? 0 : now / 1000, h = (S.t + frac) / 60 % 24;
    const dark = 1 - smooth(4.5, 7.5, h) + smooth(18.5, 21.5, h), dusk = Math.max(0, 1 - Math.abs(h - 19.6) / 2) + Math.max(0, 1 - Math.abs(h - 6) / 1.8);
    const storm = smooth(0, 25, S.storm - S.t) * (S.storm ? 1 : 0), fog = smooth(0, 60, S.fog - S.t);
    lamps.length = 0; hits = [];
    g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(land, 0, 0); g.setTransform(D, 0, 0, D, 0, 0);
    // vågor
    g.lineCap = 'round'; g.lineWidth = Math.max(1, U * .06);
    for (let i = 0; i < 64; i++) { const x = hash(i) * W, y = hash(i + 100) * H, a = Math.sin(T * (.5 + storm) + i * 2.1); if (a < 0) continue;
      const vx = (x - OX) / U, vy = (y - OY) / U * 2, r = Math.hypot((vx + vy) / 2, (vy - vx) / 2); if (r < shore(Math.atan2(vy - vx, vx + vy)) * 1.16) continue;
      g.strokeStyle = `rgba(225,248,245,${a * (.3 + storm * .35)})`; const w = U * (.3 + hash(i + 7) * .5) * (1 + storm * .6); g.beginPath(); g.moveTo(x - w, y); g.quadraticCurveTo(x - w / 2, y - U * .16 * (1 + storm), x, y); g.quadraticCurveTo(x + w / 2, y - U * .16 * (1 + storm), x + w, y); g.stroke(); }
    for (let i = 0; i < 2; i++) { const k = 1.035 + .05 * ((T * .12 + i / 2) % 1), pts = blob(k, 0); g.strokeStyle = `rgba(240,255,250,${.55 * (1 - (T * .12 + i / 2) % 1) + .1})`; g.lineWidth = U * .09; g.beginPath(); pts.forEach((p, j) => j ? g.lineTo(...p) : g.moveTo(...p)); g.closePath(); g.stroke(); }

    // allt som står på ön, sorterat bakifrån och fram
    const q = [], wind = T * (1.2 + storm * 5) * (1 + storm);
    HOUSES.forEach(b => q.push([b.x + b.y, () => house(b, dark > .35)]));
    TREES.forEach(t => q.push([t.x + t.y, () => tree(t, wind)]));
    let beam; q.push([-9.6, () => { beam = lighthouse(S.lamp); }]);
    q.push([.05, () => {   // brunnen på torget
      const [x, y] = P(0, 0, .5), s = U * .8; g.fillStyle = '#6d7674'; g.beginPath(); g.ellipse(x, y, s * .5, s * .25, 0, 0, Math.PI); g.lineTo(x - s * .5, y - s * .4); g.lineTo(x + s * .5, y - s * .4); g.lineTo(x + s * .5, y); g.fill(); g.fillStyle = '#a3aca8'; g.beginPath(); g.ellipse(x, y - s * .4, s * .5, s * .25, 0, 0, TAU); g.fill(); g.fillStyle = '#1b4350'; g.beginPath(); g.ellipse(x, y - s * .4, s * .36, s * .17, 0, 0, TAU); g.fill();
      g.strokeStyle = '#5a3f28'; g.lineWidth = s * .09; for (const k of [-1, 1]) { g.beginPath(); g.moveTo(x + k * s * .43, y - s * .38); g.lineTo(x + k * s * .43, y - s * 1.2); g.stroke(); } g.fillStyle = '#b23a27'; g.beginPath(); g.moveTo(x - s * .68, y - s * 1.1); g.lineTo(x, y - s * 1.62); g.lineTo(x + s * .68, y - s * 1.1); g.fill(); }]);
    const bob = Math.sin(T * 1.7) * U * .07 * (1 + storm * 2.5), pos = {}; let atSea = false;
    const seat = {};
    for (const id of Sim.IDS) {
      const p = S.p[id], x = mix(p.px, p.x, frac), y = mix(p.py, p.y, frac), z = mix(p.pz, p.z, frac), out = x > 9.32 && y > -.35;
      let ox = 0, oy = 0; const n = Math.round(x * 3) + ',' + Math.round(y * 3), k = seat[n] = (seat[n] ?? -1) + 1;
      if (k) { ox = [0, .5, -.5, .75, -.75][k]; oy = -ox * .6; } else if (p.talk <= S.t && !p.path.length) ox = .12;
      const dx = (p.x - p.px) - (p.y - p.py); if (Math.abs(dx) > .01) flips[id] = dx < 0; else if (p.talk > S.t && pos[p.with]) flips[id] = pos[p.with][0] < P(x + ox, y + oy)[0];
      if (out) { atSea = true; pos[id] = P(x, y, 0); pos[id][1] += bob - U * .1; q.push([x + y + 1, () => { person(g, id, pos[id][0], pos[id][1], cs(), { mood: p.mood }); boat(x, y, bob); }]); }
      else { pos[id] = P(x + ox, y + oy, z); if (Sim.sleeping(p)) { q.push([99, () => { const b = HOUSES.find(b => b.id === (p.node === 'fyr' ? 'fyrstuga' : p.node)); if (b) { g.fillStyle = '#fffdf7'; g.font = `700 ${Math.max(12, U * .55)}px "Familjen Grotesk", sans-serif`; g.textAlign = 'center'; const c = (T * .35 + b.x) % 1; g.globalAlpha = still ? .8 : Math.sin(c * Math.PI); g.fillText('z', b.smoke[0] + U * (.6 + c * .3), b.smoke[1] - U * c * .9); g.globalAlpha = 1; } }]); pos[id] = null; continue; }
        q.push([x + y + ox + oy + .3, () => { const [a, b] = pos[id];
          if (sel === id) { g.strokeStyle = '#ffd23f'; g.lineWidth = 2.5; g.beginPath(); g.ellipse(a, b, cs() * .42, cs() * .19, 0, 0, TAU); g.stroke(); }
          person(g, id, a, b, cs(), { walk: p.path.length && p.talk <= S.t ? T * 9 + b : 0, talk: p.talk > S.t && !still ? T * 7 : 0, flip: flips[id], mood: p.mood, blink: (T + a) % 4 < .12 && !still }); }]); }
      hits.push({ id, x: pos[id][0], y: pos[id][1] - cs() * .6, r: Math.max(22, cs() * .7) });
    }
    if (!atSea) q.push([11, () => boat(10.6, .9, bob)]);
    if (S.ship > S.t) q.push([6, () => ship(smooth(0, 30, S.ship - S.t) * smooth(0, 25, 420 - (S.ship - S.t) + 2), bob)]);
    if (S.bottle) { const k = clamp((S.t + frac - S.bottle.from) / 60, 0, 1); q.push([20, () => { const [x, y] = P(mix(6.8, 4.2, k), mix(10.5, 5.3, k), .1), s = U * 1.1; g.save(); g.translate(x, y + (k < 1 ? bob * 2 : 0)); g.rotate(.9 + (k < 1 ? Math.sin(T * 2) * .25 : 0)); g.fillStyle = '#3f8f5b'; g.beginPath(); g.roundRect(-s * .17, -s * .5, s * .34, s * .55, s * .1); g.fill(); g.fillRect(-s * .07, -s * .72, s * .14, s * .3); g.fillStyle = '#fbf7ec'; g.fillRect(-s * .09, -s * .4, s * .16, s * .36); g.fillStyle = '#a9713f'; g.fillRect(-s * .06, -s * .8, s * .12, s * .12); g.restore(); }]); }
    q.sort((a, b) => a[0] - b[0]).forEach(e => e[1]());
    // rök
    const busy = { bageri: S.p.maj.act.id === 'bakar', handel: h > 7 && h < 21, redaktion: S.p.vera.act.id === 'skriver', fyrstuga: h > 17 };
    for (const b of HOUSES) if (busy[b.id]) for (let i = 0; i < 5; i++) { const k = (T * .16 + i / 5) % 1; g.fillStyle = `rgba(245,243,238,${.42 * (1 - k)})`; g.beginPath(); g.arc(b.smoke[0] + k * U * (1.1 + storm * 3) + Math.sin(k * 7 + i) * U * .1, b.smoke[1] - k * U * 2 * (1 - storm * .6), U * (.12 + k * .34), 0, TAU); g.fill(); }
    if (!still && storm < .3 && dark < .6) for (let i = 0; i < 4; i++) { const a = T * .13 + i * 1.7, x = OX + Math.cos(a) * U * (6 + i), y = OY - U * (5 - i * 1.6) + Math.sin(a * 1.7) * U * 2, f = Math.sin(T * 6 + i) * U * .16; g.strokeStyle = '#fdfdf8'; g.lineWidth = Math.max(1.4, U * .08); g.beginPath(); g.moveTo(x - U * .36, y - f); g.quadraticCurveTo(x - U * .15, y - U * .14, x, y); g.quadraticCurveTo(x + U * .15, y - U * .14, x + U * .36, y - f); g.stroke(); }

    // ljuset
    g.globalCompositeOperation = 'multiply';
    if (dusk > .02) { g.fillStyle = `rgba(255,176,120,${clamp(dusk * .5, 0, .5)})`; g.fillRect(0, 0, W, H); }
    if (dark > .01) { g.fillStyle = `rgba(38,52,104,${clamp(dark, 0, 1) * .8})`; g.fillRect(0, 0, W, H); }
    if (storm > .01) { g.fillStyle = `rgba(70,84,100,${storm * .62})`; g.fillRect(0, 0, W, H); }
    g.globalCompositeOperation = 'source-over';
    const glow = (x, y, r, c) => { const s = g.createRadialGradient(x, y, 0, x, y, r); s.addColorStop(0, c); s.addColorStop(1, 'rgba(255,190,80,0)'); g.fillStyle = s; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
    if (dark > .35) {
      for (const l of lamps) { const who = { bageri: 'maj', handel: 'elis', redaktion: 'vera', sjobod: 'torsten', fyrstuga: 'ingrid' }[l.id]; if (Sim.sleeping(S.p[who])) continue; poly(l.pts, '#ffd873'); const [x, y] = l.pts[0]; glow(x, y, U * 1.3, `rgba(255,205,95,${.34 * dark})`); }
      for (const id of Sim.IDS) if (pos[id]) { const [x, y] = pos[id]; glow(x + cs() * .3, y - cs() * .4, U * 1.9, `rgba(255,206,110,${.5 * dark})`); g.fillStyle = '#fff0b3'; g.beginPath(); g.arc(x + cs() * .32, y - cs() * .38, cs() * .08, 0, TAU); g.fill(); }
    }
    if (S.lamp && beam) { const a = still ? .6 : T * .55, R = Math.hypot(W, H); glow(beam[0], beam[1], U * 3.6, 'rgba(255,244,190,.9)');
      for (const o of [0, Math.PI]) { const e = [beam[0] + Math.cos(a + o) * R, beam[1] + Math.sin(a + o) * R * .5], w = R * .11, s = g.createRadialGradient(...beam, 0, ...beam, R * .8); s.addColorStop(0, 'rgba(255,246,200,.62)'); s.addColorStop(1, 'rgba(255,246,200,0)'); g.fillStyle = s; g.beginPath(); g.moveTo(...beam); g.lineTo(e[0] - Math.sin(a + o) * w, e[1] + Math.cos(a + o) * w * .5); g.lineTo(e[0] + Math.sin(a + o) * w, e[1] - Math.cos(a + o) * w * .5); g.fill(); } }
    if (fog > .01) { g.fillStyle = `rgba(214,224,226,${.34 * fog})`; g.fillRect(0, 0, W, H); for (let i = 0; i < 9; i++) { const x = ((hash(i) * W * 1.6 + T * (7 + i)) % (W * 1.6)) - W * .3, y = H * (.12 + hash(i + 40) * .8), r = Math.max(W, H) * (.2 + hash(i + 9) * .14), s = g.createRadialGradient(x, y, 0, x, y, r); s.addColorStop(0, `rgba(236,241,241,${.55 * fog})`); s.addColorStop(1, 'rgba(236,241,241,0)'); g.fillStyle = s; g.fillRect(x - r, y - r, r * 2, r * 2); } }
    if (storm > .01) { g.strokeStyle = `rgba(215,230,240,${.42 * storm})`; g.lineWidth = 1.2; g.beginPath(); for (let i = 0; i < 170; i++) { const x = (hash(i) * W * 1.3 + T * 260) % (W * 1.3) - W * .1, y = (hash(i + 70) * H + T * 820) % H; g.moveTo(x, y); g.lineTo(x + 6, y + 19); } g.stroke(); }

    // namn och pratbubblor ligger ovanpå ljuset
    g.textAlign = 'center'; g.lineJoin = 'round';
    const tag = (s, x, y, size) => { g.font = `600 ${size}px "Familjen Grotesk", system-ui, sans-serif`; g.strokeStyle = 'rgba(16,42,48,.72)'; g.lineWidth = 3.5; g.strokeText(s, x, y); g.fillStyle = '#fffdf4'; g.fillText(s, x, y); };
    if (W > 560) { for (const b of HOUSES) if (b.n) { const [x, y] = P(b.x + b.w / 2 + .15, b.y + b.d / 2 + .15, .5); tag(b.n, x, y + 16, 13); } }
    for (const id of Sim.IDS) if (pos[id] && (sel === id || W > 560 && !S.say.some(s => s.w === id && s.from <= S.t))) tag(Sim.PEOPLE[id].name, pos[id][0], pos[id][1] - cs() * 1.5, 13);
    const boxes = []; for (const s of S.say.filter(s => s.from <= S.t && s.to > S.t && pos[s.w]).slice(-3)) { let y = pos[s.w][1] - cs() * 1.42; for (const b of boxes) if (Math.abs(b.x + b.w / 2 - pos[s.w][0]) < b.w && Math.abs(b.y - y) < 70) y = b.y - 4; boxes.push(bubble(pos[s.w][0], y, s.tx, LOOK[s.w].coat)); }
  }
  const cs = () => Math.max(U * 1.12, 21);
  function size() {
    const r = cv.getBoundingClientRect(); if (!r.width || !r.height) return; D = Math.min(2, devicePixelRatio || 1); W = r.width; H = r.height; cv.width = W * D; cv.height = H * D;
    U = Math.min(W / 24.2, (H - 70) / 18.6); OX = W * .5 - U * .1; OY = 48 + (H - 70) * .5 + U * 1.6; ground();
  }
  return { init(c) { cv = c; g = c.getContext('2d'); size(); }, size, draw, person, LOOK, calm: v => { still = v; },
    pick(x, y) { return hits.map(h => [Math.hypot(h.x - x, h.y - y) - h.r, h.id]).filter(h => h[0] < 0).sort((a, b) => a[0] - b[0])[0]?.[1]; } };
})();
