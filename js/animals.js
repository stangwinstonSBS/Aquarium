/* How the animals look and move. Every body is a scan of a real one; the shader bends it the way that kind of animal swims. */
(function () {
  'use strict';
  var T = THREE, TAU = AQ.TAU;

  /* ---------- shared vertex work: q is the point, n its normal, both in body space (nose +x, up +y, length 1) ---------- */
  var HEAD = [
    'attribute vec4 aP,aN;uniform vec3 uC,uPiv;uniform float uS;uniform mat3 NM;uniform vec4 uMove,uMore,uJaw;', // uJaw: hinge x, y, slope of the lips, how far to close   uMove: phase, sweep, bend, fin angle   uMore: breathing, extra, settle, camouflage
    'varying vec3 vP,vN,vB;varying float vT;varying vec2 vU;',
    'void bendY(inout vec3 q,inout vec3 n,float s0,float k){float s=q.x-s0;if(s<0.){float a=-k*s;float c=cos(a),d=sin(a);float f=abs(k)<1e-3?s:-sin(a)/k;float z=abs(k)<1e-3?0.:(1.-cos(a))/k;vec2 r=vec2(d,c)*q.z;q.x=s0+f+r.x*-1.;q.z=z+r.y;n=vec3(n.x*c-n.z*d,n.y,n.x*d+n.z*c);}}'
  ].join('\n');

  var BODY = {
    // tail-driven swimmers: a travelling wave that grows toward the tail, a bend into turns, and sculling side fins
    fish: 'void body(inout vec3 q,inout vec3 n){float w=aN.w;if(uJaw.w>0.&&q.x>uJaw.x&&w<.01){vec2 r=q.xy-uJaw.xy;if(r.y<r.x*uJaw.z){float a=uJaw.w*(1.-.42*uMore.x)*smoothstep(0.,.025,r.x);float c=cos(a),s=sin(a);q.xy=uJaw.xy+vec2(c*r.x-s*r.y,s*r.x+c*r.y);n.xy=vec2(c*n.x-s*n.y,s*n.x+c*n.y);}}if(w>.0&&uMove.w!=0.){float sd=sign(q.z);float a=(uMove.w*(1.+.0)+uMore.y*sin(uMove.x*.83+sd*.5-w*1.3))*w*.9;vec3 r=q-vec3(uPiv.x,uPiv.y,sd*uPiv.z);float c=cos(a),s=sin(a)*sd;q=vec3(uPiv.x,uPiv.y,sd*uPiv.z)+vec3(c*r.x-s*r.z,r.y+.12*uMore.y*w*sin(uMove.x*.83-1.),s*r.x+c*r.z);n=vec3(c*n.x-s*n.z,n.y,s*n.x+c*n.z);}'
      + 'float s=.5-q.x;float e=uMove.y*(.10-.28*s+1.18*s*s);float k=uPiv.x>.9?14.:5.4;float ph=uMove.x-k*s;float de=uMove.y*(.28-2.36*s)*-1.;float dz=-(de*sin(ph)*-1.+e*k*cos(ph)*-1.);q.z+=e*sin(ph);n=vec3(n.x-dz*n.z,n.yz);'
      + 'float br=smoothstep(.10,.20,q.x)*smoothstep(.34,.24,q.x)*(1.-w);q.z*=1.+br*uMore.x*.10;'
      + 'float fin=smoothstep(.9,.2,vT)*(1.-w);q.z+=fin*.006*sin(uMove.x*1.7+q.x*26.+q.y*17.);bendY(q,n,.18,uMove.z);}',
    // eel: the wave runs evenly along the whole body
    eel: 'void body(inout vec3 q,inout vec3 n){float s=.5-q.x;float e=uMove.y*(.25+.75*s);float ph=uMove.x-11.*s;q.z+=e*sin(ph);q.y+=e*.3*sin(ph*.7+1.);n=vec3(n.x+e*11.*cos(ph)*n.z,n.yz);bendY(q,n,.3,uMove.z);}',
    // rays: wings beat up and down with the tip lagging; uPiv = (wing root, wing tip, curl to remove), uMore.y = rim ripple
    ray: 'void body(inout vec3 q,inout vec3 n){float a=abs(q.z),w=clamp((a-uPiv.x)/(uPiv.y-uPiv.x),0.,1.2);float w2=w*w;float ph=uMove.x-w*1.5+q.x*2.2;q.y+=-uPiv.z*w2+uMove.y*w*(.35+.65*w)*sin(ph)*(uPiv.y-uPiv.x);q.z*=1.-.10*w2*uMove.y*abs(sin(ph));float sl=uMove.y*(.35+1.3*w)*sin(ph)-2.*uPiv.z*w/(uPiv.y-uPiv.x);n=normalize(vec3(n.x,n.y,n.z-sl*sign(q.z)*n.y));'
      + 'float rim=smoothstep(.45,1.,w);float rp=uMove.x*1.6+q.x*15.;q.y+=uMore.y*rim*sin(rp);n=normalize(vec3(n.x-uMore.y*rim*15.*cos(rp)*n.y,n.yz));'
      + 'float tl=smoothstep(-.02,-.5,q.x)*step(a,.06);q.y+=tl*.03*sin(uMove.x*.6+q.x*5.);q.z+=tl*.05*sin(uMove.x*.5+q.x*6.);bendY(q,n,-.02,uMove.z*step(a,.06)*tl);}',
    // flatfish: the rim fin ripples, the body arches slightly
    flat: 'void body(inout vec3 q,inout vec3 n){float a=abs(q.z);float rim=smoothstep(.12,.34,a+.18*smoothstep(-.2,.1,q.x)*0.);float ph=uMove.x-q.x*13.;q.y+=uMove.y*(rim*.055+.02)*sin(ph);n=normalize(vec3(n.x+uMove.y*rim*.7*cos(ph)*n.y,n.yz));float s=.5-q.x;q.y+=uMove.y*.05*s*sin(uMove.x-3.*s);q.y-=uMore.z*.05*smoothstep(.1,.4,a);}',
    // cuttlefish: hovers on a rippling skirt with its arms gathered in front (scan nose is the mantle tip, so it is packed turned round)
    cuttle: 'void body(inout vec3 q,inout vec3 n){float a=abs(q.z);float rim=smoothstep(.10,.17,a)*smoothstep(.12,-.05,q.x);float ph=uMove.x*1.5+q.x*24.;q.y+=rim*.024*sin(ph);n=normalize(vec3(n.x-rim*.5*cos(ph)*n.y,n.yz));float ar=smoothstep(.18,.5,q.x);q.y+=ar*.03*sin(uMove.x*.35+q.z*9.);q.z*=1.+ar*.18*sin(uMove.x*.27);q.yz*=1.+.02*uMore.x*smoothstep(.1,-.2,q.x);bendY(q,n,.1,uMove.z*.4);}'
  };

  var OUT = 'vec4 w=modelMatrix*vec4(q,1.);vP=w.xyz;vN=NM*n;gl_Position=projectionMatrix*viewMatrix*w;';
  function vsFor(kind) {
    if (kind === 'skin') return HEAD + '\nattribute vec4 aJ,aW;uniform highp sampler2D tM;uniform vec2 uFr;mat4 bone(float j,float f){float x=j*3.;vec4 a=texelFetch(tM,ivec2(x,f),0),b=texelFetch(tM,ivec2(x+1.,f),0),c=texelFetch(tM,ivec2(x+2.,f),0);return mat4(a.x,b.x,c.x,0.,a.y,b.y,c.y,0.,a.z,b.z,c.z,0.,a.w,b.w,c.w,1.);}'
      + 'mat4 rig(float f){return bone(aJ.x,f)*aW.x+bone(aJ.y,f)*aW.y+bone(aJ.z,f)*aW.z+bone(aJ.w,f)*aW.w;}'
      + 'void main(){vec3 q=uC+aP.xyz*uS;float f0=floor(uFr.x),f1=mod(f0+1.,uFr.y);mat4 m=rig(f0)*(1.-fract(uFr.x))+rig(f1)*fract(uFr.x);vB=q;vT=1.;vU=uv;vec3 n=normalize(mat3(m)*aN.xyz);q=(m*vec4(q,1.)).xyz;bendY(q,n,.1,uMove.z);' + OUT + '}';
    return HEAD + '\n' + BODY[kind] + '\nvoid main(){vec3 q=uC+aP.xyz*uS,n=aN.xyz;vT=aP.w;vB=q;vU=uv;body(q,n);' + OUT + '}';
  }

  /* what the reef rock looks like at a point: used by animals that copy it */
  AQ.CAMO = AQ.TRI + [
    'vec3 rockCol(vec3 P,vec3 N){vec3 w=pow(abs(N),vec3(4.));w/=w.x+w.y+w.z;vec3 p=P*.55+.13;float n1=texture2D(uNoise,P.xz*.1+P.y*.07).r,n2=texture2D(uNoise,P.xy*.25+P.z*.2+.4).r;vec3 c=mix(triC(tA,p,w),triC(tB,p*1.27+.4,w),smoothstep(.4,.62,n1));',
    'float g=dot(c,vec3(.3,.6,.1));c=mix(vec3(g),c,.7);c=mix(c,vec3(.50,.22,.30)*(.35+g*2.),smoothstep(.5,.66,n2)*.55);return mix(c,vec3(.22,.24,.10)*(.3+g*2.2),smoothstep(.45,.62,n1*.5+n2*.5)*sat(N.y)*.5);}'
  ].join('\n');

  var FS = [
    'uniform sampler2D tC,tN;uniform vec4 uMove,uMore;uniform vec4 uSkin,uEye;uniform vec3 uTint;uniform mat3 NM;varying vec3 vP,vN,vB;varying float vT;varying vec2 vU;', // uSkin: roughness, reflectance, fin light, relief
    '#ifdef CAMO\n' + '@CAMO@' + '\n#endif',
    'void main(){vec3 c=texture2D(tC,vU).rgb;c=mix(texture2D(tC,vU,4.).rgb,c,smoothstep(.0,.004,dot(c,vec3(.33))))*uTint;vec3 N=normalize(vN);if(!gl_FrontFacing)N=-N;vec3 t=texture2D(tN,vU).rgb*2.-1.;vec3 N0=N;N=bump(N,vP,vU,vec3(t.xy*uSkin.w,t.z));float g=dot(c,vec3(.3,.6,.1));float thin=smoothstep(.75,.12,vT)*uSkin.z;float ro=uSkin.x,f0=uSkin.y;',
    '#ifdef CAMO\nfloat cm=uMore.w;if(cm>.002){vec3 k=rockCol(vP,normalize(N0*vec3(1.,1.4,1.)));float ed=texture2D(uNoise,vB.xz*1.7+vB.y).r;float m=smoothstep(ed*.7-.05,ed*.7+.25,cm*1.15-.05);k*=.55+g*1.1;c=mix(c,k,m);ro=mix(ro,.7,m);f0=mix(f0,.03,m);}\n#endif',
    // a wet, living eye: dark pupil, clear dome, crisp glint
    'if(uEye.z>0.){vec2 e=(vB.xy-uEye.xy)/uEye.z;float d=length(e);if(d<1.15){float k=smoothstep(1.12,.92,d),pr=uEye.w/uEye.z;c=mix(c,c*(1.25-.55*smoothstep(.72,1.,d)),k);c=mix(c,vec3(.010,.014,.019),smoothstep(pr*1.12,pr*.94,d)*k);N=normalize(mix(N,normalize(N0+NM*vec3(e*.55,0.)*inversesqrt(dot(NM[0],NM[0]))),k));ro=mix(ro,.13,k);f0=mix(f0,.06,k);}}',
    'gl_FragColor=finish(fogged(shade(c,N,vP,.55+.45*smoothstep(-.9,.4,N0.y+.6),ro,f0,thin),vP),1.);}'
  ].join('\n');

  // measured on each scan. eye: x, y, iris, pupil. jaw: hinge x, y, slope of the gape, angle that closes it
  AQ.EYES = { green: [0.366, 0.055, 0.0155, 0.0085], knob: [0.366, 0.077, 0.019, 0.0095], hkg: [0.388, -0.002, 0.024, 0.0135], spotk: [0.383, -0.002, 0.021, 0.013], barred: [0.393, -0.002, 0.018, 0.0115], sweet: [0.392, -0.015, 0.023, 0.013], boar: [0.350, 0.028, 0.035, 0.0185], file: [0.300, 0.069, 0.032, 0.0155], goat: [0.322, 0.055, 0.014, 0.0072], wrasse: [0.400, 0.030, 0.0165, 0.0085], redw: [0.379, 0.060, 0.0195, 0.0095], stripey: [0.402, -0.009, 0.029, 0.0165], trev: [0.403, 0.011, 0.028, 0.0145], lion: [0.346, 0.053, 0.015, 0.0095] };
  AQ.JAWS = { trev: [0.45, -0.036, 0.35, 0.2], green: [0.445, -0.012, 0.1, 0.55], hkg: [0.36, -0.10, 0.3, 0.38], sweet: [0.43, -0.118, 0.15, 0.32], boar: [0.44, -0.09, 0, 0.30], wrasse: [0.43, -0.022, 0.1, 0.42], redw: [0.43, 0.010, 0.35, 0.36], stripey: [0.45, -0.055, 0.3, 0.2], goat: [0.44, -0.04, 0.4, 0.25], lion: [0.41, -0.05, 0.3, 0.26] };
  AQ.TEX = null;
  function Body(name, opt, scene, shadow) {
    var h = AQ.A[name], kind = opt.kind || h.k, u, k; if (kind === 'skin' || kind === 'fish') { /* as packed */ }
    u = this.u = {
      uC: { value: new T.Vector3().fromArray(h.c) }, uS: { value: h.s }, uPiv: { value: new T.Vector3().fromArray(opt.piv || h.piv || [0, 0, 0]) }, NM: { value: new T.Matrix3() },
      uMove: { value: new T.Vector4(Math.random() * 60, 0, 0, 0) }, uMore: { value: new T.Vector4() }, tC: { value: h.col }, tN: { value: h.nor }, uSkin: { value: new T.Vector4().fromArray(opt.skin || [0.38, 0.045, 0.8, 1.2]) },
      uEye: { value: new T.Vector4().fromArray(AQ.EYES[name] || [0, 0, 0, 0]) }, uJaw: { value: new T.Vector4().fromArray(AQ.JAWS[name] || [0, 0, 0, 0]) },
      uTint: { value: new T.Vector3().fromArray(opt.tint || [1, 1, 1]) }
    };
    if (h.anim) { u.tM = { value: h.anim }; u.uFr = { value: new T.Vector2(Math.random() * h.frames, h.frames) }; this.anim = h; }
    var fs = FS.replace('@CAMO@', AQ.CAMO); if (opt.camo) { fs = '#define CAMO\n' + fs; for (k in AQ.TEX) u[k] = AQ.TEX[k]; }
    if (opt.uniforms) for (k in opt.uniforms) u[k] = opt.uniforms[k];
    var vs = opt.vs || vsFor(kind);
    var m = this.mesh = new T.Mesh(h.geo, AQ.material(vs, fs, u, { side: T.DoubleSide })); m.frustumCulled = false; m.matrixAutoUpdate = false; m.name = name;
    var du = {}; for (k in u) du[k] = u[k];
    scene.add(m); shadow.add(m, new T.ShaderMaterial({ uniforms: du, vertexShader: 'precision highp float;\n' + vs, fragmentShader: AQ.DEPTH_FS, side: T.DoubleSide }), AQ.lighter(h.geo, 90));
    this.len = opt.len; this.q = new T.Quaternion(); this.p = new T.Vector3(); this.s = new T.Vector3(opt.len, opt.len, opt.len); AQ.CULL.push({ mesh: m, p: this.p, r: opt.len * 1.1 });
  }
  var E = new T.Euler();
  Body.prototype.place = function (x, y, z, yaw, pitch, roll) { // yaw 0 faces +x
    E.set(roll || 0, yaw, pitch || 0, 'YZX'); this.q.setFromEuler(E); this.p.set(x, y, z); this.commit();
  };
  Body.prototype.commit = function () { var m = this.mesh; m.matrix.compose(this.p, this.q, this.s); m.matrixWorld.copy(m.matrix); this.u.NM.value.setFromMatrix4(m.matrix); };
  AQ.Body = Body; AQ.HEAD = HEAD; AQ.OUT = OUT;

  /* ---------- minds: calm, curious, never hunting, never in a hurry ---------- */
  var ALL = AQ.ALL = [];
  AQ.focus = { x: 0, y: 5, z: -2, w: 9, h: 5 }; // what the camera is looking at; animals like to pass through it

  function Swimmer(o) {
    this.o = o; this.len = o.len; this.x = o.x !== undefined ? o.x : (Math.random() - 0.5) * 30; this.y = o.y !== undefined ? o.y : AQ.lerp(o.yr[0], o.yr[1], Math.random()); this.z = o.z !== undefined ? o.z : AQ.lerp(o.zr[0], o.zr[1], Math.random());
    this.yaw = Math.random() * TAU; this.pitch = 0; this.roll = 0; this.wy = 0; this.wp = 0; this.v = o.speed; this.gait = 0; this.tx = this.ty = this.tz = 0; this.tT = 0; this.seed = Math.random() * 100; this.t = Math.random() * 100; this.hold = 0; this.push = [0, 0, 0];
    this.home = o.home; ALL.push(this); this.pick();
    for (var i = 0; i < 40 && AQ.clear(this.x, this.y, this.z) < this.len * 0.5 + 0.3; i++) { this.x = (Math.random() - 0.5) * 30; this.y = AQ.lerp(o.yr[0], o.yr[1], Math.random()); this.z = AQ.lerp(o.zr[0], o.zr[1], Math.random()); }
  }
  Swimmer.prototype.pick = function () { // choose somewhere open to go next
    var o = this.o, W = AQ.WORLD, F = AQ.focus, best = -1e9, i, need = this.len * 0.45 + 0.35;
    for (i = 0; i < 14; i++) {
      var x, y, z = AQ.lerp(o.zr[0], o.zr[1], Math.random()), k = 1 + Math.max(0, F.z - z) * 0.06, vis = Math.random() < (o.shy === undefined ? 0.45 : o.shy);
      if (vis) { x = F.x + (Math.random() * 2 - 1) * F.w * 1.15 * k; y = AQ.clamp(F.y + (Math.random() * 2 - 1) * F.h * 0.8, o.yr[0], o.yr[1]); }
      else { x = AQ.lerp(W.x0, W.x1, Math.random()); y = AQ.lerp(o.yr[0], o.yr[1], Math.random()); }
      if (this.home) { x = AQ.lerp(x, this.home[0], 0.55); z = AQ.lerp(z, this.home[2], 0.45); }
      x = AQ.clamp(x, W.x0 - 2, W.x1 + 2);
      var c = AQ.clear(x, y, z), d = Math.hypot(x - this.x, y - this.y, z - this.z), h = Math.atan2(-(z - this.z), x - this.x), s = Math.min(c, need * 2.5) * 2 - (c < need ? 50 : 0) - Math.abs(AQ.angDiff(h, this.yaw)) * 1.3 - Math.abs(d - this.len * 5) * 0.12 + Math.random() * 2;
      // is the way there open?
      for (var j = 1; j < 5; j++) { var f = j / 5; if (AQ.clear(AQ.lerp(this.x, x, f), AQ.lerp(this.y, y, f), AQ.lerp(this.z, z, f)) < need * 0.8) s -= 6; }
      if (s > best) { best = s; this.tx = x; this.ty = y; this.tz = z; }
    }
    this.tT = 30 + Math.random() * 40;
  };
  Swimmer.prototype.step = function (dt) {
    var o = this.o, L = this.len, dx = this.tx - this.x, dy = this.ty - this.y, dz = this.tz - this.z, d = Math.hypot(dx, dy, dz) || 1e-6, i;
    this.t += dt; this.tT -= dt; if (!this.led && (d < L * 0.9 + 0.5 || this.tT < 0)) { this.pick(); if (o.pause && Math.random() < o.pause) this.hold = 3 + Math.random() * 9; }
    dx /= d; dy /= d; dz /= d;
    // steer round rock
    var fx = Math.cos(this.yaw) * Math.cos(this.pitch), fy = Math.sin(this.pitch), fz = -Math.sin(this.yaw) * Math.cos(this.pitch), a = L * 0.8 + 0.6, px = this.x + fx * a, py = this.y + fy * a, pz = this.z + fz * a, m = L * 0.55 * (o.girth || 1) + 0.55, c = AQ.clear(px, py, pz), e = 0.35;
    if (c < m) { var k = (m - c) / m * 2.6; dx += (AQ.clear(px + e, py, pz) - AQ.clear(px - e, py, pz)) / (2 * e) * k; dy += (AQ.clear(px, py + e, pz) - AQ.clear(px, py - e, pz)) / (2 * e) * k; dz += (AQ.clear(px, py, pz + e) - AQ.clear(px, py, pz - e)) / (2 * e) * k; }
    // give neighbours room
    for (i = 0; i < ALL.length; i++) { var b = ALL[i]; if (b === this || b.ghost || (b.school && b.school === this.school)) continue; var qx = px - b.x, qy = (py - b.y) * 1.5, qz = pz - b.z, R = (L + b.len) * 0.55 + 0.4, r2 = qx * qx + qy * qy + qz * qz; if (r2 < R * R && r2 > 1e-6) { r2 = Math.sqrt(r2); var g = (1 - r2 / R) * 1.5 / r2; dx += qx * g; dy += qy * g; dz += qz * g; } }
    var W = AQ.WORLD, zM = o.zr[1] + 0.5; if (this.z > zM) dz -= (this.z - zM) * 1.5; if (this.y > W.y1 + 0.6) dy -= (this.y - W.y1 - 0.6);
    var ty = Math.atan2(-dz, dx), tp = AQ.clamp(Math.atan2(dy, Math.hypot(dx, dz)), -(o.maxPitch || 0.38), o.maxPitch || 0.38), turn = o.turn || 0.5;
    this.hold -= dt; var rest = this.hold > 0 ? 0.12 : 1;
    var wy = AQ.clamp(AQ.angDiff(ty, this.yaw) * 0.55, -turn, turn) * (0.35 + 0.65 * rest), wp = AQ.clamp((tp - this.pitch) * 0.6, -turn * 0.5, turn * 0.5), s = 1 - Math.exp(-dt / (o.lag || 1.1));
    this.wy += (wy - this.wy) * s; this.wp += (wp - this.wp) * s; this.yaw = (this.yaw + this.wy * dt) % TAU; this.pitch += this.wp * dt; this.roll += (this.wy * (o.bank || 0.12) - this.roll) * s;
    // unhurried pace that breathes: a few strokes, then a glide
    var pace = o.speed * (this.boost || 1) * (0.8 + 0.3 * Math.sin(this.t * 0.13 + this.seed) + 0.15 * Math.sin(this.t * 0.31 + this.seed * 3)) * rest * (1 - 0.45 * Math.min(1, Math.abs(this.wy) / turn));
    this.v += (pace - this.v) * (1 - Math.exp(-dt / 1.8));
    this.x += Math.cos(this.yaw) * Math.cos(this.pitch) * this.v * dt; this.z -= Math.sin(this.yaw) * Math.cos(this.pitch) * this.v * dt; this.y += (Math.sin(this.pitch) * this.v + Math.sin(this.t * 0.5 + this.seed) * 0.02 * L * 0.3) * dt;
    // last resort: slide gently out of anything solid
    var n = L * 0.22 * (o.girth || 1) + 0.12, q = AQ.clear(this.x, this.y, this.z); if (q < n) { k = (n - q) * dt * 1.5 / (2 * e); this.x += (AQ.clear(this.x + e, this.y, this.z) - AQ.clear(this.x - e, this.y, this.z)) * k; this.y += (AQ.clear(this.x, this.y + e, this.z) - AQ.clear(this.x, this.y - e, this.z)) * k; this.z += (AQ.clear(this.x, this.y, this.z + e) - AQ.clear(this.x, this.y, this.z - e)) * k; }
    if (!(Math.abs(this.x) < 60 && Math.abs(this.y) < 40 && Math.abs(this.z) < 60)) { this.x = 0; this.y = 6; this.z = -4; this.yaw = this.pitch = this.wy = this.wp = 0; this.v = o.speed; }
    this.gait += ((0.35 + 0.65 * Math.max(0, Math.sin(this.t * 0.37 + this.seed))) - this.gait) * (1 - Math.exp(-dt / 1.2));
  };
  AQ.Swimmer = Swimmer;

  /* fish, eels, cuttlefish, rays and rigged animals all use one swimmer plus a body */
  AQ.Animal = function (name, o, scene, shadow) {
    Swimmer.call(this, o); this.body = new Body(name, o, scene, shadow); this.ph = Math.random() * 60;
  };
  AQ.Animal.prototype = Object.create(Swimmer.prototype);
  AQ.Animal.prototype.update = function (dt) { this.step(dt); this.pose(dt); };
  AQ.Animal.prototype.pose = function (dt) {
    var o = this.o, u = this.body.u, rel = this.v / this.len, beat = o.beat || 1, m = u.uMove.value, k = u.uMore.value;
    if (this.body.anim) { // rigged swim cycle, slowed right down
      var h = this.body.anim, f = u.uFr.value; f.x = (f.x + dt * h.frames / h.dur * (o.rate || 0.6) * (0.55 + 0.45 * this.gait) * (0.5 + 0.5 * this.v / o.speed)) % h.frames; m.z = AQ.clamp(-this.wy * 1.1, -0.7, 0.7);
    } else {
      this.ph = (this.ph + dt * TAU * (0.28 + rel * 1.7) * beat) % (TAU * 1000); m.x = this.ph;
      m.y = (o.sweep || 0.10) * (0.35 + 0.65 * this.gait) * AQ.clamp(0.35 + rel * 3, 0, 1.2) + Math.abs(this.wy) * 0.03;
      m.z = AQ.clamp(-this.wy * 1.5, -1.0, 1.0); m.w = o.fin === undefined ? 0.12 : o.fin; k.y = o.scull === undefined ? 0.25 + (this.hold > 0 ? 0.2 : 0) : o.scull;
    }
    k.x = 0.5 + 0.5 * Math.sin(this.t * 1.5 + this.seed);
    this.body.place(this.x, this.y, this.z, this.yaw, this.pitch, this.roll);
  };

  /* a small school: followers hold loose places around an unseen leader */
  AQ.School = function (name, n, o, scene, shadow) {
    var i, L = this.lead = new Swimmer(o); L.ghost = false; L.school = this; L.len = o.spread; this.list = []; this.o = o; this.away = 0; this.t = 0;
    for (i = 0; i < n; i++) {
      var f = { b: new Body(name, { len: o.size * (0.88 + Math.random() * 0.24), skin: o.skin, tint: o.tint, kind: 'fish' }, scene, shadow), a: Math.random() * TAU, r: Math.pow((i + 0.6) / n, 0.5), h: (Math.random() - 0.5), s: Math.random() * 100, x: L.x, y: L.y, z: L.z, yaw: L.yaw, pitch: 0, ph: Math.random() * 60, wy: 0, v: o.speed };
      f.x += (Math.random() - 0.5) * 3; f.y += Math.random() - 0.5; f.z += (Math.random() - 0.5) * 2; this.list.push(f);
    }
  };
  AQ.School.prototype.update = function (dt) {
    var L = this.lead, o = this.o, i, j; L.step(dt); this.t += dt;
    var c = Math.cos(L.yaw), s = -Math.sin(L.yaw);
    for (i = 0; i < this.list.length; i++) {
      var f = this.list[i], t = this.t, R = o.spread, ax = Math.cos(f.a + 0.25 * Math.sin(t * 0.05 + f.s)) * f.r * R * 1.25, az = Math.sin(f.a) * f.r * R * 0.8 + 0.12 * R * Math.sin(t * 0.17 + f.s), ay = f.h * R * 0.75 + 0.1 * R * Math.sin(t * 0.23 + f.s * 2);
      var tx = L.x + c * (ax + R) - s * az, tz = L.z + s * (ax + R) + c * az, ty = L.y + ay, dx = tx - f.x, dy = ty - f.y, dz = tz - f.z, d = Math.hypot(dx, dy, dz);
      dx = dx / R + c * 1.1; dz = dz / R + s * 1.1; dy = dy / R + Math.sin(L.pitch);
      for (j = 0; j < this.list.length; j++) if (j !== i) { var g = this.list[j], qx = f.x - g.x, qy = (f.y - g.y) * 1.4, qz = f.z - g.z, r = Math.hypot(qx, qy, qz) + 1e-4, m = o.size * 1.05; if (r < m) { r = (1 - r / m) * 1.3 / r; dx += qx * r; dy += qy * r; dz += qz * r; } }
      var cl = AQ.clear(f.x, f.y, f.z), M = o.size * 0.5 + 0.4, e = 0.35; if (cl < M) { r = (M - cl) / M * 2.2; dx += (AQ.clear(f.x + e, f.y, f.z) - AQ.clear(f.x - e, f.y, f.z)) / (2 * e) * r; dy += (AQ.clear(f.x, f.y + e, f.z) - AQ.clear(f.x, f.y - e, f.z)) / (2 * e) * r; dz += (AQ.clear(f.x, f.y, f.z + e) - AQ.clear(f.x, f.y, f.z - e)) / (2 * e) * r; }
      var wy = AQ.clamp(AQ.angDiff(Math.atan2(-dz, dx), f.yaw) * 0.9, -0.9, 0.9); f.wy += (wy - f.wy) * (1 - Math.exp(-dt / 0.8)); f.yaw = (f.yaw + f.wy * dt) % TAU; f.pitch += (AQ.clamp(Math.atan2(dy, Math.hypot(dx, dz)), -0.32, 0.32) - f.pitch) * (1 - Math.exp(-dt / 1.6));
      f.v += (L.v * AQ.clamp(0.75 + (dx * c + dz * s - 1.1) * 0.6 + 0.25, 0.45, 1.6) - f.v) * (1 - Math.exp(-dt / 1.5));
      f.x += Math.cos(f.yaw) * Math.cos(f.pitch) * f.v * dt; f.y += Math.sin(f.pitch) * f.v * dt; f.z -= Math.sin(f.yaw) * Math.cos(f.pitch) * f.v * dt;
      if (!(d < 80)) { f.x = L.x; f.y = L.y; f.z = L.z; f.yaw = L.yaw; f.pitch = f.wy = 0; f.v = o.speed; }
      var u = f.b.u, rel = f.v / o.size; f.ph = (f.ph + dt * TAU * (0.5 + rel * 1.5)) % (TAU * 1000); u.uMove.value.set(f.ph, 0.10 * (0.5 + 0.5 * Math.max(0, Math.sin(t * 0.6 + f.s))), AQ.clamp(-f.wy * 1.3, -0.9, 0.9), o.fin || 0.1); u.uMore.value.set(0.5 + 0.5 * Math.sin(t * 2 + f.s), 0.25, 0, 0);
      f.b.place(f.x, f.y, f.z, f.yaw, f.pitch, f.wy * 0.1);
    }
  };

  /* bottom dwellers: sit still for minutes, matching the ground, then lift off, glide somewhere new and vanish again */
  AQ.Percher = function (name, o, scene, shadow) {
    Swimmer.call(this, o); this.body = new Body(name, o, scene, shadow); this.ph = 0; this.mode = 'rest'; this.wait = 25 + Math.random() * 50; this.set = 1; this.led = true; this.up = new T.Vector3(0, 1, 0); this.findPerch(true); this.x = this.px; this.y = this.py; this.z = this.pz; this.camo = 1; this.nq = new T.Quaternion(); this.fq = new T.Quaternion();
  };
  AQ.Percher.prototype = Object.create(Swimmer.prototype);
  AQ.Percher.prototype.normal = function (x, z, r) { var h = AQ.top, n = this.up2 || (this.up2 = new T.Vector3()); n.set((h(x - r, z) - h(x + r, z)) / (2 * r), 1, (h(x, z - r) - h(x, z + r)) / (2 * r)); return n.normalize(); };
  AQ.Percher.prototype.findPerch = function (first) {
    var o = this.o, F = AQ.focus, best = -1e9, i;
    for (i = 0; i < (o.level ? 160 : 60); i++) {
      var x = AQ.clamp(F.x + (Math.random() * 2 - 1) * F.w * 0.85, -15, 15), z = AQ.lerp(o.zr[0], o.zr[1], Math.random()), y = AQ.top(x, z), n = this.normal(x, z, this.len * 0.3), fl = y - AQ.floorY(x, z), s = Math.random() * 2;
      if (o.on === 'sand') s -= fl > 0.12 ? 50 : 0, s += Math.min(2, AQ.clear(x, y + 1.2, z)) * 2; else s += fl > 0.5 ? 6 : -10;
      s -= (1 - n.y) * 14 + (y > o.yr[1] ? 40 : 0); var r = this.len * 0.4; s -= (Math.abs(AQ.top(x + r, z) - y) + Math.abs(AQ.top(x - r, z) - y) + Math.abs(AQ.top(x, z + r) - y) + Math.abs(AQ.top(x, z - r) - y)) * (o.level || 3) / this.len;
      s += z * 0.35 - Math.abs(Math.hypot(x - this.x, z - this.z) - 6) * (first ? 0 : 0.3); if (AQ.clear(x, y + this.len * 0.5 + 0.8, z) < 0.6) s -= 20;
      if (o.level) { s = Math.random() * 1.5 + (fl > 0.4 ? 1 : 0) + z * 0.4 - (y > o.yr[1] ? 40 : 0) - (AQ.clear(x, y + 1.6, z) < 1 ? 20 : 0); for (var a = 0; a < 8; a++) for (r = 0.28; r < 0.6; r += 0.27) s -= Math.pow(Math.abs(AQ.top(x + Math.cos(a * 0.785) * r * this.len, z + Math.sin(a * 0.785) * r * this.len) - y), 1.5) * 1.2; }
      for (var m = 0; m < ALL.length; m++) { var w = ALL[m]; if (w !== this && w.mode) s -= 12 * Math.max(0, 1 - Math.hypot(w.px - x, w.pz - z) / ((w.len + this.len) * 0.75)); }
      if (s > best) { best = s; this.px = x; this.pz = z; this.py = y + (o.sit || 0.1) * this.len; }
    }
  };
  AQ.Percher.prototype.update = function (dt) {
    var o = this.o, up; this.t += dt; this.wait -= dt;
    if (this.mode === 'rest') { this.set = Math.min(1, this.set + dt / 5); this.v = 0; this.wy *= Math.exp(-dt); if (this.wait < 6) this.wake = 1; if (this.wait < 0) { this.findPerch(); this.mode = 'go'; this.wait = 70; this.y0 = this.y; } }
    else {
      var d = Math.hypot(this.px - this.x, this.pz - this.z), hi = Math.max(this.py, this.y0) + this.len * 0.9; this.set = Math.max(0, this.set - dt / 3.5);
      if (this.mode === 'go') { this.tx = this.px; this.tz = this.pz; this.ty = d > this.len * 2.2 ? Math.min(hi, o.yr[1] + 2) : this.py + this.len * 0.35; this.y += this.set * dt * 0.5; this.step(dt); if (d < this.len * 0.55 || (this.wait < 0 && AQ.top(this.x, this.z) < o.yr[1])) { if (this.wait < 0 && d > this.len) { this.px = this.x; this.pz = this.z; this.py = AQ.top(this.x, this.z) + (o.sit || 0.1) * this.len; } this.mode = 'land'; } }
      else { var k = 1 - Math.exp(-dt / 2.4); this.v *= Math.exp(-dt / 1.2); this.x += (this.px - this.x) * k; this.y += (this.py - this.y) * k; this.z += (this.pz - this.z) * k; this.wy *= Math.exp(-dt / 0.8); this.pitch *= Math.exp(-dt / 1.5); this.roll *= Math.exp(-dt); if (Math.abs(this.y - this.py) < 0.03 * this.len) { this.mode = 'rest'; this.wait = o.stay * (0.7 + Math.random() * 0.8); } }
    }
    var want = this.mode === 'rest' && this.wait > 9 ? 1 : 0; this.camo += (want - this.camo) * (1 - Math.exp(-dt / (want ? 9 : 4)));
    var u = this.body.u, m = u.uMove.value, sw = this.mode === 'rest' ? 0 : 1; this.act = (this.act || 0) + (sw - (this.act || 0)) * (1 - Math.exp(-dt / 1.2));
    this.ph = (this.ph + dt * TAU * (0.12 + 0.75 * this.act)) % (TAU * 1000); m.x = this.ph; m.y = (o.sweep || 0.1) * this.act; m.z = AQ.clamp(-this.wy * 1.4, -1, 1); m.w = AQ.lerp(o.fin === undefined ? 0.15 : o.fin, 0.5, this.act * 0.4); u.uMore.value.set(0.5 + 0.5 * Math.sin(this.t * 1.1), 0.05 + 0.4 * this.act, AQ.smooth(0, 1, this.set), this.camo * (o.camo || 1));
    var s = this.mode === 'rest' ? AQ.smooth(0, 1, this.set) : this.mode === 'land' ? AQ.smooth(this.len * 0.5, 0, this.y - this.py) : AQ.smooth(0, 1, this.set); up = this.normal(this.x, this.z, this.len * 0.3); this.up.lerp(up, 1 - Math.exp(-dt / 1.5));
    var B = this.body; E.set(this.roll, this.yaw, this.pitch, 'YZX'); B.q.setFromEuler(E); this.nq.setFromUnitVectors(Y, this.up2.copy(this.up).normalize()); this.fq.identity().slerp(this.nq, s); B.q.premultiply(this.fq); B.p.set(this.x, this.y, this.z); B.commit();
  };
  var Y = new T.Vector3(0, 1, 0);
})();
