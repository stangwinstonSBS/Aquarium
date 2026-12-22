/* Start-up, the slow camera, the light through the day, automatic quality, and everything that keeps it alive for days unattended.
   Options (add to the address, e.g. index.html?time=13):
     time=0..24     hold a fixed hour instead of following the clock     cycle=N  a whole day every N minutes
     scale=0.3..1   fix the render resolution instead of adapting        fps=30   cap the frame rate
     tv=1           run even in a TV's browser, which can crash the TV */
(function () {
  'use strict';
  var T = THREE, Q = {}, c = AQ.hex, KEY = 'aquarium-v2';
  location.search.slice(1).split('&').forEach(function (s) { var a = s.split('='); if (a[0]) Q[a[0]] = decodeURIComponent(a[1] || '1'); });
  var canvas = document.getElementById('sea'), veil = document.getElementById('veil'), renderer;
  function fail(msg) { veil.className = ''; veil.textContent = msg; }
  // A TV's browser has far too little graphics memory for this (it can restart the whole set), so stop before anything is loaded or drawn.
  if (/SMART-?TV|SmartTV|Tizen|Web0S|webOS|BRAVIA|AFT[A-Z]|HbbTV/.test(navigator.userAgent) && !Q.tv) { fail('This aquarium is too heavy for a TV’s web browser. Please open it on a computer.'); return; }
  try { renderer = new T.WebGLRenderer({ canvas: canvas, antialias: true, alpha: false, powerPreference: 'high-performance', stencil: false }); }
  catch (e) { fail('This screen’s browser cannot draw 3D (WebGL 2 is missing or turned off).'); return; }
  renderer.outputColorSpace = T.LinearSRGBColorSpace; renderer.toneMapping = T.NoToneMapping; // colour is finished in our own shaders

  var scene = new T.Scene(), camera = new T.PerspectiveCamera(36, 16 / 9, 0.5, 140), G, shadow, bubbles, life = [];

  /* ---------- light through the day, always bright enough to enjoy:
     [hour, sun, ambient top, ambient bottom, water top, water mid, water deep, glow, caustics, night, fog, sun x, rays] ---------- */
  var NIGHT = [[0.16, 0.24, 0.46], [0.10, 0.19, 0.36], [0.03, 0.05, 0.11], c('#205a8c'), c('#0d3160'), c('#041028'), [0.07, 0.17, 0.30], 0.6, 1, 0.028, -0.2, 0.4];
  var DAY = [
    [0].concat(NIGHT), [5.2].concat(NIGHT),
    [7.2, [1.0, 0.72, 0.52], [0.20, 0.29, 0.41], [0.08, 0.09, 0.13], c('#7fa7b8'), c('#22689a'), c('#062a50'), [0.38, 0.28, 0.20], 1.0, 0.1, 0.027, -0.42, 0.9],
    [9.5, [1.24, 1.12, 0.92], [0.20, 0.37, 0.48], [0.08, 0.115, 0.14], c('#2c93bd'), c('#0a5288'), c('#021f43'), [0.24, 0.34, 0.30], 1.25, 0, 0.026, -0.25, 0.7],
    [13, [1.32, 1.22, 1.03], [0.21, 0.40, 0.52], [0.085, 0.125, 0.15], c('#319dc6'), c('#0a5790'), c('#022347'), [0.27, 0.38, 0.34], 1.35, 0, 0.0255, 0.12, 0.65],
    [16.5, [1.26, 1.06, 0.80], [0.20, 0.36, 0.47], [0.08, 0.11, 0.13], c('#3a93ae'), c('#0c5080'), c('#021e40'), [0.32, 0.33, 0.24], 1.25, 0, 0.026, 0.34, 0.75],
    [18.8, [0.98, 0.62, 0.40], [0.19, 0.24, 0.38], [0.075, 0.075, 0.12], c('#a3897c'), c('#2f5f90'), c('#081f48'), [0.42, 0.24, 0.14], 1.0, 0.25, 0.027, 0.46, 0.9],
    [21].concat(NIGHT), [24].concat(NIGHT)
  ];
  var cyc = 0;
  function hour() {
    if (Q.time !== undefined && !isNaN(+Q.time)) return ((+Q.time % 24) + 24) % 24;
    if (+Q.cycle > 0) return (9 + cyc / (+Q.cycle * 60) * 24) % 24;
    var d = new Date(); return d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600;
  }
  function light() {
    var h = hour(), i = 0; while (i < DAY.length - 2 && h >= DAY[i + 1][0]) i++;
    var a = DAY[i], b = DAY[i + 1], t = AQ.smooth(a[0], b[0], h), v = function (u, k) { u.value.set(AQ.lerp(a[k][0], b[k][0], t), AQ.lerp(a[k][1], b[k][1], t), AQ.lerp(a[k][2], b[k][2], t)); }, n = function (k) { return AQ.lerp(a[k], b[k], t); };
    v(G.uSunCol, 1); v(G.uAmbTop, 2); v(G.uAmbBot, 3); v(G.uWTop, 4); v(G.uWMid, 5); v(G.uWDeep, 6); v(G.uGlow, 7);
    G.uCaus.value = n(8); G.uNight.value = n(9); G.uFog.value = n(10); G.uSunDir.value.set(n(11), 1, 0.38).normalize(); G.uGlowDir.value.set(n(11) * 1.1, 0.62, -1).normalize(); AQ.rays.material.uniforms.uRay.value = n(12) * 0.3;
  }

  /* ---------- the camera: one endless, almost unnoticeable drift between parts of the tank ----------
     each stop is [seconds to the next, eye x y z, looking at x y z, lens angle] */
  var VIEWS = AQ.VIEWS = [
    [230, 0, 5.2, 16.5, 0, 4.9, -4, 36],
    [250, -5.6, 4.2, 12.6, -7.6, 3.7, -4, 31],
    [230, -2.4, 2.9, 11.8, -1.6, 2.9, -4, 30],
    [250, 0.6, 7.2, 14.5, 0.4, 7.4, -5, 34],
    [250, 5.8, 4.6, 12.4, 7.8, 4.0, -4, 31],
    [230, 2.6, 3.2, 12.2, 2.0, 3.0, -4, 32]
  ], TOTAL = 0; VIEWS.forEach(function (v) { TOTAL += v[0]; });
  var camT = Q.at !== undefined ? +Q.at : Math.random() * TOTAL, eye = new T.Vector3(), aim = new T.Vector3();
  function view() { // closed Catmull-Rom through the stops: never stops, never jerks
    var t = camT % TOTAL, i = 0, n = VIEWS.length; while (t > VIEWS[i][0]) { t -= VIEWS[i][0]; i++; }
    t /= VIEWS[i][0]; var A = VIEWS[(i + n - 1) % n], B = VIEWS[i], C = VIEWS[(i + 1) % n], D = VIEWS[(i + 2) % n], t2 = t * t, t3 = t2 * t;
    function f(k) { return 0.5 * (2 * B[k] + (C[k] - A[k]) * t + (2 * A[k] - 5 * B[k] + 4 * C[k] - D[k]) * t2 + (3 * B[k] - A[k] - 3 * C[k] + D[k]) * t3); }
    eye.set(f(1), f(2), f(3)); aim.set(f(4), f(5), f(6)); camera.position.copy(eye); camera.lookAt(aim); var fov = f(7); if (Math.abs(camera.fov - fov) > 1e-4) { camera.fov = fov; camera.updateProjectionMatrix(); } camera.updateMatrixWorld();
    var F = AQ.focus, d = eye.distanceTo(aim) * 0.85; F.x = AQ.lerp(eye.x, aim.x, 0.85); F.y = AQ.lerp(eye.y, aim.y, 0.85); F.z = AQ.lerp(eye.z, aim.z, 0.85); F.h = Math.tan(fov * Math.PI / 360) * d; F.w = F.h * camera.aspect;
  }

  /* ---------- picture size: always 16:9, at the panel's true pixels (3840 x 2160 on a 4K screen) ---------- */
  var STEPS = [1, 0.85, 0.72, 0.6, 0.5, 0.4, 0.32], step = 0, fixed = +Q.scale > 0 ? AQ.clamp(+Q.scale, 0.1, 1) : 0;
  function resize() {
    var w = innerWidth || 1280, h = innerHeight || 720, W = Math.min(w, h * 16 / 9), H = W * 9 / 16, d = window.devicePixelRatio || 1, s = fixed || STEPS[step];
    if (Math.abs(W - w) < 3) W = w; if (Math.abs(H - h) < 3) H = h;
    var pw = Math.max(320, Math.round(Math.min(W * d, 3840) * s)), ph = Math.max(180, Math.round(pw * H / W));
    canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
    if (canvas.width !== pw || canvas.height !== ph) renderer.setSize(pw, ph, false);
    G.uRes.value.set(pw, ph); camera.aspect = pw / ph; camera.updateProjectionMatrix();
  }
  // Adaptive resolution. Drops quickly if the machine struggles; retries a sharper level rarely, waiting longer after each failure.
  var acc = 0, frames = 0, warm = 0, good = 0, retry = 900, slow = 0;
  function adapt(ms) {
    if (fixed || document.hidden) return;
    if (warm < 2500) { warm += Math.min(ms, 500); return; } // let shaders compile and caches fill first
    slow = ms > 400 ? slow + 1 : 0;
    if (slow === 1) return; // one long frame is a hiccup from the machine; two in a row is a trend
    acc += ms; frames++;
    if (frames < 75 && acc < 3000) return;
    var avg = acc / frames, want = Q.fps ? 1000 / +Q.fps : 16.7; acc = frames = 0;
    if (avg > Math.max(want * 1.25, 36) && step < STEPS.length - 1) { step += avg > 80 && step < STEPS.length - 2 ? 2 : 1; good = 0; warm = 0; retry = Math.min(retry * 2, 14400); resize(); }
    else { good += avg * 75 / 1000; if (step > 0 && good > retry && avg < Math.max(want * 1.12, 19)) { step--; good = 0; warm = 0; resize(); } }
  }

  /* ---------- frame ---------- */
  var time = Math.random() * AQ.LOOP, last = 0, nth = 0, bub = 4, minMs = 1000 / (Q.fps ? AQ.clamp(+Q.fps, 10, 120) : 60) - 2.5, co = [Math.random(), Math.random(), Math.random(), Math.random()], stopped = false, run = 0, vent = [0, 0];
  function advance(dt) {
    var i; time = (time + dt) % AQ.LOOP; camT = (camT + dt) % TOTAL; cyc = (cyc + dt) % 1e7; G.uTime.value = time;
    co[0] = (co[0] + dt * 0.0082) % 1; co[1] = (co[1] + dt * 0.0049) % 1; co[2] = (co[2] - dt * 0.0069 + 1) % 1; co[3] = (co[3] + dt * 0.0071) % 1; G.uCOff.value.set(co[0], co[1], co[2], co[3]);
    view(); for (i = 0; i < life.length; i++) life[i].update(dt);
    // now and then a thread of bubbles escapes from the reef
    bub -= dt; if (bub <= 0) { if (run <= 0) { run = 6 + Math.floor(Math.random() * 14); vent[0] = AQ.focus.x + (Math.random() - 0.5) * 12; vent[1] = -7 + Math.random() * 7; } bubbles.add(vent[0] + Math.random() * 0.1, AQ.top(vent[0], vent[1]), vent[1], 0.025 + Math.random() * Math.random() * 0.07); bub = --run > 0 ? 0.12 + Math.random() * 0.4 : 14 + Math.random() * 30; }
    bubbles.update(dt);
  }
  function cull() { // skip whatever the camera cannot see (layer 0 = picture, layer 1 = shadows)
    var e = camera.matrixWorld.elements, ty = Math.tan(camera.fov * Math.PI / 360), tx = ty * camera.aspect, nx = Math.sqrt(1 + tx * tx), ny = Math.sqrt(1 + ty * ty), i;
    for (i = 0; i < AQ.CULL.length; i++) { var c = AQ.CULL[i], x = c.p.x - e[12], y = c.p.y - e[13], z = c.p.z - e[14], r = c.r, a = x * e[0] + y * e[1] + z * e[2], b = x * e[4] + y * e[5] + z * e[6], d = -(x * e[8] + y * e[9] + z * e[10]); if (d > -r && Math.abs(a) - d * tx < r * nx && Math.abs(b) - d * ty < r * ny) c.mesh.layers.enable(0); else c.mesh.layers.disable(0); }
  }
  function draw() { light(); cull(); if (nth++ % (step > 2 ? 3 : 2) === 0) shadow.render(renderer, scene); renderer.render(scene, camera); }
  var errors = 0;
  function loop(now) {
    requestAnimationFrame(loop);
    if (stopped) return;
    var ms = now - last; if (ms < minMs) return; last = now;
    try { adapt(ms); var dt = Math.min(ms / 1000, 0.1); if (dt > 0.05) { advance(dt / 2); advance(dt / 2); } else advance(dt); draw(); errors = 0; }
    catch (e) { // never leave a frozen screen: one bad frame is skipped, a persistent fault reloads (at most once every ten minutes)
      if (++errors === 1 && window.console) console.error(e);
      if (errors > 240) { var t = 0; try { t = +sessionStorage.getItem(KEY + 'r') || 0; } catch (x) { /* */ } if (Date.now() - t > 6e5) { try { sessionStorage.setItem(KEY + 'r', Date.now()); } catch (x) { /* */ } location.reload(); } errors = 0; }
    }
  }

  /* ---------- unattended running ---------- */
  canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); stopped = true; });
  canvas.addEventListener('webglcontextrestored', function () { stopped = false; nth = 0; resize(); });
  var lock = null;
  function wake() { if (navigator.wakeLock && !document.hidden && !lock) navigator.wakeLock.request('screen').then(function (l) { lock = l; l.addEventListener('release', function () { lock = null; }); }, function () { /* not permitted here: use the system's own sleep setting */ }); }
  document.addEventListener('visibilitychange', function () { if (!document.hidden) { warm = 0; wake(); } });
  // Browsers only allow full screen after a click, so a click does that and nothing else.
  addEventListener('click', function () { var d = document.documentElement; wake(); if (!document.fullscreenElement && d.requestFullscreen) d.requestFullscreen().catch(function () { /* already kiosk, or framed */ }); });

  function start() {
    AQ.initShared(); G = AQ.G; shadow = new AQ.Shadow();
    var tx = {}, names = ['coral_mud_01', 'coral_ground_02', 'aerial_beach_01', 'coast_sand_01'], bar = document.getElementById('bar'), prog = function (f) { if (bar) bar.style.transform = 'scaleX(' + f.toFixed(3) + ')'; };
    var tex = Promise.all(names.map(function (n) { return Promise.all([AQ.texture(n + '_c.webp', { srgb: true, repeat: true, aniso: 8 }), AQ.texture(n + '_n.webp', { repeat: true, aniso: 8 })]).then(function (r) { tx[n] = { c: r[0], n: r[1] }; }); }));
    return Promise.all([tex, AQ.loadAll(AQ.assetList(), prog)]).then(function () {
      AQ.TEX = { tA: { value: tx.coral_mud_01.c }, nA: { value: tx.coral_mud_01.n }, tB: { value: tx.coral_ground_02.c }, nB: { value: tx.coral_ground_02.n } };
      resize(); view(); AQ.buildWater(scene); AQ.buildReef(scene, shadow, tx); bubbles = new AQ.Bubbles(scene); life = AQ.populate(scene, shadow);
      addEventListener('resize', resize);
      for (var i = 0; i < 200; i++) advance(0.05); camT = Q.at !== undefined ? +Q.at : camT; view(); draw(); wake(); veil.className = 'gone'; last = performance.now(); if (!Q.still) requestAnimationFrame(loop);
      AQ.debug = { renderer: renderer, scene: scene, camera: camera, life: life, advance: advance, draw: draw, view: view, setCam: function (t) { camT = t; view(); }, step: function () { return step; }, Q: Q, T: T };
    });
  }
  start().catch(function (e) { if (window.console) console.error(e); fail(location.protocol === 'file:' && !AQ.EMBED ? 'Open the single-file version (aquarium.html), or the web address. This folder version needs a web server.' : 'The aquarium could not start: ' + e.message); });
})();
