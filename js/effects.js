/* Water itself: backdrop, surface, light shafts, drifting specks and a few bubbles. */
(function () {
  'use strict';
  var T = THREE, TAU = AQ.TAU;

  AQ.buildWater = function (scene) {
    var bg = new T.BufferGeometry(); bg.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 1, 3, -1, 1, -1, 3, 1]), 3));
    var back = new T.Mesh(bg, AQ.material('varying vec3 vD;uniform mat4 uIP;void main(){vec4 a=uIP*vec4(position.xy,1.,1.);vD=a.xyz/a.w-cameraPosition;gl_Position=vec4(position.xy,.99999,1.);}', 'varying vec3 vD;void main(){gl_FragColor=finish(water(normalize(vD)),1.);}', { uIP: { value: new T.Matrix4() } }, { depthWrite: false, depthTest: false }));
    back.frustumCulled = false; back.renderOrder = -10; scene.add(back);
    back.onBeforeRender = function (r, s, cam) { back.material.uniforms.uIP.value.multiplyMatrices(cam.matrixWorld, cam.projectionMatrixInverse); };

    // the surface seen from below: rippling mirror with the bright sky breaking through overhead
    var g = new T.PlaneGeometry(150, 110, 1, 1); g.rotateX(Math.PI / 2); g.translate(0, AQ.WORLD.surface, -30);
    var surf = new T.Mesh(g, AQ.material('varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', [
      'varying vec3 vP;void main(){vec2 u=vP.xz;vec2 a=vec2(texture2D(uNoise,u*.021+uCOff.xy).r,texture2D(uNoise,u.yx*.023+uCOff.zw+.37).r),b=vec2(texture2D(uNoise,u.yx*.047+uCOff.zw).r,texture2D(uNoise,u*.043+uCOff.xw+.71).r),c=vec2(texture2D(uNoise,u*.11-uCOff.zy).r,texture2D(uNoise,u.yx*.12+uCOff.yx).r);',
      'vec2 n=(a-.5)*1.25+(b-.5)*.8+(c-.5)*.35;vec3 N=normalize(vec3(n.x,-1.,n.y));vec3 V=normalize(vP-cameraPosition);float up=sat(dot(V,-N));',
      'float win=smoothstep(.22,.75,up);float ca=texture2D(uCausT,u*.055+n*.12+uCOff.xy).r;vec3 sky=uWTop*1.25+uGlow*(.35+ca*.7);vec3 ref=water(reflect(V,N))*1.06;',
      'vec3 col=mix(ref,sky,win);gl_FragColor=finish(fogged(col,vP),1.);}'].join('\n'), {}, { side: T.DoubleSide }));
    surf.frustumCulled = false; scene.add(surf);

    // shafts of light
    var n = 20, p = [], uv = [], id = [], ix = [], i, r = AQ.rng(5);
    for (i = 0; i < n; i++) { var x = -21 + i * 2.25 + r() * 1.6, z = -11 + r() * 13, w = 0.7 + r() * 1.7, h = 20, b = p.length / 3; [[0, 0], [1, 0], [0, 1], [1, 1]].forEach(function (c) { var s = (c[0] - 0.5) * 2 * w * (1 + c[1] * 1.1); p.push(x + s, AQ.WORLD.surface - c[1] * h, z); uv.push(c[0], c[1]); id.push(r() * 0 + i / n); }); ix.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); }
    var rg = new T.BufferGeometry(); rg.setAttribute('position', new T.BufferAttribute(new Float32Array(p), 3)); rg.setAttribute('uv', new T.BufferAttribute(new Float32Array(uv), 2)); rg.setAttribute('aI', new T.BufferAttribute(new Float32Array(id), 1)); rg.setIndex(ix);
    var rays = new T.Mesh(rg, AQ.material('attribute float aI;varying vec2 vU;varying float vI;varying vec3 vP;void main(){vec3 q=position;q.xz-=uSunDir.xz/uSunDir.y*uv.y*20.*vec2(1.25,.6);vP=q;vU=uv;vI=aI;gl_Position=projectionMatrix*viewMatrix*vec4(q,1.);}', [
      'varying vec2 vU;varying float vI;varying vec3 vP;uniform float uRay;void main(){float e=smoothstep(0.,.5,vU.x)*smoothstep(1.,.5,vU.x);float s=texture2D(uNoise,vec2(vU.x*.10+vI*3.7+uCOff.x*2.,vI*5.1+uCOff.y)).r;float s2=texture2D(uNoise,vec2(vU.x*.32+vI*7.+uCOff.z,vI)).r;',
      'float pul=.55+.45*sin(uTime*(.11+floor(vI*5.)*.03)+vI*37.);float a=e*e*smoothstep(.36,.78,s)*(.5+s2)*pow(1.-vU.y,1.25)*smoothstep(0.,.05,vU.y)*pul*uRay;gl_FragColor=vec4(mix(uWTop,uGlow,.6)*a,1.);}'].join('\n'), { uRay: { value: 1 } }, { transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide }));
    rays.frustumCulled = false; rays.renderOrder = 7; scene.add(rays); AQ.rays = rays;

    // marine snow: positions loop inside a box; speeds are whole cycles per time loop
    var N = 900, sp = new Float32Array(N * 3), sv = new Float32Array(N * 4);
    for (i = 0; i < N; i++) { sp[i * 3] = r(); sp[i * 3 + 1] = r(); sp[i * 3 + 2] = r(); sv[i * 4] = Math.round((r() - 0.5) * 8) / AQ.LOOP; sv[i * 4 + 1] = -Math.round(4 + r() * 12) / AQ.LOOP; sv[i * 4 + 2] = r() * TAU; sv[i * 4 + 3] = 0.4 + Math.pow(r(), 4) * 1.6; }
    var pg = new T.BufferGeometry(); pg.setAttribute('position', new T.BufferAttribute(sp, 3)); pg.setAttribute('aV', new T.BufferAttribute(sv, 4));
    var snow = new T.Points(pg, AQ.material('attribute vec4 aV;varying float vA;varying vec3 vP;void main(){vec3 q=fract(position+vec3(aV.x,aV.y,0.)*uTime);float ed=smoothstep(0.,.06,q.x)*smoothstep(1.,.94,q.x)*smoothstep(0.,.05,q.y)*smoothstep(1.,.95,q.y);q=vec3(-18.,0.,-12.)+q*vec3(36.,14.,27.);q.x+=.35*sin(uTime*.31+aV.z);q.z+=.3*cos(uTime*.23+aV.z*2.);vP=q;vec4 v=viewMatrix*vec4(q,1.);float s=aV.w*.055*uRes.y*projectionMatrix[1][1]*.5/-v.z;vA=min(1.,s*s*.25)*ed*(.5+.5*sin(uTime*.7+aV.z*3.));gl_PointSize=max(s,2.);gl_Position=projectionMatrix*v;}',
      'varying float vA;varying vec3 vP;void main(){float d=length(gl_PointCoord-.5)*2.;float a=pow(sat(1.-d),1.6)*vA*.30*(1.-fogAmt(vP));vec3 c=uAmbTop*.9+uSunCol*(.25+caustic(vP)*.5);gl_FragColor=vec4(c*a,1.);}', {}, { transparent: true, depthWrite: false, blending: T.AdditiveBlending }));
    snow.frustumCulled = false; snow.renderOrder = 8; scene.add(snow);
  };

  /* One fixed pool of bubbles. Nothing is allocated after start-up. */
  AQ.Bubbles = function (scene) {
    var N = 90, pos = new Float32Array(N * 3), dat = new Float32Array(N * 2), life = new Float32Array(N), vx = new Float32Array(N), head = 0, i;
    for (i = 0; i < N; i++) pos[i * 3 + 1] = -99;
    var g = new T.BufferGeometry(), ap = new T.BufferAttribute(pos, 3).setUsage(T.DynamicDrawUsage), ad = new T.BufferAttribute(dat, 2).setUsage(T.DynamicDrawUsage);
    g.setAttribute('position', ap); g.setAttribute('aD', ad);
    var m = new T.Points(g, AQ.material('attribute vec2 aD;varying float vA;varying vec3 vP;void main(){vA=aD.y;vP=position;vec4 v=viewMatrix*vec4(position,1.);gl_PointSize=clamp(aD.x*uRes.y*projectionMatrix[1][1]*.5/-v.z,0.,uRes.y*.05);gl_Position=projectionMatrix*v;}',
      'varying float vA;varying vec3 vP;void main(){vec2 q=gl_PointCoord*2.-1.;float r=length(q);if(r>1.||vA<=0.)discard;float rim=smoothstep(.6,.95,r)*smoothstep(1.,.93,r);float hi=smoothstep(.24,.0,length(q-vec2(-.34,-.42)))+.4*smoothstep(.2,.0,length(q-vec2(.4,.45)));vec3 c=(uAmbTop*1.1+uSunCol*.4+uGlow*.3)*(rim*.6+hi*1.1+.03);gl_FragColor=vec4(c*vA*(1.-fogAmt(vP)),1.);}', {}, { transparent: true, depthWrite: false, blending: T.AdditiveBlending }));
    m.frustumCulled = false; m.renderOrder = 9; scene.add(m);
    this.add = function (x, y, z, s) { var i = head; head = (head + 1) % N; pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z; dat[i * 2] = s; life[i] = 0.001; vx[i] = Math.random() * TAU; };
    this.update = function (dt) {
      for (var i = 0; i < N; i++) { if (life[i] <= 0) continue; var j = i * 3; life[i] += dt; pos[j + 1] += (0.75 + dat[i * 2] * 5) * dt; pos[j] += Math.sin(life[i] * 5 + vx[i]) * 0.16 * dt; pos[j + 2] += Math.cos(life[i] * 4.3 + vx[i]) * 0.14 * dt; dat[i * 2 + 1] = Math.min(1, life[i] * 3); if (pos[j + 1] > AQ.WORLD.surface - 0.15) { life[i] = 0; dat[i * 2 + 1] = 0; pos[j + 1] = -99; } }
      ap.needsUpdate = ad.needsUpdate = true;
    };
  };
})();
