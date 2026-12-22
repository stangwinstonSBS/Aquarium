/* Loads the scanned animals and reef pieces. Each asset is a small binary mesh (.aqm) plus a colour and a relief image.
   On a web server they are fetched; in the single-file build they are already inside the page as AQ.EMBED[name]. */
(function () {
  'use strict';
  var T = THREE, TY = { f4: Float32Array, i2: Int16Array, u2: Uint16Array, u4: Uint32Array, i1: Int8Array, u1: Uint8Array };
  AQ.EMBED = AQ.EMBED || null; AQ.A = {};

  function bytes(file) {
    if (AQ.EMBED) {
      var b = atob(AQ.EMBED[file]), u = new Uint8Array(b.length), i; for (i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
      AQ.EMBED[file] = null; return Promise.resolve(u.buffer);
    }
    return fetch('assets/' + file).then(function (r) { if (!r.ok) throw new Error(file + ' ' + r.status); return r.arrayBuffer(); });
  }
  function retry(file, n) { return bytes(file).catch(function (e) { if (!n || AQ.EMBED) throw e; return new Promise(function (ok) { setTimeout(ok, 1500); }).then(function () { return retry(file, n - 1); }); }); }

  /* A lighter index over the same vertices, for casting shadows: points sharing a small cell collapse into one. */
  AQ.lighter = function (geo, cells) {
    if (geo.userData.low) return geo.userData.low;
    var p = geo.attributes.position.array, ix = geo.index.array, n = p.length / 4, rep = new Uint32Array(n), map = new Map(), out = [], i, q = cells / 65534;
    for (i = 0; i < n; i++) { var k = (Math.floor((p[i * 4] + 32767) * q) * 1024 + Math.floor((p[i * 4 + 1] + 32767) * q)) * 1024 + Math.floor((p[i * 4 + 2] + 32767) * q), r = map.get(k); if (r === undefined) { map.set(k, i); r = i; } rep[i] = r; }
    for (i = 0; i < ix.length; i += 3) { var a = rep[ix[i]], b = rep[ix[i + 1]], c = rep[ix[i + 2]]; if (a !== b && b !== c && a !== c) out.push(a, b, c); }
    var g = new T.BufferGeometry(); for (k in geo.attributes) g.setAttribute(k, geo.attributes[k]); g.setIndex(new T.BufferAttribute(n > 65535 ? new Uint32Array(out) : new Uint16Array(out), 1)); return geo.userData.low = g;
  };

  AQ.texture = function (file, opt) {
    opt = opt || {};
    return retry(file, 3).then(function (buf) {
      return new Promise(function (ok, no) {
        var im = new Image(), url = URL.createObjectURL(new Blob([buf], { type: /jpg$/.test(file) ? 'image/jpeg' : 'image/webp' }));
        im.onload = function () {
          var t = new T.Texture(im); t.flipY = false; t.colorSpace = opt.srgb ? T.SRGBColorSpace : T.NoColorSpace; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.anisotropy = opt.aniso || 4;
          if (opt.repeat) t.wrapS = t.wrapT = T.RepeatWrapping;
          t.needsUpdate = true; ok(t);
        };
        im.onerror = function () { no(new Error('image ' + file)); }; im.src = url;
      });
    });
  };

  AQ.mesh = function (name) {
    return retry(name + '.aqm', 3).then(function (buf) {
      var n = new DataView(buf).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), base = 4 + n, g = new T.BufferGeometry(), k;
      var arr = {}; for (k in h.a) { var a = h.a[k]; arr[k] = new TY[a[3]](buf, base + a[0], a[1] * a[2]); }
      var P = new T.BufferAttribute(arr.p, 4, true), N = new T.BufferAttribute(arr.n, 4, true); g.setAttribute('position', P); g.setAttribute('normal', N); g.setAttribute('aP', P); g.setAttribute('aN', N); // same buffers; aP.w and aN.w carry per-animal extras
      if (arr.t) g.setAttribute('uv', new T.BufferAttribute(arr.t, 2, true));
      if (arr.j) { g.setAttribute('aJ', new T.BufferAttribute(arr.j, 4, false)); g.setAttribute('aW', new T.BufferAttribute(arr.w, 4, true)); }
      g.setIndex(new T.BufferAttribute(arr.i, 1)); g.boundingSphere = new T.Sphere(new T.Vector3(), 9);
      h.geo = g; h.arr = arr; h.name = name;
      if (arr.m) { // baked bone animation: one row per frame, three texels per bone
        var t = new T.DataTexture(arr.m, h.bones * 3, h.frames, T.RGBAFormat, T.FloatType); t.minFilter = t.magFilter = T.NearestFilter; t.needsUpdate = true; h.anim = t;
      }
      return h;
    });
  };

  /* list: names; a trailing '*' means geometry only */
  AQ.loadAll = function (list, progress) {
    var done = 0, tick = function () { progress(++done / (list.length * 3)); };
    return Promise.all(list.map(function (q) {
      var bare = /\*$/.test(q), n = q.replace('*', ''), jobs = [AQ.mesh(n).then(function (h) { tick(); return h; })];
      if (!bare) jobs.push(AQ.texture(n + '_c.webp', { srgb: true }).then(function (t) { tick(); return t; }), AQ.texture(n + '_n.webp').then(function (t) { tick(); return t; })); else { tick(); tick(); }
      return Promise.all(jobs).then(function (r) { r[0].col = r[1]; r[0].nor = r[2]; AQ.A[n] = r[0]; });
    }));
  };
})();
