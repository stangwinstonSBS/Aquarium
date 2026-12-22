/* Shared helpers. Everything hangs off the global AQ so the page works from file:// with no server. */
var AQ = {};
(function () {
  'use strict';

  // Small fast seeded RNG. The reef is always built from the same seed; life uses Math.random.
  AQ.rng = function (seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  AQ.TAU = Math.PI * 2;
  // Shader time wraps here. Every shader frequency is a multiple of 0.01, so the wrap is seamless
  // and float precision never decays, however many days the page stays open.
  AQ.LOOP = Math.PI * 200;

  AQ.clamp = function (x, a, b) { return x < a ? a : x > b ? b : x; };
  AQ.lerp = function (a, b, t) { return a + (b - a) * t; };
  AQ.smooth = function (a, b, x) { var t = AQ.clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  AQ.gauss = function (r) { r = r || Math.random; return Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(AQ.TAU * r()); };
  AQ.angDiff = function (a, b) { var d = (a - b) % AQ.TAU; if (d > Math.PI) d -= AQ.TAU; if (d < -Math.PI) d += AQ.TAU; return d; };

  // Monotone cubic through [[x,y],...]: smooth silhouettes without overshoot.
  AQ.curve = function (pts) {
    var n = pts.length, x = [], y = [], d = [], m = [], i;
    for (i = 0; i < n; i++) { x.push(pts[i][0]); y.push(pts[i][1]); }
    for (i = 0; i < n - 1; i++) d.push((y[i + 1] - y[i]) / (x[i + 1] - x[i]));
    m.push(d[0]);
    for (i = 1; i < n - 1; i++) m.push(d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]));
    m.push(d[n - 2]);
    return function (t) {
      if (t <= x[0]) return y[0];
      if (t >= x[n - 1]) return y[n - 1];
      var k = 0; while (t > x[k + 1]) k++;
      var h = x[k + 1] - x[k], s = (t - x[k]) / h, s2 = s * s, s3 = s2 * s;
      return (2 * s3 - 3 * s2 + 1) * y[k] + (s3 - 2 * s2 + s) * h * m[k] + (3 * s2 - 2 * s3) * y[k + 1] + (s3 - s2) * h * m[k + 1];
    };
  };

  // Value noise in 3D, used only while building geometry.
  function h3(x, y, z) {
    var n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647 - 61);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  }
  AQ.noise3 = function (x, y, z) {
    var X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z);
    x -= X; y -= Y; z -= Z;
    x = x * x * (3 - 2 * x); y = y * y * (3 - 2 * y); z = z * z * (3 - 2 * z);
    var L = AQ.lerp;
    return L(L(L(h3(X, Y, Z), h3(X + 1, Y, Z), x), L(h3(X, Y + 1, Z), h3(X + 1, Y + 1, Z), x), y),
      L(L(h3(X, Y, Z + 1), h3(X + 1, Y, Z + 1), x), L(h3(X, Y + 1, Z + 1), h3(X + 1, Y + 1, Z + 1), x), y), z) * 2 - 1;
  };
  AQ.fbm3 = function (x, y, z, o) {
    var s = 0, a = 0.5;
    for (var i = 0; i < (o || 4); i++) { s += a * AQ.noise3(x, y, z); x = x * 2.03 + 7.1; y = y * 2.03 + 3.7; z = z * 2.03 + 1.3; a *= 0.5; }
    return s;
  };

  AQ.hex = function (h) { // '#rrggbb' -> linear rgb
    h = parseInt(h.slice(1), 16);
    var f = function (v) { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return [f(h >> 16 & 255), f(h >> 8 & 255), f(h & 255)];
  };

  /* ---------- the tank ---------- */
  AQ.WORLD = { x0: -22, x1: 22, y1: 12, z0: -12, z1: 5.5, surface: 17.5 };
  AQ.floorY = function (x, z) {
    var side = AQ.smooth(9, 20, Math.abs(x)) * 0.8, back = AQ.smooth(-5, -26, z) * 1.6;
    return side + back + Math.sin(x * 0.23 + z * 0.21) * 0.2 + Math.sin(x * 0.12 - z * 0.33 + 1.7) * 0.22 - 0.2;
  };
})();
