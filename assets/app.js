/* Gustoo Stok - PWA mobile-first */
(function () {
  'use strict';
  var LS = 'gustoo-hp-v1';
  var state = { tab: 'jual', cart: {}, q: '', filter: 'semua', data: null };

  /* ---------- util ---------- */
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  function rp(n) { n = Number(n) || 0; return 'Rp' + Math.round(n).toLocaleString('id-ID'); }
  function nf(n) { var v = Number(n) || 0; return v % 1 === 0 ? v.toLocaleString('id-ID') : v.toLocaleString('id-ID', { maximumFractionDigits: 2 }); }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function today() { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function fmtTgl(iso) {
    var d = new Date(iso); if (isNaN(d)) return iso;
    return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' }) + ' ' + d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
  }
  function toast(msg, opsi) {
    var t = $('#toast');
    clearTimeout(toast._t);
    var aksi = opsi && opsi.aksi;
    t.innerHTML = '<span class="toast-msg">' + esc(msg) + '</span>' +
      (aksi ? '<button class="toast-btn" id="toast-aksi" type="button">' + esc(aksi) + '</button>' : '');
    t.classList.toggle('punya-aksi', !!aksi);
    t.classList.add('show');
    if (aksi) {
      var b = $('#toast-aksi');
      if (b) b.onclick = function () {
        clearTimeout(toast._t); t.classList.remove('show');
        if (opsi.onAksi) opsi.onAksi();
      };
    }
    toast._t = setTimeout(function () { t.classList.remove('show'); }, (opsi && opsi.ms) || 2200);
  }

  /* ---------- data ---------- */
  function seed() {
    var d = JSON.parse(JSON.stringify(window.GUSTOO_DATA));
    return { bahan: d.bahan, menu: d.menu, resep: d.resep, alias: d.alias, transaksi: d.transaksi || [], pembelian: d.pembelian || [], meta: { dibuat: new Date().toISOString() } };
  }
  var SEED_VER = 2;
  function load() {
    try {
      var raw = localStorage.getItem(LS);
      if (raw) { var d = JSON.parse(raw); if (d && d.bahan && d.bahan.length) return migrasi(d); }
    } catch (e) { }
    var s = seed(); save(s); return s;
  }
  /* tambah bahan baru dari data awal + isi stok awal yang masih kosong.
     Tidak menimpa stok awal yang sudah diisi, tidak menyentuh resep/transaksi. */
  function migrasi(d) {
    var versi = (d.meta && d.meta.seed) || 1;
    if (versi >= SEED_VER) return d;
    var asal = window.GUSTOO_DATA.bahan || [];
    var ada = {};
    d.bahan.forEach(function (b) { ada[b.id] = true; });
    var baru = 0;
    asal.forEach(function (sb) {
      if (!ada[sb.id]) { d.bahan.push(JSON.parse(JSON.stringify(sb))); baru++; }
    });
    var peta = {};
    asal.forEach(function (sb) { if (sb.stok_awal != null) peta[sb.id] = sb.stok_awal; });
    var terisi = 0;
    d.bahan.forEach(function (b) {
      if ((b.stok_awal == null || b.stok_awal === '') && peta[b.id] != null) { b.stok_awal = peta[b.id]; terisi++; }
    });
    d.meta = d.meta || {};
    d.meta.seed = SEED_VER;
    save(d);
    if (baru || terisi) setTimeout(function () { toast('Data awal diperbarui: ' + baru + ' bahan baru, ' + terisi + ' stok awal terisi'); }, 800);
    return d;
  }
  function save(d) { try { localStorage.setItem(LS, JSON.stringify(d || state.data)); } catch (e) { toast('Penyimpanan penuh'); } }

  function bahanById(id) { return state.data.bahan.filter(function (b) { return b.id === id; })[0]; }
  function menuById(id) { return state.data.menu.filter(function (m) { return m.id === id; })[0]; }
  function hargaSatuan(b) { return b && b.isi ? Number(b.harga_beli) / Number(b.isi) : 0; }
  function resepOf(menuId) { return state.data.resep.filter(function (r) { return r.menu_id === menuId; }); }
  function hppOf(menuId) { return resepOf(menuId).reduce(function (s, r) { var b = bahanById(r.bahan_id); return s + (b ? r.qty * hargaSatuan(b) : 0); }, 0); }
  function terpakai(bahanId) {
    var t = 0;
    state.data.transaksi.forEach(function (tr) {
      tr.items.forEach(function (it) {
        if (!it.menu_id || !it.qty) return;
        var r = state.data.resep.filter(function (x) { return x.menu_id === it.menu_id && x.bahan_id === bahanId; })[0];
        if (r) t += r.qty * it.qty;
      });
    });
    return t;
  }
  function masuk(bahanId) {
    return state.data.pembelian.reduce(function (s, p) { return p.bahan_id === bahanId ? s + Number(p.qty) : s; }, 0);
  }
  function stokAkhir(b) {
    if (b.stok_awal == null) return null;
    return Number(b.stok_awal) + masuk(b.id) - terpakai(b.id);
  }
  function statusOf(b) {
    var s = stokAkhir(b);
    if (s == null) return 'kosong';
    if (s <= 0) return 'habis';
    if (s <= Number(b.stok_min || 0)) return 'menipis';
    return 'aman';
  }
  var STATUS_TXT = { aman: 'Aman', menipis: 'Menipis', habis: 'Habis', kosong: 'Belum diisi' };

  /* ---------- views ---------- */
  function viewJual() {
    var cats = [];
    state.data.menu.forEach(function (m) { if (cats.indexOf(m.kategori) < 0) cats.push(m.kategori); });
    var q = state.q.toLowerCase();
    var list = state.data.menu.filter(function (m) {
      if (state.filter !== 'semua' && m.kategori !== state.filter) return false;
      if (q && m.nama.toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
    var html = '<div class="search"><span>🔍</span><input id="q" placeholder="Cari menu..." value="' + esc(state.q) + '"></div>' +
      '<div class="chips"><button class="chip' + (state.filter === 'semua' ? ' on' : '') + '" data-f="semua">Semua</button>' +
      cats.map(function (c) { return '<button class="chip' + (state.filter === c ? ' on' : '') + '" data-f="' + esc(c) + '">' + esc(c) + '</button>'; }).join('') +
      '</div><div class="mgrid">' + list.map(function (m) {
        var q2 = state.cart[m.id] || 0;
        var noResep = resepOf(m.id).length === 0;
        return '<button class="mcard' + (noResep ? ' norecipe' : '') + '" data-add="' + m.id + '">' +
          (q2 ? '<span class="qty">' + q2 + '</span>' : '') +
          '<div class="mname">' + esc(m.nama) + '</div>' +
          '<div class="mprice">' + rp(m.harga) + '</div></button>';
      }).join('') + '</div>';
    if (!list.length) html = '<div class="empty"><div class="big">🍵</div>Menu tidak ketemu</div>';
    return html;
  }

  function cartInfo() {
    var n = 0, total = 0;
    Object.keys(state.cart).forEach(function (id) {
      var q = state.cart[id]; if (!q) return;
      var m = menuById(id); if (!m) return;
      n += q; total += q * Number(m.harga);
    });
    return { n: n, total: total };
  }

  function viewStok() {
    var q = state.q.toLowerCase();
    var rows = state.data.bahan.filter(function (b) { return !q || b.nama.toLowerCase().indexOf(q) >= 0; });
    if (state.filter !== 'semua') rows = rows.filter(function (b) { return statusOf(b) === state.filter; });
    var counts = { semua: state.data.bahan.length, aman: 0, menipis: 0, habis: 0, kosong: 0 };
    state.data.bahan.forEach(function (b) { counts[statusOf(b)]++; });
    var html = '<div class="search"><span>🔍</span><input id="q" placeholder="Cari bahan..." value="' + esc(state.q) + '"></div>' +
      '<div class="chips">' + ['semua', 'kosong', 'menipis', 'habis', 'aman'].map(function (f) {
        return '<button class="chip' + (state.filter === f ? ' on' : '') + '" data-f="' + f + '">' +
          (f === 'semua' ? 'Semua' : STATUS_TXT[f]) + ' <b>' + counts[f] + '</b></button>';
      }).join('') + '</div>';
    html += '<div class="list">' + rows.map(function (b) {
      var s = stokAkhir(b), st = statusOf(b);
      return '<button class="item" data-bahan="' + b.id + '">' +
        '<div class="grow"><div class="nm">' + esc(b.nama) + '</div>' +
        '<div class="meta">min ' + nf(b.stok_min) + ' ' + esc(b.satuan) + ' · ' + rp(hargaSatuan(b)) + '/' + esc(b.satuan) + '</div></div>' +
        '<div class="right"><div style="font-weight:800" class="num">' + (s == null ? '<span class="tiny muted">isi stok</span>' : nf(s) + ' ' + esc(b.satuan)) + '</div>' +
        '<span class="badge ' + st + '">' + STATUS_TXT[st] + '</span></div></button>';
    }).join('') + '</div>';
    if (!rows.length) html = '<div class="empty"><div class="big">📦</div>Tidak ada bahan</div>';
    return html;
  }

  function viewResep() {
    var q = state.q.toLowerCase();
    var list = state.data.menu.filter(function (m) { return !q || m.nama.toLowerCase().indexOf(q) >= 0; });
    var html = '<div class="search"><span>🔍</span><input id="q" placeholder="Cari menu..." value="' + esc(state.q) + '"></div>' +
      '<div class="list">' + list.map(function (m) {
        var n = resepOf(m.id).length, hpp = hppOf(m.id);
        return '<button class="item" data-resep="' + m.id + '">' +
          '<div class="grow"><div class="nm">' + esc(m.nama) + '</div>' +
          '<div class="meta">' + esc(m.kategori) + ' · ' + (n ? n + ' bahan · HPP ' + rp(hpp) : 'Resep belum diisi') + '</div></div>' +
          '<div class="right"><div style="font-weight:800" class="num">' + rp(m.harga) + '</div>' +
          (n ? '<span class="badge aman">margin ' + Math.round((1 - hpp / (m.harga || 1)) * 100) + '%</span>' : '<span class="badge menipis">kosong</span>') +
          '</div></button>';
      }).join('') + '</div>';
    return html;
  }

  function viewLaporan() {
    var nilai = 0, terpakaiRp = 0;
    state.data.bahan.forEach(function (b) {
      var s = stokAkhir(b); if (s != null && s > 0) nilai += s * hargaSatuan(b);
      terpakaiRp += terpakai(b.id) * hargaSatuan(b);
    });
    var kritis = state.data.bahan.map(function (b) { return { b: b, st: statusOf(b), s: stokAkhir(b) }; })
      .filter(function (x) { return x.st === 'menipis' || x.st === 'habis'; });
    var belum = state.data.bahan.filter(function (b) { return statusOf(b) === 'kosong'; }).length;
    var tanpaResep = state.data.menu.filter(function (m) { return resepOf(m.id).length === 0; }).length;
    var pakai = state.data.bahan.map(function (b) { return { b: b, q: terpakai(b.id) }; })
      .filter(function (x) { return x.q > 0; }).sort(function (a, b2) { return b2.q - a.q; }).slice(0, 6);
    var trx = state.data.transaksi.slice().reverse().slice(0, 8);

    var html = '<div class="card" style="background:linear-gradient(150deg,#FFF3E7,#FFE9D6)">' +
      '<div class="row"><div class="grow"><div style="font-weight:800;font-size:15.5px">Impor penjualan dari Majoo</div>' +
      '<div class="small muted" style="margin-top:2px">Laporan Penjualan Produk (Excel, CSV, atau PDF) → stok langsung terpotong.</div></div></div>' +
      '<button class="btn btn-primary" id="btn-impor" style="margin-top:12px">Pilih file laporan</button>' +
      '<input type="file" id="file-impor" accept=".csv,.xlsx,.xls,.pdf" hidden></div>' +
      '<div class="kpi">' +
      '<div class="card"><div class="label">Nilai stok</div><div class="val">' + rp(nilai) + '</div></div>' +
      '<div class="card"><div class="label">Bahan terpakai</div><div class="val sm">' + rp(terpakaiRp) + '</div></div>' +
      '<div class="card"><div class="label">Stok kritis</div><div class="val">' + kritis.length + '</div></div>' +
      '<div class="card"><div class="label">Transaksi</div><div class="val">' + state.data.transaksi.length + '</div></div>' +
      '</div>';

    if (belum) html += '<div class="card tight" style="background:var(--amber-soft)"><div class="small"><b>' + belum + ' bahan belum diisi stok awalnya.</b><br>Buka tab Stok, ketuk bahan, lalu isi stok awal.</div></div>';
    if (tanpaResep) html += '<div class="card tight" style="background:#FFF1E4"><div class="small"><b>' + tanpaResep + ' menu belum punya resep.</b><br>Penjualan menu itu tidak mengurangi stok.</div></div>';

    html += '<div class="sect-title">Stok kritis</div>';
    html += kritis.length ? '<div class="list">' + kritis.slice(0, 12).map(function (x) {
      return '<div class="item"><div class="grow"><div class="nm">' + esc(x.b.nama) + '</div>' +
        '<div class="meta">min ' + nf(x.b.stok_min) + ' ' + esc(x.b.satuan) + '</div></div>' +
        '<div class="right"><div style="font-weight:800" class="num">' + nf(x.s) + ' ' + esc(x.b.satuan) + '</div>' +
        '<span class="badge ' + x.st + '">' + STATUS_TXT[x.st] + '</span></div></div>';
    }).join('') + '</div>' : '<div class="card"><div class="small muted">✓ Semua stok aman</div></div>';

    if (pakai.length) {
      html += '<div class="sect-title">Pemakaian terbesar</div><div class="list">' + pakai.map(function (x) {
        return '<div class="item"><div class="grow"><div class="nm">' + esc(x.b.nama) + '</div>' +
          '<div class="meta">' + rp(x.q * hargaSatuan(x.b)) + '</div></div>' +
          '<div class="right num" style="font-weight:800">' + nf(x.q) + ' ' + esc(x.b.satuan) + '</div></div>';
      }).join('') + '</div>';
    }

    html += '<div class="sect-title">Transaksi terakhir</div>';
    html += trx.length ? '<div class="list">' + trx.map(function (t) {
      var n = t.items.reduce(function (s, i) { return s + i.qty; }, 0);
      var total = t.items.reduce(function (s, i) { var m = menuById(i.menu_id); return s + (m ? m.harga * i.qty : 0); }, 0);
      return '<div class="item"><div class="grow"><div class="nm">' + n + ' item' +
        (t.sumber === 'impor' ? ' <span class="badge aman" style="font-size:10.5px">impor</span>' : '') + '</div>' +
        '<div class="meta">' + (t.sumber === 'impor' ? esc(t.periode) : fmtTgl(t.waktu)) + '</div></div>' +
        '<div class="right"><div style="font-weight:800" class="num">' + rp(total) + '</div>' +
        '<button class="tiny muted" data-hapus="' + t.id + '">hapus</button></div></div>';
    }).join('') + '</div>' : '<div class="card"><div class="small muted">Belum ada penjualan tercatat.</div></div>';
    return html;
  }

  /* ---------- render ---------- */
  var TITLES = { jual: ['Kasir', 'Catat penjualan'], stok: ['Stok', 'Stok berjalan'], resep: ['Menu & Resep', 'HPP per menu'], laporan: ['Laporan', 'Ringkasan hari ini'], impor: ['Impor penjualan', 'Konfirmasi hasil baca file'] };
  function render() {
    var tab = state.tab;
    $('#page-sub').textContent = (TITLES[tab] || ['', ''])[1];
    var v = $('#view');
    v.className = 'view';
    if (tab === 'jual') v.innerHTML = viewJual();
    else if (tab === 'stok') v.innerHTML = viewStok();
    else if (tab === 'resep') v.innerHTML = viewResep();
    else if (tab === 'impor') v.innerHTML = viewImpor();
    else v.innerHTML = viewLaporan();
    void v.offsetWidth;
    v.classList.add('stagger');
    $$('.tab').forEach(function (b) { b.classList.toggle('on', b.dataset.tab === tab); });
    var pi = $('#pill-info');
    if (pi) pi.textContent = state.data.bahan.length + ' bahan · ' + state.data.menu.length + ' menu';
    var ci = cartInfo();
    var bar = $('#cartbar');
    if (tab === 'jual' && ci.n) {
      bar.classList.add('show');
      $('#cart-n').textContent = ci.n + ' item';
      $('#cart-t').textContent = rp(ci.total);
    } else bar.classList.remove('show');
    var q = $('#q');
    if (q) {
      q.oninput = function () { state.q = q.value; var pos = q.selectionStart; render(); var nq = $('#q'); if (nq) { nq.focus(); nq.setSelectionRange(pos, pos); } };
    }
  }

  /* ---------- sheets ---------- */
  var SHEET_OPEN = false, abaikanPop = false, popTimer = null;
  function openSheet(html) {
    var w = $('#sheet');
    w.innerHTML = '<div class="sheet-bg" id="sheet-bg"></div>' +
      '<div class="sheet">' +
      '<div class="sheet-head"><div class="grab"></div>' +
      '<button class="sheet-x" id="sheet-x" type="button" aria-label="Tutup panel">\u2715</button></div>' +
      '<div class="sheet-body">' + html + '</div></div>';
    w.classList.add('show');
    $('#sheet-bg').onclick = function () { closeSheet(); };
    var x = $('#sheet-x');
    if (x) x.onclick = function () { closeSheet(); };
    if (!SHEET_OPEN) {
      try { history.pushState({ sheet: 1 }, '', location.hash || '#jual'); } catch (e) { }
    }
    SHEET_OPEN = true;
  }
  function closeSheet(dariBack) {
    var sudahTerbuka = SHEET_OPEN;
    SHEET_OPEN = false;
    var w = $('#sheet');
    w.classList.remove('show');
    w.innerHTML = '';
    if (!dariBack && sudahTerbuka && history.state && history.state.sheet) {
      abaikanPop = true;
      clearTimeout(popTimer);
      popTimer = setTimeout(function () { abaikanPop = false; }, 1500);
      try { history.back(); } catch (e) { abaikanPop = false; }
    }
  }
  function kembaliDariImpor() {
    IMP = null;
    state.tab = 'laporan';
    render();
    try { history.replaceState(null, '', '#laporan'); } catch (e) { }
  }

  function sheetBahan(id) {
    var b = bahanById(id), s = stokAkhir(b), st = statusOf(b);
    openSheet('<h3>' + esc(b.nama) + '</h3>' +
      '<div class="small muted">' + esc(b.satuan) + ' · min ' + nf(b.stok_min) + ' · ' + rp(hargaSatuan(b)) + '/' + esc(b.satuan) + '</div>' +
      '<div class="card" style="margin-top:14px"><div class="row"><div class="grow"><div class="tiny muted">Stok akhir</div>' +
      '<div style="font-size:24px;font-weight:800">' + (s == null ? '—' : nf(s) + ' ' + esc(b.satuan)) + '</div></div>' +
      '<span class="badge ' + st + '">' + STATUS_TXT[st] + '</span></div>' +
      '<div class="row small muted" style="margin-top:8px;gap:18px"><span>Masuk: ' + nf(masuk(b.id)) + '</span><span>Terpakai: ' + nf(terpakai(b.id)) + '</span></div></div>' +
      '<div class="field"><label>Stok awal / opname (' + esc(b.satuan) + ')</label>' +
      '<input id="sh-stok" type="number" inputmode="decimal" step="any" value="' + (b.stok_awal == null ? '' : b.stok_awal) + '" placeholder="isi hasil hitung fisik"></div>' +
      '<button class="btn btn-primary" id="sh-save" style="margin-top:16px">Simpan stok</button>' +
      '<button class="btn btn-ghost" id="sh-beli" style="margin-top:10px">Catat belanja bahan ini</button>');
    $('#sh-beli').onclick = function () { sheetBeli(b.id); };
    $('#sh-save').onclick = function () {
      var v = $('#sh-stok').value.trim();
      b.stok_awal = v === '' ? null : Number(v);
      save(); closeSheet(); render(); toast('Stok ' + b.nama + ' disimpan');
    };
  }

  function sheetResep(id) {
    var m = menuById(id), rows = resepOf(id), hpp = hppOf(id);
    var opts = state.data.bahan.map(function (b) { return '<option value="' + b.id + '">' + esc(b.nama) + '</option>'; }).join('');
    openSheet('<h3>' + esc(m.nama) + '</h3>' +
      '<div class="small muted">' + esc(m.kategori) + ' · jual ' + rp(m.harga) + ' · HPP ' + rp(hpp) + '</div>' +
      (m.keterangan ? '<div class="small" style="margin-top:6px;color:var(--amber)">' + esc(m.keterangan) + '</div>' : '') +
      '<div class="sect-title">Bahan per porsi</div>' +
      (rows.length ? '<div class="list">' + rows.map(function (r) {
        var b = bahanById(r.bahan_id);
        return '<div class="item"><div class="grow"><div class="nm">' + esc(b ? b.nama : '?') + '</div>' +
          '<div class="meta">' + rp(b ? hargaSatuan(b) : 0) + '/' + esc(b ? b.satuan : '') + '</div></div>' +
          '<div class="right row" style="gap:8px"><b class="num">' + nf(r.qty) + ' ' + esc(b ? b.satuan : '') + '</b>' +
          '<button class="tiny muted" data-delresep="' + r.bahan_id + '">✕</button></div></div>';
      }).join('') + '</div>' : '<div class="card"><div class="small muted">Resep belum diisi. Tambahkan bahan di bawah.</div></div>') +
      '<div class="field"><label>Tambah bahan</label><select id="rs-bahan" style="width:100%;padding:15px 16px;border-radius:16px;border:1.5px solid var(--line);background:#fff">' + opts + '</select></div>' +
      '<div class="field"><label>Qty per porsi</label><input id="rs-qty" type="number" inputmode="decimal" step="any" placeholder="misal 100"></div>' +
      '<button class="btn btn-primary" id="rs-add" style="margin-top:16px">Tambah ke resep</button>');
    $('#rs-add').onclick = function () {
      var bid = $('#rs-bahan').value, qty = Number($('#rs-qty').value);
      if (!bid || !qty) return toast('Isi bahan dan qty dulu');
      var ex = state.data.resep.filter(function (r) { return r.menu_id === id && r.bahan_id === bid; })[0];
      if (ex) ex.qty = qty; else state.data.resep.push({ menu_id: id, bahan_id: bid, qty: qty });
      save(); sheetResep(id); toast('Resep diperbarui');
    };
    $$('[data-delresep]').forEach(function (btn) {
      btn.onclick = function () {
        var bid = btn.dataset.delresep;
        state.data.resep = state.data.resep.filter(function (r) { return !(r.menu_id === id && r.bahan_id === bid); });
        save(); sheetResep(id); toast('Bahan dihapus dari resep');
      };
    });
  }

  function sheetBeli(id) {
    var b = bahanById(id);
    openSheet('<h3>Belanja ' + esc(b.nama) + '</h3>' +
      '<div class="small muted">Satuan ' + esc(b.satuan) + ' · ' + rp(hargaSatuan(b)) + '/' + esc(b.satuan) + '</div>' +
      '<div class="field"><label>Qty masuk (' + esc(b.satuan) + ')</label><input id="bl-qty" type="number" inputmode="decimal" step="any" placeholder="misal 1000"></div>' +
      '<div class="field"><label>Total harga (opsional)</label><input id="bl-total" type="number" inputmode="numeric" placeholder="misal 19500"></div>' +
      '<button class="btn btn-primary" id="bl-save" style="margin-top:16px">Simpan pembelian</button>');
    $('#bl-save').onclick = function () {
      var q = Number($('#bl-qty').value), t = Number($('#bl-total').value) || 0;
      if (!q) return toast('Qty belum diisi');
      state.data.pembelian.push({ id: uid(), waktu: new Date().toISOString(), bahan_id: id, qty: q, total: t });
      save(); closeSheet(); render(); toast('Pembelian dicatat');
    };
  }

  function sheetSetelan() {
    var n = state.data.transaksi.length, p = state.data.pembelian.length;
    openSheet('<h3>Setelan & data</h3><div class="small muted">Tersimpan di HP ini (offline). ' + n + ' transaksi · ' + p + ' pembelian.</div>' +
      '<div class="sect-title">Data</div>' +
      '<button class="btn btn-soft" id="st-export" style="margin-bottom:10px">Ekspor data (JSON)</button>' +
      '<label class="btn btn-ghost" style="margin-bottom:10px">Impor data<input type="file" id="st-import" accept="application/json" hidden></label>' +
      '<button class="btn btn-danger" id="st-reset">Reset ke data awal</button>' +
      '<div class="sect-title">Sambung ke Google Sheet</div>' +
      '<div class="card tight"><div class="small muted">Tahap 1 masih di HP ini. Untuk tarik/kirim ke Google Sheet, buka Apps Script di Sheet lalu tempel kode dari <b>apps-script/Code.gs</b> di repo, deploy sebagai Web App, dan isi URL-nya di sini.</div>' +
      '<div class="field"><label>URL Web App</label><input id="st-url" placeholder="https://script.google.com/macros/s/..." value="' + esc((state.data.meta && state.data.meta.url) || '') + '"></div>' +
      '<button class="btn btn-soft" id="st-save-url" style="margin-top:12px">Simpan URL</button></div>');
    $('#st-export').onclick = function () {
      var blob = new Blob([JSON.stringify(state.data, null, 1)], { type: 'application/json' });
      var a = document.createElement('a'); a.href = URL.createObjectURL(blob);
      a.download = 'gustoo-stok-' + today() + '.json'; a.click(); toast('File diekspor');
    };
    $('#st-import').onchange = function (e) {
      var f = e.target.files[0]; if (!f) return;
      var r = new FileReader();
      r.onload = function () {
        try {
          var d = JSON.parse(r.result);
          if (!d.bahan || !d.menu) throw new Error('bukan file Gustoo');
          state.data = d; save(); closeSheet(); render(); toast('Data diimpor');
        } catch (err) { toast('File tidak dikenali'); }
      };
      r.readAsText(f);
    };
    $('#st-reset').onclick = function () {
      state.data = seed(); save(); closeSheet(); render(); toast('Kembali ke data awal');
    };
    $('#st-save-url').onclick = function () {
      state.data.meta = state.data.meta || {}; state.data.meta.url = $('#st-url').value.trim();
      save(); toast('URL disimpan');
    };
  }

  /* ---------- impor laporan penjualan produk Majoo ---------- */
  var IMP = null;

  function normProduk(s) {
    return String(s || '').toLowerCase()
      .split('/')[0].split('+')[0]
      .replace(/[^a-z0-9 ]+/g, ' ')
      .replace(/\s+/g, ' ').trim();
  }
  function tokenSkor(a, b) {
    var ta = a.split(' ').filter(Boolean), tb = b.split(' ').filter(Boolean);
    if (!ta.length || !tb.length) return 0;
    var sama = ta.filter(function (t) { return tb.indexOf(t) >= 0; }).length;
    return sama / Math.max(ta.length, tb.length);
  }
  function cariMenu(nama, sku) {
    var n = normProduk(nama);
    var hit = state.data.menu.filter(function (m) { return normProduk(m.nama) === n; })[0];
    if (hit) return { menu: hit, cara: 'nama' };
    var al = (state.data.alias || []).filter(function (a) { return normProduk(a.alias) === n; })[0];
    if (al) { var m2 = menuById(al.menu_id); if (m2) return { menu: m2, cara: 'alias' }; }
    if (sku) {
      var s2 = normProduk(sku);
      var m3 = state.data.menu.filter(function (m) { return normProduk(m.nama) === s2; })[0];
      if (m3) return { menu: m3, cara: 'sku' };
    }
    var best = null, bestSkor = 0;
    state.data.menu.forEach(function (m) {
      var sk = tokenSkor(n, normProduk(m.nama));
      if (sk > bestSkor) { bestSkor = sk; best = m; }
    });
    if (best && bestSkor >= 0.75) return { menu: best, cara: 'mirip' };
    return { menu: null, cara: 'tidak' };
  }

  var LABEL_PRODUK = ['produk', 'nama produk', 'nama menu', 'menu', 'item'];
  var LABEL_QTY = ['jumlah terjual', 'qty', 'quantity', 'jumlah', 'terjual'];
  function deteksiHeader(rows) {
    var best = -1, skor = 0;
    for (var i = 0; i < Math.min(rows.length, 40); i++) {
      var sel = (rows[i] || []).map(function (c) { return String(c == null ? '' : c).toLowerCase().trim(); });
      var k = 0;
      if (sel.some(function (t) { return LABEL_PRODUK.indexOf(t) >= 0; })) k++;
      if (sel.some(function (t) { return LABEL_QTY.indexOf(t) >= 0; })) k++;
      if (sel.some(function (t) { return t === 'sku' || t.indexOf('kode') >= 0; })) k++;
      if (k > skor) { skor = k; best = i; }
    }
    return best;
  }
  function petakanKolom(header) {
    var map = { produk: -1, sku: -1, qty: -1, kategori: -1 };
    (header || []).forEach(function (h, i) {
      var t = String(h == null ? '' : h).toLowerCase().trim();
      if (map.produk < 0 && LABEL_PRODUK.indexOf(t) >= 0) map.produk = i;
      if (map.qty < 0 && LABEL_QTY.indexOf(t) >= 0) map.qty = i;
      if (map.sku < 0 && (t === 'sku' || t.indexOf('kode produk') >= 0)) map.sku = i;
      if (map.kategori < 0 && t === 'kategori') map.kategori = i;
    });
    return map;
  }
  function parseCSV(text) {
    text = String(text || '').replace(/^\uFEFF/, '');
    var first = text.split(/\r?\n/)[0] || '';
    var delim = ',';
    [[';', (first.match(/;/g) || []).length], ['\t', (first.match(/\t/g) || []).length], [',', (first.match(/,/g) || []).length]]
      .forEach(function (p) { if (p[1] > (first.split(delim).length - 1)) delim = p[0]; });
    var rows = [], row = [], cur = '', q = false;
    for (var i = 0; i < text.length; i++) {
      var c = text[i];
      if (q) {
        if (c === '"' && text[i + 1] === '"') { cur += '"'; i++; }
        else if (c === '"') q = false;
        else cur += c;
      } else if (c === '"') q = true;
      else if (c === delim) { row.push(cur); cur = ''; }
      else if (c === '\n') { row.push(cur); rows.push(row); row = []; cur = ''; }
      else if (c !== '\r') cur += c;
    }
    if (cur !== '' || row.length) { row.push(cur); rows.push(row); }
    return rows.filter(function (r) { return r.some(function (c) { return String(c).trim() !== ''; }); });
  }
  function angka(v) {
    var t = String(v == null ? '' : v).replace(/[^0-9.,-]/g, '');
    if (!t) return 0;
    if (/,\d{1,2}$/.test(t) && t.indexOf('.') >= 0) t = t.replace(/\./g, '').replace(',', '.');
    else t = t.replace(/,/g, '');
    var n = parseFloat(t);
    return isNaN(n) ? 0 : n;
  }

  /* PDF: susun tabel dari koordinat kata, kolom ditentukan dari baris header */
  function pdfKeBaris(halaman) {
    var hasil = [];
    halaman.forEach(function (hal) {
      var kata = hal.kata.slice().sort(function (a, b) { return a.y - b.y || a.x - b.x; });
      var klaster = [];
      kata.forEach(function (w) {
        var akhir = klaster[klaster.length - 1];
        if (akhir && Math.abs(w.y - akhir.y0) <= 10) akhir.kata.push(w);
        else klaster.push({ y0: w.y, kata: [w] });
      });
      var barisKata = klaster.map(function (k) { return k.kata.sort(function (a, b) { return a.x - b.x; }); });
      /* cari baris header */
      var idxHeader = -1, batas = null;
      barisKata.forEach(function (ws, i) {
        var teks = ws.map(function (w) { return w.teks.toLowerCase(); });
        var hit = 0;
        if (teks.some(function (t) { return LABEL_PRODUK.indexOf(t) >= 0; })) hit++;
        if (teks.some(function (t) { return t === 'jumlah' || t === 'terjual' || LABEL_QTY.indexOf(t) >= 0; })) hit++;
        if (hit >= 2 && idxHeader < 0) { idxHeader = i; }
      });
      if (idxHeader >= 0) {
        batas = [];
        barisKata[idxHeader].forEach(function (w) {
          var t = w.teks.toLowerCase();
          if (LABEL_PRODUK.indexOf(t) >= 0 || t === 'sku' || t === 'kategori' || t === 'jumlah' || t === 'terjual' || LABEL_QTY.indexOf(t) >= 0) {
            batas.push({ x: w.x, label: t });
          }
        });
        batas.sort(function (a, b) { return a.x - b.x; });
      }
      barisKata.forEach(function (ws, i) {
        if (i <= idxHeader) return;
        var row;
        if (batas && batas.length) {
          row = {};
          ws.forEach(function (w) {
            var kol = batas[0];
            batas.forEach(function (b) { if (w.x >= b.x - 3) kol = b; });
            row[kol.label] = (row[kol.label] ? row[kol.label] + ' ' : '') + w.teks;
          });
          hasil.push(row);
        } else {
          hasil.push({ teks: ws.map(function (w) { return w.teks; }).join(' ') });
        }
      });
    });
    return hasil;
  }

  function susunBarisProduk(rows, header, map) {
    var out = [];
    (rows || []).forEach(function (r) {
      if (!r) return;
      var nama = map.produk >= 0 ? String(r[map.produk] == null ? '' : r[map.produk]).trim() : '';
      var qty = map.qty >= 0 ? angka(r[map.qty]) : 0;
      if (!nama || !qty) return;
      out.push({
        nama: nama,
        sku: map.sku >= 0 ? String(r[map.sku] == null ? '' : r[map.sku]).trim() : '',
        kategori: map.kategori >= 0 ? String(r[map.kategori] == null ? '' : r[map.kategori]).trim() : '',
        qty: qty
      });
    });
    return out;
  }

  function susunBarisProdukPDF(objek) {
    var out = [];
    (objek || []).forEach(function (o) {
      var keys = Object.keys(o);
      if (!keys.length) return;
      var namaKey = keys.filter(function (k) { return LABEL_PRODUK.indexOf(k) >= 0; })[0];
      var qtyKey = keys.filter(function (k) { return k === 'jumlah' || k === 'terjual' || LABEL_QTY.indexOf(k) >= 0; })[0];
      var skuKey = keys.filter(function (k) { return k === 'sku'; })[0];
      if (!namaKey) return;
      var nama = String(o[namaKey] || '').trim();
      if (!nama) return;
      /* kolom qty bisa "menelan" kolom di kanannya, jadi ambil angka pertama saja */
      var mQty = String(qtyKey ? (o[qtyKey] || '') : '').match(/[0-9][0-9.,]*/);
      var qty = mQty ? angka(mQty[0]) : 0;
      if (!qty) {
        /* baris lanjutan nama produk yang terpotong: tempel ke baris sebelumnya */
        if (out.length) out[out.length - 1].nama += ' ' + nama;
        return;
      }
      var sku = skuKey ? (String(o[skuKey] || '').match(/\S+/) || [''])[0] : '';
      out.push({ nama: nama, sku: sku, kategori: '', qty: qty });
    });
    return out;
  }

  function tebakPeriode(teks) {
    var m = String(teks || '').match(/(\d{1,2})\s+(Januari|Februari|Maret|April|Mei|Juni|Juli|Agustus|September|Oktober|November|Desember)\s+(\d{4})/i);
    if (!m) return '';
    var bulan = ['januari', 'februari', 'maret', 'april', 'mei', 'juni', 'juli', 'agustus', 'september', 'oktober', 'november', 'desember'];
    var i = bulan.indexOf(m[2].toLowerCase());
    if (i < 0) return '';
    return m[3] + '-' + String(i + 1).padStart(2, '0') + '-' + String(m[1]).padStart(2, '0');
  }

  async function bacaFileImpor(file) {
    var ext = (file.name.split('.').pop() || '').toLowerCase();
    var baris = [], periode = '';
    try {
      if (ext === 'csv' || ext === 'txt') {
        var teks = await file.text();
        var rows = parseCSV(teks);
        var hi = deteksiHeader(rows);
        if (hi < 0) throw new Error('Header tabel tidak ketemu. Pastikan ini laporan Penjualan Produk Majoo.');
        baris = susunBarisProduk(rows.slice(hi + 1), rows[hi], petakanKolom(rows[hi]));
        periode = tebakPeriode(teks);
      } else if (ext === 'xlsx' || ext === 'xls') {
        toast('Membaca Excel...');
        var XLSX = await import('https://cdn.jsdelivr.net/npm/xlsx@0.18.5/+esm');
        var wb = XLSX.read(new Uint8Array(await file.arrayBuffer()), { type: 'array' });
        var ws = wb.Sheets[wb.SheetNames[0]];
        var rows2 = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: '' })
          .filter(function (r) { return r.some(function (c) { return String(c).trim() !== ''; }); });
        var hi2 = deteksiHeader(rows2);
        if (hi2 < 0) throw new Error('Header tabel tidak ketemu di file Excel ini.');
        baris = susunBarisProduk(rows2.slice(hi2 + 1), rows2[hi2], petakanKolom(rows2[hi2]));
        periode = tebakPeriode(rows2.slice(0, hi2).map(function (r) { return r.join(' '); }).join(' '));
      } else if (ext === 'pdf') {
        toast('Membaca PDF...');
        var lib = await import('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.6.82/build/pdf.min.mjs');
        lib.GlobalWorkerOptions.workerSrc = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.6.82/build/pdf.worker.min.mjs';
        var dok = await lib.getDocument({ data: await file.arrayBuffer() }).promise;
        var halaman = [], teksSemua = '';
        for (var i = 1; i <= dok.numPages; i++) {
          var hal = await dok.getPage(i);
          var isi = await hal.getTextContent();
          var v = hal.view, tinggi = v[3] - v[1], kata = [];
          isi.items.forEach(function (it) {
            var t = String(it.str == null ? '' : it.str).trim();
            if (!t) return;
            kata.push({ x: it.transform[4] - v[0], y: tinggi - it.transform[5], teks: t });
            teksSemua += t + ' ';
          });
          halaman.push({ kata: kata });
        }
        baris = susunBarisProdukPDF(pdfKeBaris(halaman));
        periode = tebakPeriode(teksSemua);
      } else {
        throw new Error('Format file belum didukung. Pakai Excel, CSV, atau PDF.');
      }
    } catch (e) {
      toast(e.message || 'Gagal membaca file');
      return;
    }
    if (!baris.length) { toast('Tidak ada baris produk yang terbaca'); return; }

    /* gabung nama yang sama */
    var gab = {};
    baris.forEach(function (b) {
      var k = normProduk(b.nama);
      if (!gab[k]) gab[k] = { nama: b.nama, sku: b.sku, qty: 0 };
      gab[k].qty += b.qty;
    });
    var hasil = Object.keys(gab).map(function (k) {
      var g = gab[k], c = cariMenu(g.nama, g.sku);
      var menu = c.menu;
      var tanpaResep = menu ? resepOf(menu.id).length === 0 : false;
      return {
        nama: g.nama, sku: g.sku, qty: g.qty, menu_id: menu ? menu.id : '',
        cara: c.cara, tanpaResep: tanpaResep
      };
    }).sort(function (a, b) { return b.qty - a.qty; });

    IMP = {
      nama_file: file.name, periode: periode || today(), tanggal: periode || today(),
      baris: baris.length, hasil: hasil
    };
    state.tab = 'impor';
    try { history.pushState({ impor: 1 }, '', '#impor'); } catch (e) { }
    render();
  }

  function viewImpor() {
    if (!IMP) return '<div class="empty">Belum ada file.</div>';
    var cocok = IMP.hasil.filter(function (x) { return x.menu_id && !x.tanpaResep; });
    var tanpaResep = IMP.hasil.filter(function (x) { return x.menu_id && x.tanpaResep; });
    var tidak = IMP.hasil.filter(function (x) { return !x.menu_id; });
    var totalItem = cocok.reduce(function (s, x) { return s + x.qty; }, 0);
    var html = '<button class="chip" id="imp-back" style="margin-bottom:12px">← Kembali</button>' +
      '<div class="card"><div class="tiny muted">File</div><div style="font-weight:800;font-size:15px;word-break:break-all">' + esc(IMP.nama_file) + '</div>' +
      '<div class="row" style="margin-top:10px;gap:16px"><div><div class="tiny muted">Periode</div><b>' + esc(IMP.periode) + '</b></div>' +
      '<div><div class="tiny muted">Baris terbaca</div><b>' + IMP.baris + '</b></div>' +
      '<div><div class="tiny muted">Item siap</div><b>' + nf(totalItem) + '</b></div></div>' +
      '<div class="row" style="margin-top:12px;gap:8px;flex-wrap:wrap">' +
      '<span class="badge aman">' + cocok.length + ' siap</span>' +
      (tanpaResep.length ? '<span class="badge menipis">' + tanpaResep.length + ' belum ada resep</span>' : '') +
      (tidak.length ? '<span class="badge habis">' + tidak.length + ' tidak dikenali</span>' : '') +
      '</div>' +
      '<div class="field"><label>Tanggal transaksi</label><input id="imp-tgl" type="date" value="' + esc(IMP.tanggal) + '"></div></div>';

    html += '<div class="sect-title">Cocok &amp; punya resep (' + cocok.length + ')</div>';
    html += cocok.length ? '<div class="list">' + cocok.map(function (x) {
      var m = menuById(x.menu_id);
      return '<div class="item"><div class="grow"><div class="nm">' + esc(m.nama) + '</div>' +
        '<div class="meta">' + (x.cara === 'mirip' ? 'mirip nama Majoo: ' + esc(x.nama) : esc(x.nama)) + '</div></div>' +
        '<div class="right num" style="font-weight:800">' + nf(x.qty) + '</div></div>';
    }).join('') + '</div>' : '<div class="card"><div class="small muted">Tidak ada yang cocok.</div></div>';

    if (tanpaResep.length) {
      html += '<div class="sect-title">Cocok tapi belum punya resep (' + tanpaResep.length + ')</div>' +
        '<div class="list">' + tanpaResep.map(function (x) {
          var m = menuById(x.menu_id);
          return '<div class="item"><div class="grow"><div class="nm">' + esc(m.nama) + '</div>' +
            '<div class="meta">stok tidak dipotong</div></div>' +
            '<div class="right num" style="font-weight:800">' + nf(x.qty) + '</div></div>';
        }).join('') + '</div>';
    }
    if (tidak.length) {
      var opts = state.data.menu.map(function (m) { return '<option value="' + m.id + '">' + esc(m.nama) + '</option>'; }).join('');
      html += '<div class="sect-title">Tidak dikenali (' + tidak.length + ')</div>' +
        '<div class="list">' + tidak.map(function (x, i) {
          return '<div class="item" style="display:block"><div class="row"><div class="grow"><div class="nm">' + esc(x.nama) + '</div>' +
            '<div class="meta">' + (x.sku ? 'SKU ' + esc(x.sku) + ' · ' : '') + 'qty ' + nf(x.qty) + '</div></div></div>' +
            '<select data-map-impor="' + esc(x.nama) + '" style="margin-top:8px;width:100%;padding:11px;border-radius:14px;border:1.5px solid var(--line);background:#fff">' +
            '<option value="">— pilih menu (opsional) —</option>' + opts + '</select></div>';
        }).join('') + '</div>';
    }
    html += '<div style="height:14px"></div>' +
      '<button class="btn btn-primary" id="imp-terapkan"' + (cocok.length ? '' : ' disabled') + '>Terapkan ke stok (' + nf(totalItem) + ' item)</button>' +
      '<div class="small muted" style="text-align:center;margin-top:10px">Stok baru berubah setelah tombol ini ditekan.</div>';
    return html;
  }

  function terapkanImpor() {
    if (!IMP) return;
    var pilih = {};
    $$('[data-map-impor]').forEach(function (s) { if (s.value) pilih[s.dataset.mapImpor] = s.value; });
    var items = [];
    IMP.hasil.forEach(function (x) {
      var mid = x.menu_id || pilih[x.nama];
      if (!mid) return;
      if (!x.menu_id && resepOf(mid).length === 0) return;
      if (x.menu_id && x.tanpaResep) return;
      items.push({ menu_id: mid, qty: x.qty });
    });
    if (!items.length) return toast('Belum ada item yang bisa diterapkan');
    var tgl = ($('#imp-tgl') && $('#imp-tgl').value) || IMP.tanggal;
    var lama = state.data.transaksi.filter(function (t) { return t.sumber === 'impor' && t.periode === tgl; });
    var tulis = function () {
      if (lama.length) {
        state.data.transaksi = state.data.transaksi.filter(function (t) { return !(t.sumber === 'impor' && t.periode === tgl); });
      }
      state.data.transaksi.push({
        id: uid(), waktu: new Date(tgl + 'T12:00:00').toISOString(), items: items,
        sumber: 'impor', periode: tgl, label: 'Impor Majoo ' + tgl, file: IMP.nama_file
      });
      save(); IMP = null; state.tab = 'laporan'; render();
      toast('Impor diterapkan · ' + items.reduce(function (s, i) { return s + i.qty; }, 0) + ' item');
    };
    if (lama.length) {
      openSheet('<h3>Periode ini sudah pernah diimpor</h3>' +
        '<div class="small muted">Sudah ada ' + lama.length + ' transaksi impor untuk tanggal ' + esc(tgl) + '. Kalau diterapkan lagi, data lama untuk tanggal itu diganti, bukan ditambah.</div>' +
        '<button class="btn btn-primary" id="imp-ganti" style="margin-top:16px">Ganti data lama</button>' +
        '<button class="btn btn-ghost" id="imp-batal2" style="margin-top:10px">Batal</button>');
      $('#imp-ganti').onclick = function () { closeSheet(); tulis(); };
      $('#imp-batal2').onclick = closeSheet;
      return;
    }
    tulis();
  }

  /* ---------- actions ---------- */
  function simpanJual() {
    var items = Object.keys(state.cart).filter(function (id) { return state.cart[id] > 0; })
      .map(function (id) { return { menu_id: id, qty: state.cart[id] }; });
    if (!items.length) return;
    var trx = { id: uid(), waktu: new Date().toISOString(), items: items };
    state.data.transaksi.push(trx);
    save(); state.cart = {}; render();
    toast('Pesanan tersimpan', {
      aksi: 'Batalkan', ms: 5000,
      onAksi: function () { hapusTransaksi(trx.id, true); }
    });
  }

  function hapusTransaksi(id, dariBatal) {
    var ada = state.data.transaksi.some(function (x) { return x.id === id; });
    if (!ada) return;
    state.data.transaksi = state.data.transaksi.filter(function (x) { return x.id !== id; });
    save(); render();
    toast(dariBatal ? 'Pesanan dibatalkan · stok kembali' : 'Transaksi dihapus, stok kembali');
  }

  /* ---------- events ---------- */
  function bind() {
    $$('.tab').forEach(function (b) {
      b.onclick = function () {
        if (state.tab === b.dataset.tab) return;
        state.tab = b.dataset.tab; state.q = ''; state.filter = 'semua';
        try { history.replaceState(null, '', '#' + state.tab); } catch (e) { }
        render();
      };
    });
    $('#view').addEventListener('click', function (e) {
      var t = e.target.closest('[data-add],[data-f],[data-bahan],[data-resep],[data-hapus]');
      if (!t) return;
      if (t.dataset.add) {
        var id = t.dataset.add;
        state.cart[id] = (state.cart[id] || 0) + 1;
        render();
        return;
      }
      if (t.dataset.f) { state.filter = t.dataset.f; render(); return; }
      if (t.dataset.bahan) { sheetBahan(t.dataset.bahan); return; }
      if (t.dataset.resep) { sheetResep(t.dataset.resep); return; }
      if (t.dataset.hapus) {
        hapusTransaksi(t.dataset.hapus);
      }
    });
    $('#view').addEventListener('change', function (e) {
      var t = e.target;
      if (t.id === 'file-impor' && t.files && t.files[0]) { bacaFileImpor(t.files[0]); t.value = ''; }
      if (t.id === 'imp-tgl') { IMP.tanggal = t.value; }
    });
    $('#view').addEventListener('click', function (e) {
      if (e.target.closest('#btn-impor')) { $('#file-impor').click(); return; }
      if (e.target.closest('#imp-back')) { kembaliDariImpor(); return; }
      if (e.target.closest('#imp-terapkan')) { terapkanImpor(); return; }
    });
    $('#cart-save').onclick = simpanJual;
    $('#cart-clear').onclick = function () { state.cart = {}; render(); toast('Keranjang dikosongkan'); };
    $('#gear').onclick = sheetSetelan;
    $('#sheet').addEventListener('click', function (e) {
      var b = e.target.closest('[data-beli]');
      if (b) sheetBeli(b.dataset.beli);
    });
  }

  /* ---------- boot ---------- */
  function boot() {
    state.data = load();
    var h = (location.hash || '').replace('#', '');
    if (TITLES[h] && h !== 'impor') state.tab = h;
    bind();
    render();
    window.addEventListener('popstate', function () {
      if (abaikanPop) { abaikanPop = false; clearTimeout(popTimer); return; }
      if (SHEET_OPEN) { closeSheet(true); return; }
      if (state.tab === 'impor') { kembaliDariImpor(); return; }
    });
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', function () {
        navigator.serviceWorker.register('sw.js').catch(function () { });
      });
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
