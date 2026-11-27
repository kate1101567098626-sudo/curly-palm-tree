/* MOTORHAUS — public demo website
   Services, team, reveal, booking flow wired to the shared demo store. */
(function () {
  'use strict';

  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  var money = function (n) { return Math.round(Number(n) || 0).toLocaleString('ru-RU') + ' ₴'; };
  var pad = function (n) { return String(n).padStart(2, '0'); };

  var RM = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- toasts ---------- */
  function toast(title, text, kind) {
    var stack = $('[data-toasts]');
    if (!stack) return;
    var el = document.createElement('div');
    el.className = 'toast ' + (kind || '');
    el.innerHTML = '<div><b>' + esc(title) + '</b><p>' + esc(text) + '</p></div>';
    stack.appendChild(el);
    window.setTimeout(function () {
      el.classList.add('out');
      window.setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 320);
    }, 4600);
  }

  /* ---------- icons ---------- */
  var ICONS = {
    oil: '<path d="M17 5l-5 6v11a5 5 0 0 0 10 0V11z" fill="none" stroke="currentColor" stroke-width="1.2"/><path d="M12 17h10" stroke="currentColor" stroke-width="1.2"/><path d="M24 12h4" stroke="currentColor" stroke-width="1.2"/>',
    scan: '<rect x="5" y="7" width="24" height="16" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.2"/><path d="M9 15h3l2-4 3 8 2-4h5" fill="none" stroke="currentColor" stroke-width="1.2"/>',
    engine: '<path d="M8 13h4l3-4h8v5h4v7h-4v4H13l-3-4H8z" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/><path d="M15 9V6h6v3M25 15v6" stroke="currentColor" stroke-width="1.2"/>',
    gearbox: '<circle cx="17" cy="16" r="5.5" fill="none" stroke="currentColor" stroke-width="1.2"/><path d="M17 6v4M17 22v4M7 16h4M23 16h4M10 9l3 3M21 20l3 3M24 9l-3 3M13 20l-3 3" stroke="currentColor" stroke-width="1.2"/>',
    brake: '<circle cx="17" cy="16" r="9" fill="none" stroke="currentColor" stroke-width="1.2"/><circle cx="17" cy="16" r="3.4" fill="none" stroke="currentColor" stroke-width="1.2"/><path d="M24 9.5c3 1.6 3 11.4 0 13" fill="none" stroke="currentColor" stroke-width="1.6"/>',
    suspension: '<path d="M11 6h12M11 26h12" stroke="currentColor" stroke-width="1.2"/><path d="M17 8v3l-3 2 6 2-6 2 6 2-3 2v3" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/>',
    bolt: '<path d="M19 4L9 18h6l-2 10 11-15h-7z" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/>',
    snow: '<path d="M17 5v22M7 10l20 12M27 10L7 22" stroke="currentColor" stroke-width="1.1"/><path d="M13 7l4 3 4-3M13 25l4-3 4 3" fill="none" stroke="currentColor" stroke-width="1.1"/>',
    tire: '<circle cx="17" cy="16" r="10" fill="none" stroke="currentColor" stroke-width="1.2"/><circle cx="17" cy="16" r="4" fill="none" stroke="currentColor" stroke-width="1.2"/><path d="M17 6v3M17 23v3M7 16h3M24 16h3M10 9l2 2M22 21l2 2M24 9l-2 2M12 21l-2 2" stroke="currentColor" stroke-width="1.1"/>',
    drop: '<path d="M17 5c4 5 7 8 7 12a7 7 0 0 1-14 0c0-4 3-7 7-12z" fill="none" stroke="currentColor" stroke-width="1.2"/><path d="M12 18a5 5 0 0 0 5 5" fill="none" stroke="currentColor" stroke-width="1.1"/>',
    part: '<path d="M17 6l9 5v10l-9 5-9-5V11z" fill="none" stroke="currentColor" stroke-width="1.2"/><circle cx="17" cy="16" r="3.2" fill="none" stroke="currentColor" stroke-width="1.2"/><path d="M17 10v2.6M17 19.4V22M11.5 13l2.3 1.3M20.2 17.7l2.3 1.3M11.5 19l2.3-1.3M20.2 14.3l2.3-1.3" stroke="currentColor" stroke-width="1.1"/>'
  };
  function icon(name) {
    return '<svg viewBox="0 0 34 34" aria-hidden="true" fill="none">' + (ICONS[name] || ICONS.part) + '</svg>';
  }

  /* ---------- reveal ---------- */
  var rv = $$('[data-rv]');
  if (RM || !('IntersectionObserver' in window)) {
    rv.forEach(function (el) { el.classList.add('rv-in'); });
  } else {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        var el = en.target;
        var delay = Number(el.getAttribute('data-rv-delay') || 0);
        window.setTimeout(function () { el.classList.add('rv-in'); }, delay);
        io.unobserve(el);
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    rv.forEach(function (el) { io.observe(el); });
  }

  /* ---------- hero cinema failsafe ----------
     If the WebGL module is blocked or fails before it can signal,
     never leave the brand copy permanently hidden. */
  var heroCinema = document.querySelector('[data-mh-hero]');
  if (heroCinema) {
    var heroFailsafe = window.setTimeout(function () {
      if (!heroCinema.classList.contains('is-revealed')) {
        heroCinema.classList.add('is-cinematic-failed', 'is-revealed');
      }
    }, 8000);
    heroCinema.addEventListener('motorhaus:hero-start', function () {
      window.clearTimeout(heroFailsafe);
    });
    heroCinema.addEventListener('motorhaus:hero-revealed', function () {
      window.clearTimeout(heroFailsafe);
      heroCinema.classList.add('is-revealed');
    });
  }

  /* ---------- header / mobile nav ---------- */
  var head = $('[data-head]');
  var onScroll = function () {
    if (!head) return;
    head.classList.toggle('scrolled', window.scrollY > 12);
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  var burger = $('.burger');
  var mnav = $('#mnav');
  function closeMnav() {
    if (!mnav) return;
    mnav.classList.remove('open');
    if (burger) burger.setAttribute('aria-expanded', 'false');
    document.body.classList.remove('lock');
  }
  if (burger && mnav) {
    burger.addEventListener('click', function () {
      var open = !mnav.classList.contains('open');
      mnav.classList.toggle('open', open);
      burger.setAttribute('aria-expanded', open ? 'true' : 'false');
      document.body.classList.toggle('lock', open);
    });
    $$('a, button', mnav).forEach(function (el) {
      el.addEventListener('click', function () { if (!el.hasAttribute('data-book-open')) closeMnav(); });
    });
  }

  /* ---------- services ---------- */
  var grid = $('[data-services-grid]');
  var emptyEl = $('[data-services-empty]');
  var visibleEl = $('[data-svc-visible]');
  var countEl = $('[data-svc-count]');
  var currentCat = 'all';

  function renderServices() {
    if (!grid) return;
    var list = window.MHStore.get().services;
    grid.innerHTML = list.map(function (s) {
      return '' +
        '<article class="svc' + (s.popular ? ' is-pop' : '') + '" data-cat="' + esc(s.cat) + '">' +
          '<div class="svc-top"><span class="svc-ico">' + icon(s.icon) + '</span><span class="svc-cat">' + esc(s.cat) + '</span></div>' +
          '<h3>' + esc(s.name) + '</h3>' +
          '<p>' + esc(s.desc) + '</p>' +
          '<div class="svc-foot">' +
            '<div class="svc-meta"><span class="svc-price">' + money(s.price) + '<small>демо</small></span>' +
            '<span class="svc-dur">≈ ' + s.duration + ' мин</span></div>' +
            '<button class="svc-book" type="button" data-book-service="' + esc(s.id) + '">Записаться</button>' +
          '</div>' +
        '</article>';
    }).join('');
    if (countEl) countEl.textContent = String(list.length);
    applySvcFilter(currentCat);
  }

  function applySvcFilter(cat) {
    currentCat = cat;
    if (!grid) return;
    var shown = 0;
    $$('.svc', grid).forEach(function (card) {
      var match = cat === 'all' || card.getAttribute('data-cat') === cat;
      card.hidden = !match;
      if (match) shown++;
    });
    if (visibleEl) visibleEl.textContent = String(shown);
    if (emptyEl) emptyEl.hidden = shown !== 0;
    $$('[data-svc-cat]').forEach(function (b) {
      var on = b.getAttribute('data-svc-cat') === cat;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }

  $$('[data-svc-cat]').forEach(function (btn) {
    btn.addEventListener('click', function () { applySvcFilter(btn.getAttribute('data-svc-cat')); });
  });

  /* ---------- team ---------- */
  var teamGrid = $('[data-team-grid]');
  var ROLE_BLURB = {
    manager: 'Координирует приёмку, сроки и коммуникацию с клиентом.',
    master: 'Отвечает за сложные механические работы и двигатель.',
    diagnostic: 'Компьютерная и параметрическая диагностика систем.',
    electric: 'Бортовая сеть, климат и блоки управления.',
    mechanic: 'Тормоза, подвеска и рулевое управление.',
    advisor: 'Приёмка автомобиля, сметы и согласование работ.',
    tire: 'Шиномонтаж, балансировка и геометрия колёс.',
    qc: 'Финальная проверка автомобиля перед выдачей.'
  };
  var ROLE_TAGS = {
    manager: ['Сервис', 'Качество'],
    master: ['ДВС', 'Трансмиссия'],
    diagnostic: ['OBD', 'Электроника'],
    electric: ['Проводка', 'Климат'],
    mechanic: ['Тормоза', 'Подвеска'],
    advisor: ['Сметы', 'Приёмка'],
    tire: ['Шины', 'Балансировка'],
    qc: ['Контроль', 'Выдача']
  };
  function renderTeam() {
    if (!teamGrid) return;
    var staff = window.MHStore.get().staff;
    teamGrid.innerHTML = staff.map(function (s) {
      return '' +
        '<article class="tm">' +
          '<div class="tm-top"><span class="avatar" aria-hidden="true">' + esc(s.initials) + '</span>' +
            '<div><p class="tm-role">' + esc(s.title) + '</p><h3>' + esc(s.name) + '</h3></div></div>' +
          '<p>' + esc(ROLE_BLURB[s.role] || s.specialty) + '</p>' +
          '<div class="tm-tags">' + (ROLE_TAGS[s.role] || [s.specialty]).map(function (t) { return '<span>' + esc(t) + '</span>'; }).join('') + '</div>' +
        '</article>';
    }).join('');
  }

  renderServices();
  renderTeam();
  $$('[data-year]').forEach(function (el) { el.textContent = String(new Date().getFullYear()); });

  /* ============================================================
     BOOKING
     ============================================================ */
  var modal = $('[data-booking]');
  if (!modal) return;
  var panel = $('.bk-panel', modal);
  var form = $('[data-bk-form]', modal);
  var steps = $$('.bk-step', modal);
  var dots = $$('[data-bk-dot]', modal);
  var btnPrev = $('[data-bk-prev]', modal);
  var btnNext = $('[data-bk-next]', modal);
  var btnSubmit = $('[data-bk-submit]', modal);
  var summaryEl = $('[data-bk-summary]', modal);
  var svcWrap = $('[data-bk-services]', modal);
  var catWrap = $('.bk-cats', modal);
  var slotsWrap = $('[data-bk-slots]', modal);
  var techSel = $('[data-bk="tech"]', modal);
  var dateInput = $('[data-bk="date"]', modal);
  var doneWrap = $('[data-bk-done]', modal);
  var slotSummary = $('[data-bk-slot-summary]', modal);

  var step = 1;
  var selectedServices = [];
  var selectedTime = '';
  var selectedTech = '';
  var bookingCat = 'all';
  var lastFocus = null;
  var lastBooking = null;

  function state() { return window.MHStore.get(); }

  function bookingServicesRender() {
    var list = state().services;
    svcWrap.innerHTML = list.map(function (s) {
      var on = selectedServices.indexOf(s.id) >= 0;
      return '' +
        '<label class="bk-svc" data-bk-cat="' + esc(s.cat) + '">' +
          '<input type="checkbox" value="' + esc(s.id) + '"' + (on ? ' checked' : '') + '>' +
          '<span class="bk-svc-tx"><b>' + esc(s.name) + '</b><span>' + esc(s.cat) + ' · ' + money(s.price) + ' · ' + s.duration + ' мин</span></span>' +
        '</label>';
    }).join('');
    var cats = ['all'].concat(list.map(function (s) { return s.cat; }).filter(function (v, i, a) { return a.indexOf(v) === i; }));
    catWrap.innerHTML = cats.map(function (c) {
      return '<button type="button" class="chip' + (c === bookingCat ? ' on' : '') + '" data-bk-cat-filter="' + esc(c) + '">' +
        (c === 'all' ? 'Все' : esc(c)) + '</button>';
    }).join('');
    applyBookingCat();
    syncServiceChecks();
  }

  function applyBookingCat() {
    $$('[data-bk-cat]', svcWrap).forEach(function (l) {
      l.hidden = bookingCat !== 'all' && l.getAttribute('data-bk-cat') !== bookingCat;
    });
    $$('[data-bk-cat-filter]', catWrap).forEach(function (b) {
      b.classList.toggle('on', b.getAttribute('data-bk-cat-filter') === bookingCat);
    });
  }

  function syncServiceChecks() {
    $$('input[type="checkbox"]', svcWrap).forEach(function (inp) {
      var id = inp.value;
      var idx = selectedServices.indexOf(id);
      if (inp.checked && idx < 0) selectedServices.push(id);
      if (!inp.checked && idx >= 0) selectedServices.splice(idx, 1);
    });
    updateSummary();
  }

  catWrap.addEventListener('click', function (e) {
    var b = e.target.closest('[data-bk-cat-filter]');
    if (!b) return;
    bookingCat = b.getAttribute('data-bk-cat-filter');
    applyBookingCat();
  });
  svcWrap.addEventListener('change', function (e) {
    if (e.target && e.target.type === 'checkbox') syncServiceChecks();
  });

  function dur() { return window.MHStore.durationOf(selectedServices); }
  function sum() { return window.MHStore.priceOf(selectedServices); }

  function fillTechs() {
    var staff = state().staff.filter(function (s) {
      return s.active && ['master', 'diagnostic', 'electric', 'mechanic', 'tire'].indexOf(s.role) >= 0;
    });
    techSel.innerHTML = '<option value="">Любой свободный</option>' + staff.map(function (s) {
      return '<option value="' + esc(s.id) + '">' + esc(s.name) + ' — ' + esc(s.title) + '</option>';
    }).join('');
    techSel.value = selectedTech || '';
  }

  function fmtDate(str) {
    if (!str) return '';
    var p = str.split('-');
    var d = new Date(+p[0], +p[1] - 1, +p[2]);
    return d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', weekday: 'short' });
  }

  function renderSlots() {
    if (!dateInput.value) {
      slotsWrap.innerHTML = '<p class="slots-empty">Выберите дату, чтобы увидеть свободное время.</p>';
      return;
    }
    var list = window.MHStore.slots(dateInput.value, { duration: dur(), techId: selectedTech || null });
    slotsWrap.innerHTML = list.map(function (s) {
      var on = s.time === selectedTime;
      return '<button type="button" class="slot' + (on ? ' on' : '') + '" data-slot="' + s.time + '"' +
        (s.available ? '' : ' disabled') + ' aria-pressed="' + (on ? 'true' : 'false') + '">' + s.time + '</button>';
    }).join('');
    if (!list.some(function (s) { return s.available; })) {
      slotsWrap.innerHTML += '<p class="slots-empty">На эту дату свободных слотов нет. Выберите другую дату.</p>';
    }
    updateSlotSummary();
  }

  function updateSlotSummary() {
    if (!slotSummary) return;
    if (!selectedTime || !dateInput.value) { slotSummary.hidden = true; return; }
    slotSummary.hidden = false;
    var tech = selectedTech ? state().staff.filter(function (s) { return s.id === selectedTech; })[0] : null;
    slotSummary.innerHTML = 'Выбрано: <b>' + esc(fmtDate(dateInput.value)) + ', ' + esc(selectedTime) + '</b> · ' +
      (selectedServices.length ? esc(selectedServices.length + ' усл. · ≈ ' + dur() + ' мин') : 'услуги не выбраны') +
      (tech ? ' · ' + esc(tech.name) : ' · любой свободный специалист');
  }

  slotsWrap.addEventListener('click', function (e) {
    var b = e.target.closest('[data-slot]');
    if (!b || b.disabled) return;
    selectedTime = b.getAttribute('data-slot');
    $$('.slot', slotsWrap).forEach(function (s) {
      var on = s.getAttribute('data-slot') === selectedTime;
      s.classList.toggle('on', on);
      s.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    clearErr('time');
    updateSlotSummary();
    updateSummary();
  });

  techSel.addEventListener('change', function () {
    selectedTech = techSel.value;
    selectedTime = '';
    renderSlots();
    updateSummary();
  });
  dateInput.addEventListener('change', function () {
    selectedTime = '';
    renderSlots();
    updateSummary();
  });

  function updateSummary() {
    if (!summaryEl) return;
    if (!selectedServices.length) {
      summaryEl.textContent = 'Выберите услуги, чтобы продолжить';
    } else {
      summaryEl.innerHTML = '<b>' + esc(window.MHStore.serviceNames(selectedServices).join(', ')) + '</b> · ≈ ' + dur() + ' мин · от ' + money(sum()) + ' (демо)';
    }
  }

  /* ----- validation ----- */
  function fieldByName(name) { return form ? $('[data-bk="' + name + '"]', form) : null; }
  function setErr(name, msg) {
    var el = $('[data-err="' + name + '"]', modal);
    if (el) el.textContent = msg || '';
    var input = fieldByName(name);
    if (input) {
      if (msg) input.setAttribute('aria-invalid', 'true');
      else input.removeAttribute('aria-invalid');
    }
  }
  function clearErr(name) { setErr(name, ''); }

  function validate(n) {
    var ok = true;
    if (n === 1) {
      if (!selectedServices.length) { setErr('services', 'Выберите хотя бы одну услугу.'); ok = false; }
      else clearErr('services');
    }
    if (n === 2) {
      var make = fieldByName('make').value.trim();
      var model = fieldByName('model').value.trim();
      var year = Number(fieldByName('year').value);
      var mileage = fieldByName('mileage').value;
      if (!make) { setErr('make', 'Укажите марку.'); ok = false; } else clearErr('make');
      if (!model) { setErr('model', 'Укажите модель.'); ok = false; } else clearErr('model');
      var y = new Date().getFullYear();
      if (!year || year < 1950 || year > y + 1) { setErr('year', 'Год от 1950 до ' + (y + 1) + '.'); ok = false; } else clearErr('year');
      if (mileage === '' || Number(mileage) < 0 || Number(mileage) > 1500000) { setErr('mileage', 'Укажите пробег в километрах.'); ok = false; } else clearErr('mileage');
    }
    if (n === 3) {
      if (!dateInput.value) { setErr('date', 'Выберите дату.'); ok = false; } else clearErr('date');
      if (!selectedTime) { setErr('time', 'Выберите свободное время.'); ok = false; } else clearErr('time');
    }
    if (n === 4) {
      var name = fieldByName('name').value.trim();
      var phone = fieldByName('phone').value;
      var email = fieldByName('email').value.trim();
      var consent = fieldByName('consent').checked;
      if (name.length < 2) { setErr('name', 'Укажите имя.'); ok = false; } else clearErr('name');
      if (phone.replace(/\D/g, '').length < 9) { setErr('phone', 'Укажите телефон, минимум 9 цифр.'); ok = false; } else clearErr('phone');
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { setErr('email', 'Проверьте адрес email.'); ok = false; } else clearErr('email');
      if (!consent) { setErr('consent', 'Нужно согласие на обработку демо-данных.'); ok = false; } else clearErr('consent');
    }
    if (!ok) {
      var first = $('.field-err:not(:empty)', modal);
      if (first) {
        var target = first.previousElementSibling;
        if (target && target.focus) target.focus();
        else first.scrollIntoView({ block: 'center', behavior: RM ? 'auto' : 'smooth' });
      }
    }
    return ok;
  }

  /* ----- navigation ----- */
  function go(n) {
    step = Math.max(1, Math.min(5, n));
    steps.forEach(function (s) {
      s.hidden = Number(s.getAttribute('data-step')) !== step;
    });
    dots.forEach(function (d) {
      var v = Number(d.getAttribute('data-bk-dot'));
      d.classList.toggle('on', v === step);
      d.classList.toggle('done', v < step);
      if (v === step) d.setAttribute('aria-current', 'step');
      else d.removeAttribute('aria-current');
    });
    btnPrev.hidden = step === 1 || step === 5;
    btnNext.hidden = step >= 4;
    btnSubmit.hidden = step !== 4;
    var foot = $('[data-bk-foot]', modal);
    if (foot) foot.hidden = step === 5;
    if (step === 5) {
      $('.bk-progress', modal).style.display = 'none';
    } else {
      $('.bk-progress', modal).style.display = '';
    }
    var body = $('.bk-body', modal);
    if (body) body.scrollTop = 0;
    if (step === 3) {
      if (!dateInput.value) {
        var d = new Date();
        d.setDate(d.getDate() + 1);
        dateInput.value = d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
      }
      renderSlots();
    }
    updateSummary();
    if (step < 5) {
      var focusable = $('.bk-step:not([hidden]) input, .bk-step:not([hidden]) button, .bk-step:not([hidden]) select, .bk-step:not([hidden]) textarea', modal);
      if (focusable) window.setTimeout(function () { focusable.focus({ preventScroll: true }); }, 60);
    } else {
      var link = $('.done-actions .btn', modal);
      if (link) window.setTimeout(function () { link.focus({ preventScroll: true }); }, 80);
    }
  }

  btnNext.addEventListener('click', function () {
    if (!validate(step)) return;
    go(step + 1);
  });
  btnPrev.addEventListener('click', function () { go(step - 1); });

  /* ----- open / close ----- */
  function resetBooking(prefill) {
    selectedServices = (prefill || []).slice();
    selectedTime = '';
    selectedTech = '';
    bookingCat = 'all';
    lastBooking = null;
    if (form) form.reset();
    $$('.field-err', modal).forEach(function (e) { e.textContent = ''; });
    $$('[aria-invalid]', modal).forEach(function (e) { e.removeAttribute('aria-invalid'); });
    fillTechs();
    dateInput.value = '';
    bookingServicesRender();
    slotsWrap.innerHTML = '<p class="slots-empty">Выберите дату, чтобы увидеть свободное время.</p>';
    if (slotSummary) slotSummary.hidden = true;
    go(1);
  }

  function openBooking(prefill) {
    lastFocus = document.activeElement;
    resetBooking(prefill);
    modal.hidden = false;
    modal.setAttribute('aria-hidden', 'false');
    document.body.classList.add('lock');
    closeMnav();
    if (location.hash !== '#booking') {
      try { history.replaceState(null, '', '#booking'); } catch (e) {}
    }
    window.setTimeout(function () {
      var first = $('.bk-step:not([hidden]) input', modal);
      if (first) first.focus({ preventScroll: true });
    }, 80);
  }

  function closeBooking() {
    modal.hidden = true;
    modal.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('lock');
    if (location.hash === '#booking') {
      try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
    }
    if (lastFocus && lastFocus.focus) {
      try { lastFocus.focus({ preventScroll: true }); } catch (e) {}
    }
  }

  $$('[data-bk-close]', modal).forEach(function (el) { el.addEventListener('click', closeBooking); });
  document.addEventListener('keydown', function (e) {
    if (modal.hidden) return;
    if (e.key === 'Escape') { e.preventDefault(); closeBooking(); return; }
    if (e.key !== 'Tab') return;
    var f = $$('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])', modal)
      .filter(function (el) { return el.offsetParent !== null; });
    if (!f.length) return;
    var first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });

  /* open triggers */
  document.addEventListener('click', function (e) {
    var openBtn = e.target.closest('[data-book-open]');
    if (openBtn) { e.preventDefault(); openBooking(null); return; }
    var svcBtn = e.target.closest('[data-book-service]');
    if (svcBtn) {
      e.preventDefault();
      openBooking([svcBtn.getAttribute('data-book-service')]);
    }
  });

  /* deep link */
  function maybeOpenFromHash() {
    if (location.hash === '#booking') {
      if (modal.hidden) openBooking(null);
    }
  }
  window.addEventListener('hashchange', maybeOpenFromHash);
  maybeOpenFromHash();

  /* preselect from query */
  try {
    var qs = new URLSearchParams(location.search);
    var svc = qs.get('service');
    if (svc && window.MHStore.service(svc)) {
      window.setTimeout(function () { openBooking([svc]); }, 260);
    }
  } catch (e) {}

  /* ----- submit ----- */
  btnSubmit.addEventListener('click', function () {
    if (!validate(1) || !validate(2) || !validate(3) || !validate(4)) {
      toast('Проверьте форму', 'Не все обязательные поля заполнены корректно.', 'bad');
      return;
    }
    var payload = {
      serviceIds: selectedServices.slice(),
      duration: dur(),
      date: dateInput.value,
      time: selectedTime,
      techId: selectedTech || null,
      customer: {
        name: fieldByName('name').value.trim(),
        phone: fieldByName('phone').value.trim(),
        email: fieldByName('email').value.trim(),
        preferred: fieldByName('preferred').value,
        comment: fieldByName('customerComment').value.trim(),
        consent: fieldByName('consent').checked
      },
      notes: fieldByName('comment').value.trim(),
      vehicle: {
        make: fieldByName('make').value.trim(),
        model: fieldByName('model').value.trim(),
        year: Number(fieldByName('year').value),
        mileage: Number(fieldByName('mileage').value),
        engine: fieldByName('engine').value.trim(),
        body: fieldByName('body').value.trim(),
        plate: fieldByName('plate').value.trim().toUpperCase(),
        vin: fieldByName('vin').value.trim().toUpperCase()
      }
    };
    btnSubmit.disabled = true;
    try {
      var res = window.MHStore.createBooking(payload);
      lastBooking = res;
      renderDone(res);
      go(5);
      toast('Запись создана', 'Номер ' + res.appointment.ref + '. Запись доступна в CRM.', 'ok');
    } catch (err) {
      toast('Не удалось создать запись', err.message || 'Попробуйте другое время.', 'bad');
      if (/занято|время/i.test(err.message || '')) {
        selectedTime = '';
        renderSlots();
        go(3);
      }
    } finally {
      btnSubmit.disabled = false;
    }
  });

  function renderDone(res) {
    var a = res.appointment;
    var v = res.vehicle;
    var c = res.customer;
    var tech = a.techId ? state().staff.filter(function (s) { return s.id === a.techId; })[0] : null;
    var bay = a.bayId ? state().bays.filter(function (b) { return b.id === a.bayId; })[0] : null;
    doneWrap.innerHTML = '' +
      '<div class="wide"><dt>Номер записи</dt><dd class="done-ref">' + esc(a.ref) + '</dd></div>' +
      '<div><dt>Дата и время</dt><dd>' + esc(fmtDate(a.date)) + ', ' + esc(a.time) + '</dd></div>' +
      '<div><dt>Длительность</dt><dd>≈ ' + a.duration + ' мин</dd></div>' +
      '<div><dt>Автомобиль</dt><dd>' + esc(v.make + ' ' + v.model + ', ' + v.year) + '</dd></div>' +
      '<div><dt>Клиент</dt><dd>' + esc(c.name) + '</dd></div>' +
      '<div><dt>Услуги</dt><dd>' + esc(window.MHStore.serviceNames(a.serviceIds).join(', ')) + '</dd></div>' +
      '<div><dt>Специалист</dt><dd>' + esc(tech ? tech.name : 'Будет назначен') + '</dd></div>' +
      '<div><dt>Бокс</dt><dd>' + esc(bay ? bay.name : 'Будет назначен') + '</dd></div>' +
      '<div><dt>Статус</dt><dd>Новая заявка · ожидает подтверждения</dd></div>' +
      '<div><dt>Ориентир по стоимости</dt><dd>от ' + money(window.MHStore.priceOf(a.serviceIds)) + ' (демо)</dd></div>' +
      '<div class="wide"><dt>Запись сохранена в демо-базе</dt><dd>' +
        (res.customerCreated ? 'Создан новый клиент. ' : 'Клиент найден по контактам. ') +
        (res.vehicleCreated ? 'Создан новый автомобиль.' : 'Автомобиль сопоставлен с существующим.') +
      '</dd></div>';
  }
})();
