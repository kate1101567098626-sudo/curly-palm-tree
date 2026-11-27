/* MOTORHAUS — Engineered to Move.
   Nissan Skyline GT-R studio film, Three.js.
   Full-bleed cinematic arrival: car first, brand copy only after it settles. */
import * as THREE from './three.module.js';
import { GLTFLoader } from './GLTFLoader.js';

const root = document.querySelector('[data-mh-hero]');
if (root) {
  try { boot(root); } catch (err) { fallback(root, err); }
}

function fallback(node, err) {
  if (err && window.console) console.error('[MOTORHAUS hero]', err);
  node.classList.add('is-fallback');
  revealCopy(node, true);
  const loader = node.querySelector('[data-mh-loader]');
  if (loader) loader.setAttribute('aria-hidden', 'true');
}

function revealCopy(node, instant) {
  if (instant) node.classList.add('is-instant');
  node.classList.add('is-revealed');
  try {
    if (!instant) sessionStorage.setItem('motorhaus.hero.seen', '1');
    else sessionStorage.setItem('motorhaus.hero.seen', '1');
  } catch (e) { /* private mode */ }
  node.dispatchEvent(new CustomEvent('motorhaus:hero-revealed', { bubbles: true }));
}

function boot(stage) {
  const canvas = stage.querySelector('[data-mh-canvas]');
  const loader = stage.querySelector('[data-mh-loader]');
  const replayBtn = stage.querySelector('[data-mh-replay]');
  const stageBtns = Array.from(stage.querySelectorAll('[data-mh-stage]'));
  const readout = stage.querySelector('[data-mh-readout]');
  const titleEl = stage.querySelector('[data-mh-title]');
  const textEl = stage.querySelector('[data-mh-text]');
  const copy = stage.querySelector('[data-hero-copy]');

  const RM = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mobileQ = window.matchMedia('(max-width: 760px)');
  const tabletQ = window.matchMedia('(max-width: 1180px)');

  let seen = false;
  try { seen = sessionStorage.getItem('motorhaus.hero.seen') === '1'; } catch (e) { seen = false; }

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  } catch (err) { fallback(stage, err); return; }
  if (!renderer.getContext()) { fallback(stage, null); return; }

  const compact = mobileQ.matches;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.04;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, compact ? 1.5 : 1.8));

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x07090b, 0.024);

  const camera = new THREE.PerspectiveCamera(31, 1, 0.1, 70);

  /* ---------- post: bloom, grade, planar reflection ---------- */
  let postOK = !compact && !RM;
  const reflOK = !compact && !RM;
  let rtMain = null, rtBright = null, rtBlurA = null, rtBlurB = null;
  let rtBloom2A = null, rtBloom2B = null;
  let reflRT = null;
  let postScene = null, postCam = null, postQuad = null;
  let brightMat = null, blurMat = null, compositeMat = null;
  const POST = { threshold: 1.28, knee: 0.3, strength: 0.2, wide: 0.1, vignette: 0.36, grain: 0.012 };

  /* planar reflection: virtual camera under the floor, projected into the floor shader */
  const reflCam = new THREE.PerspectiveCamera();
  const reflBias = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
  const reflTexMatrix = new THREE.Matrix4();
  const reflDir = new THREE.Vector3();
  const reflUp = new THREE.Vector3();
  const reflTarget = new THREE.Vector3();
  let floorGroup = null;
  let compositeTime = 0;
  renderer.shadowMap.autoUpdate = false;

  const quadVert = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

  if (postOK) {
    try {
      const opts = { type: THREE.HalfFloatType, depthBuffer: true, stencilBuffer: false };
      rtMain = new THREE.WebGLRenderTarget(2, 2, Object.assign({ samples: 2 }, opts));
      rtBright = new THREE.WebGLRenderTarget(2, 2, opts);
      rtBlurA = new THREE.WebGLRenderTarget(2, 2, opts);
      rtBlurB = new THREE.WebGLRenderTarget(2, 2, opts);
      rtBloom2A = new THREE.WebGLRenderTarget(2, 2, opts);
      rtBloom2B = new THREE.WebGLRenderTarget(2, 2, opts);
      if (reflOK) {
        reflRT = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, depthBuffer: true, stencilBuffer: false });
        reflRT.texture.minFilter = THREE.LinearFilter;
        reflRT.texture.magFilter = THREE.LinearFilter;
      }

      postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
      postScene = new THREE.Scene();
      postQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null);
      postQuad.frustumCulled = false;
      postScene.add(postQuad);

      brightMat = new THREE.ShaderMaterial({
        uniforms: { tMap: { value: null }, threshold: { value: POST.threshold }, knee: { value: POST.knee } },
        vertexShader: quadVert,
        fragmentShader: [
          'varying vec2 vUv;',
          'uniform sampler2D tMap; uniform float threshold; uniform float knee;',
          'void main(){',
          '  vec3 c = texture2D(tMap, vUv).rgb;',
          '  float l = max(c.r, max(c.g, c.b));',
          '  float w = smoothstep(threshold, threshold + knee, l);',
          '  gl_FragColor = vec4(c * w, 1.0);',
          '}'
        ].join('\n'),
        depthTest: false, depthWrite: false
      });

      blurMat = new THREE.ShaderMaterial({
        uniforms: { tMap: { value: null }, dir: { value: new THREE.Vector2(1, 0) } },
        vertexShader: quadVert,
        fragmentShader: [
          'varying vec2 vUv;',
          'uniform sampler2D tMap; uniform vec2 dir;',
          'void main(){',
          '  vec3 s = texture2D(tMap, vUv).rgb * 0.227027;',
          '  s += (texture2D(tMap, vUv + dir * 1.3846).rgb + texture2D(tMap, vUv - dir * 1.3846).rgb) * 0.3162162;',
          '  s += (texture2D(tMap, vUv + dir * 3.2307).rgb + texture2D(tMap, vUv - dir * 3.2307).rgb) * 0.0702702;',
          '  gl_FragColor = vec4(s, 1.0);',
          '}'
        ].join('\n'),
        depthTest: false, depthWrite: false
      });

      compositeMat = new THREE.ShaderMaterial({
        uniforms: {
          tBase: { value: null }, tBloom: { value: null }, tBloomW: { value: null },
          strength: { value: POST.strength }, wide: { value: POST.wide },
          vignette: { value: POST.vignette }, exposure: { value: renderer.toneMappingExposure },
          grain: { value: POST.grain }, time: { value: 0 },
          resolution: { value: new THREE.Vector2(1, 1) }
        },
        vertexShader: quadVert,
        fragmentShader: [
          'varying vec2 vUv;',
          'uniform sampler2D tBase; uniform sampler2D tBloom; uniform sampler2D tBloomW;',
          'uniform float strength; uniform float wide; uniform float vignette; uniform float exposure;',
          'uniform float grain; uniform float time; uniform vec2 resolution;',
          'vec3 aces(vec3 x){',
          '  mat3 inM = mat3(0.59719,0.07600,0.02840, 0.35458,0.90834,0.13383, 0.04823,0.01566,0.83777);',
          '  mat3 outM = mat3(1.60475,-0.10208,-0.00327, -0.53108,1.10813,-0.07276, -0.07367,-0.00605,1.07602);',
          '  vec3 v = inM * (x / 0.6);',
          '  vec3 a = v * (v + 0.0245786) - 0.000090537;',
          '  vec3 b = v * (0.983729 * v + 0.4329510) + 0.238081;',
          '  return clamp(outM * (a / b), 0.0, 1.0);',
          '}',
          'vec3 encode(vec3 c){',
          '  vec3 lo = c * 12.92;',
          '  vec3 hi = 1.055 * pow(max(c, vec3(0.0031308)), vec3(0.41666)) - 0.055;',
          '  return mix(lo, hi, step(vec3(0.0031308), c));',
          '}',
          'float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }',
          'void main(){',
          '  vec2 p = vUv - 0.5;',
          '  float r2 = dot(p, p);',
          /* very small lateral dispersion toward the frame edges */
          '  float ca = 0.0011 * r2;',
          '  vec3 base;',
          '  base.r = texture2D(tBase, vUv + p * ca).r;',
          '  base.g = texture2D(tBase, vUv).g;',
          '  base.b = texture2D(tBase, vUv - p * ca).b;',
          '  vec3 bloom = texture2D(tBloom, vUv).rgb * strength + texture2D(tBloomW, vUv).rgb * wide;',
          '  vec3 c = base + bloom;',
          '  c = aces(max(c, 0.0) * exposure);',
          '  float luma = dot(c, vec3(0.2126, 0.7152, 0.0722));',
          '  c = mix(vec3(luma), c, 1.06);',
          '  c = (c - 0.5) * 1.045 + 0.5;',
          '  c += vec3(-0.007, 0.001, 0.011) * (1.0 - smoothstep(0.0, 0.5, luma));',
          '  c += vec3(0.011, 0.005, -0.004) * smoothstep(0.55, 1.0, luma);',
          '  c = max(c, 0.0);',
          '  vec3 outc = encode(c);',
          '  float g = hash(vUv * resolution + fract(time) * 91.7) - 0.5;',
          '  outc += g * grain * (1.0 - 0.6 * luma);',
          '  float v = smoothstep(0.82, 0.22, length(p) * 1.22);',
          '  outc *= mix(1.0, v, vignette);',
          '  gl_FragColor = vec4(outc, 1.0);',
          '}'
        ].join('\n'),
        depthTest: false, depthWrite: false
      });
    } catch (err) {
      postOK = false;
      [rtMain, rtBright, rtBlurA, rtBlurB].forEach(t => { if (t) t.dispose(); });
      rtMain = rtBright = rtBlurA = rtBlurB = null;
      if (window.console) console.warn('[MOTORHAUS hero] post off', err);
    }
  }

  function resizePost(w, h) {
    if (!postOK || !rtMain) return;
    const dpr = renderer.getPixelRatio();
    const W = Math.max(2, Math.round(w * dpr));
    const H = Math.max(2, Math.round(h * dpr));
    rtMain.setSize(W, H);
    const bw = Math.max(2, Math.round(W * 0.5));
    const bh = Math.max(2, Math.round(H * 0.5));
    rtBright.setSize(bw, bh);
    rtBlurA.setSize(bw, bh);
    rtBlurB.setSize(bw, bh);
    const qw = Math.max(2, Math.round(W * 0.25));
    const qh = Math.max(2, Math.round(H * 0.25));
    rtBloom2A.setSize(qw, qh);
    rtBloom2B.setSize(qw, qh);
    compositeMat.uniforms.resolution.value.set(W, H);
    if (reflRT) reflRT.setSize(Math.max(2, Math.round(W * 0.5)), Math.max(2, Math.round(H * 0.5)));
  }

  /* render the set from a camera mirrored under the floor, projected back onto it */
  function renderReflection() {
    if (!reflOK || !reflRT || !floorGroup) return;
    reflectCamera();
    floorGroup.visible = false;
    renderer.setRenderTarget(reflRT);
    renderer.clear();
    renderer.render(scene, reflCam);
    renderer.setRenderTarget(null);
    floorGroup.visible = true;
  }

  function reflectCamera() {
    reflCam.fov = camera.fov;
    reflCam.aspect = camera.aspect;
    reflCam.near = camera.near;
    reflCam.far = camera.far;
    reflCam.updateProjectionMatrix();
    reflCam.position.set(camera.position.x, -camera.position.y, camera.position.z);
    camera.getWorldDirection(reflDir);
    reflTarget.copy(camera.position).add(reflDir);
    reflUp.set(0, 1, 0).applyQuaternion(camera.quaternion);
    reflUp.y = -reflUp.y;
    reflCam.up.copy(reflUp);
    reflCam.lookAt(reflTarget.x, -reflTarget.y, reflTarget.z);
    reflCam.updateMatrixWorld();
    reflCam.matrixWorldInverse.copy(reflCam.matrixWorld).invert();
    reflTexMatrix.multiplyMatrices(reflBias, reflCam.projectionMatrix);
    reflTexMatrix.multiply(reflCam.matrixWorldInverse);
  }

  function renderScene() {
    renderer.shadowMap.needsUpdate = true;
    renderReflection();
    if (!postOK || !rtMain) {
      renderer.setRenderTarget(null);
      renderer.render(scene, camera);
      return;
    }
    renderer.setRenderTarget(rtMain);
    renderer.clear();
    renderer.render(scene, camera);

    postQuad.material = brightMat;
    brightMat.uniforms.tMap.value = rtMain.texture;
    renderer.setRenderTarget(rtBright);
    renderer.clear();
    renderer.render(postScene, postCam);

    postQuad.material = blurMat;
    blurMat.uniforms.tMap.value = rtBright.texture;
    blurMat.uniforms.dir.value.set(1.0 / rtBright.width, 0);
    renderer.setRenderTarget(rtBlurA);
    renderer.clear();
    renderer.render(postScene, postCam);

    blurMat.uniforms.tMap.value = rtBlurA.texture;
    blurMat.uniforms.dir.value.set(0, 1.0 / rtBlurA.height);
    renderer.setRenderTarget(rtBlurB);
    renderer.clear();
    renderer.render(postScene, postCam);

    /* wide, quarter-res bloom for room-scale glow */
    blurMat.uniforms.tMap.value = rtBlurB.texture;
    blurMat.uniforms.dir.value.set(0, 0);
    renderer.setRenderTarget(rtBloom2A);
    renderer.clear();
    renderer.render(postScene, postCam);

    blurMat.uniforms.tMap.value = rtBloom2A.texture;
    blurMat.uniforms.dir.value.set(1.6 / rtBloom2A.width, 0);
    renderer.setRenderTarget(rtBloom2B);
    renderer.clear();
    renderer.render(postScene, postCam);

    blurMat.uniforms.tMap.value = rtBloom2B.texture;
    blurMat.uniforms.dir.value.set(0, 1.6 / rtBloom2B.height);
    renderer.setRenderTarget(rtBloom2A);
    renderer.clear();
    renderer.render(postScene, postCam);

    postQuad.material = compositeMat;
    compositeMat.uniforms.tBase.value = rtMain.texture;
    compositeMat.uniforms.tBloom.value = rtBlurB.texture;
    compositeMat.uniforms.tBloomW.value = rtBloom2A.texture;
    compositeMat.uniforms.time.value = compositeTime;
    renderer.setRenderTarget(null);
    renderer.clear();
    renderer.render(postScene, postCam);
  }

  /* ---------- studio backdrop ---------- */
  const bg = document.createElement('canvas');
  bg.width = 8; bg.height = 512;
  {
    const g = bg.getContext('2d');
    const grad = g.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0, '#1a2026');
    grad.addColorStop(0.38, '#0e1216');
    grad.addColorStop(0.7, '#080b0d');
    grad.addColorStop(1, '#040506');
    g.fillStyle = grad; g.fillRect(0, 0, 8, 512);
  }
  const bgTex = new THREE.CanvasTexture(bg);
  bgTex.colorSpace = THREE.SRGBColorSpace;
  scene.background = bgTex;

  /* ---------- environment ---------- */
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const envScene = new THREE.Scene();
  const envPlane = (color, mult, w, h, x, y, z, rx, rz, ry) => {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(mult), side: THREE.DoubleSide })
    );
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx || 0, ry || 0, rz || 0);
    envScene.add(mesh);
  };
  /* broad fill */
  envPlane(0xffffff, 3.1, 26, 2.4, 0, 8.4, 2.4, Math.PI / 2, 0);
  envPlane(0xdfeaff, 1.9, 9, 4.6, -10, 4.6, 1, 0, Math.PI / 2.4);
  envPlane(0xffc48a, 1.25, 8, 3.6, 9, 3.6, -1, 0, -Math.PI / 2.6);
  envPlane(0x93a7b8, 0.45, 26, 16, 0, 2, -13, 0, 0);
  /* broad, dim side fill: reveals the flank without flattening it */
  envPlane(0x8fa6ba, 0.42, 14, 6.5, 7.5, 3.2, 6.0, 0, 0, -Math.PI / 2);
  envPlane(0x050607, 0.32, 30, 30, 0, -3.5, 0, -Math.PI / 2, 0);
  /* crisp softbox strips: the long highlight lines that sell automotive paint */
  envPlane(0xffffff, 3.9, 20, 0.4, 0, 8.0, -2.2, Math.PI / 2, 0);
  envPlane(0xf2f7ff, 4.4, 0.42, 7.5, -7.4, 4.4, 1.4, 0, 0, Math.PI / 2);
  envPlane(0xfff0d8, 3.2, 0.34, 6.4, 7.8, 3.4, -0.8, 0, 0, -Math.PI / 2);
  envPlane(0xe8f2ff, 2.2, 13, 0.26, 0, 2.1, 7.4, 0, 0, Math.PI);
  envPlane(0xffffff, 2.6, 9, 0.22, -3.4, 5.6, 5.2, 0.35, 0.2, 0.5);
  /* narrow architectural bars: the long vertical highlight lines on the flanks */
  envPlane(0xffffff, 4.6, 0.16, 9.2, -5.2, 4.6, -5.4, 0, 0, Math.PI / 2);
  envPlane(0xe8f0ff, 3.8, 0.14, 8.4, 4.6, 4.4, -5.8, 0, 0, -Math.PI / 2);
  envPlane(0xfff3e2, 2.4, 0.12, 6.2, 10.6, 3.4, -3.2, 0, 0, -Math.PI / 2);
  /* one restrained emerald accent, far off axis */
  envPlane(0x3fd6b4, 0.8, 0.12, 5.4, -13.4, 3.0, -2.0, 0, 0, Math.PI / 2);
  /* low rear strip and soft floor bounce */
  envPlane(0xdfe9f4, 1.4, 8.4, 0.16, 0, 0.55, -9.4, 0, 0, 0);
  envPlane(0x93a7b8, 0.5, 22, 0.4, 0, 1.4, 9.0, 0, 0, Math.PI);
  /* broad camera-side fill: keeps the nose and hood from going to silhouette */
  envPlane(0xe6eef7, 0.6, 22, 9, 0, 4.2, 13, 0, 0, Math.PI);
  const envRT = pmrem.fromScene(envScene, 0.055);
  scene.environment = envRT.texture;
  scene.environmentIntensity = 1.12;
  envScene.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });

  /* ---------- atmospheric halo ---------- */
  const halo = document.createElement('canvas');
  halo.width = halo.height = 256;
  {
    const g = halo.getContext('2d');
    const grd = g.createRadialGradient(128, 118, 8, 128, 128, 128);
    grd.addColorStop(0, 'rgba(255,206,158,.36)');
    grd.addColorStop(0.42, 'rgba(160,178,192,.12)');
    grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd; g.fillRect(0, 0, 256, 256);
  }
  const haloTex = new THREE.CanvasTexture(halo);
  const haloMat = new THREE.SpriteMaterial({ map: haloTex, transparent: true, depthWrite: false, opacity: 0.6, blending: THREE.AdditiveBlending });
  const haloEl = new THREE.Sprite(haloMat);
  haloEl.position.set(-0.4, 1.7, -8);
  haloEl.scale.set(15, 8.4, 1);
  scene.add(haloEl);

  /* ---------- lights ---------- */
  scene.add(new THREE.HemisphereLight(0x9fb4c4, 0x050607, 1.35));

  const key = new THREE.DirectionalLight(0xffffff, 2.65);
  key.position.set(6.5, 10, 7.5);
  key.castShadow = true;
  key.shadow.mapSize.set(compact ? 1024 : 2048, compact ? 1024 : 2048);
  key.shadow.camera.left = -6.5; key.shadow.camera.right = 6.5;
  key.shadow.camera.top = 5.5; key.shadow.camera.bottom = -3;
  key.shadow.camera.near = 1; key.shadow.camera.far = 32;
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.012;
  scene.add(key);

  const rim = new THREE.DirectionalLight(0x8fc4ff, 1.7);
  rim.position.set(-7.5, 5.5, -6.5);
  scene.add(rim);

  const rimWarm = new THREE.DirectionalLight(0xffb377, 0.9);
  rimWarm.position.set(8.5, 3.4, -4.5);
  scene.add(rimWarm);

  /* back rim separates the tail and roof from the dark backdrop */
  const rimRear = new THREE.DirectionalLight(0xc6dcf2, 2.1);
  rimRear.position.set(2.5, 3.2, -8.5);
  scene.add(rimRear);

  const wheelFill = new THREE.DirectionalLight(0xdfe9f2, 0.55);
  wheelFill.position.set(2.0, 0.9, 7.0);
  scene.add(wheelFill);

  const fill = new THREE.DirectionalLight(0xdbe8f2, 1.0);
  fill.position.set(-3.5, 2.6, 9.5);
  scene.add(fill);

  const frontal = new THREE.DirectionalLight(0xe9f1f8, 1.25);
  frontal.position.set(2.0, 3.4, 9.0);
  scene.add(frontal);

  const flank = new THREE.DirectionalLight(0xbcd2e4, 1.0);
  flank.position.set(-5.5, 3.4, 7.5);
  scene.add(flank);

  const sweep = new THREE.PointLight(0xffcfa0, 0, 18, 2);
  sweep.position.set(-4, 2.6, 3.4);
  scene.add(sweep);

  /* soft follow fill keeps the car readable while it crosses the dark left side */
  const travelRig = new THREE.Group();
  const travelFill = new THREE.DirectionalLight(0xd7e6f4, 0);
  travelFill.position.set(-2.6, 4.5, 7.0);
  const travelTarget = new THREE.Object3D();
  travelTarget.position.set(0, 0.6, 0);
  travelRig.add(travelFill, travelTarget);
  travelFill.target = travelTarget;
  scene.add(travelRig);

  /* ---------- studio floor + architectural set ---------- */
  floorGroup = new THREE.Group();
  scene.add(floorGroup);

  const floorCanvas = document.createElement('canvas');
  floorCanvas.width = floorCanvas.height = 512;
  {
    const g = floorCanvas.getContext('2d');
    g.fillStyle = '#6a6a6a'; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 240; i++) {
      const x = Math.random() * 512, y = Math.random() * 512;
      const r = 8 + Math.random() * 54;
      const v = 78 + Math.random() * 54;
      const grd = g.createRadialGradient(x, y, 0, x, y, r);
      grd.addColorStop(0, 'rgba(' + v + ',' + v + ',' + v + ',.05)');
      grd.addColorStop(1, 'rgba(' + v + ',' + v + ',' + v + ',0)');
      g.fillStyle = grd;
      g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    }
    g.globalAlpha = 0.07;
    g.strokeStyle = '#d2d2d2'; g.lineWidth = 1.2;
    for (let i = 0; i < 5; i++) {
      g.beginPath(); g.moveTo(0, 96 + i * 82); g.lineTo(512, 96 + i * 82); g.stroke();
    }
    g.globalAlpha = 1;
  }
  const floorRough = new THREE.CanvasTexture(floorCanvas);
  floorRough.wrapS = floorRough.wrapT = THREE.RepeatWrapping;
  floorRough.repeat.set(6, 6);

  const floorMat = new THREE.MeshPhysicalMaterial({
    color: 0x0a0d10, metalness: 0.68, roughness: 1, roughnessMap: floorRough,
    clearcoat: 0.5, clearcoatRoughness: 0.2, envMapIntensity: 0.5
  });
  floorMat.onBeforeCompile = shader => {
    shader.uniforms.tReflect = { value: reflRT ? reflRT.texture : null };
    shader.uniforms.reflMatrix = { value: reflTexMatrix };
    shader.uniforms.uRefl = { value: reflOK ? 1 : 0 };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWPos;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', [
        '#include <common>',
        'varying vec3 vWPos;',
        'uniform sampler2D tReflect;',
        'uniform mat4 reflMatrix;',
        'uniform float uRefl;'
      ].join('\n'))
      .replace('#include <opaque_fragment>', [
        '#include <opaque_fragment>',
        'if (uRefl > 0.001) {',
        '  vec3 vdir = normalize(cameraPosition - vWPos);',
        '  vec4 rc = reflMatrix * vec4(vWPos, 1.0);',
        '  vec2 ruv = clamp(rc.xy / max(rc.w, 0.0001), 0.001, 0.999);',
        '  float fres = 0.05 + 0.95 * pow(1.0 - clamp(vdir.y, 0.0, 1.0), 4.5);',
        '  float n = roughnessFactor;',
        '  vec2 sp = vec2(0.0009 + n * 0.0034);',
        '  vec3 refl = texture2D(tReflect, ruv).rgb * 0.42;',
        '  refl += texture2D(tReflect, ruv + sp).rgb * 0.145;',
        '  refl += texture2D(tReflect, ruv - sp).rgb * 0.145;',
        '  refl += texture2D(tReflect, ruv + vec2(sp.x, 0.0)).rgb * 0.145;',
        '  refl += texture2D(tReflect, ruv - vec2(sp.x, 0.0)).rgb * 0.145;',
        '  refl *= vec3(0.80, 0.87, 0.93);',
        '  gl_FragColor.rgb += refl * fres * uRefl * 0.4;',
        '}'
      ].join('\n'));
    floorMat.userData.shader = shader;
  };

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(90, 72), floorMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.006;
  ground.receiveShadow = true;
  floorGroup.add(ground);

  /* ---------- set dressing ---------- */
  const setGroup = new THREE.Group();
  scene.add(setGroup);

  const setMat = new THREE.MeshStandardMaterial({ color: 0x090c10, roughness: 0.68, metalness: 0.5, envMapIntensity: 0.32 });
  const setDark = new THREE.MeshStandardMaterial({ color: 0x07090b, roughness: 0.88, metalness: 0.16 });
  const stripMatBase = (color, mult) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(mult) });

  function setBox(w, h, d, x, y, z, mat) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    setGroup.add(m);
    return m;
  }
  function lightStrip(w, h, d, x, y, z, color, mult) {
    const m = setBox(w, h, d, x, y, z, stripMatBase(color, mult));
    return m;
  }

  /* the back wall fades into the floor so the cyc joint never reads as a hard seam */
  const wallCanvas = document.createElement('canvas');
  wallCanvas.width = 8; wallCanvas.height = 256;
  {
    const g = wallCanvas.getContext('2d');
    const grd = g.createLinearGradient(0, 0, 0, 256);
    grd.addColorStop(0, '#0a0e12');
    grd.addColorStop(0.58, '#050708');
    grd.addColorStop(0.84, '#020303');
    grd.addColorStop(1, '#010101');
    g.fillStyle = grd; g.fillRect(0, 0, 8, 256);
  }
  const wallTex = new THREE.CanvasTexture(wallCanvas);
  wallTex.colorSpace = THREE.SRGBColorSpace;
  const wallMat = new THREE.MeshStandardMaterial({ map: wallTex, color: 0xffffff, roughness: 0.9, metalness: 0.14 });
  const backWall = new THREE.Mesh(new THREE.PlaneGeometry(70, 20), wallMat);
  backWall.position.set(0, 7.4, -16.5);
  setGroup.add(backWall);

  /* vertical fins give the dark background parallax and catch the strip light */
  for (let i = -17; i <= 17; i++) {
    const x = i * 1.95;
    if (Math.abs(x - 2.3) < 6.9) continue;
    setBox(0.16, 13.5, 0.5, x, 6.6, -15.9, setMat);
  }

  /* portal frame around the car */
  const PORTAL_X = 2.3;
  setBox(0.62, 8.4, 0.7, PORTAL_X - 6.7, 4.2, -15.0, setMat);
  setBox(0.62, 8.4, 0.7, PORTAL_X + 6.7, 4.2, -15.0, setMat);
  setBox(15.4, 0.16, 0.9, PORTAL_X, 0.09, -15.0, setDark);

  /* soft wash inside the portal */
  const wash = document.createElement('canvas');
  wash.width = 256; wash.height = 256;
  {
    const g = wash.getContext('2d');
    const grd = g.createRadialGradient(128, 168, 10, 128, 150, 190);
    grd.addColorStop(0, 'rgba(150,168,186,.13)');
    grd.addColorStop(0.55, 'rgba(96,112,128,.045)');
    grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd; g.fillRect(0, 0, 256, 256);
  }
  const washTex = new THREE.CanvasTexture(wash);
  washTex.colorSpace = THREE.SRGBColorSpace;
  const washMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(12.6, 7.6),
    new THREE.MeshBasicMaterial({ map: washTex, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending })
  );
  washMesh.position.set(PORTAL_X, 3.9, -16.1);
  setGroup.add(washMesh);

  /* key light strips */
  lightStrip(0.04, 7.0, 0.05, PORTAL_X - 6.15, 3.9, -15.35, 0xdfe8f2, 0.75);
  lightStrip(0.04, 7.0, 0.05, PORTAL_X + 6.15, 3.9, -15.35, 0xdfe8f2, 0.75);
  lightStrip(0.05, 7.8, 0.05, -11.6, 4.2, -14.6, 0xe8f2ff, 0.95);
  lightStrip(0.05, 7.8, 0.05, 15.6, 4.2, -14.6, 0xe8f2ff, 0.95);
  lightStrip(33, 0.04, 0.05, 1, 0.07, -15.3, 0xbfd6e6, 0.55);

  /* atmospheric shafts from the overhead rig */
  const shaftMat = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(0xa8c2d8) }, uOpacity: { value: 0.018 } },
    vertexShader: [
      'varying vec2 vUv; varying vec3 vN; varying vec3 vV;',
      'void main(){',
      '  vUv = uv;',
      '  vec4 wp = modelMatrix * vec4(position, 1.0);',
      '  vN = normalize(mat3(modelMatrix) * normal);',
      '  vV = normalize(cameraPosition - wp.xyz);',
      '  gl_Position = projectionMatrix * viewMatrix * wp;',
      '}'
    ].join('\n'),
    fragmentShader: [
      'varying vec2 vUv; varying vec3 vN; varying vec3 vV;',
      'uniform vec3 uColor; uniform float uOpacity;',
      'void main(){',
      '  float a = smoothstep(0.0, 0.45, vUv.y) * (1.0 - smoothstep(0.84, 1.0, vUv.y));',
      '  float edge = 1.0 - abs(dot(normalize(vN), normalize(vV)));',
      '  gl_FragColor = vec4(uColor * a * edge * edge * uOpacity, 1.0);',
      '}'
    ].join('\n'),
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
  });
  [-3.4, 2.2, 8.0].forEach(x => {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 2.7, 8.6, 28, 1, true), shaftMat);
    shaft.position.set(x, 4.3, -7.4);
    setGroup.add(shaft);
  });

  /* haze cards for depth between car and wall */
  const haze = document.createElement('canvas');
  haze.width = haze.height = 256;
  {
    const g = haze.getContext('2d');
    const grd = g.createRadialGradient(128, 128, 10, 128, 128, 126);
    grd.addColorStop(0, 'rgba(176,196,214,.5)');
    grd.addColorStop(0.5, 'rgba(140,158,176,.14)');
    grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd; g.fillRect(0, 0, 256, 256);
  }
  const hazeTex = new THREE.CanvasTexture(haze);
  [[-6.2, 3.2, -10.6, 18, 9, 0.075], [6.8, 2.4, -11.4, 15, 7.4, 0.055]].forEach(h => {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: hazeTex, transparent: true, opacity: h[5], depthWrite: false, blending: THREE.AdditiveBlending }));
    sp.position.set(h[0], h[1], h[2]);
    sp.scale.set(h[3], h[4], 1);
    setGroup.add(sp);
  });

  /* ---------- contact shadows ---------- */
  function radialShadow(strength) {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d');
    const grd = g.createRadialGradient(128, 128, 8, 128, 128, 126);
    grd.addColorStop(0, 'rgba(0,0,0,' + strength + ')');
    grd.addColorStop(0.45, 'rgba(0,0,0,' + (strength * 0.62) + ')');
    grd.addColorStop(0.76, 'rgba(0,0,0,' + (strength * 0.2) + ')');
    grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd; g.fillRect(0, 0, 256, 256);
    return new THREE.CanvasTexture(c);
  }
  const shTex = radialShadow(0.94);
  const shTexWide = radialShadow(0.6);
  const shadowRig = new THREE.Group();
  floorGroup.add(shadowRig);

  function shadowPlane(w, h, tex, opacity, y) {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: opacity, depthWrite: false })
    );
    m.rotation.x = -Math.PI / 2;
    m.position.y = y;
    m.renderOrder = 1;
    shadowRig.add(m);
    return m;
  }
  const contactWide = shadowPlane(9.4, 4.8, shTexWide, 0.42, 0.008);
  const contact = shadowPlane(5.3, 2.55, shTex, 0.86, 0.011);
  [[-1.52, 0.795], [-1.52, -0.795], [1.52, 0.795], [1.52, -0.795]].forEach(p => {
    const pad = shadowPlane(0.62, 0.36, shTex, 0.62, 0.013);
    pad.position.x = p[0];
    pad.position.z = p[1];
  });

  const pool = document.createElement('canvas');
  pool.width = pool.height = 256;
  {
    const g = pool.getContext('2d');
    const grd = g.createRadialGradient(128, 128, 6, 128, 128, 126);
    grd.addColorStop(0, 'rgba(255,255,255,.95)');
    grd.addColorStop(0.4, 'rgba(255,255,255,.36)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd; g.fillRect(0, 0, 256, 256);
  }
  const glowTex = new THREE.CanvasTexture(pool);
  const floorGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(4.8, 2.6),
    new THREE.MeshBasicMaterial({ map: glowTex, color: 0xd7e4ef, transparent: true, opacity: 0.0, depthWrite: false, blending: THREE.AdditiveBlending })
  );
  floorGlow.rotation.x = -Math.PI / 2;
  floorGlow.position.set(-3.5, 0.018, 0);
  floorGlow.renderOrder = 2;
  shadowRig.add(floorGlow);

  /* ---------- materials ---------- */
  /* fine flake grain breaks up the paint reflections the way real metallic does */
  const grainCanvas = document.createElement('canvas');
  grainCanvas.width = grainCanvas.height = 128;
  {
    const g = grainCanvas.getContext('2d');
    const img = g.createImageData(128, 128);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = 166 + Math.random() * 80;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
  }
  const paintGrain = new THREE.CanvasTexture(grainCanvas);
  paintGrain.wrapS = paintGrain.wrapT = THREE.RepeatWrapping;
  paintGrain.repeat.set(7, 7);

  /* grille mesh drawn once, reused by the fascia panels */
  const grilleCanvas = document.createElement('canvas');
  grilleCanvas.width = 128; grilleCanvas.height = 64;
  {
    const g = grilleCanvas.getContext('2d');
    g.fillStyle = '#10161c'; g.fillRect(0, 0, 128, 64);
    g.strokeStyle = 'rgba(160,176,190,.34)'; g.lineWidth = 1;
    for (let y = 3; y < 64; y += 6) {
      g.beginPath(); g.moveTo(0, y); g.lineTo(128, y); g.stroke();
    }
    g.strokeStyle = 'rgba(110,124,138,.26)';
    for (let x = 0; x < 128; x += 16) {
      g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 64); g.stroke();
    }
  }
  const grilleTex = new THREE.CanvasTexture(grilleCanvas);
  grilleTex.colorSpace = THREE.SRGBColorSpace;

  /* tire tread: circumferential grooves plus lateral sipes, used as bump */
  const treadCanvas = document.createElement('canvas');
  treadCanvas.width = 128; treadCanvas.height = 64;
  {
    const g = treadCanvas.getContext('2d');
    g.fillStyle = '#8a8a8a'; g.fillRect(0, 0, 128, 64);
    g.fillStyle = '#2c2c2c';
    [12, 24, 40, 52].forEach(y => g.fillRect(0, y, 128, 3));
    for (let x = 0; x < 128; x += 10) {
      g.fillStyle = 'rgba(40,40,40,.75)';
      g.fillRect(x, 0, 3, 64);
      g.fillStyle = 'rgba(190,190,190,.28)';
      g.fillRect(x + 3, 0, 2, 64);
    }
    g.fillStyle = 'rgba(20,20,20,.55)';
    for (let x = 0; x < 128; x += 20) g.fillRect(x + 5, 26, 7, 8);
  }
  const treadTex = new THREE.CanvasTexture(treadCanvas);
  treadTex.wrapS = treadTex.wrapT = THREE.RepeatWrapping;
  treadTex.repeat.set(30, 1);

  /* 2x2 carbon twill */
  const carbonCanvas = document.createElement('canvas');
  carbonCanvas.width = carbonCanvas.height = 128;
  {
    const g = carbonCanvas.getContext('2d');
    g.fillStyle = '#07090b'; g.fillRect(0, 0, 128, 128);
    for (let y = 0; y < 128; y += 8) {
      for (let x = 0; x < 128; x += 8) {
        const on = ((x / 8 + y / 8) % 4) < 2;
        g.fillStyle = on ? 'rgba(58,66,74,.5)' : 'rgba(15,18,21,.62)';
        g.fillRect(x, y, 8, 8);
      }
    }
    g.strokeStyle = 'rgba(120,134,146,.12)'; g.lineWidth = 1;
    for (let i = -128; i < 256; i += 16) {
      g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 128, 128); g.stroke();
    }
  }
  const carbonTex = new THREE.CanvasTexture(carbonCanvas);
  carbonTex.wrapS = carbonTex.wrapT = THREE.RepeatWrapping;
  carbonTex.repeat.set(3, 3);
  carbonTex.colorSpace = THREE.SRGBColorSpace;

  /* cross-drilled brake face */
  const discCanvas = document.createElement('canvas');
  discCanvas.width = discCanvas.height = 256;
  {
    const g = discCanvas.getContext('2d');
    g.fillStyle = '#3b4248'; g.fillRect(0, 0, 256, 256);
    g.translate(128, 128);
    for (let r = 46; r < 120; r += 12) {
      g.strokeStyle = 'rgba(18,22,26,.55)'; g.lineWidth = 2;
      g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.stroke();
    }
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * Math.PI * 2;
      const rr = 70 + (i % 3) * 16;
      g.fillStyle = 'rgba(10,12,14,.9)';
      g.beginPath(); g.arc(Math.cos(a) * rr, Math.sin(a) * rr, 2.6, 0, Math.PI * 2); g.fill();
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
  }
  const discTex = new THREE.CanvasTexture(discCanvas);
  discTex.colorSpace = THREE.SRGBColorSpace;

  const grillePanelMat = new THREE.MeshStandardMaterial({
    map: grilleTex, color: 0xffffff, metalness: 0.5, roughness: 0.52
  });

  const paint = new THREE.MeshPhysicalMaterial({
    color: 0x4d5762, metalness: 0.74, roughness: 0.38, roughnessMap: paintGrain,
    clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 2.35
  });
  const paintDeep = new THREE.MeshPhysicalMaterial({
    color: 0x171d22, metalness: 0.86, roughness: 0.26, clearcoat: 0.95, clearcoatRoughness: 0.06, envMapIntensity: 1.5
  });
  const carbon = new THREE.MeshPhysicalMaterial({
    color: 0x0b0e11, map: carbonTex, roughness: 0.46, metalness: 0.32,
    clearcoat: 0.85, clearcoatRoughness: 0.12, envMapIntensity: 1.1
  });
  const glass = new THREE.MeshPhysicalMaterial({
    color: 0x131e26, metalness: 0.28, roughness: 0.045,
    clearcoat: 1, clearcoatRoughness: 0.015, envMapIntensity: 2.8, side: THREE.DoubleSide
  });
  const chrome = new THREE.MeshPhysicalMaterial({ color: 0x9aa4ac, metalness: 1, roughness: 0.25, envMapIntensity: 1.1 });
  const rubber = new THREE.MeshStandardMaterial({
    color: 0x0a0b0c, roughness: 0.92, metalness: 0.02,
    bumpMap: treadTex, bumpScale: 0.012, side: THREE.DoubleSide
  });
  const rimMat = new THREE.MeshPhysicalMaterial({
    color: 0x9aa4ac, metalness: 0.92, roughness: 0.36, envMapIntensity: 1.05,
    clearcoat: 0.25, clearcoatRoughness: 0.18
  });
  const rimDark = new THREE.MeshStandardMaterial({ color: 0x101316, metalness: 0.8, roughness: 0.55, side: THREE.DoubleSide });
  const discMat = new THREE.MeshStandardMaterial({ color: 0x4a5157, map: discTex, metalness: 0.85, roughness: 0.42 });
  const caliperMat = new THREE.MeshPhysicalMaterial({ color: 0xa97a45, metalness: 0.7, roughness: 0.28, clearcoat: 0.6, clearcoatRoughness: 0.18 });
  /* rim lip: satin, not chrome — a continuous torus highlight was reading as a glowing ring */
  const lipMat = new THREE.MeshPhysicalMaterial({
    color: 0x596169, metalness: 0.85, roughness: 0.5, envMapIntensity: 0.5,
    clearcoat: 0.25, clearcoatRoughness: 0.3
  });
  const underMat = new THREE.MeshStandardMaterial({ color: 0x040506, roughness: 0.94, metalness: 0.08 });
  const drlMat = new THREE.MeshStandardMaterial({ color: 0xe4f1fa, emissive: 0xeaf6ff, emissiveIntensity: 0.5, roughness: 0.12, metalness: 0.1 });
  const projectorMat = new THREE.MeshStandardMaterial({ color: 0x0e151b, emissive: 0x9fc8ef, emissiveIntensity: 0.1, roughness: 0.12, metalness: 0.5 });
  const headlightLens = new THREE.MeshPhysicalMaterial({
    color: 0x2a3a46, metalness: 0.1, roughness: 0.03,
    clearcoat: 1, clearcoatRoughness: 0.01, envMapIntensity: 2.2,
    transparent: true, opacity: 0.42, depthWrite: false, side: THREE.DoubleSide
  });
  const tailMat = new THREE.MeshStandardMaterial({ color: 0xff4a36, emissive: 0xff2a18, emissiveIntensity: 0.45, roughness: 0.24 });
  const amberMat = new THREE.MeshStandardMaterial({ color: 0xd99a4e, emissive: 0x9a5720, emissiveIntensity: 0.3, roughness: 0.35, metalness: 0.45 });
  const lensMat = new THREE.MeshPhysicalMaterial({
    color: 0xdfe9f4, metalness: 0, roughness: 0.03, transparent: true, opacity: 0.22,
    clearcoat: 1, clearcoatRoughness: 0.01, envMapIntensity: 2.4, depthWrite: false
  });
  const projectorBarrelMat = new THREE.MeshStandardMaterial({ color: 0x14191e, metalness: 0.85, roughness: 0.36 });
  const projectorLensMat = new THREE.MeshPhysicalMaterial({
    color: 0x05080b, metalness: 0.7, roughness: 0.07, envMapIntensity: 1.3,
    clearcoat: 1, clearcoatRoughness: 0.03
  });
  const grilleMat = new THREE.MeshPhysicalMaterial({ color: 0x05070a, roughness: 0.62, metalness: 0.08, clearcoat: 0.6, clearcoatRoughness: 0.2 });

  /* ---------- downloaded model: Nissan Skyline GT-R ---------- */
  const car = new THREE.Group();
  scene.add(car);

  const modelRoot = new THREE.Group();
  car.add(modelRoot);

  const MODEL_SCALE = 0.0031;
  const MODEL_PITCH = 0.042;
  const frontWheels = [];
  const rearWheels = [];
  const steerGroups = [];
  const headSpots = [];
  const shadowPads = [];
  let modelReady = false;
  let frontWheelRadius = 0.45;
  let rearWheelRadius = 0.56;

  const carPaint = new THREE.MeshPhysicalMaterial({
    color: 0x2b5b93, metalness: 0.82, roughness: 0.27,
    clearcoat: 1, clearcoatRoughness: 0.035, envMapIntensity: 2.55
  });
  const carTrim = new THREE.MeshStandardMaterial({
    color: 0x07090b, roughness: 0.58, metalness: 0.3, envMapIntensity: 0.75
  });
  const carInterior = new THREE.MeshStandardMaterial({
    color: 0x0b0e11, roughness: 0.88, metalness: 0.06
  });
  const carTire = new THREE.MeshStandardMaterial({
    color: 0x090a0b, roughness: 0.94, metalness: 0.02
  });
  const carDisc = new THREE.MeshStandardMaterial({
    color: 0x59616a, metalness: 0.9, roughness: 0.34, envMapIntensity: 1.1
  });
  const carBadgeRed = new THREE.MeshStandardMaterial({
    color: 0x8e1212, metalness: 0.55, roughness: 0.3, emissive: 0x2a0000, emissiveIntensity: 0.2
  });
  const carUnder = new THREE.MeshStandardMaterial({
    color: 0x050607, roughness: 0.92, metalness: 0.12
  });

  function carPath(obj) {
    const parts = [];
    let p = obj;
    while (p) {
      if (p.name) parts.push(p.name);
      p = p.parent;
    }
    return parts.reverse().join('/').toLowerCase();
  }

  function carMaterial(mesh) {
    const s = carPath(mesh);
    if (s.includes('/reifen')) return carTire;
    if (s.includes('/felge')) return rimMat;
    if (s.includes('bremsanlage')) {
      if (s.includes('bremsscheibe')) return carDisc;
      if (s.includes('brembo') || s.includes('sattel') || s.includes('backen')) return caliperMat;
      return carUnder;
    }
    if (s.includes('light-etc/entity88')) {
      mesh.renderOrder = 2;
      return headlightLens;
    }
    if (s.includes('headlight')) {
      /* source model splits each lamp into lens, reflector, projector and DRL shells */
      const idxCount = mesh.geometry && mesh.geometry.index ? mesh.geometry.index.count : 0;
      if (idxCount === 60 || idxCount === 528) return drlMat;
      if (idxCount === 210 || idxCount === 132) return chrome;
      if (idxCount === 396) return projectorMat;
      if (idxCount === 246) {
        mesh.renderOrder = 2;
        return headlightLens;
      }
      return projectorMat;
    }
    if (s.includes('winker')) return amberMat;
    if (s.includes('tail-lamp') || s.includes('rear-lamp')) return tailMat;
    if (s.includes('back-mirro')) return glass;
    if (s.includes('gla') || s.includes('glas') || s.includes('glass') || s.includes('scheibe')) return glass;
    if (s.includes('interior')) {
      if (s.includes('handle')) return chrome;
      return carInterior;
    }
    if (s.includes('auspuff')) return s.includes('chrome') ? chrome : carDisc;
    if (s.includes('nissan-mar') || s.includes('gt-r mark/silver') || s.includes('door-knob')) return chrome;
    if (s.includes('gt-r mark/red')) return carBadgeRed;
    if (s.includes('spoiler')) return carPaint;
    if (s.includes('wiper') || s.includes('tire-house') || s.includes('bottom-pla')) return carTrim;
    if (s.includes('blk-parts')) return carTrim;
    return carPaint;
  }

  function firstMesh(obj) {
    let found = null;
    if (obj) obj.traverse(o => { if (!found && o.isMesh) found = o; });
    return found;
  }

  function nodeByPart(root, needle) {
    let found = null;
    if (!root) return null;
    root.traverse(o => {
      if (!found && o !== root && o.name.toLowerCase().includes(needle)) found = o;
    });
    return found;
  }

  function indexedWorldBox(mesh) {
    const pos = mesh.geometry.attributes.position;
    const idx = mesh.geometry.index ? mesh.geometry.index.array : null;
    const box = new THREE.Box3();
    const v = new THREE.Vector3();
    const count = idx ? idx.length : pos.count;
    for (let i = 0; i < count; i++) {
      const vi = idx ? idx[i] : i;
      box.expandByPoint(v.set(pos.getX(vi), pos.getY(vi), pos.getZ(vi)).applyMatrix4(mesh.matrixWorld));
    }
    return box;
  }

  function buildFrontWheel(node) {
    const tireNode = nodeByPart(node, 'reifen');
    const rimNode = nodeByPart(node, 'felge');
    const tireMesh = firstMesh(tireNode);
    if (!tireMesh) return;
    tireMesh.updateWorldMatrix(true, false);
    const box = indexedWorldBox(tireMesh);
    const center = box.getCenter(new THREE.Vector3());
    const radiusModel = (box.max.y - box.min.y) / 2;
    car.updateMatrixWorld(true);
    const local = modelRoot.worldToLocal(center.clone());
    const pivot = new THREE.Group();
    pivot.position.copy(local);
    modelRoot.add(pivot);
    pivot.updateMatrixWorld(true);
    if (rimNode) pivot.attach(rimNode);
    if (tireNode) pivot.attach(tireNode);
    frontWheels.push({ pivot, radius: radiusModel * MODEL_SCALE, spin: 0 });
    frontWheelRadius = radiusModel * MODEL_SCALE;
  }

  function halfGeometry(mesh, negative) {
    const geo = mesh.geometry.clone();
    geo.applyMatrix4(mesh.matrixWorld);
    const pos = geo.attributes.position;
    const index = geo.index;
    const idx = index ? index.array : null;
    const triCount = (idx ? idx.length : pos.count) / 3;
    const keep = [];
    for (let t = 0; t < triCount; t++) {
      const a = idx ? idx[t * 3] : t * 3;
      const b = idx ? idx[t * 3 + 1] : t * 3 + 1;
      const c = idx ? idx[t * 3 + 2] : t * 3 + 2;
      const cx = (pos.getX(a) + pos.getX(b) + pos.getX(c)) / 3;
      if ((cx < 0) === negative) keep.push(a, b, c);
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', pos);
    out.setAttribute('normal', geo.attributes.normal);
    out.setIndex(keep);
    return out;
  }

  function indexedBox(geo) {
    const pos = geo.attributes.position;
    const idx = geo.index ? geo.index.array : null;
    const count = idx ? idx.length : pos.count;
    const box = new THREE.Box3();
    const v = new THREE.Vector3();
    for (let i = 0; i < count; i++) {
      const vi = idx ? idx[i] : i;
      box.expandByPoint(v.set(pos.getX(vi), pos.getY(vi), pos.getZ(vi)));
    }
    return box;
  }

  function buildRearWheels(rear) {
    const tireNode = nodeByPart(rear, 'reifen');
    const rimNode = nodeByPart(rear, 'felge');
    const tireMesh = firstMesh(tireNode);
    const rimMesh = firstMesh(rimNode);
    if (!tireMesh || !rimMesh) return;
    tireMesh.updateWorldMatrix(true, false);
    rimMesh.updateWorldMatrix(true, false);
    const tireGeo = { neg: halfGeometry(tireMesh, true), pos: halfGeometry(tireMesh, false) };
    const rimGeo = { neg: halfGeometry(rimMesh, true), pos: halfGeometry(rimMesh, false) };
    tireNode.removeFromParent();
    rimNode.removeFromParent();
    ['neg', 'pos'].forEach(side => {
      const tg = tireGeo[side];
      const rg = rimGeo[side];
      const box = indexedBox(tg);
      const center = box.getCenter(new THREE.Vector3());
      const radiusModel = (box.max.y - box.min.y) / 2;
      tg.translate(-center.x, -center.y, -center.z);
      rg.translate(-center.x, -center.y, -center.z);
      tg.computeBoundingBox();
      tg.computeBoundingSphere();
      rg.computeBoundingBox();
      rg.computeBoundingSphere();
      const local = modelRoot.worldToLocal(center.clone());
      const pivot = new THREE.Group();
      pivot.position.copy(local);
      modelRoot.add(pivot);
      const tm = new THREE.Mesh(tg, tireMesh.material);
      const rm = new THREE.Mesh(rg, rimMesh.material);
      tm.castShadow = tm.receiveShadow = true;
      rm.castShadow = rm.receiveShadow = true;
      pivot.add(tm);
      pivot.add(rm);
      rearWheels.push({ pivot, radius: radiusModel * MODEL_SCALE, spin: 0 });
      rearWheelRadius = radiusModel * MODEL_SCALE;
    });
    tireMesh.geometry.dispose();
    rimMesh.geometry.dispose();
  }

  function groundModel() {
    modelRoot.scale.setScalar(MODEL_SCALE);
    modelRoot.rotation.x = MODEL_PITCH;
    modelRoot.updateMatrixWorld(true);
    /* ground on the real tire triangles; split geometries carry unused verts */
    const tireBox = new THREE.Box3();
    const tmp = new THREE.Box3();
    frontWheels.concat(rearWheels).forEach(w => {
      w.pivot.traverse(o => {
        if (!o.isMesh || !o.material || !o.material.color) return;
        if (o.material.color.getHex() !== 0x090a0b) return;
        tmp.copy(indexedWorldBox(o));
        tireBox.union(tmp);
      });
    });
    if (!tireBox.isEmpty()) modelRoot.position.y -= tireBox.min.y;
    modelRoot.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(modelRoot);
    const center = box.getCenter(new THREE.Vector3());
    modelRoot.position.x -= center.x;
    modelRoot.position.z -= center.z;
    modelRoot.updateMatrixWorld(true);
  }

  function buildHeadlights() {
    const z = 2.02;
    [-1, 1].forEach(side => {
      const spot = new THREE.SpotLight(0xdff2ff, 0, 24, 0.42, 0.7, 1.5);
      spot.position.set(side * 0.58, 0.62, z);
      const target = new THREE.Object3D();
      target.position.set(side * 0.85, 0.08, z + 7);
      car.add(target);
      spot.target = target;
      car.add(spot);
      headSpots.push(spot);
    });
  }

  function buildShadowPads() {
    car.updateMatrixWorld(true);
    frontWheels.concat(rearWheels).forEach(w => {
      const p = new THREE.Vector3();
      w.pivot.getWorldPosition(p);
      car.worldToLocal(p);
      const pad = shadowPlane(0.92, 0.56, shTex, 0.58, 0.013);
      pad.position.set(p.x, 0.013, p.z);
      shadowPads.push(pad);
    });
    contact.position.set(0, 0.011, 0);
    contactWide.position.set(0, 0.008, 0);
    floorGlow.position.set(0, 0.018, 0);
  }

  const loader3d = new GLTFLoader();
  const MODEL_URL = new URL('./models/skyline_gt_r.glb', import.meta.url).href;
  loader3d.load(MODEL_URL, gltf => {
    try {
      const src = gltf.scene.getObjectByName('SKYLINE_GTR') || gltf.scene.getObjectByName('SKYLINE GTR');
      if (!src) throw new Error('Skyline GT-R node missing in GLB');
      src.removeFromParent();
      modelRoot.add(src);
      car.updateMatrixWorld(true);
      src.traverse(o => {
        if (!o.isMesh) return;
        o.castShadow = true;
        o.receiveShadow = true;
        o.material = carMaterial(o);
      });
      const frontNodes = [];
      let rear = null;
      src.traverse(o => {
        const n = o.name.toLowerCase();
        if (/^vorderrad/.test(n)) frontNodes.push(o);
        if (!rear && /^hinterr/.test(n)) rear = o;
      });
      frontNodes.forEach(buildFrontWheel);
      if (rear) buildRearWheels(rear);
      groundModel();
      buildHeadlights();
      buildShadowPads();
      modelReady = true;
      begin();
    } catch (err) { fallback(stage, err); }
  }, undefined, err => fallback(stage, err));


  /* ---------- camera layout ---------- */
  const look = new THREE.Vector3(0, 0.68, 0);
  let V = {};

  function readLayout(w, h) {
    const mobile = mobileQ.matches;
    const tablet = tabletQ.matches;
    if (mobile) {
      V = { startX: -11, finalX: 0.1, camX: 2.1, camY: 1.36, camZ: 7.6, lookX: -0.35, lookY: 0.74, fov: 38, scale: 0.92 };
    } else if (tablet) {
      V = { startX: -14, finalX: 0.15, camX: 2.2, camY: 1.34, camZ: 8.0, lookX: -0.55, lookY: 0.78, fov: 34, scale: 0.98 };
      /* keep the car at a consistent share of the frame across stacked layouts */
      const aspect = Math.max(0.8, w / Math.max(1, h));
      V.camZ = Math.min(9.6, Math.max(7.0, 4.6 / (2 * Math.tan(V.fov * Math.PI / 360) * aspect * 0.68)));
    } else {
      V = { startX: -16, finalX: 0.3, camX: 2.55, camY: 1.32, camZ: 9.3, lookX: -1.65, lookY: 0.8, fov: 30.5, scale: 0.94 };
    }
  }

  function applyScale() {
    car.scale.setScalar(V.scale);
    car.position.y = 0;
    shadowRig.scale.set(V.scale, 1, V.scale);
  }

  function layout() {
    const frame = stage.querySelector('.stage-frame') || stage;
    const w = frame.clientWidth || 1;
    const h = frame.clientHeight || 1;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobileQ.matches ? 1.5 : 1.8));
    renderer.setSize(w, h, false);
    resizePost(w, h);
    camera.aspect = w / h;
    readLayout(w, h);
    camera.fov = V.fov;
    camera.updateProjectionMatrix();
    applyScale();
    key.shadow.mapSize.set(mobileQ.matches ? 1024 : 2048, mobileQ.matches ? 1024 : 2048);
    key.shadow.map = null;
    if (settled()) placeFinal(true);
    else if (RM) placeFinal(true);
    if (RM) renderOnce();
  }

  let ro = null;

  /* ---------- presentation copy ---------- */
  const STAGES = [
    { n: '01', t: 'Прибытие', d: 'Автомобиль входит в тёмную студию. Камера сопровождает движение, свет проявляет силуэт.' },
    { n: '02', t: 'Презентация', d: 'Торможение, точная трёхчетвертная постановка. Активируется сигнатурная оптика.' },
    { n: '03', t: 'Покой', d: 'Стабильная композиция. Лёгкий параллакс камеры и контролируемый световой проход по кузову.' }
  ];
  let active = 0;

  function setStageUI(n, manual) {
    if (active === n && !manual) return;
    active = n;
    stageBtns.forEach(b => {
      const on = Number(b.dataset.mhStage) === n;
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      b.classList.toggle('on', on);
    });
    const s = STAGES[n - 1];
    if (readout) readout.textContent = s.n;
    if (titleEl) titleEl.textContent = s.t;
    if (textEl) textEl.textContent = s.d;
    if (manual) {
      time = T_SETTLED + 1;
      introDone = true;
      revealed = true;
      headLight = 1;
      activeStage = n;
      placeFinal(true);
      revealCopy(stage);
      if (RM) renderOnce();
    }
  }

  /* ---------- timeline ---------- */
  const TIMING = { hold: 0.42, travel: 3.55, settle: 0.62, textLead: 0.12 };
  const T_SETTLED = TIMING.hold + TIMING.travel + TIMING.settle;
  const YAW_TRAVEL = Math.PI / 2;
  const YAW_FINAL = 0.92;
  let time = 0;
  let introDone = RM || seen;
  let revealed = RM || seen;
  let headLight = RM || seen ? 1 : 0;
  let wheelSpin = 0;
  let lastCarX = 0;
  let frameCount = 0;
  let activeStage = 0;

  function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function easeInOutCubic(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function easeOutQuint(t) { return 1 - Math.pow(1 - t, 5); }
  function lerp(a, b, t) { return a + (b - a) * t; }

  function travelCurve(e) {
    if (e < 0.3) return 0.16 * Math.pow(e / 0.3, 2);
    if (e < 0.8) return 0.16 + 0.62 * ((e - 0.3) / 0.5);
    return 0.78 + 0.22 * (1 - Math.pow(1 - (e - 0.8) / 0.2, 3));
  }

  function settled() { return RM || seen || time >= T_SETTLED; }

  function placeFinal(instant) {
    car.position.x = V.finalX;
    car.position.y = 0;
    car.rotation.y = YAW_FINAL;
    car.rotation.z = 0;
    car.rotation.x = 0;
    camera.position.set(V.camX, V.camY, V.camZ);
    camera.fov = V.fov;
    camera.updateProjectionMatrix();
    look.set(V.finalX + V.lookX, V.lookY, 0);
    camera.lookAt(look);
    shadowRig.position.x = V.finalX;
    shadowRig.rotation.y = YAW_FINAL;
    if (instant) {
      headLight = 1;
      driftX = 0; driftY = 0;
      renderOnce();
    }
  }

  if (seen && !RM) {
    stage.classList.add('is-instant');
    requestAnimationFrame(() => stage.classList.remove('is-instant'));
  }

  /* ---------- intro control ---------- */
  function replayIntro() {
    try { sessionStorage.removeItem('motorhaus.hero.seen'); } catch (e) {}
    if (RM) { placeFinal(true); revealCopy(stage); return; }
    time = 0;
    introDone = false;
    revealed = false;
    headLight = 0;
    stage.classList.remove('is-revealed', 'is-instant');
    car.position.x = V.startX;
    car.rotation.y = YAW_TRAVEL;
    lastCarX = V.startX;
    wheelSpin = 0;
    activeStage = 0;
    setStageUI(1, false);
    if (!running) start();
  }
  if (replayBtn) replayBtn.addEventListener('click', replayIntro);

  stageBtns.forEach(b => b.addEventListener('click', () => {
    const n = Number(b.dataset.mhStage);
    if (n === 3) {
      setStageUI(3, true);
      if (RM) renderOnce();
      return;
    }
    setStageUI(n, true);
  }));

  /* ---------- pointer ---------- */
  let targetPX = 0, targetPY = 0, driftX = 0, driftY = 0;
  function onPointerMove(e) {
    if (RM || mobileQ.matches) return;
    const r = stage.getBoundingClientRect();
    targetPX = ((e.clientX - r.left) / r.width * 2 - 1);
    targetPY = ((e.clientY - r.top) / r.height * 2 - 1);
  }
  function onPointerLeave() { targetPX = 0; targetPY = 0; }
  stage.addEventListener('pointermove', onPointerMove, { passive: true });
  stage.addEventListener('pointerleave', onPointerLeave);

  /* ---------- update ---------- */
  function update(dt) {
    compositeTime += dt;
    if (postOK && compositeMat) {
      compositeMat.uniforms.exposure.value = 1.04 - 0.08 * (1 - clamp01(time / 1.4));
    }
    if (!RM && !introDone) {
      time += dt;
      const e = clamp01((time - TIMING.hold) / TIMING.travel);
      const p = travelCurve(e);
      car.position.x = V.startX + (V.finalX - V.startX) * p;
      car.position.y = 0;

      const braking = e > 0.74;
      const settling = time > TIMING.hold + TIMING.travel;
      const accel = e < 0.32 ? Math.pow(1 - e / 0.32, 2) : 0;
      const brake = braking ? Math.sin(clamp01((e - 0.74) / 0.26) * Math.PI) : 0;
      if (!settling) {
        car.rotation.y = YAW_TRAVEL + 0.03 * easeInOutCubic(e);
        car.rotation.z = -0.011 * accel + 0.015 * brake;
        car.rotation.x = 0;
        car.position.y = Math.sin(time * 20) * 0.003 * (1 - e * 0.6) - 0.004 * accel;
      } else {
        const s = clamp01((time - TIMING.hold - TIMING.travel) / TIMING.settle);
        const yawEase = easeOutQuint(s);
        car.position.x = V.finalX + 0.02 * (1 - yawEase);
        car.rotation.y = YAW_TRAVEL + 0.03 + (YAW_FINAL - YAW_TRAVEL - 0.03) * yawEase;
        car.rotation.z = 0.015 * Math.sin((1 - s) * Math.PI * 0.5) * (1 - s);
        car.position.y = 0;
      }

      headLight = clamp01((time - 0.25) / 0.5);
      if (e < 0.7) {
        if (activeStage !== 1) { activeStage = 1; setStageUI(1, false); }
      } else if (e < 1) {
        if (activeStage !== 2) { activeStage = 2; setStageUI(2, false); }
      }

      if (time >= T_SETTLED + TIMING.textLead) {
        introDone = true;
        placeFinal(false);
        revealCopy(stage);
        revealed = true;
        headLight = 1;
        activeStage = 3;
        setStageUI(3, false);
      } else {
        const k = easeInOutCubic(e);
        const arc = Math.sin(Math.PI * Math.min(1, e * 1.06));
        camera.position.set(
          V.camX + 2.7 * (1 - k) + 0.45 * arc * (1 - k),
          V.camY + 1.55 * Math.pow(1 - e, 1.5),
          V.camZ + 2.35 * Math.pow(1 - e, 1.2)
        );
        camera.fov = V.fov + 6.5 * Math.pow(1 - e, 1.35);
        camera.updateProjectionMatrix();
        look.set(
          V.finalX + V.lookX - 1.55 * (1 - k),
          V.lookY + 0.16 * (1 - e),
          0
        );
        camera.lookAt(look);
      }
    } else {
      // idle: restrained breathing + pointer parallax
      if (camera.fov !== V.fov) { camera.fov = V.fov; camera.updateProjectionMatrix(); }
      driftX += (targetPX - driftX) * Math.min(1, dt * 2.4);
      driftY += (targetPY - driftY) * Math.min(1, dt * 2.4);
      const breathX = Math.sin(performance.now() * 0.00021) * 0.075;
      const breathY = Math.sin(performance.now() * 0.00029) * 0.04;
      camera.position.set(
        V.camX + driftX * (mobileQ.matches ? 0.1 : 0.3) + breathX,
        V.camY + driftY * (mobileQ.matches ? 0.08 : 0.14) + breathY,
        V.camZ
      );
      look.set(V.finalX + V.lookX + driftX * 0.1, V.lookY + driftY * 0.05, 0);
      camera.lookAt(look);
      car.position.x = V.finalX;
      car.rotation.y = YAW_FINAL;
      car.rotation.z = 0;
      if (revealed) headLight = 1;
    }

    // wheels — rotation follows actual displacement, per axle radius
    const dx = car.position.x - lastCarX;
    lastCarX = car.position.x;
    const wheelScale = V.scale || 1;
    frontWheels.forEach(w => {
      w.spin += dx / Math.max(0.08, w.radius * wheelScale);
      w.pivot.rotation.x = w.spin;
    });
    rearWheels.forEach(w => {
      w.spin += dx / Math.max(0.08, w.radius * wheelScale);
      w.pivot.rotation.x = w.spin;
    });
    wheelSpin = frontWheels.length ? frontWheels[0].spin : 0;
    steerGroups.forEach(g => { g.rotation.y = 0; });

    // light state
    const flicker = headLight < 1 ? 0.9 + Math.sin(time * 46) * 0.1 : 1;
    drlMat.emissiveIntensity = 0.28 + headLight * 0.72 * flicker;
    projectorMat.emissiveIntensity = 0.04 + headLight * 0.14;
    tailMat.emissiveIntensity = 0.38 + headLight * 0.55;
    amberMat.emissiveIntensity = 0.24 + headLight * 0.3;
    headSpots.forEach(s => { s.intensity = headLight * 2.4 * flicker; });

    // follow fill: on through the entrance, gone before the settled frame
    travelRig.position.x = car.position.x;
    if (!RM && !introDone) {
      const fillFade = clamp01(time / 0.55) * (1 - clamp01((time - (T_SETTLED - 0.7)) / 0.7));
      travelFill.intensity = 1.35 * fillFade;
    } else {
      travelFill.intensity = 0;
    }

    // floor pool + contact shadow track the car
    shadowRig.position.x = car.position.x;
    shadowRig.rotation.y = car.rotation.y;
    const speed = Math.min(1, Math.abs(dx) / Math.max(0.0001, dt) / 9);
    contact.material.opacity = 0.74 + 0.16 * (1 - speed);
    contactWide.material.opacity = 0.36 + 0.08 * (1 - speed);
    contact.scale.set(1 + speed * 0.16, 1, 1);
    floorGlow.material.opacity = 0.05 + headLight * 0.14;

    // studio light sweep during idle
    if (introDone && !RM) {
      sweep.position.set(-4.6 + (Math.sin(time * 0.24) * 0.5 + 0.5) * 9.2, 2.2, 3.2);
      sweep.intensity = 5.5 + Math.sin(time * 0.5) * 1.8;
      time += dt;
    } else {
      sweep.intensity = 0;
    }
  }

  /* ---------- render loop ---------- */
  let raf = 0;
  let running = false;
  let visible = true;
  let last = performance.now();
  let firstFrame = true;

  function markStarted() {
    if (stage.dataset.mhStarted === '1') return;
    stage.dataset.mhStarted = '1';
    stage.dispatchEvent(new CustomEvent('motorhaus:hero-start', { bubbles: true }));
  }

  function renderOnce() {
    if (!modelReady) return;
    update(0.016);
    renderScene();
    if (firstFrame) {
      firstFrame = false;
      stage.classList.add('is-ready');
      if (loader) loader.setAttribute('aria-hidden', 'true');
      markStarted();
    }
  }

  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (!running || document.hidden) { last = now; return; }
    const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
    last = now;
    update(dt);
    renderScene();
    frameCount++;
    if (firstFrame) {
      firstFrame = false;
      stage.classList.add('is-ready');
      if (loader) loader.setAttribute('aria-hidden', 'true');
      markStarted();
    }
  }

  function start() {
    if (running || !modelReady) return;
    running = true;
    last = performance.now();
    if (!raf) raf = requestAnimationFrame(frame);
  }
  function stop() {
    running = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
  }

  const io = new IntersectionObserver(entries => {
    entries.forEach(en => {
      visible = en.isIntersecting;
      if (visible) start(); else stop();
    });
  }, { threshold: 0.02 });
  io.observe(stage);

  function onVisibility() {
    if (document.hidden) stop();
    else if (visible) start();
  }
  document.addEventListener('visibilitychange', onVisibility);

  function onPageHide() {
    stop();
    io.disconnect();
    if (ro) ro.disconnect();
    stage.removeEventListener('pointermove', onPointerMove);
    stage.removeEventListener('pointerleave', onPointerLeave);
    document.removeEventListener('visibilitychange', onVisibility);
    scene.traverse(o => {
      if (o.isMesh || o.isSprite) {
        if (o.geometry) o.geometry.dispose();
        if (o.material) {
          const mats = Array.isArray(o.material) ? o.material : [o.material];
          mats.forEach(m => {
            if (!m) return;
            ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'bumpMap', 'emissiveMap', 'alphaMap', 'aoMap'].forEach(k => {
              if (m[k]) m[k].dispose();
            });
            m.dispose();
          });
        }
      }
    });
    bgTex.dispose();
    shTex.dispose();
    glowTex.dispose();
    haloTex.dispose();
    paintGrain.dispose();
    grilleTex.dispose();
    envRT.dispose();
    pmrem.dispose();
    if (rtMain) rtMain.dispose();
    if (rtBright) rtBright.dispose();
    if (rtBlurA) rtBlurA.dispose();
    if (rtBlurB) rtBlurB.dispose();
    if (rtBloom2A) rtBloom2A.dispose();
    if (rtBloom2B) rtBloom2B.dispose();
    if (reflRT) reflRT.dispose();
    if (postQuad && postQuad.geometry) postQuad.geometry.dispose();
    [brightMat, blurMat, compositeMat].forEach(m => { if (m) m.dispose(); });
    renderer.dispose();
  }
  window.addEventListener('pagehide', onPageHide);

  /* ---------- first paint ---------- */
  function begin() {
    if (!modelReady) return;
    layout();
    if (!ro) {
      ro = new ResizeObserver(layout);
      ro.observe(stage.querySelector('.stage-frame') || stage);
    }
    lastCarX = car.position.x;
    if (RM || seen) {
      stage.classList.add('is-instant');
      placeFinal(false);
      revealCopy(stage, true);
      setStageUI(3, false);
      renderOnce();
      if (seen && !RM) requestAnimationFrame(() => stage.classList.remove('is-instant'));
      if (!RM) start();
    } else {
      car.position.x = V.startX;
      car.rotation.y = YAW_TRAVEL;
      lastCarX = V.startX;
      camera.position.set(V.camX + 2.7, V.camY + 1.55, V.camZ + 2.35);
      camera.fov = V.fov + 6.5;
      camera.updateProjectionMatrix();
      look.set(V.finalX + V.lookX - 1.55, V.lookY + 0.16, 0);
      camera.lookAt(look);
      setStageUI(1, false);
      renderOnce();
      start();
    }
  }

  /* ---------- QA hook ---------- */
  window.__MOTORHAUS_HERO = {
    replay: replayIntro,
    setStage: n => setStageUI(n, true),
    getState: () => ({
      intro: +clamp01(time / T_SETTLED).toFixed(3),
      phase: introDone ? 'settled' : time < TIMING.hold ? 'hold' : 'arrival',
      activeStage: activeStage || active,
      running, visible, reduced: RM, modelReady,
      textRevealed: revealed,
      carX: +car.position.x.toFixed(2),
      wheelSpin: +wheelSpin.toFixed(2),
      camera: camera.position.toArray().map(n => +n.toFixed(2)),
      calls: renderer.info.render.calls,
      triangles: renderer.info.render.triangles,
      frames: frameCount
    })
  };
}

