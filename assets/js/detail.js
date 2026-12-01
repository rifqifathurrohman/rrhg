import { BIKES, STATUS, rupiah, priceText, waLink } from './data.js';
import { initCommon, observeReveal, arrowSVG, esc, coverHTML } from './common.js';

const id = new URLSearchParams(location.search).get('id');
const bike = BIKES.find((b) => b.id === id) || BIKES[0];
const st = STATUS[bike.status] || STATUS.project;
const full = `${bike.brand} ${bike.name}`;
const done = bike.status === 'done';
const sold = bike.status === 'sold' || done;
const waText = done
  ? `Halo RRHG, saya lihat project ${full} di website. Saya mau motor saya direstorasi juga, bisa konsultasi?`
  : sold
  ? `Halo RRHG, saya lihat ${full} di website sudah sold. Ada unit serupa, atau bisa dibuatkan yang mirip?`
  : `Halo RRHG, saya tertarik dengan ${full} (${bike.nickname}). Masih tersedia? Boleh info harga & kondisinya?`;
const priceLabel = priceText(bike);

document.title = `${full} — RRHG 2 Tak`;
document.getElementById('navWa').href = waLink(waText);

const icon = {
  rotate: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/></svg>',
  xray: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
  full: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
  sound: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 5 6 9H2v6h4l5 4zM15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/></svg>',
};

const others = BIKES.filter((b) => b.id !== bike.id);

