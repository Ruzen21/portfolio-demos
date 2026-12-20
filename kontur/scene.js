/* 3D-сцена первого экрана в светлом студийном освещении Alveos One.
   Титановый имплант, сатиновый абатмент, фиксирующий винт и циркониевая коронка
   плавно собираются в челюстной кости по мере прокрутки (или по клику на узел 1..5). */
(async function () {
  const root = document.documentElement;
  const canvas = document.getElementById('heroCanvas');
  if (!canvas) return;

  try {
    const THREE = await import('three');
    if (typeof window.DentalKit !== 'function') throw new Error('DentalKit missing');
    const { factories, applyAssembly, createEnvironment, assembly: data } = window.DentalKit(THREE);

    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance'
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setClearColor(0xfcf9f7, 0);

    const scene = new THREE.Scene();
    scene.environment = createEnvironment('light');
    scene.environmentIntensity = 0.92;

    // Дополнительный мягкий студийный свет для чёткого рельефа резьбы и фарфора на светлом фоне
    const keyLight = new THREE.DirectionalLight(0xfffaf2, 1.35);
    keyLight.position.set(-18, 28, 24);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xe8dfd2, 0.85);
    rimLight.position.set(22, -10, -18);
    scene.add(rimLight);

    const camera = new THREE.PerspectiveCamera(25, 1, 1, 2000);

    const group = new THREE.Group();
    const parts = {};
    for (const id of Object.keys(data.parts)) {
      const part = (parts[id] = factories[id]());
      part.traverse((o) => {
        if (!o.isMesh) return;
        const mat = o.material;
        const mats = Array.isArray(mat) ? mat : [mat];
        mats.forEach((m) => {
          const tint = m.userData && m.userData.browserTint;
          if (tint && m.transmission) {
            m.transmission = 0;
            m.color.set(tint);
          }
          // Подчёркиваем контраст хирургического титана и фарфоровой эмали на светлом подиуме
          if (id === 'implant-fixture' || id === 'abutment-screw') {
            m.color.setHex(0x636870);
            m.roughness = Math.min(m.roughness, 0.34);
          } else if (id === 'abutment') {
            m.color.setHex(0xc79d52);
            m.roughness = 0.2;
          } else if (id === 'crown-molar') {
            if (m.clearcoat !== undefined) {
              m.color.setHex(0xf9f6ef);
              m.clearcoat = 0.85;
              m.roughness = 0.14;
            }
          }
        });
      });
      group.add(part);
    }

    const spin = new THREE.Group();
    spin.add(group);
    scene.add(spin);

    applyAssembly(parts, data, 1);
    group.updateMatrixWorld(true);
    const cDone = new THREE.Box3().setFromObject(group).getCenter(new THREE.Vector3());
    group.position.set(-cDone.x, 0, -cDone.z);

    const isPhone = () => window.innerWidth <= 760;
    const dir = new THREE.Vector3(0, 0.18, 1).normalize();
    const center = new THREE.Vector3();
    const size = new THREE.Vector3();
    const box = new THREE.Box3();
    const pb = new THREE.Box3();
    const m = new THREE.Matrix4();
    const tmpC = new THREE.Vector3();
    const tmpS = new THREE.Vector3();
    let framed = false;

    for (const part of Object.values(parts)) {
      part.traverse((o) => {
        if (o.isMesh && !o.geometry.boundingBox) o.geometry.computeBoundingBox();
      });
    }

    function frameBox() {
      box.makeEmpty();
      for (const part of Object.values(parts)) {
        part.updateMatrixWorld(true);
        part.traverse((o) => {
          if (!o.isMesh) return;
          m.copy(group.matrixWorld).invert().multiply(o.matrixWorld);
          box.union(pb.copy(o.geometry.boundingBox).applyMatrix4(m));
        });
      }
      box.getCenter(tmpC).add(group.position);
      box.getSize(tmpS);
    }

    let W = 0;
    let H = 0;
    function resize() {
      W = canvas.clientWidth || window.innerWidth;
      H = canvas.clientHeight || window.innerHeight;
      renderer.setSize(W, H, false);
      camera.aspect = W / H;
    }
    resize();
    window.addEventListener('resize', resize);

    const smooth = (e0, e1, x) => {
      const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
      return t * t * (3 - 2 * t);
    };

    let mx = 0;
    let my = 0;
    let tx = 0;
    let ty = 0;
    if (window.matchMedia('(pointer: fine)').matches) {
      window.addEventListener('pointermove', (e) => {
        tx = e.clientX / window.innerWidth - 0.5;
        ty = e.clientY / window.innerHeight - 0.5;
      });
    }

    let visible = true;
    new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
    }).observe(canvas);

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const still = location.hash === '#still' || location.search.includes('still') || reduce;
    const t0 = performance.now();

    renderer.setAnimationLoop((now) => {
      if (!visible) return;
      const p = window.heroAssembly ? window.heroAssembly() : { a: reduce ? 1 : 0.18 };
      const a = reduce ? 1 : p.a;
      const time = still ? 0 : (now - t0) / 1000;

      applyAssembly(parts, data, a);

      const drift = (1 - a) * (still ? 0 : 0.7);
      if (parts['crown-molar']) parts['crown-molar'].position.y += Math.sin(time * 0.9) * 0.45 * drift;
      if (parts['abutment-screw']) parts['abutment-screw'].position.y += Math.sin(time * 0.9 + 1) * 0.38 * drift;
      if (parts.abutment) parts.abutment.position.y += Math.sin(time * 0.9 + 2) * 0.3 * drift;

      mx += (tx - mx) * 0.06;
      my += (ty - my) * 0.06;
      const k = smooth(0, 1, a);
      spin.rotation.set(
        0.11 + my * 0.1,
        -0.52 + k * 0.72 + mx * 0.25 + (still ? 0 : Math.sin(time * 0.28) * 0.045),
        0
      );

      frameBox();
      const f = still || !framed ? 1 : 0.09;
      framed = true;
      center.lerp(tmpC, f);
      size.lerp(tmpS, f);

      const phone = isPhone();
      const tanV = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      const roomW = phone ? 0.76 : 0.38;
      const roomH = phone ? 0.38 : 0.64;
      const dist =
        Math.max(
          size.y / 2 / (tanV * roomH),
          Math.max(size.x, size.z) / 2 / (tanV * camera.aspect * roomW)
        ) * 1.12;

      camera.position.copy(center).addScaledVector(dir, dist);
      camera.lookAt(center);
      camera.near = dist / 20;
      camera.far = dist * 4;

      // На ПК модель стоит справа от заголовка (на световом пятне), на телефоне — в нижней половине над доком узлов
      if (phone) {
        camera.setViewOffset(W, H, 0, -H * 0.13, W, H);
      } else {
        camera.setViewOffset(W, H, -W * 0.22, H * 0.04, W, H);
      }
      camera.updateProjectionMatrix();
      renderer.render(scene, camera);
    });

    root.classList.add('has3d');
  } catch (err) {
    console.warn('3D fallback active:', err);
    root.classList.add('no3d');
  }
})();
