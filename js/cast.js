/* Who lives here, and how the reef is laid out. Sizes are in tank units (about half a metre). */
(function () {
  'use strict';
  // [asset, x, height above floor, z, size, turn, tilt x, tilt z]
  AQ.ROCKS = [
    ['rockB', -14.6, -0.9, -10.5, [12, 9.0, 9], 0.35], ['rockC', -11.4, -0.8, -6.6, [7.5, 6.0, 6.5], 1.9], ['rockA', -14.6, -0.9, -4.0, [7, 6.5, 7], 0.5],
    ['rockB', 15.0, -0.9, -10.8, [12, 8.0, 9], -0.4], ['rockA', 12.6, -0.8, -7.0, [7.4, 6.2, 7], 2.5], ['rockC', 15.2, -0.9, -3.8, [7.5, 6.4, 7], 0.3],
    ['rockC', 1.4, -0.9, -13.6, [8.5, 4.2, 7], 1.2], ['rockA', -5.2, -0.8, -12.6, [6.5, 4.0, 6], 3.0], ['rockD', 6.2, -0.7, -11.8, [6, 4.6, 6], 0.1],
    ['rockD', 1.6, -0.45, -3.4, [1.9, 1.7, 1.9], 0.7], ['rockA', 2.7, -0.3, -2.6, [0.9, 0.8, 0.9], 5.0]
  ];
  AQ.LOOK = { bommie: { sat: 1.35, tint: [1.12, 0.98, 0.92] }, ridge: { sat: 1.0, tint: [1.0, 0.92, 0.82] }, boulder: { sat: 1.05, tint: [2.1, 1.9, 1.7] }, thicket: { sat: 1.1, tint: [1.15, 1.02, 0.86] }, barrel: { sat: 1.15, tint: [1.05, 0.92, 0.8] }, sponges: { sat: 1.2, tint: [1.7, 1.1, 0.95] }, plate: { sat: 1.1, tint: [1.0, 0.95, 0.85] }, honey: { sat: 1.1, tint: [1.4, 1.25, 1.05] }, lettuce: { sat: 1.1, tint: [1.15, 1.05, 0.95] }, brainhead: { sat: 1.05 } };
  // [asset, x, y, z, size, turn, tilt x, tilt z, 1 = measure y from the rock surface]
  AQ.CORALS = [
    ['bommie', -7.6, -1.05, -2.9, 7.6, 0.4], ['bommie', 8.9, -1.1, -4.6, 8.4, 2.7], ['bommie', -1.2, -0.75, -9.4, 5.6, 4.4],
    ['ridge', -12.0, 3.2, -6.4, 9.0, 1.2, 0.55, 0.0], ['sponges', 13.6, 3.3, -6.6, 8.6, -0.5, 0.45, 0.0],
    ['thicket', -10.6, 0.2, -0.9, 5.2, 0.2], ['thicket', 13.6, 0.1, -1.2, 5.0, -0.5], ['barrel', 4.4, -0.75, -6.4, 5.2, 0.6], ['boulder', -3.6, -0.9, -5.6, 4.2, 1.3],
    ['boulder', 11.6, -0.8, -1.4, 3.8, 1.3], ['honey', 5.6, -0.5, -1.9, 2.4, 0.4], ['brainhead', -4.2, -0.95, -1.6, 2.6, 2.6], ['lettuce', -13.6, 1.6, -2.4, 3.6, 0.4]
  ];
  var S = 1;
  var CAST = [
    // name, count, { len, speed, yr, zr ... }
    ['turtle', 1, { shy: 0.6, len: 4.6, speed: 0.42, yr: [4.5, 10], zr: [-7, 1.5], turn: 0.16, lag: 2.4, bank: 0.5, rate: 0.42, skin: [0.55, 0.035, 0, 1.4], girth: 0.9, maxPitch: 0.3 }],
    ['shark', 1, { len: 5.2, speed: 0.75, yr: [4, 10], zr: [-10, -3], turn: 0.2, lag: 2, bank: 0.35, rate: 0.5, skin: [0.45, 0.04, 0, 1], shy: 0.4 }],
    ['manta', 1, { len: 4.6, speed: 0.6, yr: [6, 11], zr: [-10, -2], turn: 0.14, lag: 2.6, bank: 0.9, rate: 1, skin: [0.4, 0.04, 0, 1], shy: 0.35, girth: 1.1, maxPitch: 0.25 }],
    ['green', 1, { len: 2.9, speed: 0.42, yr: [1.6, 8], zr: [-6, 2.5], sweep: 0.05, scull: 0.75, fin: 0.35, beat: 1.1 }],
    ['knob', 1, { len: 3.1, speed: 0.38, yr: [1.6, 8], zr: [-6, 2.5], sweep: 0.05, scull: 0.75, fin: 0.35, beat: 1.1 }],
    ['hkg', 1, { len: 3.2, speed: 0.24, shy: 0.25, yr: [1.0, 4.5], zr: [-6, 1.5], sweep: 0.07, scull: 0.4, pause: 0.6, turn: 0.35 }],
    ['barred', 1, { len: 2.4, speed: 0.36, yr: [2, 8], zr: [-6, 2], sweep: 0.08 }],
    ['boar', 1, { len: 2.2, speed: 0.28, yr: [1.6, 7], zr: [-6, 2.5], sweep: 0.05, scull: 0.5 }],
    ['file', 1, { len: 1.8, speed: 0.22, yr: [1.2, 6], zr: [-5, 2.5], sweep: 0.05, scull: 0.6 }],
    ['goat', 1, { len: 2.0, speed: 0.34, yr: [0.7, 2.2], zr: [-3, 2.5], sweep: 0.09 }],
    ['wrasse', 1, { len: 1.6, speed: 0.42, yr: [1, 5], zr: [-5, 2.5], sweep: 0.06, scull: 0.7 }],
    ['cuttle', 1, { len: 2.4, speed: 0.2, yr: [1.6, 6], zr: [-4, 2], turn: 0.3, pause: 0.6, skin: [0.36, 0.05, 0, 1.3] }],
    ['sting', 1, { len: 4.2, speed: 0.36, yr: [0.8, 3.2], zr: [-5, 2], kind: 'ray', sweep: 0.10, piv: [0.10, 0.32, 0.02], scull: 0.022, turn: 0.25, lag: 1.6, bank: 0.3, beat: 0.9, girth: 0.9, maxPitch: 0.2, skin: [0.42, 0.045, 0, 1.3] }]
  ];
  AQ.assetList = function () { if (AQ.LIST) return AQ.LIST;
    var s = {}, k; AQ.ROCKS.forEach(function (d) { s[d[0] + '*'] = 1; }); AQ.CORALS.forEach(function (d) { s[d[0]] = 1; }); CAST.forEach(function (c) { s[c[0]] = 1; });
    ['octopus', 'scorp', 'flounder', 'stripey', 'trev'].forEach(function (n) { s[n] = 1; }); return Object.keys(s);
  };
  AQ.populate = function (scene, shadow) {
    var out = [], i, k;
    CAST.forEach(function (c) { for (i = 0; i < c[1]; i++) { var o = {}; for (k in c[2]) o[k] = c[2][k]; if (i) o.len *= 0.88; out.push(new AQ.Animal(c[0], o, scene, shadow)); } });
    out.push(new AQ.Octopus({ len: 4.3, speed: 0.55, yr: [0.5, 6.5], zr: [-5, 1.5], turn: 0.3, stay: 95, sit: 0.001, level: 9, maxPitch: 0.5 }, scene, shadow));
    out.push(new AQ.Percher('scorp', { len: 1.9, speed: 0.35, yr: [0.4, 5.5], zr: [-4, 1.5], stay: 170, sit: 0.15, sweep: 0.1, camo: 0.5, fin: 0.2, skin: [0.6, 0.03, 0.5, 1.5] }, scene, shadow));
    out.push(new AQ.Percher('flounder', { len: 2.2, speed: 0.4, yr: [-1, 1.2], zr: [-3, 2.5], stay: 130, sit: 0.045, on: 'sand', sweep: 1, kind: 'flat', skin: [0.6, 0.03, 0.3, 1.3] }, scene, shadow));
    out.push(new AQ.School('stripey', 6, { len: 1.6, size: 1.05, spread: 1.7, speed: 0.4, yr: [2, 7.5], zr: [-6, 1], turn: 0.3, lag: 1.6, shy: 0.25, girth: 1 }, scene, shadow));
    out.push(new AQ.School('trev', 5, { len: 2, size: 1.9, fin: 0.3, spread: 2.2, speed: 0.75, yr: [4, 9.5], zr: [-11, -5], turn: 0.25, lag: 1.8, shy: 0.12, girth: 1 }, scene, shadow));
    out.push(new AQ.Jelly({ size: 1.25, x: 0.5, y: 8.2, z: -2.5, range: [4.5, 1.2, 2.5], trail: 3.8 }, scene));
    out.push(new AQ.Jelly({ size: 0.8, x: -3.5, y: 8.8, z: -7, range: [4, 1.2, 2], trail: 3.4, period: 2.9 }, scene));
    return out;
  };
})();
