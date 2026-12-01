import { BIKES, SHOP, EXHAUST, rupiah, priceText, waLink } from './data.js';
import { initCommon, observeReveal, arrowSVG, esc, coverHTML } from './common.js';

const issueOf = (b) => BIKES.indexOf(b) + 1;
const featured = BIKES.find((b) => b.status === 'ready') || BIKES[0];

// ---------- hero: sampul edisi unggulan ----------
document.getElementById('heroCover').outerHTML = `
  <a class="hero-cover" href="motor.html?id=${encodeURIComponent(featured.id)}" aria-label="Lihat ${esc(featured.brand + ' ' + featured.name)}">
    ${coverHTML(featured, issueOf(featured), { big: true })}
    <span class="sticker-note">Edisi terbaru →</span>
  </a>`;

// ---------- highlights ala IG story ----------
const ig = `https://instagram.com/${SHOP.instagram}`;
const ringImg = (src) => `<img src="${src}" alt="" loading="lazy" />`;
const ringTxt = (txt, bg, fg = '#fff') =>
  `<span style="display:grid;place-items:center;width:100%;height:100%;border-radius:50%;border:3px solid var(--paper);background:${bg};color:${fg};font-family:var(--font-mast);font-weight:900;font-style:italic;font-size:15px">${txt}</span>`;
const stockBikes = BIKES.filter((b) => b.status === 'ready');
const shipColors = ['#d7141f', '#ffc400', '#1f47b0', '#f26a1b'];
const highlights = [
  ...stockBikes.map((b) => ({ label: 'In Stock!', ring: ringImg(b.photos[0].sm), href: `motor.html?id=${b.id}` })),
  ...SHOP.shipped.map((r, i) => ({ label: `Sold! ${r}`, ring: ringTxt(r.toUpperCase(), shipColors[i % 4], i % 4 === 1 ? '#111' : '#fff'), href: ig })),
  { label: 'Exhaust (RRHG)', ring: ringImg(EXHAUST.photos[1].sm), href: '#knalpot' },
];
document.getElementById('highlights').innerHTML = highlights
  .map((h) => `<a class="hl-item" href="${h.href}" ${h.href.startsWith('http') ? 'target="_blank" rel="noopener"' : ''}><div class="hl-ring">${h.ring}</div><span>${esc(h.label)}</span></a>`)
  .join('');

initCommon();

// ---------- filter chips ----------
const filters = document.getElementById('filters');
const search = filters.querySelector('.search');
[...new Set(BIKES.map((b) => b.brand))].forEach((brand) => {
  const c = document.createElement('button');
  c.className = 'chip';
  c.dataset.brand = brand;
  c.textContent = brand;
  filters.insertBefore(c, search);
});

let filter = { brand: 'all', status: null };
let q = '';
filters.addEventListener('click', (e) => {
  const chip = e.target.closest('.chip');
  if (!chip) return;
  filters.querySelectorAll('.chip').forEach((c) => c.classList.toggle('active', c === chip));
  filter = chip.dataset.status ? { brand: 'all', status: chip.dataset.status } : { brand: chip.dataset.brand, status: null };
  shown = PAGE;
  render();
});
document.getElementById('q').addEventListener('input', (e) => {
  q = e.target.value.trim().toLowerCase();
  shown = PAGE;
  render();
});

