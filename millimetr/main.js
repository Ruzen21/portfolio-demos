/* Интерфейс всех страниц. Каждый блок включается, только если он есть на странице:
   меню, сборка импланта по прокрутке (главная), слайдер «было и стало», калькулятор зуба под ключ,
   фильтр врачей, поиск по ценам, запись с подбором врача по жалобе и демо-уведомлением в Telegram,
   плавная прокрутка Lenis и появление блоков GSAP */
(function () {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const still = location.hash === '#still' || location.search.includes('still');
  // #rec: запись видео покадрово — без плавной прокрутки Lenis, прокруткой управляет запись
  const rec = location.hash === '#rec';
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const smooth = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0)); return t * t * (3 - 2 * t); };
  const rub = n => n.toLocaleString('ru-RU').replace(/ /g, ' ') + ' ₽';

  // меню на узких экранах
  const burger = $('#burger'), menu = $('#menu');
  const setMenu = open => { burger.setAttribute('aria-expanded', String(open)); menu.hidden = !open; };
  burger.addEventListener('click', () => setMenu(menu.hidden));
  $$('a', menu).forEach(a => a.addEventListener('click', () => setMenu(false)));

  // первый экран главной: доля прокрутки секции → сборка импланта
  const hero = $('#hero');
  let heroUpdate = () => {};
  if (hero) {
    const copy = $('#heroCopy'), steps = $('#steps'), items = $$('li', steps);
    const gaugeN = $('#gaugeN'), gaugeBar = $('#gaugeBar'), hint = $('#scrollHint');
    const PHASES = [.04, .36, .54, .79]; // границы шагов как в applyAssembly из 3d/implants.mjs
    let state = { p: 0, a: 0, intro: 1 };
    window.heroAssembly = () => state;
    heroUpdate = () => {
      const r = hero.getBoundingClientRect();
      const p = clamp(-r.top / (r.height - innerHeight));
      const a = smooth(.1, .9, p);
      const intro = 1 - smooth(.02, .1, p);
      state = { p, a, intro };
      copy.style.opacity = intro;
      copy.style.transform = `translateY(calc(${innerWidth <= 760 ? '0px' : '-46%'} - ${(1 - intro) * 60}px))`;
      copy.style.visibility = intro < .01 ? 'hidden' : '';
      const sv = smooth(.08, .13, p);
      steps.style.opacity = sv;
      steps.style.visibility = sv < .01 ? 'hidden' : 'visible';
      const idx = PHASES.filter(x => a >= x).length;
      items.forEach((li, i) => li.classList.toggle('on', i === idx));
      gaugeN.textContent = Math.round(a * 100);
      gaugeBar.style.width = a * 100 + '%';
      hint.style.opacity = intro;
      hero.classList.toggle('intro-on', intro > .5);
    };
    heroUpdate();
    addEventListener('scroll', heroUpdate, { passive: true });
    addEventListener('resize', heroUpdate);
  }

  // было и стало
  const ba = $('#ba');
  if (ba) { const range = $('.ba-range', ba); range.addEventListener('input', () => ba.style.setProperty('--x', range.value + '%')); }

  // калькулятор: количество зубов, имплант, коронка, наращивание кости
  const calcForm = $('#calcForm');
  if (calcForm) {
    const cN = $('#cN');
    let n = 1;
    const ABUT = 12000;
    const calc = () => {
      const imp = +calcForm.elements.imp.value, crown = +calcForm.elements.crown.value, bone = calcForm.elements.bone.checked ? 45000 : 0;
      $('#cTotal').textContent = rub(n * (imp + ABUT + crown) + bone);
      const impName = imp === 58000 ? 'Имплант премиум' : 'Имплант стандарт';
      const crownName = crown === 30000 ? 'Коронка из циркония' : 'Металлокерамика';
      $('#cLines').innerHTML = [
        [impName + ' × ' + n, rub(n * imp)],
        ['Абатмент × ' + n, rub(n * ABUT)],
        [crownName + ' × ' + n, rub(n * crown)],
        bone ? ['Наращивание кости', rub(bone)] : null,
        ['3D-снимок КЛКТ', 'бесплатно']
      ].filter(Boolean).map(([a, b]) => `<li><span>${a}</span><span>${b}</span></li>`).join('');
      $('#cTime').textContent = bone ? 'Срок: 6–8 месяцев, 5 визитов' : 'Срок: 3–4 месяца, 4 визита';
    };
    $$('.stepper button').forEach(b => b.addEventListener('click', () => { n = clamp(n + +b.dataset.d, 1, 8); cN.textContent = n; calc(); }));
    calcForm.addEventListener('change', calc);
    calc();
  }

  // кнопки-фильтры: одна нажата, показываем подходящие элементы
  function filterGroup(group, apply) {
    const btns = $$('button', group);
    btns.forEach(b => b.addEventListener('click', () => {
      btns.forEach(x => x.setAttribute('aria-pressed', String(x === b)));
      apply(b.dataset.f);
    }));
  }
  const docFilter = $('#docFilter');
  if (docFilter) filterGroup(docFilter, f => $$('.dcard').forEach(c => { c.hidden = f !== 'all' && c.dataset.tags !== f; }));

  // цены: поиск по названию и фильтр по направлению
  const prices = $('#prices');
  if (prices) {
    const search = $('#priceSearch'), empty = $('#priceEmpty');
    let group = 'all';
    const apply = () => {
      const q = search.value.trim().toLowerCase();
      let shown = 0;
      $$('.pgroup', prices).forEach(g => {
        let any = false;
        $$('li', g).forEach(li => { const ok = !q || li.textContent.toLowerCase().includes(q); li.hidden = !ok; any = any || ok; });
        g.hidden = !any || (group !== 'all' && g.dataset.g !== group);
        if (!g.hidden) shown++;
      });
      empty.hidden = shown > 0;
    };
    search.addEventListener('input', apply);
    filterGroup($('#priceFilter'), f => { group = f; apply(); });
  }

  // запись: жалоба → врач → ближайшие окна
  const book = $('#book');
  if (book) {
    const DOCS = [
      { name: 'Андрей Соколов', role: 'Хирург-имплантолог', img: 'img/doctor-1-surgeon.webp' },
      { name: 'Елена Морозова', role: 'Ортопед: коронки и виниры', img: 'img/doctor-2-prosthodontist.webp' },
      { name: 'Анна Лебедева', role: 'Ортодонт: элайнеры', img: 'img/doctor-3-orthodontist.webp' },
      { name: 'Максим Карпов', role: 'Терапевт, лечение под микроскопом', img: 'img/doctor-4-therapist.webp' }
    ];
    const SLOTS = [['10:30', '16:00'], ['12:15', '18:30'], ['09:45', '14:00'], ['11:00', '17:45']];
    const day = k => { const d = new Date(); d.setDate(d.getDate() + k); return k === 1 ? 'Завтра' : d.toLocaleDateString('ru-RU', { weekday: 'short', day: 'numeric', month: 'short' }).replace('.', ''); };
    const chips = $$('#chips button'), slotsBox = $('#slots');
    let doc = 0, slot = '', complaint = '';
    const pickDoc = i => {
      doc = i;
      const d = DOCS[i];
      $('#pDoc').src = d.img; $('#pName').textContent = d.name; $('#pRole').textContent = d.role;
      const list = [day(1) + ', ' + SLOTS[i][0], day(1) + ', ' + SLOTS[i][1], day(2) + ', ' + SLOTS[(i + 1) % 4][0], day(3) + ', ' + SLOTS[(i + 2) % 4][1]];
      slotsBox.innerHTML = list.map((s, k) => `<button type="button" role="radio" aria-checked="${k === 0}">${s}</button>`).join('');
      slot = list[0];
      $$('button', slotsBox).forEach(b => b.addEventListener('click', () => {
        $$('button', slotsBox).forEach(x => x.setAttribute('aria-checked', String(x === b)));
        slot = b.textContent;
      }));
    };
    const choose = c => {
      chips.forEach(x => x.setAttribute('aria-checked', String(x === c)));
      complaint = c.textContent;
      pickDoc(+c.dataset.doc);
    };
    chips.forEach(c => c.addEventListener('click', () => choose(c)));
    const chipFor = i => chips.find(c => +c.dataset.doc === +i) || chips[0];
    choose(chipFor(book.dataset.doc || 0));
    // «Записаться» у врача или услуги сразу выбирает нужного врача
    $$('[data-book]').forEach(a => a.addEventListener('click', () => choose(chipFor(a.dataset.book))));
    const cBook = $('#cBook');
    if (cBook) cBook.addEventListener('click', () => choose(chips[0]));

    const box = $('#bookForm'), ok = $('#bookOk'), form = $('form', box), err = $('.err', form);
    const phone = form.elements.phone;
    phone.addEventListener('input', () => {
      let d = phone.value.replace(/\D/g, '');
      if (!d) { phone.value = ''; return; }
      if (d[0] === '8') d = '7' + d.slice(1);
      if (d[0] !== '7') d = '7' + d;
      d = d.slice(0, 11);
      let out = '+7';
      if (d.length > 1) out += ' (' + d.slice(1, 4);
      if (d.length >= 4) out += ')';
      if (d.length > 4) out += ' ' + d.slice(4, 7);
      if (d.length > 7) out += '-' + d.slice(7, 9);
      if (d.length > 9) out += '-' + d.slice(9, 11);
      phone.value = out;
    });
    form.addEventListener('submit', e => {
      e.preventDefault();
      const name = form.elements.name.value.trim(), digits = phone.value.replace(/\D/g, '');
      form.elements.name.setAttribute('aria-invalid', String(!name));
      phone.setAttribute('aria-invalid', String(digits.length !== 11));
      let msg = '';
      if (!name) msg = 'Укажите имя';
      else if (digits.length !== 11) msg = 'Проверьте номер телефона: нужно 11 цифр';
      else if (!form.elements.agree.checked) msg = 'Отметьте согласие на обработку данных';
      if (msg) { err.textContent = msg; err.hidden = false; return; }
      err.hidden = true;
      $('#tgMsg').textContent =
        'Новая запись с сайта\n' +
        'Имя: ' + name + '\n' +
        'Телефон: ' + phone.value + '\n' +
        'Жалоба: ' + complaint + '\n' +
        'Врач: ' + DOCS[doc].name + '\n' +
        'Время: ' + slot + '\n' +
        'Страница: ' + document.title.split(' — ')[0];
      box.hidden = true; ok.hidden = false; ok.focus({ preventScroll: true });
    });
    $('#again').addEventListener('click', () => { form.reset(); ok.hidden = true; box.hidden = false; form.elements.name.focus(); });
  }

  if (!window.gsap || reduce) return;
  gsap.registerPlugin(ScrollTrigger);

  // плавная прокрутка колесом и якоря на этой же странице
  if (window.Lenis && !still && !rec) {
    const lenis = new Lenis({ lerp: .1 });
    lenis.on('scroll', () => { ScrollTrigger.update(); heroUpdate(); });
    gsap.ticker.add(t => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
    $$('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
      const id = a.getAttribute('href');
      const target = id === '#top' ? 0 : $(id);
      if (target === null) return;
      e.preventDefault();
      lenis.scrollTo(target, { offset: id === '#top' ? 0 : -68, duration: 1.4 });
    }));
  }

  // появление: текст первого экрана, затем блоки по мере прокрутки
  if (still) return;
  if (hero) gsap.from('#heroCopy > *', { y: 28, opacity: 0, duration: 1, stagger: .09, ease: 'expo.out', delay: .15 });
  else gsap.from('.phead-in > *, .phead-in > div > *', { y: 28, opacity: 0, duration: 1, stagger: .07, ease: 'expo.out', delay: .1 });
  // при записи видео прокрутка быстрая: блоки показываем сразу, без появления
  if (rec) return;
  const rise = (targets, trigger, extra) => {
    if (!$(trigger)) return;
    gsap.from(targets, Object.assign({ y: 48, opacity: 0, duration: 1, stagger: .08, ease: 'power3.out', scrollTrigger: { trigger, start: 'top 86%' } }, extra));
  };
  $$('.head').forEach(h => gsap.from(h.children, { y: 48, opacity: 0, duration: 1, stagger: .08, ease: 'power3.out', scrollTrigger: { trigger: h, start: 'top 86%' } }));
  rise('.svc', '.svc-grid');
  rise('.ba', '.ba', { y: 70 });
  rise('.facts li', '.facts');
  rise('.strip img', '.strip');
  rise('.doc', '.docs');
  rise('.calc-l, .calc-r', '.calc');
  rise('.rev', '.revs');
  rise('.book-l, .book-r', '.book');
  $$('.srow, .dcard, .case, .pgroup, .timeline li, .c3, .g, .eq, .gk').forEach(el =>
    gsap.from(el, { y: 40, opacity: 0, duration: .9, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 90%' } }));
})();
