/* Логика всех 6 страниц клиники «КОНТУР»:
   - Мобильное меню
   - Скролл-сборка 3D-импланта + интерактивный переход по клику на любой из 5 узлов
   - Слайдер «Было и стало» с переключением клинических сценариев
   - Калькулятор «зуб под ключ» с передачей расчёта прямо в форму записи
   - Фильтры врачей, работ и мгновенный поиск по прайсу
   - Запись за 3 шага с автоподбором врача, слотов и маской телефона
   - Плавные появления GSAP ScrollTrigger + Lenis */
(function () {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const still = location.hash === '#still' || location.search.includes('still');
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const smooth = (e0, e1, x) => {
    const t = clamp((x - e0) / (e1 - e0));
    return t * t * (3 - 2 * t);
  };
  const rub = (n) => n.toLocaleString('ru-RU').replace(/\u00a0/g, ' ') + ' ₽';

  let lenis = null;

  // 1. Мобильное меню
  const burger = $('#burger');
  const mobMenu = $('#mobMenu');
  if (burger && mobMenu) {
    const setMenu = (open) => {
      burger.setAttribute('aria-expanded', String(open));
      mobMenu.hidden = !open;
    };
    burger.addEventListener('click', () => setMenu(mobMenu.hidden));
    $$('a', mobMenu).forEach((a) => a.addEventListener('click', () => setMenu(false)));
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !mobMenu.hidden) setMenu(false);
    });
  }

  // 2. Скролл-сборка 3D-импланта на главной + кликабельные узлы 1..5
  const heroStage = $('#heroStage');
  let heroUpdate = () => {};
  if (heroStage) {
    const tabs = $$('.assembly-tab', heroStage);
    const meterVal = $('#assemblyPct');
    const meterBar = $('#assemblyBar');
    // Границы фаз в applyAssembly: кость [0..0.06], имплант [0.04..0.36], абатмент [0.34..0.54], винт [0.54..0.79], коронка [0.79..1]
    const THRESHOLDS = [0.08, 0.36, 0.56, 0.8];
    const TARGET_PROGRESS = [0.03, 0.28, 0.5, 0.75, 0.98];

    // На самом верху страницы даём лёгкий старт 0.08, чтобы взрыв-схема сразу компактно помещалась в кадре
    let state = { p: 0, a: 0.08 };
    window.heroAssembly = () => state;

    heroUpdate = () => {
      const r = heroStage.getBoundingClientRect();
      const scrollable = Math.max(1, r.height - window.innerHeight);
      const p = clamp(-r.top / scrollable);
      const a = reduce ? 1 : 0.08 + 0.92 * smooth(0.02, 0.94, p);
      state = { p, a };

      const pct = Math.round(((a - 0.08) / 0.92) * 100);
      if (meterVal) meterVal.textContent = clamp(pct, 0, 100) + '%';
      if (meterBar) meterBar.style.width = clamp(pct, 0, 100) + '%';

      const activeIdx = THRESHOLDS.filter((th) => p >= th).length;
      tabs.forEach((btn, idx) => {
        btn.classList.toggle('is-active', idx === activeIdx);
      });
    };

    tabs.forEach((btn, idx) => {
      btn.addEventListener('click', () => {
        const rect = heroStage.getBoundingClientRect();
        const stageTop = window.scrollY + rect.top;
        const scrollable = Math.max(1, heroStage.offsetHeight - window.innerHeight);
        const dest = stageTop + TARGET_PROGRESS[idx] * scrollable;
        if (lenis) lenis.scrollTo(dest, { duration: 1.05 });
        else window.scrollTo({ top: dest, behavior: reduce ? 'auto' : 'smooth' });
      });
    });

    heroUpdate();
    window.addEventListener('scroll', heroUpdate, { passive: true });
    window.addEventListener('resize', heroUpdate);
  }

  // 3. Интерактив «Было и стало» с переключением сценариев
  const baStage = $('#baStage');
  if (baStage) {
    const range = $('.ba-range', baStage);
    const imgBefore = $('#baImgBefore');
    const imgAfter = $('#baImgAfter');
    const metaDesc = $('#baDesc');
    const metaTerm = $('#baTerm');
    const metaDoc = $('#baDoc');
    const metaCost = $('#baCost');
    const caseBtns = $$('[data-ba-case]');

    const BA_CASES = {
      smile: {
        before: 'img/case-smile-before.webp?v=3',
        after: 'img/case-smile-after.webp?v=3',
        beforeAlt: 'До лечения: диастема 1,8 мм между центральными резцами и неровный край эмали',
        afterAlt: 'После лечения: закрыта щель на элайнерах и установлены 6 тонких виниров E.max',
        desc: 'За 5 месяцев на элайнерах свели центральные резцы без спиливания здоровых стенок, затем после примерки Mock-up поставили 6 тонких виниров E.max оттенка A1.',
        term: '7 месяцев · 6 визитов',
        doc: 'А. Лебедева, Е. Морозова',
        cost: '387 000 ₽'
      },
      crowns: {
        before: 'img/case-crowns-before.webp?v=3',
        after: 'img/case-crowns-after.webp?v=3',
        beforeAlt: 'До лечения: четыре старые металлокерамические коронки с тёмно-серой металлической кромкой у десны',
        afterAlt: 'После лечения: четыре безметалловые коронки E.max в тон своим клыкам и ровный розовый край десны',
        desc: 'Под микроскопом сняли старую металлокерамику, за 2 недели на временных коронках восстановили розовый край десны и зафиксировали 4 коронки E.max без металла.',
        term: '3 недели · 4 визита',
        doc: 'Е. Морозова, техник Д. Волков',
        cost: '136 000 ₽'
      }
    };

    if (range) {
      range.addEventListener('input', () => {
        baStage.style.setProperty('--split', range.value + '%');
      });
    }

    caseBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.baCase;
        const c = BA_CASES[key];
        if (!c) return;
        caseBtns.forEach((b) => b.setAttribute('aria-selected', String(b === btn)));
        if (imgBefore) {
          imgBefore.src = c.before;
          imgBefore.alt = c.beforeAlt;
        }
        if (imgAfter) {
          imgAfter.src = c.after;
          imgAfter.alt = c.afterAlt;
        }
        if (metaDesc) metaDesc.textContent = c.desc;
        if (metaTerm) metaTerm.textContent = c.term;
        if (metaDoc) metaDoc.textContent = c.doc;
        if (metaCost) metaCost.textContent = c.cost;
      });
    });
  }

  // 4. Калькулятор «Зуб под ключ» + передача сметы в запись
  let currentCalcSummary = '';
  const calcForm = $('#calcForm');
  if (calcForm) {
    const outCount = $('#calcCount');
    const outTotal = $('#calcTotal');
    const outLines = $('#calcLines');
    const outTime = $('#calcTime');
    const outVisits = $('#calcVisits');
    const btnToBook = $('#calcToBook');
    let count = 1;
    const ABUTMENT = 14000;

    const updateCalc = () => {
      const impVal = +calcForm.elements.imp.value;
      const crownVal = +calcForm.elements.crown.value;
      const needBone = calcForm.elements.bone.checked;
      const boneVal = needBone ? 42000 : 0;
      const sum = count * (impVal + ABUTMENT + crownVal) + boneVal;

      const impTitle = impVal > 45000 ? 'Имплант Straumann (Швейцария)' : 'Имплант Osstem (Южная Корея)';
      const crownTitle = crownVal > 28000 ? 'Коронка керамика E.max' : 'Коронка цирконий Multi-layer';

      if (outTotal) outTotal.textContent = rub(sum);
      if (outLines) {
        const rows = [
          [impTitle + ' × ' + count, rub(count * impVal)],
          ['Индивидуальный титановый абатмент × ' + count, rub(count * ABUTMENT)],
          [crownTitle + ' × ' + count, rub(count * crownVal)],
          needBone ? ['Направленная костная пластика', rub(boneVal)] : null,
          ['3D-снимок КЛКТ и хирургический шаблон', '0 ₽']
        ].filter(Boolean);
        outLines.innerHTML = rows.map(([k, v]) => `<li><span>${k}</span><span>${v}</span></li>`).join('');
      }
      if (outTime) outTime.textContent = needBone ? 'Срок: 5–7 месяцев' : (impVal > 45000 ? 'Срок: 1,5–2 месяца' : 'Срок: 3–4 месяца');
      if (outVisits) outVisits.textContent = needBone ? '5 визитов' : '4 визита';

      const unit = count === 1 ? 'зуб' : count < 5 ? 'зуба' : 'зубов';
      currentCalcSummary = `${count} ${unit}, ${impVal > 45000 ? 'Straumann' : 'Osstem'}, ${crownVal > 28000 ? 'E.max' : 'Цирконий'}${needBone ? ' + костная пластика' : ''}: ${rub(sum)}`;
    };

    $$('[data-step]', calcForm).forEach((b) => {
      b.addEventListener('click', () => {
        count = clamp(count + Number(b.dataset.step), 1, 8);
        if (outCount) outCount.textContent = String(count);
        updateCalc();
      });
    });

    calcForm.addEventListener('change', updateCalc);
    updateCalc();

    if (btnToBook) {
      btnToBook.addEventListener('click', () => {
        const attached = $('#attachedCalc');
        const attachedText = $('#attachedCalcText');
        if (attached && attachedText && currentCalcSummary) {
          attachedText.textContent = currentCalcSummary;
          attached.hidden = false;
        }
      });
    }
  }

  // 5. Универсальные фильтры (врачи на vrachi.html, кейсы на raboty.html, категории прайса на ceny.html)
  function bindFilter(barId, itemSelector, attrName) {
    const bar = document.getElementById(barId);
    if (!bar) return;
    const btns = $$('button', bar);
    const items = $$(itemSelector);
    btns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const val = btn.dataset.filter;
        btns.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
        items.forEach((el) => {
          const tags = (el.getAttribute(attrName) || '').split(/\s+/);
          el.hidden = val !== 'all' && !tags.includes(val);
        });
      });
    });
  }

  bindFilter('docFilter', '.doc-wide', 'data-spec');
  bindFilter('caseFilter', '.case-card', 'data-cat');

  // Интерактивная схема 4 деталей зуба на implantaciya.html
  const anatomyBlock = document.getElementById('anatomyBlock');
  if (anatomyBlock) {
    const pins = $$('.exploded-pin', anatomyBlock);
    const cards = $$('.part-card', anatomyBlock);
    const activatePart = (id) => {
      pins.forEach((p) => p.classList.toggle('is-active', p.dataset.part === id));
      cards.forEach((c) => c.classList.toggle('is-active', c.dataset.part === id));
    };
    pins.forEach((p) => {
      p.addEventListener('click', () => activatePart(p.dataset.part));
      p.addEventListener('mouseenter', () => activatePart(p.dataset.part));
    });
    cards.forEach((c) => {
      c.addEventListener('click', () => activatePart(c.dataset.part));
      c.addEventListener('mouseenter', () => activatePart(c.dataset.part));
      c.addEventListener('focus', () => activatePart(c.dataset.part));
    });
  }

  // Поиск + фильтр на странице цен
  const priceWrap = $('#priceGroups');
  if (priceWrap) {
    const searchInput = $('#priceSearch');
    const filterBar = $('#priceFilter');
    const emptyMsg = $('#priceEmpty');
    let activeCat = 'all';

    const applyPriceFilter = () => {
      const q = (searchInput ? searchInput.value : '').trim().toLowerCase();
      let visibleGroups = 0;
      $$('.pgroup', priceWrap).forEach((group) => {
        let hasMatch = false;
        $$('li', group).forEach((li) => {
          const ok = !q || li.textContent.toLowerCase().includes(q);
          li.hidden = !ok;
          if (ok) hasMatch = true;
        });
        const catOk = activeCat === 'all' || group.dataset.cat === activeCat;
        group.hidden = !(hasMatch && catOk);
        if (!group.hidden) visibleGroups++;
      });
      if (emptyMsg) emptyMsg.hidden = visibleGroups > 0;
    };

    if (searchInput) searchInput.addEventListener('input', applyPriceFilter);
    if (filterBar) {
      const btns = $$('button', filterBar);
      btns.forEach((btn) => {
        btn.addEventListener('click', () => {
          activeCat = btn.dataset.filter || 'all';
          btns.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
          applyPriceFilter();
        });
      });
    }
  }

  // 6. Онлайн-запись за 3 шага
  const bookSection = $('#book');
  if (bookSection) {
    const DOCTORS = [
      { name: 'Андрей Соколов', role: 'Главный врач, хирург-имплантолог · стаж 22 года', img: 'img/doctor-1-surgeon.webp?v=3' },
      { name: 'Елена Морозова', role: 'Стоматолог-ортопед: виниры и коронки · стаж 14 лет', img: 'img/doctor-2-prosthodontist.webp?v=3' },
      { name: 'Анна Лебедева', role: 'Ортодонт: элайнеры и исправление прикуса · стаж 9 лет', img: 'img/doctor-3-orthodontist.webp?v=3' },
      { name: 'Максим Карпов', role: 'Терапевт-микроскопист: лечение каналов и гигиена · стаж 11 лет', img: 'img/doctor-4-therapist.webp?v=3' }
    ];
    const TIMES = [
      ['10:30', '15:30'],
      ['11:30', '17:00'],
      ['10:00', '14:30'],
      ['12:00', '18:00']
    ];

    const fmtDay = (offset) => {
      if (offset === 1) return 'Завтра';
      const d = new Date();
      d.setDate(d.getDate() + offset);
      return d.toLocaleDateString('ru-RU', { weekday: 'short', day: 'numeric', month: 'short' }).replace('.', '');
    };

    const chips = $$('#bookChips button', bookSection);
    const slotsWrap = $('#bookSlots', bookSection);
    const docImg = $('#bookDocImg', bookSection);
    const docName = $('#bookDocName', bookSection);
    const docRole = $('#bookDocRole', bookSection);

    let chosenDoc = 0;
    let chosenSlot = '';
    let chosenTopic = '';

    const selectDoc = (idx) => {
      chosenDoc = idx;
      const d = DOCTORS[idx] || DOCTORS[0];
      if (docImg) docImg.src = d.img;
      if (docName) docName.textContent = d.name;
      if (docRole) docRole.textContent = d.role;

      const slotLabels = [
        fmtDay(1) + ', ' + TIMES[idx][0],
        fmtDay(1) + ', ' + TIMES[idx][1],
        fmtDay(2) + ', ' + TIMES[(idx + 1) % 4][0],
        fmtDay(3) + ', ' + TIMES[(idx + 2) % 4][1]
      ];
      chosenSlot = slotLabels[0];

      if (slotsWrap) {
        slotsWrap.innerHTML = slotLabels
          .map((label, k) => `<button type="button" class="slot-btn" role="radio" aria-checked="${k === 0}">${label}</button>`)
          .join('');
        $$('button', slotsWrap).forEach((b) => {
          b.addEventListener('click', () => {
            $$('button', slotsWrap).forEach((x) => x.setAttribute('aria-checked', String(x === b)));
            chosenSlot = b.textContent;
          });
        });
      }
    };

    const selectChip = (chipBtn) => {
      if (!chipBtn) return;
      chips.forEach((x) => x.setAttribute('aria-checked', String(x === chipBtn)));
      chosenTopic = chipBtn.textContent.trim();
      selectDoc(Number(chipBtn.dataset.doc || 0));
    };

    chips.forEach((c) => c.addEventListener('click', () => selectChip(c)));
    const initialDoc = Number(bookSection.dataset.defaultDoc || 0);
    const startChip = chips.find((c) => Number(c.dataset.doc) === initialDoc) || chips[0];
    selectChip(startChip);

    // Ссылки «Записаться к врачу» автоматически выбирают специалиста
    $$('[data-pick-doc]').forEach((trigger) => {
      trigger.addEventListener('click', () => {
        const targetIdx = Number(trigger.dataset.pickDoc || 0);
        const matchChip = chips.find((c) => Number(c.dataset.doc) === targetIdx);
        if (matchChip) selectChip(matchChip);
        else selectDoc(targetIdx);
      });
    });

    const formWrap = $('#bookFormWrap', bookSection);
    const okWrap = $('#bookOkWrap', bookSection);
    const form = $('form', formWrap);
    const errEl = $('#bookErr', bookSection);
    const ticketEl = $('#bookTicket', bookSection);
    const resetBtn = $('#bookAgain', bookSection);

    if (form) {
      const phoneInput = form.elements.phone;
      phoneInput.addEventListener('input', () => {
        let digits = phoneInput.value.replace(/\D/g, '');
        if (!digits) {
          phoneInput.value = '';
          return;
        }
        if (digits[0] === '8') digits = '7' + digits.slice(1);
        if (digits[0] !== '7') digits = '7' + digits;
        digits = digits.slice(0, 11);
        let formatted = '+7';
        if (digits.length > 1) formatted += ' (' + digits.slice(1, 4);
        if (digits.length >= 4) formatted += ')';
        if (digits.length > 4) formatted += ' ' + digits.slice(4, 7);
        if (digits.length > 7) formatted += '-' + digits.slice(7, 9);
        if (digits.length > 9) formatted += '-' + digits.slice(9, 11);
        phoneInput.value = formatted;
      });

      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const name = form.elements.name.value.trim();
        const digits = phoneInput.value.replace(/\D/g, '');
        const agree = form.elements.agree.checked;

        form.elements.name.setAttribute('aria-invalid', String(!name));
        phoneInput.setAttribute('aria-invalid', String(digits.length !== 11));

        let msg = '';
        if (!name) msg = 'Введите ваше имя, чтобы мы оформили пропуск и карту';
        else if (digits.length !== 11) msg = 'Проверьте номер телефона: нужны все 11 цифр';
        else if (!agree) msg = 'Отметьте согласие на обработку персональных данных';

        if (msg) {
          if (errEl) {
            errEl.textContent = msg;
            errEl.hidden = false;
          }
          return;
        }
        if (errEl) errEl.hidden = true;

        const attached = $('#attachedCalc');
        const attachedText = $('#attachedCalcText');
        const hasCalc = attached && !attached.hidden && attachedText && attachedText.textContent;

        const lines = [
          'ТАЛОН ЗАПИСИ · КЛИНИКА «КОНТУР»',
          'Пациент: ' + name,
          'Телефон: ' + phoneInput.value,
          'Повод: ' + chosenTopic,
          'Врач: ' + DOCTORS[chosenDoc].name,
          'Дата и время: ' + chosenSlot,
          hasCalc ? 'Расчёт: ' + attachedText.textContent : null,
          'Адрес: Екатеринбург, ул. Бориса Ельцина, 6 (1 этаж)'
        ].filter(Boolean);

        if (ticketEl) ticketEl.textContent = lines.join('\n');
        formWrap.hidden = true;
        okWrap.hidden = false;
        okWrap.focus({ preventScroll: true });
      });
    }

    if (resetBtn && form) {
      resetBtn.addEventListener('click', () => {
        form.reset();
        okWrap.hidden = true;
        formWrap.hidden = false;
        form.elements.name.focus();
      });
    }
  }

  // 7. Плавная прокрутка Lenis + анимации появления GSAP ScrollTrigger
  if (!window.gsap || reduce || still) return;
  window.gsap.registerPlugin(window.ScrollTrigger);

  if (window.Lenis) {
    lenis = new window.Lenis({ lerp: 0.11, smoothWheel: true });
    lenis.on('scroll', () => {
      window.ScrollTrigger.update();
      heroUpdate();
    });
    window.gsap.ticker.add((t) => lenis.raf(t * 1000));
    window.gsap.ticker.lagSmoothing(0);

    $$('a[href^="#"]').forEach((link) => {
      link.addEventListener('click', (e) => {
        const href = link.getAttribute('href');
        if (!href || href === '#') return;
        const target = href === '#top' ? 0 : $(href);
        if (target === null) return;
        e.preventDefault();
        lenis.scrollTo(target, { offset: href === '#top' ? 0 : -74, duration: 1.1 });
      });
    });
  }

  // Одно аккуратное появление первого экрана и сдержанный вход секций
  const heroTargets = heroStage ? '#heroCopy > *' : '.page-hero-copy > *';
  if ($(heroTargets)) {
    window.gsap.from(heroTargets, {
      y: 22,
      opacity: 0,
      duration: 0.75,
      stagger: 0.07,
      ease: 'power3.out',
      clearProps: 'transform,opacity'
    });
  }

  window.ScrollTrigger.batch('.scard, .doc-card, .protocol-card, .equip-card, .lab-fact, .sys-card, .part-card, .case-card, .service-row, .doc-wide, .pgroup', {
    start: 'top 88%',
    once: true,
    onEnter: (batch) => {
      window.gsap.from(batch, {
        y: 26,
        opacity: 0,
        duration: 0.65,
        stagger: 0.07,
        ease: 'power2.out',
        clearProps: 'transform,opacity'
      });
    }
  });
})();
