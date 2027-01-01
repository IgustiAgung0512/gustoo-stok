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
| Impor | (dari tab Laporan) unggah laporan **Penjualan Produk** Majoo (Excel/CSV/PDF), cek konfirmasi, lalu terapkan ke stok sekaligus. |

Data awal: **35 bahan, 67 menu, 156 baris resep** — sama dengan Google Sheet dan aplikasi web Gustoo.

## Impor penjualan dari Majoo
Di tab **Laporan** ada kartu *Impor penjualan dari Majoo*:
1. Pilih file **Laporan Penjualan Produk** (Excel, CSV, atau PDF hasil print).
2. Muncul layar konfirmasi: menu yang cocok, menu yang belum punya resep (tidak dipotong), dan nama yang tidak dikenali (bisa dipetakan manual lewat dropdown).
3. Tekan **Terapkan ke stok** — baru setelah itu stok berkurang, tercatat sebagai satu transaksi impor bertanggal periode, dan bisa dihapus di tab Laporan.
4. Kalau periode yang sama diimpor dua kali, aplikasi menawarkan **ganti** data lama, bukan menumpuk.

Nama produk Majoo dicocokkan longgar: huruf besar/kecil diabaikan, teks setelah "/" atau "+" dibuang, dan alias yang sudah ada ikut dipakai (mis. "Cafe Latte/Flat White" → LATTE).

Membaca Excel/PDF butuh internet saat pertama kali (pustaka diambil dari CDN lalu di-cache). CSV bisa dibaca sepenuhnya offline.

## Pasang di HP
1. Buka link aplikasinya di Chrome (Android) atau Safari (iPhone).
2. Android: menu ⋮ → **Tambahkan ke layar utama**. iPhone: tombol Bagikan → **Tambahkan ke Layar Utama**.
3. Ikon Gustoo muncul di layar utama dan terbuka layar penuh.

## Soal penyimpanan data (penting)
Tahap 1 ini menyimpan data **di HP** (localStorage), bukan di server:
- Tidak butuh internet, tidak ada biaya, tidak ada kuota.
- Data hanya ada di HP yang dipakai. Kalau ganti HP atau hapus data browser, datanya hilang —
  karena itu ada **Ekspor data (JSON)** di ⚙️ untuk cadangan.

## Tahap 2 (nanti) — sambung ke Google Sheet
Dikerjakan **Agung sendiri** (butuh login Google pemilik Sheet), sekali saja sekitar 3 menit:
1. Buka Sheet **Gustoo Coffee - Sistem Inventori Stok** (9 tab: Bahan, Menu, Resep, Transaksi, Pembelian, dst).
2. Menu **Extensions → Apps Script**.
3. Hapus isi `Code.gs` di editor, tempel seluruh isi `apps-script/Code.gs` dari repo ini, lalu simpan.
4. **Deploy → New deployment → Web app** — Execute as: **Me**, Who has access: **Anyone**.
5. Salin URL Web App (`https://script.google.com/macros/s/.../exec`).
6. Buka aplikasi di HP → ikon ⚙️ → tempel URL itu → **Simpan URL**.

Selama URL Web App belum diisi, aplikasi tetap jalan penuh dalam mode lokal (data di HP).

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
