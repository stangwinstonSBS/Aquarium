/* Light and water: caustics, noise, the shared uniforms, the GLSL every material uses, and the shadow map. */
(function () {
  'use strict';
  var T = THREE;

  /* ---------- tileable textures ---------- */
  function dataTex(data, n) {
    var t = new T.DataTexture(data, n, n, T.RGBAFormat, T.UnsignedByteType);
    t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter;
    t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
  }
  function tileNoise(n, cells, r) { // one octave of periodic value noise
    var g = new Float32Array(cells * cells), out = new Float32Array(n * n), i, x, y;
    for (i = 0; i < g.length; i++) g[i] = r();
    for (y = 0; y < n; y++) for (x = 0; x < n; x++) {
      var fx = x / n * cells, fy = y / n * cells, X = Math.floor(fx), Y = Math.floor(fy), X1 = (X + 1) % cells, Y1 = (Y + 1) % cells;
      fx -= X; fy -= Y; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
      var a = g[Y * cells + X], b = g[Y * cells + X1], c = g[Y1 * cells + X], d = g[Y1 * cells + X1];
      out[y * n + x] = (a + (b - a) * fx) * (1 - fy) + (c + (d - c) * fx) * fy;
    }
    return out;
  }
  function boxBlur(src, n, rad) { // wrapped, separable
    var tmp = new Float32Array(n * n), out = new Float32Array(n * n), w = 1 / (2 * rad + 1), x, y, k, s;
    for (y = 0; y < n; y++) { s = 0; for (k = -rad; k <= rad; k++) s += src[y * n + (k + n) % n]; for (x = 0; x < n; x++) { tmp[y * n + x] = s * w; s += src[y * n + (x + rad + 1) % n] - src[y * n + (x - rad + n) % n]; } }
    for (x = 0; x < n; x++) { s = 0; for (k = -rad; k <= rad; k++) s += tmp[((k + n) % n) * n + x]; for (y = 0; y < n; y++) { out[y * n + x] = s * w; s += tmp[((y + rad + 1) % n) * n + x] - tmp[((y - rad + n) % n) * n + x]; } }
    return out;
  }
  function makeNoise() { // R fbm, G cells, B labyrinth (brain coral), A grain
    var n = 512, r = AQ.rng(7), d = new Uint8Array(n * n * 4), i, x, y, o;
    var f = new Float32Array(n * n), amp = 0.5, oct = [6, 13, 23, 41, 79, 151];
    for (o = 0; o < 6; o++) { var L = tileNoise(n, oct[o], r); for (i = 0; i < f.length; i++) f[i] += L[i] * amp; amp *= 0.5; }
    var pts = [], cells = 14;
    for (y = 0; y < cells; y++) for (x = 0; x < cells; x++) pts.push([(x + 0.1 + 0.8 * r()) / cells, (y + 0.1 + 0.8 * r()) / cells]);
    var m = 256, v = new Float32Array(m * m);
    for (i = 0; i < v.length; i++) v[i] = r();
    for (o = 0; o < 26; o++) { // local activation, lateral inhibition: settles into a maze
      var a = boxBlur(boxBlur(v, m, 2), m, 2), b = boxBlur(boxBlur(v, m, 5), m, 4);
      for (i = 0; i < v.length; i++) v[i] = AQ.clamp(0.5 + (a[i] - b[i]) * 14, 0, 1);
    }
    v = boxBlur(v, m, 1);
    for (y = 0; y < n; y++) for (x = 0; x < n; x++) {
      i = y * n + x;
      var u = x / n, w = y / n, cx = Math.floor(u * cells), cy = Math.floor(w * cells), f1 = 9, f2 = 9;
      for (var j = -1; j <= 1; j++) for (var k = -1; k <= 1; k++) {
        var p = pts[((cy + j + cells) % cells) * cells + (cx + k + cells) % cells], dx = Math.abs(p[0] - u), dy = Math.abs(p[1] - w);
        if (dx > 0.5) dx = 1 - dx; if (dy > 0.5) dy = 1 - dy;
        var q = Math.sqrt(dx * dx + dy * dy) * cells; if (q < f1) { f2 = f1; f1 = q; } else if (q < f2) f2 = q;
      }
      d[i * 4] = AQ.clamp(f[i], 0, 1) * 255; d[i * 4 + 1] = AQ.clamp(f2 - f1, 0, 1) * 255;
      d[i * 4 + 2] = v[(y >> 1) * m + (x >> 1)] * 255; d[i * 4 + 3] = r() * 255;
    }
    return dataTex(d, n);
  }
  function makeCaustics() { // real caustics: refract a grid of light through a wavy surface and count where it lands
    var n = 512, r = AQ.rng(21), acc = new Float32Array(n * n), waves = [], i, x, y;
    for (i = 0; i < 26; i++) { var a = r() * AQ.TAU, f = 1 + Math.floor(r() * 6), kx = Math.round(Math.cos(a) * f), ky = Math.round(Math.sin(a) * f); if (kx || ky) waves.push([kx, ky, r() * AQ.TAU, 0.0105 / Math.pow(kx * kx + ky * ky, 0.55)]); }
    var g = 1100;
    for (y = 0; y < g; y++) for (x = 0; x < g; x++) {
      var u = x / g, v = y / g, dx = 0, dy = 0;
      for (i = 0; i < waves.length; i++) { var w = waves[i], c = Math.cos((w[0] * u + w[1] * v) * AQ.TAU + w[2]) * w[3]; dx += c * w[0]; dy += c * w[1]; }
      var px = ((u + dx) % 1 + 1) % 1 * n, py = ((v + dy) % 1 + 1) % 1 * n, X = px | 0, Y = py | 0; px -= X; py -= Y; X %= n; Y %= n;
      var X1 = (X + 1) % n, Y1 = (Y + 1) % n;
      acc[Y * n + X] += (1 - px) * (1 - py); acc[Y * n + X1] += px * (1 - py); acc[Y1 * n + X] += (1 - px) * py; acc[Y1 * n + X1] += px * py;
    }
    acc = boxBlur(acc, n, 1);
    var mean = g * g / (n * n), d = new Uint8Array(n * n * 4);
    for (i = 0; i < acc.length; i++) { var e = Math.pow(AQ.clamp(acc[i] / mean / 4.5, 0, 1), 0.8) * 255; d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = e; d[i * 4 + 3] = 255; }
    return dataTex(d, n);
  }

  /* ---------- shared uniforms: one object, referenced by every material ---------- */
  var V3 = function (x, y, z) { return { value: new T.Vector3(x, y, z) }; };
  AQ.initShared = function () {
    AQ.G = {
      uTime: { value: 0 }, uSunDir: V3(0.25, 1, 0.35), uSunCol: V3(1, 1, 1), uAmbTop: V3(0, 0, 0), uAmbBot: V3(0, 0, 0),
      uWTop: V3(0, 0, 0), uWMid: V3(0, 0, 0), uWDeep: V3(0, 0, 0), uGlowDir: V3(0, 1, 0), uGlow: V3(0, 0, 0),
      uFog: { value: 0.02 }, uCaus: { value: 1 }, uNight: { value: 0 }, uCOff: { value: new T.Vector4() },
      uNoise: { value: makeNoise() }, uCausT: { value: makeCaustics() }, uShad: { value: null }, uShadM: { value: new T.Matrix4() },
      uRes: { value: new T.Vector2(1, 1) }
    };
  };

  /* ---------- GLSL ---------- */
  AQ.GLSL = [
    'precision highp float; precision highp int; precision highp sampler2DShadow;',
    'uniform float uTime,uFog,uCaus,uNight; uniform vec3 uSunDir,uSunCol,uAmbTop,uAmbBot,uWTop,uWMid,uWDeep,uGlowDir,uGlow;',
    'uniform vec4 uCOff; uniform sampler2D uNoise,uCausT; uniform sampler2DShadow uShad; uniform mat4 uShadM; uniform vec2 uRes;',
    'float sat(float x){return clamp(x,0.,1.);}',
    'float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}',
    // colour of open water along a ray; fog and background share it so nothing ever has an edge against the distance
    'vec3 water(vec3 d){float y=d.y;vec3 c=mix(uWDeep,uWMid,smoothstep(-.42,.06,y));c=mix(c,uWTop,smoothstep(-.02,.52,y));',
    ' float g=max(dot(d,uGlowDir),0.);return c+uGlow*(pow(g,7.)*.55+pow(g,40.)*.6);}',
    'float caustic(vec3 p){vec2 u=p.xz-uSunDir.xz*(p.y/uSunDir.y);u*=.105;',
    ' float a=texture2D(uCausT,u+uCOff.xy).r,b=texture2D(uCausT,vec2(-u.y,u.x)*.83+uCOff.zw).r;return min(a,b)*2.6+a*b*2.2;}',
    'float shadow(vec3 p,vec3 n){vec4 s=uShadM*vec4(p+n*.07,1.);s.xyz=s.xyz*.5+.5;if(s.x<.0||s.y<.0||s.x>1.||s.y>1.||s.z>1.)return 1.;',
    ' s.z-=.0016;float t=1.1/2048.;return .25*(texture(uShad,vec3(s.xy+vec2(-t,-.4*t),s.z))+texture(uShad,vec3(s.xy+vec2(.4*t,-t),s.z))+texture(uShad,vec3(s.xy+vec2(t,.4*t),s.z))+texture(uShad,vec3(s.xy+vec2(-.4*t,t),s.z)));}',
    // what a wet surface mirrors: open water around, the bright rippling surface above
    'vec3 env(vec3 d,float r){return water(d)+(uWTop*.8+uGlow*.9+uSunCol*.1)*smoothstep(.15+r*.0,1.,d.y+r*.15)*(1.-r*.45);}',
    // alb albedo, ao crevice darkening, r roughness, f0 reflectance, thin 0..1 lets light through fins and tissue
    'vec3 shade(vec3 alb,vec3 N,vec3 P,float ao,float r,float f0,float thin){',
    ' vec3 V=normalize(cameraPosition-P);float nl=dot(N,uSunDir),nv=max(dot(N,V),.001);float sh=shadow(P,N);',
    ' float dif=mix(sat(nl*.88+.12),.3+.6*abs(nl),thin);float ca=caustic(P)*uCaus*smoothstep(-.2,.7,N.y+thin*.35);float dep=mix(.55,1.15,sat(P.y/13.));',
    ' vec3 amb=mix(uAmbBot,uAmbTop,N.y*.5+.5)*ao;vec3 L=amb+uSunCol*dif*sh*(.66+ca)*dep*mix(ao,1.,.55);',
    // the room side of a public tank is always softly lit, so flanks facing you are readable
    ' L+=(uAmbTop*.42+uSunCol*.085)*sat(dot(N,vec3(-.22,.42,.88)))*mix(1.,ao,.7);',
    ' L+=(uSunCol*.35+uAmbTop*.4)*thin*sat(dot(-V,uSunDir)*.5+.5)*sh;',
    ' float gl=smoothstep(.0,.014,dot(alb,vec3(.33)));vec3 c=alb*L;vec3 H=normalize(uSunDir+V);float nh=sat(dot(N,H)),a=r*r,a2=a*a,d=nh*nh*(a2-1.)+1.;',
    ' float D=min(a2/(3.14159*d*d),40.),G=.25/(mix(sat(nl),1.,a*.5)*mix(nv,1.,a*.5)+.02);float F=f0+(1.-f0)*pow(1.-sat(dot(V,H)),5.);',
    ' c+=uSunCol*D*G*F*sat(nl)*sh*(.6+ca)*dep*gl;float Fr=f0+(max(1.-r,f0)-f0)*pow(1.-max(nv,.12),5.);c+=env(reflect(-V,N),r)*Fr*gl*mix(ao,1.,.3);return c;}',
    'float fogAmt(vec3 P){float d=distance(cameraPosition,P)*uFog;return 1.-exp(-d*d);}',
    'vec3 fogged(vec3 c,vec3 P){vec3 v=P-cameraPosition;float d=length(v);c*=exp(-d*vec3(.020,.0042,.0022));return mix(c,water(v/d),fogAmt(P));}'
  ].join('\n');
  AQ.GLSL_OUT = [
    // normal map without stored tangents
    'vec3 bump(vec3 N,vec3 P,vec2 uv,vec3 t){vec3 a=dFdx(P),b=dFdy(P);vec2 c=dFdx(uv),d=dFdy(uv);vec3 p=cross(b,N),q=cross(N,a);vec3 T=p*c.x+q*d.x,B=p*c.y+q*d.y;float m=inversesqrt(max(max(dot(T,T),dot(B,B)),1e-20));return normalize(T*m*t.x+B*m*t.y+N*t.z);}',
    // filmic curve, gentle vignette, and dither so dark blue gradients never band on a big panel
    'vec4 finish(vec3 c,float a){vec2 q=gl_FragCoord.xy/uRes-.5;c*=.90*(1.-dot(q,q)*.85);c=max(mix(vec3(dot(c,vec3(.25,.6,.15))),c,1.12),0.);c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);',
    ' c=pow(clamp(c,0.,1.),vec3(1./2.2));c+=(hash(gl_FragCoord.xy+fract(uTime*7.)*61.)-.5)/200.;return vec4(c,a);}'
  ].join('\n');

  AQ.material = function (vs, fs, own, opt) {
    var u = {}, k; for (k in AQ.G) u[k] = AQ.G[k]; for (k in own) u[k] = own[k];
    var o = { uniforms: u, vertexShader: AQ.GLSL + '\n' + vs, fragmentShader: AQ.GLSL + '\n' + AQ.GLSL_OUT + '\n' + fs };
    for (k in opt) o[k] = opt[k];
    return new T.ShaderMaterial(o);
  };
  AQ.DEPTH_FS = 'void main(){gl_FragColor=vec4(1.);}';

  /* ---------- shadow map, one ortho view down the sun direction ---------- */
  AQ.Shadow = function () {
    var S = 2048, rt = new T.WebGLRenderTarget(S, S, { depthBuffer: true, minFilter: T.NearestFilter, magFilter: T.NearestFilter });
    var d = new T.DepthTexture(S, S, T.UnsignedIntType); d.compareFunction = T.LessEqualCompare; d.minFilter = d.magFilter = T.LinearFilter; rt.depthTexture = d;
    var cam = new T.OrthographicCamera(-22, 22, 15, -15, 1, 60), casters = [];
    AQ.G.uShad.value = d;
    this.casters = casters;
    this.render = function (renderer, scene) {
      var s = AQ.G.uSunDir.value, i;
      cam.position.set(s.x * 30, 4 + s.y * 30, -2.5 + s.z * 30); cam.up.set(0, 0, -1); cam.lookAt(0, 4, -2.5); cam.updateMatrixWorld();
      AQ.G.uShadM.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
      for (i = 0; i < casters.length; i++) { var m = casters[i]; m.userData.mat = m.material; m.material = m.userData.depth; if (m.userData.low) { m.userData.full = m.geometry; m.geometry = m.userData.low; } }
      cam.layers.set(1);
      renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, cam); renderer.setRenderTarget(null);
      for (i = 0; i < casters.length; i++) { m = casters[i]; m.material = m.userData.mat; if (m.userData.low) m.geometry = m.userData.full; }
    };
    this.add = function (mesh, depth, low) { mesh.userData.depth = depth; mesh.userData.low = low || null; mesh.layers.enable(1); casters.push(mesh); };
    this.remove = function (mesh) { var i = casters.indexOf(mesh); if (i >= 0) { casters[i] = casters[casters.length - 1]; casters.pop(); } };
  };
})();