document.getElementById('app').innerHTML = `
<section class="detail-hero halftone">
  <div class="wrap">
    <div class="crumbs"><a href="index.html">Home</a> / <a href="index.html#stok">Stok</a> / <span>Edisi ${String(BIKES.indexOf(bike) + 1).padStart(2, '0')} · ${esc(bike.name)}</span></div>
    <div class="d-top">
      <div>
        <div class="d-brand">${esc(bike.brand)} · ${esc(bike.era)} · #${esc(bike.number)}</div>
        <h1 class="d-title">${esc(bike.name)}</h1>
        <div class="d-nick">"${esc(bike.nickname)}"</div>
        <div class="d-tags">${bike.tags.map((t) => `<span>${esc(t)}</span>`).join('')}</div>
        <div class="d-price">
          <div><small>${sold ? 'Status' : 'Harga'}</small><b>${priceLabel}</b></div>
          <a class="btn btn-primary" href="${waLink(waText)}" target="_blank" rel="noopener">${done ? 'Restorasi Motor Saya' : sold ? 'Cari Unit Serupa' : 'Tanya via WA'}</a>
          <a class="btn btn-ghost" href="#viewer">Lihat 3D</a>
        </div>
      </div>
      <div class="d-cover">${coverHTML(bike, BIKES.indexOf(bike) + 1, { big: true })}</div>
    </div>
  </div>
</section>

<section style="padding-top:0">
  <div class="wrap">
    <div class="viewer-wrap" id="viewer">
      <div class="v-loading" id="vLoading">Merakit motor 3D…</div>
      <div class="v-label"><span class="pill">3D</span><span class="hint">Drag buat muter · scroll/pinch buat zoom</span></div>
      <div class="rpm"><span>RPM</span><div class="rpm-bar"><i id="rpmBar"></i></div></div>
      <div class="v-tools">
        <button class="v-btn on" id="tRotate" title="Auto rotate">${icon.rotate}<span class="txt">Putar</span></button>
        <button class="v-btn" id="tXray" title="Lepas fairing">${icon.xray}<span class="txt">Lepas Bodi</span></button>
        <button class="v-btn on" id="tSound" title="Suara">${icon.sound}</button>
        <button class="v-btn" id="tFull" title="Fullscreen">${icon.full}</button>
      </div>
      <div class="v-bottom">
        <div class="v-panel">
          <h5>Livery</h5>
          <div class="liveries" id="liveries">
            ${bike.liveries
              .map(
                (l, i) => `<button class="livery${i === 0 ? ' active' : ''}" data-i="${i}">
                  <i style="background:linear-gradient(135deg, ${l.body} 0 50%, ${l.secondary} 50% 75%, ${l.accent} 75%)"></i>${esc(l.name)}</button>`
              )
              .join('')}
          </div>
        </div>
        <div style="display:flex;gap:12px;align-items:flex-end">
          <div class="v-panel">
            <h5>Sudut</h5>
            <div class="views" id="views">
              <button class="v-btn" data-view="three">3/4</button>
              <button class="v-btn" data-view="side">Samping</button>
              <button class="v-btn" data-view="front">Depan</button>
              <button class="v-btn" data-view="top">Atas</button>
            </div>
          </div>
          <div class="gas-wrap"><button class="gas-btn" id="gas" title="Tahan buat geber">GAS!</button></div>
        </div>
      </div>
    </div>
    <p class="note">* Model 3D adalah representasi stylized (bukan scan 1:1). Tahan tombol <b>GAS!</b> buat geber — asap birunya bonus.</p>

    <div class="d-grid">
      <div>
        <div class="d-photo reveal" id="photo">
          <img src="${bike.photos[0].full}" alt="${esc(full)}" id="photoMain" />
          <span class="sticker-note">Foto unit asli</span>
          ${bike.photos.length > 1 ? `<span class="photo-count" id="photoCount">1 / ${bike.photos.length}</span>` : ''}
        </div>
        ${bike.photos.length > 1 ? `<div class="thumbs reveal" id="thumbs">${bike.photos
          .map((p, i) => `<button class="${i === 0 ? 'active' : ''}" data-i="${i}" aria-label="Foto ${i + 1}"><img src="${p.sm}" alt="" loading="lazy" /></button>`)
          .join('')}</div>` : ''}
        <div class="d-story reveal">
          <div class="eyebrow">Cerita Unit</div>
          <h3>${esc(bike.summary.split('.')[0])}.</h3>
          ${bike.quote ? `<blockquote class="d-quote">“${esc(bike.quote)}”</blockquote>` : ''}
          ${bike.story.map((p) => `<p>${esc(p)}</p>`).join('')}
        </div>
        <div class="d-work reveal">
          <div class="eyebrow">Yang Udah Digarap</div>
          <h3>Pengerjaan</h3>
          <ul class="work-list">${bike.work.map((w) => `<li>${esc(w)}</li>`).join('')}</ul>
        </div>
      </div>
      <div>
        <div class="d-cta reveal">
          ${sold ? `
          <div class="eyebrow">${done ? 'Project Done!' : 'Sold!'}</div>
          <h4>${done ? 'Mau Digarap Juga?' : 'Udah Dipinang'}</h4>
          <p>${done ? 'Ini motor milik pelanggan yang sudah kami garap. Mau motormu direstorasi atau di-rebuild seperti ini? Konsultasi dulu, gratis.' : 'Unit ini sudah jadi keluarga baru. Mau yang mirip? Kami bantu carikan atau buatkan build serupa.'}</p>
          <a class="btn btn-primary" href="${waLink(waText)}" target="_blank" rel="noopener">${done ? 'Konsultasi Restorasi via WA' : 'Cari Unit Serupa via WA'}</a>
          ${bike.ig ? `<a class="btn btn-ghost" href="${bike.ig}" target="_blank" rel="noopener">Lihat Postingan IG</a>` : ''}
          <a class="btn btn-ghost" href="index.html#stok">Lihat Unit In Stock</a>` : `
          <div class="eyebrow">Minat?</div>
          <h4>Pinang ${esc(bike.name)}</h4>
          <p>Unit terbatas. Tanya kondisi terkini, surat-surat, dan harga — atau janjian lihat langsung di garasi.</p>
          <a class="btn btn-primary" href="${waLink(waText)}" target="_blank" rel="noopener">Tanya via WhatsApp</a>
          <a class="btn btn-ghost" href="${waLink(`Halo RRHG, saya mau jadwalkan lihat unit ${full} di garasi.`)}" target="_blank" rel="noopener">Jadwalkan Lihat Unit</a>`}

          <div class="d-specs">
            <div class="eyebrow">Spesifikasi</div>
            <dl class="spec-table">
              ${Object.entries(bike.specs).map(([k, v]) => `<div class="spec-row"><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}
            </dl>
            <p class="note">Spesifikasi mengacu data pabrikan (perkiraan). Kondisi tiap unit bisa berbeda.</p>
          </div>
        </div>
      </div>
    </div>
  </div>
</section>

<section>
  <div class="wrap">
    <div class="sec-head reveal">
      <div><div class="eyebrow">Baca Juga</div><h2 class="sec-title">Edisi <em>Lainnya</em></h2></div>
      <a href="index.html#stok" class="btn btn-ghost">Semua Stok</a>
    </div>
    <div class="grid">
      ${others
        .map(
          (b) => `<a class="card reveal" href="motor.html?id=${encodeURIComponent(b.id)}">
          ${coverHTML(b, BIKES.indexOf(b) + 1)}
          <div class="card-body"><span class="card-brand">${esc(b.brand)} · ${esc(b.era)}</span><h3 class="card-title">${esc(b.name)}</h3><span class="card-nick">${esc(b.nickname)}</span>
          <div class="card-foot"><span class="price">${priceText(b)}</span><span class="arrow-btn">${arrowSVG}</span></div></div></a>`
        )
        .join('')}
    </div>
  </div>
