/* 3D первого экрана: имплант из набора 3d/implants.mjs собирается по мере прокрутки.
   Модели, свет и позы деталей приходят из 3d/kit.js (собран build-kit.py), прогресс — из window.heroAssembly() (main.js).
   Скрипт обычный, Three.js подключается через import map, поэтому страница работает и при открытии файла двойным щелчком.
   Камера плавно переходит от высокой разобранной колонны к собранному зубу.
   На компьютере модель стоит в правой половине экрана, на телефоне — по центру под текстом.
   Если WebGL или Three.js не загрузились, вместо сцены остаётся тёмный рендер-постер */
(async function () {
const root = document.documentElement;
const canvas = document.getElementById('heroCanvas');

try {
  const THREE = await import('three');
  const { factories, applyAssembly, createEnvironment, assembly: data } = window.DentalKit(THREE);

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.setClearColor(0x0f1114, 0);

  const scene = new THREE.Scene();
  scene.environment = createEnvironment('dark');
  scene.environmentIntensity = 1;
  const camera = new THREE.PerspectiveCamera(26, 1, 1, 2000);

  // детали импланта; керамика без преломления — так она одинаково выглядит на телефоне и компьютере
  const group = new THREE.Group();
  const parts = {};
  for (const id of Object.keys(data.parts)) {
    const part = parts[id] = factories[id]();
    part.traverse(o => {
      if (!o.isMesh) return;
      const tint = o.material.userData && o.material.userData.browserTint;
      if (tint && o.material.transmission) Object.assign(o.material, { transmission: 0 }), o.material.color.set(tint);    });
    group.add(part);
  }
  const spin = new THREE.Group();
  spin.add(group);
  scene.add(spin);

  // модель вращается вокруг середины собранного зуба
  applyAssembly(parts, data, 1);
  group.updateMatrixWorld(true);
  const cDone = new THREE.Box3().setFromObject(group).getCenter(new THREE.Vector3());
  group.position.set(-cDone.x, 0, -cDone.z);

  const isPhone = () => innerWidth <= 760;
  const dir = new THREE.Vector3(0, .2, 1).normalize();
  const center = new THREE.Vector3(), size = new THREE.Vector3();
  // габариты деталей в системе группы (без поворота сцены), чтобы размер кадра не дрожал при вращении
  const box = new THREE.Box3(), pb = new THREE.Box3(), m = new THREE.Matrix4();
  const tmpC = new THREE.Vector3(), tmpS = new THREE.Vector3();
  let framed = false;
  for (const part of Object.values(parts)) part.traverse(o => { if (o.isMesh && !o.geometry.boundingBox) o.geometry.computeBoundingBox(); });
  function frameBox() {
    box.makeEmpty();
    for (const part of Object.values(parts)) {
      part.updateMatrixWorld(true);
      part.traverse(o => {
        if (!o.isMesh) return;
        m.copy(group.matrixWorld).invert().multiply(o.matrixWorld);
        box.union(pb.copy(o.geometry.boundingBox).applyMatrix4(m));
      });
    }
    box.getCenter(tmpC).add(group.position);
    box.getSize(tmpS);
  }
  let W = 0, H = 0;

  function resize() {
    W = canvas.clientWidth; H = canvas.clientHeight;
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
  }
  resize();
  addEventListener('resize', resize);

  const smooth = (e0, e1, x) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
  let mx = 0, my = 0, tx = 0, ty = 0;
  if (matchMedia('(pointer: fine)').matches) addEventListener('pointermove', e => { tx = e.clientX / innerWidth - .5; ty = e.clientY / innerHeight - .5; });

  let visible = true;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(canvas);

  const still = location.hash === '#still' || location.search.includes('still');
  const t0 = performance.now();
  renderer.setAnimationLoop(now => {
    if (!visible) return;
    const p = window.heroAssembly ? window.heroAssembly() : { a: 0, intro: 1 };
    const a = p.a, time = still ? 0 : (now - t0) / 1000;
    applyAssembly(parts, data, a);

    // в разобранном виде детали чуть покачиваются, при сборке успокаиваются
    const drift = (1 - a) * (still ? 0 : 1);
    parts['crown-molar'].position.y += Math.sin(time * .9) * .6 * drift;
    parts['abutment-screw'].position.y += Math.sin(time * .9 + 1) * .5 * drift;
    parts.abutment.position.y += Math.sin(time * .9 + 2) * .4 * drift;

    mx += (tx - mx) * .05; my += (ty - my) * .05;
    const k = smooth(0, 1, a);
    spin.rotation.set(.1 + my * .12, -.55 + k * .75 + mx * .3 + (still ? 0 : Math.sin(time * .25) * .05), 0);

    // камера держит в кадре детали в их текущем положении, без рывков
    frameBox();
    const f = still || !framed ? 1 : .08;
    framed = true;
    center.lerp(tmpC, f); size.lerp(tmpS, f);
    const phone = isPhone();
    const tanV = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const roomW = phone ? .86 : .42, roomH = phone ? .36 * p.intro + .58 * (1 - p.intro) : .78;
    const dist = Math.max(size.y / 2 / (tanV * roomH), Math.max(size.x, size.z) / 2 / (tanV * camera.aspect * roomW)) * 1.08;
    camera.position.copy(center).addScaledVector(dir, dist);
    camera.lookAt(center);
    camera.near = dist / 20; camera.far = dist * 4;

    // сдвиг кадра: на компьютере модель справа; на телефоне сначала под кнопками, потом между шкалой и описанием шага
    if (phone) camera.setViewOffset(W, H, 0, -H * .28 * p.intro + H * .03 * (1 - p.intro), W, H);
    else camera.setViewOffset(W, H, -W * .2, H * .02, W, H);
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
  });
  root.classList.add('has3d');
} catch (e) {
  console.warn('3D недоступно', e);
  root.classList.add('no3d');
}
})();
