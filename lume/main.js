/* Интерфейс: ссылки с прокруткой текста, магнитные кнопки, шапка с подложкой при прокрутке,
   ленты пакетов и отзывов, форма записи с демо-уведомлением в Telegram,
   плавная прокрутка Lenis и анимации GSAP: появление первого экрана и движение при прокрутке */
(function () {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(pointer: fine)').matches;
  const still = location.search.includes('still');
  // #rec: запись видео покадрово — без плавной прокрутки Lenis и без появления блоков, прокруткой управляет запись
  const rec = location.hash === '#rec';

  document.querySelectorAll('.roll').forEach(a => {
    const t = a.textContent.trim();
    a.innerHTML = '<span class="roll-in"><span>' + t + '</span><span aria-hidden="true">' + t + '</span></span>';
  });

  const bar = document.getElementById('bar');
  const onScroll = () => bar.classList.toggle('solid', scrollY > 40);
  onScroll(); addEventListener('scroll', onScroll, { passive: true });

  if (fine && !reduce) {
    document.querySelectorAll('[data-magnetic]').forEach(el => {
      el.addEventListener('pointermove', e => {
        const r = el.getBoundingClientRect();
        const x = (e.clientX - r.left - r.width / 2) * 0.3, y = (e.clientY - r.top - r.height / 2) * 0.3;
        el.style.transform = `translate(${x}px, ${y}px)`;
        const inner = el.querySelector('.mag-in');
        if (inner) inner.style.transform = `translate(${x * 0.35}px, ${y * 0.35}px)`;
      });
      el.addEventListener('pointerleave', () => {
        el.style.transform = '';
        const inner = el.querySelector('.mag-in');
        if (inner) inner.style.transform = '';
      });
    });
  }

  // ленты: стрелки листают на одну карточку, мышью можно тянуть, популярный пакет стоит по центру
  document.querySelectorAll('[data-carousel]').forEach(track => {
    const btns = track.previousElementSibling.querySelectorAll('.arrow');
    const step = () => track.children[0].getBoundingClientRect().width + (parseFloat(getComputedStyle(track).columnGap) || 16);
    const update = () => {
      if (!btns.length) return;
      btns[0].disabled = track.scrollLeft < 4;
      btns[1].disabled = track.scrollLeft > track.scrollWidth - track.clientWidth - 4;
    };
    btns.forEach(b => b.addEventListener('click', () => track.scrollBy({ left: step() * +b.dataset.dir, behavior: reduce ? 'auto' : 'smooth' })));
    track.addEventListener('scroll', update, { passive: true });
    const hot = track.querySelector('.hot');
    if (hot) track.scrollLeft = hot.offsetLeft - (track.clientWidth - hot.offsetWidth) / 2;
    update();
    track.querySelectorAll('img').forEach(i => { i.draggable = false; });

    if (!fine) return;
    let down = false, moved = false, sx = 0, sl = 0;
    track.addEventListener('pointerdown', e => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      down = true; moved = false; sx = e.clientX; sl = track.scrollLeft;
    });
    addEventListener('pointermove', e => {
      if (!down) return;
      const dx = e.clientX - sx;
      if (!moved && Math.abs(dx) > 5) { moved = true; track.style.scrollSnapType = 'none'; track.classList.add('dragging'); }
      if (moved) track.scrollLeft = sl - dx;
    });
    addEventListener('pointerup', () => {
      if (!down) return;
      down = false;
      if (!moved) return;
      // после перетаскивания лента доводит до ближайшей карточки
      track.style.scrollSnapType = '';
      track.classList.remove('dragging');
    });
    track.addEventListener('click', e => { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } }, true);
  });

  // запись
  const formBox = document.getElementById('bookForm'), ok = document.getElementById('bookOk');
  const form = formBox.querySelector('form'), field = n => form.elements[n];
  const err = form.querySelector('.err');

  document.querySelectorAll('[data-pack]').forEach(a => a.addEventListener('click', () => {
    field('service').value = a.dataset.pack;
  }));

  // «Выбрать день»: открывается системный выбор даты, выбранный день пишется на самой кнопке
  const date = field('date'), pickLabel = form.querySelector('.pick-label');
  const iso = d => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  const nice = v => new Date(v + 'T00:00').toLocaleDateString('ru-RU', { weekday: 'short', day: 'numeric', month: 'long' });
  const today = new Date();
  date.min = iso(today);
  date.max = iso(new Date(today.getTime() + 60 * 864e5));
  form.querySelectorAll('input[name="day"]').forEach(r => r.addEventListener('change', () => {
    const other = field('day').value === 'other';
    date.hidden = !other || !!date.value;
    if (other && !date.value) { date.focus(); try { date.showPicker(); } catch (e) {} }
  }));
  // повторное нажатие на кнопку с датой снова открывает выбор дня
  form.querySelector('input[value="other"]').addEventListener('click', () => {
    if (!date.value) return;
    date.hidden = false;
    try { date.showPicker(); } catch (e) {}
  });
  date.addEventListener('change', () => {
    pickLabel.textContent = date.value ? nice(date.value) : 'Выбрать день';
    if (!date.value) return;
    date.hidden = true;
    err.hidden = true;
  });
  const resetDay = () => { date.hidden = true; pickLabel.textContent = 'Выбрать день'; };

  const phone = field('phone');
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
    const name = field('name').value.trim(), digits = phone.value.replace(/\D/g, '');
    field('name').setAttribute('aria-invalid', String(!name));
    phone.setAttribute('aria-invalid', String(digits.length !== 11));
    let msg = '';
    if (!name) msg = 'Укажите имя';
    else if (digits.length !== 11) msg = 'Проверьте номер телефона: нужно 11 цифр';
    else if (field('day').value === 'other' && !date.value) msg = 'Выберите день визита';
    else if (!field('agree').checked) msg = 'Отметьте согласие на обработку данных';
    if (msg) { err.textContent = msg; err.hidden = false; return; }
    err.hidden = true;
    document.getElementById('tgMsg').textContent =
      'Новая заявка с сайта\n' +
      'Имя: ' + name + '\n' +
      'Телефон: ' + phone.value + '\n' +
      'Услуга: ' + field('service').value + '\n' +
      'Когда: ' + (field('day').value === 'other' ? nice(date.value) : field('day').value) + ', ' + field('time').value.toLowerCase();
    formBox.hidden = true; ok.hidden = false; ok.focus({ preventScroll: true });
  });
  document.getElementById('again').addEventListener('click', () => {
    form.reset(); resetDay(); ok.hidden = true; formBox.hidden = false; field('name').focus();
  });

  if (!window.gsap || reduce) return;
  gsap.registerPlugin(ScrollTrigger);

  // плавная прокрутка колесом; на телефоне остаётся родная
  if (window.Lenis && !still && !rec) {
    const lenis = new Lenis({ lerp: 0.1 });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(t => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
    document.querySelectorAll('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
      const id = a.getAttribute('href');
      const target = id === '#top' ? 0 : document.querySelector(id);
      if (target === null) return;
      e.preventDefault();
      lenis.scrollTo(target, { offset: id === '#book' ? -110 : -40, duration: 1.4 });
    }));
  }

  // появление: название салона поднимается по буквам сразу, затем текст и кнопки, 3D проявляется вместе с названием
  const tl = gsap.timeline({ defaults: { ease: 'expo.out' } });
  tl.from('.word > span', { yPercent: 70, opacity: 0, duration: 1.1, stagger: 0.06 }, 0)
    .from('.kicker', { y: 16, opacity: 0, duration: 0.8 }, 0.3)
    .from('.scene', { opacity: 0, duration: 1.2, ease: 'power2.out' }, 0.1)
    .from('.hero-copy > *', { y: 24, opacity: 0, duration: 0.9, stagger: 0.08 }, 0.25);
  // ?still: сразу финальное состояние, для скриншотов
  if (still) tl.progress(1);

  // прокрутка: буквы уезжают медленнее страницы, 3D поднимается быстрее, получается глубина
  const scrub = (target, vars, trigger, start = 'top bottom', end = 'bottom top') =>
    gsap.to(target, Object.assign({ ease: 'none', scrollTrigger: { trigger, start, end, scrub: true } }, vars));
  scrub('.word', { yPercent: -18 }, '.hero', 'top top');
  scrub('.hero-copy', { y: -60 }, '.hero', 'top top');
  ScrollTrigger.create({ trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true,
    onUpdate: s => window.__lumeScroll && window.__lumeScroll(s.progress) });
  gsap.fromTo('.drop', { y: 80 }, { y: -40, ease: 'none', scrollTrigger: { trigger: '.facts-wrap', start: 'top bottom', end: 'bottom top', scrub: true } });

  // работы: колонки едут с разной скоростью
  if (innerWidth > 760) {
    scrub('.col-a', { y: -30 }, '.gallery');
    scrub('.col-b', { y: -150 }, '.gallery');
    scrub('.col-c', { y: -80 }, '.gallery');
  }
  // запись: баночка крема наплывает на фото зала
  gsap.fromTo('.book-obj', { y: 90, rotate: -14 }, { y: -50, rotate: 6, ease: 'none', scrollTrigger: { trigger: '.book', start: 'top bottom', end: 'bottom top', scrub: true } });

  // бледные слова разделов и название в подвале выезжают по буквам
  document.querySelectorAll('.ghost-word, .foot-word').forEach(el => {
    el.innerHTML = [...el.textContent].map(ch => '<span style="display:inline-block">' + (ch === ' ' ? '&nbsp;' : ch) + '</span>').join('');
    if (still || rec) return;
    gsap.from(el.children, { yPercent: 50, opacity: 0, stagger: 0.03, duration: 1, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 90%' } });
  });
  if (still || rec) return;

  // карточки поднимаются по очереди, когда до них доходит прокрутка
  const rise = (targets, trigger, extra) => gsap.from(targets, Object.assign({ y: 50, opacity: 0, duration: 1, stagger: 0.09, ease: 'power3.out', scrollTrigger: { trigger, start: 'top 88%' } }, extra));
  rise('.facts li', '.facts');
  rise('.packs .track', '.packs .track', { y: 70 });
  rise('.gallery figure', '.gallery');
  rise('.rev-track', '.rev-track', { y: 70 });
  rise('.book-l, .book-r', '.book');
  rise('.ct', '.ct-grid');
})();
