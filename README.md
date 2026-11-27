# Sistem Dua Massa–Dua Pegas — Simulasi & Penyelesaian (Soal 39, Bab 4.2) · Cyberpunk Tech

Buka `index.html` (klik dua kali, atau Live Server di VS Code). Tanpa instalasi, internet, atau backend.

```
index.html       kerangka halaman (navigasi, panel simulasi, kontrol, grafik, penyelesaian)
css/style.css    tema Cyberpunk Tech: latar biru-hitam, aksen neon cyan & magenta, responsif HP/laptop
js/solution.js   penyelesaian analitik (persamaan orde 4) + verifikasi RK4     (tanpa DOM, bisa diuji di Node)
js/render.js     animasi pegas (canvas), jejak gerak, efek klik, grafik u(t)
js/steps.js      penyelesaian 9 langkah: persamaan gerak → orde 4 → karakteristik → solusi umum →
                 kondisi awal → solusi khusus → solusi akhir → ragam getar → verifikasi
js/app.js        state, kontrol, tarik-massa (mouse/sentuh), efek riak, loop animasi
```
Urutan pemuatan: solution.js → render.js → steps.js → app.js.
Hosting: unggah seluruh folder ke Netlify Drop / GitHub Pages / server web apa pun.
