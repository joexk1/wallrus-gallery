import * as THREE from 'three';

/**
 * SKY CRANE SANCTUARY
 * A procedural, orbitable stochastic Gaussian sanctuary in light and water.
 * Three r170 / Wallrus. No textures, network requests, or external assets.
 * The real camera belongs to Wallrus; only an explicitly requested vista moves it.
 */
export const meta = {
  title: 'Sky Crane Sanctuary',
  description: 'A cloud-winged guardian bows to a child in a boundless blue lagoon. 49,000 dithered Gaussian splats, crisp HD-2D pixels, living cloth, and planar mirror water.',
  category: 'Nature & Landscape',
  controls: [
    { key: '1', label: 'Cerulean Noon' },
    { key: '2', label: 'Golden Dusk' },
    { key: '3', label: 'Moonlit Nocturne' },
    { key: '4', label: 'Sakura Dawn' },
    { key: '5', label: 'Splat / Pixel Mode' },
    { key: 'V', label: 'Tour Vistas' },
    { key: 'Space', label: 'Wing Breath' },
  ],
};

export function setup(ctx) {
  const { scene: hostScene, camera, renderer, controls } = ctx;
  const worldScene = new THREE.Scene();
  const scene = worldScene;
  const TAU = Math.PI * 2;
  let seed = 170028;
  const random = () => { seed = (1664525 * seed + 1013904223) >>> 0; return seed / 4294967296; };
  const rand = (a, b) => a + random() * (b - a);
  const clamp = THREE.MathUtils.clamp;
  const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
  const C = hex => new THREE.Color(hex);
  const unitY = V(0, 1, 0);
  const temp = new THREE.Object3D();
  const shared = {
    uBreath: { value: 0 }, uCloud: { value: 0 }, uSakura: { value: 0 }, uTime: { value: 0 }, uWind: { value: 0.35 }, uStyle: { value: 1.0 },
    uSun: { value: V(0.76, 0.56, 0.34).normalize() },
    uLight: { value: C('#ffe6a6') }, uMid: { value: C('#f0f3fa') },
    uShade: { value: C('#6788c2') }, uDeep: { value: C('#2b4c87') },
    uWater: { value: C('#4475bf') }, uBrightWater: { value: C('#6ea1e6') },
    uSky: { value: C('#6394db') }, uHorizon: { value: C('#8fb7ea') },
    uShimmer: { value: C('#fff0c8') }, uNight: { value: 0 },
  };
  const palettes = [
    ['#ffe094', '#dde6f5', '#587bbd', '#234480', '#3d6eb8', '#6da2e8', '#4f82cf', '#7aa9e2', '#ffeab8', 0],
    ['#ffc478', '#edd4c8', '#736190', '#26244f', '#524a75', '#ab8096', '#5c5f8c', '#d69799', '#ffd4a0', 0],
    ['#bee4ff', '#c6d6e6', '#42608c', '#071528', '#10284a', '#325c82', '#132548', '#455f82', '#9ce0f5', 1],
    ['#ffdbc4', '#f2e3ea', '#907ca1', '#464776', '#6f75aa', '#a8acd2', '#8c9fc8', '#d8c0cb', '#ffe0c8', 0],
  ];
  const colorNames = ['uLight', 'uMid', 'uShade', 'uDeep', 'uWater', 'uBrightWater', 'uSky', 'uHorizon', 'uShimmer'];
  const paletteColors = palettes.map(p => p.slice(0, 9).map(C));
  let theme = 0, brushStyle = 0, styleTarget = 1, clock = 0, breathStart = -100;
  const vistas = [
    { name: 'Iconic Aerial',     eye: V(0.8, 25.5, 23.5),  target: V(-0.2, 6.4, 1.8) },
    { name: 'Water-Level Awe',   eye: V(6.5, 2.5, 21.0),   target: V(0.0, 12.2, -0.5) },
    { name: 'Beak & Fingertips', eye: V(10.5, 7.6, 16.5),  target: V(-0.1, 4.7, 5.7) },
    { name: 'Lagoon Wide',       eye: V(-36.0, 26.0, 56.0), target: V(0.0, 9.5, -1.0) },
  ];
  camera.fov = 46;
  camera.near = 0.12;
  camera.far = 1600;
  camera.position.copy(vistas[0].eye);
  controls.target.copy(vistas[0].target);
  camera.updateProjectionMatrix();
  controls.update();
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.00;
  ctx.enableBloom({ threshold: 0.90, strength: 0.22, radius: 0.42 });
  scene.background = C('#91b5dc');

  const noiseGLSL = /* glsl */`
    float hash21(vec2 p) { return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
    float noise2(vec2 p) {
      vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
      return mix(mix(hash21(i),hash21(i+vec2(1,0)),f.x),
                 mix(hash21(i+vec2(0,1)),hash21(i+vec2(1,1)),f.x),f.y);
    }
    float fbm(vec2 p) { return .55*noise2(p)+.28*noise2(p*2.03)+.12*noise2(p*4.11)+.05*noise2(p*8.13); }
  `;

  // Sculpted feather geometry: a closed, cupped lance with a raised central quill.
  // Each instance is a little three-dimensional brushstroke, not a billboard.
  function plumeGeometry() {
    const positions = [], uvs = [], indices = [];
    const rows = 10, sides = 8;
    for (let j = 0; j <= rows; j++) {
      const t = j / rows;
      const w = Math.pow(Math.sin(Math.PI * t), 0.64) * (0.50 - 0.18 * t) + 0.008;
      for (let k = 0; k <= sides; k++) {
        const a = k / sides * TAU;
        positions.push(Math.cos(a) * w, t, Math.sin(a) * w * 0.19 + t * t * 0.19);
        uvs.push(k / sides, t);
        if (j < rows && k < sides) {
          const n = j * (sides + 1) + k;
          indices.push(n, n + 1, n + sides + 1, n + 1, n + sides + 2, n + sides + 1);
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    g.setIndex(indices); g.computeVertexNormals(); return g;
  }
  const plumeGeo = plumeGeometry();
  function paintMaterial({ tint = '#ffffff', feather = false, cloth = false, hair = false, opacity = 1 } = {}) {
    return new THREE.ShaderMaterial({
      uniforms: { ...shared, uTint: { value: C(tint) }, uOpacity: { value: opacity },
        uFeather: { value: feather ? 1 : 0 }, uCloth: { value: cloth ? 1 : 0 }, uHair: { value: hair ? 1 : 0 } },
      transparent: opacity < 1, depthWrite: opacity >= 1, side: THREE.DoubleSide,
      vertexShader: /* glsl */`
        uniform float uTime,uWind,uCloth,uFeather,uHair;
        varying vec3 vWorld,vNormal; varying vec2 vUv; varying float vSeed;
        void main() {
          vec3 p=position, n=normal; vUv=uv; float seed=0.0;
          #ifdef USE_INSTANCING
            seed=fract(sin(dot(instanceMatrix[3].xyz,vec3(19.2,4.7,8.3)))*4153.7);
          #endif
          if(uFeather>.5) {
            p.z+=sin(uTime*1.35+seed*31.0+p.y*2.8)*p.y*p.y*(.018+uWind*.035);
            p.x+=sin(uTime*.8+seed*17.0)*p.y*p.y*.015*uWind;
          }
          if(uCloth>.5) {
            float hem=pow(clamp(1.0-uv.y,0.0,1.0),1.6);
            p.x-=hem*(.20+uWind*.22+sin(uTime*1.7+p.z*4.0)*.10);
            p.y+=hem*sin(p.x*7.0+p.z*5.0+uTime*2.0)*.035;
            p.z+=hem*sin(uTime*1.6+p.x*4.0)*.055;
          }
          if(uHair>.5) p.x-=sin(uTime*1.5+uv.y*4.0)*uv.y*.035*uWind;
          #ifdef USE_INSTANCING
            mat3 im=mat3(instanceMatrix);
            n=im*(n/vec3(dot(im[0],im[0]),dot(im[1],im[1]),dot(im[2],im[2])));
            p=(instanceMatrix*vec4(p,1.0)).xyz;
          #endif
          vec4 world=modelMatrix*vec4(p,1.0);
          vWorld=world.xyz; vNormal=normalize(mat3(modelMatrix)*n); vSeed=seed;
          gl_Position=projectionMatrix*viewMatrix*world;
        }
      `,
      fragmentShader: /* glsl */`
        uniform vec3 uLight,uMid,uShade,uSun,uTint,uSky;
        uniform float uStyle,uOpacity,uFeather,uHair,uNight;
        varying vec3 vWorld,vNormal; varying vec2 vUv; varying float vSeed;
        ${noiseGLSL}
        void main() {
          vec3 n=normalize(vNormal); if(!gl_FrontFacing)n=-n;
          float dry=noise2(vec2(vUv.x*96.0,vUv.y*47.0)+vSeed*33.0);
          if(uFeather>.5 && vUv.y>.89 && dry<(.12+.10*uStyle)*(vUv.y-.89)*9.0)discard;
          float light=dot(n,uSun);
          float brush=fbm(vWorld.xz*4.3+vWorld.y*1.7);
          float stria=sin(vUv.y*132.0+vUv.x*18.0+vSeed*54.0)*.5+.5;
          float diffuse=smoothstep(-.48,.76,light+(brush-.5)*.24*uStyle);
          vec3 col=mix(uShade,uMid,smoothstep(-.55,.18,light));
          col=mix(col,uLight,pow(max(light,0.0),1.25)*.77);
          col*=.91+.10*brush+uFeather*(stria-.45)*.07*uStyle;
          float rim=pow(1.0-abs(dot(n,normalize(cameraPosition-vWorld))),3.0);
          col+=uLight*rim*.065*diffuse;
          col*=uTint;
          if(uHair>.5) col=mix(uTint*.62,uTint*2.0+vec3(.014,.023,.04),diffuse);
          col*=mix(1.0,.76,uNight);
          float grain=(hash21(gl_FragCoord.xy)-.5)*.018*uStyle;
          col+=grain;
          gl_FragColor=vec4(max(col,vec3(0)),uOpacity);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });
  }
  const ivory = paintMaterial();
  const featherMat = paintMaterial({ feather: true });
  const charcoal = paintMaterial({ tint: '#263044', hair: true });
  const skin = paintMaterial({ tint: '#e8b18b' });
  const hairMat = paintMaterial({ tint: '#111c2c', hair: true });
  const dressMat = paintMaterial({ cloth: true });
  const sphereGeo = new THREE.SphereGeometry(1, 24, 16);
  function ellipsoid(parent, pos, scale, material = ivory) {
    const m = new THREE.Mesh(sphereGeo, material);
    m.position.copy(pos); m.scale.copy(scale); parent.add(m); return m;
  }
  function segment(parent, a, b, r0, r1, material, sides = 12) {
    const d = b.clone().sub(a);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, d.length(), sides, 1), material);
    m.position.copy(a).add(b).multiplyScalar(.5);
    m.quaternion.setFromUnitVectors(unitY, d.normalize()); parent.add(m); return m;
  }
  function tubeGeometry(curve, radiusFunction, steps = 100, sides = 16) {
    const frames = curve.computeFrenetFrames(steps, false), p = [], uv = [], ix = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps, c = curve.getPointAt(t), r = radiusFunction(t);
      for (let j = 0; j <= sides; j++) {
        const a = j / sides * TAU;
        const v = c.clone().addScaledVector(frames.normals[i], Math.cos(a) * r).addScaledVector(frames.binormals[i], Math.sin(a) * r);
        p.push(v.x, v.y, v.z); uv.push(j / sides, t);
        if (i < steps && j < sides) {
          const k = i * (sides + 1) + j;
          ix.push(k,k+sides+1,k+1,k+1,k+sides+1,k+sides+2);
        }
      }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
    g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2)); g.setIndex(ix); g.computeVertexNormals(); return g;
  }
  function instance(mesh, i, position, direction, width, length, depth = width, roll = 0) {
    temp.position.copy(position);
    temp.quaternion.setFromUnitVectors(unitY, direction.clone().normalize());
    if (roll) temp.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(unitY, roll));
    temp.scale.set(width, length, depth); temp.updateMatrix(); mesh.setMatrixAt(i, temp.matrix);
  }
  // One instanced draw per view: anisotropic Gaussian kernels, opaque stochastic
  // coverage and real depth. No transparent sorting or opaque spherical cores.
  const bird = new THREE.Group(); scene.add(bird);
  const neckGroup = new THREE.Group(); bird.add(neckGroup);
  const bayerGLSL = `
    float bayer2(vec2 p) { p=mod(floor(p),2.0); return 2.0*p.x+3.0*p.y-4.0*p.x*p.y; }
    float bayer4x4(vec2 p) { return (4.0*bayer2(p)+bayer2(floor(p*.5))+.5)/16.0; }
  `;
  const centers=[], scales=[], normals=[], data=[];
  // data = (density, kind, ao) — ao carries baked sculptural crevice/underside self-shadowing!
  function splat(p,n,sx,sy,density=1,kind=0,ao=1.0,roll=rand(-.55,.55)) {
    centers.push(p.x,p.y,p.z);normals.push(n.x,n.y,n.z);
    scales.push(sx,sy,roll);data.push(density,kind,ao);
  }
  function ballSample(center,radii,count,size,aoBias=1.0) {
    for(let i=0;i<count;i++) {
      const y=rand(-1,1),a=random()*TAU,r=Math.sqrt(1-y*y);
      const n=V(r*Math.cos(a),y,r*Math.sin(a));
      const radial=rand(.84,1.03);
      const tuft=0.82+0.18*Math.sin(a*11+y*13);
      const ao=clamp((0.48+0.52*(y*0.5+0.5))*aoBias*tuft,0.22,1.0);
      splat(center.clone().add(V(n.x*radii.x,n.y*radii.y,n.z*radii.z).multiplyScalar(radial)),n,
        size*rand(.62,1.18),size*rand(.68,1.28),rand(.78,1.0),0,ao);
    }
  }
  // 1. SCULPTED CUMULUS-CLOUD WINGS: layered covert ridges, scalloped secondary rows, radiating primary plumes & shadowed under-wing!
  for(const sign of [-1,1]) {
    // A. Upper billowing sunlit covert cloud-volume (14,000 tight sculpted tufts per wing with tiered feather ridges!)
    for(let i=0;i<14000;i++) {
      const t=rand(.01,1),a=random()*TAU;
      const chord=(5.8+4.6*Math.sin(Math.PI*t))*(1-.42*Math.pow(t,4.5));
      const thickness=(2.2+1.45*Math.sin(Math.PI*t))*(1-.52*Math.pow(t,3.8));
      const crest=4.2*Math.sin(t*Math.PI*.88)+1.8*t;
      // Distinct overlapping scalloped feather-tier waves (gives rich sculptural dark crevices + golden sunlit crests!)
      const tierWave=Math.sin(t*32.0+Math.sin(a*3.0)*1.3);
      const barbWave=Math.sin(a*14.0+t*42.0);
      const ridge=0.46*tierWave+0.20*barbWave;
      const r=rand(.86,1.03);
      const x=sign*(1.2+25.5*t);
      const y=13.2+crest+Math.cos(a)*(thickness+ridge)*r;
      const z=-4.8-1.8*t+Math.sin(a)*chord*r;
      // Perturb normal by the feather ridge slope so sunlight catches every scalloped feather crest!
      const n=V(sign*(.20+.38*tierWave),Math.cos(a)+.42*tierWave,Math.sin(a)*.75+.25*barbWave).normalize();
      const underWing=smoothstepJS(-0.45,0.65,Math.cos(a));
      const creviceAO=clamp((0.26+0.74*underWing)*(0.64+0.36*(tierWave*0.5+0.5))*(sign<0?0.78:1.0),0.16,1.0);
      const roll=sign*(0.35-t*0.55)+rand(-.22,.22);
      splat(V(x,y,z),n,rand(.11,.22),rand(.18,.32),rand(.82,1.0),1,creviceAO,roll);
    }
    // B. Sculpted Radiating Primary & Secondary Flight Feather Plumes fanning OUTWARD & BACKWARD (-Z) along the wing arc!
    const numPlumes=40;
    for(let pIdx=0;pIdx<numPlumes;pIdx++) {
      const pt=0.14+(pIdx/numPlumes)*0.86;
      const featherLen=(4.0+3.4*Math.sin(pt*Math.PI))*(0.74+0.26*Math.sin(pIdx*1.9));
      const rootX=sign*(2.4+24.5*pt);
      const rootY=13.0+4.2*Math.sin(pt*Math.PI*.88)+1.6*pt-0.3;
      const rootZ=-7.4-1.8*pt;
      const fanAng=sign*(0.35+pt*0.72);
      for(let s=0;s<110;s++) {
        const u=s/109;
        const fx=rootX+Math.sin(fanAng)*u*featherLen+rand(-.08,.08);
        const fy=rootY-u*u*1.1+Math.sin(u*Math.PI)*0.45+rand(-.07,.07);
        const fz=rootZ-Math.cos(fanAng)*u*featherLen*0.72+rand(-.08,.08);
        const w=Math.sin(u*Math.PI)*(0.20-0.06*u)+0.05;
        const vaneAO=clamp((0.36+0.54*(1-u*0.35))*(pIdx%2===0?1.0:0.74)*(sign<0?0.78:1.0),0.18,1.0);
        const n=V(sign*0.28,0.68-u*0.35,-0.45).normalize();
        splat(V(fx,fy,fz),n,w,w*1.75,rand(.84,1.0),1,vaneAO,fanAng);
      }
    }
  }
  function smoothstepJS(e0,e1,x){const t=clamp((x-e0)/(e1-e0),0,1);return t*t*(3-2*t);}
  // 2. Plush Breast, Belly & Shadowed Leg-Root Mist Plumage
  ballSample(V(-.5,12.2,-3.2),V(3.6,3.8,4.6),5200,.24,.92);
  ballSample(V(-.4,11.6,-.2),V(2.4,2.8,2.6),2600,.20,.96);
  // Soft shadowed belly underside mist shrouding the upper thighs (matching ref_crop!)
  ballSample(V(-1.6,9.2,-2.6),V(2.8,2.2,2.4),1800,.26,.46);
  // 3. CONTINUOUS SCULPTED S-CURVE NECK (180 dense overlapping rings — ZERO gaps, rich S-curve chiaroscuro!)
  const neckCurve=new THREE.CatmullRomCurve3([
    V(-.55,13.0,-.6), V(-1.25,10.2,.6), V(-1.45,7.0,1.9),
    V(-.55,5.95,2.7), V(.85,6.45,3.3), V(1.25,8.85,4.1),
    V(.85,10.05,4.9), V(.20,9.55,5.65), V(0,8.10,6.02)
  ],false,'centripetal');
  const neckSteps=185;
  const neckFrames=neckCurve.computeFrenetFrames(neckSteps,false);
  for(let k=0;k<=neckSteps;k++) {
    const t=k/neckSteps;
    const c=neckCurve.getPointAt(t);
    const baseR=(1.28-0.68*Math.pow(t,0.75))*(1.0+0.12*Math.sin(t*Math.PI*3.0));
    const ringCount=Math.round(34+22*(1-t));
    for(let j=0;j<ringCount;j++) {
      const a=(j/ringCount)*TAU+rand(-.14,.14);
      const n=neckFrames.normals[k].clone().multiplyScalar(Math.cos(a)).addScaledVector(neckFrames.binormals[k],Math.sin(a)).normalize();
      const rad=baseR*rand(.88,1.05);
      const pos=c.clone().addScaledVector(n,rad);
      // Deep sculptural shading along the inner crook of the S-bend!
      const crookShadow=1.0-0.38*Math.exp(-Math.pow((t-0.32)/0.16,2.0));
      const ao=clamp((0.55+0.45*(n.x*0.4+n.y*0.4+0.5))*crookShadow,0.28,1.0);
      const sz=(0.145-0.045*t)*rand(.82,1.22);
      splat(pos,n,sz,sz*1.32,rand(.85,1.0),0,ao);
    }
  }
  // Sleek feathered head crown & brow tapering into the golden beak
  ballSample(V(0,8.12,6.04),V(.58,.78,.62),1400,.13,.95);
  // 4. Sunlit impressionist water glints across the right-hand water!
  for(let i=0;i<2200;i++) {
    splat(V(rand(2.5,58),.035,rand(-28,36)),V(0,1,0),rand(.03,.085),rand(.018,.04),rand(.30,.75),2,1.0);
  }
  const gaussianGeo=new THREE.InstancedBufferGeometry();
  gaussianGeo.setIndex([0,1,2,0,2,3]);
  gaussianGeo.setAttribute('position',new THREE.Float32BufferAttribute([-2.5,-2.5,0,2.5,-2.5,0,2.5,2.5,0,-2.5,2.5,0],3));
  gaussianGeo.setAttribute('aCenter',new THREE.InstancedBufferAttribute(new Float32Array(centers),3));
  gaussianGeo.setAttribute('aScale',new THREE.InstancedBufferAttribute(new Float32Array(scales),3));
  gaussianGeo.setAttribute('aNormal',new THREE.InstancedBufferAttribute(new Float32Array(normals),3));
  gaussianGeo.setAttribute('aData',new THREE.InstancedBufferAttribute(new Float32Array(data),3));
  gaussianGeo.instanceCount=centers.length/3;
  const gaussianMat=new THREE.ShaderMaterial({
    uniforms:shared,depthWrite:true,depthTest:true,transparent:false,side:THREE.DoubleSide,
    vertexShader:`
      attribute vec3 aCenter,aScale,aNormal,aData;
      uniform float uTime,uBreath,uCloud; uniform vec3 uSun,uLight,uMid,uShade,uDeep,uShimmer;
      varying vec2 vG; varying float vDensity; varying vec3 vColor;
      void main(){
        vec3 p=aCenter; float wing=step(.5,aData.y)*(1.0-step(1.5,aData.y));
        float outer=smoothstep(2.0,24.0,abs(p.x));
        p.y+=wing*outer*(sin(uTime*.34)*.18+uBreath*1.6);
        p.z+=wing*outer*sin(uTime*.85+p.x*.45+p.z*.6)*.07;
        float ao=aData.z;
        vec3 nn=normalize(aNormal);
        float light=dot(nn,uSun)*0.85+0.15;
        // Rich sculptural shading: deep cobalt-periwinkle crevices -> crisp ivory midtones -> warm golden-cream sunlit ridges!
        float litVal=light*ao;
        vColor=mix(uDeep,uShade,smoothstep(-.35,.22,litVal));
        vColor=mix(vColor,uMid,smoothstep(.15,.58,litVal));
        vColor=mix(vColor,uLight,smoothstep(.45,.90,litVal));
        // Subtle warm golden rim on sunlit outer edges
        float rim=pow(1.0-abs(dot(nn,normalize(cameraPosition-p))),2.5);
        vColor+=uLight*rim*max(0.0,light)*0.12;
        vDensity=aData.x*mix(1.0,.42,uCloud);
        if(aData.y>1.5){vColor=uShimmer;vDensity*=pow(.5+.5*sin(uTime*.9+p.x*1.7+p.z*2.3),5.0);}
        vG=position.xy;
        vec2 offset=position.xy*aScale.xy*mix(1.0,.78,uCloud);
        float c=cos(aScale.z),s=sin(aScale.z);
        offset=mat2(c,-s,s,c)*offset;
        vec4 mv=modelViewMatrix*vec4(p,1.0);mv.xy+=offset;
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`
      varying vec2 vG;varying float vDensity;varying vec3 vColor;
      ${bayerGLSL}
      void main(){
        float g=exp(-0.55*dot(vG,vG));
        if(g*vDensity < bayer4x4(gl_FragCoord.xy)) discard;
        gl_FragColor=vec4(vColor*(0.92+0.08*g),1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const gaussianBird=new THREE.Mesh(gaussianGeo,gaussianMat);
  gaussianBird.frustumCulled=false;bird.add(gaussianBird);
  const beakRoot=V(0,7.88,6.12),beakTip=V(0,3.17,6.23);
  const beakMaterial=paintMaterial({tint:'#efa83d'});
  beakMaterial.fragmentShader=beakMaterial.fragmentShader.replace('col*=uTint;',
    'col*=mix(vec3(.62,.21,.02),uTint,smoothstep(0.0,1.0,vUv.y));');
  segment(neckGroup,beakRoot,beakTip,.29,.008,beakMaterial,8);
  const seamMat=paintMaterial({tint:'#8a562c'});
  for(const side of [-1,1]) {
    segment(neckGroup,V(side*.26,7.80,6.16),V(side*.008,3.28,6.24),.011,.003,seamMat,5);
    ellipsoid(neckGroup,V(side*.50,8.36,6.22),V(.075,.095,.075),hairMat);
  }
  charcoal.uniforms.uTint.value.set('#101724');
  // Subtle dark stilt legs emerging from the shadowed belly just to the left of the neck (matching ref_crop!)
  const legCenters=[V(-3.45,0,-1.8),V(-1.75,0,-1.9)];
  for(const p of legCenters){
    const knee=V(p.x,4.6,p.z-.15);
    segment(bird,V(p.x,9.4,p.z),knee,.24,.22,charcoal);
    ellipsoid(bird,knee,V(.26,.26,.26),charcoal);
    segment(bird,knee,V(p.x,-.10,p.z),.22,.20,charcoal);
    for(let j=-1;j<=1;j++)segment(bird,V(p.x,.01,p.z),V(p.x+j*.28,-.04,p.z+.52),.05,.012,charcoal,6);
  }

  // The child is only 2.1 units tall; her raised hand ends at y=2.99.
  // The beak ends at 3.17, leaving the requested eighteen-centimetre breath.
  const girl=new THREE.Group();girl.position.set(-.48,0,6.23);scene.add(girl);
  for(const [x,z] of [[-.17,0],[.17,.07]]) {
    segment(girl,V(x,.84,z),V(x*.9,.05,z+.04),.075,.060,skin);
    ellipsoid(girl,V(x*.9,.025,z+.12),V(.075,.055,.17),skin);
  }
  ellipsoid(girl,V(0,1.31,0),V(.23,.36,.15),dressMat);
  // Custom lathed bell with sculpted folds and an asymmetric, wind-lifted hem.
  const skirtPos=[],skirtUV=[],skirtIX=[],sr=20,ss=64;
  for(let j=0;j<=sr;j++) for(let k=0;k<=ss;k++) {
    const t=j/sr,a=k/ss*TAU;
    const r=.20+.38*Math.pow(1-t,1.45);
    const fold=1+.095*Math.sin(a*9+t*2)+.04*Math.sin(a*17-t*4);
    skirtPos.push(Math.cos(a)*r*fold,.62+t*.66+.085*(1-t)*Math.cos(a+1.2),Math.sin(a)*r*fold*.76);
    skirtUV.push(k/ss,t);
    if(j<sr&&k<ss){const n=j*(ss+1)+k;skirtIX.push(n,n+1,n+ss+1,n+1,n+ss+2,n+ss+1);}
  }
  const skirtGeo=new THREE.BufferGeometry();skirtGeo.setAttribute('position',new THREE.Float32BufferAttribute(skirtPos,3));
  skirtGeo.setAttribute('uv',new THREE.Float32BufferAttribute(skirtUV,2));skirtGeo.setIndex(skirtIX);skirtGeo.computeVertexNormals();
  girl.add(new THREE.Mesh(skirtGeo,dressMat));
  segment(girl,V(0,1.5,0),V(0,1.77,0),.075,.07,skin);
  ellipsoid(girl,V(0,1.9,0),V(.18,.235,.17),skin).rotation.x=.20;
  // Right shoulder / elbow / wrist / palm / five individually sculpted fingers.
  const shoulder=V(.19,1.48,.015),elbow=V(.41,2.05,.02),wrist=V(.46,2.63,0);
  segment(girl,shoulder,elbow,.077,.055,skin);ellipsoid(girl,elbow,V(.063,.066,.062),skin);
  segment(girl,elbow,wrist,.054,.038,skin);ellipsoid(girl,V(.465,2.71,0),V(.058,.10,.040),skin);
  for(let i=0;i<4;i++) {
    const x=.425+i*.027,tip=2.94+Math.sin(i/3*Math.PI)*.05;
    segment(girl,V(x,2.75,.008),V(x+.006,tip,.01),.014,.009,skin,6);
  }
  segment(girl,V(.418,2.69,0),V(.35,2.79,.018),.021,.011,skin,6);
  segment(girl,V(-.18,1.47,0),V(-.38,1.16,.045),.068,.048,skin);
  segment(girl,V(-.38,1.16,.045),V(-.59,1.02,.16),.048,.035,skin);
  ellipsoid(girl,V(-.63,1.0,.17),V(.085,.045,.045),skin);
  const hairRoot=new THREE.Group();hairRoot.position.set(0,1.96,-.035);girl.add(hairRoot);
  ellipsoid(hairRoot,V(0,.015,-.035),V(.205,.205,.18),hairMat);
  ellipsoid(hairRoot,V(-.05,-.13,-.10),V(.20,.20,.14),hairMat);
  const locks=[];
  for(let i=0;i<24;i++) {
    const x=rand(-.15,.12),y=rand(-.15,.12),z=rand(-.14,.055),len=rand(.30,.75);
    const curve=new THREE.CatmullRomCurve3([V(x,y,z),V(x-.20,y-.03,z-.02),V(x-len*.72,y+.04,z+rand(-.08,.08)),V(x-len,y+.12,z+.02)]);
    const lock=new THREE.Mesh(tubeGeometry(curve,t=>.027*(1-t)+.003,12,5),hairMat);
    hairRoot.add(lock); locks.push(lock);
  }
  // A small cloth ribbon carries the same leftward breeze as the hair.
  const sashCurve=new THREE.CatmullRomCurve3([V(-.17,1.25,-.04),V(-.43,1.20,-.08),V(-.72,1.33,-.03),V(-.85,1.39,.02)]);
  girl.add(new THREE.Mesh(tubeGeometry(sashCurve,t=>.028*(1-t)+.007,18,6),dressMat));

  // Sky: a world-space painted hemisphere, with the same horizon color as water.
  const skyMat=new THREE.ShaderMaterial({
    uniforms:shared,side:THREE.BackSide,depthWrite:false,
    vertexShader:/* glsl */`varying vec3 vDir;void main(){vDir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
    fragmentShader:/* glsl */`
      uniform vec3 uSky,uHorizon,uLight,uSun;uniform float uTime,uNight,uStyle;
      varying vec3 vDir;${noiseGLSL}
      void main(){
        vec3 d=normalize(vDir);float h=max(d.y,0.0);
        vec3 col=mix(uHorizon,uSky,smoothstep(0.0,.65,h));
        vec2 p=d.xz/max(.13,h+.18)*1.9+vec2(uTime*.001,0.0);
        float cloud=smoothstep(.53,.77,fbm(p))*smoothstep(.01,.22,h);
        float strokes=noise2(p*vec2(4.0,24.0));
        col=mix(col,mix(uHorizon,uLight,.60),cloud*(.38+.10*strokes));
        float glow=pow(max(dot(d,uSun),0.0),18.0);
        col+=uLight*glow*.13*(1.0-uNight*.6);
        col+=(hash21(gl_FragCoord.xy)-.5)*.012*uStyle;
        gl_FragColor=vec4(col,1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const sky=new THREE.Mesh(new THREE.SphereGeometry(700,48,32),skyMat);scene.add(sky);

  // True reflected scene, including animation and the reverse-facing sculpted wings.
  // Render in onBeforeRender: this receives Wallrus's actual parallax-adjusted camera.
  const reflectionTarget=new THREE.WebGLRenderTarget(1024,640,{
    type:THREE.HalfFloatType,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,depthBuffer:true,
  });
  reflectionTarget.texture.name='Sanctuary / planar mirror';
  const reflectedCamera=new THREE.PerspectiveCamera();
  const textureMatrix=new THREE.Matrix4();
  const mirrorPlane=new THREE.Plane(V(0,1,0),0),clip=new THREE.Vector4(),q=new THREE.Vector4();
  const mirrorEye=V(),mirrorLook=V(),mirrorUp=V(),cameraForward=V();
  const ringSlots=12, pulseVectors=Array.from({length:ringSlots},()=>new THREE.Vector4(0,0,-100,0));
  let pulseIndex=0,reflecting=false;
  const waterUniforms={...shared,uReflection:{value:reflectionTarget.texture},uTextureMatrix:{value:textureMatrix},
    uPulses:{value:pulseVectors},uBreath:{value:0},uGirl:{value:new THREE.Vector2(-.48,6.23)}};
  const waterMat=new THREE.ShaderMaterial({
    uniforms:waterUniforms,side:THREE.DoubleSide,
    vertexShader:/* glsl */`
      uniform mat4 uTextureMatrix;varying vec3 vWorld;varying vec4 vMirror;
      void main(){vec4 w=modelMatrix*vec4(position,1.0);vWorld=w.xyz;vMirror=uTextureMatrix*w;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader:/* glsl */`
      uniform sampler2D uReflection;uniform vec3 uWater,uBrightWater,uDeep,uHorizon,uShimmer,uSun;
      uniform float uTime,uWind,uStyle,uNight,uBreath;uniform vec2 uGirl;uniform vec4 uPulses[12];
      varying vec3 vWorld;varying vec4 vMirror;${noiseGLSL}
      float oval(vec2 p,vec2 c,vec2 r){vec2 d=(p-c)/r;return exp(-dot(d,d)*1.65);}
      float rings(vec2 p,vec2 origin,float speed,float scale){
        float d=length(p-origin);return sin(d*scale-uTime*speed)*exp(-d*.53)*smoothstep(.06,.30,d);
      }
      void main(){
        vec2 p=vWorld.xz;float dist=length(cameraPosition-vWorld);
        float paint=fbm(p*.16+vec2(.01*uTime,0));
        float lit=smoothstep(-16.0,25.0,p.x+p.y*.23);
        vec3 col=mix(uWater,uBrightWater,lit*.48+(paint-.5)*.17);
        // Moving, feather-soft projected wing shadows; the narrow S-neck joins them.
        float shadow=oval(p,vec2(-10.0,-2.0),vec2(12.0,6.0+uBreath*.7));
        shadow+=oval(p,vec2(10.0,-2.8),vec2(12.0,6.2+uBreath*.7));
        shadow+=oval(p,vec2(-1.0,-2.1),vec2(4.0,7.4));
        shadow+=oval(p,vec2(-3.6,1.5),vec2(1.6,2.8))*.55;
        shadow+=oval(p,vec2(-2.4,3.0),vec2(1.8,1.3))*.48;
        shadow+=oval(p,vec2(-1.0,4.2),vec2(1.15,1.9))*.48;
        shadow+=oval(p,vec2(-2.2,5.7),vec2(.95,1.2))*.38;
        shadow=clamp(shadow*.85,0.0,.94);
        col=mix(col,uDeep,shadow*.88);
        float rip=rings(p,uGirl,3.4,9.2);
        rip+=rings(p,vec2(-3.45,-1.8),2.6,7.0)*.42;
        rip+=rings(p,vec2(-1.75,-1.9),2.6,7.0)*.42;
        float pulseLight=0.0;
        for(int i=0;i<12;i++){
          float age=uTime-uPulses[i].z;
          float d=length(p-uPulses[i].xy);float radius=age*2.35;
          float env=exp(-pow((d-radius)*2.5,2.0))*exp(-age*.23)*step(0.0,age)*uPulses[i].w;
          rip+=sin((d-radius)*9.0)*env*.8;pulseLight+=env;
        }
        vec2 wobble=vec2(sin(p.y*3.7+uTime*.75)+sin(p.y*9.1-uTime*.4)*.3,
                         sin(p.x*2.5+uTime*.55))* .00095;
        wobble+=vec2(rip*.0018,rip*.00075);
        wobble*=1.0+uWind*.25;
        vec2 uv=vMirror.xy/vMirror.w;
        vec3 reflected=texture2D(uReflection,clamp(uv+wobble,vec2(.002),vec2(.998))).rgb;
        float fresnel=pow(1.0-clamp(normalize(cameraPosition-vWorld).y,0.0,1.0),3.0);
        float reflectStrength=.38+fresnel*.44;
        // Painted blue glaze preserves a legible reflection without a chrome floor.
        reflected=mix(reflected,reflected*mix(uWater,vec3(1),.72),.28);
        col=mix(col,reflected,reflectStrength);
        col+=uShimmer*(smoothstep(.26,.54,rip)*.24+pulseLight*.18)*(1.0+uNight*.9);
        vec2 brush=p*vec2(3.2,12.0);vec2 cell=floor(brush);
        vec2 f=fract(brush)-.5;
        float dab=smoothstep(.48,.05,length(f*vec2(.7,1.8)));
        float twinkle=pow(max(0.0,sin(uTime*.6+hash21(cell)*35.0)),10.0);
        float shine=step(.89,hash21(cell))*dab*twinkle*lit*(1.0-shadow*.6);
        col+=uShimmer*shine*.24;
        col+=(noise2(p*vec2(18,54))-.5)*.014*uStyle;
        col=mix(col,uHorizon,1.0-exp(-max(dist-85.0,0.0)*.009));
        gl_FragColor=vec4(col,1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const water=new THREE.Mesh(new THREE.PlaneGeometry(2600,2600),waterMat);
  water.rotation.x=-Math.PI/2;water.position.y=0;scene.add(water);
  const savedViewport=new THREE.Vector4();
  water.onBeforeRender=(r,s,activeCamera)=>{
    if(reflecting||activeCamera.position.y<.03)return;
    reflecting=true;water.visible=false;
    const previousTarget=r.getRenderTarget(),previousXR=r.xr.enabled,previousShadow=r.shadowMap.autoUpdate;
    const previousAutoClear=r.autoClear;r.getViewport(savedViewport);
    try{
      activeCamera.getWorldPosition(mirrorEye);mirrorEye.y=-mirrorEye.y;
      activeCamera.getWorldDirection(cameraForward);
      mirrorLook.copy(activeCamera.position).add(cameraForward);mirrorLook.y=-mirrorLook.y;
      mirrorUp.set(0,1,0).transformDirection(activeCamera.matrixWorld);mirrorUp.y=-mirrorUp.y;
      reflectedCamera.position.copy(mirrorEye);reflectedCamera.up.copy(mirrorUp);reflectedCamera.lookAt(mirrorLook);
      reflectedCamera.near=activeCamera.near;reflectedCamera.far=activeCamera.far;
      reflectedCamera.projectionMatrix.copy(activeCamera.projectionMatrix);reflectedCamera.updateMatrixWorld();
      textureMatrix.set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1);
      textureMatrix.multiply(reflectedCamera.projectionMatrix).multiply(reflectedCamera.matrixWorldInverse);
      // Oblique near-plane clipping prevents submerged geometry bleeding above water.
      mirrorPlane.set(V(0,1,0),0).applyMatrix4(reflectedCamera.matrixWorldInverse);
      clip.set(mirrorPlane.normal.x,mirrorPlane.normal.y,mirrorPlane.normal.z,mirrorPlane.constant);
      const m=reflectedCamera.projectionMatrix.elements;
      q.set((Math.sign(clip.x)+m[8])/m[0],(Math.sign(clip.y)+m[9])/m[5],-1,(1+m[10])/m[14]);
      clip.multiplyScalar(2/clip.dot(q));m[2]=clip.x;m[6]=clip.y;m[10]=clip.z+1-.0003;m[14]=clip.w;
      reflectedCamera.projectionMatrixInverse.copy(reflectedCamera.projectionMatrix).invert();
      r.xr.enabled=false;r.shadowMap.autoUpdate=false;r.autoClear=true;
      r.setRenderTarget(reflectionTarget);r.clear();r.render(s,reflectedCamera);
    } finally {
      r.xr.enabled=previousXR;r.shadowMap.autoUpdate=previousShadow;r.autoClear=previousAutoClear;
      r.setRenderTarget(previousTarget);water.visible=true;reflecting=false;
    }
  };

  // Instanced glints / pollen: a single draw for hundreds of independent soft dabs.
  const particleMat=new THREE.ShaderMaterial({
    uniforms:shared,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
    vertexShader:/* glsl */`
      uniform float uTime,uWind;varying vec2 vUv;varying float vGlow;
      void main(){
        vUv=uv;vec4 center=modelMatrix*instanceMatrix*vec4(0,0,0,1);
        float phase=instanceMatrix[3].x*1.7+instanceMatrix[3].z*2.1;
        center.x+=sin(uTime*.16+phase)*.24*uWind;
        center.y+=sin(uTime*.31+phase)*.12;
        vec4 mv=viewMatrix*center;
        mv.xy+=position.xy*vec2(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz));
        vGlow=.25+.75*pow(.5+.5*sin(uTime*.8+phase),3.0);
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:/* glsl */`
      uniform vec3 uShimmer;varying vec2 vUv;varying float vGlow;
      void main(){float a=pow(max(0.0,1.0-length((vUv-.5)*2.0)),3.0)*vGlow;
        gl_FragColor=vec4(uShimmer,a*.4);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const glints=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1),particleMat,160);
  for(let i=0;i<160;i++){
    temp.position.set(rand(-36,36),i<100?rand(.07,.20):rand(.7,24),rand(-24,28));
    temp.rotation.set(0,0,0);const s=rand(.015,.045);temp.scale.set(s*(i<100?2.3:1),s,1);temp.updateMatrix();glints.setMatrixAt(i,temp.matrix);
  }
  glints.frustumCulled=false;scene.add(glints);
  const downMat=paintMaterial({feather:true,opacity:.73});
  const downCount=48,down=new THREE.InstancedMesh(plumeGeo,downMat,downCount),downState=[];
  down.instanceMatrix.setUsage(THREE.DynamicDrawUsage);down.frustumCulled=false;scene.add(down);
  for(let i=0;i<downCount;i++)downState.push({x:rand(-21,21),y:rand(.4,26),z:rand(-8,12),speed:rand(.16,.42),phase:random()*TAU,size:rand(.025,.065)});

  let vistaIndex=0,transition=null;
  const notify=message=>ctx.toast?.(message);
  function ripple(x,z,strength=1){pulseVectors[pulseIndex].set(x,z,clock,strength);pulseIndex=(pulseIndex+1)%ringSlots;}
  function wingBreath(){
    breathStart=clock;ripple(-.48,6.23,1.5);
    for(let i=0;i<downCount;i++){const f=downState[i];f.x=rand(-20,20);f.y=rand(19,26);f.z=rand(-5,5);}
    notify('A breath across the lagoon');
  }
  function chooseVista(index){
    vistaIndex=(index+4)%4;
    transition={start:clock,eye:camera.position.clone(),target:controls.target.clone(),end:vistas[vistaIndex]};
    notify(vistas[vistaIndex].name);
  }
  function chooseTheme(index){theme=clamp(index,0,3);notify(meta.controls[theme].label);}
  ctx.onKey(key=>{
    const k=String(key).toLowerCase();
    if(['1','2','3','4'].includes(k))chooseTheme(Number(k)-1);
    else if(k==='5'){
      brushStyle=(brushStyle+1)%4;
      pixelHeight=[540,720,360,720][brushStyle]; shared.uCloud.value=brushStyle===3?1:0;
      notify(['Gaussian Pixel 540p','Fine Gaussian 720p','Retro Pixel 360p','Splat Cloud'][brushStyle]);
    }else if(k==='v')chooseVista(vistaIndex+1);
    else if(k===' '||k==='space'||k==='spacebar')wingBreath();
  });
  const clickPlane=new THREE.Plane(V(0,1,0),0),clickPoint=V();
  ctx.onClick(({raycaster})=>{
    if(raycaster?.ray.intersectPlane(clickPlane,clickPoint)&&clickPoint.distanceTo(camera.position)<500)ripple(clickPoint.x,clickPoint.z,1.2);
  });
  // Optional external automation mirrors the existing HUD controls.
  ctx.onEvent?.((name,payload)=>{
    if(name==='breath')wingBreath();
    if(name==='theme'&&Number.isFinite(payload?.index))chooseTheme(Math.round(payload.index));
    if(name==='vista'&&Number.isFinite(payload?.index))chooseVista(Math.round(payload.index));
  });
  // Render during the host draw, after its live camera/parallax updates. Restore
  // the composer's exact render target (not the screen) so bloom and captures work.
  let pixelHeight=540;
  const pixelTarget=new THREE.WebGLRenderTarget(960,540,{
    minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter,
    type:THREE.HalfFloatType,depthBuffer:true,generateMipmaps:false,
  });
  pixelTarget.texture.name='Sanctuary / Gaussian pixel world';
  const pixelMat=new THREE.ShaderMaterial({
    uniforms:{uFrame:{value:pixelTarget.texture},uResolution:{value:new THREE.Vector2(960,540)}},
    depthTest:false,depthWrite:false,
    vertexShader:`varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.0,1.0);}`,
    fragmentShader:`
      uniform sampler2D uFrame;uniform vec2 uResolution;varying vec2 vUv;
      ${bayerGLSL}
      void main(){
        vec3 col=texture2D(uFrame,vUv).rgb;
        float d=bayer4x4(floor(vUv*uResolution))-.5;
        col=max(vec3(0.0),col+d/220.0);
        gl_FragColor=vec4(col,1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const screen=new THREE.Mesh(new THREE.PlaneGeometry(2,2),pixelMat);
  screen.frustumCulled=false;hostScene.add(screen);
  const renderSize=new THREE.Vector2(),viewport=new THREE.Vector4(),scissor=new THREE.Vector4();
  screen.onBeforeRender=(r,_s,liveCamera)=>{
    r.getDrawingBufferSize(renderSize);
    const h=pixelHeight,w=Math.max(1,Math.round(h*renderSize.x/Math.max(1,renderSize.y)));
    if(pixelTarget.width!==w||pixelTarget.height!==h){
      pixelTarget.setSize(w,h);pixelMat.uniforms.uResolution.value.set(w,h);
    }
    const target=r.getRenderTarget(),auto=r.autoClear,xr=r.xr.enabled;
    const face=r.getActiveCubeFace(),mip=r.getActiveMipmapLevel(),test=r.getScissorTest();
    r.getViewport(viewport);r.getScissor(scissor);
    try{
      r.xr.enabled=false;r.autoClear=true;r.setRenderTarget(pixelTarget);
      r.setScissorTest(false);r.clear();
      r.render(worldScene,liveCamera);
    }finally{
      r.setRenderTarget(target,face,mip);
      r.setScissor(scissor);r.setScissorTest(test);r.autoClear=auto;r.xr.enabled=xr;
    }
  };

  const reflectSize=new THREE.Vector2();let lastAspect=0;
  ctx.onTick(({dt=1/60,elapsed,pointer,system})=>{
    const delta=clamp(Number.isFinite(dt)?dt:1/60,0,.05);
    clock=Number.isFinite(elapsed)?elapsed:clock+delta;shared.uTime.value=clock;
    const p=pointer||ctx.pointer||{},sys=system||ctx.system||{};
    const cpu=clamp(Number(sys.cpu_load)||0,0,100)/100;
    const windTarget=.35+Math.abs(p.smoothX||0)*.20+Math.abs(p.smoothY||0)*.12+cpu*.16;
    shared.uWind.value=THREE.MathUtils.damp(shared.uWind.value,windTarget,1.5,delta);
    shared.uStyle.value=THREE.MathUtils.damp(shared.uStyle.value,styleTarget,2,delta);
    const blend=1-Math.exp(-delta*.85);
    for(let i=0;i<colorNames.length;i++)shared[colorNames[i]].value.lerp(paletteColors[theme][i],blend);
    shared.uNight.value=THREE.MathUtils.lerp(shared.uNight.value,palettes[theme][9],blend);
    scene.background.copy(shared.uHorizon.value);
    const age=clock-breathStart;
    const pulse=age>=0&&age<9?Math.pow(Math.sin(Math.PI*age/9),2):0;
    shared.uBreath.value=pulse;
    shared.uSakura.value=THREE.MathUtils.damp(shared.uSakura.value,theme===3?1:0,2,delta);
    waterUniforms.uBreath.value=pulse+Math.sin(clock*.34)*.14;
    // Pivot the neck around its attachment. The hand/beak gap changes only a few cm.
    neckGroup.rotation.x=Math.sin(clock*.53)*.0015;
    hairRoot.rotation.z=Math.sin(clock*1.2)*.025;
    for(let i=0;i<locks.length;i++)locks[i].rotation.z=Math.sin(clock*1.65+i*.42)*.045;
    for(let i=0;i<downCount;i++){
      const f=downState[i];f.y-=delta*f.speed*(1+pulse*.65);f.x-=delta*(.12+shared.uWind.value*.08);
      if(f.y<.15){f.y=rand(21,27);f.x=rand(-20,20);f.z=rand(-7,8);}
      temp.position.set(f.x+Math.sin(clock*.43+f.phase)*.42,f.y,f.z+Math.cos(clock*.26+f.phase)*.3);
      temp.rotation.set(clock*.23+f.phase,Math.sin(clock*.37+f.phase)*.8,Math.sin(clock*.55+f.phase)*.85);
      temp.scale.set(f.size,f.size*2.2,f.size);temp.updateMatrix();down.setMatrixAt(i,temp.matrix);
    }
    down.instanceMatrix.needsUpdate=true;
    downMat.uniforms.uTint.value.lerp(C(theme===3?'#ffaacb':'#ffffff'),blend);
    // No camera writes anywhere in the idle path. V is the sole animation gate.
    if(transition){
      const t=clamp((clock-transition.start)/4.2,0,1),ease=t*t*t*(t*(t*6-15)+10);
      camera.position.lerpVectors(transition.eye,transition.end.eye,ease);
      controls.target.lerpVectors(transition.target,transition.end.target,ease);controls.update();
      if(t>=1)transition=null;
    }
    renderer.getDrawingBufferSize(reflectSize);
    const aspect=reflectSize.x/Math.max(1,reflectSize.y);
    if(Math.abs(aspect-lastAspect)>.01){
      reflectionTarget.setSize(1024,clamp(Math.round(1024/aspect),256,1024));lastAspect=aspect;
    }
  });

  // Useful to hosts which call a setup disposer; Wallrus also owns scene teardown.
  return ()=>{
    water.onBeforeRender=()=>{};screen.onBeforeRender=()=>{};reflectionTarget.dispose();
    pixelTarget.dispose();screen.geometry.dispose();pixelMat.dispose();hostScene.remove(screen);
    const geometries=new Set(),materials=new Set();
    scene.traverse(o=>{if(o.geometry)geometries.add(o.geometry);if(o.material){for(const m of Array.isArray(o.material)?o.material:[o.material])materials.add(m);}});
    geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());
  };
}
