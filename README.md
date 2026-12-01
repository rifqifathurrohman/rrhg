# RRHG — Roadrunner Home Garage

Website resmi **RRHG Inspiring**: restorasi, parts, build & sale motor 2 tak klasik. Est. 2013, Pulogebang, Jakarta Timur.

🌐 https://rrhg.web.id

## Struktur
- `index.html` — beranda (stok, knalpot RRHG, layanan, sold, garasi & sejarah, kontak)
- `motor.html?id=…` — detail unit + galeri + 3D view
- `assets/js/data.js` — **semua data unit & knalpot** (tambah/ubah stok di sini)
- `assets/img/` — foto (versi web)

## Menjalankan lokal
```powershell
python -m http.server 5173
```
Lalu buka http://localhost:5173

Hosting: GitHub Pages dengan custom domain `rrhg.web.id` (file `CNAME`).
