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
  function toast(msg) {
    var t = $('#toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toast._t); toast._t = setTimeout(function () { t.classList.remove('show'); }, 2200);
  }

  /* ---------- data ---------- */
  function seed() {
    var d = JSON.parse(JSON.stringify(window.GUSTOO_DATA));
    return { bahan: d.bahan, menu: d.menu, resep: d.resep, alias: d.alias, transaksi: d.transaksi || [], pembelian: d.pembelian || [], meta: { dibuat: new Date().toISOString() } };
  }
  function load() {
    try {
      var raw = localStorage.getItem(LS);
      if (raw) { var d = JSON.parse(raw); if (d && d.bahan && d.bahan.length) return d; }
    } catch (e) { }
    var s = seed(); save(s); return s;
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

    var html = '<div class="kpi">' +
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
      return '<div class="item"><div class="grow"><div class="nm">' + n + ' item</div>' +
        '<div class="meta">' + fmtTgl(t.waktu) + '</div></div>' +
        '<div class="right"><div style="font-weight:800" class="num">' + rp(total) + '</div>' +
        '<button class="tiny muted" data-hapus="' + t.id + '">hapus</button></div></div>';
    }).join('') + '</div>' : '<div class="card"><div class="small muted">Belum ada penjualan tercatat.</div></div>';
    return html;
  }

  /* ---------- render ---------- */
  var TITLES = { jual: ['Kasir', 'Catat penjualan'], stok: ['Stok', 'Stok berjalan'], resep: ['Menu & Resep', 'HPP per menu'], laporan: ['Laporan', 'Ringkasan hari ini'] };
  function render() {
    var tab = state.tab;
    $('#page-sub').textContent = (TITLES[tab] || ['', ''])[1];
    var v = $('#view');
    v.className = 'view';
    if (tab === 'jual') v.innerHTML = viewJual();
    else if (tab === 'stok') v.innerHTML = viewStok();
    else if (tab === 'resep') v.innerHTML = viewResep();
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
  function openSheet(html) {
    var w = $('#sheet');
    w.innerHTML = '<div class="sheet"><div class="grab"></div>' + html + '</div>';
    w.classList.add('show');
    $('#sheet-bg').onclick = closeSheet;
  }
  function closeSheet() { $('#sheet').classList.remove('show'); $('#sheet').innerHTML = ''; }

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

  /* ---------- actions ---------- */
  function simpanJual() {
    var items = Object.keys(state.cart).filter(function (id) { return state.cart[id] > 0; })
      .map(function (id) { return { menu_id: id, qty: state.cart[id] }; });
    if (!items.length) return;
    state.data.transaksi.push({ id: uid(), waktu: new Date().toISOString(), items: items });
    save(); state.cart = {}; render();
    toast('Penjualan disimpan · stok dipotong');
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
        state.data.transaksi = state.data.transaksi.filter(function (x) { return x.id !== t.dataset.hapus; });
        save(); render(); toast('Transaksi dihapus, stok kembali');
      }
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
    if (TITLES[h]) state.tab = h;
    bind();
    render();
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', function () {
        navigator.serviceWorker.register('sw.js').catch(function () { });
      });
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
