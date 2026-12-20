/* 3D первого экрана в двух слоях, модели из набора lume-3d (сыворотка, лак, крем, фарфоровое облако, галька).
   Задний слой (за названием): фарфоровое облако, серая и белая галька.
   Передний слой (поверх текста и следующего блока): закрытая косметика и лаймовая галька, тени падают на сайт.
   Свет как в студийном просмотрщике набора: прямоугольные софтбоксы дают блики на стекле.
   Скрипт обычный, Three.js подключается через import map, поэтому страница открывается и двойным щелчком.
   Раскладка считается от размера первого экрана, поэтому одинаково держится на мониторе и телефоне */
/* 3D первого экрана в двух слоях, модели из набора lume-3d-v2 (3d/cosmetics.mjs, 3d/drops.mjs).
   Задний слой (за названием): фарфоровые застывшие капли.
   Передний слой (поверх текста и следующего блока): закрытая косметика и лаймовая капля, тени падают на сайт.
   Свет и окружение как в студийном просмотрщике набора (3d/studio.mjs): софтбоксы дают блики на стекле.
   Скрипт обычный, Three.js подключается через import map, поэтому страница открывается и двойным щелчком.
   Раскладка считается от размера первого экрана, поэтому одинаково держится на мониторе и телефоне */
(async function () {
  let THREE, cosmetics, drops, createEnvironment;
  try {
    THREE = await import('three');
    ({ cosmetics } = await import('./3d/cosmetics.mjs'));
    ({ drops } = await import('./3d/drops.mjs'));
    ({ createEnvironment } = await import('./3d/studio.mjs'));
  } catch (e) { return; }

  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isPhone = () => innerWidth <= 760;
  const DIST = 16, HALF_FOV = THREE.MathUtils.degToRad(15);

  // модель из набора; сыворотка внутри стекла получает видимый оттенок, как в просмотрщике набора
  function model(id) {
    const obj = (cosmetics[id] || drops[id])();
    obj.traverse(o => {
      if (!o.isMesh) return;
      const tint = o.material.userData.browserTint;
      if (tint) Object.assign(o.material, { transmission: 0, roughness: .16, clearcoat: .7, clearcoatRoughness: .08 }), o.material.color.set(tint);
      // на первом экране колба в 1,5–2 раза крупнее, чем в наборе, и толстое стекло темнеет до чёрного: пропускаем больше света
      if (o.material.name === 'Dark olive glass') o.material.attenuationDistance = .4;
      o.castShadow = !o.material.transmission;
      o.receiveShadow = !o.material.transmission;
    });
    return obj;
  }

  /* ---------- сцены ---------- */
  const environment = createEnvironment();

  function makeStage(canvas, shadowOpacity) {
    let renderer;
    try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); } catch (e) { return null; }
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.04;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.VSMShadowMap;
    // цвет страницы с нулевой прозрачностью: стекло преломляет светлый фон, а не чёрный
    renderer.setClearColor('#efefec', 0);
    const scene = new THREE.Scene();
    scene.environment = environment;
    scene.environmentIntensity = 0.85;
    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
    camera.position.set(0, 0, DIST);
    const key = new THREE.DirectionalLight('#ffffff', 1.7);
    key.position.set(-4, 6, 16);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.radius = 9;
    key.shadow.blurSamples = 16;
    key.shadow.bias = -0.0005;
    key.shadow.normalBias = 0.02;
    Object.assign(key.shadow.camera, { left: -16, right: 16, top: 14, bottom: -18, near: 1, far: 40 });
    const fill = new THREE.DirectionalLight('#ffffff', 0.55);
    fill.position.set(5, 1, 6);
    scene.add(key, fill, new THREE.HemisphereLight('#ffffff', '#a7aea0', 0.45));
    // невидимая плоскость ловит тени: тень от объектов ложится на сам сайт
    const catcher = new THREE.Mesh(new THREE.PlaneGeometry(90, 70), new THREE.ShadowMaterial({ opacity: shadowOpacity }));
    catcher.position.z = -2.6;
    catcher.receiveShadow = true;
    scene.add(catcher);
    return { renderer, scene, camera, canvas };
  }

  const back = makeStage(document.getElementById('sceneBack'), 0.07);
  const front = makeStage(document.getElementById('sceneFront'), 0.12);
  if (!back || !front) return;

  // места в долях первого экрана: fx от -1 (левый край) до 1 (правый), fy от -1 (низ экрана) до 1 (верх); z, масштаб
  const things = [];
  function add(stage, obj, conf) {
    stage.scene.add(obj);
    things.push(Object.assign({ obj, phase: things.length * 1.93 }, conf));
  }
  add(back, model('drop-puddle'), { desk: [-0.12, -0.3, -1.4, 1.4], phone: [0.95, 0.66, -1.4, 0.9], rot: [-0.1, -0.16, -0.35], depth: 0.3 });
  add(back, model('drop-ribbon'), { desk: [-1.0, -0.62, -1.0, 0.75], phone: [-1.05, -0.12, -1.0, 0.5], rot: [-0.08, 0.14, 0.62], depth: 0.4 });
  add(back, model('drop-petal'), { desk: [0.97, 0.7, -1.6, 0.85], phone: [-0.12, -0.6, -1.6, 0.42], rot: [-0.1, 0.12, -0.4], depth: 0.5 });

  add(front, model('serum-closed'), { desk: [0.46, 0.04, 1.0, 1.55], phone: [0.32, -0.2, 0.6, 1.1], rot: [0.32, 0.24, -0.24], depth: 1.0 });
  add(front, model('polish-closed'), { desk: [0.12, 0.5, 0.2, 0.95], phone: [-0.52, -0.24, 0.2, 0.55], rot: [0.3, -0.24, 0.24], depth: 1.6 });
  add(front, model('cream-closed'), { desk: [0.82, -0.86, 0.9, 1.35], phone: [0.78, -1.08, 0.6, 0.62], rot: [0.5, -0.3, -0.14], depth: 0.7 });
  add(front, model('drop-lentil'), { desk: [0.73, 0.4, 0.2, 0.8], phone: [0.84, -0.42, 0.2, 0.44], rot: [-0.12, -0.3, -0.5], depth: 1.8 });
  add(front, model('drop-trilobe'), { desk: [-0.06, -0.8, 1.4, 0.34], phone: [-0.86, -1.12, 1.0, 0.24], rot: [-0.1, 0.1, 0.5], depth: 2.0 });

  // передний холст выше первого экрана: его камера смотрит так же, но видит больше вниз
  function layout() {
    const heroH = back.canvas.clientHeight, w = back.canvas.clientWidth;
    back.renderer.setSize(w, heroH, false);
    back.camera.aspect = w / heroH; back.camera.fov = 30; back.camera.position.y = 0;
    back.camera.updateProjectionMatrix();

    const fh = front.canvas.clientHeight;
    front.renderer.setSize(w, fh, false);
    const tanF = Math.tan(HALF_FOV) * fh / heroH;
    front.camera.fov = THREE.MathUtils.radToDeg(Math.atan(tanF)) * 2;
    front.camera.aspect = w / fh;
    front.camera.position.y = DIST * (Math.tan(HALF_FOV) - tanF);
    front.camera.updateProjectionMatrix();

    const hh = Math.tan(HALF_FOV) * DIST, hw = hh * w / heroH;
    const ph = isPhone();
    const k = ph ? 1 : Math.min(1.2, hw / 7);
    things.forEach(t => {
      const [fx, fy, z, s] = ph ? t.phone : t.desk;
      t.home = new THREE.Vector3(fx * hw, fy * hh, z);
      t.obj.scale.setScalar(s * k);
      t.obj.rotation.set(...t.rot);
    });
  }
  layout();
  addEventListener('resize', layout);

  let tx = 0, ty = 0, cx = 0, cy = 0, scrollP = 0;
  addEventListener('pointermove', e => { tx = e.clientX / innerWidth - 0.5; ty = e.clientY / innerHeight - 0.5; });
  window.__lumeScroll = p => { scrollP = p; };

  let visible = true;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(front.canvas);

  const clock = new THREE.Clock();
  function frame() {
    if (!visible) return;
    const t = reduce ? 0 : clock.getElapsedTime();
    cx += (tx - cx) * 0.05; cy += (ty - cy) * 0.05;
    things.forEach(it => {
      const d = it.depth;
      it.obj.position.set(it.home.x - cx * 0.7 * d, it.home.y + Math.sin(t * 0.65 + it.phase) * 0.12 + cy * 0.45 * d + scrollP * 3 * d, it.home.z);
      it.obj.rotation.y = it.rot[1] + Math.sin(t * 0.32 + it.phase) * 0.2 + cx * 0.5;
      it.obj.rotation.x = it.rot[0] + cy * 0.2;
      it.obj.rotation.z = it.rot[2] + Math.sin(t * 0.45 + it.phase) * 0.04;
    });
    back.renderer.render(back.scene, back.camera);
    front.renderer.render(front.scene, front.camera);
  }
  back.renderer.setAnimationLoop(frame);
})();
