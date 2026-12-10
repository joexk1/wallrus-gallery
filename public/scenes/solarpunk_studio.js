// Moonlit Solarpunk Studio · an entirely procedural, walkable HD-2D world.
// Three.js r170 / Wallrus. No assets, network requests, or camera animation outside explicit tours.
import * as THREE from 'three';

export const meta = {
  title: 'Moonlit Solarpunk Studio — HD-2D',
  category: 'Architecture & Worlds',
  description:
    'A moonlit brutalist garden loft: crisp HD-2D pixels, shadowed concrete, bustling garden robots, animated hydroponics, and five walkable vistas.',
  controls: [
    { key: '1', label: 'Moonlit Night' },
    { key: '2', label: 'Golden Sunset' },
    { key: '3', label: 'Monsoon Neon' },
    { key: '4', label: 'Misty Dawn' },
    { key: '5', label: 'Pixel Res' },
    { key: 'V', label: 'Tour 5 Vistas' },
    { key: 'Space', label: 'Studio Pulse' },
  ],
};

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function setup(ctx) {
  const { scene, camera, renderer, controls } = ctx;
  const rnd = mulberry32(48271);
  const rand = (a, b) => a + (b - a) * rnd();
  const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
  const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
  const C = (hex) => new THREE.Color(hex);

  const worldScene = new THREE.Scene();
  const root = new THREE.Group();
  worldScene.add(root);
  const startedAt = performance.now();

  const geometries = new Set();
  const materials = [];
  const textures = [];

  function trackGeo(g) {
    geometries.add(g);
    return g;
  }
  function trackMat(m) {
    materials.push(m);
    return m;
  }
  function makeCanvas(w, h, draw) {
    const el = document.createElement('canvas');
    el.width = w;
    el.height = h;
    const c = el.getContext('2d');
    draw(c, w, h);
    const tex = new THREE.CanvasTexture(el);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = tex.magFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    tex.anisotropy = 1;
    textures.push(tex);
    return tex;
  }

  // Render inside onBeforeRender, where Wallrus has already applied its live camera parallax.
  // Restore the PREVIOUS target (the bloom composer's buffer), never blindly reset to null.
  const savedRenderer={shadows:renderer.shadowMap.enabled,shadowType:renderer.shadowMap.type,exposure:renderer.toneMappingExposure};
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  const PIXEL_MODES=[
    {name:'HD-2D Pixel (576p)',width:576}, {name:'Retro Pixel (384p)',width:384},
    {name:'Fine Pixel (768p)',width:768}, {name:'Native Crisp',width:0}
  ];
  let pixelModeIdx=0;
  const pixelTarget=new THREE.WebGLRenderTarget(576,324,{
    minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter,
    type:THREE.HalfFloatType,depthBuffer:true,generateMipmaps:false
  });
  pixelTarget.texture.colorSpace=THREE.LinearSRGBColorSpace;
  pixelTarget.depthTexture=new THREE.DepthTexture(576,324,THREE.UnsignedIntType);
  pixelTarget.depthTexture.minFilter=pixelTarget.depthTexture.magFilter=THREE.NearestFilter;
  const pixelUniforms={uMap:{value:pixelTarget.texture},uDepth:{value:pixelTarget.depthTexture},uSize:{value:new THREE.Vector2(576,324)},uNear:{value:.1},uFar:{value:360}};
  const pixelMat=trackMat(new THREE.ShaderMaterial({
    uniforms:pixelUniforms,depthTest:false,depthWrite:false,toneMapped:true,
    vertexShader:'varying vec2 vUv; void main(){vUv=uv;gl_Position=vec4(position.xy,0.0,1.0);}',
    fragmentShader:`
      uniform sampler2D uMap,uDepth; uniform vec2 uSize; uniform float uNear,uFar; varying vec2 vUv;
      float lum(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
      float bayer(vec2 p){
        vec2 a=mod(p,2.0),b=mod(floor(p/2.0),2.0);
        float lo=2.0*a.x+3.0*a.y-4.0*a.x*a.y;
        float hi=2.0*b.x+3.0*b.y-4.0*b.x*b.y;
        return (4.0*lo+hi+.5)/16.0-.5;
      }
      float depthAt(vec2 uv){float z=texture2D(uDepth,uv).r;return uNear*uFar/(uFar+z*(uNear-uFar));}
      void main(){
        vec2 p=floor(vUv*uSize),uv=(p+.5)/uSize,tx=1.0/uSize;
        vec3 c=texture2D(uMap,uv).rgb;
        vec3 avg=(texture2D(uMap,uv+vec2(tx.x,0.)).rgb+texture2D(uMap,uv-vec2(tx.x,0.)).rgb+
                  texture2D(uMap,uv+vec2(0.,tx.y)).rgb+texture2D(uMap,uv-vec2(0.,tx.y)).rgb)*.25;
        float z=depthAt(uv);
        float edge=max(abs(depthAt(uv+vec2(tx.x,0.))-z),abs(depthAt(uv+vec2(0.,tx.y))-z))/max(z,.01);
        c=max(vec3(0.),c+clamp(c-avg,vec3(-.06),vec3(.06))*.22);
        c*=1.0-min(edge,.25)*.16;
        float l=lum(c), shadows=1.0-smoothstep(.02,.36,l);
        c=mix(c,c*vec3(.82,.88,1.12)+vec3(.003,.002,.013),shadows*.36);
        // Ordered dithering in display-like space; preserve HDR highlights for host bloom.
        vec3 perceptual=sqrt(max(c,vec3(0.)));
        float mask=1.0-smoothstep(.4,1.3,l);
        vec3 quantized=floor(perceptual*47.0+bayer(p)*.65+.5)/47.0;
        c=mix(c,quantized*quantized,mask*.44);
        gl_FragColor=vec4(max(c,vec3(0.)),1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));
  const pixelQuad=new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(2,2)),pixelMat);
  pixelQuad.frustumCulled=false;pixelQuad.renderOrder=-10000;scene.add(pixelQuad);
  const drawSize=new THREE.Vector2(),savedViewport=new THREE.Vector4(),savedScissor=new THREE.Vector4();
  let renderingWorld=false;
  function resizePixelTarget(){
    renderer.getDrawingBufferSize(drawSize);
    const w=PIXEL_MODES[pixelModeIdx].width||Math.max(1,Math.floor(drawSize.x));
    const h=Math.max(1,Math.round(w*drawSize.y/Math.max(1,drawSize.x)));
    if(pixelTarget.width!==w||pixelTarget.height!==h){pixelTarget.setSize(w,h);pixelUniforms.uSize.value.set(w,h);}
  }
  pixelQuad.onBeforeRender=()=>{
    if(renderingWorld)return;
    renderingWorld=true;
    resizePixelTarget();
    const previous=renderer.getRenderTarget(),autoClear=renderer.autoClear;
    const scissorTest=renderer.getScissorTest(),tone=renderer.toneMapping;
    renderer.getViewport(savedViewport);renderer.getScissor(savedScissor);
    try{
      pixelUniforms.uNear.value=camera.near;pixelUniforms.uFar.value=camera.far;
      renderer.toneMapping=THREE.NoToneMapping;renderer.autoClear=true;
      renderer.setRenderTarget(pixelTarget);renderer.setViewport(0,0,pixelTarget.width,pixelTarget.height);renderer.setScissorTest(false);
      renderer.clear();renderer.render(worldScene,camera);
    }finally{
      renderer.setRenderTarget(previous);renderer.setViewport(savedViewport);renderer.setScissor(savedScissor);
      renderer.setScissorTest(scissorTest);renderer.autoClear=autoClear;renderer.toneMapping=tone;renderingWorld=false;
    }
  };

  // ---------------- Camera & Atmosphere ----------------
  renderer.toneMappingExposure = 1.08;
  ctx.enableBloom({ strength: 0.38, radius: 0.48, threshold: 0.78 });

  camera.near = 0.1;
  camera.far = 360;
  camera.fov = 42;
  camera.updateProjectionMatrix();

  // Exact hero composition: studio loft fills right ~70%, moonlit valley/waterfalls/moon open on left ~30%
  const VISTAS = [
    { name: 'Hero Loft',           p: V(-5.6, 15.6, 25.2),  t: V(3.0, 13.8, -0.4) },
    { name: 'Inside Studio',       p: V(14.8, 14.5, -3.4),  t: V(2.5, 13.8, 3.8) },
    { name: 'Balcony & Droid',     p: V(22, 14.6, 19.5),    t: V(15.8, 11.8, 8.3) },
    { name: 'Rooftop Greenhouse',  p: V(17.5, 25.2, 14.5),  t: V(2.5, 21.0, -1.5) },
    { name: 'Valley & Waterfalls', p: V(-22.0, 2.5, 26.0),  t: V(0.5, 13.5, -1.0) },
  ];
  camera.position.copy(VISTAS[0].p);
  controls.target.copy(VISTAS[0].t);
  controls.update();
  if ('maxDistance' in controls) controls.maxDistance = 180;

  worldScene.fog = new THREE.FogExp2('#10203e', 0.0072);

  // Static architecture and props share instanced batches, including books and concrete.
  const occGeoBox = trackGeo(new THREE.BoxGeometry(1, 1, 1));
  const sphereGeo = trackGeo(new THREE.SphereGeometry(1, 8, 6));
  const limbGeo = trackGeo(new THREE.CylinderGeometry(1, 1, 1, 7));
  const solidMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88, flatShading: true }));
  const _tmpCol = new THREE.Color();
  const dummy = new THREE.Object3D();
  const batches = new Map();
  const leafRecords = [];
  const leafTime = { value: 0 }, leafGust = { value: 0 };
  const concreteTex = makeCanvas(128, 128, (c,w,h) => {
    c.fillStyle='#b8b8b4'; c.fillRect(0,0,w,h);
    for(let i=0;i<2600;i++) { const v=Math.floor(rand(120,206)); c.fillStyle=`rgb(${v},${v},${v})`; c.fillRect(Math.floor(rnd()*w),Math.floor(rnd()*h),1,rnd()<.1?3:1); }
    c.fillStyle='#848989'; c.fillRect(0,0,1,h); c.fillRect(0,0,w,1);
    for(const x of [10,118]) for(const y of [10,118]) { c.fillStyle='#646e73'; c.fillRect(x,y,2,2); c.fillStyle='#d2d0c3'; c.fillRect(x,y+2,2,1); }
  });
  concreteTex.wrapS=concreteTex.wrapT=THREE.RepeatWrapping;
  const concreteMat=trackMat(new THREE.MeshStandardMaterial({color:0xffffff,roughness:.96,map:concreteTex}));
  // World-space board formwork keeps texel density consistent on beams, walls and small piers.
  concreteMat.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vFormPos; varying vec3 vFormNormal;');
    shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      vec4 formP=vec4(position,1.0);
      #ifdef USE_INSTANCING
      formP=instanceMatrix*formP;
      #endif
      vFormPos=(modelMatrix*formP).xyz; vFormNormal=normal;`);
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vFormPos; varying vec3 vFormNormal;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`vec3 an=abs(vFormNormal);
      vec2 boardUV=an.y>.5?vFormPos.xz:(an.x>.5?vFormPos.zy:vFormPos.xy);
      diffuseColor.rgb *= texture2D(map,boardUV*vec2(.31,.48)).rgb;`);
  };
  concreteMat.customProgramCacheKey=()=> 'board-formwork-v1';
  const woodTex=makeCanvas(128,128,(c,w,h)=>{
    c.fillStyle='#c8ad83'; c.fillRect(0,0,w,h);
    for(let y=0;y<h;y+=16){ c.fillStyle='#75644d'; c.fillRect(0,y,w,1); c.fillRect((y*7)%w,y,1,16); }
    for(let i=0;i<600;i++){c.fillStyle=rnd()<.5?'#b49a74':'#d3b88a';c.fillRect(rnd()*w,rnd()*h,rand(1,14),1);}
  });
  const woodMat=trackMat(new THREE.MeshStandardMaterial({map:woodTex,roughness:.82}));
  function record(geo,mat,x,y,z,w,h,d,hex,rx=0,ry=0,rz=0){
    const key=geo.uuid+mat.uuid;
    if(!batches.has(key)) batches.set(key,{geo,mat,items:[]});
    dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.rotation.set(rx,ry,rz);dummy.updateMatrix();
    batches.get(key).items.push({matrix:dummy.matrix.clone(),color:C(hex)});
  }
  function solidBox(x,y,z,w,h,d,hex,opts={}){
    const wood=['#7d5a40','#8a6244','#78543a','#6e4c34','#8c6344','#876043'].includes(hex);
    record(occGeoBox,opts.concrete?concreteMat:wood?woodMat:solidMat,x,y,z,w,h,d,hex,opts.rx||0,opts.ry||0,opts.rz||0);
  }
  function sculpt(x,y,z,rx,ry,rz,hex,n,size,opts={}){
    record(sphereGeo,solidMat,x,y,z,rx,ry,rz,hex);
  }
  function limb(a,b,radius,hex,n,size,opts={}){
    const delta=b.clone().sub(a),center=a.clone().add(b).multiplyScalar(.5);
    dummy.position.copy(center);dummy.scale.set(radius,delta.length(),radius);
    dummy.quaternion.setFromUnitVectors(V(0,1,0),delta.normalize());dummy.updateMatrix();
    const key=limbGeo.uuid+solidMat.uuid;
    if(!batches.has(key))batches.set(key,{geo:limbGeo,mat:solidMat,items:[]});
    batches.get(key).items.push({matrix:dummy.matrix.clone(),color:C(hex)});
  }
  function leafVoxel(x,y,z,nx,ny,nz,r,g,b,sx,sy,sz,ao=1,emissive=0,sway=1){
    dummy.position.set(x,y,z);dummy.scale.set(sx*2.15,sy*2.15,Math.max(sz*2.15,.035));
    dummy.rotation.set(rand(-.7,.7),rand(0,Math.PI),rand(-.6,.6));dummy.updateMatrix();
    leafRecords.push({matrix:dummy.matrix.clone(),color:new THREE.Color().setRGB(r,g,b).multiplyScalar(.72+.28*Math.max(0,ao))});
  }
  function sampleConcreteColor(hex){const c=C(hex);return [c.r,c.g,c.b];}
  // Dense tiny leaf voxels, never billboard circles or spherical foliage meshes.
  const FOLIAGE_GREENS = ['#142e1d', '#1f4929', '#2f6532', '#478038', '#67a040', '#87be48', '#274f3f'];
  const LAVENDER_COLS  = ['#8a5cd4', '#a878ea', '#c79df5', '#6e47b5'];
  const HYDRO_GREENS   = ['#4a943c', '#6ab845', '#92d650', '#387638'];

  function leafCluster(x, y, z, rx, ry, rz, n = 120, palette = FOLIAGE_GREENS, sizeRange = [0.06, 0.13]) {
    for (let i = 0; i < n; i++) {
      const u = rand(-1, 1), a = rand(0, Math.PI * 2);
      const rad = Math.pow(rnd(), 0.42);
      const q = Math.sqrt(Math.max(0, 1 - u * u));
      const nx = q * Math.cos(a), nz = q * Math.sin(a);
      _tmpCol.set(pick(palette));
      const tone = 0.8 + rnd() * 0.38;
      const sz = rand(sizeRange[0], sizeRange[1]);
      // Darker AO deep inside bush, brighter on outer crown
      const ao = 0.45 + 0.55 * rad;
      leafVoxel(
        x + nx * rad * rx, y + u * rad * ry, z + nz * rad * rz,
        nx, u * 0.8 + 0.35, nz,
        _tmpCol.r * tone, _tmpCol.g * tone, _tmpCol.b * tone,
        sz * 1.35, sz * 0.72, sz * 0.6, ao, 0, rand(0.45, 1.35)
      );
    }
  }

  function tree(x, y, z, s = 1.0, densityScale = 1.0) {
    limb(V(x, y, z), V(x + 0.15 * s, y + 2.5 * s, z), 0.16 * s, '#563f2e', Math.round(28 * densityScale), 0.12 * s);
    for (let i = 0; i < 5; i++) {
      const a = i * 2.399 + rnd() * 0.4;
      const bx = x + Math.cos(a) * 1.05 * s;
      const bz = z + Math.sin(a) * 1.05 * s;
      limb(V(x, y + 1.5 * s, z), V(bx, y + 2.65 * s, bz), 0.07 * s, '#563f2e', Math.round(14 * densityScale), 0.09 * s);
      leafCluster(bx, y + 2.95 * s, bz, 1.15 * s, 0.72 * s, 1.05 * s, Math.round(110 * densityScale), FOLIAGE_GREENS, [0.07 * s, 0.15 * s]);
    }
    leafCluster(x, y + 3.45 * s, z, 1.05 * s, 0.65 * s, 1.05 * s, Math.round(105 * densityScale), FOLIAGE_GREENS, [0.07 * s, 0.14 * s]);
  }

  function ivy(x, y, z, len = 4.5, n = 85) {
    for (let i = 0; i < n; i++) {
      const t = rnd();
      const taper = 1.0 - t * 0.38;
      const xx = x + Math.sin(t * 9.0 + x * 1.7) * 0.15 + rand(-0.14, 0.14) * taper;
      const yy = y - t * len;
      const zz = z + rand(-0.1, 0.1);
      _tmpCol.set(pick(FOLIAGE_GREENS));
      const tone = 0.85 + rnd() * 0.32;
      const sz = rand(0.06, 0.115) * taper;
      leafVoxel(xx, yy, zz, rand(-0.2, 0.2), 0.35, 1.0, _tmpCol.r * tone, _tmpCol.g * tone, _tmpCol.b * tone, sz, sz * 1.25, sz * 0.4, 0.85, 0, 1.55);
    }
  }

  function fern(x, y, z, s = 1.2) {
    for (let a = 0; a < 9; a++) {
      const ang = a * (Math.PI * 2 / 9) + rand(-0.12, 0.12);
      for (let j = 0; j < 11; j++) {
        const t = j / 10;
        const r = t * s * 1.15;
        const xx = x + Math.cos(ang) * r;
        const zz = z + Math.sin(ang) * r;
        const yy = y + Math.sin(t * Math.PI * 0.85) * s * 0.72;
        const col = t > 0.6 ? '#76b446' : '#3a7538';
        _tmpCol.set(col);
        for (const side of [-1, 1]) {
          leafVoxel(
            xx + Math.sin(ang) * side * 0.08 * s, yy, zz - Math.cos(ang) * side * 0.08 * s,
            0, 1, 0, _tmpCol.r, _tmpCol.g, _tmpCol.b,
            0.12 * s * (1 - t * 0.35), 0.055 * s, 0.05 * s, 0.88, 0, 1.2
          );
        }
      }
    }
  }

  // Crisp glowing/structural meshes (lanterns, glass, mullions, screens, hologram, turbines, waterfalls)
  const metalMat = trackMat(new THREE.MeshStandardMaterial({ color: '#141c28', roughness: 0.42, metalness: 0.7 }));
  const glassMat = trackMat(new THREE.MeshPhysicalMaterial({
    color: '#7ec8e3', transparent: true, opacity: 0.085, roughness: 0.12, metalness: 0.2,
    side: THREE.DoubleSide, depthWrite: false,
  }));
  const amberGlow = trackMat(new THREE.MeshBasicMaterial({ color: '#ffd480' }));
  const cyanGlow = trackMat(new THREE.MeshBasicMaterial({ color: '#58ecff' }));
  const violetGlow = trackMat(new THREE.MeshBasicMaterial({ color: '#be7dff' }));
  const whiteBladeMat = trackMat(new THREE.MeshStandardMaterial({ color: '#dce6f2', roughness: 0.55, side: THREE.DoubleSide }));

  function addMesh(geo, mat, x = 0, y = 0, z = 0, parent = root) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = !mat.transparent && !mat.isMeshBasicMaterial && !mat.isShaderMaterial;
    m.receiveShadow = !mat.isShaderMaterial;
    parent.add(m);
    return m;
  }
  function addPlane(x, y, z, w, h, mat, rx = 0, ry = 0) {
    const m = addMesh(trackGeo(new THREE.PlaneGeometry(w, h)), mat, x, y, z);
    m.rotation.set(rx, ry, 0);
    return m;
  }
  function addLantern(x, y, z, s = 0.44) {
    const frame = addMesh(occGeoBox, metalMat, x, y, z);
    frame.scale.set(s, s * 1.32, s);
    const core = addMesh(occGeoBox, amberGlow, x, y + 0.01, z);
    core.scale.set(s * 0.72, s * 0.96, s * 0.72);
    const cap = addMesh(occGeoBox, metalMat, x, y + s * 0.7, z);
    cap.scale.set(s * 1.15, 0.06, s * 1.15);
  }
  function addMullion(x, y, z, w, h, d) {
    const m = addMesh(occGeoBox, metalMat, x, y, z);
    m.scale.set(w, h, d);
  }

  // ---------------- 1. MONOLITHIC CANTILEVERED BRUTALIST MEGASTRUCTURE (SOLID SHADOW-CASTING GEOMETRY) ----------------
  // Main loft floor slab & thick concrete roof slab
  solidBox(6.0, 11.0, 0.0, 23.6, 1.35, 13.4, '#8e96a6', { density: 9.0, splatSize: 0.25, concrete: true });
  solidBox(6.0, 19.2, 0.0, 23.6, 1.45, 13.4, '#8c95a6', { density: 8.5, splatSize: 0.26, concrete: true });
  // Coffered concrete ceiling ribs inside the loft
  for (let x = -4; x <= 16; x += 3.3) solidBox(x, 18.25, 0, 0.34, 0.55, 12.2, '#7d8596', { density: 8, splatSize: 0.18, concrete: true, occluder: false });
  for (let z = -4.5; z <= 5.5; z += 2.6) solidBox(6, 18.25, z, 22.0, 0.55, 0.34, '#7d8596', { density: 8, splatSize: 0.18, concrete: true, occluder: false });

  // Back wall, right concrete wall, left chamfered fin with sage-green botanical chevron mural
  solidBox(6.0, 15.1, -6.35, 23.4, 7.2, 0.7, '#7e8698', { density: 9.0, splatSize: 0.24, concrete: true, weather: 0.4 });
  solidBox(17.5, 15.1, -0.3, 0.9, 7.2, 12.2, '#828a9c', { density: 8.5, splatSize: 0.24, concrete: true, weather: 0.5 });
  solidBox(-5.6, 15.1, -3.6, 0.9, 7.2, 5.2, '#848d9e', { density: 8.0, splatSize: 0.24, concrete: true });
  // Outer-left concrete chamfer pillar with painted sage-green chevron botanical mural
  solidBox(-6.05, 15.2, 5.15, 2.2, 6.9, 1.35, '#8a93a4', {
    density: 12.0, splatSize: 0.20, concrete: true,
    colorFn: (wx, wy, wz, su, sv, nx, ny, nz) => {
      if (nz > 0.7 && Math.abs(su) < 0.36 && Math.abs(sv) < 0.40) {
        // Botanical chevron stripes painted on concrete
        const chev = Math.abs(((sv * 5.0 - Math.abs(su) * 2.2) % 1 + 1) % 1 - 0.5);
        const col = chev > 0.28 ? '#3e624c' : '#96a694';
        _tmpCol.set(col);
        const t = 0.88 + rnd() * 0.24;
        return [_tmpCol.r * t, _tmpCol.g * t, _tmpCol.b * t];
      }
      return sampleConcreteColor('#8a93a4', wx, wy, wz, nx, ny, nz, 0.9);
    },
  });

  // Heavy tapered brutalist concrete corbels & massive grounded structural piers descending into the valley
  for (const x of [-4.2, 2.2, 10.2, 16.4]) {
    // Tapered cantilevered corbel brackets under floor slab
    solidBox(x, 9.6, 4.4, 1.5, 1.5, 3.6, '#7e8798', { density: 9, splatSize: 0.22, concrete: true });
    solidBox(x, 8.2, 3.6, 1.45, 1.5, 2.4, '#767f90', { density: 9, splatSize: 0.22, concrete: true });
    // Full-height grounded piers all the way to the river bed
    solidBox(x, 4.6, 3.2, 1.4, 8.6, 1.5, '#747d8e', { density: 7.5, splatSize: 0.24, concrete: true });
    solidBox(x, 5.2, -5.2, 1.5, 11.4, 1.5, '#6c7588', { density: 6.5, splatSize: 0.25, concrete: true });
    solidBox(x, -6.2, 3.2, 1.8, 13.5, 1.9, '#5e687a', { density: 4.5, splatSize: 0.32, concrete: true });
    solidBox(x, -6.2, -5.2, 1.8, 13.5, 1.9, '#586274', { density: 4.5, splatSize: 0.32, concrete: true });
  }
  // Lower hydroponic level floor slab & rear wall
  solidBox(6.0, 1.1, -0.8, 23.6, 1.5, 13.8, '#7a8395', { density: 6.5, splatSize: 0.28, concrete: true });
  solidBox(6.0, 5.8, -6.3, 23.6, 8.8, 0.8, '#6e7789', { density: 5.5, splatSize: 0.30, concrete: true });

  // Floor-to-ceiling black steel mullions & crystal-clear glass curtain wall (wide panoramic bays so guy & holo stay unobstructed)
  for (const mx of [-4.8, 0.8, 6.2, 11.8, 17.2]) addMullion(mx, 15.1, 6.22, 0.10, 6.9, 0.12);
  addMullion(6.0, 11.75, 6.22, 23.2, 0.14, 0.16);
  addMullion(6.0, 18.48, 6.22, 23.2, 0.14, 0.16);
  glassMat.opacity = 0.036;
  addPlane(6.0, 15.1, 6.22, 22.8, 6.7, glassMat);
  addPlane(-5.15, 15.1, 0.4, 10.6, 6.7, glassMat, 0, Math.PI / 2);
  for (let z = -4.4; z <= 4.8; z += 3.0) addMullion(-5.15, 15.1, z, 0.14, 6.9, 0.11);

  // Continuing Sculpted Brutalist Right-Wing Solarpunk Terrace (360° explorable, recessed glazed bays, stepped gardens!)
  // Grounded lower terrace foundation & piers descending into the east riverbank
  solidBox(25.5, -6.5, -1.5, 17.0, 12.5, 15.0, '#626d82', { concrete: true });
  solidBox(25.5, 1.1, -1.0, 16.5, 1.5, 14.2, '#788296', { concrete: true });
  solidBox(25.5, 11.0, -0.5, 16.0, 1.35, 13.4, '#8892a4', { concrete: true });
  solidBox(25.0, 19.2, -1.2, 15.0, 1.45, 12.6, '#8c96a8', { concrete: true });
  // Recessed interior cores so every window bay has real 3D architectural depth (never pasted flat yellow boxes!)
  solidBox(25.5, 5.8, -4.2, 15.0, 8.6, 7.6, '#586274', { concrete: true });
  solidBox(25.5, 15.1, -4.0, 14.5, 7.2, 7.4, '#606b7e', { concrete: true });
  solidBox(24.5, 21.8, -3.8, 12.5, 4.2, 7.2, '#747f92', { concrete: true });
  // Deep brutalist concrete dividing piers & cantilevered balconies along the right-wing facade
  const alcoveGlow = trackMat(new THREE.MeshBasicMaterial({ color: '#e6b268' }));
  for (const rx of [19.4, 24.4, 29.4, 33.4]) {
    solidBox(rx, 9.8, 4.8, 1.35, 19.5, 3.6, '#848ea2', { concrete: true });
    solidBox(rx, -4.5, 4.8, 1.6, 10.5, 3.2, '#697488', { concrete: true });
  }
  for (const [ry, rh] of [[5.4, 4.2], [14.8, 4.6]]) {
    for (const rx of [21.9, 26.9, 31.4]) {
      // Recessed warm lit interior back-wall + dark mullions + glass pane in front
      const back = addMesh(occGeoBox, alcoveGlow, rx, ry, 0.2); back.scale.set(2.8, rh * 0.72, 0.12);
      addMullion(rx, ry, 3.6, 0.09, rh, 0.12);
      addMullion(rx, ry + rh * 0.48, 3.6, 3.6, 0.12, 0.14);
      addPlane(rx, ry, 3.6, 3.5, rh, glassMat);
    }
  }
  // Extended foreground-right cantilevered garden balcony & draping ivy
  solidBox(24.8, 9.6, 9.8, 12.5, 1.5, 4.4, '#8e98a9', { concrete: true });
  solidBox(24.8, 8.1, 8.8, 11.5, 2.0, 2.4, '#7a8497', { concrete: true });
  for (let i = 0; i < 16; i++) ivy(rand(18.5, 30.5), 19.8, 6.4, rand(3.5, 10.0), 62);
  for (let i = 0; i < 14; i++) ivy(rand(19.5, 30.0), 10.8, 11.8, rand(2.5, 6.5), 52);
  leafCluster(23.8, 11.0, 9.8, 4.4, 0.85, 1.5, 240, FOLIAGE_GREENS, [0.08, 0.15]);
  tree(22.0, 24.0, -2.5, 1.2, 0.85);
  tree(27.5, 24.0, -3.5, 1.25, 0.85);
  addLantern(22.2, 11.45, 11.2, 0.52);

  // Foreground Balcony Planters (left, center solar-panel ledge, and closer right cantilevered terrace for deep 3D parallax!)
  function planter(x, y, z, w, d, bushCount = 260) {
    solidBox(x, y, z, w, 1.15, d, '#8c95a6', { density: 10.5, splatSize: 0.21, concrete: true, weather: 1.1 });
    solidBox(x, y + 0.56, z, w - 0.24, 0.12, d - 0.24, '#242b23', { density: 7, splatSize: 0.16, occluder: false });
    leafCluster(x, y + 0.92, z, w * 0.46, 0.58, d * 0.44, bushCount, FOLIAGE_GREENS, [0.06, 0.125]);
  }
  planter(-4.1, 11.7, 7.6, 4.6, 1.75, 240);
  planter(5.8, 11.7, 7.6, 5.4, 1.45, 240);
  // Concrete parapet platform for the two clearly visible tilted solar panels (unburied by foliage!)
  solidBox(0.75, 11.7, 7.6, 5.2, 1.15, 1.65, '#8f98a8', { concrete: true });
  // Prominent foreground-right balcony planter box (iconic foreground framing + parallax!)
  solidBox(16.6, 9.6, 9.8, 7.6, 1.35, 4.2, '#919aa9', { density: 10.5, splatSize: 0.22, concrete: true, weather: 1.1 });
  planter(16.6, 10.6, 9.8, 6.9, 3.3, 340);
  solidBox(16.6, 8.2, 8.8, 4.2, 1.8, 2.2, '#7d8698', { density: 8, splatSize: 0.24, concrete: true });

  // Lush balcony ferns, purple lavender spikes, warm lanterns & long cascading ivy curtains
  fern(-5.1, 12.3, 7.6, 1.55);
  fern(14.8, 11.2, 9.5, 1.55);
  fern(18.5, 11.2, 9.2, 1.45);
  addLantern(-5.6, 12.55, 7.75, 0.46);
  addLantern(17.5, 11.45, 11.15, 0.56);
  // Purple lavender spikes on front-left ledge
  for (let i = 0; i < 32; i++) {
    const lx = rand(-3.9, -1.6), lz = rand(7.1, 8.0), lh = rand(0.55, 1.35);
    limb(V(lx, 12.25, lz), V(lx, 12.25 + lh, lz), 0.02, '#496e4b', 5, 0.04, { sway: 1.1 });
    for (let j = 0; j < 7; j++) {
      _tmpCol.set(pick(LAVENDER_COLS));
      leafVoxel(lx + rand(-0.05, 0.05), 12.35 + lh - j * 0.075, lz + rand(-0.05, 0.05), 0, 1, 0.3, _tmpCol.r, _tmpCol.g, _tmpCol.b, 0.065, 0.095, 0.05, 0.9, 0.08, 1.15);
    }
  }
  // Long cascading ivy draping down the concrete faces
  for (let i = 0; i < 24; i++) ivy(rand(-5.8, 8.5), 12.25, 8.35, rand(2.4, 7.6), 72);
  for (let i = 0; i < 14; i++) ivy(rand(13.4, 19.6), 11.05, 11.35, rand(1.8, 5.2), 56);

  // Two clearly visible tilted photovoltaic solar panels facing the camera & moonlight!
  const solarTex = makeCanvas(256, 128, (c, w, h) => {
    c.fillStyle = '#1b4a9e'; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#a4d4ff'; c.lineWidth = 4;
    for (let x = 0; x <= w; x += 32) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); }
    for (let y = 0; y <= h; y += 32) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
  });
  const solarMat = trackMat(new THREE.MeshStandardMaterial({ map: solarTex, emissive: '#2258b5', emissiveIntensity: 0.55, roughness: 0.22, metalness: 0.45 }));
  for (const sx of [-0.55, 2.05]) {
    const grp = new THREE.Group();
    grp.position.set(sx, 12.68, 7.98);
    grp.rotation.x = 0.58;
    root.add(grp);
    const fr = addMesh(occGeoBox, metalMat, 0, 0, 0, grp); fr.scale.set(2.45, 0.09, 1.38);
    const pn = addMesh(occGeoBox, solarMat, 0, 0.055, 0, grp); pn.scale.set(2.34, 0.03, 1.28);
  }

  // ---------------- 2. COZY SOLARPUNK STUDIO INTERIOR (FACET-SCULPTED & WALKABLE!) ----------------
  // Warm hardwood loft floor & patterned woven rug
  solidBox(6.0, 11.68, 0.0, 21.8, 0.14, 11.4, '#7d5a40', { density: 7.5, splatSize: 0.24, occluder: false });
  solidBox(8.6, 11.76, 1.1, 8.4, 0.06, 6.0, '#7c657c', {
    density: 11.0, splatSize: 0.18, occluder: false,
    colorFn: (wx, wy, wz, su, sv) => {
      const border = Math.abs(su) > 0.42 || Math.abs(sv) > 0.40;
      const diamond = ((Math.abs(wx * 1.4) + Math.abs(wz * 1.4)) % 1.0) < 0.25;
      _tmpCol.set(border ? '#b5947e' : diamond ? '#9b7b8e' : '#65566c');
      return [_tmpCol.r, _tmpCol.g, _tmpCol.b];
    },
  });

  // Plush sofa, patterned throw pillows & wooden coffee table with warm lantern
  solidBox(-0.8, 12.15, -1.5, 5.2, 0.72, 2.1, '#7a6355', { density: 14, splatSize: 0.15 });
  solidBox(-0.8, 12.82, -2.35, 5.2, 1.45, 0.42, '#c8bea6', { density: 15, splatSize: 0.15 });
  for (let i = 0; i < 3; i++) solidBox(-2.45 + i * 1.65, 12.66, -1.35, 1.56, 0.36, 1.62, '#cec4ac', { density: 16, splatSize: 0.14 });
  solidBox(-3.45, 12.6, -1.5, 0.36, 1.15, 2.15, '#c2b89e', { density: 14, splatSize: 0.14 });
  solidBox(1.85, 12.6, -1.5, 0.36, 1.15, 2.15, '#c2b89e', { density: 14, splatSize: 0.14 });
  // Patterned pillows
  for (let i = 0; i < 3; i++) {
    sculpt(-2.35 + i * 1.55, 13.08, -1.82, 0.48, 0.42, 0.20, '#c47b54', 36, 0.11, { palette: ['#c76e4a', '#4f7a60', '#d6c39a', '#3c5a66'] });
  }
  // Coffee table + glowing lantern + stacked books
  solidBox(-0.4, 12.55, 1.9, 3.4, 0.16, 1.65, '#8a6244', { density: 14, splatSize: 0.13, occluder: false });
  addLantern(0.45, 12.85, 1.9, 0.36);
  solidBox(-1.25, 12.74, 1.9, 0.95, 0.16, 0.65, '#4d7758', { density: 18, splatSize: 0.09, occluder: false });

  // Tall wooden bookshelves packed with richly colored books + warm floor lamp
  const BOOK_COLS = ['#9c4b47', '#3f6e78', '#c49b58', '#6a547d', '#4c7554', '#b57b52', '#d2c8ae'];
  for (const bx of [3.0, 5.25]) {
    solidBox(bx, 14.4, -5.6, 2.15, 5.5, 0.35, '#6e4c34', { density: 11, splatSize: 0.16 });
    for (let s = 0; s < 6; s++) {
      const sy = 12.0 + s * 0.86;
      solidBox(bx, sy, -5.05, 2.12, 0.1, 0.95, '#78543a', { density: 12, splatSize: 0.12, occluder: false });
      for (let b = 0; b < 10; b++) {
        const bh = rand(0.44, 0.68);
        solidBox(bx - 0.88 + b * 0.19, sy + bh * 0.5 + 0.06, -5.0, 0.14, bh, 0.58, pick(BOOK_COLS), { density: 16, splatSize: 0.085, occluder: false });
      }
    }
  }
  // Warm floor lamp
  limb(V(1.6, 11.75, -3.4), V(1.6, 14.55, -3.4), 0.045, '#1c2430', 16, 0.06);
  const lampShade = addMesh(trackGeo(new THREE.CylinderGeometry(0.38, 0.56, 0.58, 12)), amberGlow, 1.6, 14.78, -3.4);
  lampShade.scale.set(1, 1, 1);

  // Wooden Studio Desk, Suspended Violet LED Bar & Dual Animated Monitors
  solidBox(10.4, 13.25, 0.1, 6.4, 0.18, 2.05, '#8c6344', { density: 14, splatSize: 0.14 });
  for (const dx of [-2.9, 2.9]) for (const dz of [-0.85, 0.85]) limb(V(10.4 + dx, 11.75, 0.1 + dz), V(10.4 + dx, 13.2, 0.1 + dz), 0.06, '#1a222e', 12, 0.07);
  // Suspended overhead violet-lavender LED bar (iconic floating purple studio fixture!)
  for (const rx of [8.5, 11.7]) addMullion(rx, 17.35, 0.65, 0.045, 2.3, 0.045);
  const ledHousing = addMesh(occGeoBox, metalMat, 10.1, 16.22, 0.65); ledHousing.scale.set(3.85, 0.16, 0.78);
  const ledStrip = addMesh(occGeoBox, violetGlow, 10.1, 16.06, 0.65); ledStrip.scale.set(3.75, 0.20, 0.72);

  // Dual animated procedural CanvasTexture monitors (reacting to real CPU & Memory!)
  const screenTextures = [];
  const screenMats = [];
  function drawMonitor(c, w, h, t, cpu, mem, isLeft) {
    c.fillStyle = '#1b1f4a'; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#8b78e8'; c.lineWidth = 5; c.strokeRect(8, 8, w - 16, h - 16);
    c.fillStyle = '#c4f0ff'; c.font = 'bold 17px monospace';
    c.fillText(isLeft ? 'SOLARPUNK HABITAT // 3D' : 'GRID TELEMETRY // LIVE', 22, 34);
    c.strokeStyle = '#323c74'; c.lineWidth = 1;
    for (let x = 20; x < w; x += 26) { c.beginPath(); c.moveTo(x, 46); c.lineTo(x, h - 24); c.stroke(); }
    for (let y = 46; y < h; y += 26) { c.beginPath(); c.moveTo(20, y); c.lineTo(w - 20, y); c.stroke(); }
    if (isLeft) {
      const iso = (ix, iy, iz) => [w * 0.50 + (ix - iz) * 19, h * 0.80 + (ix + iz) * 8 - iy * 20];
      for (let lv = 0; lv < 5; lv++) {
        const s = 5.0 - lv * 0.68;
        const pts = [iso(-s, lv * 1.7, -s), iso(s, lv * 1.7, -s), iso(s, lv * 1.7, s), iso(-s, lv * 1.7, s)];
        c.fillStyle = lv % 2 ? '#4a89aa' : '#3d6998';
        c.strokeStyle = '#8effea'; c.lineWidth = 3;
        c.beginPath(); pts.forEach((p, idx) => (idx ? c.lineTo(...p) : c.moveTo(...p))); c.closePath(); c.fill(); c.stroke();
        for (let j = 0; j < 7; j++) {
          const p = iso(-s + j * (s / 3), lv * 1.7, -s);
          c.fillStyle = '#b4ffb8'; c.fillRect(p[0] - 3, p[1] - 13, 6, 12);
        }
      }
      c.fillStyle = '#e4c2ff'; c.font = 'bold 14px monospace';
      c.fillText('SECTOR 07 • CANOPY + HYDRO', 22, h - 14);
    } else {
      for (let i = 0; i < 18; i++) {
        const v = 0.28 + 0.34 * Math.sin(i * 0.65 + t * 1.2) + cpu * 0.32;
        c.fillStyle = i % 3 ? '#7cfad0' : '#c0a2ff';
        c.fillRect(28 + i * 24, 156 - v * 92, 16, v * 92);
      }
      c.strokeStyle = '#80f4ff'; c.lineWidth = 3.5; c.beginPath();
      for (let i = 0; i < 95; i++) {
        const px = 26 + i * 4.8, py = 208 + Math.sin(i * 0.14 + t * 1.4) * 14 + Math.sin(i * 0.38) * 5;
        i ? c.lineTo(px, py) : c.moveTo(px, py);
      }
      c.stroke();
      c.fillStyle = '#b4ffd8'; c.font = 'bold 18px monospace';
      c.fillText(`LOAD ${Math.round(cpu * 100)}%   MEM ${Math.round(mem * 100)}%`, 26, h - 22);
    }
  }
  for (let i = 0; i < 2; i++) {
    const tex = makeCanvas(512, 288, (c, w, h) => drawMonitor(c, w, h, 0, 0.35, 0.55, i === 0));
    screenTextures.push(tex);
    const mx = 9.05 + i * 2.38;
    const frame = addMesh(occGeoBox, metalMat, mx, 14.18, -0.52); frame.scale.set(2.24, 1.38, 0.12);
    const sm = trackMat(new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(1.3, 1.3, 1.45) }));
    screenMats.push(sm);
    addPlane(mx, 14.18, -0.44, 2.10, 1.24, sm);
    addMullion(mx, 13.50, -0.52, 0.09, 0.42, 0.09);
  }
  // Glowing cyan air purifier beside the desk
  solidBox(6.65, 12.6, -1.4, 0.66, 1.75, 0.66, '#cbd5dc', { density: 18, splatSize: 0.11 });
  const purGlow = addMesh(occGeoBox, cyanGlow, 6.65, 12.6, -1.04); purGlow.scale.set(0.42, 1.25, 0.04);

  // ---------------- THE GUY (NO MANBUN! Classic side-profile lounging pose facing right toward monitors) ----------------
  const gx = 7.45, gy = 11.76, gz = 1.65;
  // Swivel chair base & leather seat/backrest (backrest on his LEFT so he's 100% unobstructed from front camera!)
  limb(V(gx, gy + 0.18, gz), V(gx, gy + 0.85, gz), 0.09, '#1a202a', 14, 0.08);
  for (let i = 0; i < 5; i++) {
    const a = i * (Math.PI * 2 / 5);
    limb(V(gx, gy + 0.22, gz), V(gx + Math.cos(a) * 0.68, gy + 0.12, gz + Math.sin(a) * 0.68), 0.055, '#1a202a', 10, 0.06);
  }
  sculpt(gx, gy + 0.96, gz, 0.68, 0.18, 0.62, '#6e4e3e', 48, 0.12);
  solidBox(gx - 0.56, gy + 1.72, gz, 0.26, 1.58, 1.05, '#6a4b3c', { density: 26, splatSize: 0.11, occluder: false });
  // Hips & olive trousers with legs stretched RIGHT and crossed up on the wooden desk!
  sculpt(gx + 0.08, gy + 1.24, gz, 0.44, 0.28, 0.40, '#4f6b56', 38, 0.11);
  limb(V(gx + 0.20, gy + 1.28, gz - 0.16), V(gx + 1.10, gy + 1.58, gz - 0.45), 0.21, '#4f6b56', 30, 0.11);
  limb(V(gx + 1.10, gy + 1.58, gz - 0.45), V(gx + 2.15, gy + 1.72, gz - 0.78), 0.16, '#4f6b56', 28, 0.10);
  limb(V(gx + 0.20, gy + 1.28, gz + 0.16), V(gx + 1.12, gy + 1.48, gz - 0.20), 0.21, '#4f6b56', 30, 0.11);
  limb(V(gx + 1.12, gy + 1.48, gz - 0.20), V(gx + 2.22, gy + 1.78, gz - 0.52), 0.16, '#4f6b56', 28, 0.10);
  // Boots resting on desk
  sculpt(gx + 2.28, gy + 1.78, gz - 0.80, 0.30, 0.15, 0.17, '#875b44', 22, 0.09);
  sculpt(gx + 2.34, gy + 1.84, gz - 0.52, 0.30, 0.15, 0.17, '#875b44', 22, 0.09);
  // Cozy cream-and-sage solarpunk poncho/shirt (reclined comfortably back)
  sculpt(gx - 0.16, gy + 1.92, gz, 0.38, 0.68, 0.48, '#e0d8be', 68, 0.12, { palette: ['#e2dac0', '#d2cab0', '#638c70'] });
  // Right arm raised holding glowing ember near mouth; left arm relaxed on chair arm
  limb(V(gx - 0.06, gy + 2.14, gz + 0.34), V(gx + 0.30, gy + 1.80, gz + 0.32), 0.14, '#dcd4ba', 22, 0.10);
  limb(V(gx + 0.30, gy + 1.80, gz + 0.32), V(gx + 0.54, gy + 2.48, gz + 0.16), 0.10, '#c48d6d', 18, 0.08);
  limb(V(gx - 0.06, gy + 2.12, gz - 0.34), V(gx + 0.32, gy + 1.62, gz - 0.38), 0.14, '#dcd4ba', 22, 0.10);
  limb(V(gx + 0.32, gy + 1.62, gz - 0.38), V(gx + 0.64, gy + 1.52, gz - 0.25), 0.10, '#c48d6d', 18, 0.08);
  // Head in crisp profile facing right (+X), neat beard, and SHORT RELAXED TOUSLED DARK HAIR (ZERO MANBUN!)
  sculpt(gx - 0.14, gy + 2.50, gz, 0.16, 0.22, 0.16, '#c48d6d', 18, 0.075);
  sculpt(gx - 0.08, gy + 2.86, gz, 0.29, 0.34, 0.27, '#c89272', 42, 0.085);
  sculpt(gx + 0.08, gy + 2.68, gz, 0.20, 0.17, 0.22, '#1d1926', 32, 0.075); // neat beard
  // Natural relaxed short tousled hair hugging the crown & back of head (ZERO topknot/bun!)
  sculpt(gx - 0.14, gy + 3.04, gz, 0.31, 0.19, 0.30, '#1d1926', 52, 0.085, { palette: ['#181520', '#252030', '#2d2638'] });
  // Glowing ember tip held out cleanly in front of mouth
  const ember = addMesh(trackGeo(new THREE.SphereGeometry(0.055, 8, 8)), trackMat(new THREE.MeshBasicMaterial({ color: '#ff8a3d' })), gx + 0.72, gy + 2.60, gz + 0.14);
  ember.scale.set(1, 1, 1);

  // Back wall botanical tapestry, framed art prints, glowing purple 3D printer, wooden model & bonsai
  const bannerTex = makeCanvas(256, 384, (c, w, h) => {
    c.fillStyle = '#204942'; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#c8aa84'; c.lineWidth = 6; c.strokeRect(14, 14, w - 28, h - 28);
    c.beginPath(); c.moveTo(128, 280); c.lineTo(128, 56);
    for (let i = 0; i < 4; i++) { const y = 92 + i * 42; c.moveTo(128, y + 36); c.lineTo(68, y); c.moveTo(128, y + 36); c.lineTo(188, y); }
    c.stroke();
  });
  addPlane(10.8, 15.8, -5.92, 2.8, 4.1, trackMat(new THREE.MeshStandardMaterial({ map: bannerTex, roughness: 0.85 })));

  // Active glowing purple 3D Printer on right table
  solidBox(15.0, 13.1, -2.2, 2.8, 0.16, 1.7, '#876043', { density: 14, splatSize: 0.12, occluder: false });
  addMullion(15.0, 13.24, -2.2, 1.65, 0.18, 1.35);
  for (const px of [14.25, 15.75]) for (const pz of [-2.78, -1.62]) addMullion(px, 14.12, pz, 0.08, 1.68, 0.08);
  addMullion(15.0, 14.96, -2.2, 1.65, 0.12, 1.35);
  const printBed = addMesh(occGeoBox, violetGlow, 15.0, 13.38, -2.2); printBed.scale.set(1.28, 0.05, 1.02);
  const printerHead = addMesh(occGeoBox, metalMat, 15.0, 14.35, -2.2); printerHead.scale.set(0.28, 0.22, 0.28);
  solidBox(15.0, 13.68, -2.2, 0.56, 0.52, 0.56, '#629172', { density: 28, splatSize: 0.075, occluder: false });

  // Far-right workbench: miniature wooden architectural block model + sculpted bonsai tree
  solidBox(15.6, 12.95, 3.6, 3.0, 0.16, 1.8, '#876043', { density: 14, splatSize: 0.12, occluder: false });
  for (let i = 0; i < 18; i++) {
    const bh = rand(0.14, 0.78);
    solidBox(rand(14.3, 15.6), 13.05 + bh * 0.5, rand(3.0, 4.1), 0.22, bh, 0.22, '#d5c7a8', { density: 20, splatSize: 0.065, occluder: false });
  }
  solidBox(16.45, 13.22, 3.65, 0.78, 0.42, 0.66, '#5c6676', { density: 20, splatSize: 0.085, occluder: false });
  tree(16.45, 13.42, 3.65, 0.42, 0.9);

  // Left Window Glowing Cyan Botanical Hologram
  const holoTex = makeCanvas(512, 640, (c, w, h) => {
    c.clearRect(0, 0, w, h);
    c.strokeStyle = '#7cfaff'; c.fillStyle = '#8efcff'; c.lineWidth = 4;
    c.strokeRect(20, 20, w - 40, h - 40);
    c.font = 'bold 21px monospace'; c.fillText('BOTANICAL GRID // 07', 38, 56);
    c.beginPath(); c.moveTo(230, 520); c.lineTo(230, 168); c.stroke();
    for (let i = 0; i < 6; i++) {
      const y = 210 + i * 48;
      for (const s of [-1, 1]) {
        c.beginPath(); c.moveTo(230, y + 36);
        c.quadraticCurveTo(230 + s * 98, y + 10, 230 + s * 64, y - 22);
        c.quadraticCurveTo(230 + s * 14, y - 8, 230, y + 36); c.stroke();
      }
    }
    c.beginPath(); c.arc(406, 162, 18, 0, 7); c.moveTo(406, 182); c.lineTo(406, 286);
    for (let j = 0; j < 3; j++) { const a = j * 2.094; c.moveTo(406, 162); c.lineTo(406 + Math.sin(a) * 54, 162 + Math.cos(a) * 54); }
    c.stroke();
    for (let i = 0; i < 8; i++) c.fillRect(342 + i * 14, 534 - i * 10, 9, 32 + i * 10);
    c.font = 'bold 16px monospace'; c.fillText('SOLAR • HYDRO • BIOSPHERE', 42, 588);
  });
  const holoMat = trackMat(new THREE.ShaderMaterial({
    uniforms: { uMap: { value: holoTex }, uTime: { value: 0 }, uPulse: { value: 0 }, uTint: { value: C('#72f8ff') } },
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform sampler2D uMap; uniform float uTime, uPulse; uniform vec3 uTint; varying vec2 vUv;
      void main(){
        vec4 t = texture2D(uMap, vUv);
        float scan = pow(max(0.0, 1.0 - abs(vUv.y - fract(uTime * 0.14 + uPulse * 0.15)) * 28.0), 3.0);
        float lines = 0.88 + 0.12 * sin(vUv.y * 560.0);
        gl_FragColor = vec4(uTint * (1.2 + scan * 2.2) * lines, t.a * 0.94 + scan * 0.12);
      }
    `,
  }));
  addPlane(-2.1, 15.1, -1.8, 4.3, 5.0, holoMat);

  // ---------------- 3. ROOFTOP GLASS GREENHOUSE & LOWER HYDROPONICS ----------------
  solidBox(6.0, 20.1, -0.4, 22.8, 0.7, 12.2, '#8b94a6', { density: 7.5, splatSize: 0.25, concrete: true });
  solidBox(6.0, 20.75, 5.4, 22.8, 1.15, 0.65, '#919aad', { density: 9.0, splatSize: 0.22, concrete: true });
  // Greenhouse black steel frame & glass
  for (let x = 0.5; x <= 13.6; x += 2.15) {
    addMullion(x, 22.0, -4.6, 0.09, 3.4, 0.09);
    addMullion(x, 22.0, 2.8, 0.09, 3.4, 0.09);
  }
  addMullion(7.0, 23.7, -4.6, 13.2, 0.09, 0.09);
  addMullion(7.0, 23.7, 2.8, 13.2, 0.09, 0.09);
  addMullion(7.0, 25.25, -0.9, 13.2, 0.11, 0.11);
  addPlane(7.0, 22.0, 2.8, 13.1, 3.4, glassMat);
  addPlane(7.0, 22.0, -4.6, 13.1, 3.4, glassMat);
  const slope = Math.atan2(1.55, 3.7), roofD = Math.hypot(1.55, 3.7);
  addPlane(7.0, 24.48, -2.75, 13.1, roofD, glassMat, -Math.PI / 2 + slope);
  addPlane(7.0, 24.48, 0.95, 13.1, roofD, glassMat, -Math.PI / 2 - slope);
  for (const gx2 of [2.2, 6.4, 10.6]) {
    const strip = addMesh(occGeoBox, amberGlow, gx2, 23.1, -0.9); strip.scale.set(2.4, 0.09, 0.34);
    leafCluster(gx2, 21.05, 0.9, 1.4, 0.62, 0.85, 135, HYDRO_GREENS, [0.07, 0.14]);
    leafCluster(gx2, 21.05, -2.6, 1.4, 0.62, 0.85, 110, HYDRO_GREENS, [0.07, 0.14]);
  }
  tree(-3.2, 20.4, -0.8, 1.05, 1.1);
  tree(15.2, 20.4, -2.5, 1.1, 1.0);
  for (let i = 0; i < 18; i++) ivy(rand(-4.2, 16.5), 21.25, 5.75, rand(2.2, 6.2), 62);
  for (const lx of [-3.2, 2.0, 9.2, 15.0]) addLantern(lx, 21.55, 5.45, 0.38);

  // Lower Hydroponic Grow-Racks & Illuminated Staircase (rich emerald glow without blinding white blowout)
  const hydroBarMat = trackMat(new THREE.MeshBasicMaterial({ color: '#ffdf92' }));
  for (const hx of [1.8, 5.8, 9.8]) {
    for (const dx of [-1.45, 1.45]) addMullion(hx + dx, 4.3, 0.0, 0.09, 4.8, 0.09);
    for (let j = 0; j < 3; j++) {
      const hy = 2.4 + j * 1.48;
      solidBox(hx, hy, 0.0, 3.0, 0.14, 1.45, '#cfd8de', { density: 10, splatSize: 0.11, occluder: false });
      const growBar = addMesh(occGeoBox, hydroBarMat, hx, hy + 1.12, 0.0); growBar.scale.set(2.8, 0.06, 0.36);
      leafCluster(hx, hy + 0.38, 0.0, 1.38, 0.32, 0.62, 125, HYDRO_GREENS, [0.06, 0.115]);
    }
  }
  addPlane(5.8, 4.5, 1.25, 12.8, 5.4, glassMat);
  for (const mx of [-0.4, 3.8, 8.0, 12.0]) addMullion(mx, 4.5, 1.26, 0.09, 5.5, 0.10);
  // Concrete steps ascending on the right
  for (let i = 0; i < 18; i++) {
    solidBox(14.8, 2.0 + i * 0.48, 4.6 - i * 0.42, 2.7, 0.44, 0.56, '#848d9e', { density: 9, splatSize: 0.16, concrete: true, occluder: false });
  }
  for (const sy of [3.2, 6.4, 9.2]) addLantern(16.4, sy, -0.8, 0.40);

  // ---------------- 4. LEFT VALLEY SOLARPUNK MEGASTRUCTURE, AQUEDUCTS, BIODOME & WATERFALLS ----------------
  const winGlowMat = trackMat(new THREE.MeshBasicMaterial({ color: '#ffd082' }));
  function terraceTower(x, z, w, d, h) {
    // Stepped tiered concrete silhouette (wider base, narrower upper tiers)
    const tiers = 3;
    for (let t = 0; t < tiers; t++) {
      const tw = w * (1 - t * 0.14);
      const td = d * (1 - t * 0.12);
      const th = h / tiers;
      const ty = -10 + t * th + th * 0.5;
      solidBox(x, ty, z, tw, th, td, '#66748c', { density: 2.8, splatSize: 0.42, concrete: true, weather: 0.9 });
      // Vegetated terrace ledge + glowing windows
      solidBox(x, ty + th * 0.5, z, tw + 0.8, 0.4, td + 0.8, '#7a879e', { density: 3.5, splatSize: 0.34, concrete: true, occluder: false });
      leafCluster(x, ty + th * 0.5 + 0.45, z + td * 0.46, tw * 0.44, 0.65, 0.7, 75, FOLIAGE_GREENS, [0.10, 0.22]);
      for (let wy = ty - th * 0.35; wy < ty + th * 0.35; wy += 2.6) {
        for (let wx = x - tw * 0.4; wx <= x + tw * 0.4; wx += 1.35) {
          if (rnd() > 0.34) {
            const win = addMesh(occGeoBox, winGlowMat, wx, wy, z + td * 0.5 + 0.08);
            win.scale.set(0.42, 0.68, 0.06);
          }
        }
      }
    }
    for (let i = 0; i < 2; i++) tree(x + rand(-w * 0.25, w * 0.25), -10 + h, z + rand(-d * 0.25, d * 0.25), rand(0.75, 1.05), 0.65);
  }
  terraceTower(-21, -10, 9.5, 9.5, 25);
  terraceTower(-19.5, -34, 10.5, 10.5, 30);
  terraceTower(-15, -34, 8.5, 9.5, 24);
  terraceTower(-38, -32, 12, 12, 34);
  terraceTower(-28, 12, 8.5, 8.5, 16);
  // Mid-far terraced solarpunk garden arcologies (stepped ziggurats, recessed arches, glowing domes & hilltop turbines!)
  for (const [dx, dz, dw, dd, dh, hasDome] of [
    [-58, -56, 16, 12, 30, false], [-36, -64, 15, 12, 26, true], [-13, -64, 14, 12, 23, true],
    [-26, -86, 20, 14, 34, false], [-4, -90, 18, 14, 30, false], [18, -76, 20, 14, 26, false],
    [-74, -26, 15, 14, 26, false], [-66, 4, 15, 12, 20, false],
  ]) {
    solidBox(dx, -12 + dh * 0.5, dz, dw, dh, dd, '#2a4068', { concrete: true });
    solidBox(dx, -12 + dh + 1.4, dz, dw * 0.72, 3.6, dd * 0.72, '#354f7c', { concrete: true });
    solidBox(dx, -12 + dh + 4.2, dz, dw * 0.44, 3.0, dd * 0.44, '#3e5c8e', { concrete: true });
    leafCluster(dx, -12 + dh + 0.5, dz + dd * 0.36, dw * 0.38, 0.9, 1.1, 42, FOLIAGE_GREENS, [0.16, 0.32]);
    for (let wy = -6; wy < -12 + dh - 1; wy += 3.2) {
      for (let wx = dx - dw * 0.36; wx <= dx + dw * 0.36; wx += 2.2) {
        if (rnd() > 0.38) {
          const dwm = addMesh(occGeoBox, winGlowMat, wx, wy, dz + dd * 0.5 + 0.12);
          dwm.scale.set(0.48, 0.62, 0.08);
        }
      }
    }
    if (hasDome) {
      const fd = trackGeo(new THREE.SphereGeometry(2.8, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2));
      const fdm = addMesh(fd, trackMat(new THREE.MeshBasicMaterial({ color: '#7de6e8', transparent: true, opacity: 0.32, wireframe: true })), dx, -12 + dh + 5.6, dz);
      fdm.name = 'farDome';
    }
  }
  // Far-valley soaring arcology spires with glowing cyan beacon tips (z = -95..-115)
  for (const [sx, sz, sh] of [[-46, -98, 46], [-18, -104, 42], [-2, -112, 48], [-64, -84, 38]]) {
    solidBox(sx, -12 + sh * 0.5, sz, 6.5, sh, 6.5, '#25395e', { concrete: true });
    solidBox(sx, -12 + sh + 4.5, sz, 2.2, 9.0, 2.2, '#3c5888', { concrete: true });
    const tip = addMesh(occGeoBox, cyanGlow, sx, -12 + sh + 9.4, sz); tip.scale.set(0.7, 0.7, 0.7);
  }
  // TRUE 3D 360-DEGREE PROCEDURAL VALLEY CANYON & MOUNTAIN TERRAIN (zero flat 2D cardboard cutouts!)
  const ridgeMats = [];
  {
    const tGeo = trackGeo(new THREE.PlaneGeometry(420, 420, 110, 110));
    tGeo.rotateX(-Math.PI / 2);
    const pos = tGeo.attributes.position;
    const cols = new Float32Array(pos.count * 3);
    const nTool = ctx.noise;
    const cLow = C('#1b3332'), cMid = C('#273b5e'), cHigh = C('#39517a');
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i) - 10;
      const vz = pos.getZ(i) - 25;
      pos.setX(i, vx);
      pos.setZ(i, vz);
      // Carve a wide open river valley around the studio & bridges (r < 62 stays submerged below river y=-12)
      const dist = Math.hypot(vx * 0.85, vz * 0.78);
      const mask = THREE.MathUtils.smoothstep(dist, 56, 138);
      // Keep the front-camera viewing corridor (+Z) gentler so orbiting wide stays unobstructed
      const backBoost = vz < -15 ? 1.25 : 0.72;
      const ridged = nTool ? nTool.ridged2D(vx * 0.014, vz * 0.014, 4) : (0.5 + 0.5 * Math.sin(vx * 0.04) * Math.cos(vz * 0.04));
      const detail = nTool ? nTool.fbm2D(vx * 0.035, vz * 0.035, 3) * 0.5 + 0.5 : 0.5;
      const h = -16.0 + mask * backBoost * (18.0 + ridged * 48.0 + detail * 14.0);
      pos.setY(i, h);
      const ht = THREE.MathUtils.clamp((h + 12.0) / 48.0, 0, 1);
      const cc = cLow.clone().lerp(cMid, THREE.MathUtils.smoothstep(ht, 0.0, 0.5)).lerp(cHigh, THREE.MathUtils.smoothstep(ht, 0.45, 1.0));
      cols[i * 3] = cc.r; cols[i * 3 + 1] = cc.g; cols[i * 3 + 2] = cc.b;
    }
    tGeo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    tGeo.computeVertexNormals();
    const tMat = trackMat(new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: 0.96, metalness: 0.02, flatShading: true, fog: true,
    }));
    ridgeMats.push(tMat);
    const terrain = addMesh(tGeo, tMat, 0, 0, 0);
    terrain.receiveShadow = true;
  }

  // Mid-valley arched sky-viaduct bridge cleanly anchored from west canyon bank (-64) into east terrace (+18)!
  solidBox(-23, 5.2, -48, 82, 0.9, 2.8, '#526584', { concrete: true });
  for (let vx = -64; vx <= 18; vx += 8.2) {
    solidBox(vx, -5.5, -48, 1.35, 22.0, 2.2, '#435573', { concrete: true });
    if (vx < 16) solidBox(vx + 4.1, 3.9, -48, 6.2, 1.7, 2.0, '#4c5f7e', { concrete: true });
    if (vx < 16) addLantern(vx + 2.2, 5.9, -46.8, 0.28);
  }
  // Gliding illuminated valley express monorail gliding along the mid-valley sky-viaduct!
  const skyTrain = new THREE.Group();
  for (let c = 0; c < 4; c++) {
    const car = addMesh(occGeoBox, trackMat(new THREE.MeshBasicMaterial({ color: '#c6d6e8' })), c * 2.4, 0, 0, skyTrain);
    car.scale.set(2.05, 0.72, 0.85);
    const win = addMesh(occGeoBox, amberGlow, c * 2.4, 0.08, 0.44, skyTrain);
    win.scale.set(1.75, 0.24, 0.04);
  }
  skyTrain.position.set(-30, 6.05, -47.2);
  root.add(skyTrain);

  // Subtle diagonal crepuscular light shafts (moonbeams / golden sunbeams slanting into the valley canyon!)
  const rayMat = trackMat(new THREE.ShaderMaterial({
    uniforms: { uColor: { value: C('#8ec0ff') }, uTime: { value: 0 } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform vec3 uColor; uniform float uTime; varying vec2 vUv;
      void main(){
        float beam = sin(vUv.x * 3.14159);
        float stripes = 0.65 + 0.35 * sin(vUv.x * 18.0 + uTime * 0.25);
        float fade = smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.15, vUv.y);
        gl_FragColor = vec4(uColor, beam * beam * stripes * fade * 0.09);
      }
    `,
  }));
  for (const [rx, ry, rz, rw, rh, rrot] of [[-12, 20, -42, 16, 42, -0.32], [-22, 18, -56, 20, 46, -0.28]]) {
    const rm = addPlane(rx, ry, rz, rw, rh, rayMat);
    rm.rotation.z = rrot;
  }

  // Tiny flocks of distant sky-birds / valley courier drones circling lazily in the valley gap
  const skyBirds = [];
  const birdMat = trackMat(new THREE.MeshBasicMaterial({ color: '#d8e8ff' }));
  for (let i = 0; i < 14; i++) {
    const b = addMesh(occGeoBox, birdMat, -14 + rand(-12, 8), rand(14, 29), rand(-44, -22));
    b.scale.set(0.32, 0.08, 0.16);
    skyBirds.push({ m: b, cx: b.position.x, cy: b.position.y, cz: b.position.z, r: rand(3.5, 9.0), spd: rand(0.22, 0.45), ph: rand(0, 6.28) });
  }
  // Iconic spire with cyan holographic ring framed cleanly inside the upper-left valley beneath the moon!
  solidBox(-19.5, 22.8, -34, 1.3, 7.2, 1.4, '#d0dceb', { density: 5, splatSize: 0.28, occluder: false });
  addMullion(-19.5, 27.6, -34, 0.14, 3.8, 0.14);
  const halo = addMesh(trackGeo(new THREE.TorusGeometry(3.4, 0.08, 6, 80)), cyanGlow, -19.5, 22.0, -34);
  halo.rotation.x = Math.PI / 2;

  // Spinning white wind turbines
  const turbines = [];
  function addTurbine(x, y, z, s = 1.0) {
    const mast = addMesh(occGeoBox, whiteBladeMat, x, y + 2.2 * s, z); mast.scale.set(0.11 * s, 4.4 * s, 0.11 * s);
    const hub = new THREE.Group(); hub.position.set(x, y + 4.4 * s, z); root.add(hub);
    for (let i = 0; i < 3; i++) {
      const sh = new THREE.Shape();
      sh.moveTo(-0.07 * s, 0); sh.lineTo(0.12 * s, 0.6 * s); sh.lineTo(0.08 * s, 2.2 * s);
      sh.lineTo(-0.04 * s, 2.3 * s); sh.lineTo(-0.12 * s, 0.5 * s); sh.closePath();
      const b = addMesh(trackGeo(new THREE.ShapeGeometry(sh)), whiteBladeMat, 0, 0, 0.08 * s, hub);
      b.rotation.z = i * (Math.PI * 2 / 3);
    }
    turbines.push(hub);
  }
  addTurbine(-3.2, 20.4, -4.6, 0.95);
  addTurbine(-18.5, 15.2, -10, 1.05);
  addTurbine(-22.0, 19.6, -34, 1.0);
  addTurbine(-16.8, 19.6, -32, 0.9);
  addTurbine(-14.5, 14.2, -34, 0.85);

  // Arched Concrete Aqueduct Bridges cleanly spanning from west bank (-60) right into studio piers (-4.0) with exact integer bays!
  const AQUEDUCT_SPECS = [
    { x1: -60.0, x2: -4.0, y: 9.2,  z: -12.0, bays: 9 },
    { x1: -60.0, x2: -4.0, y: -0.5, z: 4.0,   bays: 9 },
  ];
  function aqueduct({ x1, x2, y, z, bays }) {
    const span = (x2 - x1) / bays;
    solidBox((x1 + x2) * 0.5, y, z, x2 - x1 + 1.2, 0.68, 2.6, '#7c889c', { density: 4.5, splatSize: 0.30, concrete: true });
    const pierH = Math.max(14.0, y + 15.0);
    for (let b = 0; b <= bays; b++) {
      const px = x1 + b * span;
      solidBox(px, y - pierH * 0.5, z, 1.25, pierH, 2.2, '#6f7b90', { density: 4.0, splatSize: 0.32, concrete: true });
      if (b < bays) {
        const cx = px + span * 0.5;
        solidBox(cx, y - 1.05, z, span - 0.9, 1.35, 2.05, '#788498', { density: 3.5, splatSize: 0.32, concrete: true, occluder: false });
      }
    }
    for (let x = x1 + 1.2; x < x2 - 0.8; x += 3.1) addLantern(x, y + 0.55, z + 1.05, 0.24);
  }
  AQUEDUCT_SPECS.forEach(aqueduct);

  // Glowing Geodesic Biodome framed right on the lower-left terrace!
  const domeGeo = trackGeo(new THREE.SphereGeometry(3.5, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2));
  addMesh(domeGeo, glassMat, -18.5, 2.4, 2.5);
  const wire = new THREE.LineSegments(trackGeo(new THREE.WireframeGeometry(domeGeo)), trackMat(new THREE.LineBasicMaterial({ color: '#a2e4f8', transparent: true, opacity: 0.78 })));
  wire.position.set(-18.5, 2.4, 2.5); root.add(wire);
  solidBox(-18.5, 1.9, 2.5, 8.2, 1.0, 6.8, '#6f7f92', { concrete: true });
  tree(-18.5, 2.5, 2.5, 0.72, 0.7);
  for (let i = 0; i < 6; i++) addLantern(-18.5 + Math.cos(i) * 2.5, 2.7, 2.5 + Math.sin(i) * 2.5, 0.25);

  // Animated Silky Waterfalls + Pixel Atmospheric Effects (Smoke, Waterfall Mist, Fireflies)
  const waterUniforms = { uTime: { value: 0 }, uTint: { value: C('#63aef0') } };
  const waterfallMat = trackMat(new THREE.ShaderMaterial({
    uniforms: waterUniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform float uTime; uniform vec3 uTint; varying vec2 vUv;
      void main(){
        float bands = pow(0.5 + 0.5 * sin(vUv.x * 120.0 + sin(vUv.x * 32.0) * 2.5), 4.0);
        float foam = pow(0.5 + 0.5 * sin(vUv.y * 65.0 + uTime * 11.0 + sin(vUv.x * 26.0) * 4.0), 7.0);
        float edge = smoothstep(0.0, 0.10, vUv.x) * smoothstep(0.0, 0.10, 1.0 - vUv.x);
        float fadeBot = smoothstep(0.0, 0.14, vUv.y);
        vec3 col = uTint * (0.65 + bands * 0.85) + vec3(0.35, 0.55, 0.68) * foam;
        gl_FragColor = vec4(col, edge * fadeBot * (0.48 + bands * 0.34));
      }
    `,
  }));
  const fxList = [];
  function pushFx(x, y, z, sx, sy, sz, hex, kind, sway = 1, emissive = 0.35) {
    const c = C(hex);
    fxList.push({ p: [x, y, z], s: [sx, sy, sz], c: [c.r, c.g, c.b], seed: rnd() * 100, kind, sway, emissive });
  }
  // Grounded waterfalls pouring cleanly from carved concrete terrace spillways right in the left valley!
  const falls = [
    [-16.2, 11.4, -5.0, 2.3, 23.2],
    [-21.2, 16.5, -20.4, 2.2, 28.0],
    [-13.4, 0.2, 5.2, 1.9, 12.0],
  ];
  for (const [fx, ftop, fz, fw, fh] of falls) {
    // Concrete spillway sluice mouth anchoring the top of every waterfall to its terrace!
    solidBox(fx, ftop + 0.15, fz - 1.2, fw + 1.2, 1.1, 2.4, '#6e7c94', { concrete: true });
    solidBox(fx - fw * 0.5 - 0.3, ftop + 0.55, fz - 0.8, 0.5, 1.1, 1.8, '#7a88a0', { concrete: true });
    solidBox(fx + fw * 0.5 + 0.3, ftop + 0.55, fz - 0.8, 0.5, 1.1, 1.8, '#7a88a0', { concrete: true });
    addPlane(fx, ftop - fh * 0.5, fz, fw, fh, waterfallMat);
    addPlane(fx + 0.12, ftop - fh * 0.5, fz - 0.18, fw * 0.9, fh, waterfallMat, 0, 0.15);
    for (let i = 0; i < 80; i++) pushFx(fx + rand(-fw * 0.65, fw * 0.65), ftop - fh + 0.5, fz + rand(-0.8, 0.8), rand(0.18, 0.42), rand(0.20, 0.45), rand(0.18, 0.42), '#8ad0f2', 2, fh, 0.22);
    for (let i = 0; i < 65; i++) pushFx(fx + rand(-fw * 0.45, fw * 0.45), ftop, fz + rand(-0.25, 0.25), 0.04, 0.15, 0.04, '#b8e8ff', 3, fh, 0.45);
  }
  // Rising stepped smoke curls from the guy's ember!
  for (let i = 0; i < 150; i++) pushFx(gx + 0.72, gy + 2.62, gz + 0.14, 0.10, 0.13, 0.10, '#d8d2f0', 1, 1.0, 0.28);
  // Subtle warm garden fireflies near the balcony & rooftop plants
  for (let i = 0; i < 95; i++) pushFx(rand(-10, 19), rand(9, 23), rand(-3, 12), 0.028, 0.028, 0.028, '#e8f59c', 4, 1.0, 1.4);

  // Glossy Moonlit Valley River (seamless horizon fog blend)
  const riverMat = trackMat(new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uSky: { value: C('#0a1a34') }, uMoon: { value: C('#9ccaf8') }, uFogColor: { value: C('#0d1a33') } },
    vertexShader: 'varying vec3 vWorld; void main(){ vWorld = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform float uTime; uniform vec3 uSky, uMoon, uFogColor; varying vec3 vWorld;
      float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x), mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), f.x), f.y); }
      void main(){
        vec2 p = vWorld.xz;
        float w = vn(vec2(p.x * 0.35, p.y * 0.95 - uTime * 0.5)) * 0.5
                + vn(vec2(p.x * 0.95 + uTime * 0.22, p.y * 2.4 - uTime * 0.85)) * 0.35
                + vn(vec2(p.x * 2.2, p.y * 5.2 - uTime * 1.25)) * 0.15;
        float glint = smoothstep(0.65, 0.92, w);
        float moonCol = exp(-pow((p.x + 24.0 + sin(p.y * 0.08) * 3.0) / 9.5, 2.0));
        float bridgeGlow = exp(-pow((p.y - 16.0) / 3.5, 2.0)) * 0.45 + exp(-pow((p.y - 4.0) / 4.0, 2.0)) * 0.35;
        vec3 col = uSky * (0.50 + w * 0.45) + uMoon * moonCol * (0.18 + glint * 0.85) + vec3(0.98, 0.68, 0.30) * bridgeGlow * (0.14 + glint * 0.45);
        float dist = length(vWorld - cameraPosition);
        float fogF = 1.0 - exp(-pow(dist * 0.0082, 2.0));
        gl_FragColor = vec4(mix(col, uFogColor, clamp(fogF, 0.0, 1.0)), 1.0);
      }
    `,
  }));
  addPlane(-14, -11.8, -10, 460, 460, riverMat, -Math.PI / 2);

  // ---------------- 5. MOONLIT NIGHT SKY, CRISP CRATERED MOON & STEPPED CLOUDS ----------------
  const skyMat = trackMat(new THREE.ShaderMaterial({
    uniforms: { uTop: { value: C('#050c24') }, uBottom: { value: C('#1e3a64') } },
    side: THREE.BackSide, depthWrite: false,
    vertexShader: 'varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform vec3 uTop, uBottom; varying vec3 vDir; void main(){ float h = clamp(normalize(vDir).y * 0.9 + 0.18, 0.0, 1.0); gl_FragColor = vec4(mix(uBottom, uTop, smoothstep(0.0, 0.78, h)), 1.0); }',
  }));
  addMesh(trackGeo(new THREE.SphereGeometry(280, 32, 20)), skyMat);

  const moonTex = makeCanvas(256, 256, (c, w, h) => {
    c.fillStyle = '#dff3ff'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 64; i++) {
      c.fillStyle = `rgba(128,178,238,${rand(0.12, 0.30)})`;
      c.beginPath(); c.arc(rand(20, w - 20), rand(20, h - 20), rand(6, 24), 0, 7); c.fill();
    }
  });
  const moonMat = trackMat(new THREE.MeshBasicMaterial({ map: moonTex, color: new THREE.Color(1.4, 1.5, 1.65) }));
  const moonMesh = addMesh(trackGeo(new THREE.SphereGeometry(3.4, 24, 18)), moonMat, -13.5, 33.0, -76);
  moonMesh.name = 'moon';

  const starGeo = trackGeo(new THREE.BufferGeometry());
  const starPos = [], starSeeds = [];
  for (let i = 0; i < 850; i++) {
    const a = rand(0, Math.PI * 2), y = rand(0.08, 1.0), r = Math.sqrt(1 - y * y);
    starPos.push(Math.cos(a) * r * 220, y * 220, Math.sin(a) * r * 220);
    starSeeds.push(rnd() * 10);
  }
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3));
  starGeo.setAttribute('aSeed', new THREE.Float32BufferAttribute(starSeeds, 1));
  const starMat = trackMat(new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uFade: { value: 1 } },
    transparent: true, depthWrite: false,
    vertexShader: 'attribute float aSeed; uniform float uTime; varying float vB; void main(){ vB = 0.5 + 0.5 * sin(uTime * 0.65 + aSeed); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_PointSize = 1.2 + vB; }',
    fragmentShader: 'uniform float uFade; varying float vB; void main(){ float r = length(gl_PointCoord - 0.5); gl_FragColor = vec4(0.75, 0.88, 1.0, smoothstep(0.5, 0.05, r) * (0.4 + 0.6 * vB) * uFade); }',
  }));
  root.add(new THREE.Points(starGeo, starMat));

  const cloudMat = trackMat(new THREE.MeshBasicMaterial({ color: '#243d6b' }));
  const cloudRimMat = trackMat(new THREE.MeshBasicMaterial({ color: '#466ba6' }));
  const clouds = [];
  for (let i = 0; i < 18; i++) {
    const cg = new THREE.Group(); cg.position.set(rand(-68, 22), rand(18, 41), rand(-115, -80)); root.add(cg);
    for (let j = 0; j < 7; j++) {
      const cw = rand(2.6, 5.4), ch = 0.85, cd = rand(1.5, 2.6);
      const cy = Math.floor(rand(0, 3)) * 0.82;
      const cb = addMesh(occGeoBox, cloudMat, j * 2.4, cy, rand(-1.0, 1.0), cg);
      cb.scale.set(cw, ch, cd);
      const cr = addMesh(occGeoBox, cloudRimMat, j * 2.4, cy + ch * 0.52, rand(-1.0, 1.0), cg);
      cr.scale.set(cw * 0.86, 0.24, cd * 0.86);
    }
    clouds.push(cg);
  }

  // Architectural finishing: real sloping corbels, pitched greenhouse ribs, mural and art.
  const muralTex=makeCanvas(64,128,(c,w,h)=>{
    c.fillStyle='#849387';c.fillRect(0,0,w,h);c.fillStyle='#3c674c';c.fillRect(30,8,4,112);
    for(let i=0;i<5;i++)for(let j=0;j<20;j++){
      const yy=22+i*19+j; c.fillRect(10+j,yy,3,7);c.fillRect(51-j,yy,3,7);
    }
  });
  addPlane(-6.05,15.2,5.84,1.8,5.6,trackMat(new THREE.MeshStandardMaterial({map:muralTex,roughness:1})));
  function wedge(x,y,z,w,h,d){
    const sh=new THREE.Shape();sh.moveTo(0,0);sh.lineTo(d, h);sh.lineTo(0,h);sh.closePath();
    const g=trackGeo(new THREE.ExtrudeGeometry(sh,{depth:w,bevelEnabled:false}));
    const m=addMesh(g,concreteMat,x+w*.5,y,z);m.rotation.y=-Math.PI/2;return m;
  }
  for(const x of [-4.2,2.2,10.2,16.4])wedge(x,6.8,3.2,1.5,3.55,3.45);
  for(let x=.5;x<14;x+=2.15){
    limb(V(x,23.7,-4.6),V(x,25.25,-.9),.055,'#222d32');
    limb(V(x,25.25,-.9),V(x,23.7,2.8),.055,'#222d32');
  }
  // Angled corner glazing and diagonal knee at the mural fin.
  solidBox(-4.95,17.9,5.45,.65,2.0,.95,'#929ba8',{concrete:true,rz:-Math.PI/4});
  const corner=addPlane(-4.6,15.1,5.8,1.7,6.65,glassMat,0,-Math.PI/4);
  for(const x of [-3.8,4.4,15.1]){
    const art=makeCanvas(96,64,(c,w,h)=>{
      c.fillStyle='#354c7c';c.fillRect(0,0,w,h);c.fillStyle='#eba987';c.fillRect(0,30,w,34);
      for(let j=0;j<14;j++){let xx=Math.floor(rnd()*w),hh=rand(8,38);c.fillStyle=pick(['#3a6559','#566c77','#b3ac91']);c.fillRect(xx,49-hh,rand(3,10),hh);}
      c.fillStyle='#273d47';c.fillRect(0,49,w,15);c.fillStyle='#e2d4ae';c.fillRect(62,8,8,8);
    });
    const fr=addMesh(occGeoBox,metalMat,x,16.3,-5.88);fr.scale.set(1.9,1.4,.09);
    addPlane(x,16.3,-5.81,1.74,1.25,trackMat(new THREE.MeshBasicMaterial({map:art,color:'#a2a3b8'})));
  }
  const rugTex=makeCanvas(128,96,(c,w,h)=>{
    c.fillStyle='#59465d';c.fillRect(0,0,w,h);
    c.strokeStyle='#b18679';c.lineWidth=3;c.strokeRect(4,4,w-8,h-8);c.strokeRect(10,10,w-20,h-20);
    for(let y=18;y<80;y+=13)for(let x=18;x<114;x+=15){c.fillStyle=(x+y)%2?'#8f738a':'#c69c83';for(let j=-3;j<=3;j++)c.fillRect(x-Math.abs(3-Math.abs(j)),y+j,2*(3-Math.abs(j))+1,1);}
  });
  addPlane(8.6,11.798,1.1,8.4,6,trackMat(new THREE.MeshStandardMaterial({map:rugTex,roughness:1})), -Math.PI/2);
  const pillowTex=makeCanvas(32,32,(c,w,h)=>{c.fillStyle='#d5ba89';c.fillRect(0,0,w,h);for(let y=0;y<32;y+=4)for(let x=0;x<32;x+=4){c.fillStyle=pick(['#527b67','#a75b46','#d5ba89']);c.fillRect(x,y,3,3);}});
  const pillowMat=trackMat(new THREE.MeshStandardMaterial({map:pillowTex,roughness:1}));
  for(let i=0;i<3;i++){const m=addMesh(occGeoBox,pillowMat,-2.35+i*1.55,13.07,-1.56);m.scale.set(.73,.67,.24);m.rotation.z=(i-1)*.15;}
  for(const dx of [-1.4,1.4]) for(const dz of [-.6,.6])solidBox(-.4+dx,12.12,1.9+dz,.09,.83,.09,'#352f2a');
  for(const tx of [15,15.6])for(const dx of [-1.18,1.18])for(const dz of [-.6,.6])solidBox(tx+dx,12.37,(tx===15?-2.2:3.6)+dz,.09,1.25,.09,'#283037');
  for(let i=0;i<5;i++)solidBox(-1.25,12.84+i*.085,1.9,.8-i*.05,.075,.55,pick(BOOK_COLS));
  // Hand, nose, fine tousled hair tufts, shirt stripe, chair arms aligned to side-profile pose (+X)
  sculpt(gx + 0.56, gy + 2.52, gz + 0.16, 0.11, 0.12, 0.11, '#c48d6d');
  solidBox(gx + 0.65, gy + 2.58, gz + 0.15, 0.22, 0.035, 0.035, '#e2d4b8');
  sculpt(gx + 0.19, gy + 2.86, gz, 0.11, 0.07, 0.07, '#c89272');
  for (let i = 0; i < 12; i++) solidBox(gx - 0.32 + rnd() * 0.42, gy + 3.12 + rnd() * 0.10, gz - 0.18 + rnd() * 0.36, 0.11, 0.11, 0.11, pick(['#181923', '#28222d']), { rz: rand(-0.4, 0.4) });
  for (const dz of [-0.62, 0.62]) {
    solidBox(gx, gy + 1.38, gz + dz, 0.85, 0.10, 0.12, '#47392f');
    limb(V(gx, gy + 0.84, gz + dz), V(gx, gy + 1.36, gz + dz), 0.04, '#1a202a');
  }
  // Recessed arch voussoirs aligned cleanly to every exact bridge bay (ZERO hanging half-arches!)
  for (const { x1, x2, y, z, bays } of AQUEDUCT_SPECS) {
    const span = (x2 - x1) / bays;
    const rad = span * 0.40;
    for (let b = 0; b < bays; b++) {
      const cx = x1 + (b + 0.5) * span;
      for (let i = 0; i < 12; i++) {
        const a = (i / 11) * Math.PI;
        solidBox(cx + Math.cos(a) * rad, y - 3.6 + Math.sin(a) * rad, z, 0.72, 0.58, 2.18, '#8a96aa', { concrete: true, rz: a - Math.PI / 2 });
      }
    }
    for (let x = x1; x <= x2; x += 1.6) solidBox(x, y + 0.6, z + 1.21, 0.055, 1.0, 0.055, '#4e7586');
    solidBox((x1 + x2) * 0.5, y + 1.1, z + 1.21, x2 - x1, 0.06, 0.06, '#91b7bb');
    solidBox((x1 + x2) * 0.5, y + 0.46, z - 1.0, x2 - x1, 0.04, 0.06, '#6497a8');
  }
  // Riverbed floor beneath all grounded piers (no leftover floating slabs!)
  solidBox(-14, -13.6, -10, 260, 2, 220, '#152633', { concrete: true });
  // More canopy density on the prominent near gardens, keeping solar panels unobstructed.
  for(let i=0;i<16;i++){const fx=-5+i*.83;if(fx>-1.9&&fx<3.4)continue;leafCluster(fx,12.65,7.65,.42,.28,.45,48,FOLIAGE_GREENS,[.06,.115]);}
  for(let i=0;i<9;i++)leafCluster(13.5+i*.68,11.8,9.8,.46,.32,.54,55,FOLIAGE_GREENS,[.07,.13]);

  // Five families of purposeful, independently articulated solarpunk machines.
  const cream=trackMat(new THREE.MeshStandardMaterial({color:'#ddd5b9',roughness:.7,metalness:.22}));
  const sage=trackMat(new THREE.MeshStandardMaterial({color:'#728d72',roughness:.66,metalness:.3}));
  const copper=trackMat(new THREE.MeshStandardMaterial({color:'#ac7950',roughness:.48,metalness:.62}));
  const slate=trackMat(new THREE.MeshStandardMaterial({color:'#303e4c',roughness:.68,metalness:.5}));
  const robotEye=trackMat(new THREE.MeshBasicMaterial({color:new THREE.Color('#7affed').multiplyScalar(2.4)}));
  const robotAmber=trackMat(new THREE.MeshBasicMaterial({color:new THREE.Color('#ffc36e').multiplyScalar(2)}));
  const ringGeo=trackGeo(new THREE.TorusGeometry(.24,.035,5,16));
  const wheelGeo=trackGeo(new THREE.CylinderGeometry(.20,.20,.14,10));
  function part(parent,mat,x,y,z,w,h,d,geo=occGeoBox){const m=addMesh(geo,mat,x,y,z,parent);m.scale.set(w,h,d);return m;}
  function group(parent,x=0,y=0,z=0){const g=new THREE.Group();g.position.set(x,y,z);parent.add(g);return g;}
  function head(parent,y){
    const h=group(parent,0,y,0);part(h,cream,0,0,0,.62,.40,.48);part(h,slate,0,0,.251,.51,.23,.035);
    for(const x of [-.145,.145])part(h,robotEye,x,.02,.275,.09,.075,.02);
    part(h,copper,.35,0,0,.09,.25,.25);part(h,copper,-.35,0,0,.09,.25,.25);
    part(h,slate,.20,.32,0,.025,.27,.025);part(h,robotAmber,.20,.46,0,.06,.05,.06);return h;
  }
  function robotArm(parent,x,y,z){
    const shoulder=group(parent,x,y,z);
    part(shoulder,copper,0,0,0,.18,.18,.18,sphereGeo);
    part(shoulder,sage,0,-.25,0,.13,.5,.16);
    const elbow=group(shoulder,0,-.5,0);part(elbow,copper,0,0,0,.15,.15,.15,sphereGeo);
    part(elbow,cream,0,-.23,0,.11,.46,.13);
    for(const dx of [-.085,.085])part(elbow,slate,dx,-.49,0,.06,.14,.12);
    return {shoulder,elbow};
  }
  const botanist=group(root,12.5,11.72,7.05);
  part(botanist,sage,0,.58,0,.72,.68,.54);part(botanist,copper,0,.22,0,.82,.22,.63);
  for(const dx of [-.4,.4]){
    part(botanist,slate,dx,.16,0,.22,.3,.80);
    for(const zz of [-.27,0,.27]){const wheel=part(botanist,copper,dx,.15,zz,.7,.7,.7,wheelGeo);wheel.rotation.z=Math.PI/2;}
  }
  const botHead=head(botanist,1.15),botArm=robotArm(botanist,.52,.9,.03);
  part(botanist,cream,0,.60,.29,.45,.3,.035);
  const scanMat=trackMat(new THREE.MeshBasicMaterial({color:'#5dffe9',transparent:true,opacity:.085,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending}));
  const scanCone=part(botArm.elbow,scanMat,0,-.92,.1,1,1,1,trackGeo(new THREE.ConeGeometry(.45,.9,12,1,true)));
  const caretaker=group(root,5.8,1.88,2.6);
  part(caretaker,cream,0,.72,0,.64,1.12,.64);part(caretaker,sage,0,.26,0,.92,.35,.82);
  for(const dx of [-.50,.50])for(const zz of [-.27,.27]){const m=part(caretaker,slate,dx,.19,zz,1,1,1,wheelGeo);m.rotation.z=Math.PI/2;}
  const careHead=head(caretaker,1.46);const careArm=robotArm(caretaker,-.43,1.02,0);
  const status=part(caretaker,robotEye,0,.76,.332,.12,.12,.03);
  for(const dx of [-.29,.29])part(caretaker,robotAmber,dx,.35,.43,.14,.10,.03);
  const workBase=group(root,16.04,13.25,-1.9);
  part(workBase,slate,0,0,0,.40,.12,.4);
  const workshop=robotArm(workBase,0,.16,0);workshop.shoulder.rotation.z=2.6;
  part(workshop.elbow,robotEye,0,-.5,.08,.08,.08,.06);
  const companion=group(root,4.10,16.53,-4.75);
  part(companion,cream,0,.16,0,.29,.27,.25,sphereGeo);
  part(companion,slate,0,.15,.20,.38,.16,.05);
  for(const x of [-.10,.10])part(companion,robotEye,x,.17,.24,.055,.05,.025);
  for(const x of [-.27,.27])part(companion,copper,x,.14,0,.18,.07,.18);
  part(companion,slate,0,-.12,0,.26,.12,.22);
  const drones=[];
  for(let i=0;i<3;i++){
    const g=group(root);part(g,cream,0,0,0,.70,.30,.42);part(g,sage,0,.19,0,.46,.09,.30);
    part(g,slate,0,0,.22,.45,.16,.035);
    for(const dx of [-.14,.14])part(g,i===1?robotAmber:robotEye,dx,.01,.25,.075,.06,.03);
    const rotors=[];
    for(const dx of [-.48,.48])for(const dz of [-.30,.30]){
      part(g,copper,dx*.7,0,dz*.7,.42,.055,.06).rotation.y=dx*dz>0?-.6:.6;
      const ring=part(g,i===1?robotAmber:robotEye,dx,-.04,dz,1,1,1,ringGeo);ring.rotation.x=Math.PI/2;
      const r=part(g,slate,dx,.01,dz,.37,.025,.055);rotors.push(r);
    }
    part(g,copper,0,-.24,0,.34,.15,.28);
    drones.push({g,rotors});
  }
  const pods=[];
  for(let i=0;i<4;i++){
    const g=group(root);part(g,sage,0,.29,0,1.5,.48,.65);part(g,cream,-.28,.65,0,.9,.38,.61);
    part(g,slate,.22,.67,0,.05,.25,.5);part(g,copper,-.65,.26,0,.3,.32,.65);
    for(const zz of [-.22,.22])part(g,robotAmber,.77,.34,zz,.035,.10,.12);
    part(g,robotEye,-.82,.33,0,.06,.08,.43);
    const trail=part(g,trackMat(new THREE.MeshBasicMaterial({color:'#63e8ff',transparent:true,opacity:.28,depthWrite:false})), -1.2,.25,0,.65,.045,.30);
    pods.push({g,trail});
  }
  let robotClock=0;
  function updateRobots(t,dt,pulse){
    robotClock+=dt*(1+pulse*1.8);const rt=robotClock;
    botanist.position.x=12.8+Math.sin(rt*.22)*1.1;
    botHead.rotation.set(.08+Math.sin(rt*1.5)*.10,Math.sin(rt*.7)*.4,Math.sin(rt)*.08);
    botArm.shoulder.rotation.z=-.7+Math.sin(rt*1.7)*.25;botArm.elbow.rotation.x=-.7+Math.sin(rt*2.1)*.35;
    scanMat.opacity=.055+(Math.sin(rt*3)*.5+.5)*.065+pulse*.12;
    const leg=(rt*.16)%4;const route=leg<1?leg:leg<2?1:leg<3?3-leg:0;
    caretaker.position.x=1.8+route*8;caretaker.rotation.y=leg<2?-.35:.35;
    careHead.rotation.y=Math.sin(rt*.7)*.3;careArm.shoulder.rotation.z=.55+Math.sin(rt)*.22;
    status.visible=Math.sin(rt*4)>-.65;
    workshop.shoulder.rotation.z=2.5+Math.sin(rt*.8)*.4;workshop.shoulder.rotation.y=Math.sin(rt*.5)*.7;
    workshop.elbow.rotation.z=.65+Math.sin(rt*1.1)*.3;
    companion.rotation.x=Math.sin(rt*1.2)*.14;companion.rotation.y=Math.sin(rt*.36)*.38;
    const centers=[[5.8,16,10.3],[6.5,25.7,-.6],[-20,12,-2]];
    drones.forEach(({g,rotors},i)=>{
      const a=rt*(.16+i*.027)+i*2.1,base=centers[i];
      g.position.set(base[0]+Math.sin(a)*(i===2?6:3.8),base[1]+Math.sin(a*2)*1.15,base[2]+Math.sin(2*a)*1.5);
      g.rotation.set(Math.cos(a*2)*.07,Math.atan2(Math.cos(a),Math.cos(2*a)*.7),-Math.sin(a)*.12);
      rotors.forEach(r=>r.rotation.y=rt*18);
    });
    const lanes=[[9.53,-12],[-.17,4],[9.53,-12],[-.17,4]];
    pods.forEach(({g,trail},i)=>{const u=(rt*(.016+i*.002)+i*.26)%1;g.position.set(-56+u*50,lanes[i][0],lanes[i][1]);trail.scale.x=.65+pulse*.8;});
  }

  // Low-resolution faceted smoke, spray and fireflies: one instanced pass, no soft splats.
  const particleGeo=trackGeo(new THREE.InstancedBufferGeometry());
  particleGeo.setAttribute('position',new THREE.Float32BufferAttribute([-.5,-.5,0,.5,-.5,0,-.5,.5,0,.5,.5,0],3));particleGeo.setIndex([0,1,2,2,1,3]);
  for(const [name,key,size] of [['aCenter','p',3],['aSize','s',3],['aColor','c',3]]) particleGeo.setAttribute(name,new THREE.InstancedBufferAttribute(new Float32Array(fxList.flatMap(f=>f[key])),size));
  particleGeo.setAttribute('aData',new THREE.InstancedBufferAttribute(new Float32Array(fxList.flatMap(f=>[f.kind,f.seed,f.sway])),3));particleGeo.instanceCount=fxList.length;
  const particleMat=trackMat(new THREE.ShaderMaterial({
    uniforms:{uTime:{value:0},uPulse:{value:0}},transparent:true,depthWrite:false,
    vertexShader:`attribute vec3 aCenter,aSize,aColor,aData;uniform float uTime,uPulse;varying vec3 vColor;varying vec2 vUv;varying float vAlpha;
      void main(){vec3 p=aCenter;float seed=aData.y;float life=fract(seed+uTime*.22);vec2 size=aSize.xy;vAlpha=.45;
        if(aData.x<1.5){p.y+=life*2.4;p.x+=sin(life*8.+seed)*.13+life*.35;size*=.6+life*.8;vAlpha=(1.-life)*.18*(1.+uPulse);}
        else if(aData.x<2.5){p.y+=life*.9;p.x+=sin(seed+uTime)*.4;vAlpha=(1.-life)*.13;}
        else if(aData.x<3.5){p.y-=fract(seed+uTime*.3)*aData.z;vAlpha=.45;}
        else{p+=vec3(sin(seed+uTime*.5),cos(seed+uTime*.6),sin(seed+uTime*.3))*.4;vAlpha=.35+.3*sin(seed+uTime);}
        vec4 mv=modelViewMatrix*vec4(p,1.);mv.xy+=position.xy*size*2.;gl_Position=projectionMatrix*mv;
        vUv=position.xy;vColor=aColor;}
      `,
    fragmentShader:'varying vec3 vColor;varying vec2 vUv;varying float vAlpha;void main(){vec2 q=floor(abs(vUv)*6.)/6.;if(q.x+q.y>.67)discard;gl_FragColor=vec4(vColor,vAlpha);}'
  }));
  const particleMesh=new THREE.Mesh(particleGeo,particleMat);particleMesh.frustumCulled=false;root.add(particleMesh);
  function updateParticles(t,pulse){particleMat.uniforms.uTime.value=t;particleMat.uniforms.uPulse.value=pulse;}

  // Real moon shadows and richly balanced interior chiaroscuro (zero blown-out white clipping!)
  const hemiLight=new THREE.HemisphereLight('#8fb0e8','#162448',.68);root.add(hemiLight);
  const dirLight=new THREE.DirectionalLight('#a8caff',2.1);dirLight.position.set(-38,56,28);
  dirLight.target.position.set(3,12,0);root.add(dirLight,dirLight.target);
  dirLight.castShadow=true;dirLight.shadow.mapSize.set(2048,2048);dirLight.shadow.bias=-.0005;
  dirLight.shadow.normalBias=.025;dirLight.shadow.radius=1.15;
  Object.assign(dirLight.shadow.camera,{left:-38,right:38,top:34,bottom:-34,near:1,far:130});dirLight.shadow.camera.updateProjectionMatrix();
  function point(hex,intensity,distance,x,y,z){const l=new THREE.PointLight(hex,intensity,distance,1.6);l.position.set(x,y,z);root.add(l);return l;}
  // Studio Jewel-Box Lighting: rich violet overhead LED wash + cozy warm sofa/desk/bonsai pools + cyan hologram
  const ledLight=point('#c27eff',54,15,10.2,16.1,.75);
  point('#a662ff',24,12,10.2,15.6,-3.2);
  point('#ffd082',28,11,1.6,14.7,-3.0);point('#ffbe66',14,7,.45,13.3,1.9);
  point('#ffc474',18,9,14.8,14.6,2.2);
  point('#58ecff',26,10,-2.0,15.1,-1.5);point('#b870ff',16,7,15.0,14.2,-2.2);
  // Balanced Rooftop Greenhouse, Emerald Hydroponics & Cozy Balcony Lanterns (NO white blowout!)
  point('#ffca72',22,12,6.4,22.8,-.9);
  point('#b6ee86',15,10,5.8,4.9,1.2);point('#ffc470',11,8,2.2,4.8,1.2);
  point('#ffc26e',12,7,16.2,6.2,-.6);
  point('#ffbd62',7.5,6,-5.6,12.9,7.8);
  point('#ffbd62',7.5,7,17.5,11.9,11.2);
  point('#ffbd62',7.5,7,22.2,11.9,11.2);
  point('#9ce8cc',16,9,-18.5,4.2,2.5);
  // Emissive cores retain tasteful HDR luminance for clean bloom halos without clipping.
  amberGlow.color.multiplyScalar(1.55);cyanGlow.color.multiplyScalar(1.75);violetGlow.color.multiplyScalar(1.75);

  // Flush static colored batches. Geometry + material determines each draw call.
  for(const {geo,mat,items} of batches.values()){
    const mesh=new THREE.InstancedMesh(geo,mat,items.length);
    items.forEach((v,i)=>{mesh.setMatrixAt(i,v.matrix);mesh.setColorAt(i,v.color);});
    mesh.castShadow=mesh.receiveShadow=true;mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true;
    mesh.computeBoundingSphere();root.add(mesh);
  }
  const leafMat=trackMat(new THREE.MeshStandardMaterial({roughness:.95,flatShading:true}));
  const windVertex=`vec4 wp=instanceMatrix*vec4(transformed,1.0);
    float sway=sin(wp.x*1.3+wp.z*.8+uLeafTime*1.1)*(.025+uLeafGust*.045);
    transformed.x+=sway;transformed.z+=cos(wp.y+uLeafTime)*.022;`;
  function installWind(shader){
    shader.uniforms.uLeafTime=leafTime;shader.uniforms.uLeafGust=leafGust;
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nuniform float uLeafTime,uLeafGust;');
    shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n'+windVertex);
  }
  leafMat.onBeforeCompile=installWind;leafMat.customProgramCacheKey=()=> 'voxel-leaf-wind-v1';
  const leaves=new THREE.InstancedMesh(occGeoBox,leafMat,leafRecords.length);
  leafRecords.forEach((v,i)=>{leaves.setMatrixAt(i,v.matrix);leaves.setColorAt(i,v.color);});
  leaves.castShadow=leaves.receiveShadow=true;leaves.instanceMatrix.needsUpdate=true;leaves.instanceColor.needsUpdate=true;
  const leafDepth=trackMat(new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking}));leafDepth.onBeforeCompile=installWind;leafDepth.customProgramCacheKey=()=> 'voxel-leaf-depth-v1';leaves.customDepthMaterial=leafDepth;
  leaves.computeBoundingSphere();root.add(leaves);
  // Consolidate fixed mullions, lantern frames, city windows and solar frames; moving parts stay independent.
  const dynamic=new Set([printerHead,...skyBirds.map(b=>b.m)]);
  const fixed=new Map();
  for(const m of [...root.children])if(m.isMesh&&!m.isInstancedMesh&&m.geometry===occGeoBox&&!dynamic.has(m)){
    if(!fixed.has(m.material))fixed.set(m.material,[]);m.updateMatrix();fixed.get(m.material).push(m);
  }
  for(const [mat,items] of fixed){
    const mesh=new THREE.InstancedMesh(occGeoBox,mat,items.length);items.forEach((m,i)=>{mesh.setMatrixAt(i,m.matrix);root.remove(m);});
    mesh.castShadow=!mat.transparent&&!mat.isMeshBasicMaterial;mesh.receiveShadow=true;mesh.computeBoundingSphere();root.add(mesh);
  }
  console.info(`[Solarpunk] setup ${(performance.now()-startedAt).toFixed(1)} ms · ${leafRecords.length} leaf voxels · ${batches.size+fixed.size} static batches`);
  // Monsoon rain streaks (visible in theme 3)
  const rainGeo = trackGeo(new THREE.InstancedBufferGeometry());
  rainGeo.setAttribute('position', new THREE.Float32BufferAttribute([-0.014, 0, 0, 0.014, 0, 0, -0.014, 0.7, 0, 0.014, 0.7, 0], 3));
  rainGeo.setIndex([0, 1, 2, 2, 1, 3]);
  const rPos = [];
  for (let i = 0; i < 1600; i++) rPos.push(rand(-48, 28), rand(-10, 38), rand(-30, 24));
  rainGeo.setAttribute('aCenter', new THREE.InstancedBufferAttribute(new Float32Array(rPos), 3));
  rainGeo.instanceCount = 1600;
  const rainMat = trackMat(new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uAmount: { value: 0 } },
    transparent: true, depthWrite: false,
    vertexShader: 'attribute vec3 aCenter; uniform float uTime; void main(){ vec3 p = aCenter; p.y = mod(p.y - uTime * 16.0 + 1000.0, 48.0) - 10.0; p.x += p.y * 0.08; vec4 mv = modelViewMatrix * vec4(p, 1.0); mv.xy += position.xy; gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform float uAmount; void main(){ gl_FragColor = vec4(0.50, 0.76, 1.0, 0.28 * uAmount); }',
  }));
  const rainMesh = new THREE.Mesh(rainGeo, rainMat);
  rainMesh.frustumCulled = false;
  root.add(rainMesh);

  // ---------------- 7. THEMES, PIXEL MODES, VISTAS & INTERACTION ----------------
  const PALETTES = [
    { name: 'Moonlit Night',  top: '#050c24', bottom: '#1e3a64', fog: '#0d1a33', sun: '#8fb8ff', ambient: '#1a2a47', led: '#b870ff', sky: '#0a1a34', density: 0.0082, stars: 1.0,  rain: 0 },
    { name: 'Golden Sunset',  top: '#322042', bottom: '#e69468', fog: '#7d5860', sun: '#ffc988', ambient: '#4a363c', led: '#e086b8', sky: '#583f54', density: 0.0088, stars: 0.1,  rain: 0 },
    { name: 'Monsoon Neon',   top: '#060a1e', bottom: '#1b3552', fog: '#0e2036', sun: '#62a4d8', ambient: '#142b38', led: '#eb4dff', sky: '#0b2033', density: 0.0120, stars: 0.15, rain: 1 },
    { name: 'Misty Dawn',     top: '#50648e', bottom: '#e8bea8', fog: '#8392a8', sun: '#ffdcb4', ambient: '#445264', led: '#9aa0f5', sky: '#4e7288', density: 0.0135, stars: 0.0,  rain: 0 },
  ];

  let themeIdx = 0;

  let vistaIdx = 0;
  let transition = null;
  let pulse = 0;
  let lastScreen = -1;

  function triggerPulse() {
    pulse = 1.0;
    ctx.toast?.('Studio pulse · hologram scan / smoke / wind gust');
  }

  function handleKey(raw) {
    const k = String(raw).toLowerCase();
    if (['1', '2', '3', '4'].includes(k)) {
      themeIdx = Number(k) - 1;
      ctx.toast?.(`theme: ${PALETTES[themeIdx].name}`);
    } else if (k === '5') {
      pixelModeIdx = (pixelModeIdx + 1) % PIXEL_MODES.length;
      resizePixelTarget();
      ctx.toast?.(`render: ${PIXEL_MODES[pixelModeIdx].name}`);
    } else if (k === 'v') {
      vistaIdx = (vistaIdx + 1) % VISTAS.length;
      transition = { from: camera.position.clone(), target: controls.target.clone(), t: 0 };
      ctx.toast?.(`vista: ${VISTAS[vistaIdx].name}`);
    } else if (k === ' ' || k === 'space') {
      triggerPulse();
    }
  }
  ctx.onKey(handleKey);
  ctx.onEvent?.((name, payload) => {
    if (name === 'studio-pulse') triggerPulse();
    if (name === 'studio-theme' && Number.isInteger(payload?.theme)) handleKey(String(Math.max(1, Math.min(4, payload.theme))));
    if (name === 'pixel-mode' && Number.isInteger(payload?.mode)) {
      pixelModeIdx = ((payload.mode % 4) + 4) % 4; resizePixelTarget();
    }
    if (name === 'studio-vista') handleKey('v');
  });

  const tmpCol = new THREE.Color();
  const bufSize = new THREE.Vector2();
  const lerpCol = (col, hex, a) => col.lerp(tmpCol.set(hex), a);

  ctx.onTick(({ dt = 1 / 60, elapsed = 0, system } = {}) => {
    const d = Math.min(dt, 0.1);
    const p = PALETTES[themeIdx];
    const a = 1 - Math.exp(-d * 1.8);
    pulse = Math.max(0, pulse - d * 0.48);

    leafTime.value = elapsed;
    leafGust.value = pulse;
    updateRobots(elapsed, d, pulse);
    updateParticles(elapsed, pulse);
    lerpCol(ledLight.color, p.led, a);
    worldScene.fog.density = THREE.MathUtils.lerp(worldScene.fog.density, p.density, a);
    lerpCol(skyMat.uniforms.uTop.value, p.top, a);
    lerpCol(skyMat.uniforms.uBottom.value, p.bottom, a);
    lerpCol(worldScene.fog.color, p.fog, a);

    lerpCol(riverMat.uniforms.uSky.value, p.sky, a);
    lerpCol(riverMat.uniforms.uFogColor.value, p.fog, a);
    riverMat.uniforms.uTime.value = elapsed;
    waterUniforms.uTime.value = elapsed;

    lerpCol(violetGlow.color, p.led, a);
    lerpCol(dirLight.color, p.sun, a);
    // Sync celestial orb, cloud rims, distant mountain ridges & crepuscular canyon light rays with theme!
    const moonTargets = ['#d4ecff', '#ffce8a', '#9fc4e8', '#ffe0ba'];
    const cloudTargets = ['#243d6b', '#6d4b64', '#1b3552', '#6e7da4'];
    const rimTargets = ['#4f7ab8', '#f2a978', '#3c6e98', '#f5ccb0'];
    const ridgeNearTargets = ['#8eaad8', '#e8a898', '#6a98b8', '#c8c4dc'];
    lerpCol(moonMat.color, moonTargets[themeIdx], a);
    lerpCol(cloudMat.color, cloudTargets[themeIdx], a);
    lerpCol(cloudRimMat.color, rimTargets[themeIdx], a);
    if (ridgeMats[0]) lerpCol(ridgeMats[0].color, ridgeNearTargets[themeIdx], a);
    lerpCol(rayMat.uniforms.uColor.value, p.sun, a);
    rayMat.uniforms.uTime.value = elapsed;
    skyTrain.position.x = -52 + ((elapsed * 2.8) % 62);
    for (const b of skyBirds) {
      const ang = elapsed * b.spd + b.ph;
      b.m.position.set(b.cx + Math.cos(ang) * b.r, b.cy + Math.sin(ang * 2.1) * 0.8, b.cz + Math.sin(ang) * (b.r * 0.55));
      b.m.rotation.z = Math.sin(elapsed * 9.0 + b.ph) * 0.35;
    }

    starMat.uniforms.uTime.value = elapsed;
    starMat.uniforms.uFade.value = THREE.MathUtils.lerp(starMat.uniforms.uFade.value, p.stars, a);
    rainMat.uniforms.uTime.value = elapsed;
    rainMat.uniforms.uAmount.value = THREE.MathUtils.lerp(rainMat.uniforms.uAmount.value, p.rain, a);
    rainMesh.visible = rainMat.uniforms.uAmount.value > 0.005;

    turbines.forEach((hub, i) => { hub.rotation.z += d * (0.48 + i * 0.08) * (1 + pulse * 2.2); });
    clouds.forEach((cg, i) => { cg.position.x += Math.sin(elapsed * 0.025 + i) * d * 0.05; });
    holoMat.uniforms.uTime.value = elapsed;
    holoMat.uniforms.uPulse.value = pulse;
    printerHead.position.x = 15.0 + Math.sin(elapsed * 1.8) * 0.48;
    printerHead.position.z = -2.2 + Math.cos(elapsed * 2.4) * 0.34;

    if (elapsed - lastScreen > 0.25) {
      lastScreen = elapsed;
      const metrics = system || ctx.system || {};
      const norm = (v, fb) => (Number.isFinite(v) ? THREE.MathUtils.clamp(v > 1 ? v / 100 : v, 0, 1) : fb);
      const cpu = norm(metrics.cpu_load, 0.35);
      const mem = norm(metrics.mem_percent, 0.55);
      screenTextures.forEach((tex, idx) => {
        drawMonitor(tex.image.getContext('2d'), 512, 288, elapsed, cpu, mem, idx === 0);
        tex.needsUpdate = true;
      });
    }

    if (transition) {
      transition.t += d;
      const t = Math.min(1, transition.t / 2.6);
      const ease = t * t * (3 - 2 * t);
      camera.position.lerpVectors(transition.from, VISTAS[vistaIdx].p, ease);
      controls.target.lerpVectors(transition.target, VISTAS[vistaIdx].t, ease);
      controls.update();
      if (t >= 1) transition = null;
    }
  });

  return () => {
    scene.remove(pixelQuad);
    pixelTarget.dispose();
    worldScene.clear();
    dirLight.shadow.map?.dispose();
    renderer.shadowMap.enabled = savedRenderer.shadows;
    renderer.shadowMap.type = savedRenderer.shadowType;
    renderer.toneMappingExposure = savedRenderer.exposure;
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
    textures.forEach((t) => t.dispose());
  };
}
