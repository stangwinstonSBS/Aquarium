/* A large sea nettle. Too transparent to scan, so it is grown here: a pulsing two-skinned bell, trailing tentacles and frilled arms. */
(function () {
  'use strict';
  var T = THREE, TAU = AQ.TAU;
  var V = [
    'uniform float uPh,uLen;uniform vec3 uDrag;uniform vec4 uW;varying vec3 vP,vN;varying vec4 vQ;', // uPh pulse phase, uW slow sway phases
    'float pul(float t){float p=fract(t);return smoothstep(0.,.30,p)*(1.-smoothstep(.30,.98,p));}',
    'vec3 bell(float a,float v,float in_){float c=pul(uPh-v*.13);float th=v*1.72;float r=sin(th)*(1.-.30*c*v*v)*(1.-.09*smoothstep(.86,1.,v));float y=cos(th)*(.70+.17*c)+.10*c*v;',
    ' float lap=smoothstep(.88,1.,v);r*=1.+.012*cos(a*32.)*smoothstep(.3,.9,v);y-=lap*(.035+.055*abs(cos(a*16.)));r+=.02*sin(a*3.+uW.x)*v;y+=.025*sin(a*2.+uW.y)*v*v;float t=(.15*pow(1.-v,.7)+.012)*in_;return vec3(cos(a)*(r-t*sin(th)),y-t*cos(th),sin(a)*(r-t*sin(th)));}',
    'vec3 trail(vec3 p,float s){return p+uDrag*s*s*uLen;}'
  ].join('\n');
  var FINISH = 'vec4 w=modelMatrix*vec4(p,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}';
  var BELL_VS = V + 'attribute vec3 aB;void main(){float a=aB.x,v=aB.y;vec3 p=bell(a,v,aB.z),x=bell(a+.01,v,aB.z),y=bell(a,min(v+.01,1.),aB.z),z=bell(a,v-.01,aB.z);vec3 n=normalize(cross(y-z,x-p+vec3(1e-6)));if(v<.02)n=vec3(0.,1.,0.);vN=normalize(mat3(modelMatrix)*n);vQ=vec4(a,v,aB.z,0.);' + FINISH;
  // light arrives from above and glows through; grazing angles look through more tissue, so they are denser
  var LIT = 'varying vec3 vP,vN;varying vec4 vQ;vec3 glow(vec3 tint,vec3 N,vec3 V){float th=.5+.5*dot(N,uSunDir);float ca=caustic(vP)*uCaus;float sh=shadow(vP,N);return tint*(uAmbTop*1.15+uAmbBot*.6+uSunCol*(.42+.34*th+.16*ca)*(.45+.55*sh)+uGlow*.25);}';
  var BELL_FS = LIT + [
    'uniform float uSide;void main(){vec3 V=normalize(cameraPosition-vP);vec3 N=normalize(vN);float nv=abs(dot(N,V));float a=vQ.x,v=vQ.y;',
    'float n=texture2D(uNoise,vec2(a*.35,v*.8)).r,n2=texture2D(uNoise,vec2(a*1.9,v*3.1)).r;',
    // sixteen rust-coloured rays that fork into the freckled rim
    'float w=abs(fract(a*16./6.28318+.5*0.)-.5)*2.;float st=smoothstep(.62,.95,w+.16*(n2-.5)-(.25-.2*v)*.6)*smoothstep(.16,.42,v)*(1.-.35*smoothstep(.93,1.,v));st*=.55+.6*n;float fr=smoothstep(.60,.72,n2)*smoothstep(.35,1.,v)*.5;',
    'vec3 tint=mix(vec3(.93,.70,.42),vec3(.62,.20,.07),clamp(st+fr*.6,0.,1.));tint=mix(tint,vec3(.98,.84,.62),smoothstep(.35,.0,v)*.6);float dens=.17+.50*st+.20*fr+.16*smoothstep(.9,1.,v);dens*=vQ.z>.5?.55:1.;',
    'float al=1.-pow(1.-min(dens,.92),1./(nv*.85+.15));vec3 c=glow(tint,N,V);vec3 H=normalize(uSunDir+V);c+=(uSunCol*pow(sat(dot(N,H)),90.)*1.1+env(reflect(-V,N),.2)*(.03+.5*pow(1.-nv,4.)))*(1.-vQ.z);',
    'if((dot(N,V)>0.)!=(uSide>0.))discard;gl_FragColor=finish(fogged(c,vP),al*(1.-fogAmt(vP)*.5));}'
  ].join('\n');
  var TENT_VS = V + [
    'attribute vec4 aT;attribute vec2 aR;', // angle, along, side, thickness / random
    'vec3 at(float s){float a=aT.x;vec3 r=bell(a,.985,0.);float c=pul(uPh-.13-s*1.15),c0=pul(uPh-.13);float k=(1.-.30*c)/(1.-.30*c0);r.xz*=mix(1.,k*(1.-.38*s),smoothstep(0.,.12,s));float L=uLen*(.72+.5*aR.x);',
    ' float am=.42*s*(.35+.65*s);vec3 p=r+vec3(am*sin(uW.x+a*2.-s*5.5)+.09*s*sin(uW.y*2.+a*7.-s*17.),-L*s,am*cos(uW.y+a*3.-s*4.8)+.09*s*cos(uW.x*2.+a*5.-s*19.));return trail(p,s);}',
    'void main(){float s=aT.y;vec3 p=at(s),q=at(s+.01);vec4 w0=modelMatrix*vec4(p,1.);vec3 tg=normalize(mat3(modelMatrix)*(q-p));vec3 V=normalize(cameraPosition-w0.xyz);vec3 sd=normalize(cross(tg,V));float sc=length(modelMatrix[0].xyz);w0.xyz+=sd*aT.z*aT.w*(1.-.72*s)*(1.+.35*sin(s*150.+aR.y*30.)*step(.02,s))*sc;vN=normalize(V+sd*aT.z*.8);vQ=vec4(aT.z,s,aR);vP=w0.xyz;gl_Position=projectionMatrix*viewMatrix*w0;}'
  ].join('\n');
  var TENT_FS = LIT + 'void main(){vec3 V=normalize(cameraPosition-vP);vec3 N=normalize(vN);float e=1.-vQ.x*vQ.x;vec3 c=glow(mix(vec3(.55,.16,.07),vec3(.80,.42,.22),vQ.y),N,V)*(.75+.5*e);gl_FragColor=finish(fogged(c,vP),(.35+.55*e)*(1.-.55*vQ.y)*(1.-fogAmt(vP)*.5));}';
  var ARM_VS = V + [
    'attribute vec4 aT;', // arm angle, along, across, layer
    'vec3 at(float s,float x){float a=aT.x;float L=uLen*.62;float am=.34*s*(.3+.7*s);vec3 c=vec3(cos(a)*.16*(1.-.5*s),.30-L*s,sin(a)*.16*(1.-.5*s));float cc=pul(uPh-.2-s*.9);c.xz*=1.+.25*cc;c+=vec3(am*sin(uW.x*1.+a-s*4.2),0.,am*cos(uW.y+a*1.7-s*3.9));',
    ' float tw=a+s*5.5+.5*sin(uW.z+s*4.)+aT.w*1.57;vec3 d=vec3(cos(tw),0.,sin(tw)),e=vec3(-d.z,0.,d.x);float wd=(.055+.27*smoothstep(.0,.16,s)*pow(1.-s,.75));float f=x*x;',
    ' float r1=sin(s*46.+aT.w*2.+x*1.7+uW.z),r2=sin(s*103.+x*3.1+a*5.-uW.w),r3=sin(s*211.+x*2.+a);vec3 p=c+d*x*wd*(1.+.22*r2*f)+e*f*(.105*r1+.055*r2+.022*r3)*(1.-.55*s)+vec3(0.,f*.05*r2,0.);return trail(p,s*.8);}',
    'void main(){float s=aT.y,x=aT.z;vec3 p=at(s,x),u=at(s+.004,x),v=at(s,x+.04);vN=normalize(mat3(modelMatrix)*cross(u-p,v-p));vQ=vec4(x,s,aT.xw);' + FINISH
  ].join('\n');
  var ARM_FS = LIT + 'void main(){vec3 V=normalize(cameraPosition-vP);vec3 N=normalize(vN);if(dot(N,V)<0.)N=-N;float nv=dot(N,V);float n=texture2D(uNoise,vec2(vQ.y*3.1+vQ.z,vQ.x*.35)).r;vec3 c=glow(mix(vec3(.97,.86,.74),vec3(.90,.58,.42),smoothstep(.35,.7,n)*.7),N,V);float ed=smoothstep(.62,1.,abs(vQ.x));float d=.13+.20*n+.22*ed;float a=1.-pow(1.-d,1./(nv*.8+.2));gl_FragColor=finish(fogged(c*(.86+.35*ed),vP),a*smoothstep(1.,.86,vQ.y)*(1.-fogAmt(vP)*.5));}';

  function bufs(o) { var g = new T.BufferGeometry(), k; for (k in o.a) g.setAttribute(k, new T.BufferAttribute(new Float32Array(o.a[k][0]), o.a[k][1])); g.setAttribute('position', new T.BufferAttribute(new Float32Array(o.n * 3), 3)); g.setIndex(o.i); return g; }
  function bellGeo(inner) { var A = 160, B = 44, a = [], ix = [], i, j; for (j = 0; j <= B; j++) for (i = 0; i <= A; i++) a.push(i / A * TAU, Math.pow(j / B, 0.9), inner); for (j = 0; j < B; j++) for (i = 0; i < A; i++) { var p = j * (A + 1) + i; ix.push(p, p + 1, p + A + 1, p + 1, p + A + 2, p + A + 1); } return bufs({ a: { aB: [a, 3] }, n: a.length / 3, i: ix }); }
  function tentGeo(n, seg) { var t = [], r = [], ix = [], i, j, q = AQ.rng(3); for (i = 0; i < n; i++) { var a = (i + 0.5 + (q() - 0.5) * 0.4) / n * TAU, r1 = q(), r2 = q(), b = t.length / 4; for (j = 0; j <= seg; j++) { var s = Math.pow(j / seg, 1.1); t.push(a, s, -1, 0.017, a, s, 1, 0.017); r.push(r1, r2, r1, r2); if (j < seg) { var k = b + j * 2; ix.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } } } return bufs({ a: { aT: [t, 4], aR: [r, 2] }, n: t.length / 4, i: ix }); }
  function armGeo() { var t = [], ix = [], S = 260, W = 10, k, l, i, j; for (k = 0; k < 4; k++) for (l = 0; l < 2; l++) { var b = t.length / 4; for (j = 0; j <= S; j++) for (i = 0; i <= W; i++) t.push(k * TAU / 4 + 0.4, j / S, i / W * 2 - 1, l); for (j = 0; j < S; j++) for (i = 0; i < W; i++) { var p = b + j * (W + 1) + i; ix.push(p, p + 1, p + W + 1, p + 1, p + W + 2, p + W + 1); } } return bufs({ a: { aT: [t, 4] }, n: t.length / 4, i: ix }); }
  var geos = null;

  AQ.Jelly = function (o, scene) {
    if (!geos) geos = { out: bellGeo(0), in_: bellGeo(1), tent: tentGeo(24, 90), arm: armGeo() };
    var u = this.u = { uPh: { value: Math.random() }, uLen: { value: o.trail || 3.6 }, uDrag: { value: new T.Vector3() }, uW: { value: new T.Vector4(Math.random() * 6, Math.random() * 6, Math.random() * 6, Math.random() * 6) } }, me = this;
    function add(g, vs, fs, side, order) { var x = {}, k; for (k in u) x[k] = u[k]; x.uSide = { value: side }; var m = new T.Mesh(g, AQ.material(vs, fs, x, { side: T.DoubleSide, transparent: true, depthWrite: false })); m.frustumCulled = false; m.matrixAutoUpdate = false; m.renderOrder = 3 + order * 0.01; scene.add(m); me.parts.push(m); }
    this.parts = [];
    add(geos.out, BELL_VS, BELL_FS, -1, 0); add(geos.in_, BELL_VS, BELL_FS, -1, 1); add(geos.arm, ARM_VS, ARM_FS, 1, 2); add(geos.tent, TENT_VS, TENT_FS, 1, 3); add(geos.in_, BELL_VS, BELL_FS, 1, 4); add(geos.out, BELL_VS, BELL_FS, 1, 5);
    this.o = o; this.r = o.size; this.x = o.x; this.y = o.y; this.z = o.z; this.len = o.size * 2.4; this.ghost = false; this.q = new T.Quaternion(); this.tq = new T.Quaternion(); this.ax = new T.Vector3(0, 1, 0); this.want = new T.Vector3(0, 1, 0); this.v = new T.Vector3(); this.dr = new T.Vector3(); this.iq = new T.Quaternion(); this.t = Math.random() * 100; this.seed = Math.random() * 100; this.spin = Math.random() * 6; this.m = new T.Matrix4(); this.pos = new T.Vector3(); this.sc = new T.Vector3(1, 1, 1).multiplyScalar(o.size);
    AQ.ALL.push(this);
  };
  var UP = new T.Vector3(0, 1, 0), S = new T.Quaternion();
  AQ.Jelly.prototype.update = function (dt) {
    var o = this.o, u = this.u, p; this.t += dt; u.uPh.value = (u.uPh.value + dt / (o.period || 3.4)) % 1000; p = u.uPh.value % 1;
    // drifts round a wide slow loop; leans the way it is going
    var A = this.t * 0.021 + this.seed, tx = o.x + Math.sin(A) * o.range[0], ty = o.y + Math.sin(A * 1.37 + 1) * o.range[1], tz = o.z + Math.cos(A * 0.83) * o.range[2];
    this.want.set((tx - this.x) * 0.12, 1.15 + AQ.clamp((ty - this.y) * 0.25, -0.4, 0.5), (tz - this.z) * 0.12); this.want.x = AQ.clamp(this.want.x, -0.75, 0.75); this.want.z = AQ.clamp(this.want.z, -0.6, 0.6); this.want.normalize();
    this.ax.lerp(this.want, 1 - Math.exp(-dt / 7)).normalize();
    var thrust = p < 0.34 ? Math.sin(p / 0.34 * Math.PI) * 0.62 : 0, sink = 0.105 + AQ.clamp((this.y - ty) * 0.05, -0.08, 0.12); // each beat lifts it, then it settles
    this.v.multiplyScalar(Math.exp(-dt * 0.75)).addScaledVector(this.ax, thrust * dt * (o.size * 0.6 + 0.2)); this.v.y -= sink * dt * 0.75 * (o.size * 0.6 + 0.2);
    var c = AQ.clear(this.x, this.y, this.z), m = o.size * 1.6 + 0.6, e = 0.4; if (c < m) { var k = (m - c) * 0.10 * dt / (2 * e); this.v.x += (AQ.clear(this.x + e, this.y, this.z) - AQ.clear(this.x - e, this.y, this.z)) * k; this.v.y += (AQ.clear(this.x, this.y + e, this.z) - AQ.clear(this.x, this.y - e, this.z)) * k; this.v.z += (AQ.clear(this.x, this.y, this.z + e) - AQ.clear(this.x, this.y, this.z - e)) * k; }
    this.x += (this.v.x + (tx - this.x) * 0.008) * dt; this.y += (this.v.y + (ty - this.y) * 0.012) * dt; this.z += (this.v.z + (tz - this.z) * 0.008) * dt;
    if (!(Math.abs(this.x) + Math.abs(this.y) + Math.abs(this.z) < 90)) { this.x = o.x; this.y = o.y; this.z = o.z; this.v.set(0, 0, 0); this.ax.set(0, 1, 0); }
    this.spin += dt * 0.017; this.q.setFromUnitVectors(UP, this.ax); S.setFromAxisAngle(UP, this.spin); this.q.multiply(S);
    // tentacles stream behind the motion and hang down however the bell tilts
    this.iq.copy(this.q).invert(); this.tq.identity(); var w = this.dr.set(-this.v.x * 1.6, -this.v.y * 0.5 - 1, -this.v.z * 1.6).normalize().applyQuaternion(this.iq); w.y += 1; u.uDrag.value.lerp(w.multiplyScalar(0.9), 1 - Math.exp(-dt / 2.5));
    var W = u.uW.value; W.x = (W.x + dt * 0.43) % (TAU * 100); W.y = (W.y + dt * 0.37) % (TAU * 100); W.z = (W.z + dt * 0.21) % (TAU * 100); W.w = (W.w + dt * 0.33) % (TAU * 100);
    this.pos.set(this.x, this.y, this.z); this.m.compose(this.pos, this.q, this.sc); for (var i = 0; i < this.parts.length; i++) { this.parts[i].matrix.copy(this.m); this.parts[i].matrixWorld.copy(this.m); }
  };
})();
