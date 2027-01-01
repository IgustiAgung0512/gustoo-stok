# Gustoo Stok — aplikasi inventori versi HP (PWA)

Aplikasi stok bahan Gustoo Coffee yang dibuat untuk dipakai di HP: buka seperti aplikasi biasa,
bisa **Tambah ke layar utama**, jalan tanpa internet, dan gratis (GitHub Pages).

## Isi
| Tab | Fungsi |
| --- | --- |
| Kasir | Ketuk menu untuk mencatat penjualan. Stok bahan berkurang otomatis sesuai resep. |
| Stok | Stok berjalan per bahan (awal + masuk − terpakai), status Aman / Menipis / Habis, isi stok awal (opname), catat belanja. |
| Resep | HPP dan margin per menu, lihat dan ubah bahan per porsi. |
| Laporan | Nilai stok, bahan terpakai, stok kritis, pemakaian terbesar, transaksi terakhir. |

Data awal: **35 bahan, 67 menu, 156 baris resep** — sama dengan Google Sheet dan aplikasi web Gustoo.

## Pasang di HP
1. Buka link aplikasinya di Chrome (Android) atau Safari (iPhone).
2. Android: menu ⋮ → **Tambahkan ke layar utama**. iPhone: tombol Bagikan → **Tambahkan ke Layar Utama**.
3. Ikon Gustoo muncul di layar utama dan terbuka layar penuh.

## Soal penyimpanan data (penting)
Tahap 1 ini menyimpan data **di HP** (localStorage), bukan di server:
- Tidak butuh internet, tidak ada biaya, tidak ada kuota.
- Data hanya ada di HP yang dipakai. Kalau ganti HP atau hapus data browser, datanya hilang —
  karena itu ada **Ekspor data (JSON)** di ⚙️ untuk cadangan.

Tahap 2 (opsional): sambung ke Google Sheet lewat Apps Script supaya data ikut Sheet.
Kodenya ada di `apps-script/Code.gs` + langkah pasangnya di dalam file itu.
Selama URL Web App belum diisi, aplikasi tetap jalan mode lokal.

## Struktur
```
index.html            kerangka aplikasi
manifest.webmanifest  identitas PWA (nama, ikon, warna)
sw.js                 service worker (cache offline)
assets/app.css        tampilan
assets/app.js         logika: kasir, stok, resep, laporan
assets/data.js        data awal 35 bahan / 67 menu / 156 resep
icons/                ikon 192, 512, maskable
apps-script/Code.gs   jembatan ke Google Sheet (tahap 2)
```

## Catatan
- Menu yang resepnya belum diisi (36 menu snack/food/add-on) tetap bisa dijual dan tercatat omzetnya,
  tapi stoknya belum berkurang sampai resep diisi di tab Resep.
- Harga per satuan = harga beli kemasan ÷ isi kemasan.
