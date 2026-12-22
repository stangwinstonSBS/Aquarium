/* The reef: scanned rock and coral set on a sand floor, plus the map the animals use to steer round it and rest on it. */
(function () {
  'use strict';
  var T = THREE;

  /* what stands where: [asset, x, y above floor, z, size (sx, sy, sz or one number), turn, tilt x, tilt z] */
  AQ.ROCKS = AQ.ROCKS || [];
  AQ.CORALS = AQ.CORALS || [];

  var VS = 'uniform vec3 uC;uniform float uS;varying vec3 vP,vN,vL;varying float vA;varying vec2 vU;void main(){vec3 p=uC+position*uS;vA=POSW;vU=uv;vL=p;vec4 w=modelMatrix*vec4(p,1.);vP=w.xyz;vN=normalize(mat3(NM)*normal);gl_Position=projectionMatrix*viewMatrix*w;}';
  function vs(h) { return 'uniform mat3 NM;attribute vec4 aP;\n' + VS.replace('POSW', 'aP.w'); }

  AQ.TRI = [
    'uniform sampler2D tA,nA,tB,nB;',
    'vec3 triC(sampler2D t,vec3 p,vec3 w){return texture2D(t,p.zy).rgb*w.x+texture2D(t,p.xz).rgb*w.y+texture2D(t,p.xy).rgb*w.z;}',
    // rg tilt, b crevice; returns the bent normal and writes crevice darkening
    'vec3 triN(sampler2D t,vec3 p,vec3 w,vec3 N,float k,out float ao){vec3 a=texture2D(t,p.zy).rgb,b=texture2D(t,p.xz).rgb,c=texture2D(t,p.xy).rgb;ao=a.b*w.x+b.b*w.y+c.b*w.z;a.rg=(a.rg-.5)*2.*k;b.rg=(b.rg-.5)*2.*k;c.rg=(c.rg-.5)*2.*k;return normalize(N+vec3(0.,a.g,a.r)*w.x+vec3(b.r,0.,b.g)*w.y+vec3(c.r,c.g,0.)*w.z);}'
  ].join('\n');

  var ROCK_FS = AQ.TRI + [
    'varying vec3 vP,vN,vL;varying float vA;varying vec2 vU;void main(){vec3 N=normalize(vN);vec3 w=pow(abs(N),vec3(5.));w/=w.x+w.y+w.z;vec3 p=vP*.34+.13;',
    'float n1=texture2D(uNoise,vP.xz*.043+vP.y*.031).r,n2=texture2D(uNoise,vP.xy*.12+vP.z*.09+.4).r,n3=texture2D(uNoise,vP.zy*.31+vP.x*.27).r;',
    'float k=smoothstep(.42,.6,n1*.6+n3*.4);float a1,a2;vec3 A=triC(tA,p,w),B=triC(tB,p*1.27+.4,w);vec3 M=triN(nA,p,w,N,1.15,a1),M2=triN(nB,p*1.27+.4,w,N,1.1,a2);vec3 c=mix(A,B,k);N=normalize(mix(M,M2,k));float ao=vA*mix(a1,a2,k);',
    'float g=dot(c,vec3(.3,.6,.1));c=mix(vec3(g),c,.62)*.92;',
    // living crust: pink coralline algae in the shade and patches, olive turf where light falls
    'float up=smoothstep(.1,.85,N.y);float pk=smoothstep(.5,.66,n2*.65+n3*.35)*(1.-up*.55);c=mix(c,vec3(.50,.20,.30)*(.35+g*2.1),pk*.62);',
    'float tf=smoothstep(.42,.62,n3*.6+n1*.4)*up;c=mix(c,vec3(.22,.24,.10)*(.3+g*2.2),tf*.5);c=mix(c,vec3(.56,.50,.40)*(.5+g),smoothstep(.62,.72,n2)*.35);',
    'gl_FragColor=finish(fogged(shade(c,N,vP,ao*ao*.9+.1*vA,.72,.03,0.),vP),1.);}'
  ].join('\n');

  var SCAN_FS = AQ.TRI + [
    'uniform sampler2D tC,tN;uniform vec3 uTint;uniform float uSat,uFuzz;varying vec3 vP,vN,vL;varying float vA;varying vec2 vU;void main(){vec3 c=texture2D(tC,vU).rgb;c=mix(texture2D(tC,vU,5.).rgb*.7+vec3(.03,.026,.02),c,smoothstep(.0,.015,dot(c,vec3(.33))));vec3 t=texture2D(tN,vU).rgb*2.-1.;vec3 N0=normalize(vN);vec3 N=bump(N0,vP,vU,vec3(t.xy*1.35,t.z));',
    // grain finer than the scan could record, so close-ups stay crisp
    'vec3 w=pow(abs(N0),vec3(4.));w/=w.x+w.y+w.z;float a;N=triN(nB,vP*1.9,w,N,.34,a);',
    // the scans were lit by blue sea water: take that cast back out, our own water adds its own
    'c.b=min(c.b,max(c.r,c.g)*.92+.004);c.g=min(c.g,c.r*1.45+.01);float g=dot(c,vec3(.3,.6,.1));c=max(mix(vec3(g),c,uSat),0.)*uTint*mix(.72,1.12,a);',
    'gl_FragColor=finish(fogged(shade(c,N,vP,vA,.62,.035,uFuzz),vP),1.);}'
  ].join('\n');

  var SAND_FS = AQ.TRI + [
    'uniform sampler2D tO;varying vec3 vP,vN;void main(){vec2 u=vP.xz;float d=distance(cameraPosition,vP);vec3 r=texture2D(nA,u*.085).rgb;vec3 f=texture2D(nB,u*.31).rgb,f2=texture2D(nB,u.yx*1.13+.3).rgb;',
    'float n=texture2D(uNoise,u*.031).r,m=texture2D(uNoise,u*.11+.5).r;float rp=smoothstep(.3,.62,n);vec2 q=(r.rg-.5)*2.6*rp+(f.rg-.5)*1.25+(f2.rg-.5)*.8*smoothstep(26.,8.,d);vec3 N=normalize(vN+vec3(q.x,0.,-q.y));',
    'vec3 c=mix(texture2D(tA,u*.085).rgb*vec3(1.0,.96,.86),texture2D(tB,u*.31).rgb*1.9,.42+.2*m);float g=dot(c,vec3(.3,.6,.1));c=mix(vec3(g),c,.8)*vec3(1.02,.98,.88)*(.86+.3*m);',
    'float oc=texture2D(tO,vec2((vP.x+24.)/48.,(vP.z+22.)/32.)).r;vec3 V=normalize(vP-cameraPosition);vec3 o=fogged(shade(c*.92,N,vP,mix(f.b,1.,.3)*oc,.8,.03,0.),vP);gl_FragColor=finish(mix(o,water(V),smoothstep(24.,40.,d)),1.);}'
  ].join('\n');

  var DVS = 'uniform vec3 uC;uniform float uS;void main(){gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(uC+position*uS,1.);}';

  /* ---------- solid map: distance to the nearest rock or floor, and the height you could sit on ---------- */
  var GX = 96, GY = 32, GZ = 64, H = 0.5, OX = -24, OY = -1.5, OZ = -22, dist = new Float32Array(GX * GY * GZ).fill(1e6);
  var HX = 384, HZ = 256, HS = 0.125, hmap = new Float32Array(HX * HZ).fill(-9);
  function stamp(x, y, z) {
    var i = Math.floor((x - OX) / H), j = Math.floor((y - OY) / H), k = Math.floor((z - OZ) / H);
    if (i >= 0 && j >= 0 && k >= 0 && i < GX && j < GY && k < GZ) dist[(k * GY + j) * GX + i] = 0;
    i = Math.floor((x - OX) / HS); k = Math.floor((z - OZ) / HS); if (i >= 0 && k >= 0 && i < HX && k < HZ && y > hmap[k * HX + i]) hmap[k * HX + i] = y;
  }
  function solid(h, m) {
    var p = h.arr.p, ix = h.arr.i, s = h.s / 32767, v = [new T.Vector3(), new T.Vector3(), new T.Vector3()], q = new T.Vector3(), i, j, a, b;
    for (i = 0; i < ix.length; i += 3) {
      for (j = 0; j < 3; j++) { a = ix[i + j] * 4; v[j].set(h.c[0] + p[a] * s, h.c[1] + p[a + 1] * s, h.c[2] + p[a + 2] * s).applyMatrix4(m); }
      var n = Math.min(24, Math.ceil(Math.max(v[0].distanceTo(v[1]), v[0].distanceTo(v[2]), v[1].distanceTo(v[2])) / 0.1));
      for (a = 0; a <= n; a++) for (b = 0; b <= n - a; b++) { q.copy(v[0]).multiplyScalar(1 - (a + b) / n).addScaledVector(v[1], a / n).addScaledVector(v[2], b / n); stamp(q.x, q.y, q.z); }
    }
  }
  function edt(f, n, o, st) { // exact squared distance along one line
    var d = edt.d, v = edt.v, z = edt.z, k = 0, q, s; v[0] = 0; z[0] = -1e9; z[1] = 1e9;
    for (q = 1; q < n; q++) { do { s = ((f[o + q * st] + q * q) - (f[o + v[k] * st] + v[k] * v[k])) / (2 * q - 2 * v[k]); } while (s <= z[k] && --k >= 0); k++; v[k] = q; z[k] = s; z[k + 1] = 1e9; }
    k = 0; for (q = 0; q < n; q++) { while (z[k + 1] < q) k++; d[q] = (q - v[k]) * (q - v[k]) + f[o + v[k] * st]; }
    for (q = 0; q < n; q++) f[o + q * st] = d[q];
  }
  edt.d = new Float64Array(128); edt.v = new Int32Array(128); edt.z = new Float64Array(129);
  function finishMap() {
    var i, j, k, x, z;
    for (k = 0; k < GZ; k++) for (i = 0; i < GX; i++) { var f = AQ.floorY(OX + (i + 0.5) * H, OZ + (k + 0.5) * H); for (j = 0; j < GY; j++) if (OY + (j + 0.5) * H <= f) dist[(k * GY + j) * GX + i] = 0; }
    // anything under a rock's top is inside the rock unless there is open water beneath an overhang; close small gaps only
    for (k = 0; k < GZ; k++) for (j = 0; j < GY; j++) edt(dist, GX, (k * GY + j) * GX, 1);
    for (k = 0; k < GZ; k++) for (i = 0; i < GX; i++) edt(dist, GY, k * GY * GX + i, GX);
    for (j = 0; j < GY; j++) for (i = 0; i < GX; i++) edt(dist, GZ, j * GX + i, GX * GY);
    for (i = 0; i < dist.length; i++) dist[i] = Math.sqrt(dist[i]) * H;
    for (z = 0; z < HZ; z++) for (x = 0; x < HX; x++) { i = z * HX + x; hmap[i] = Math.max(hmap[i], AQ.floorY(OX + (x + 0.5) * HS, OZ + (z + 0.5) * HS)); }
  }
  /* distance from a point to the nearest solid thing, smooth between grid cells */
  AQ.clear = function (x, y, z) {
    var a = AQ.clamp((x - OX) / H - 0.5, 0, GX - 1.01), b = AQ.clamp((y - OY) / H - 0.5, 0, GY - 1.01), c = AQ.clamp((z - OZ) / H - 0.5, 0, GZ - 1.01), i = a | 0, j = b | 0, k = c | 0, o = (k * GY + j) * GX + i, X = GX, XY = GX * GY;
    a -= i; b -= j; c -= k;
    var p = dist[o] * (1 - a) + dist[o + 1] * a, q = dist[o + X] * (1 - a) + dist[o + X + 1] * a, r = dist[o + XY] * (1 - a) + dist[o + XY + 1] * a, s = dist[o + XY + X] * (1 - a) + dist[o + XY + X + 1] * a;
    return (p * (1 - b) + q * b) * (1 - c) + (r * (1 - b) + s * b) * c;
  };
  AQ.top = function (x, z) { // height of the uppermost surface
    var a = AQ.clamp((x - OX) / HS - 0.5, 0, HX - 1.01), c = AQ.clamp((z - OZ) / HS - 0.5, 0, HZ - 1.01), i = a | 0, k = c | 0, o = k * HX + i; a -= i; c -= k;
    return (hmap[o] * (1 - a) + hmap[o + 1] * a) * (1 - c) + (hmap[o + HX] * (1 - a) + hmap[o + HX + 1] * a) * c;
  };

  AQ.heightTex = function (rounds, sink) { // the resting surface, softened a little so arms bridge small cracks
    var a = new Float32Array(hmap), b = new Float32Array(HX * HZ), n, x, z;
    for (n = 0; n < (rounds || 3); n++) { for (z = 1; z < HZ - 1; z++) for (x = 1; x < HX - 1; x++) { var o = z * HX + x; b[o] = Math.max(a[o] - (sink || 0.05) / Math.max(1, (rounds || 3) / 6), (a[o] * 4 + 2 * (a[o - 1] + a[o + 1] + a[o - HX] + a[o + HX]) + a[o - HX - 1] + a[o - HX + 1] + a[o + HX - 1] + a[o + HX + 1]) / 16); } a.set(b); }
    var t = new T.DataTexture(a, HX, HZ, T.RedFormat, T.FloatType); t.minFilter = t.magFilter = T.NearestFilter; t.needsUpdate = true; return t;
  };

  function shared(tex) { return { tA: { value: tex.coral_mud_01.c }, nA: { value: tex.coral_mud_01.n }, tB: { value: tex.coral_ground_02.c }, nB: { value: tex.coral_ground_02.n } }; }
  function geo(h) { if (!h.geo.attributes.uv) h.geo.setAttribute('uv', new T.BufferAttribute(new Uint8Array(h.arr.p.length / 2), 2, true)); return h.geo; }

  AQ.CULL = []; // everything that can be skipped when off screen: { mesh, p centre, r radius }
  AQ.buildReef = function (scene, shadow, tex) {
    var tri = shared(tex), e = new T.Euler(), q = new T.Quaternion(), v = new T.Vector3();
    function put(d, rock) {
      var h = AQ.A[d[0]]; if (!h) throw new Error('missing ' + d[0]);
      var s = d[4], m = new T.Matrix4(), u = { uC: { value: new T.Vector3().fromArray(h.c) }, uS: { value: h.s }, NM: { value: new T.Matrix3() } }, k;
      e.set(d[6] || 0, d[5] || 0, d[7] || 0, 'YXZ'); q.setFromEuler(e); v.set(d[1], (d[8] ? AQ.top(d[1], d[3]) : AQ.floorY(d[1], d[3])) + d[2], d[3]);
      m.compose(v, q, Array.isArray(s) ? new T.Vector3().fromArray(s) : new T.Vector3(s, s, s)); u.NM.value.getNormalMatrix(m);
      for (k in tri) u[k] = tri[k];
      if (!rock) { var c = AQ.LOOK[d[0]] || {}; u.tC = { value: h.col }; u.tN = { value: h.nor }; u.uTint = { value: new T.Vector3().fromArray(c.tint || [1, 1, 1]) }; u.uSat = { value: c.sat === undefined ? 1.1 : c.sat }; u.uFuzz = { value: c.thin || 0 }; }
      var mesh = new T.Mesh(geo(h), AQ.material(vs(h), rock ? ROCK_FS : SCAN_FS, u, { side: rock ? T.FrontSide : T.DoubleSide }));
      mesh.matrixAutoUpdate = false; mesh.matrix.copy(m); mesh.matrixWorld.copy(m); mesh.frustumCulled = false; mesh.name = d[0];
      scene.add(mesh); shadow.add(mesh, new T.ShaderMaterial({ uniforms: { uC: u.uC, uS: u.uS }, vertexShader: DVS, fragmentShader: AQ.DEPTH_FS, side: T.DoubleSide }), AQ.lighter(h.geo, 110)); solid(h, m); var sc = Array.isArray(s) ? Math.max(s[0], s[1], s[2]) : s, cc = new T.Vector3().fromArray(h.c).applyMatrix4(m); AQ.CULL.push({ mesh: mesh, p: cc, r: h.s * sc * 1.75 }); return mesh;
    }
    AQ.ROCKS.forEach(function (d) { put(d, true); }); 
    AQ.CORALS.forEach(function (d) { put(d, false); });
    finishMap();

    // sand
    var W = 60, D = 44, nx = 200, nz = 150, g = new T.PlaneGeometry(W, D, nx, nz); g.rotateX(-Math.PI / 2); g.translate(0, 0, -12);
    var p = g.attributes.position, i; for (i = 0; i < p.count; i++) p.setY(i, AQ.floorY(p.getX(i), p.getZ(i))); g.computeVertexNormals();
    // soft darkening where rock meets sand
    var on = 128, od = new Uint8Array(on * on * 4), a, b; for (b = 0; b < on; b++) for (a = 0; a < on; a++) { var x = -24 + (a + 0.5) / on * 48, z = -22 + (b + 0.5) / on * 32, y = AQ.floorY(x, z), o = 1, t; for (t = 1; t <= 4; t++) o -= Math.max(0, t * 0.5 - AQ.clear(x, y + t * 0.5 + 0.3, z) + 0.15) * 0.28 / t; od[(b * on + a) * 4] = AQ.clamp(o, 0.25, 1) * 255; od[(b * on + a) * 4 + 3] = 255; }
    var ot = new T.DataTexture(od, on, on, T.RGBAFormat, T.UnsignedByteType); ot.minFilter = ot.magFilter = T.LinearFilter; ot.needsUpdate = true;
    var sand = new T.Mesh(g, AQ.material('varying vec3 vP,vN;void main(){vP=position;vN=normal;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', SAND_FS, { tA: { value: tex.aerial_beach_01.c }, nA: { value: tex.aerial_beach_01.n }, tB: { value: tex.coast_sand_01.c }, nB: { value: tex.coast_sand_01.n }, tO: { value: ot } }));
    sand.frustumCulled = false; scene.add(sand);
  };
})();