</section>`;

initCommon();
observeReveal();

// ---------- gallery + lightbox ----------
let cur = 0;
const lb = document.getElementById('lightbox');
const lbImg = lb.querySelector('img');
const mainImg = document.getElementById('photoMain');
const thumbs = document.getElementById('thumbs');
function show(i) {
  const n = bike.photos.length;
  cur = (i + n) % n;
  mainImg.src = bike.photos[cur].full;
  lbImg.src = bike.photos[cur].full;
  const c = document.getElementById('photoCount');
  if (c) c.textContent = `${cur + 1} / ${n}`;
  if (thumbs) {
    thumbs.querySelectorAll('button').forEach((b, k) => b.classList.toggle('active', k === cur));
    thumbs.children[cur].scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
  }
}
thumbs && thumbs.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (b) show(+b.dataset.i);
});
document.getElementById('photo').addEventListener('click', () => {
  lbImg.src = bike.photos[cur].full;
  lb.classList.add('open');
});
lb.addEventListener('click', (e) => {
  const nav = e.target.closest('[data-step]');
  if (nav) return show(cur + +nav.dataset.step);
  lb.classList.remove('open');
});
addEventListener('keydown', (e) => {
  if (!lb.classList.contains('open')) return;
  if (e.key === 'Escape') lb.classList.remove('open');
  if (e.key === 'ArrowRight') show(cur + 1);
  if (e.key === 'ArrowLeft') show(cur - 1);
});

// ---------- 3D viewer ----------
const vEl = document.getElementById('viewer');
import('./viewer3d.js')
  .then(({ createViewer }) => {
    const viewer = createViewer(vEl, {
      livery: bike.liveries[0],
      number: bike.number,
      label: bike.name,
      brand: bike.brand,
      // bebek/underbone untuk Satria & motor bebek lain, sport untuk sisanya
      model: bike.model || (/satria|125z|f1zr|sigma|rk cool|supra|wave|kirana|karisma|astrea|nova dash|family|v80|mio|scoopy|qbix/i.test(bike.name) ? 'underbone' : 'sport'),
      cooling: bike.specs.Pendingin,
      onRpm: (r) => (document.getElementById('rpmBar').style.width = Math.round(r * 100) + '%'),
    });
    document.getElementById('vLoading').remove();

    const toggle = (btn, fn) => btn.addEventListener('click', () => btn.classList.toggle('on', fn()));
    toggle(document.getElementById('tRotate'), () => viewer.toggleAutoRotate());
    toggle(document.getElementById('tXray'), () => viewer.toggleFairing());
    toggle(document.getElementById('tSound'), () => viewer.toggleSound());
    toggle(document.getElementById('tFull'), () => {
      const on = vEl.classList.toggle('full');
      document.body.style.overflow = on ? 'hidden' : '';
      viewer.resize();
      return on;
    });

    document.getElementById('liveries').addEventListener('click', (e) => {
      const b = e.target.closest('.livery');
      if (!b) return;
      document.querySelectorAll('.livery').forEach((x) => x.classList.toggle('active', x === b));
      viewer.setLivery(bike.liveries[+b.dataset.i]);
    });
    document.getElementById('views').addEventListener('click', (e) => {
      const b = e.target.closest('[data-view]');
      if (b) viewer.setView(b.dataset.view);
    });

    const gas = document.getElementById('gas');
    const down = (e) => { e.preventDefault(); gas.classList.add('rev'); viewer.throttle(true); };
    const up = () => { gas.classList.remove('rev'); viewer.throttle(false); };
    gas.addEventListener('pointerdown', down);
    ['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => gas.addEventListener(ev, up));
    gas.addEventListener('contextmenu', (e) => e.preventDefault()); // tahan lama di HP jangan buka menu
    // HP: buka audio dari sentuhan apa pun di halaman (touchend/click dihitung sebagai interaksi pengguna)
    ['touchend', 'click', 'keydown'].forEach((ev) => document.addEventListener(ev, () => viewer.unlockAudio(), { passive: true }));
    addEventListener('keydown', (e) => { if (e.code === 'Space' && !e.repeat && e.target === document.body) down(e); });
    addEventListener('keyup', (e) => { if (e.code === 'Space') up(); });
  })
  .catch((err) => {
    console.error(err);
    document.getElementById('vLoading').textContent = '3D gagal dimuat — cek koneksi internet.';
  });
