import * as THREE from 'three';

// OVERGROWN MECH BAY — HD-2D pixel-art 3D explorable live wallpaper for Wallrus (Three.js r170).
// An abandoned railway mech maintenance bay reclaimed by misty forest, dappled sunbeams, and vines.
export const meta = {
  title: 'Overgrown Mech Bay',
  category: 'Nature & Landscape',
  description: 'Terminal 07 is still listening. An overgrown railway mech hangar bathed in dappled afternoon sunbeams, with a lone rail-scout technician running diagnostics on a moss-draped heavy mech.',
  controls: [
    { key: '1', label: 'Sunlit Overgrowth' },
    { key: '2', label: 'Golden Dusk' },
    { key: '3', label: 'Midnight Diagnostics' },
    { key: '4', label: 'Misty Morning' },
    { key: '5', label: 'Pixel Res' },
    { key: 'V', label: 'Tour 5 Vistas' },
    { key: 'Space', label: 'Mech Boot Cycle' },
  ],
};

export function setup(ctx) {
  const { renderer, camera, controls } = ctx;
  const worldScene = new THREE.Scene();
  worldScene.background = new THREE.Color('#354f41');
  worldScene.fog = new THREE.FogExp2('#354f41', 0.015);

  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.13;
  ctx.enableBloom({ threshold: 0.80, strength: 0.35, radius: 0.46 });

  const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
  const TAU = Math.PI * 2;
  let seed = 717031;
  const rnd = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const range = (a, b) => a + (b - a) * rnd();
  const clamp = THREE.MathUtils.clamp;
  const wind = { time: { value: 0 }, gust: { value: 0 } };
  let clock = 0, bootStart = -100, theme = 0, resolution = 0, vista = 0, transition = null;

  const vistas = [
    ['Hangar Isometric', V(-9.6, 9.5, 15.6), V(0.05, 3.35, 0.35)],
    ['Operator & Mech Awaken', V(2.95, 2.75, 6.45), V(-0.85, 3.65, -0.55)],
    ['Trackside Low', V(-7.2, 1.45, 9.0), V(0.1, 3.25, 0.2)],
    ['Catwalk Overlook', V(4.5, 6.85, -2.7), V(-1.4, 3.2, 1.4)],
    ['Forest Yard Wide', V(-23.0, 14.8, 25.5), V(0.8, 2.8, -0.8)],
  ];
  camera.fov = 33;
  camera.near = 0.1;
  camera.far = 680;
  camera.position.copy(vistas[0][1]);
  controls.target.copy(vistas[0][2]);
  camera.updateProjectionMatrix();
  controls.update();

  // Nearest-filtered pixel-art procedural textures
  function canvasTexture(w, h, paint, repeatX = 1, repeatY = 1) {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const g = canvas.getContext('2d');
    g.imageSmoothingEnabled = false;
    paint?.(g, w, h);
    const texture = new THREE.CanvasTexture(canvas);
    texture.minFilter = texture.magFilter = THREE.NearestFilter;
    texture.generateMipmaps = false;
    texture.colorSpace = THREE.SRGBColorSpace;
    if (repeatX > 1 || repeatY > 1) {
      texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
      texture.repeat.set(repeatX, repeatY);
    }
    return { texture, canvas, g };
  }

  function surface(base, flecks, mode = 'metal', rx = 1, ry = 1) {
    return canvasTexture(64, 64, (g, w, h) => {
      g.fillStyle = base;
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 620; i++) {
        g.fillStyle = flecks[(rnd() * flecks.length) | 0];
        g.globalAlpha = range(0.18, 0.76);
        g.fillRect(
          (rnd() * w) | 0,
          (rnd() * h) | 0,
          range(1, mode === 'wood' ? 3 : 4) | 0,
          mode === 'wood' ? range(3, 14) | 0 : range(1, 4) | 0,
        );
      }
      g.globalAlpha = 1;
      if (mode === 'corrugated') {
        for (let x = 0; x < w; x += 8) {
          g.fillStyle = '#182b25';
          g.fillRect(x, 0, 2, h);
          g.fillStyle = '#738d7e';
          g.globalAlpha = 0.28;
          g.fillRect(x + 2, 0, 2, h);
          g.globalAlpha = 1;
        }
      }
      if (mode === 'concrete') {
        g.strokeStyle = '#485042';
        g.lineWidth = 1;
        for (let j = 0; j < 5; j++) {
          g.beginPath();
          g.moveTo(rnd() * w, rnd() * h);
          for (let k = 0; k < 4; k++) g.lineTo(rnd() * w, rnd() * h);
          g.stroke();
        }
        g.fillStyle = 'rgba(56, 80, 48, 0.35)';
        for (let j = 0; j < 18; j++) g.fillRect((rnd() * w) | 0, (rnd() * h) | 0, range(3, 10) | 0, range(3, 10) | 0);
      }
      if (mode === 'armor') {
        g.strokeStyle = 'rgba(26, 38, 32, 0.48)';
        g.strokeRect(2, 2, w - 4, h - 4);
        g.fillStyle = 'rgba(255, 252, 232, 0.22)';
        g.fillRect(3, 3, w - 6, 2);
        // Subtle weathered rain grime streaks & bolts
        g.fillStyle = 'rgba(34, 48, 38, 0.22)';
        for (let j = 0; j < 10; j++) {
          const sx = (rnd() * (w - 8) + 4) | 0;
          g.fillRect(sx, 4, 2, range(8, 28) | 0);
        }
        for (let j = 0; j < 8; j++) {
          g.fillStyle = '#2a3830';
          g.fillRect(4 + j * 8, 5, 2, 2);
          g.fillRect(4 + j * 8, h - 7, 2, 2);
        }
      }
    }, rx, ry).texture;
  }

  // Dedicated crisp pixel textures
  const steelTex = surface('#849286', ['#4b5a50', '#bcc5b3', '#736048', '#a1ad9c'], 'armor');
  const whiteArmorTex = surface('#e2e6d1', ['#bfc6b1', '#f6f7e4', '#85957d', '#afb79f'], 'armor');
  const hazardTex = canvasTexture(64, 16, (g, w, h) => {
    g.fillStyle = '#d49d3a';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#222b26';
    for (let x = -16; x < w + 16; x += 14) {
      g.beginPath();
      g.moveTo(x, h); g.lineTo(x + 7, h); g.lineTo(x + 15, 0); g.lineTo(x + 8, 0);
      g.closePath(); g.fill();
    }
    // Weathered chipped specks
    for (let i = 0; i < 60; i++) {
      g.fillStyle = i % 2 ? 'rgba(95,90,72,0.5)' : 'rgba(220,210,175,0.35)';
      g.fillRect((rnd() * w) | 0, (rnd() * h) | 0, 2, 2);
    }
  }).texture;
  const beigePlasticTex = canvasTexture(64, 64, (g, w, h) => {
    g.fillStyle = '#e9e4c9';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 230; i++) {
      g.fillStyle = ['#d6d0b0', '#f3efd8', '#c6bfa0', '#b7b496'][(rnd() * 4) | 0];
      g.globalAlpha = range(0.15, 0.40);
      g.fillRect((rnd() * w) | 0, (rnd() * h) | 0, range(1, 3) | 0, range(1, 3) | 0);
    }
    g.globalAlpha = 1;
    g.strokeStyle = 'rgba(110, 104, 82, 0.36)';
    g.strokeRect(2, 2, w - 4, h - 4);
    g.fillStyle = 'rgba(255, 253, 240, 0.36)';
    g.fillRect(3, 3, w - 6, 2);
  }).texture;
  const fabricTex = surface('#d6ccb0', ['#bfb495', '#e8e0c7', '#9c9278', '#b8ab8b'], 'metal');
  const rustTex = surface('#7d543b', ['#a86b43', '#3e2d22', '#c48753', '#4d5f47']);
  const concreteTex = surface('#7d8372', ['#929885', '#afb49d', '#545f4b', '#444d3e'], 'concrete', 2, 2);
  const forestFloorTex = surface('#344530', ['#243322', '#475939', '#564d36', '#2c3d29'], 'concrete', 28, 28);
  const wallTex = surface('#3b5349', ['#5b7365', '#21342c', '#74563f', '#4e6958'], 'corrugated', 2, 2);
  const woodTex = surface('#584a37', ['#856f53', '#2e2b21', '#998261'], 'wood');
  const mossTex = surface('#49633a', ['#849752', '#28422b', '#a8b065']);

  function mat(color, map = null, metalness = 0.05, roughness = 0.85, flatShading = true) {
    return new THREE.MeshStandardMaterial({ color, map, metalness, roughness, flatShading });
  }

  const m = {
    armor: mat('#95a89c', steelTex, 0.40, 0.70),
    white: mat('#eff1dd', whiteArmorTex, 0.16, 0.62),
    hazard: mat('#f0d8a8', hazardTex, 0.25, 0.72, false),
    dark: mat('#304239', steelTex, 0.54, 0.66),
    rust: mat('#b67e54', rustTex, 0.55, 0.76),
    steel: mat('#9ba89e', null, 0.80, 0.34),
    brass: mat('#c99d55', null, 0.78, 0.36),
    rubber: mat('#1c2621', null, 0.12, 0.90),
    concrete: mat('#b5b69b', concreteTex, 0.04, 0.92, false),
    wall: mat('#8ea696', wallTex, 0.28, 0.84, false),
    wood: mat('#b49d7a', woodTex, 0.04, 0.90),
    moss: mat('#88a363', mossTex, 0.02, 0.94),
    beige: mat('#efe9ce', beigePlasticTex, 0.08, 0.66, false),
    beigeDark: mat('#d0caa9', beigePlasticTex, 0.10, 0.75, false),
    black: mat('#0b1c16', null, 0.1, 0.65),
    skin: mat('#e4bd96', null, 0.0, 0.80, false),
    jacket: mat('#dcd2b4', fabricTex, 0.02, 0.88, false),
    jacketTrim: mat('#495948', fabricTex, 0.04, 0.90, false),
    shirtUnder: mat('#f2efe2', null, 0.0, 0.85, false),
    pants: mat('#36434d', fabricTex, 0.04, 0.90, false),
    pantsPatch: mat('#29333b', null, 0.04, 0.92, false),
    boots: mat('#4b3526', woodTex, 0.08, 0.82),
    hair: mat('#2b211b', null, 0.0, 0.94, false),
    pack: mat('#6a6e4c', fabricTex, 0.02, 0.92, false),
    leather: mat('#7d4e32', woodTex, 0.04, 0.84, false),
    gun: mat('#2e3c37', null, 0.80, 0.38),
    gunWood: mat('#c96432', woodTex, 0.06, 0.66),
  };

  const emission = (color, power) => new THREE.MeshStandardMaterial({
    color, emissive: color, emissiveIntensity: power, roughness: 0.30,
  });
  m.green = emission('#6effa2', 4.3);
  m.red = emission('#ff5c38', 2.8);
  m.amber = emission('#ffbc5c', 3.1);
  m.warmLamp = emission('#ffd98a', 4.5);

  const cube = new THREE.BoxGeometry(1, 1, 1);
  const sphere = new THREE.IcosahedronGeometry(1, 0);
  const smoothSphere = new THREE.SphereGeometry(1, 10, 8);
  const cylinder = new THREE.CylinderGeometry(1, 1, 1, 8);

  function mesh(geo, material, pos, scale, parent = worldScene, rot = null, shadows = true) {
    const o = new THREE.Mesh(geo, material);
    o.position.set(...pos);
    o.scale.set(...scale);
    if (rot) o.rotation.set(...rot);
    o.castShadow = shadows;
    o.receiveShadow = true;
    parent.add(o);
    return o;
  }
  const box = (material, p, s, parent = worldScene, r = null, shadows = true) =>
    mesh(cube, material, p, s, parent, r, shadows);

  function rod(a, b, r, material, parent = worldScene, r2 = r) {
    const A = V(...a), B = V(...b), delta = B.clone().sub(A);
    const geo = r2 === r ? cylinder : new THREE.CylinderGeometry(r2 / r, 1, 1, 8);
    const o = mesh(geo, material, A.clone().add(B).multiplyScalar(0.5).toArray(), [r, delta.length(), r], parent);
    o.quaternion.setFromUnitVectors(V(0, 1, 0), delta.normalize());
    return o;
  }

  function cable(points, r = 0.075, material = m.rubber, parent = worldScene) {
    const path = new THREE.CatmullRomCurve3(points.map(p => V(...p)));
    return mesh(new THREE.TubeGeometry(path, 28, r, 6, false), material, [0, 0, 0], [1, 1, 1], parent);
  }

  function group(p, parent = worldScene) {
    const g = new THREE.Group();
    g.position.set(...p);
    parent.add(g);
    return g;
  }

  const dummy = new THREE.Object3D();
  function instances(geometry, material, count, place, castShadow = true) {
    const o = new THREE.InstancedMesh(geometry, material, count);
    for (let i = 0; i < count; i++) {
      dummy.position.set(0, 0, 0);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      const color = place(dummy, i);
      dummy.updateMatrix();
      o.setMatrixAt(i, dummy.matrix);
      if (color) o.setColorAt(i, color);
    }
    o.instanceMatrix.needsUpdate = true;
    if (o.instanceColor) o.instanceColor.needsUpdate = true;
    o.castShadow = castShadow;
    o.receiveShadow = true;
    worldScene.add(o);
    return o;
  }

  function applyWind(material, amp = 0.14) {
    material.onBeforeCompile = shader => {
      shader.uniforms.uTime = wind.time;
      shader.uniforms.uGust = wind.gust;
      shader.uniforms.uAmp = { value: amp };
      shader.vertexShader = 'uniform float uTime; uniform float uGust; uniform float uAmp;\n' + shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        vec3 wRoot = vec3(0.0);
        #ifdef USE_INSTANCING
          wRoot = instanceMatrix[3].xyz;
        #endif
        float wFlex = clamp(position.y, 0.0, 1.5);
        float wSway = sin(uTime * 1.55 + wRoot.x * 0.42 + wRoot.z * 0.35) + 0.35 * sin(uTime * 2.9 + wRoot.z * 1.1);
        transformed.x += wSway * wFlex * uAmp * (1.0 + uGust * 2.2);
        transformed.z += cos(uTime * 1.15 + wRoot.x * 0.48) * wFlex * uAmp * 0.45;`);
    };
    material.customProgramCacheKey = () => 'wallrus-wind-foliage';
  }

  // ATMOSPHERIC SKY DOME (smooth vertical gradient for 360° vistas!)
  const skyUniforms = {
    uTop: { value: new THREE.Color('#253d34') },
    uHorizon: { value: new THREE.Color('#5a7a64') },
  };
  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(320, 24, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyUniforms,
      vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `uniform vec3 uTop; uniform vec3 uHorizon; varying vec3 vDir;
        void main(){
          float h = clamp(vDir.y * 1.6 + 0.15, 0.0, 1.0);
          gl_FragColor = vec4(mix(uHorizon, uTop, pow(h, 0.72)), 1.0);
        }`,
    }),
  );
  worldScene.add(skyDome);

  // LIGHTING: Rich warm afternoon sunbeams + emerald-forest bounce + warm amber work-lamp triad!
  const hemi = new THREE.HemisphereLight('#9bc4aa', '#1f3026', 1.25);
  worldScene.add(hemi);

  const sun = new THREE.DirectionalLight('#fff1ca', 3.75);
  sun.position.set(13.5, 19.5, 13.0);
  sun.target.position.set(-1.2, 2.8, -0.8);
  worldScene.add(sun, sun.target);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 2, far: 62 });
  sun.shadow.bias = -0.0003;
  sun.shadow.normalBias = 0.032;
  sun.shadow.camera.updateProjectionMatrix();

  const rimLight = new THREE.DirectionalLight('#8ec2a5', 0.85);
  rimLight.position.set(14, 9, -14);
  worldScene.add(rimLight);

  function addLight(color, power, distance, pos) {
    const l = new THREE.PointLight(color, power, distance, 1.7);
    l.position.set(...pos);
    worldScene.add(l);
    return l;
  }
  const crtLight = addLight('#66ffb8', 3.4, 3.6, [0.55, 2.25, 3.05]);
  const visorLight = addLight('#5dff94', 6.4, 6.2, [-1.55, 5.95, -0.7]);
  const coreLight = addLight('#ff6a3d', 2.4, 4.4, [-1.5, 3.25, -0.45]);
  const workLampLight = addLight('#ffbe64', 4.2, 6.8, [-4.35, 3.45, 1.85]); // Warm amber work-lamp glow on workbench & junction!
  const signalLight = addLight('#ff9b3d', 2.6, 5.5, [7.9, 4.8, 3.9]); // Blinking railway signal lantern!
  const sunBounce = addLight('#f7e7b2', 3.8, 13.0, [2.8, 3.2, 3.5]);

  // 360° UNDULATING MOSSY FOREST TERRAIN
  function terrainH(x, z) {
    const yardDist = Math.max(Math.hypot(x * 0.72, z * 0.72) - 16, 0);
    const rail1 = Math.abs(z - 5.95);
    const rail2 = Math.abs(x - 10.5);
    const railClear = Math.min(clamp((rail1 - 3.2) / 5.0, 0, 1), clamp((rail2 - 3.6) / 6.0, 0, 1));
    const blend = clamp(yardDist / 26, 0, 1) * railClear;
    const h =
      Math.sin(x * 0.032 + 0.6) * Math.cos(z * 0.028 - 0.3) * 6.5 +
      Math.sin(x * 0.075 - z * 0.06) * 2.4 +
      Math.cos(x * 0.018 + z * 0.021) * 9.5;
    return -0.22 + blend * (Math.max(0, h + 5.5) + yardDist * 0.075);
  }
  const terrainGeo = new THREE.PlaneGeometry(420, 420, 84, 84);
  terrainGeo.rotateX(-Math.PI / 2);
  const tPos = terrainGeo.attributes.position;
  const tCols = new Float32Array(tPos.count * 3);
  const tmpCol = new THREE.Color();
  for (let i = 0; i < tPos.count; i++) {
    const x = tPos.getX(i), z = tPos.getZ(i);
    const y = terrainH(x, z);
    tPos.setY(i, y);
    const n = 0.5 + 0.5 * Math.sin(x * 0.13 + z * 0.11);
    tmpCol.setHSL(0.26 + n * 0.05, 0.26, clamp(0.16 + y * 0.005 + n * 0.045, 0.13, 0.26));
    tCols[i * 3] = tmpCol.r;
    tCols[i * 3 + 1] = tmpCol.g;
    tCols[i * 3 + 2] = tmpCol.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(tCols, 3));
  terrainGeo.computeVertexNormals();
  const terrainMat = new THREE.MeshStandardMaterial({
    map: forestFloorTex, vertexColors: true, roughness: 0.96, metalness: 0.0, flatShading: true,
  });
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  worldScene.add(terrainMesh);

  // CONCRETE HANGAR PLATFORM SLAB, BEVELED CURB, HAZARD STRIP & STORM GRATING
  box(m.concrete, [-0.5, -0.02, -0.5], [12.4, 0.34, 10.6]);
  box(m.beigeDark, [-0.5, 0.15, 4.78], [12.5, 0.14, 0.34]);
  // Subtle weathered yellow-black safety paint line along front slab edge
  box(m.hazard, [-0.5, 0.165, 4.52], [11.6, 0.015, 0.14], worldScene, null, false);
  for (let x = -5; x <= 5; x += 2.0) box(m.dark, [x, 0.153, -0.5], [0.025, 0.01, 10.3], worldScene, null, false);
  for (let z = -4.5; z <= 3.5; z += 2.0) box(m.dark, [-0.5, 0.153, z], [12.1, 0.01, 0.025], worldScene, null, false);
  for (let i = 0; i < 11; i++) box(m.dark, [0.15 + i * 0.13, 0.17, 4.35], [0.06, 0.04, 0.52]);
  // Reflective rainwater & oil puddles inside bay
  const oilMat = mat('#1d3028', null, 0.45, 0.16, false);
  instances(new THREE.CircleGeometry(1, 12), oilMat, 16, d => {
    d.position.set(range(-4.5, 3.2), 0.157, range(-4.5, 2.4));
    d.rotation.x = -Math.PI / 2;
    d.scale.set(range(0.25, 1.05), range(0.18, 0.65), 1);
  }, false);

  // RAILWAY TRACKS + ABANDONED MOSSY MAINTENANCE FLATCAR + BLINKING RAILWAY SIGNAL POST!
  const ballastMat = mat('#727868', null, 0.05, 0.96);
  // Foreground track (along X at z = 5.95)
  box(ballastMat, [0, -0.04, 5.95], [320, 0.22, 2.8], worldScene, null, false);
  instances(cube, m.wood, 260, (d, i) => {
    d.position.set((i - 130) * 0.96, 0.09, 5.95);
    d.scale.set(0.24, 0.16, 2.45);
    d.rotation.y = range(-0.018, 0.018);
  });
  for (const dz of [-0.72, 0.72]) {
    box(m.rust, [0, 0.21, 5.95 + dz], [320, 0.16, 0.11]);
    box(m.steel, [0, 0.31, 5.95 + dz], [320, 0.065, 0.095]);
  }
  instances(cube, m.rust, 520, (d, i) => {
    d.position.set((Math.floor(i / 2) - 130) * 0.96, 0.19, 5.95 + (i % 2 ? 0.72 : -0.72));
    d.scale.set(0.34, 0.045, 0.28);
  }, false);

  // Secondary misty forest track (along Z at x = 10.5)
  box(ballastMat, [10.5, -0.05, -18], [2.9, 0.20, 260], worldScene, null, false);
  instances(cube, m.wood, 200, (d, i) => {
    d.position.set(10.5, 0.07, (i - 115) * 1.02);
    d.scale.set(2.4, 0.14, 0.24);
    d.rotation.y = range(-0.02, 0.02);
  }, false);
  for (const dx of [-0.72, 0.72]) {
    box(m.rust, [10.5 + dx, 0.19, -18], [0.11, 0.15, 260], worldScene, null, false);
    box(m.steel, [10.5 + dx, 0.28, -18], [0.09, 0.06, 260], worldScene, null, false);
  }
  // Rusted diamond rail crossing plate at (10.5, 5.95)
  box(m.dark, [10.5, 0.21, 5.95], [2.2, 0.08, 2.2], worldScene, null, false);

  // Abandoned moss-covered railway flatcar resting in the mist on the secondary line!
  const flatcar = group([10.5, 0.34, -13.5]);
  box(m.rust, [0, 0.55, 0], [2.25, 0.28, 7.6], flatcar);
  box(m.wood, [0, 0.72, 0], [2.15, 0.10, 7.4], flatcar);
  for (const z of [-2.8, 2.8]) {
    for (const x of [-0.74, 0.74]) {
      mesh(cylinder, m.dark, [x, 0.24, z], [0.30, 0.14, 0.30], flatcar, [0, 0, Math.PI / 2]);
    }
    box(m.dark, [0, 0.28, z], [1.9, 0.26, 0.85], flatcar);
  }
  // Weathered supply crate & tarp on the flatcar
  box(m.armor, [0.15, 1.32, -1.2], [1.45, 1.15, 2.2], flatcar, [0, 0.08, 0]);
  box(m.moss, [0.15, 1.92, -1.2], [1.35, 0.16, 1.9], flatcar);
  box(m.rust, [-0.35, 1.15, 1.6], [0.85, 0.82, 1.1], flatcar, [0, -0.18, 0]);

  // Rusted Railway Signal Post with softly pulsing amber lantern right at the yard corner!
  const signalPost = group([7.9, 0.15, 3.9]);
  rod([0, 0, 0], [0, 5.2, 0], 0.085, m.rust, signalPost);
  box(m.dark, [0, 0.12, 0], [0.55, 0.24, 0.55], signalPost);
  box(m.dark, [-0.12, 4.65, 0], [0.38, 0.88, 0.38], signalPost);
  const signalBeacon = mesh(smoothSphere, m.amber, [-0.28, 4.82, 0.14], [0.11, 0.11, 0.08], signalPost, null, false);
  box(m.dark, [-0.28, 4.94, 0.20], [0.22, 0.05, 0.22], signalPost);
  box(m.hazard, [0.24, 3.65, 0], [0.56, 0.18, 0.06], signalPost, [0, 0, -0.25]);
  for (let y = 0.5; y < 4.5; y += 0.45) box(m.rust, [0.16, y, 0], [0.22, 0.03, 0.03], signalPost);

  // Rusted chain-link fence & concrete posts lining the misty secondary track corridor
  const fencePts = [];
  for (let z = -55; z < 3.6; z += 0.52) {
    fencePts.push(8.1, 0.1, z, 8.1, 2.4, z + 1.35, 8.1, 2.4, z, 8.1, 0.1, z + 1.35);
  }
  const fenceGeo = new THREE.BufferGeometry();
  fenceGeo.setAttribute('position', new THREE.Float32BufferAttribute(fencePts, 3));
  worldScene.add(new THREE.LineSegments(fenceGeo, new THREE.LineBasicMaterial({
    color: '#737d6b', transparent: true, opacity: 0.42,
  })));
  for (let z = -52; z <= 3; z += 4.5) rod([8.1, 0, z], [8.1, 2.55, z], 0.05, m.rust);
  rod([8.1, 2.45, -54], [8.1, 2.45, 3.5], 0.03, m.rust);

  instances(sphere, ballastMat, 2200, d => {
    d.position.set(range(-38, 38), range(0.05, 0.13), 5.95 + range(-1.45, 1.45));
    d.scale.set(range(0.04, 0.14), range(0.03, 0.08), range(0.04, 0.14));
    d.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3);
    return new THREE.Color().setHSL(0.18, 0.08, range(0.24, 0.44));
  }, false);

  // =========================================================================
  // TALL OPEN-LATTICE INDUSTRIAL STEEL HANGAR BAY + HANGING WORK LAMP + CRANE
  // =========================================================================
  function iBeam(x, y, z, h) {
    box(m.rust, [x, y + h / 2, z], [0.22, h, 0.48]);
    box(m.rust, [x - 0.18, y + h / 2, z], [0.10, h, 0.58]);
    box(m.rust, [x + 0.18, y + h / 2, z], [0.10, h, 0.58]);
    box(m.rust, [x, y + 0.09, z], [0.78, 0.18, 0.78]);
  }
  for (const z of [-5.4, -0.5, 4.1]) iBeam(-5.85, 0.15, z, 11.2);
  for (const z of [-5.4, -1.2, 2.6]) iBeam(4.85, 0.15, z, 11.2);
  for (const z of [-5.4, -1.2, 2.6]) iBeam(7.6, 0.15, z, 11.2);

  // Corrugated dark teal-slate back & left walls + 360° exterior structural detailing
  box(m.wall, [-0.5, 5.6, -5.65], [11.2, 11.0, 0.2]);
  box(m.wall, [-6.12, 5.4, -0.6], [0.18, 10.6, 9.8]);
  for (let x = -5.4; x <= 4.5; x += 1.65) box(m.rust, [x, 5.6, -5.48], [0.08, 10.8, 0.12]);
  for (let z = -4.6; z <= 3.6; z += 1.55) {
    box(m.rust, [-5.96, 5.4, z], [0.10, 10.2, 0.08]);
    box(m.rust, [-6.26, 5.4, z], [0.10, 10.2, 0.10]);
  }
  for (const y of [2.4, 5.6, 8.6]) {
    box(m.rust, [-6.28, y, -0.6], [0.14, 0.18, 9.8]);
    box(m.rust, [-0.5, y, -5.80], [11.2, 0.18, 0.14]);
  }
  box(m.armor, [-6.45, 7.2, -1.8], [0.55, 1.35, 1.85]);
  for (let i = 0; i < 6; i++) box(m.dark, [-6.74, 6.72 + i * 0.19, -1.8], [0.04, 0.07, 1.55]);
  rod([-6.42, 0.2, 1.5], [-6.42, 9.5, 1.5], 0.09, m.rust);
  rod([-6.42, 0.2, 1.9], [-6.42, 8.2, 1.9], 0.06, m.steel);
  rod([-5.75, 0.4, 3.7], [-5.75, 9.6, 3.7], 0.06, m.steel);
  rod([-5.6, 0.4, 3.45], [-5.6, 8.8, 3.45], 0.045, m.rust);

  // Open right-side rusted steel X-bracing lattice
  for (const [z0, z1] of [[-5.4, -1.2], [-1.2, 2.6]]) {
    for (const y0 of [1.2, 5.6]) {
      rod([4.85, y0, z0], [4.85, y0 + 4.2, z1], 0.055, m.rust);
      rod([4.85, y0 + 4.2, z0], [4.85, y0, z1], 0.055, m.rust);
      box(m.rust, [4.85, y0, (z0 + z1) * 0.5], [0.18, 0.18, Math.abs(z1 - z0)]);
    }
  }
  for (const z of [-5.4, -1.2, 2.6, 4.1]) {
    const xEnd = z < 3.5 ? 7.8 : 4.9;
    const len = xEnd + 6.0;
    const cx = (-6.0 + xEnd) * 0.5;
    box(m.rust, [cx, 11.0, z], [len, 0.42, 0.28]);
    box(m.rust, [cx, 10.1, z], [len, 0.12, 0.16]);
    for (let x = -5.8; x < xEnd - 1.4; x += 1.8) {
      rod([x, 10.85, z], [x + 0.9, 10.15, z], 0.055, m.rust);
      rod([x + 0.9, 10.15, z], [x + 1.8, 10.85, z], 0.055, m.rust);
    }
  }
  for (const x of [-5.4, -3.2, -0.5, 2.2, 4.85, 7.6]) box(m.rust, [x, 11.2, -0.8], [0.16, 0.22, 10.2]);
  box(m.wall, [-4.3, 11.35, -3.5], [3.6, 0.12, 4.4]);

  // Hanging caged warm amber work-lamp above the left worktable (casts gorgeous golden warmth!)
  const workLamp = group([-4.45, 5.8, 1.95]);
  rod([0, 0, 0], [0, -2.05, 0], 0.022, m.rubber, workLamp);
  mesh(new THREE.ConeGeometry(0.28, 0.22, 8), m.rust, [0, -2.12, 0], [1, 1, 1], workLamp);
  mesh(smoothSphere, m.warmLamp, [0, -2.26, 0], [0.11, 0.13, 0.11], workLamp, null, false);

  // Elevated rusted steel catwalk balcony + toolbox & cable reel
  const catwalk = group([3.65, 5.15, -1.4]);
  box(m.dark, [0, 0, 0], [1.95, 0.16, 7.2]);
  for (let z = -3.4; z <= 3.4; z += 0.68) {
    box(m.rust, [-0.92, 0.58, z], [0.055, 1.15, 0.055], catwalk);
    box(m.rust, [0, 0.09, z], [1.85, 0.04, 0.05], catwalk);
  }
  rod([-0.92, 1.15, -3.5], [-0.92, 1.15, 3.5], 0.045, m.rust, catwalk);
  rod([-0.92, 0.62, -3.5], [-0.92, 0.62, 3.5], 0.035, m.rust, catwalk);
  // Catwalk red metal toolbox & coiled cable spool
  box(m.rust, [-0.25, 0.26, 1.85], [0.55, 0.34, 0.34], catwalk, [0, 0.3, 0]);
  mesh(cylinder, m.wood, [0.15, 0.42, -1.6], [0.42, 0.10, 0.42], catwalk, [0, 0, Math.PI / 2]);
  mesh(cylinder, m.rubber, [0.15, 0.42, -1.6], [0.30, 0.38, 0.30], catwalk, [0, 0, Math.PI / 2]);
  for (const z of [2.1, 2.65]) rod([4.5, 0.2, z], [4.5, 5.2, z], 0.045, m.rust);
  for (let y = 0.55; y < 5.0; y += 0.42) rod([4.5, y, 2.1], [4.5, y, 2.65], 0.03, m.rust);

  // Overhead bridge crane + hazard-striped pulley block & dangling chains
  box(m.rust, [0.9, 9.75, -1.2], [13.5, 0.48, 0.45]);
  const hoistX = 6.1, hoistZ = -1.2;
  box(m.dark, [hoistX, 9.35, hoistZ], [1.1, 0.42, 0.85]);
  mesh(cylinder, m.rust, [hoistX, 9.02, hoistZ], [0.24, 0.72, 0.24], worldScene, [0, 0, Math.PI / 2]);
  const hook = group([hoistX, 9.0, hoistZ]);
  const ringGeo = new THREE.TorusGeometry(0.075, 0.018, 4, 8);
  for (let i = 0; i < 18; i++) {
    for (const x of [-0.15, 0.15]) {
      mesh(ringGeo, m.rust, [x, -0.22 - i * 0.135, 0], [1, 1.25, 1], hook, [0, i % 2 ? Math.PI / 2 : 0, 0]);
    }
  }
  box(m.hazard, [0, -2.75, 0], [0.56, 0.58, 0.30], hook);
  cable([[0, -3.02, 0], [0, -3.34, 0], [0.24, -3.46, 0], [0.38, -3.26, 0], [0.28, -3.14, 0]], 0.085, m.rust, hook);

  // =========================================================================
  // HERO #1: STRATOSPHERE HEAVY INDUSTRIAL MECH (UNIT-07)
  // =========================================================================
  const mech = group([-2.05, 0.16, -1.65]);
  mech.rotation.y = 0.42;
  mech.scale.setScalar(1.16);

  for (const side of [-1, 1]) {
    const x = side * 0.92;
    box(m.dark, [x, 0.26, 0.55], [1.34, 0.44, 1.88], mech);
    box(m.armor, [x, 0.56, 0.14], [1.02, 0.54, 1.44], mech, [0.12, 0, 0]);
    rod([x, 0.65, -0.1], [x * 1.12, 2.25, -0.78], 0.30, m.dark, mech);
    box(m.white, [x * 1.1, 1.56, -0.42], [0.88, 1.62, 0.92], mech, [-0.36, 0, side * 0.06]);
    // Knee joint guard & steel hydraulic cylinder
    mesh(cylinder, m.steel, [x * 1.12, 2.35, -0.62], [0.42, 1.02, 0.42], mech, [0, 0, Math.PI / 2]);
    box(m.hazard, [x * 1.1, 2.35, -0.05], [0.56, 0.22, 0.14], mech, [-0.2, 0, 0]);
    rod([x * 1.12, 2.45, -0.62], [x * 0.82, 3.45, 0.06], 0.36, m.dark, mech);
    box(m.armor, [x, 2.98, -0.22], [0.96, 1.22, 1.12], mech, [0.46, 0, -side * 0.1]);
    rod([x + side * 0.35, 0.62, 0.26], [x + side * 0.37, 2.15, -0.4], 0.08, m.steel, mech);
    rod([x - side * 0.3, 2.42, -0.28], [x - side * 0.3, 3.55, 0.28], 0.095, m.steel, mech);
  }
  box(m.dark, [0, 3.42, -0.08], [1.85, 0.74, 1.36], mech);

  // Hunched armored torso with beveled white pectoral plates, grab-rails, hazard trim & spinning reactor fan!
  const torso = group([0, 4.45, -0.02], mech);
  torso.rotation.x = 0.16;
  box(m.dark, [0, 0, -0.05], [2.58, 1.92, 1.62], torso);
  box(m.armor, [0, 0.32, 0.55], [2.44, 1.38, 0.94], torso, [-0.22, 0, 0]);
  // Sloped sunlit chalk-white upper chest plates + armored center keel
  box(m.white, [0, 0.38, 1.04], [1.66, 1.30, 0.36], torso, [-0.28, 0, 0]);
  box(m.white, [-0.88, 0.62, 0.88], [0.70, 0.96, 0.34], torso, [-0.25, -0.22, -0.08]);
  box(m.white, [0.88, 0.62, 0.88], [0.70, 0.96, 0.34], torso, [-0.25, 0.22, 0.08]);
  // Industrial steel mechanic grab-handles welded to chest plates
  for (const side of [-1, 1]) {
    rod([side * 0.72, 0.82, 1.16], [side * 0.72, 0.28, 1.32], 0.035, m.steel, torso);
    rod([side * 0.72, 0.82, 1.02], [side * 0.72, 0.82, 1.16], 0.032, m.steel, torso);
    rod([side * 0.72, 0.28, 1.15], [side * 0.72, 0.28, 1.32], 0.032, m.steel, torso);
  }
  // Recessed chest cooling intake with spinning dark turbine fan & warm amber core glow behind it!
  box(m.black, [0, 0.18, 1.21], [0.56, 0.56, 0.09], torso, [-0.28, 0, 0]);
  box(m.amber, [0, 0.18, 1.18], [0.34, 0.34, 0.05], torso, [-0.28, 0, 0]);
  const chestFan = group([0, 0.18, 1.25], torso);
  chestFan.rotation.x = -0.28;
  for (let i = 0; i < 4; i++) {
    box(m.dark, [0, 0, 0], [0.46, 0.075, 0.03], chestFan, [0, 0, i * Math.PI / 4]);
  }
  mesh(cylinder, m.steel, [0, 0, 0.02], [0.08, 0.05, 0.08], chestFan, [Math.PI / 2, 0, 0]);

  // Lower belly armor with yellow-black hazard stripe + glowing reactor indicators
  box(m.armor, [0, -0.66, 0.82], [1.76, 0.54, 0.44], torso, [0.22, 0, 0]);
  box(m.hazard, [0, -0.44, 1.04], [1.62, 0.15, 0.06], torso, [0.22, 0, 0]);
  box(m.red, [-0.46, -0.66, 1.06], [0.22, 0.13, 0.08], torso);
  box(m.amber, [0.46, -0.66, 1.06], [0.20, 0.12, 0.08], torso);

  // Twin shoulder vents, roll-cage bars, flex-hoses & heavy layered pauldrons
  for (const side of [-1, 1]) {
    box(m.dark, [side * 0.84, 0.98, -0.68], [0.60, 0.62, 0.60], torso);
    for (let i = 0; i < 5; i++) box(m.steel, [side * 0.84, 1.30, -0.88 + i * 0.1], [0.50, 0.04, 0.05], torso);
    box(m.white, [side * 1.62, 0.65, 0.05], [1.22, 0.84, 1.58], torso, [0, 0, side * 0.24]);
    box(m.hazard, [side * 1.62, 0.96, 0.82], [0.95, 0.14, 0.06], torso, [0, 0, side * 0.24]);
    box(m.armor, [side * 2.02, 0.28, 0.08], [0.26, 0.76, 1.30], torso, [0, 0, side * 0.24]);
    // Steel roll-cage lift hoop on top of each shoulder
    cable([[side * 1.25, 1.05, 0.35], [side * 1.45, 1.42, 0.25], [side * 1.75, 1.38, -0.25], [side * 1.85, 0.95, -0.45]], 0.045, m.steel, torso);
    // Braided dark power hose looping from back collar to shoulder
    cable([[side * 0.65, 1.15, 0.22], [side * 1.05, 1.22, 0.55], [side * 1.35, 0.85, 0.62]], 0.055, m.rubber, torso);
  }

  // Sculpted angular cockpit head with armored brow hood, dual emerald visor & twin antennae!
  const head = group([0, 1.54, 0.24], torso);
  head.rotation.x = 0.12;
  head.rotation.y = 0.16;
  // Corrugated neck collar & hydraulic struts
  mesh(cylinder, m.dark, [0, -0.35, -0.05], [0.56, 0.45, 0.56], head);
  for (const side of [-1, 1]) rod([side * 0.46, -0.42, 0.22], [side * 0.38, 0.05, 0.18], 0.055, m.steel, head);
  box(m.dark, [0, 0.08, 0], [1.40, 0.88, 1.28], head);
  // Sloped armored brow hood overhanging the emerald visor
  box(m.white, [0, 0.48, -0.02], [1.58, 0.40, 1.48], head, [-0.12, 0, 0]);
  box(m.white, [0.62, 0.14, 0.08], [0.34, 0.78, 1.20], head, [0, 0, 0.16]);
  box(m.armor, [-0.62, 0.14, 0.08], [0.34, 0.78, 1.20], head, [0, 0, -0.16]);
  box(m.black, [0, 0.12, 0.65], [1.18, 0.40, 0.08], head);
  box(m.green, [0, 0.12, 0.71], [1.02, 0.16, 0.07], head);
  box(m.green, [-0.68, 0.14, 0.36], [0.16, 0.18, 0.58], head);
  // Auxiliary optical camera pod on right cheek
  mesh(cylinder, m.dark, [0.52, 0.28, 0.66], [0.14, 0.16, 0.14], head, [Math.PI / 2, 0, 0]);
  mesh(cylinder, m.amber, [0.52, 0.28, 0.75], [0.075, 0.04, 0.075], head, [Math.PI / 2, 0, 0]);
  for (let i = 0; i < 4; i++) box(m.dark, [-0.38 + i * 0.25, 0.12, 0.76], [0.04, 0.17, 0.03], head);
  box(m.white, [0, -0.26, 0.58], [0.86, 0.32, 0.42], head, [0.32, 0, 0]);
  // Twin comms antennae (one tall straight with amber tip, one slightly bent from age)
  rod([-0.64, 0.56, -0.28], [-0.74, 1.58, -0.36], 0.028, m.dark, head);
  mesh(smoothSphere, m.red, [-0.74, 1.60, -0.36], [0.05, 0.05, 0.05], head, null, false);
  rod([0.62, 0.54, -0.32], [0.78, 1.28, -0.22], 0.024, m.steel, head);

  // Heavy articulated arms
  const arms = [];
  for (const side of [-1, 1]) {
    const arm = group([side * 1.58, 0.18, 0.08], torso);
    arms.push(arm);
    mesh(cylinder, m.dark, [side * 0.16, -0.12, 0], [0.44, 0.86, 0.44], arm, [0, 0, Math.PI / 2]);
    box(m.armor, [side * 0.38, -0.75, 0.18], [0.84, 1.18, 0.92], arm, [0.26, 0, side * 0.2]);
    mesh(sphere, m.steel, [side * 0.52, -1.36, 0.38], [0.40, 0.40, 0.40], arm);
    box(m.dark, [side * 0.52, -1.6, 0.96], [0.74, 0.74, 1.60], arm, [0.24, 0, 0]);
    box(m.white, [side * 0.52, -1.30, 1.04], [0.84, 0.26, 1.44], arm, [0.16, 0, 0]);
    rod([side * 0.74, -0.42, 0.52], [side * 0.74, -1.55, 1.46], 0.085, m.steel, arm);
    if (side === -1) {
      box(m.amber, [-0.52, -1.62, 1.78], [0.24, 0.16, 0.10], arm);
      for (let i = 0; i < 4; i++) box(m.dark, [-0.52 - 0.24 + i * 0.16, -1.82, 1.84], [0.13, 0.26, 0.48], arm);
    }
  }
  const tool = group([0.52, -1.65, 1.88], arms[1]);
  mesh(cylinder, m.dark, [0, 0, 0], [0.42, 0.76, 0.42], tool, [Math.PI / 2, 0, 0]);
  for (let i = 0; i < 6; i++) {
    const a = i * TAU / 6;
    rod([Math.cos(a) * 0.25, Math.sin(a) * 0.25, 0.1], [Math.cos(a) * 0.25, Math.sin(a) * 0.25, 0.78], 0.07, m.steel, tool);
  }
  mesh(cylinder, m.amber, [0, 0, 0.76], [0.18, 0.08, 0.18], tool, [Math.PI / 2, 0, 0]);

  // Rusted worktable cradle + mechanic tools (heavy wrench, diagnostic box & oil can!)
  box(m.rust, [-4.35, 2.22, 0.75], [2.45, 0.22, 1.90], worldScene, [0, 0.42, 0]);
  for (const [x, z] of [[-5.1, 0.1], [-3.6, 0.1], [-5.1, 1.4], [-3.6, 1.4]]) rod([x, 0.12, z], [x, 2.22, z], 0.08, m.rust);
  box(m.armor, [-4.65, 2.48, 1.38], [0.52, 0.30, 0.36], worldScene, [0, 0.7, 0]);
  box(m.amber, [-4.45, 2.52, 1.54], [0.14, 0.08, 0.04], worldScene, [0, 0.7, 0]);
  rod([-4.05, 2.36, 1.32], [-3.55, 2.36, 1.56], 0.035, m.steel); // Mechanic spanner wrench
  mesh(cylinder, m.rust, [-4.95, 2.52, 0.95], [0.11, 0.36, 0.11]); // Oil canister

  function labelTex(text, w = 128, h = 32, color = '#2a3a30', bg = null) {
    return canvasTexture(w, h, g => {
      if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); }
      g.fillStyle = color;
      g.font = `bold ${(h * 0.62) | 0}px monospace`;
      g.textBaseline = 'middle';
      g.fillText(text, 6, h / 2);
    }).texture;
  }
  const stencil = new THREE.MeshBasicMaterial({ map: labelTex('07 / RAIL', 128, 32, '#2d3d33'), transparent: true, depthWrite: false });
  mesh(new THREE.PlaneGeometry(0.95, 0.24), stencil, [0, 0.80, 1.24], [1, 1, 1], torso, [-0.28, 0, 0], false);
  const baySignMat = new THREE.MeshBasicMaterial({ map: labelTex('BAY 07 // MECH', 256, 48, '#e3d59c', '#26382d') });
  mesh(new THREE.PlaneGeometry(2.8, 0.54), baySignMat, [-6.35, 8.9, 1.2], [1, 1, 1], worldScene, [0, -Math.PI / 2, 0], false);

  // =========================================================================
  // HERO #2: VINTAGE BEIGE CRT TERMINAL + STEAMING CAMP MUG + CABINET + 6 UMBILICALS
  // =========================================================================
  const terminal = group([0.15, 0.16, 2.55]);
  terminal.rotation.y = 0.56;
  box(m.beigeDark, [0, 0.66, 0], [1.28, 1.32, 0.98], terminal);
  for (const x of [-0.52, 0.52]) box(m.rust, [x, 0.66, 0.34], [0.11, 1.32, 0.58], terminal);
  box(m.beige, [0, 1.44, 0.14], [1.66, 0.22, 1.52], terminal);
  box(m.beige, [0, 2.18, -0.10], [1.72, 1.34, 1.32], terminal);
  box(m.dark, [0, 2.20, 0.57], [1.34, 0.98, 0.04], terminal);
  box(m.black, [0, 2.20, 0.595], [1.18, 0.80, 0.03], terminal);

  const crt = canvasTexture(256, 192);
  const screenMat = new THREE.MeshStandardMaterial({
    map: crt.texture, emissiveMap: crt.texture, emissive: '#ffffff', emissiveIntensity: 2.35, roughness: 0.24,
  });
  mesh(new THREE.PlaneGeometry(1.14, 0.76), screenMat, [0, 2.20, 0.616], [1, 1, 1], terminal, null, false);
  for (let i = 0; i < 8; i++) box(m.dark, [-0.87, 2.08, -0.52 + i * 0.11], [0.02, 0.58, 0.04], terminal);
  // Keyboard & glowing status buttons
  box(m.dark, [0, 1.58, 0.66], [1.24, 0.09, 0.52], terminal, [0.08, 0, 0]);
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 11; x++) {
      box(x === 10 ? m.leather : m.beige, [-0.48 + x * 0.095, 1.635, 0.48 + y * 0.11], [0.072, 0.036, 0.076], terminal);
    }
  }
  for (let i = 0; i < 3; i++) box([m.red, m.amber, m.green][i], [-0.42 + i * 0.15, 1.59, 0.94], [0.08, 0.045, 0.07], terminal);
  // Tiny tin camp mug & clipboard sitting on the corner of the terminal desk!
  mesh(cylinder, m.rust, [0.71, 1.63, 0.74], [0.068, 0.14, 0.068], terminal);
  box(m.wood, [-0.66, 1.58, 0.64], [0.24, 0.025, 0.34], terminal, [0, 0.25, 0]);
  box(m.shirtUnder, [-0.66, 1.596, 0.64], [0.19, 0.01, 0.27], terminal, [0, 0.25, 0]);
  for (let i = 0; i < 5; i++) {
    cable([[-0.42 + i * 0.21, 1.34, 0.25], [-0.48 + i * 0.22, 0.72, 0.46], [-0.36 + i * 0.2, 0.12, 0.28]], 0.032, m.rubber, terminal);
  }

  // Tall cream/beige industrial server cabinet + stacked secondary monitor
  const cabinet = group([2.35, 0.16, 1.55]);
  cabinet.rotation.y = 0.56;
  box(m.beige, [0, 1.52, 0], [1.18, 3.04, 1.08], cabinet);
  for (let i = 0; i < 7; i++) {
    box(m.dark, [0, 0.42 + i * 0.27, 0.55], [0.96, 0.022, 0.02], cabinet);
    box(m.dark, [0.06, 0.53 + i * 0.27, 0.58], [0.42, 0.055, 0.06], cabinet);
  }
  for (let i = 0; i < 8; i++) box(m.dark, [0, 2.38 + i * 0.055, 0.55], [0.90, 0.024, 0.02], cabinet);
  box(m.beige, [0.02, 3.48, -0.08], [1.02, 0.88, 0.92], cabinet);
  box(m.dark, [0.02, 3.49, 0.40], [0.76, 0.58, 0.03], cabinet);
  mesh(new THREE.PlaneGeometry(0.64, 0.44), screenMat, [0.02, 3.49, 0.422], [1, 1, 1], cabinet, null, false);

  // Portable field generator / battery case sitting on the concrete by the console
  const battery = group([1.72, 0.16, 3.15]);
  battery.rotation.y = 0.24;
  box(m.armor, [0, 0.26, 0], [0.64, 0.52, 0.44], battery);
  box(m.hazard, [0, 0.44, 0.225], [0.56, 0.09, 0.02], battery);
  box(m.amber, [0.20, 0.30, 0.225], [0.07, 0.05, 0.02], battery);

  // Small gray electrical junction box on the lower-left
  const junction = group([-3.85, 0.16, 3.05]);
  junction.rotation.y = 0.56;
  box(m.armor, [0, 0.68, 0], [1.08, 1.36, 0.86], junction);
  box(m.dark, [0, 0.74, 0.44], [0.88, 1.08, 0.04], junction);
  box(m.armor, [0, 0.74, 0.47], [0.80, 1.02, 0.04], junction);
  for (let i = 0; i < 5; i++) box(m.dark, [0, 0.92 + i * 0.06, 0.50], [0.56, 0.024, 0.02], junction);

  // 6 BOLD THICK SAGGING UMBILICAL POWER/DATA CABLES plugged directly into mech forearm cradle & torso chassis!
  const cableRoutes = [
    [[-0.22, 0.62, 2.48], [-1.05, 0.36, 1.92], [-2.22, 1.15, 1.12], [-3.25, 2.05, 0.52], [-3.92, 2.52, 0.08]],
    [[-0.12, 0.78, 2.42], [-0.95, 0.58, 1.62], [-2.02, 1.55, 0.78], [-2.95, 2.42, 0.08], [-3.58, 2.68, -0.25]],
    [[0.02, 0.92, 2.34], [-0.62, 0.88, 1.52], [-1.42, 2.25, 0.52], [-1.92, 3.52, -0.45], [-2.12, 3.92, -0.92]],
    [[0.16, 0.98, 2.26], [-0.32, 1.15, 1.42], [-0.96, 2.68, 0.38], [-1.42, 3.68, -0.52], [-1.58, 4.02, -0.98]],
    [[-3.68, 0.92, 2.88], [-3.82, 1.32, 2.05], [-3.95, 2.02, 1.15], [-4.02, 2.48, 0.45], [-3.98, 2.58, 0.05]],
    [[-3.48, 0.76, 2.82], [-3.18, 0.85, 1.92], [-2.78, 1.58, 0.92], [-2.52, 2.48, -0.05], [-2.42, 3.12, -0.68]],
  ];
  for (let i = 0; i < cableRoutes.length; i++) {
    cable(cableRoutes[i], 0.068 + (i % 2) * 0.014, m.rubber);
    const end = cableRoutes[i][cableRoutes[i].length - 1];
    mesh(cylinder, m.steel, end, [0.12, 0.22, 0.12], worldScene, [Math.PI / 2, 0.42, 0]);
  }
  cable([[0.75, 10.6, 1.25], [0.68, 6.8, 1.55], [0.42, 3.2, 2.05], [0.22, 2.0, 2.25]], 0.022, m.rubber);

  // =========================================================================
  // HERO #3: ORGANIC SCULPTED RAIL-SCOUT MECHANIC WITH AK-47 ON HIS BACK
  // =========================================================================
  const operator = group([0.92, 0.16, 3.68]);
  operator.rotation.y = 0.56;
  operator.scale.setScalar(1.07);

  // Smooth organic lathe helper for natural draped clothing & human anatomy (zero boxy blocks!)
  function lathe(pts, segs = 14) {
    return new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), segs);
  }
  const thighGeo = lathe([[0.095, 0], [0.105, 0.12], [0.125, 0.34], [0.135, 0.48], [0.11, 0.52]], 12);
  const calfGeo = lathe([[0.082, 0], [0.105, 0.06], [0.098, 0.22], [0.106, 0.38], [0.098, 0.48]], 12);
  const bootGeo = new THREE.CapsuleGeometry(0.088, 0.14, 6, 10);
  const torsoGeo = lathe([
    [0.24, 0.0], [0.225, 0.12], [0.205, 0.26], [0.235, 0.44], [0.275, 0.60], [0.255, 0.70], [0.12, 0.77],
  ], 16);
  const pelvisGeo = lathe([[0.21, 0], [0.24, 0.10], [0.225, 0.22], [0.195, 0.27]], 14);
  const headGeo = lathe([
    [0.01, 0.0], [0.115, 0.04], [0.158, 0.12], [0.175, 0.22], [0.172, 0.32], [0.135, 0.39], [0.01, 0.42],
  ], 14);

  // Natural relaxed weight-shift stance: left leg planted straight, right knee slightly bent & back
  const legs = [
    { x: -0.14, z: -0.04, thighRx: 0.05, calfRx: -0.06, footRotY: -0.12 },
    { x: 0.145, z: 0.05, thighRx: -0.14, calfRx: 0.18, footRotY: 0.18 },
  ];
  for (const L of legs) {
    const hip = group([L.x, 1.06, L.z], operator);
    const thigh = group([0, 0, 0], hip);
    thigh.rotation.x = L.thighRx;
    mesh(thighGeo, m.pants, [0, -0.48, 0], [0.96, 1.0, 1.04], thigh);
    // Subtle cargo thigh pocket contour
    mesh(smoothSphere, m.pantsPatch, [Math.sign(L.x) * 0.105, -0.22, 0.01], [0.045, 0.11, 0.085], thigh);
    const knee = group([0, -0.47, 0], thigh);
    knee.rotation.x = L.calfRx;
    mesh(smoothSphere, m.pantsPatch, [0, 0.0, -0.055], [0.092, 0.085, 0.075], knee); // Soft knee articulation
    mesh(calfGeo, m.pants, [0, -0.45, 0], [0.96, 1.0, 1.04], knee);
    // Organic rounded laced field boot
    const foot = group([0, -0.46, -0.05], knee);
    foot.rotation.y = L.footRotY;
    mesh(bootGeo, m.boots, [0, 0.02, -0.04], [0.92, 1.0, 1.15], foot, [Math.PI / 2, 0, 0]);
    mesh(new THREE.CylinderGeometry(0.082, 0.088, 0.16, 10), m.boots, [0, 0.09, 0.04], [1, 1, 1.05], foot);
    mesh(new THREE.CapsuleGeometry(0.085, 0.14, 4, 8), m.dark, [0, -0.03, -0.04], [0.96, 1.0, 1.18], foot, [Math.PI / 2, 0, 0]);
  }

  // Sculpted pelvis, leather utility belt & naturally forward-leaning upper body!
  mesh(pelvisGeo, m.pants, [0, 0.96, 0.0], [1.06, 1.0, 0.72], operator);
  mesh(new THREE.TorusGeometry(0.215, 0.036, 8, 18), m.leather, [0, 1.21, 0.0], [1.04, 0.74, 1.0], operator, [Math.PI / 2, 0, 0]);
  mesh(smoothSphere, m.leather, [-0.24, 1.16, 0.04], [0.055, 0.085, 0.075], operator); // Soft hip tool pouch

  // Upper spine tilts gently forward & slightly left toward the glowing CRT terminal
  const upperBody = group([0, 1.18, 0.0], operator);
  upperBody.rotation.set(-0.11, -0.05, 0.02);

  // Draped cream-khaki canvas field jacket (smooth organic tapered lathe — NO square box!)
  mesh(torsoGeo, m.jacket, [0, 0.0, 0.0], [1.08, 1.0, 0.68], upperBody);
  // Draped olive canvas shoulder yoke & turned-up soft collar hugging the shoulders
  mesh(lathe([[0.275, 0], [0.26, 0.08], [0.14, 0.16]], 16), m.jacketTrim, [0, 0.60, 0.0], [1.09, 1.0, 0.70], upperBody);
  mesh(new THREE.TorusGeometry(0.125, 0.042, 8, 16), m.jacketTrim, [0, 0.75, 0.02], [1.02, 0.92, 1.15], upperBody, [Math.PI / 2 + 0.12, 0, 0]);
  // Softly wrapped dusty-sage neck scarf/shemagh breaking up the collar organically!
  mesh(new THREE.TorusGeometry(0.118, 0.036, 8, 16), m.pack, [0, 0.785, 0.01], [1.05, 0.96, 1.08], upperBody, [Math.PI / 2 + 0.18, 0.12, 0]);
  mesh(smoothSphere, m.pack, [-0.07, 0.73, 0.115], [0.065, 0.085, 0.042], upperBody, [0.2, 0.1, 0.25]);
  // Shoulder-mounted field radio handset + tiny coiled wire to his pack
  box(m.dark, [-0.19, 0.68, -0.135], [0.055, 0.095, 0.042], upperBody, [-0.12, 0.2, 0.1]);
  box(m.green, [-0.19, 0.71, -0.158], [0.018, 0.014, 0.01], upperBody);
  cable([[-0.19, 0.64, -0.14], [-0.24, 0.69, 0.02], [-0.18, 0.56, 0.18]], 0.012, m.rubber, upperBody);
  // Softly draped jacket tail flare around lower waist
  mesh(new THREE.TorusGeometry(0.228, 0.032, 8, 16), m.jacketTrim, [0, 0.03, 0.0], [1.06, 0.72, 1.0], upperBody, [Math.PI / 2, 0, 0]);
  // Organic rounded deltoid shoulders blending cleanly into the torso
  for (const side of [-1, 1]) {
    mesh(smoothSphere, m.jacketTrim, [side * 0.275, 0.60, -0.01], [0.115, 0.115, 0.11], upperBody);
  }

  // Organic tilted neck, sculpted anatomical head & matte tousled short hair (ZERO manbun, ZERO plastic shine!)
  const opHead = group([0, 0.77, -0.02], upperBody);
  opHead.rotation.set(-0.16, 0.08, 0.02); // Looking naturally down at the glowing CRT screen!
  mesh(new THREE.CapsuleGeometry(0.072, 0.10, 6, 10), m.skin, [0, 0.06, 0.01], [1, 1, 1], opHead);
  mesh(headGeo, m.skin, [0, 0.06, -0.01], [0.94, 0.96, 1.04], opHead);
  for (const side of [-1, 1]) {
    mesh(smoothSphere, m.skin, [side * 0.165, 0.24, 0.0], [0.032, 0.056, 0.036], opHead);
  }
  // Matte organic tousled short haircut built from overlapping sculpted crown/nape clusters
  const hairClusters = [
    [0, 0.34, 0.01, 0.175, 0.135, 0.195, 0.05, 0],
    [0, 0.26, 0.095, 0.155, 0.125, 0.115, 0.25, 0],
    [-0.10, 0.29, 0.05, 0.105, 0.115, 0.135, 0.1, 0.2],
    [0.10, 0.29, 0.05, 0.105, 0.115, 0.135, 0.1, -0.2],
    [0, 0.19, 0.135, 0.115, 0.075, 0.065, 0.35, 0],
    [-0.07, 0.39, -0.03, 0.095, 0.065, 0.125, -0.15, 0.25],
    [0.07, 0.38, -0.02, 0.095, 0.065, 0.125, -0.1, -0.25],
    [0, 0.35, -0.10, 0.12, 0.07, 0.095, -0.35, 0],
  ];
  for (const [hx, hy, hz, sx, sy, sz, rx, rz] of hairClusters) {
    mesh(smoothSphere, m.hair, [hx, hy, hz], [sx, sy, sz], opHead, [rx, 0, rz]);
  }

  // Organic curved arms (capsule sleeves + rolled cuff + tapered muscular forearms + hands on keyboard!)
  const hands = [];
  const upperArmGeo = new THREE.CapsuleGeometry(0.088, 0.22, 6, 10);
  const forearmGeo = new THREE.CapsuleGeometry(0.060, 0.24, 6, 10);
  for (const side of [-1, 1]) {
    const hand = group([side * 0.285, 0.59, -0.01], upperBody);
    hands.push(hand);
    // Upper arm angled naturally forward & down
    mesh(upperArmGeo, m.jacket, [side * 0.04, -0.13, -0.10], [1.0, 1.0, 1.0], hand, [0.68, 0, -side * 0.18]);
    // Rolled-up jacket sleeve cuff at elbow
    mesh(new THREE.TorusGeometry(0.080, 0.024, 6, 12), m.jacketTrim, [side * 0.055, -0.22, -0.20], [1, 1, 1], hand, [0.68, 0, -side * 0.18]);
    // Tapered forearm reaching naturally toward the CRT keyboard
    mesh(forearmGeo, m.skin, [side * 0.005, -0.21, -0.42], [1.0, 1.0, 1.0], hand, [1.52, 0, side * 0.24]);
    // Worn leather wristwatch on left wrist
    if (side === -1) {
      mesh(new THREE.TorusGeometry(0.056, 0.012, 6, 12), m.leather, [-0.032, -0.195, -0.53], [1, 1, 1], hand, [0.15, 0.24, 0]);
      mesh(cylinder, m.brass, [-0.048, -0.145, -0.53], [0.026, 0.014, 0.026], hand);
    }
    // Sculpted palm & slightly curled fingers hovering on keys
    mesh(smoothSphere, m.skin, [-side * 0.055, -0.185, -0.595], [0.048, 0.026, 0.058], hand, [0.18, side * 0.2, 0]);
    for (let f = -1; f <= 1; f++) {
      mesh(new THREE.CapsuleGeometry(0.010, 0.032, 4, 6), m.skin, [-side * 0.055 + f * 0.018, -0.198, -0.648], [1, 1, 1], hand, [1.25, side * 0.18, 0]);
    }
  }

  // Softly rounded organic canvas field pack conforming to his leaning back + rolled bedroll
  const pack = group([0, 0.36, 0.23], upperBody);
  pack.rotation.x = 0.08;
  mesh(new THREE.CapsuleGeometry(0.175, 0.24, 8, 14), m.pack, [0, 0.02, 0], [1.18, 1.0, 0.72], pack);
  mesh(smoothSphere, m.jacketTrim, [0, 0.21, 0.01], [0.21, 0.085, 0.135], pack); // Soft top flap
  mesh(new THREE.CapsuleGeometry(0.068, 0.28, 6, 10), m.jacket, [0, -0.22, 0.04], [1, 1, 1], pack, [0, 0, Math.PI / 2]); // Rolled bedroll
  for (const x of [-0.11, 0.11]) {
    cable([[x, 0.23, 0.04], [x, 0.04, 0.135], [x, -0.16, 0.115]], 0.018, m.leather, pack);
    mesh(smoothSphere, m.brass, [x, -0.02, 0.145], [0.028, 0.024, 0.016], pack);
  }
  for (const x of [-0.18, 0.18]) {
    cable([[x, 0.14, 0.18], [x * 1.18, 0.65, 0.14], [x * 1.15, 0.68, -0.14], [x * 1.02, 0.18, -0.17]], 0.024, m.leather, upperBody);
  }

  // ICONIC AK-47 RIFLE SLUNG DIAGONALLY ACROSS HIS PACK & BACK!
  const rifle = group([0.14, 0.42, 0.38], upperBody);
  rifle.rotation.set(0.08, 0.14, -0.56);
  rifle.scale.setScalar(1.18);
  box(m.gun, [0, 0.06, 0], [0.115, 0.44, 0.10], rifle);
  box(m.gunWood, [0, -0.34, 0], [0.175, 0.44, 0.10], rifle, [0, 0, 0.12]);
  box(m.gun, [0, -0.57, 0], [0.185, 0.042, 0.11], rifle);
  rod([0, 0.24, 0], [0, 1.04, 0], 0.027, m.gun, rifle);
  box(m.gunWood, [0, 0.40, 0], [0.12, 0.29, 0.12], rifle);
  rod([0.046, 0.46, 0], [0.046, 0.85, 0], 0.020, m.gun, rifle);
  box(m.gun, [0.056, 0.89, 0], [0.105, 0.036, 0.038], rifle);
  box(m.gun, [0.094, 0.97, 0], [0.026, 0.105, 0.038], rifle);
  box(m.gunWood, [0.115, -0.09, 0], [0.08, 0.185, 0.075], rifle, [0, 0, 0.3]);
  cable([[0.075, 0.10, 0], [0.23, 0.03, 0], [0.34, -0.11, 0], [0.39, -0.28, 0]], 0.054, m.gun, rifle);
  cable([[-0.06, 0.72, -0.04], [-0.28, 0.12, -0.12], [-0.12, -0.45, -0.04]], 0.015, m.leather, rifle);

  // STOCHASTIC BAYER-DITHERED GAUSSIAN SPLAT LAYER ON OPERATOR (~3,600 painterly organic micro-splats!)
  // Softens hair, draped jacket folds, cargo pants & weathered canvas pack in 1 single draw call!
  const opSplatUniforms = {
    uSunDir: { value: new THREE.Vector3(13.5, 19.5, 13.0).normalize() },
    uSunCol: { value: new THREE.Color('#fff1ca') },
    uAmbCol: { value: new THREE.Color('#6f967f') },
    uCrtCol: { value: new THREE.Color('#66ffb8') },
    uCrtPower: { value: 1.0 },
  };
  function buildOperatorSplats(parent, specs) {
    const N = specs.length;
    const baseQuad = new THREE.PlaneGeometry(2, 2);
    const inst = new THREE.InstancedBufferGeometry();
    inst.index = baseQuad.index;
    inst.attributes.position = baseQuad.attributes.position;
    inst.attributes.uv = baseQuad.attributes.uv;
    const centers = new Float32Array(N * 3);
    const normals = new Float32Array(N * 3);
    const colors = new Float32Array(N * 3);
    const sizes = new Float32Array(N * 3); // radiusX, radiusY, density
    for (let i = 0; i < N; i++) {
      const s = specs[i];
      centers.set(s.p, i * 3);
      normals.set(s.n, i * 3);
      colors.set(s.c, i * 3);
      sizes.set(s.sz, i * 3);
    }
    inst.setAttribute('aCenter', new THREE.InstancedBufferAttribute(centers, 3));
    inst.setAttribute('aNormal', new THREE.InstancedBufferAttribute(normals, 3));
    inst.setAttribute('aColor', new THREE.InstancedBufferAttribute(colors, 3));
    inst.setAttribute('aSize', new THREE.InstancedBufferAttribute(sizes, 3));
    const splatMat = new THREE.ShaderMaterial({
      uniforms: opSplatUniforms,
      depthWrite: true,
      depthTest: true,
      vertexShader: `
        attribute vec3 aCenter;
        attribute vec3 aNormal;
        attribute vec3 aColor;
        attribute vec3 aSize;
        varying vec2 vG;
        varying vec3 vColor;
        varying vec3 vWorldNormal;
        varying vec3 vWorldPos;
        varying float vDensity;
        void main() {
          vec4 wp = modelMatrix * vec4(aCenter, 1.0);
          vec4 vp = viewMatrix * wp;
          vp.xy += position.xy * aSize.xy;
          gl_Position = projectionMatrix * vp;
          vG = position.xy * 1.55;
          vColor = pow(aColor, vec3(2.2));
          vWorldNormal = normalize(mat3(modelMatrix) * aNormal);
          vWorldPos = wp.xyz;
          vDensity = aSize.z * 1.18;
        }`,
      fragmentShader: `
        uniform vec3 uSunDir;
        uniform vec3 uSunCol;
        uniform vec3 uAmbCol;
        uniform vec3 uCrtCol;
        uniform float uCrtPower;
        varying vec2 vG;
        varying vec3 vColor;
        varying vec3 vWorldNormal;
        varying vec3 vWorldPos;
        varying float vDensity;
        float bayer4(vec2 p) {
          vec2 a = mod(floor(p), 2.0);
          vec2 b = mod(floor(p / 2.0), 2.0);
          float lo = 2.0 * a.x + 3.0 * a.y - 4.0 * a.x * a.y;
          float hi = 2.0 * b.x + 3.0 * b.y - 4.0 * b.x * b.y;
          return (4.0 * lo + hi + 0.5) / 16.0;
        }
        void main() {
          float q = dot(vG, vG);
          float alpha = exp(-0.62 * q) * vDensity;
          if (alpha < bayer4(gl_FragCoord.xy)) discard;
          vec3 N = normalize(vWorldNormal);
          float ndl = max(0.0, dot(N, uSunDir));
          float wrap = clamp(dot(N, uSunDir) * 0.5 + 0.5, 0.0, 1.0);
          vec3 toCrt = vec3(0.55, 2.25, 3.05) - vWorldPos;
          float crtDist = length(toCrt);
          float crtGlow = max(0.0, dot(N, normalize(toCrt))) / (1.0 + crtDist * crtDist * 1.15);
          vec3 lit = vColor * (uAmbCol * (0.42 + 0.36 * wrap) + uSunCol * ndl * 1.45 + uCrtCol * crtGlow * 0.85 * uCrtPower);
          gl_FragColor = vec4(lit, 1.0);
        }`,
    });
    const msh = new THREE.Mesh(inst, splatMat);
    msh.frustumCulled = false;
    parent.add(msh);
    return msh;
  }

  // Generate upper-body & head painterly splats (jacket folds, scarf weave, tousled hair strands, canvas pack!)
  const upperSpecs = [];
  const sc = new THREE.Color();
  // 1) Draped field jacket canvas & natural cloth-fold micro-splats (1,350 splats)
  for (let i = 0; i < 1350; i++) {
    const u = rnd(); // height 0..0.74
    const a = rnd() * TAU;
    const baseR = u < 0.35 ? THREE.MathUtils.lerp(0.24, 0.21, u / 0.35)
      : u < 0.80 ? THREE.MathUtils.lerp(0.21, 0.28, (u - 0.35) / 0.45)
        : THREE.MathUtils.lerp(0.28, 0.14, (u - 0.80) / 0.20);
    const fold = Math.sin(a * 6.0 + u * 11.0) * 0.012;
    const rx = (baseR + fold) * 1.09, rz = (baseR + fold) * 0.70;
    const x = Math.cos(a) * rx, z = Math.sin(a) * rz, y = u * 0.75;
    const nx = Math.cos(a) / 1.09, nz = Math.sin(a) / 0.70, ny = u > 0.78 ? 0.55 : 0.08;
    const nl = Math.hypot(nx, ny, nz) || 1;
    const isYoke = y > 0.58 || y < 0.06;
    if (isYoke) sc.setHSL(range(0.26, 0.33), range(0.14, 0.24), range(0.24, 0.36) + fold * 2.5);
    else sc.setHSL(range(0.11, 0.15), range(0.20, 0.34), range(0.62, 0.80) + fold * 4.5);
    upperSpecs.push({ p: [x, y, z], n: [nx / nl, ny / nl, nz / nl], c: [sc.r, sc.g, sc.b], sz: [range(0.022, 0.042), range(0.026, 0.048), range(0.75, 0.98)] });
  }
  // 2) Dusty-sage wrapped collar scarf splats (240 splats)
  for (let i = 0; i < 240; i++) {
    const a = rnd() * TAU, b = rnd() * TAU;
    const R = 0.122, r = 0.038;
    const x = (R + r * Math.cos(b)) * Math.cos(a) * 1.05;
    const z = (R + r * Math.cos(b)) * Math.sin(a) * 1.08 + 0.01;
    const y = 0.785 + r * Math.sin(b) + Math.sin(a * 3) * 0.014;
    sc.setHSL(range(0.22, 0.30), range(0.18, 0.30), range(0.32, 0.48));
    upperSpecs.push({ p: [x, y, z], n: [Math.cos(a), 0.45, Math.sin(a)], c: [sc.r, sc.g, sc.b], sz: [range(0.022, 0.038), range(0.020, 0.034), 0.92] });
  }
  // 3) Weathered canvas field pack & rolled bedroll splats (560 splats)
  for (let i = 0; i < 560; i++) {
    const isRoll = i > 440;
    let x, y, z, nx, ny, nz;
    if (isRoll) {
      const a = rnd() * TAU;
      x = range(-0.19, 0.19);
      y = 0.14 + Math.sin(a) * 0.072;
      z = 0.27 + Math.cos(a) * 0.072;
      nx = 0; ny = Math.sin(a); nz = Math.cos(a);
      sc.setHSL(range(0.11, 0.15), range(0.22, 0.32), range(0.58, 0.76));
    } else {
      const a = rnd() * TAU, v = range(-1, 1);
      const rad = Math.sqrt(Math.max(0, 1 - v * v));
      x = Math.cos(a) * rad * 0.215;
      y = 0.38 + v * 0.25;
      z = 0.24 + Math.sin(a) * rad * 0.135;
      nx = Math.cos(a) * rad; ny = v * 0.4; nz = Math.sin(a) * rad;
      sc.setHSL(range(0.20, 0.28), range(0.18, 0.30), range(0.28, 0.46));
    }
    const nl = Math.hypot(nx, ny, nz) || 1;
    upperSpecs.push({ p: [x, y, z], n: [nx / nl, ny / nl, nz / nl], c: [sc.r, sc.g, sc.b], sz: [range(0.022, 0.042), range(0.024, 0.042), 0.88] });
  }
  buildOperatorSplats(upperBody, upperSpecs);

  // 4) Organic tousled hair micro-splats attached directly to opHead (780 splats — lush feathered matte hair!)
  const hairSpecs = [];
  for (let i = 0; i < 780; i++) {
    const theta = rnd() * TAU;
    const phi = range(-0.22, Math.PI * 0.56); // crown, sides, and nape (leaves face open!)
    const zDir = Math.sin(theta) * Math.cos(phi);
    if (zDir < -0.58 && phi < 0.35) continue; // Keep face clear
    const tuft = 1.0 + Math.sin(theta * 9 + phi * 7) * 0.08 + range(-0.04, 0.07);
    const x = Math.cos(theta) * Math.cos(phi) * 0.182 * tuft;
    const y = 0.275 + Math.sin(phi) * 0.155 * tuft;
    const z = 0.02 + zDir * 0.195 * tuft;
    const nl = Math.hypot(x, y - 0.25, z) || 1;
    // Rich multi-tone espresso-umber + subtle sunlit chestnut crown tips
    const crownBoost = phi > 0.25 ? 0.06 : 0.0;
    sc.setHSL(range(0.055, 0.095), range(0.28, 0.44), range(0.09, 0.19) + crownBoost);
    hairSpecs.push({
      p: [x, y, z],
      n: [x / nl, (y - 0.24) / nl, z / nl],
      c: [sc.r, sc.g, sc.b],
      sz: [range(0.018, 0.032), range(0.024, 0.042), range(0.84, 1.0)],
    });
  }
  buildOperatorSplats(opHead, hairSpecs);

  // 5) Organic cargo trousers & dusty boot micro-splats attached to operator root (820 splats!)
  const legSpecs = [];
  for (let i = 0; i < 820; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const u = rnd(); // 0.06..1.16
    const a = rnd() * TAU;
    const cx = side < 0 ? -0.14 : 0.145;
    const cz = side < 0 ? -0.04 : (u < 0.5 ? 0.02 : 0.05);
    const r = u < 0.18 ? 0.10 : THREE.MathUtils.lerp(0.095, 0.132, u);
    const crease = Math.sin(u * 24 + a * 3) * 0.009;
    const x = cx + Math.cos(a) * (r + crease);
    const z = cz + Math.sin(a) * (r + crease);
    const y = 0.06 + u * 1.08;
    if (u < 0.17) sc.setHSL(range(0.06, 0.10), range(0.28, 0.42), range(0.16, 0.28)); // Dusty brown boots
    else sc.setHSL(range(0.55, 0.62), range(0.14, 0.24), range(0.18, 0.31) + crease * 4.0); // Slate cargo cloth
    legSpecs.push({ p: [x, y, z], n: [Math.cos(a), 0.12, Math.sin(a)], c: [sc.r, sc.g, sc.b], sz: [range(0.022, 0.038), range(0.026, 0.044), 0.86] });
  }
  buildOperatorSplats(operator, legSpecs);

  // =========================================================================
  // LUSH SWAYING MEADOW GRASS, CRIMSON REEDS, FERNS & HANGING IVY
  // =========================================================================
  const blade = new THREE.BufferGeometry();
  blade.setAttribute('position', new THREE.Float32BufferAttribute([
    -0.048, 0, 0,  0.048, 0, 0,  0, 0.56, 0.028,  0, 1.05, 0.085,
  ], 3));
  blade.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0.5, 0.54, 0.5, 1], 2));
  blade.setIndex([0, 1, 2, 0, 2, 3, 2, 1, 3]);
  blade.computeVertexNormals();

  const grassMat = mat('#e2e5a6', null, 0.0, 0.88, false);
  grassMat.side = THREE.DoubleSide;
  applyWind(grassMat, 0.17);

  instances(blade, grassMat, 9600, (d, i) => {
    let x, z, hMul = 1.0;
    if (i < 3600) {
      x = range(1.4, 9.2);
      z = range(-3.2, 5.1);
      hMul = range(0.75, 1.40);
    } else if (i < 6300) {
      x = range(-11.5, 13.5);
      z = range(3.5, 7.6);
      hMul = range(0.55, 1.15);
    } else if (i < 7900) {
      x = range(-28, 28);
      z = range(4.8, 10.5);
      hMul = range(0.45, 0.92);
    } else {
      const a = rnd() * TAU, r = range(8.5, 36);
      x = Math.cos(a) * r;
      z = Math.sin(a) * r;
      hMul = range(0.45, 1.05);
    }
    if (Math.hypot(x - 0.9, z - 3.7) < 0.78 || Math.hypot(x - 0.15, z - 2.55) < 0.95) x += 2.2;
    const groundY = (x > -6.5 && x < 5.7 && z > -5.6 && z < 4.7) ? 0.15 : terrainH(x, z) + 0.14;
    d.position.set(x, groundY, z);
    d.rotation.y = rnd() * TAU;
    d.scale.set(range(0.65, 1.45), range(0.35, 1.05) * hMul, 1);
    const sunlit = x > 1.2 && x < 8.5 && z > -1.5 && z < 5.5;
    return new THREE.Color().setHSL(
      range(0.16, 0.25),
      range(0.24, 0.44),
      sunlit ? range(0.34, 0.56) : range(0.19, 0.38),
    );
  }, false);

  // Slender crimson-rust botanical wildflower reeds
  const stalkGeo = new THREE.ConeGeometry(0.017, 0.36, 4);
  const flowerMat = mat('#bd4b34', null, 0.0, 0.88);
  applyWind(flowerMat, 0.16);
  instances(stalkGeo, flowerMat, 115, d => {
    const x = rnd() < 0.78 ? range(-4.8, -0.6) : range(2.2, 6.8);
    const z = range(3.55, 4.85);
    d.position.set(x, range(0.55, 0.92), z);
    d.rotation.set(range(-0.18, 0.18), rnd() * TAU, range(-0.18, 0.18));
    d.scale.set(range(0.65, 1.1), range(0.75, 1.35), range(0.65, 1.1));
    return new THREE.Color().setHSL(range(0.015, 0.048), 0.58, range(0.32, 0.46));
  }, false);

  const fernMat = mat('#64874d', null, 0.0, 0.88, false);
  fernMat.side = THREE.DoubleSide;
  instances(blade, fernMat, 860, (d, i) => {
    const patch = Math.floor(i / 12), a = (i % 12) * TAU / 12;
    const px = Math.sin(patch * 17.3) * 5.2 - 0.8;
    const pz = Math.cos(patch * 13.7) * 3.8 - 1.2;
    d.position.set(px, 0.16, pz);
    d.rotation.set(Math.sin(a) * 0.78, a, Math.cos(a) * 0.78);
    d.scale.set(2.1, range(0.38, 0.92), 1);
    return new THREE.Color().setHSL(0.28, 0.34, range(0.20, 0.36));
  }, false);

  // CASCADING MICRO-VOXEL IVY & VINE CURTAINS
  const trails = [];
  for (let i = 0; i < 165; i++) {
    let x, y, z, length;
    if (i < 60) {
      x = range(-5.9, 4.8);
      y = range(10.4, 11.4);
      z = i % 2 ? range(-5.2, 2.4) : 3.95;
      const overWindow = x > -2.4 && x < 0.8 && z > -0.8;
      length = overWindow ? range(0.7, 2.0) : range(1.8, 4.6);
    } else if (i < 102) {
      x = range(-5.4, -2.5);
      y = range(6.5, 9.6);
      z = range(-4.6, -1.2);
      length = range(1.4, 3.6);
    } else if (i < 136) {
      x = i % 2 ? -5.85 : 4.85;
      y = range(4.8, 10.6);
      z = range(-5.4, 3.8);
      length = range(1.6, 4.5);
    } else if (i < 152) {
      // Exterior vines climbing the outer left corrugated wall for 360° beauty!
      x = -6.28;
      y = range(7.2, 11.2);
      z = range(-5.2, 3.8);
      length = range(2.2, 5.8);
    } else {
      x = range(4.6, 7.8);
      y = range(9.8, 11.2);
      z = range(-4.5, 2.6);
      length = range(1.2, 3.2);
    }
    trails.push({ x, y, z, length, phase: rnd() * TAU });
  }

  const ivyMat = mat('#9cb86e', mossTex, 0.0, 0.90);
  applyWind(ivyMat, 0.06);
  instances(cube, ivyMat, 6100, (d, i) => {
    const t = trails[i % trails.length];
    const f = Math.floor(i / trails.length) / 37;
    d.position.set(
      t.x + Math.sin(f * 6.5 + t.phase) * 0.18 + range(-0.22, 0.22),
      t.y - f * t.length,
      t.z + Math.cos(f * 5.0 + t.phase) * 0.14 + range(-0.18, 0.18),
    );
    d.rotation.set(range(-0.5, 0.5), rnd() * TAU, range(-0.6, 0.6));
    const s = range(0.065, 0.19);
    d.scale.set(s * 1.35, s * 0.55, s);
    return new THREE.Color().setHSL(range(0.21, 0.30), range(0.25, 0.44), range(0.22, 0.46));
  }, true);

  for (let i = 0; i < 24; i++) {
    const t = trails[i];
    cable([[t.x, t.y, t.z], [t.x + 0.14, t.y - t.length * 0.5, t.z], [t.x - 0.05, t.y - t.length, t.z + 0.12]], 0.02, m.moss);
  }

  instances(cube, m.moss, 400, d => {
    const onMech = rnd() < 0.48;
    if (onMech) {
      d.position.set(range(-4.1, -0.6), range(5.8, 6.7), range(-3.1, -1.3));
    } else {
      d.position.set(range(-6.0, 4.5), range(10.9, 11.4), range(-5.5, 3.8));
    }
    d.scale.set(range(0.14, 0.42), range(0.08, 0.20), range(0.14, 0.42));
    d.rotation.y = rnd() * TAU;
  }, false);

  // =========================================================================
  // TRUE 360° LUSH MISTY FOREST (Grounded rounded woodland canopies + mossy boulders!)
  // =========================================================================
  const treeSites = [];
  for (let i = 0; i < 290; i++) {
    const a = rnd() * TAU;
    const r = range(18, 120);
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    if (Math.abs(z - 5.95) < 5.5 || Math.abs(x - 10.5) < 4.8) continue;
    if (x > -15 && x < 14 && z > -11 && z < 24) continue;
    if (x < -5 && z > 5 && r < 34) continue;
    treeSites.push({ x, z, y: terrainH(x, z), h: range(10.0, 23.0), r: range(0.17, 0.40) });
  }
  const barkMat = mat('#4e4738', woodTex, 0.02, 0.95);
  instances(cylinder, barkMat, treeSites.length, (d, i) => {
    const t = treeSites[i];
    d.position.set(t.x, t.y + t.h * 0.45, t.z);
    d.scale.set(t.r, t.h, t.r);
  }, false);

  const canopyGeo = new THREE.IcosahedronGeometry(1, 1);
  const canopyMat = mat('#5c7852', mossTex, 0.0, 0.94);
  const clustersPerTree = 16;
  instances(canopyGeo, canopyMat, treeSites.length * clustersPerTree, (d, i) => {
    const t = treeSites[Math.floor(i / clustersPerTree)];
    const k = i % clustersPerTree;
    const tier = k / clustersPerTree;
    const ang = k * 2.39996 + t.x * 0.7;
    const spread = (0.85 - tier * 0.65) * (0.95 + t.h * 0.085);
    const rx = Math.cos(ang) * spread * range(0.15, 0.72);
    const rz = Math.sin(ang) * spread * range(0.15, 0.72);
    const cy = t.y + t.h * (0.34 + tier * 0.62);
    d.position.set(t.x + rx, cy, t.z + rz);
    d.rotation.set(range(-0.25, 0.25), rnd() * TAU, range(-0.25, 0.25));
    const sz = range(1.35, 2.45) * (1.15 - tier * 0.42);
    d.scale.set(sz * 1.25, sz * 0.78, sz * 1.15);
    return new THREE.Color().setHSL(
      range(0.24, 0.33),
      range(0.20, 0.34),
      range(0.17, 0.32) + tier * 0.07,
    );
  }, false);

  // Grounded organic woodland bushes & mossy hillocks sunk cleanly into the terrain
  instances(canopyGeo, canopyMat, 520, d => {
    const a = rnd() * TAU, r = range(12, 68);
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (Math.abs(z - 5.95) < 3.6 || Math.abs(x - 10.5) < 3.6 || (x > -8.5 && x < 7.5 && z > -7.5 && z < 7.5)) {
      d.scale.set(0.001, 0.001, 0.001);
      return null;
    }
    const s = range(0.65, 1.85);
    d.position.set(x, terrainH(x, z) + s * 0.22, z);
    d.rotation.set(range(-0.2, 0.2), rnd() * TAU, range(-0.2, 0.2));
    d.scale.set(s * 1.35, s * 0.62, s * 1.2);
    return new THREE.Color().setHSL(range(0.24, 0.32), 0.26, range(0.15, 0.28));
  }, false);

  // Industrial yard props for 360° storytelling
  for (const p of [[-8.2, 0.0, -5.2], [7.2, 0.0, -7.8], [-9.4, 0.0, 2.2]]) {
    const g = group([p[0], terrainH(p[0], p[2]) + 0.12, p[2]]);
    mesh(cylinder, m.rust, [0, 0.55, 0], [0.40, 1.1, 0.40], g);
    for (const y of [0.16, 0.92]) mesh(new THREE.TorusGeometry(0.41, 0.025, 4, 12), m.dark, [0, y, 0], [1, 1, 1], g, [Math.PI / 2, 0, 0]);
  }
  for (const x of [-16, 17]) {
    rod([x, 0, 3.2], [x, 8.2, 3.2], 0.10, m.rust);
    rod([x, 8.0, 3.2], [x + 1.1, 8.0, 3.2], 0.06, m.rust);
    box(m.beigeDark, [x + 1.1, 7.88, 3.2], [0.62, 0.16, 0.32]);
  }

  // =========================================================================
  // SHIMMERING VOLUMETRIC SUNBEAMS, MIST DRIFT, MECH STEAM, MOTES & WEATHER
  // =========================================================================
  const beamMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uColor: { value: new THREE.Color('#ffe9ad') },
      uOpacity: { value: 0.14 },
      uTime: wind.time,
    },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform vec3 uColor; uniform float uOpacity; uniform float uTime; varying vec2 vUv;
      void main(){
        float side = smoothstep(0.0, 0.32, vUv.x) * smoothstep(1.0, 0.68, vUv.x);
        float vert = smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.15, vUv.y);
        float streak = 0.68 + 0.32 * sin(vUv.x * 19.0 + sin(uTime * 0.55) * 0.8);
        gl_FragColor = vec4(uColor, side * vert * streak * uOpacity);
      }`,
  });
  for (const [px, py, pz, sx, sy, ry] of [
    [0.2, 5.4, 0.6, 4.4, 11.5, 0.55],
    [2.6, 4.6, 2.6, 4.8, 10.5, 0.48],
    [-1.4, 6.2, -0.9, 3.4, 9.5, 0.62],
  ]) {
    const bm = new THREE.Mesh(new THREE.PlaneGeometry(sx, sy), beamMat);
    bm.position.set(px, py, pz);
    bm.rotation.set(0.22, ry, -0.44);
    worldScene.add(bm);
  }

  // Pixel-art billowing cloud texture (organic multi-lobe puff, NearestFilter!)
  const puffTex = canvasTexture(32, 32, g => {
    const lobes = [[16, 16, 12], [11, 17, 9], [21, 17, 8.5], [15, 11, 8.5], [17, 21, 8]];
    for (let y = 0; y < 32; y++) {
      for (let x = 0; x < 32; x++) {
        let d = 0;
        for (const [cx, cy, rad] of lobes) {
          const r = Math.hypot(x - cx, y - cy) / rad;
          if (r < 1) d = Math.max(d, Math.pow(1 - r, 1.55));
        }
        if (d > 0.04) {
          const shade = 215 + Math.round((1 - y / 32) * 32);
          g.fillStyle = `rgba(${shade},${shade + 4},${shade - 2},${(d * 0.72).toFixed(3)})`;
          g.fillRect(x, y, 1, 1);
        }
      }
    }
  }).texture;
  // Twin dorsal exhaust stack smoke plumes + pressurized chest/forearm hydraulic steam puffs!
  const steam = [];
  for (let i = 0; i < 34; i++) {
    const isStack = i < 24;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({
      map: puffTex,
      color: isStack ? '#d4ded4' : '#e6f0e4',
      transparent: true,
      opacity: 0,
      depthWrite: false,
    }));
    worldScene.add(sp);
    steam.push({ sp, isStack, phase: (i / (isStack ? 24 : 10)), side: i % 2 ? 1 : -1, drift: range(-0.4, 0.4) });
  }
  // Drifting low emerald forest mist wisps along the secondary track corridor!
  const mist = [];
  for (let i = 0; i < 12; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({
      map: puffTex, color: '#9abca6', transparent: true, opacity: 0.16, depthWrite: false,
    }));
    sp.scale.set(range(6, 12), range(2.8, 5.0), 1);
    worldScene.add(sp);
    mist.push({ sp, x: range(8.5, 16.5), y: range(1.4, 3.2), z: range(-26, 2), speed: range(0.25, 0.55), phase: rnd() * TAU });
  }

  // Sunlit pollen / dust motes
  const moteGeo = new THREE.BufferGeometry();
  const motePos = new Float32Array(260 * 3);
  const moteBase = [];
  for (let i = 0; i < 260; i++) {
    const p = [range(-6, 8), range(0.8, 8.5), range(-4, 7)];
    moteBase.push(p);
    motePos.set(p, i * 3);
  }
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  const motes = new THREE.Points(moteGeo, new THREE.PointsMaterial({
    color: '#ffe9aa', size: 0.044, transparent: true, opacity: 0.72, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  worldScene.add(motes);

  // Midnight rain & fireflies
  const rainPos = new Float32Array(600 * 6);
  const rainBase = [];
  for (let i = 0; i < 600; i++) rainBase.push([range(-18, 18), range(0, 16), range(-16, 16)]);
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const rain = new THREE.LineSegments(rainGeo, new THREE.LineBasicMaterial({
    color: '#9fd0e6', transparent: true, opacity: 0.30, depthWrite: false,
  }));
  rain.visible = false;
  worldScene.add(rain);

  const butterflies = [];
  for (let i = 0; i < 8; i++) {
    const g = group([0, 0, 0]);
    const wMat = mat(i % 2 ? '#e6d895' : '#cf8253');
    wMat.side = THREE.DoubleSide;
    const left = mesh(new THREE.PlaneGeometry(0.12, 0.16), wMat, [-0.05, 0, 0], [1, 1, 1], g, null, false);
    const right = mesh(new THREE.PlaneGeometry(0.12, 0.16), wMat, [0.05, 0, 0], [1, 1, 1], g, null, false);
    butterflies.push({ g, left, right, phase: rnd() * TAU });
  }

  const fireGeo = new THREE.BufferGeometry();
  const firePos = new Float32Array(32 * 3);
  fireGeo.setAttribute('position', new THREE.BufferAttribute(firePos, 3));
  const fireflies = new THREE.Points(fireGeo, new THREE.PointsMaterial({
    color: '#aaff8a', size: 0.065, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  fireflies.visible = false;
  worldScene.add(fireflies);

  // =========================================================================
  // HD-2D PIXEL-ART RENDER TARGET + BAYER DITHER (NO setViewport — Retina safe!)
  // =========================================================================
  let pixelHeight = 540;
  const pixelTarget = new THREE.WebGLRenderTarget(960, 540, {
    minFilter: THREE.NearestFilter,
    magFilter: THREE.NearestFilter,
    type: THREE.HalfFloatType,
    depthBuffer: true,
    stencilBuffer: false,
  });
  pixelTarget.texture.generateMipmaps = false;

  const screenUniforms = {
    tPixel: { value: pixelTarget.texture },
    uSize: { value: new THREE.Vector2(960, 540) },
  };
  const outputMaterial = new THREE.ShaderMaterial({
    uniforms: screenUniforms,
    depthTest: false,
    depthWrite: false,
    toneMapped: true,
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: `uniform sampler2D tPixel; uniform vec2 uSize; varying vec2 vUv;
      float bayer(vec2 p){
        vec2 a = mod(floor(p), 2.0);
        vec2 b = mod(floor(p / 2.0), 2.0);
        float lo = 2.0 * a.x + 3.0 * a.y - 4.0 * a.x * a.y;
        float hi = 2.0 * b.x + 3.0 * b.y - 4.0 * b.x * b.y;
        return (4.0 * lo + hi + 0.5) / 16.0 - 0.5;
      }
      void main(){
        vec3 c = texture2D(tPixel, vUv).rgb;
        float d = bayer(vUv * uSize);
        gl_FragColor = vec4(max(vec3(0.0), c + d / 210.0), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), outputMaterial);
  quad.frustumCulled = false;
  quad.renderOrder = -10000;
  ctx.scene.add(quad);

  const drawingSize = new THREE.Vector2();
  let inWorldRender = false;
  quad.onBeforeRender = (r, host, liveCamera) => {
    if (inWorldRender) return;
    r.getDrawingBufferSize(drawingSize);
    const aspect = drawingSize.x / Math.max(1, drawingSize.y);
    const h = resolution === 3 ? Math.max(1, Math.round(drawingSize.y)) : pixelHeight;
    const w = Math.max(1, Math.round(h * aspect));
    if (pixelTarget.width !== w || pixelTarget.height !== h) {
      pixelTarget.setSize(w, h);
      screenUniforms.uSize.value.set(w, h);
    }
    const prevTarget = r.getRenderTarget();
    const prevFace = r.getActiveCubeFace();
    const prevMip = r.getActiveMipmapLevel();
    const prevScissor = r.getScissorTest();
    const prevTone = r.toneMapping;
    const prevXr = r.xr.enabled;
    inWorldRender = true;
    try {
      r.xr.enabled = false;
      r.toneMapping = THREE.NoToneMapping;
      r.setRenderTarget(pixelTarget);
      r.setScissorTest(false);
      r.clear();
      r.render(worldScene, liveCamera);
    } finally {
      r.setRenderTarget(prevTarget, prevFace, prevMip);
      r.setScissorTest(prevScissor);
      r.toneMapping = prevTone;
      r.xr.enabled = prevXr;
      inWorldRender = false;
    }
  };

  // =========================================================================
  // THEMES, VISTAS, INTERACTIVE CONTROLS & LIVE CRT TELEMETRY
  // =========================================================================
  const themes = [
    { name: 'Sunlit Overgrowth', sky: '#354f41', skyTop: '#253d34', skyHor: '#5a7a64', fog: 0.015, sun: '#fff1ca', power: 3.75, hemi: '#9bc4aa', ground: '#1f3026', ambient: 1.25, pos: [13.5, 19.5, 13.0], beam: '#ffe9ad', beamOp: 0.14, rim: 0.85, lamp: 4.2 },
    { name: 'Golden Dusk', sky: '#3a2f42', skyTop: '#1f1c38', skyHor: '#a4644e', fog: 0.017, sun: '#ffb25c', power: 4.1, hemi: '#916e7e', ground: '#221a28', ambient: 0.94, pos: [17.0, 9.2, 10.5], beam: '#ffb060', beamOp: 0.17, rim: 0.62, lamp: 5.8 },
    { name: 'Midnight Diagnostics', sky: '#0c162b', skyTop: '#050a18', skyHor: '#182b4a', fog: 0.0195, sun: '#8cb2ff', power: 0.65, hemi: '#3d547d', ground: '#0c1322', ambient: 0.55, pos: [-10.0, 19.0, 9.0], beam: '#73b3ff', beamOp: 0.045, rim: 0.42, lamp: 7.5 },
    { name: 'Misty Morning', sky: '#7a9488', skyTop: '#56756b', skyHor: '#b3cbbd', fog: 0.023, sun: '#fff4d4', power: 2.65, hemi: '#bad2c6', ground: '#30483e', ambient: 1.35, pos: [11.0, 14.0, 7.0], beam: '#fff3cf', beamOp: 0.16, rim: 0.95, lamp: 3.0 },
  ];

  function setTheme(index) {
    theme = index;
    const t = themes[index];
    worldScene.background.set(t.sky);
    worldScene.fog.color.set(t.sky);
    worldScene.fog.density = t.fog;
    skyUniforms.uTop.value.set(t.skyTop);
    skyUniforms.uHorizon.value.set(t.skyHor);
    sun.color.set(t.sun);
    sun.intensity = t.power;
    sun.position.set(...t.pos);
    hemi.color.set(t.hemi);
    hemi.groundColor.set(t.ground);
    hemi.intensity = t.ambient;
    opSplatUniforms.uSunDir.value.set(...t.pos).normalize();
    opSplatUniforms.uSunCol.value.set(t.sun);
    opSplatUniforms.uAmbCol.value.set(t.hemi);
    opSplatUniforms.uCrtPower.value = index === 2 ? 1.85 : 1.0;
    rimLight.intensity = t.rim;
    workLampLight.intensity = t.lamp;
    beamMat.uniforms.uColor.value.set(t.beam);
    beamMat.uniforms.uOpacity.value = t.beamOp;
    sunBounce.intensity = index === 2 ? 0.45 : 3.8;
    rain.visible = index === 2;
    fireflies.visible = index === 2;
    butterflies.forEach(b => { b.g.visible = index !== 2; });
    m.concrete.roughness = index === 2 ? 0.34 : 0.92;
    ctx.toast?.(t.name);
  }

  function startBoot() {
    bootStart = clock;
    ctx.toast?.('UNIT 07 // DIAGNOSTIC LINK ACTIVE');
  }

  ctx.onKey(key => {
    const k = String(key).toLowerCase();
    if (['1', '2', '3', '4'].includes(k)) setTheme(Number(k) - 1);
    if (k === '5') {
      resolution = (resolution + 1) % 4;
      pixelHeight = [540, 360, 720, 540][resolution];
      ctx.toast?.(['HD-2D 540p', 'Retro 360p', 'Fine 720p', 'Native Crisp'][resolution]);
    }
    if (k === 'v') {
      vista = (vista + 1) % vistas.length;
      transition = { start: clock, from: camera.position.clone(), target: controls.target.clone(), to: vistas[vista] };
      ctx.toast?.(vistas[vista][0]);
    }
    if (k === 'space' || k === ' ' || k === 'spacebar') startBoot();
  });

  ctx.onEvent?.((name, payload) => {
    if (name === 'boot') startBoot();
    if (name === 'theme') {
      const n = Number(payload?.index ?? payload);
      if (Number.isInteger(n) && n >= 0 && n < 4) setTheme(n);
    }
    if (name === 'vista') {
      const n = Number(payload?.index ?? payload);
      if (Number.isInteger(n) && n >= 0 && n < vistas.length) {
        vista = n;
        transition = { start: clock, from: camera.position.clone(), target: controls.target.clone(), to: vistas[vista] };
      }
    }
  });
  controls.addEventListener?.('start', () => { transition = null; });

  // Live CRT diagnostic canvas (updates at 8 Hz, reacts to live CPU/MEM + Boot Cycle!)
  let screenStamp = -1;
  function telemetry(t, system, boot) {
    const stamp = Math.floor(t * 8);
    if (stamp === screenStamp) return;
    screenStamp = stamp;
    const g = crt.g, w = 256, h = 192;
    const cpu = clamp(Number(system?.cpu_load) || 0, 0, 100);
    const mem = clamp(Number(system?.mem_percent) || 0, 0, 100);
    const mode = boot > 0 ? 2 : Math.floor(t / 9) % 3;

    g.fillStyle = mode === 2 ? '#031d36' : '#031c11';
    g.fillRect(0, 0, w, h);
    g.font = 'bold 12px monospace';
    g.fillStyle = mode === 2 ? '#78e8ff' : '#96ffc8';
    g.fillText('UNIT-07 // RAIL BAY LINK', 10, 18);
    g.fillRect(8, 24, 240, 2);

    g.font = 'bold 10px monospace';
    g.fillText(boot > 0 ? '> NEURAL BUS : ONLINE' : '> STANDBY / SYNC OK', 10, 39);

    if (mode === 0) {
      const lines = [
        'AUX POWER ........ NOMINAL',
        'HYDRAULICS ....... LOCKED',
        'OPTIC VISOR ...... ACTIVE',
        'STEAM VENT ....... 0.84 BAR',
        'UMBILICAL x6 ..... LINKED',
        'FOREST NET ....... IDLE',
      ];
      lines.forEach((s, i) => {
        g.fillStyle = i === Math.floor(t) % 6 ? '#dcffe9' : '#58cf8c';
        g.fillText(s, 10, 58 + i * 16);
      });
      g.fillStyle = '#9dffcc';
      g.fillText('> ' + (stamp % 6 < 3 ? 'READY _' : 'READY'), 10, 158);
    } else if (mode === 1) {
      g.strokeStyle = '#68ffa8';
      g.lineWidth = 2;
      const boxes = [
        [108, 48, 40, 24], [88, 76, 78, 42], [66, 79, 18, 52],
        [170, 79, 18, 52], [91, 122, 22, 34], [141, 122, 22, 34],
      ];
      for (const b of boxes) g.strokeRect(...b);
      g.fillStyle = '#c8ffd6';
      g.fillRect(114, 57, 28, 4);
      g.fillText('T-07', 14, 70);
      g.fillText('ARMOR', 14, 88);
      g.fillText('98.2%', 14, 102);
      g.fillStyle = '#ff9d6c';
      g.fillRect(121, 102, 10, 5);
    } else {
      g.strokeStyle = '#3688a8';
      g.lineWidth = 1.5;
      for (let r = 20; r < 66; r += 20) {
        g.beginPath(); g.arc(128, 104, r, 0, TAU); g.stroke();
      }
      g.beginPath();
      g.moveTo(62, 104); g.lineTo(194, 104);
      g.moveTo(128, 40); g.lineTo(128, 168);
      g.stroke();
      const a = t * 2.1;
      g.strokeStyle = '#8affff';
      g.beginPath();
      g.moveTo(128, 104);
      g.lineTo(128 + Math.cos(a) * 62, 104 + Math.sin(a) * 62);
      g.stroke();
      for (let i = 0; i < 6; i++) {
        g.fillStyle = `rgba(118,255,212,${0.4 + 0.6 * Math.max(0, Math.sin(t * 2.2 + i))})`;
        g.fillRect(82 + ((i * 37) % 94), 62 + ((i * 23) % 84), 4, 4);
      }
    }
    g.fillStyle = '#0f543d';
    g.fillRect(8, 170, 240, 16);
    g.fillStyle = '#b4ffd4';
    g.fillText(`CPU ${cpu.toFixed(0)}%   MEM ${mem.toFixed(0)}%`, 14, 182);

    g.fillStyle = 'rgba(0, 8, 4, 0.22)';
    for (let y = 0; y < h; y += 3) g.fillRect(0, y, w, 1);
    g.fillStyle = 'rgba(145, 255, 210, 0.11)';
    g.fillRect(0, (t * 25) % 192, w, 3);
    crt.texture.needsUpdate = true;
  }
  telemetry(0, ctx.system, 0);

  ctx.onTick(({ elapsed, dt, system }) => {
    clock = Number.isFinite(elapsed) ? elapsed : clock + (dt || 0.016);
    const t = clock;
    const age = t - bootStart;
    const boot = age >= 0 && age < 6 ? Math.sin(Math.PI * age / 6) : 0;

    wind.time.value = t;
    wind.gust.value = boot;

    // Living mech standby breath + spinning turbine fan + dramatic wake sequence
    head.rotation.y = 0.16 + Math.sin(t * 0.24) * 0.03 + boot * 0.24;
    head.rotation.x = 0.12 - boot * 0.14;
    torso.rotation.x = 0.16 - boot * 0.035 + Math.sin(t * 0.5) * 0.008;
    chestFan.rotation.z = t * (1.8 + boot * 8.5);
    arms[1].rotation.x = -boot * 0.14 + Math.sin(t * 0.45) * 0.01;
    tool.rotation.z = Math.sin(t * 0.6) * 0.04 + boot * Math.sin(t * 4.5) * 0.25;

    m.green.emissiveIntensity = 3.9 + Math.sin(t * 1.5) * 0.55 + boot * 5.2;
    visorLight.intensity = (theme === 2 ? 9.5 : 6.4) + Math.sin(t * 1.5) * 0.6 + boot * 7.5;
    crtLight.intensity = (theme === 2 ? 8.0 : 3.4) + boot * 4.5;
    m.amber.emissiveIntensity = 2.8 + boot * (2.4 + Math.sin(t * 9));
    coreLight.intensity = 2.2 + Math.sin(t * 2.1) * 0.35 + boot * 1.8;

    // Gently pulsing railway signal beacon & swaying caged work-lamp
    const sigPulse = 0.4 + 0.6 * Math.max(0, Math.sin(t * 1.9));
    signalLight.intensity = (theme === 2 ? 4.8 : 2.2) * sigPulse;
    const bS = 0.105 * (0.88 + sigPulse * 0.20);
    signalBeacon.scale.set(bS, bS, bS * 0.75);
    workLamp.rotation.z = Math.sin(t * 0.72) * 0.035;
    hook.rotation.z = Math.sin(t * 0.38) * 0.018;

    // Operator subtle breathing + head nod + typing at console
    upperBody.rotation.x = -0.11 + Math.sin(t * 1.1) * 0.012;
    opHead.rotation.y = 0.08 + Math.sin(t * 0.55) * 0.045;
    hands.forEach((h, i) => {
      h.rotation.x = Math.sin(t * 5.2 + i * 2.1) * 0.025 + Math.sin(t * 9.3 + i) * 0.009;
    });

    telemetry(t, system ?? ctx.system, boot);

    // Lazy backlit exhaust smoke from mech shoulder stacks + pressurized hydraulic steam puffs!
    for (let i = 0; i < steam.length; i++) {
      const st = steam[i], s = st.sp;
      if (st.isStack) {
        const life = (t * 0.14 + st.phase) % 1;
        // Originates cleanly right from the twin shoulder exhaust vents in world space
        const bx = st.side < 0 ? -3.05 : -0.92;
        const bz = st.side < 0 ? -1.45 : -2.15;
        const curlX = life * 1.65 + Math.sin(t * 0.9 + i * 1.3) * (0.22 + life * 0.45);
        const curlZ = life * 0.55 + Math.cos(t * 0.7 + i) * (0.15 + life * 0.30);
        s.position.set(bx + curlX, 6.75 + life * 4.2, bz + curlZ);
        const sz = 0.48 + life * 2.15;
        s.scale.set(sz * 1.15, sz * 0.95, 1);
        const fade = Math.sin(Math.pow(life, 0.72) * Math.PI);
        const dayBoost = theme === 2 ? 0.24 : 0.44;
        s.material.opacity = fade * (dayBoost + boot * 0.26);
        s.material.color.set(theme === 1 ? '#f2c89b' : theme === 2 ? '#6e94a8' : '#dde6d6');
      } else {
        // Periodic warm hydraulic steam hiss from chest fan & left forearm cradle valve
        const life = (t * 0.28 + st.phase) % 1;
        const valve = st.side < 0;
        const bx = valve ? -3.65 : -1.55;
        const by = valve ? 3.25 : 4.65;
        const bz = valve ? 0.15 : -0.55;
        s.position.set(
          bx + (valve ? 0.45 : 0.75) * life + st.drift * life,
          by + life * 1.85,
          bz + 0.55 * life,
        );
        const sz = 0.28 + life * 1.25;
        s.scale.set(sz, sz * 0.88, 1);
        const hiss = 0.30 + 0.70 * Math.pow(Math.max(0, Math.sin(t * 0.55 + (valve ? 0 : 2.1))), 2);
        s.material.opacity = Math.sin(life * Math.PI) * (0.34 * hiss + boot * 0.35);
      }
    }

    // Slow drifting mist clouds down the secondary railway forest corridor
    for (let i = 0; i < mist.length; i++) {
      const w = mist[i];
      const z = ((w.z + t * w.speed + 26) % 28) - 26;
      w.sp.position.set(w.x + Math.sin(t * 0.2 + w.phase) * 0.8, w.y, z);
      w.sp.material.opacity = (theme === 3 ? 0.26 : theme === 2 ? 0.09 : 0.16) * Math.sin(clamp((z + 26) / 28, 0, 1) * Math.PI);
    }

    for (let i = 0; i < moteBase.length; i++) {
      const p = moteBase[i];
      motePos[i * 3] = p[0] + Math.sin(t * 0.18 + i) * 0.42;
      motePos[i * 3 + 1] = p[1] + Math.sin(t * 0.22 + i * 3) * 0.24;
      motePos[i * 3 + 2] = p[2] + Math.cos(t * 0.15 + i) * 0.34;
    }
    moteGeo.attributes.position.needsUpdate = true;
    motes.material.opacity = theme === 2 ? 0.14 : 0.70;

    butterflies.forEach((b, i) => {
      const a = t * 0.24 + b.phase;
      b.g.position.set(3.5 + Math.sin(a) * 4.2, 1.5 + Math.sin(t * 0.8 + i) * 0.5, 3.2 + Math.cos(a * 0.7 + i) * 2.4);
      b.g.rotation.y = -a;
      b.left.rotation.y = Math.sin(t * 13 + i) * 0.82;
      b.right.rotation.y = -b.left.rotation.y;
    });

    if (theme === 2) {
      for (let i = 0; i < rainBase.length; i++) {
        const p = rainBase[i], y = ((p[1] - t * 9.5) % 16 + 16) % 16, k = i * 6;
        rainPos[k] = p[0] + y * 0.10; rainPos[k + 1] = y; rainPos[k + 2] = p[2];
        rainPos[k + 3] = rainPos[k] - 0.05; rainPos[k + 4] = y - 0.52; rainPos[k + 5] = p[2];
      }
      rainGeo.attributes.position.needsUpdate = true;
      for (let i = 0; i < 32; i++) {
        firePos[i * 3] = Math.sin(i * 17 + t * 0.15) * 9.5;
        firePos[i * 3 + 1] = 1.4 + Math.sin(t * 0.65 + i) * 0.75;
        firePos[i * 3 + 2] = Math.cos(i * 7 + t * 0.12) * 8.0;
      }
      fireGeo.attributes.position.needsUpdate = true;
      fireflies.material.opacity = 0.58 + Math.sin(t * 1.8) * 0.25;
    }

    if (transition) {
      const f = clamp((t - transition.start) / 1.5, 0, 1);
      const s = f * f * (3 - 2 * f);
      camera.position.lerpVectors(transition.from, transition.to[1], s);
      controls.target.lerpVectors(transition.target, transition.to[2], s);
      controls.update();
      if (f === 1) transition = null;
    }
  });
}
