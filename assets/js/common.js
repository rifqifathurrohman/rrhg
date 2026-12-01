import { SHOP, STATUS, waLink } from './data.js';

// shared behaviour: nav, mobile menu, WA links, reveal, marquee, footer year
export function initCommon() {
  const nav = document.getElementById('nav');
  const onScroll = () => nav && nav.classList.toggle('scrolled', scrollY > 30);
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  const burger = document.getElementById('burger');
  const mnav = document.getElementById('mnav');
  if (burger && mnav) {
    burger.addEventListener('click', () => mnav.classList.toggle('open'));
    mnav.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => mnav.classList.remove('open')));
  }

  document.querySelectorAll('[data-wa]').forEach((a) => {
    a.href = waLink(a.dataset.wa);
    a.target = '_blank';
    a.rel = 'noopener';
  });
  document.querySelectorAll('[data-ig]').forEach((a) => {
    a.href = `https://instagram.com/${SHOP.instagram}`;
    a.target = '_blank';
    a.rel = 'noopener';
  });

  // duplicate marquee content for seamless loop
  document.querySelectorAll('[data-marquee]').forEach((t) => {
    t.innerHTML += t.innerHTML;
  });

  document.querySelectorAll('[data-logo]').forEach((el) => (el.innerHTML = logoIMG()));

  const yr = document.getElementById('yr');
  if (yr) yr.textContent = new Date().getFullYear();

  observeReveal();
}

export function observeReveal(root = document) {
  const io = new IntersectionObserver(
    (entries) => entries.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
    }),
    { threshold: 0.12 }
  );
  root.querySelectorAll('.reveal:not(.in)').forEach((el) => io.observe(el));
}

export const arrowSVG =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';

export const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Logo resmi RRHG (oval) — file asli: assets/img/logo.png
export const logoIMG = () =>
  `<picture><source srcset="assets/img/logo-web.webp" type="image/webp" /><img class="rrhg-logo" src="assets/img/logo-web.png" alt="RRHG — Restoration · Bikesale · Parts" width="640" height="431" /></picture>`;

// Sampul "RRHG INSPIRING Magazine" — konsep feed Instagram
export function coverHTML(b, issue, { big = false } = {}) {
  const st = STATUS[b.status] || STATUS.project;
  const ph = b.photos;
  const strip = [1, 2, 3].map((i) => ph[i] || ph[0]);
  const pos = ['50% 50%', '15% 70%', '85% 35%'];
  return `<div class="cover${big ? ' cover-big' : ''}" style="--cover:${b.cover || '#111'}">
    <div class="cover-top"><b>IN THIS ISSUE</b><span>Superbike Parts For Classics</span><b class="ct-bike">${esc(b.brand)} ${esc(b.name)} – ${esc(b.era)}</b></div>
    <div class="cover-mast">RRHG INSPIRING</div>
    <div class="cover-sub"><span>EDISI ${String(issue).padStart(2, '0')}</span><span>MAGAZINE</span></div>
    <div class="cover-photo"><img src="${big ? ph[0].full : ph[0].sm}" alt="${esc(b.brand + ' ' + b.name)}" ${big ? '' : 'loading="lazy"'} /><span class="stk ${st.cls}">${st.label}</span></div>
    <div class="cover-strip"><i class="barcode"></i>${strip
      .map((p, k) => `<img src="${p.sm}" style="object-position:${ph[k + 1] ? '50% 50%' : pos[k]}" alt="" loading="lazy" />`)
      .join('')}</div>
  </div>`;
}
