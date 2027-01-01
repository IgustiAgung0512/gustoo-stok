/**
 * Gustoo Stok - jembatan Google Sheet <-> aplikasi HP (PWA)
 *
 * CARA PASANG (sekali saja, ±3 menit):
 * 1. Buka Sheet "Gustoo Coffee - Sistem Inventori Stok (Sheets)".
 * 2. Menu Extensions > Apps Script.
 * 3. Hapus isi Code.gs, tempel seluruh file ini, simpan.
 * 4. Deploy > New deployment > pilih "Web app".
 *    - Execute as: Me
 *    - Who has access: Anyone
 * 5. Salin URL Web app (https://script.google.com/macros/s/.../exec).
 * 6. Buka aplikasi HP > ikon ⚙️ > tempel URL itu > Simpan URL.
 *
 * Catatan: kirim POST dengan Content-Type text/plain (bukan application/json)
 * supaya tidak kena preflight CORS yang tidak didukung Apps Script.
 */

var SHEET_ID = ''; // kosongkan kalau script ini dibuat dari dalam Sheet (bound)
var NAMA_TAB = {
  bahan: 'Bahan',
  menu: 'Menu',
  resep: 'Resep',
  transaksi: 'Transaksi',
  pembelian: 'Pembelian'
};

function buku_() {
  return SHEET_ID ? SpreadsheetApp.openById(SHEET_ID) : SpreadsheetApp.getActiveSpreadsheet();
}

function baca_(nama) {
  var sh = buku_().getSheetByName(nama);
  if (!sh) return [];
  var v = sh.getDataRange().getValues();
  if (v.length < 2) return [];
  var head = v[0];
  return v.slice(1).filter(function (r) { return String(r[0]).trim() !== ''; }).map(function (r) {
    var o = {};
    head.forEach(function (h, i) { o[String(h)] = r[i]; });
    return o;
  });
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

/** GET ?action=read  -> semua data */
function doGet(e) {
  var aksi = (e && e.parameter && e.parameter.action) || 'read';
  try {
    if (aksi === 'ping') return json_({ ok: true, waktu: new Date().toISOString() });
    var b = buku_();
    return json_({
      ok: true,
      bahan: baca_(NAMA_TAB.bahan),
      menu: baca_(NAMA_TAB.menu),
      resep: baca_(NAMA_TAB.resep),
      transaksi: baca_(NAMA_TAB.transaksi),
      pembelian: baca_(NAMA_TAB.pembelian)
    });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  }
}

/**
 * POST body JSON: {action:'transaksi', tanggal, items:[{menu, qty, catatan}]}
 *                 {action:'pembelian', tanggal, bahan, qty, total, catatan}
 *                 {action:'stok_awal', bahan, qty}
 */
function doPost(e) {
  try {
    var body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    var b = buku_();
    if (body.action === 'transaksi') {
      var sh = b.getSheetByName(NAMA_TAB.transaksi);
      var tgl = body.tanggal || new Date();
      (body.items || []).forEach(function (it) {
        sh.appendRow([tgl, it.menu, Number(it.qty) || 0, it.catatan || '']);
      });
      return json_({ ok: true, ditulis: (body.items || []).length });
    }
    if (body.action === 'pembelian') {
      b.getSheetByName(NAMA_TAB.pembelian)
        .appendRow([body.tanggal || new Date(), body.bahan, Number(body.qty) || 0, Number(body.total) || 0, body.catatan || '']);
      return json_({ ok: true });
    }
    if (body.action === 'stok_awal') {
      var sb = b.getSheetByName(NAMA_TAB.bahan);
      var v = sb.getDataRange().getValues();
      for (var i = 1; i < v.length; i++) {
        if (String(v[i][0]).trim() === String(body.bahan).trim()) {
          sb.getRange(i + 1, 3).setValue(Number(body.qty) || 0);
          return json_({ ok: true, baris: i + 1 });
        }
      }
      return json_({ ok: false, error: 'bahan tidak ditemukan' });
    }
    return json_({ ok: false, error: 'action tidak dikenal' });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  }
}