// ---------- grid sampul ----------
const grid = document.getElementById('grid');
const PAGE = 12;
let shown = PAGE;
const moreBtn = document.getElementById('more');
moreBtn.addEventListener('click', () => { shown += PAGE; render(); });
function render() {
  const list = BIKES.filter(
    (b) =>
      (filter.brand === 'all' || b.brand === filter.brand) &&
      (!filter.status || b.status === filter.status) &&
      (!q || `${b.brand} ${b.name} ${b.nickname} ${b.tags.join(' ')}`.toLowerCase().includes(q))
  );
  if (!list.length) {
    grid.innerHTML = '<div class="empty">Belum ada unit yang cocok. Coba kata kunci lain atau tanya via WA 🙏</div>';
    return;
  }
  const total = list.length;
  moreBtn.hidden = total <= shown;
  moreBtn.textContent = `Tampilkan lebih banyak (${total - shown} lagi)`;
  grid.innerHTML = list
    .slice(0, shown)
    .map(
      (b) => `
      <a class="card reveal" href="motor.html?id=${encodeURIComponent(b.id)}">
        ${coverHTML(b, issueOf(b))}
        <div class="card-body">
          <span class="card-brand">${esc(b.brand)} · ${esc(b.era)} · ${b.photos.length} foto · 3D</span>
          <h3 class="card-title">${esc(b.name)}</h3>
          <span class="card-nick">${esc(b.nickname)}</span>
          <div class="card-meta">
            ${[b.specs.Kapasitas, b.specs.Tenaga, b.specs.Pendingin].filter(Boolean).map((v) => `<span>${esc(v)}</span>`).join('')}
          </div>
          <div class="card-foot">
            <span class="price">${priceText(b)}</span>
            <span class="arrow-btn">${arrowSVG}</span>
          </div>
        </div>
      </a>`
    )
    .join('');
  observeReveal(grid);
}
render();

// ---------- sold ----------
document.getElementById('shipList').innerHTML = SHOP.shipped.map((r) => `<span>${esc(r)}</span>`).join('');
// kolase hasil garapan: foto utama tiap unit + detail
const pool = [...BIKES.map((b) => b.photos[0].sm), ...BIKES.flatMap((b) => b.photos.slice(7, 9).map((p) => p.sm))];
document.getElementById('collage').innerHTML = pool.slice(0, 6).map((src) => `<img src="${src}" alt="Hasil garapan RRHG" loading="lazy" />`).join('');

// ---------- contacts ----------
const contacts = [
  ['WhatsApp', SHOP.waDisplay, `https://wa.me/${SHOP.wa}`],
  ['Instagram', '@' + SHOP.instagram, ig],
  ['Toko Online', 'desty.page/rrhg', SHOP.desty],
  ['Tokopedia', 'rrhgjkt', SHOP.tokopedia],
  ['Merch', '@' + SHOP.merch, `https://instagram.com/${SHOP.merch}`],
  ['YouTube', SHOP.youtube, `https://youtube.com/${SHOP.youtube}`],
  ['Alamat', SHOP.address, SHOP.maps],
];
document.getElementById('contacts').innerHTML = contacts
  .map(([k, v, href]) => `<a class="contact-item" href="${href}" target="_blank" rel="noopener"><small>${k}</small><div>${esc(v)}</div></a>`)
  .join('');

// ---------- count-up ----------
document.querySelectorAll('[data-count]').forEach((el) => {
  let n = 0;
  const step = Math.max(1, Math.ceil(BIKES.length / 30));
  const t = setInterval(() => {
    n = Math.min(BIKES.length, n + step);
    el.textContent = String(n).padStart(2, '0');
    if (n >= BIKES.length) clearInterval(t);
  }, 45);
});

// ---------- knalpot RRHG ----------
{
  const E = EXHAUST;
  const main = document.getElementById('exMain');
  const thumbs = document.getElementById('exThumbs');
  document.getElementById('exTag').textContent = E.tagline;
  document.getElementById('exDesc').textContent = E.desc;
  document.getElementById('exSpecs').innerHTML = E.features.map(([k, v]) => `<div class="spec-row"><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('');
  document.getElementById('exWa').href = waLink(E.waStock);
  document.getElementById('exFit').href = waLink(E.waFit);
  thumbs.innerHTML = E.photos.map((p, i) => `<button class="${i ? '' : 'active'}" data-i="${i}" aria-label="Foto knalpot ${i + 1}"><img src="${p.sm}" alt="" loading="lazy" /></button>`).join('');
  main.src = E.photos[0].full;
  thumbs.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    main.src = E.photos[+b.dataset.i].full;
    thumbs.querySelectorAll('button').forEach((x) => x.classList.toggle('active', x === b));
  });
}
