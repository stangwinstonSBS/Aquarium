/* The octopus. Swimming, it jets mantle-first with its arms streaming; settled, the same arms fan out and drape over the actual rock,
   and its skin takes on the colour of whatever it sits on until it decides to show itself. */
(function () {
  'use strict';
  var T = THREE;
  AQ.octoVS = function () {
    return AQ.HEAD + [
      '\nuniform highp sampler2D tH;uniform vec4 uAt;uniform float uL;', // uAt: position, heading
      'float hAt(vec2 p){vec2 u=clamp((p+vec2(24.,22.))/.125-.5,vec2(0.),vec2(382.,254.));ivec2 i=ivec2(floor(u));vec2 f=fract(u);float a=texelFetch(tH,i,0).r,b=texelFetch(tH,i+ivec2(1,0),0).r,c=texelFetch(tH,i+ivec2(0,1),0).r,d=texelFetch(tH,i+ivec2(1,1),0).r;return mix(mix(a,b,f.x),mix(c,d,f.x),f.y);}',
      'void main(){vec3 q=uC+aP.xyz*uS,n=aN.xyz;vT=1.;vB=q;vU=uv;float t=max(.15-q.x,0.);float br=uMore.x;',
      // swimming
      'vec3 a=q;vec3 na=n;float jet=uMore.y;float sp=smoothstep(0.,.25,t);a.yz*=1.+sp*(.75*jet-.12);float ph=uMove.x;a.y+=t*t*.42*sin(ph*.5-t*6.5)+.05*t*sin(ph*.7+q.z*40.);a.z+=t*t*.30*sin(ph*.37-t*5.+1.);a.yz*=1.+smoothstep(.22,.36,q.x)*(.07*br-.16*jet);bendY(a,na,.12,uMove.z);',
      // settled: the arms trail out behind and lie on the actual rock, slowly searching; the head and mantle stay whole
      'float cy=cos(uAt.w),sy=sin(uAt.w);vec3 b=q;float sp2=smoothstep(.0,.42,t);b.z*=1.+.55*sp2;b.z+=t*t*.5*sin(ph*.045+q.z*9.);b.x+=t*t*.22*sin(ph*.038+q.z*23.);',
      'if(t<=0.){float s=q.x-.15;float bl=smoothstep(.0,.16,s)*uPiv.x;float cc=cos(bl),ss=sin(bl);b.x=.15+s*cc-q.y*ss;b.y=s*ss+q.y*cc;b.yz*=1.+.045*br*smoothstep(.2,.3,q.x);}',
      'vec4 wa=modelMatrix*vec4(a,1.);vec3 wb=vec3(cy*b.x+sy*b.z,b.y,-sy*b.x+cy*b.z)*uL+uAt.xyz;float drape=smoothstep(.0,.20,t);float e=.18;float gy=hAt(wb.xz);vec3 gn=normalize(vec3(hAt(wb.xz-vec2(e,0.))-hAt(wb.xz+vec2(e,0.)),2.*e,hAt(wb.xz-vec2(0.,e))-hAt(wb.xz+vec2(0.,e))));',
      'wb.y=mix(wb.y+.066*uL,gy+(clamp((q.y+.085)*.62,0.,.12)+.004)*uL,drape);vec3 nb=mix(n,vec3(n.x,n.y,n.z),1.);nb=vec3(cy*nb.x+sy*nb.z,nb.y,-sy*nb.x+cy*nb.z);nb=normalize(nb+(gn-vec3(0.,1.,0.))*drape*max(nb.y,0.));',
      'float st=smoothstep(0.,1.,uMore.z);vec3 w=mix(wa.xyz,wb,st);vec3 nwa=normalize(NM*na);vP=w;vN=mix(nwa,nb,st);gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}'
    ].join('\n');
  };
  AQ.Octopus = function (o, scene, shadow) {
    this.hx = { tH: { value: AQ.heightTex(16, 0.22) }, uAt: { value: new T.Vector4() }, uL: { value: o.len } }; o.vs = AQ.octoVS(); o.uniforms = this.hx; o.camo = 0.93; o.skin = [0.34, 0.05, 0, 1.5];
    AQ.Percher.call(this, 'octopus', o, scene, shadow); this.jet = 0; this.jp = 0;
  };
  AQ.Octopus.prototype = Object.create(AQ.Percher.prototype);
  AQ.Octopus.prototype.update = function (dt) {
    AQ.Percher.prototype.update.call(this, dt);
    var m = this.body.u.uMore.value, a = this.hx.uAt.value; this.jp = (this.jp + dt / 3.2) % 1; var j = this.jp < 0.22 ? AQ.smooth(0, 0.22, this.jp) : 1 - AQ.smooth(0.22, 1, this.jp);
    m.y = (1 - j) * 0.8 * this.act; this.boost = 0.75 + 0.8 * j; this.body.u.uMove.value.x = this.ph * 0.75;
    // where the body sits while settled follows the ground smoothly
    var L = this.len, X = this.x + Math.cos(this.yaw) * L * 0.36, Z = this.z - Math.sin(this.yaw) * L * 0.36, tl = AQ.clamp(Math.atan2(AQ.top(X, Z) - AQ.top(this.x, this.z) + 0.0 * L, L * 0.36), -0.3, 0.55) + 0.03 * Math.sin(this.t * 0.21); this.tl = AQ.lerp(this.tl || 0, tl, 1 - Math.exp(-dt / 1.5)); this.body.u.uPiv.value.x = this.tl;
    a.set(this.x, this.gy = AQ.lerp(this.gy === undefined ? this.y : this.gy, this.y - (this.o.sit || 0) * this.len, 1 - Math.exp(-dt / 0.8)), this.z, this.yaw);
  };
})();
