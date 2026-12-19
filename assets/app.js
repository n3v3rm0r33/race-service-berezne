/* Race Service · Березне — інтерактив сторінки */
(() => {
  'use strict';

  const $ = (s, root = document) => root.querySelector(s);
  const $$ = (s, root = document) => [...root.querySelectorAll(s)];
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- графік і статус «відчинено/зачинено» (час Києва) ---------- */
  // 0 — неділя. Хвилини від початку доби.
  const HOURS = {
    0: null,
    1: [540, 1080], 2: [540, 1080], 3: [540, 1080], 4: [540, 1080], 5: [540, 1080],
    6: [540, 840],
  };
  const DAY_ACC = ['неділю', 'понеділок', 'вівторок', 'середу', 'четвер', 'пʼятницю', 'суботу'];
  const DAY_SHORT = ['Нд', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];
  const WD = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  const hhmm = m => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

  function kyivNow() {
    const parts = {};
    new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Europe/Kyiv', weekday: 'short', year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    }).formatToParts(new Date()).forEach(p => { parts[p.type] = p.value; });
    return {
      day: WD[parts.weekday],
      minutes: Number(parts.hour) * 60 + Number(parts.minute),
      y: Number(parts.year), m: Number(parts.month), d: Number(parts.day),
    };
  }

  function status() {
    const now = kyivNow();
    const today = HOURS[now.day];
    if (today && now.minutes >= today[0] && now.minutes < today[1]) {
      const left = today[1] - now.minutes;
      const text = left <= 60
        ? `Відчинено · зачиняємось о ${hhmm(today[1])} (ще ${left} хв)`
        : `Відчинено · до ${hhmm(today[1])}`;
      return { open: true, text };
    }
    if (today && now.minutes < today[0]) {
      return { open: false, text: `Зачинено · відкриємось сьогодні о ${hhmm(today[0])}` };
    }
    for (let i = 1; i <= 7; i++) {
      const d = (now.day + i) % 7;
      if (HOURS[d]) {
        const when = i === 1 ? 'завтра' : `у ${DAY_ACC[d]}`;
        return { open: false, text: `Зачинено · відкриємось ${when} о ${hhmm(HOURS[d][0])}` };
      }
    }
    return { open: false, text: 'Зачинено' };
  }

  function renderStatus() {
    const s = status();
    $$('[data-status]').forEach(el => {
      el.classList.toggle('is-open', s.open);
      el.classList.toggle('is-closed', !s.open);
      const t = $('[data-status-text]', el);
      if (t) t.textContent = s.text;
    });
    const day = kyivNow().day;
    $$('.hours__table tr').forEach(tr => tr.classList.toggle('is-today', Number(tr.dataset.day) === day));
  }
  renderStatus();
  setInterval(renderStatus, 60 * 1000);

  /* ---------- шапка, меню, активний розділ ---------- */
  const header = $('.header');
  const burger = $('#burger');
  const nav = $('#nav');
  const callbar = $('.callbar');
  const hero = $('.hero');

  function onScroll() {
    const y = window.scrollY;
    header.classList.toggle('is-scrolled', y > 40);
    const nearEnd = window.innerHeight + y > document.documentElement.scrollHeight - 160;
    callbar.classList.toggle('is-visible', y > hero.offsetHeight * 0.6 && !nearEnd);
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  function closeMenu() {
    nav.classList.remove('is-open');
    burger.setAttribute('aria-expanded', 'false');
  }
  burger.addEventListener('click', () => {
    const open = !nav.classList.contains('is-open');
    nav.classList.toggle('is-open', open);
    burger.setAttribute('aria-expanded', String(open));
  });
  $$('a', nav).forEach(a => a.addEventListener('click', closeMenu));
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeMenu(); });

  const links = new Map($$('a', nav).map(a => [a.getAttribute('href').slice(1), a]));
  if ('IntersectionObserver' in window) {
    const spy = new IntersectionObserver(entries => {
      entries.forEach(en => {
        if (!en.isIntersecting) return;
        links.forEach(a => a.classList.remove('is-current'));
        const a = links.get(en.target.id);
        if (a) a.classList.add('is-current');
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    links.forEach((_, id) => { const s = document.getElementById(id); if (s) spy.observe(s); });
  }

  /* ---------- поява блоків і лічильники ---------- */
  const reveals = $$('.reveal');
  if ('IntersectionObserver' in window && !reduceMotion) {
    const io = new IntersectionObserver(entries => {
      entries.forEach(en => {
        if (!en.isIntersecting) return;
        const el = en.target;
        const siblings = [...el.parentElement.children].filter(c => c.classList.contains('reveal'));
        el.style.transitionDelay = `${Math.min(siblings.indexOf(el), 5) * 70}ms`;
        el.classList.add('is-in');
        io.unobserve(el);
        const num = el.querySelector('[data-count]');
        if (num) countUp(num);
      });
    }, { threshold: 0.12 });
    reveals.forEach(el => io.observe(el));
  } else {
    reveals.forEach(el => el.classList.add('is-in'));
  }

  function countUp(el) {
    const target = Number(el.dataset.count);
    const dec = Number(el.dataset.decimals || 0);
    const t0 = performance.now();
    const dur = 1100;
    const fmt = v => v.toFixed(dec).replace('.', ',');
    (function tick(t) {
      const k = Math.min((t - t0) / dur, 1);
      el.textContent = fmt(target * (1 - Math.pow(1 - k, 3)));
      if (k < 1) requestAnimationFrame(tick);
    })(t0);
  }

  /* ---------- галерея: фільтр і перегляд ---------- */
  const shots = $$('.shot');
  $$('.filter').forEach(btn => btn.addEventListener('click', () => {
    const f = btn.dataset.filter;
    $$('.filter').forEach(b => {
      b.classList.toggle('is-active', b === btn);
      b.setAttribute('aria-pressed', String(b === btn));
    });
    shots.forEach(s => s.classList.toggle('is-hidden', f !== 'all' && s.dataset.cat !== f));
  }));

  const lb = $('#lightbox');
  const lbImg = $('#lbImg');
  const lbCap = $('#lbCap');
  let current = 0;
  let lastFocus = null;
  const visibleShots = () => shots.filter(s => !s.classList.contains('is-hidden'));

  function show(i) {
    const list = visibleShots();
    current = (i + list.length) % list.length;
    const s = list[current];
    const img = $('img', s);
    lbImg.src = s.dataset.full;
    lbImg.alt = img.alt;
    lbCap.textContent = `${img.alt} · ${current + 1} / ${list.length}`;
  }
  function openLb(shot) {
    lastFocus = shot;
    lb.hidden = false;
    document.body.style.overflow = 'hidden';
    document.body.classList.add('lb-open');
    show(visibleShots().indexOf(shot));
    $('.lightbox__close', lb).focus();
  }
  function closeLb() {
    lb.hidden = true;
    document.body.style.overflow = '';
    document.body.classList.remove('lb-open');
    lbImg.src = '';
    if (lastFocus) lastFocus.focus();
  }
  shots.forEach(s => s.addEventListener('click', () => openLb(s)));
  lb.addEventListener('click', e => {
    const act = e.target.closest('[data-lb]')?.dataset.lb;
    if (act === 'close' || e.target === lb) closeLb();
    if (act === 'prev') show(current - 1);
    if (act === 'next') show(current + 1);
  });
  document.addEventListener('keydown', e => {
    if (lb.hidden) return;
    if (e.key === 'Escape') closeLb();
    if (e.key === 'ArrowLeft') show(current - 1);
    if (e.key === 'ArrowRight') show(current + 1);
    if (e.key === 'Tab') { // фокус не виходить із вікна перегляду
      const f = $$('button', lb);
      const i = f.indexOf(document.activeElement);
      e.preventDefault();
      f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
    }
  });
  let touchX = null;
  lb.addEventListener('touchstart', e => { touchX = e.touches[0].clientX; }, { passive: true });
  lb.addEventListener('touchend', e => {
    if (touchX === null) return;
    const dx = e.changedTouches[0].clientX - touchX;
    if (Math.abs(dx) > 50) show(current + (dx < 0 ? 1 : -1));
    touchX = null;
  });

  /* ---------- відгуки: гортання ---------- */
  const track = $('#reviewsTrack');
  $$('[data-scroll]').forEach(b => b.addEventListener('click', () => {
    const card = $('.review', track);
    const step = card ? card.offsetWidth + 18 : 320;
    track.scrollBy({ left: step * Number(b.dataset.scroll), behavior: reduceMotion ? 'auto' : 'smooth' });
  }));

  /* ---------- запис: складаємо повідомлення ---------- */
  const form = $('#bookingForm');
  const daySelect = $('#daySelect');
  const preview = $('#msgPreview');
  const toast = $('#toast');

  (function fillDays() {
    const now = kyivNow();
    const base = Date.UTC(now.y, now.m - 1, now.d, 12);
    const opts = ['<option value="">Будь-який найближчий</option>'];
    for (let i = 0, added = 0; added < 7 && i < 14; i++) {
      const dt = new Date(base + i * 864e5);
      const wd = dt.getUTCDay();
      const h = HOURS[wd];
      if (!h) continue;
      if (i === 0 && now.minutes >= h[1] - 60) continue; // сьогодні вже пізно
      const date = `${String(dt.getUTCDate()).padStart(2, '0')}.${String(dt.getUTCMonth() + 1).padStart(2, '0')}`;
      const label = i === 0 ? `Сьогодні, ${date}` : i === 1 ? `Завтра, ${date}` : `${DAY_SHORT[wd]}, ${date}`;
      opts.push(`<option value="${label}">${label}</option>`);
      added++;
    }
    daySelect.innerHTML = opts.join('');
  })();

  function message() {
    const fd = new FormData(form);
    const services = fd.getAll('service');
    const car = (fd.get('car') || '').trim();
    const day = fd.get('day');
    const note = (fd.get('note') || '').trim();
    const lines = [services.length
      ? `Добрий день! Хочу записатися: ${services.map(x => x.startsWith('3D') ? x : x.toLowerCase()).join(', ')}.`
      : 'Добрий день! Хочу записатися на СТО.'];
    if (car) lines.push(`Авто: ${car}.`);
    lines.push(`Зручний день: ${day || 'найближчий вільний'}.`);
    if (note) lines.push(`Що турбує: ${note}`);
    return lines.join('\n');
  }
  const update = () => { preview.textContent = message(); };
  form.addEventListener('input', update);
  form.addEventListener('change', update);
  update();

  async function copy(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;opacity:0';
      document.body.appendChild(ta);
      ta.select();
      let ok = false;
      try { ok = document.execCommand('copy'); } catch { ok = false; }
      ta.remove();
      return ok;
    }
  }
  let toastTimer;
  function say(text) {
    toast.textContent = text;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toast.textContent = ''; }, 6000);
  }
  // Посилання відкриває Direct у новій вкладці, а текст тим часом іде в буфер обміну.
  $('#sendIg').addEventListener('click', async () => {
    const ok = await copy(message());
    say(ok
      ? 'Текст скопійовано — вставте його в повідомлення в Instagram.'
      : 'Не вдалося скопіювати — перепишіть текст вище або подзвоніть.');
  });
  form.addEventListener('submit', e => e.preventDefault());

  /* ---------- карта на вимогу ---------- */
  $('#mapLoad').addEventListener('click', () => {
    const iframe = document.createElement('iframe');
    iframe.title = 'Race Service на карті Google';
    iframe.loading = 'lazy';
    iframe.referrerPolicy = 'no-referrer-when-downgrade';
    iframe.allowFullscreen = true;
    iframe.src = 'https://maps.google.com/maps?q=Race%20Service%20%D0%91%D0%B5%D1%80%D0%B5%D0%B7%D0%BD%D0%B5%2C%20%D0%90%D0%BD%D0%B4%D1%80%D1%96%D1%97%D0%B2%D1%81%D1%8C%D0%BA%D0%B0%2066%D0%B4&ll=50.998792,26.7318975&z=16&hl=uk&output=embed';
    $('#map').replaceChildren(iframe);
  });

})();
