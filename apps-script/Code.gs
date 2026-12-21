/**
 * ============================================================================
 *  Sistem Agenda & Layanan Wakil Rektor Bidang Kemahasiswaan
 *  Universitas Esa Unggul — Backend Google Apps Script
 * ----------------------------------------------------------------------------
 *  - Database      : Google Sheets (dibuat otomatis oleh setup())
 *  - Berkas & foto : Google Drive (folder dibuat otomatis)
 *  - Email         : Gmail (MailApp) — konfirmasi ke pemohon
 *  - Kalender      : Google Calendar — undangan otomatis ke pemohon & WR
 *  - Undangan email: PemindaiEmail.gs membaca Gmail WR → menu "Undangan Email"
 *  - TTE          : tanda tangan elektronik ber-QR (logo UEU) + halaman verifikasi publik
 *  - Dokumentasi  : foto/berkas masuk ke folder Drive KONFIG.FOLDER_DOKUMENTASI
 *  - Berita AI    : draf berita website oleh AI pakar branding (Claude API, kunci di Script Properties)
 *
 *  LANGKAH CEPAT (detail di PANDUAN-PEMASANGAN.md):
 *   1. Isi KONFIGURASI di bawah.
 *   2. Jalankan fungsi setup() sekali (Run ▸ setup), beri izin.
 *   3. Deploy ▸ New deployment ▸ Web app.
 *   4. (Opsional) Jalankan pasangPengingat() untuk email pengingat harian.
 * ============================================================================
 */

// ======================= KONFIGURASI =======================
const KONFIG = {
  // Akun admin utama. Wakil Rektor (WAREK_EMAIL) otomatis juga admin utama.
  // Admin rektorat lain ditambahkan lewat menu Pengguna (tambah manual, atau ubah peran akun yang mendaftar).
  ADMIN_EMAIL: 'mury@esaunggul.ac.id',
  ADMIN_NAMA: 'Sekretariat Wakil Rektor',
  // Akun Wakil Rektor Bidang Kemahasiswaan
  WAREK_EMAIL: 'mury@esaunggul.ac.id',
  WAREK_NAMA: 'Dr. Mury Kuswari',
  WAREK_SAPAAN: 'Pak Dr. Mury Kuswari',            // sapaan di beranda setelah login
  WAREK_NAMA_TTD: 'Dr. Mury Kuswari, S.Pd., M.Si',  // nama & gelar pada tanda tangan elektronik
  // Kotak email yang dipindai untuk undangan (file PemindaiEmail.gs).
  // Akun ini otomatis diberi akses edit ke database saat setup().
  EMAIL_UNDANGAN: 'mury@esaunggul.ac.id',
  // Kata sandi awal akun admin & WR TIDAK ditulis di sini (repositori bisa publik).
  // Isi di Project Settings ▸ Script Properties: SANDI_AWAL = <minimal 10 karakter>.
  // WAJIB diganti di Profil Saya setelah login pertama.
  // Sinkron dari Google Calendar ke agenda dashboard (fungsi sinkronKalender, otomatis tiap 15 menit)
  SINKRON_HARI_LALU: 7,
  SINKRON_HARI_DEPAN: 120,
  // Kalender tujuan. Kosongkan = kalender utama akun pemasang.
  // Bisa diisi ID kalender bersama, mis. 'xxxx@group.calendar.google.com'
  CALENDAR_ID: '',
  // Nama pengirim email
  NAMA_PENGIRIM: 'Sekretariat Wakil Rektor Bidang Kemahasiswaan UEU',
  // Alamat balasan (reply-to) email, kosongkan bila tidak perlu
  REPLY_TO: '',
  // Lama sesi login (jam, maks 6)
  SESI_JAM: 6,
  // Alamat publik sistem (GitHub Pages + domain sendiri). Dipakai untuk tautan QR verifikasi TTE.
  // Kosongkan untuk memakai URL Web App Apps Script.
  URL_PUBLIK: 'https://warekesaunggul.com',
  // Folder Google Drive tempat SEMUA dokumentasi kegiatan (foto & berkas) disimpan.
  // Akun pemasang skrip harus punya akses EDIT ke folder ini.
  // https://drive.google.com/drive/folders/1fOWHWch64D6072EJQ81lTRrSNcOu1cwC
  FOLDER_DOKUMENTASI: '1fOWHWch64D6072EJQ81lTRrSNcOu1cwC',
  // Penulis berita otomatis (AI pakar branding) — Claude API dari Anthropic.
  // Kunci API disimpan di Script Properties dengan nama ANTHROPIC_API_KEY (JANGAN ditulis di sini).
  AI_MODEL: 'claude-opus-5-5',
  AI_EFFORT: 'low'          // 'low' cepat (aman dari batas waktu Apps Script); 'medium' lebih matang tetapi lebih lama
};
// ===========================================================

const APP_TITLE = 'Agenda Wakil Rektor Bidang Kemahasiswaan — Universitas Esa Unggul';
const COLLECTIONS = ['users', 'slots', 'requests', 'agenda', 'documents', 'documentation', 'notifications', 'outbox', 'inbox', 'signatures', 'tasks', 'pegangan'];
const STAFF = ['admin', 'warek'];
const APPLICANT = ['dosen', 'mahasiswa', 'eksternal'];
const PUBLIC_SETTINGS = ['warekName', 'office', 'serviceHours', 'minNoticeDays'];
const TZ = 'Asia/Jakarta';

/* ---------------------------------------------------------------- Web app */
function doGet() {
  return HtmlService.createHtmlOutputFromFile('index')
    .setTitle(APP_TITLE)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/* ------------------------------------------------------------------ Setup */
function sandiAwal_() {
  const pw = String(PropertiesService.getScriptProperties().getProperty('SANDI_AWAL') || '');
  if (pw.length < 10) throw new Error('Isi dulu Script Property SANDI_AWAL (minimal 10 karakter) di Project Settings ▸ Script Properties, lalu jalankan setup() lagi.');
  return pw;
}
function setup() {
  const props = PropertiesService.getScriptProperties();
  sandiAwal_();
  let ss;
  const dbId = props.getProperty('DB_ID');
  if (dbId) ss = SpreadsheetApp.openById(dbId);
  else {
    ss = SpreadsheetApp.create('DB — Agenda WR Kemahasiswaan UEU');
    props.setProperty('DB_ID', ss.getId());
  }
  COLLECTIONS.concat(['settings']).forEach(function (name) {
    let sh = ss.getSheetByName(name);
    if (!sh) {
      sh = ss.insertSheet(name);
      sh.getRange(1, 1, 1, 3).setValues([['id', 'data', 'updatedAt']]).setFontWeight('bold');
      sh.setFrozenRows(1);
      sh.setColumnWidth(2, 600);
    }
  });
  ['Sheet1', 'Lembar1', 'Sheet 1'].forEach(function (n) {
    const sh = ss.getSheetByName(n);
    if (sh && ss.getSheets().length > 1) ss.deleteSheet(sh);
  });
  if (!props.getProperty('FOLDER_ID')) {
    const folder = DriveApp.createFolder('Berkas — Agenda WR Kemahasiswaan UEU');
    props.setProperty('FOLDER_ID', folder.getId());
  }
  const st = readSettings_();
  if (!st.warekEmail) {
    saveSettings_(Object.assign({
      warekName: KONFIG.WAREK_NAMA,
      warekEmail: KONFIG.WAREK_EMAIL,
      office: 'Ruang Wakil Rektor, Lt. 2, Kampus Kebon Jeruk',
      serviceHours: 'Senin–Jumat, 09.00–16.00 WIB',
      minNoticeDays: 1,
      tteDelegate: true
    }, st));
  }
  const users = readAll_('users');
  const adminEmail = (KONFIG.ADMIN_EMAIL || Session.getEffectiveUser().getEmail() || '').toLowerCase();
  const created = [];
  const warekSama = KONFIG.WAREK_EMAIL && adminEmail === KONFIG.WAREK_EMAIL.toLowerCase();   // WR merangkap admin utama
  if (!warekSama && !users.some(function (u) { return u.role === 'admin'; })) {
    upsert_('users', newUser_({ role: 'admin', name: KONFIG.ADMIN_NAMA, email: adminEmail, unit: 'Biro Rektorat', jabatan: 'Admin Rektorat' }));
    created.push('ADMIN  : ' + adminEmail);
  }
  if (KONFIG.WAREK_EMAIL && !users.some(function (u) { return u.role === 'warek'; })) {
    upsert_('users', newUser_({ role: 'warek', name: KONFIG.WAREK_NAMA, email: KONFIG.WAREK_EMAIL.toLowerCase(), unit: 'Rektorat Universitas Esa Unggul', jabatan: 'Wakil Rektor Bidang Kemahasiswaan', greet: KONFIG.WAREK_SAPAAN, signName: KONFIG.WAREK_NAMA_TTD }));
    created.push('WAREK  : ' + KONFIG.WAREK_EMAIL);
  }
  const pemindai = String(KONFIG.EMAIL_UNDANGAN || '').trim().toLowerCase();
  const pemilik = String(Session.getEffectiveUser().getEmail() || '').toLowerCase();
  if (pemindai && pemindai !== pemilik) {
    try { ss.addEditor(pemindai); Logger.log('Akses edit database diberikan ke ' + pemindai + ' (untuk pemindai email).'); }
    catch (e) { Logger.log('Catatan: gagal membagikan database ke ' + pemindai + ' — bagikan manual sebagai Editor. ' + e); }
    // folder berkas (lembar pengesahan, QR) dibaca pemindai saat mengirim balasan dari Gmail WR
    try { DriveApp.getFolderById(props.getProperty('FOLDER_ID')).addViewer(pemindai); }
    catch (e) { Logger.log('Catatan: gagal membagikan folder berkas ke ' + pemindai + ' — bagikan manual sebagai Viewer. ' + e); }
  }
  Logger.log('Database  : ' + ss.getUrl());
  Logger.log('DB_ID     : ' + ss.getId() + '   ← salin ke PemindaiEmail.gs bila pemindai dipasang di akun lain');
  Logger.log('Folder    : ' + DriveApp.getFolderById(props.getProperty('FOLDER_ID')).getUrl());
  try { Logger.log('Dokumentasi: ' + dcmRoot_().getUrl()); } catch (e) { Logger.log('PERINGATAN: ' + e.message); }
  if (!props.getProperty('ANTHROPIC_API_KEY')) Logger.log('Info: pembuat berita AI belum aktif — tambahkan Script Property ANTHROPIC_API_KEY.');
  if (created.length) Logger.log('Akun dibuat (sandi awal = Script Property SANDI_AWAL)\n' + created.join('\n'));
  Logger.log('Setup selesai. Lanjutkan: Deploy ▸ New deployment ▸ Web app.');
}
function newUser_(u) {
  return Object.assign({
    id: 'usr_' + Utilities.getUuid().slice(0, 12), phone: '', identityNo: '', active: true,
    createdAt: new Date().toISOString(), passHash: hashPass_(u.email, sandiAwal_())
  }, u);
}
// Harus identik dengan passHash() di index.html
function hashPass_(email, pass) {
  const raw = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, 'ueu-warek:' + String(email).trim().toLowerCase() + ':' + pass, Utilities.Charset.UTF_8);
  return raw.map(function (b) { return ('0' + (b & 0xff).toString(16)).slice(-2); }).join('');
}

/* ------------------------------------------------------- Lapisan database */
function db_() {
  const id = PropertiesService.getScriptProperties().getProperty('DB_ID');
  if (!id) throw new Error('Sistem belum di-setup. Jalankan fungsi setup() terlebih dahulu.');
  return SpreadsheetApp.openById(id);
}
function sheet_(col) {
  const ss = db_(); let sh = ss.getSheetByName(col);
  if (!sh && COLLECTIONS.indexOf(col) >= 0) {           // koleksi baru (mis. tasks) dibuat otomatis
    sh = ss.insertSheet(col);
    sh.getRange(1, 1, 1, 3).setValues([['id', 'data', 'updatedAt']]).setFontWeight('bold');
    sh.setFrozenRows(1); sh.setColumnWidth(2, 600);
  }
  return sh;
}
function readAll_(col) {
  const sh = sheet_(col); if (!sh) return [];
  const last = sh.getLastRow(); if (last < 2) return [];
  return sh.getRange(2, 1, last - 1, 2).getValues()
    .filter(function (r) { return r[0]; })
    .map(function (r) { try { return JSON.parse(r[1]); } catch (e) { return null; } })
    .filter(Boolean);
}
function findById_(col, id) {
  if (!id) return null;
  const sh = sheet_(col);
  const cell = sh.getRange('A:A').createTextFinder(String(id)).matchEntireCell(true).findNext();
  if (!cell) return null;
  try { return JSON.parse(sh.getRange(cell.getRow(), 2).getValue()); } catch (e) { return null; }
}
function upsert_(col, item) {
  if (!item || !item.id) throw new Error('Data tidak valid (tanpa id).');
  const json = JSON.stringify(item);
  if (json.length > 49000) throw new Error('Data terlalu besar untuk disimpan. Kurangi lampiran/foto per entri.');
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const sh = sheet_(col);
    const cell = sh.getRange('A:A').createTextFinder(String(item.id)).matchEntireCell(true).findNext();
    const row = [item.id, json, new Date()];
    if (cell) sh.getRange(cell.getRow(), 1, 1, 3).setValues([row]);
    else sh.appendRow(row);
  } finally { lock.releaseLock(); }
  return item;
}
function delete_(col, id) {
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const sh = sheet_(col);
    const cell = sh.getRange('A:A').createTextFinder(String(id)).matchEntireCell(true).findNext();
    if (cell) sh.deleteRow(cell.getRow());
  } finally { lock.releaseLock(); }
}
function readSettings_() { return findById_('settings', 'settings') || {}; }
function saveSettings_(obj) { obj.id = 'settings'; upsert_('settings', obj); return obj; }
function strip_(u) { if (!u) return u; const c = Object.assign({}, u); delete c.passHash; return c; }
// Foto profil: gambar kecil (data URL) yang sudah diperkecil di peramban
function fotoOk_(p) { return typeof p === 'string' && p.length <= 40000 && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+\/=]+$/.test(p); }
function emailOk_(e) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(e || '').trim()); }
function todayStr_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'); }

/* ---------------------------------------------------------------- Sesi */
function startSession_(u) {
  const token = Utilities.getUuid() + Utilities.getUuid().slice(0, 8);
  CacheService.getScriptCache().put('s_' + token, u.id, Math.min(6, KONFIG.SESI_JAM) * 3600);
  return token;
}
function me_(token) {
  const cache = CacheService.getScriptCache();
  const id = token && cache.get('s_' + token);
  if (!id) throw new Error('Sesi berakhir, silakan masuk kembali.');
  const u = findById_('users', id);
  if (!u || u.active === false) throw new Error('Sesi berakhir, silakan masuk kembali.');
  cache.put('s_' + token, id, Math.min(6, KONFIG.SESI_JAM) * 3600);
  return u;
}
const isStaff_ = function (u) { return STAFF.indexOf(u.role) >= 0; };
// Admin utama: admin rektorat dan Wakil Rektor (mengelola pengguna & pengaturan)
const isUtama_ = function (u) { return u.role === 'admin' || u.role === 'warek'; };

/* -------------------------------------------------------------- API publik */
function apiLogin(email, passHash) {
  email = String(email || '').trim().toLowerCase();
  const u = readAll_('users').filter(function (x) { return String(x.email).toLowerCase() === email; })[0];
  if (!u || u.passHash !== passHash) { Utilities.sleep(600); throw new Error('Email atau kata sandi tidak sesuai.'); }
  if (u.active === false) throw new Error('Akun dinonaktifkan. Hubungi admin rektorat.');
  return { token: startSession_(u), user: strip_(u) };
}

function apiRegister(user, passHash) {
  user = user || {};
  const email = String(user.email || '').trim().toLowerCase();
  if (APPLICANT.indexOf(user.role) < 0) throw new Error('Peran tidak valid.');
  if (!emailOk_(email)) throw new Error('Email tidak valid.');
  if (!user.name || !user.phone || !user.unit) throw new Error('Biodata wajib belum lengkap.');
  if (!passHash || String(passHash).length < 20) throw new Error('Kata sandi tidak valid.');
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    if (readAll_('users').some(function (x) { return String(x.email).toLowerCase() === email; })) throw new Error('Email sudah terdaftar. Silakan masuk.');
  } finally { lock.releaseLock(); }
  const u = {
    id: 'usr_' + Utilities.getUuid().slice(0, 12), role: user.role, name: String(user.name).slice(0, 120), email: email,
    phone: String(user.phone).slice(0, 40), identityNo: String(user.identityNo || '').slice(0, 40), unit: String(user.unit).slice(0, 160),
    jabatan: String(user.jabatan || '').slice(0, 120), active: true, createdAt: new Date().toISOString(), passHash: passHash
  };
  if (fotoOk_(user.photo)) { u.photo = user.photo; u.photoAt = new Date().toISOString(); }
  upsert_('users', u);
  return { token: startSession_(u), user: strip_(u) };
}

function apiGetData(token) {
  const u = me_(token);
  const settings = readSettings_();
  const data = {};
  if (isStaff_(u)) {
    COLLECTIONS.forEach(function (c) { data[c] = readAll_(c); });
    data.users = data.users.map(strip_);
    data.settings = settings;
    data.spesimen = {};
    ['ttd', 'cap', 'paraf'].forEach(function (k) { const r = findById_('settings', 'spesimen_' + k); if (r && r.img) data.spesimen[k] = r.img; });
  } else {
    const today = todayStr_();
    COLLECTIONS.forEach(function (c) { data[c] = []; });
    data.users = [strip_(u)];
    data.slots = readAll_('slots').filter(function (s) { return s.status === 'tersedia' && s.date >= today; });
    // Waktu terisi: hanya jam + keterangan umum (opsional). Judul, tempat, dan peserta TIDAK dikirim ke pemohon.
    data.busy = readAll_('agenda').filter(function (a) { return a.status === 'terjadwal' && a.date >= today; })
      .map(function (a) { return { id: a.id, date: a.date, start: a.start, end: a.end, label: String(a.publicLabel || '').slice(0, 40) }; });
    data.requests = readAll_('requests').filter(function (r) { return r.userId === u.id; });
    data.notifications = readAll_('notifications').filter(function (n) { return n.userId === u.id; });
    data.settings = {};
    PUBLIC_SETTINGS.forEach(function (k) { data.settings[k] = settings[k]; });
  }
  data.settings.fotoWajib = true;   // server ini menyimpan foto profil → wajib bagi pemohon
  try { data.settings.appUrl = /^https:\/\/[\w.-]+(\/.*)?$/.test(KONFIG.URL_PUBLIK || '') ? KONFIG.URL_PUBLIK.replace(/\/$/, '') + '/' : ScriptApp.getService().getUrl(); } catch (e) { /* belum di-deploy */ }
  if (isStaff_(u)) {
    data.settings.aiReady = !!PropertiesService.getScriptProperties().getProperty('ANTHROPIC_API_KEY');
    data.settings.dcmFolderUrl = 'https://drive.google.com/drive/folders/' + KONFIG.FOLDER_DOKUMENTASI;
  }
  return { data: data, me: strip_(u) };
}

function apiSave(token, col, item) {
  const u = me_(token);
  if (COLLECTIONS.indexOf(col) < 0) throw new Error('Koleksi tidak dikenal.');
  if (col === 'signatures') throw new Error('Tanda tangan elektronik hanya dapat dibuat melalui fitur Tanda Tangani (TTE).');
  if (!item || !item.id) throw new Error('Data tidak valid.');
  const existing = findById_(col, item.id);
  let merged;

  if (isStaff_(u)) {
    if (col === 'users') {
      if (!isUtama_(u) && item.id !== u.id) throw new Error('Hanya admin yang dapat mengubah data pengguna lain.');
      merged = Object.assign({}, existing || {}, item);
      merged.passHash = existing ? existing.passHash : '';
      if (item.id === u.id) merged.role = u.role;               // tidak bisa mengubah peran sendiri
      if (!isUtama_(u) && existing) merged.role = existing.role;
      const email = String(merged.email || '').toLowerCase();
      if (!emailOk_(email)) throw new Error('Email tidak valid.');
      if (readAll_('users').some(function (x) { return x.id !== merged.id && String(x.email).toLowerCase() === email; })) throw new Error('Email sudah dipakai akun lain.');
      merged.email = email;
      if ('photo' in item && item.photo && !fotoOk_(item.photo)) throw new Error('Foto profil tidak valid atau terlalu besar.');
    } else {
      merged = item;
      // jangan menimpa status balasan yang sudah diproses pemindai (cegah kirim ganda)
      if (col === 'inbox' && existing && existing.reply && item.reply && existing.reply.queuedAt === item.reply.queuedAt && existing.reply.status !== 'antre') merged.reply = existing.reply;
    }
  } else {
    if (col === 'users') {
      if (item.id !== u.id) throw new Error('Akses ditolak.');
      merged = Object.assign({}, existing);
      ['name', 'greet', 'phone', 'identityNo', 'unit', 'jabatan', 'address'].forEach(function (k) { if (k in item) merged[k] = String(item[k] || '').slice(0, 300); });
      if ('photo' in item) {
        if (item.photo && !fotoOk_(item.photo)) throw new Error('Foto profil tidak valid atau terlalu besar.');
        if (item.photo !== existing.photo) { merged.photo = item.photo || ''; merged.photoAt = item.photo ? new Date().toISOString() : ''; }
      }
    } else if (col === 'requests') {
      if (item.userId !== u.id || (existing && existing.userId !== u.id)) throw new Error('Akses ditolak.');
      if (['menunggu', 'dibatalkan'].indexOf(item.status) < 0) throw new Error('Status tidak diizinkan.');
      if (existing && ['menunggu', 'revisi'].indexOf(existing.status) < 0) throw new Error('Pengajuan ini sudah diproses dan tidak dapat diubah.');
      merged = item;
      merged.agendaId = existing ? existing.agendaId || '' : '';
      merged.applicant = { name: u.name, email: u.email, phone: u.phone, role: u.role, unit: u.unit, jabatan: u.jabatan, identityNo: u.identityNo };
    } else if (col === 'notifications') {
      if (!existing || existing.userId !== u.id) throw new Error('Akses ditolak.');
      merged = Object.assign({}, existing, { read: !!item.read });
    } else {
      throw new Error('Akses ditolak.');
    }
  }
  merged.updatedAt = new Date().toISOString();
  upsert_(col, merged);
  return col === 'users' ? strip_(merged) : merged;
}

function apiDelete(token, col, id) {
  const u = me_(token);
  if (!isStaff_(u)) throw new Error('Akses ditolak.');
  if (COLLECTIONS.indexOf(col) < 0) throw new Error('Koleksi tidak dikenal.');
  if (col === 'users' && !isUtama_(u)) throw new Error('Akses ditolak.');
  if (col === 'users' && id === u.id) throw new Error('Tidak dapat menghapus akun sendiri.');
  if (col === 'signatures') throw new Error('Tanda tangan elektronik tidak dapat dihapus, hanya dapat dicabut.');
  delete_(col, id);
  return true;
}

function apiSetPassword(token, userId, passHash) {
  const u = me_(token);
  if (userId !== u.id && !isUtama_(u)) throw new Error('Akses ditolak.');
  const target = findById_('users', userId);
  if (!target) throw new Error('Pengguna tidak ditemukan.');
  if (!passHash || String(passHash).length < 20) throw new Error('Kata sandi tidak valid.');
  target.passHash = passHash;
  upsert_('users', target);
  return true;
}

/** Ganti sandi sendiri: wajib menyertakan sandi lama. */
function apiGantiSandi(token, oldHash, newHash) {
  const u = me_(token);
  if (!oldHash || u.passHash !== oldHash) { Utilities.sleep(600); throw new Error('Kata sandi lama tidak sesuai.'); }
  if (!newHash || String(newHash).length < 20) throw new Error('Kata sandi baru tidak valid.');
  if (newHash === oldHash) throw new Error('Kata sandi baru harus berbeda dari yang lama.');
  u.passHash = newHash;
  upsert_('users', u);
  kabarSandiDiubah_(u);
  return true;
}

/* ------------------------------------------------ Lupa kata sandi (kode email) */
const RESET_MENIT = 15, RESET_COBA = 5;
function resetKey_(email) { return 'rs_' + hashPass_(email, 'reset'); }
function kodeHash_(email, kode) { return hashPass_(email, 'kode:' + String(kode).trim()); }

/** Langkah 1: kirim kode 6 digit ke email akun. Jawaban selalu sama agar email terdaftar tidak bisa ditebak. */
function apiLupaSandi(email) {
  email = String(email || '').trim().toLowerCase();
  if (!emailOk_(email)) throw new Error('Email tidak valid.');
  const cache = CacheService.getScriptCache();
  const jeda = 'rsj_' + resetKey_(email);
  if (cache.get(jeda)) throw new Error('Kode baru saja dikirim. Tunggu 1 menit sebelum meminta lagi.');
  const u = readAll_('users').filter(function (x) { return String(x.email).toLowerCase() === email; })[0];
  if (u && u.active !== false) {
    const kode = String(100000 + parseInt(Utilities.getUuid().replace(/-/g, '').slice(0, 12), 16) % 900000);
    cache.put(resetKey_(email), JSON.stringify({ h: kodeHash_(email, kode), coba: 0 }), RESET_MENIT * 60);
    MailApp.sendEmail({
      to: u.email, name: KONFIG.NAMA_PENGIRIM,
      subject: 'Kode atur ulang kata sandi: ' + kode,
      htmlBody: '<div style="font-family:Arial,sans-serif;font-size:14px;color:#1d2939">' +
        '<p>Yth. ' + esc_(u.name || u.email) + ',</p>' +
        '<p>Kami menerima permintaan atur ulang kata sandi akun Anda di <b>Sistem Agenda Wakil Rektor Bidang Kemahasiswaan Universitas Esa Unggul</b>.</p>' +
        '<p>Kode verifikasi Anda:</p><p style="font-size:28px;font-weight:700;letter-spacing:6px;color:#0876B9">' + kode + '</p>' +
        '<p>Kode berlaku ' + RESET_MENIT + ' menit. Jangan berikan kode ini kepada siapa pun.</p>' +
        '<p>Jika Anda tidak meminta atur ulang kata sandi, abaikan email ini. Kata sandi Anda tidak berubah.</p>' +
        '<p>Salam,<br>' + esc_(KONFIG.NAMA_PENGIRIM) + '</p></div>'
    });
  } else {
    Utilities.sleep(800);
  }
  cache.put(jeda, '1', 60);
  return { menit: RESET_MENIT };
}

/** Langkah 2: verifikasi kode lalu simpan kata sandi baru. */
function apiResetSandi(email, kode, newHash) {
  email = String(email || '').trim().toLowerCase();
  const cache = CacheService.getScriptCache(), key = resetKey_(email);
  const raw = cache.get(key);
  if (!raw) throw new Error('Kode tidak berlaku atau sudah kedaluwarsa. Minta kode baru.');
  const r = JSON.parse(raw);
  if (r.h !== kodeHash_(email, kode)) {
    r.coba++;
    if (r.coba >= RESET_COBA) { cache.remove(key); throw new Error('Kode salah ' + RESET_COBA + ' kali. Minta kode baru.'); }
    cache.put(key, JSON.stringify(r), RESET_MENIT * 60);
    Utilities.sleep(600);
    throw new Error('Kode verifikasi salah. Sisa percobaan: ' + (RESET_COBA - r.coba) + '.');
  }
  if (!newHash || String(newHash).length < 20) throw new Error('Kata sandi baru tidak valid.');
  const u = readAll_('users').filter(function (x) { return String(x.email).toLowerCase() === email; })[0];
  if (!u || u.active === false) throw new Error('Akun tidak ditemukan atau dinonaktifkan.');
  cache.remove(key);
  u.passHash = newHash;
  upsert_('users', u);
  kabarSandiDiubah_(u);
  return { token: startSession_(u), user: strip_(u) };
}

function kabarSandiDiubah_(u) {
  try {
    MailApp.sendEmail({
      to: u.email, name: KONFIG.NAMA_PENGIRIM, subject: 'Kata sandi akun Anda telah diubah',
      htmlBody: '<div style="font-family:Arial,sans-serif;font-size:14px;color:#1d2939"><p>Yth. ' + esc_(u.name || u.email) + ',</p>' +
        '<p>Kata sandi akun Anda di Sistem Agenda Wakil Rektor Bidang Kemahasiswaan diubah pada ' +
        Utilities.formatDate(new Date(), TZ, 'dd MMM yyyy HH:mm') + ' WIB.</p>' +
        '<p>Jika bukan Anda yang melakukannya, segera gunakan menu <b>Lupa kata sandi</b> di halaman masuk dan hubungi admin rektorat.</p></div>'
    });
  } catch (e) { /* notifikasi tidak wajib */ }
}

function apiSaveSettings(token, obj) {
  const u = me_(token);
  if (!isStaff_(u)) throw new Error('Akses ditolak.');
  const cur = readSettings_();
  Object.keys(obj || {}).forEach(function (k) {
    if (k === 'id' || k === 'appUrl' || k === 'aiReady' || k === 'dcmFolderUrl') return;   // nilai turunan server
    if (k === 'tteDelegate') { if (u.role === 'warek') cur[k] = obj[k] !== false; return; }   // hanya WR yang memberi/mencabut mandat TTE
    if (!isUtama_(u) && k.indexOf('seen_') !== 0) return;
    cur[k] = obj[k];
  });
  return saveSettings_(cur);
}

function apiUpload(token, name, mime, b64, folderName) {
  const u = me_(token);
  const bytes = Utilities.base64Decode(b64);
  if (bytes.length > 10 * 1024 * 1024) throw new Error('Ukuran berkas maksimal 10 MB.');
  let root = DriveApp.getFolderById(PropertiesService.getScriptProperties().getProperty('FOLDER_ID'));
  if (folderName && isStaff_(u)) root = subFolder_(root, String(folderName).replace(/[\\/:*?"<>|#%]+/g, ' ').trim().slice(0, 80) || 'Arsip');
  const sub = Utilities.formatDate(new Date(), TZ, 'yyyy-MM');
  const it = root.getFoldersByName(sub);
  const folder = it.hasNext() ? it.next() : root.createFolder(sub);
  const safe = String(name || 'berkas').replace(/[^\w.\- ]+/g, '_').slice(0, 120);
  const file = folder.createFile(Utilities.newBlob(bytes, mime || 'application/octet-stream', safe));
  file.setDescription('Diunggah oleh ' + u.name + ' <' + u.email + '>');
  try { file.setSharing(DriveApp.Access.DOMAIN_WITH_LINK, DriveApp.Permission.VIEW); } catch (e) { /* kebijakan domain */ }
  const id = file.getId();
  return { name: name, mime: mime, size: bytes.length, id: id, url: file.getUrl(), thumb: 'https://drive.google.com/thumbnail?id=' + id + '&sz=w800' };
}

/* ------------------------------------------------ Dokumentasi → Google Drive */
/** Folder induk dokumentasi (KONFIG.FOLDER_DOKUMENTASI). */
function dcmRoot_() {
  try { return DriveApp.getFolderById(KONFIG.FOLDER_DOKUMENTASI); }
  catch (e) { throw new Error('Folder Drive dokumentasi tidak dapat diakses. Pastikan akun pemasang skrip memiliki akses EDIT ke folder ' + KONFIG.FOLDER_DOKUMENTASI + '.'); }
}
function subFolder_(parent, name) { const it = parent.getFoldersByName(name); return it.hasNext() ? it.next() : parent.createFolder(name); }
/** Folder per kegiatan: <induk>/<tahun>/<yyyy-MM-dd — Nama Kegiatan>. */
function dcmFolder_(meta) {
  meta = meta || {};
  const root = dcmRoot_();
  if (meta.folderId) {
    try {
      const f = DriveApp.getFolderById(String(meta.folderId));
      const ps = f.getParents();
      while (ps.hasNext()) { const p = ps.next(); const gp = p.getParents(); if (p.getId() === root.getId()) return f; while (gp.hasNext()) if (gp.next().getId() === root.getId()) return f; }
    } catch (e) { /* folder lama tidak ada — buat baru */ }
  }
  const date = /^\d{4}-\d{2}-\d{2}$/.test(String(meta.date || '')) ? String(meta.date) : Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd');
  const title = String(meta.title || 'Kegiatan tanpa judul').replace(/[\\/:*?"<>|#%]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 90);
  return subFolder_(subFolder_(root, date.slice(0, 4)), date + ' — ' + title);
}
/** Unggah foto/berkas dokumentasi ke folder kegiatan di Drive dokumentasi. */
function apiUploadDokumentasi(token, name, mime, b64, meta) {
  const u = me_(token);
  if (!isStaff_(u)) throw new Error('Akses ditolak.');
  const bytes = Utilities.base64Decode(b64);
  if (bytes.length > 20 * 1024 * 1024) throw new Error('Ukuran berkas maksimal 20 MB.');
  const folder = dcmFolder_(meta);
  const safe = String(name || 'foto').replace(/[^\w.\- ]+/g, '_').slice(0, 120);
  const file = folder.createFile(Utilities.newBlob(bytes, mime || 'application/octet-stream', safe));
  file.setDescription('Dokumentasi: ' + String((meta && meta.title) || '') + ' — diunggah oleh ' + u.name + ' <' + u.email + '>');
  try { file.setSharing(DriveApp.Access.DOMAIN_WITH_LINK, DriveApp.Permission.VIEW); } catch (e) { /* kebijakan domain / shared drive */ }
  const id = file.getId();
  return { name: name, mime: mime, size: bytes.length, id: id, url: file.getUrl(), thumb: 'https://drive.google.com/thumbnail?id=' + id + '&sz=w800',
    folderId: folder.getId(), folderUrl: folder.getUrl() };
}

/* ------------------------------------- Berita otomatis (AI pakar branding) */
const BERITA_SCHEMA = {
  type: 'object', additionalProperties: false,
  required: ['judul', 'subjudul', 'slug', 'lead', 'isi', 'kutipan', 'keterangan_foto', 'meta_deskripsi', 'kata_kunci', 'tagar', 'caption_medsos'],
  properties: {
    judul: { type: 'string', description: 'Judul berita, maks. 90 karakter, aktif dan menarik' },
    subjudul: { type: 'string', description: 'Satu kalimat pendukung judul' },
    slug: { type: 'string', description: 'slug URL huruf kecil dengan tanda hubung' },
    lead: { type: 'string', description: 'Paragraf teras (5W+1H), diawali kota dan tanggal' },
    isi: { type: 'array', items: { type: 'string' }, description: 'Paragraf tubuh berita setelah lead, berurutan' },
    kutipan: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['teks', 'sumber'], properties: { teks: { type: 'string' }, sumber: { type: 'string' } } }, description: 'Hanya kutipan yang ada di data' },
    keterangan_foto: { type: 'array', items: { type: 'string' }, description: 'Satu keterangan per foto, sesuai urutan foto' },
    meta_deskripsi: { type: 'string', description: 'Meta description SEO, 140-160 karakter' },
    kata_kunci: { type: 'array', items: { type: 'string' } },
    tagar: { type: 'array', items: { type: 'string' } },
    caption_medsos: { type: 'string', description: 'Caption Instagram/LinkedIn singkat' }
  }
};
const BERITA_SISTEM = [
  'Anda adalah pakar branding dan hubungan masyarakat perguruan tinggi yang menulis untuk website resmi Universitas Esa Unggul (UEU), Jakarta.',
  'Tugas Anda: mengolah data dokumentasi kegiatan Wakil Rektor Bidang Kemahasiswaan menjadi berita website yang memperkuat citra UEU sebagai kampus yang unggul, berintegritas, dan peduli pada pengembangan mahasiswa.',
  'Aturan penulisan:',
  '- Bahasa Indonesia baku sesuai EYD, gaya jurnalistik, kalimat aktif, jernih, dan hangat; hindari klise berlebihan dan bahasa promosi yang bombastis.',
  '- Struktur piramida terbalik: lead memuat 5W+1H dan diawali "Jakarta, <tanggal> —" (atau kota tempat kegiatan), lalu detail, dampak bagi mahasiswa, dan penutup yang menegaskan komitmen UEU.',
  '- Panjang tubuh berita 300–550 kata (4–7 paragraf).',
  '- Sebut jabatan dengan benar: "Wakil Rektor Bidang Kemahasiswaan Universitas Esa Unggul" diikuti nama yang diberikan.',
  '- JANGAN mengarang fakta, angka, nama, gelar, atau kutipan. Kutipan langsung hanya boleh diambil dari data "Kutipan". Bila tidak ada, kosongkan daftar kutipan dan tulis tanpa kutipan langsung.',
  '- Jangan mencantumkan nomor telepon atau email pribadi, kecuali kontak humas yang diberikan.',
  '- Keterangan foto: satu per foto sesuai urutan, deskriptif dan faktual; jika ada gambar, jelaskan apa yang tampak tanpa menebak identitas orang.',
  '- Isi semua kolom keluaran sesuai skema.'
].join('\n');

function beritaPrompt_(d, wrName) {
  const p = d.pub || {};
  const L = function (k, v) { return v ? k + ': ' + String(v).slice(0, 3000) + '\n' : ''; };
  return 'DATA KEGIATAN\n' +
    L('Nama kegiatan', d.title) + L('Tanggal', d.date) + L('Waktu', p.time) + L('Tempat', d.location) +
    L('Kategori', d.category) + L('Penyelenggara / unit', p.organizer) + L('Wakil Rektor Bidang Kemahasiswaan', wrName) +
    L('Narasumber / tokoh', p.speakers) + L('Peserta', d.participants) + L('Jumlah peserta', p.count) +
    L('Deskripsi kegiatan', d.summary) + L('Hasil, capaian & tindak lanjut', d.outcomes) +
    L('Kutipan', p.quote ? '"' + p.quote + '" — ' + (p.quoteBy || 'narasumber') : '') +
    L('Pesan kunci yang ingin ditonjolkan', p.keyMessages) + L('Sasaran pembaca', p.audience) +
    L('Nada tulisan', p.tone) + L('Kata kunci SEO', p.keywords) + L('Kontak humas', p.contact) +
    L('Jumlah foto terpilih', p.photoCount) +
    '\nTulis berita website berdasarkan data di atas.';
}

/** Membuat draf berita dengan Claude dari data dokumentasi (dcmId). */
function apiBuatBerita(token, dcmId) {
  const u = me_(token);
  if (!isStaff_(u)) throw new Error('Akses ditolak.');
  const key = PropertiesService.getScriptProperties().getProperty('ANTHROPIC_API_KEY');
  if (!key) throw new Error('Kunci AI belum dipasang. Tambahkan Script Property ANTHROPIC_API_KEY (lihat PANDUAN-PEMASANGAN.md).');
  const d = findById_('documentation', dcmId);
  if (!d) throw new Error('Dokumentasi tidak ditemukan.');
  const wr = readAll_('users').filter(function (x) { return x.role === 'warek'; })[0] || {};
  const photos = (d.photos || []).filter(function (p) { return p && typeof p === 'object' && p.pub; });
  d.pub = Object.assign({}, d.pub, { photoCount: photos.length });
  const content = [];
  photos.slice(0, 6).forEach(function (p) {          // foto terpilih dikirim agar keterangan foto akurat
    try {
      const blob = DriveApp.getFileById(p.id).getBlob();
      if (blob.getBytes().length < 4 * 1024 * 1024) content.push({ type: 'image', source: { type: 'base64', media_type: blob.getContentType() || 'image/jpeg', data: Utilities.base64Encode(blob.getBytes()) } });
    } catch (e) { /* lewati foto yang tidak terbaca */ }
  });
  content.push({ type: 'text', text: beritaPrompt_(d, wr.signName || KONFIG.WAREK_NAMA_TTD) });
  const body = {
    model: KONFIG.AI_MODEL, max_tokens: 16000,
    system: BERITA_SISTEM,
    output_config: { effort: KONFIG.AI_EFFORT || 'low', format: { type: 'json_schema', schema: BERITA_SCHEMA } },
    fallbacks: 'default',
    messages: [{ role: 'user', content: content }]
  };
  const res = UrlFetchApp.fetch('https://api.anthropic.com/v1/messages', {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    headers: { 'x-api-key': key, 'anthropic-version': '2026-10-21', 'anthropic-beta': 'server-side-fallback-2026-07-01' },
    payload: JSON.stringify(body)
  });
  const code = res.getResponseCode();
  let j = {};
  try { j = JSON.parse(res.getContentText()); } catch (e) { /* bukan JSON */ }
  if (code !== 200) throw new Error('Layanan AI menolak permintaan (' + code + '): ' + ((j.error && j.error.message) || 'coba lagi beberapa saat'));
  if (j.stop_reason === 'refusal') throw new Error('AI tidak dapat menulis berita dari data ini. Periksa kembali isi dokumentasi.');
  if (j.stop_reason === 'max_tokens') throw new Error('Jawaban AI terpotong. Persingkat deskripsi lalu coba lagi.');
  const txt = (j.content || []).filter(function (b) { return b.type === 'text'; }).map(function (b) { return b.text; }).join('');
  let out;
  try { out = JSON.parse(txt); } catch (e) { throw new Error('Jawaban AI tidak dapat dibaca. Silakan coba lagi.'); }
  return Object.assign(out, { engine: 'ai', model: j.model || KONFIG.AI_MODEL, generatedAt: new Date().toISOString(), generatedBy: u.name });
}

/* ------------------------------ Berkas pegangan tugas WR (draf sambutan + slide) */
const PEGANGAN_SCHEMA = {
  type: 'object', additionalProperties: false,
  required: ['ringkasan', 'tujuan', 'highlight', 'rundown', 'poin_kunci', 'penghormatan', 'sambutan', 'slides', 'antisipasi', 'checklist', 'perlu_konfirmasi'],
  properties: {
    ringkasan: { type: 'string', description: 'Ringkasan kegiatan 2-3 kalimat: apa, siapa, untuk apa' },
    tujuan: { type: 'string', description: 'Tujuan/hasil yang diharapkan dari kehadiran Wakil Rektor, 1-2 kalimat' },
    highlight: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['label', 'isi', 'penting'], properties: { label: { type: 'string' }, isi: { type: 'string' }, penting: { type: 'boolean' } } }, description: '4-8 informasi kunci (waktu tiba, tempat, peran, durasi bicara, pakaian, kontak/PIC, dsb.). penting=true untuk yang wajib diperhatikan' },
    rundown: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['waktu', 'kegiatan'], properties: { waktu: { type: 'string' }, kegiatan: { type: 'string' } } }, description: 'Perkiraan susunan acara dari sudut pandang WR; tandai yang perkiraan dengan "(perkiraan)"' },
    poin_kunci: { type: 'array', items: { type: 'string' }, description: '3-5 pesan kunci yang perlu disampaikan WR' },
    penghormatan: { type: 'array', items: { type: 'string' }, description: 'Urutan sapaan penghormatan pada pembukaan sambutan, dari yang paling dihormati' },
    sambutan: {
      type: 'object', additionalProperties: false, required: ['judul', 'durasi_menit', 'salam_pembuka', 'pembuka', 'isi', 'penutup', 'salam_penutup'],
      properties: {
        judul: { type: 'string' }, durasi_menit: { type: 'integer' },
        salam_pembuka: { type: 'string', description: 'Salam pembuka lintas agama yang lazim di UEU' },
        pembuka: { type: 'string', description: 'Paragraf pembuka: syukur, terima kasih, apresiasi' },
        isi: { type: 'array', items: { type: 'string' }, description: 'Paragraf inti sesuai peran (sambutan/materi/arahan)' },
        penutup: { type: 'string', description: 'Paragraf penutup; bila membuka acara, akhiri dengan kalimat pembukaan resmi' },
        salam_penutup: { type: 'string' }
      }
    },
    slides: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['judul', 'poin', 'catatan'], properties: { judul: { type: 'string' }, poin: { type: 'array', items: { type: 'string' } }, catatan: { type: 'string', description: 'Catatan pembicara' } } }, description: '5-8 slide isi (tanpa slide judul dan penutup), poin singkat maks. 12 kata' },
    antisipasi: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['pertanyaan', 'jawaban'], properties: { pertanyaan: { type: 'string' }, jawaban: { type: 'string' } } }, description: '2-4 pertanyaan yang mungkin muncul dan arah jawabannya' },
    checklist: { type: 'array', items: { type: 'string' }, description: 'Persiapan yang harus beres sebelum berangkat' },
    perlu_konfirmasi: { type: 'array', items: { type: 'string' }, description: 'Informasi yang belum ada di data dan perlu dikonfirmasi ke panitia' }
  }
};
const PEGANGAN_SISTEM = [
  'Anda adalah staf ahli protokol dan penulis pidato untuk Wakil Rektor Bidang Kemahasiswaan Universitas Esa Unggul (UEU), Jakarta.',
  'Tugas Anda: menyiapkan berkas pegangan (briefing) dan draf naskah yang siap dibacakan untuk satu kegiatan yang terjadwal.',
  'Aturan:',
  '- Bahasa Indonesia baku, hangat, berwibawa, dan inspiratif; sesuai budaya akademik dan nilai UEU (unggul, berintegritas, peduli pengembangan karakter mahasiswa).',
  '- Sesuaikan isi dengan PERAN WR: sambutan (singkat 5-7 menit, membuka acara bila diminta), pembicara/narasumber (materi terstruktur 15-30 menit), mengajar (pokok bahasan perkuliahan), juri (arahan dan kriteria), rapat (arahan pimpinan dan poin keputusan), menghadiri (sapaan singkat bila diminta).',
  '- JANGAN mengarang fakta (nama pejabat, angka, tanggal, tempat). Bila tidak ada di data, tulis penanda [isi: ...] di naskah dan masukkan ke perlu_konfirmasi.',
  '- Penghormatan memakai sebutan jabatan yang ada di data; tambahkan yang lazim (mis. "Bapak/Ibu pimpinan universitas", "para mahasiswa yang saya banggakan").',
  '- Slide ringkas dan visual: judul pendek, maksimal 4 poin per slide.',
  '- Isi semua kolom sesuai skema.'
].join('\n');

function peganganPrompt_(a, peran, wr) {
  const L = function (k, v) { return v ? k + ': ' + String(v).slice(0, 3000) + '\n' : ''; };
  const m = a.inboxId ? findById_('inbox', a.inboxId) : null;
  const r = a.requestId ? findById_('requests', a.requestId) : null;
  return 'DATA KEGIATAN\n' +
    L('Nama kegiatan', a.title) + L('Tanggal', a.date) + L('Waktu', (a.start || '') + (a.end ? '–' + a.end : '') + ' WIB') +
    L('Mode', a.mode) + L('Tempat', a.location) + L('Tautan daring', a.link) + L('Kategori', a.category) +
    L('PERAN WAKIL REKTOR', peran) + L('Peserta / pihak terkait', a.attendees) + L('PIC', a.pic) +
    L('Deskripsi', a.description) + L('Persiapan yang dicatat', (a.prep || []).map(function (x) { return x.text; }).join('; ')) +
    (m ? L('Email undangan — dari', (m.fromName || '') + ' <' + (m.from || '') + '>') + L('Email undangan — perihal', m.subject) + L('Email undangan — isi', m.body) : '') +
    (r ? L('Pengajuan — pemohon', r.applicant && (r.applicant.name + ', ' + (r.applicant.jabatan || r.applicant.role || '') + ' ' + (r.applicant.unit || ''))) + L('Pengajuan — keperluan', r.purpose) + L('Peran yang diminta', r.expectedRole) : '') +
    L('Nama Wakil Rektor', wr.signName || KONFIG.WAREK_NAMA_TTD || wr.name) + L('Jabatan', wr.jabatan || 'Wakil Rektor Bidang Kemahasiswaan') +
    '\nSusun berkas pegangan dan draf naskah untuk kegiatan di atas.';
}
/** Menyusun berkas pegangan + draf sambutan/slide dengan Claude untuk satu agenda. */
function apiSiapkanPegangan(token, agendaId, peran) {
  const u = me_(token);
  if (!isStaff_(u)) throw new Error('Akses ditolak.');
  const key = PropertiesService.getScriptProperties().getProperty('ANTHROPIC_API_KEY');
  if (!key) throw new Error('Kunci AI belum dipasang. Tambahkan Script Property ANTHROPIC_API_KEY (lihat PANDUAN-PEMASANGAN.md).');
  const a = findById_('agenda', agendaId);
  if (!a) throw new Error('Agenda tidak ditemukan.');
  const wr = readAll_('users').filter(function (x) { return x.role === 'warek'; })[0] || {};
  const body = {
    model: KONFIG.AI_MODEL, max_tokens: 16000, system: PEGANGAN_SISTEM,
    output_config: { effort: KONFIG.AI_EFFORT || 'low', format: { type: 'json_schema', schema: PEGANGAN_SCHEMA } },
    fallbacks: 'default',
    messages: [{ role: 'user', content: [{ type: 'text', text: peganganPrompt_(a, String(peran || '').slice(0, 80), wr) }] }]
  };
  const res = UrlFetchApp.fetch('https://api.anthropic.com/v1/messages', {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    headers: { 'x-api-key': key, 'anthropic-version': '2026-10-21', 'anthropic-beta': 'server-side-fallback-2026-07-01' },
    payload: JSON.stringify(body)
  });
  const code = res.getResponseCode();
  let j = {};
  try { j = JSON.parse(res.getContentText()); } catch (e) { /* bukan JSON */ }
  if (code !== 200) throw new Error('Layanan AI menolak permintaan (' + code + '): ' + ((j.error && j.error.message) || 'coba lagi beberapa saat'));
  if (j.stop_reason === 'refusal') throw new Error('AI tidak dapat menyusun berkas dari data ini.');
  if (j.stop_reason === 'max_tokens') throw new Error('Jawaban AI terpotong. Silakan coba lagi.');
  const txt = (j.content || []).filter(function (b) { return b.type === 'text'; }).map(function (b) { return b.text; }).join('');
  let out;
  try { out = JSON.parse(txt); } catch (e) { throw new Error('Jawaban AI tidak dapat dibaca. Silakan coba lagi.'); }
  const now = new Date().toISOString();
  const rec = Object.assign(out, { id: 'pgn_' + a.id, agendaId: a.id, peran: String(peran || ''), engine: 'ai', model: j.model || KONFIG.AI_MODEL, generatedAt: now, generatedBy: u.name, naskahEdit: '', createdAt: now, updatedAt: now });
  upsert_('pegangan', rec);
  return rec;
}

/** Simpan naskah berita (HTML siap tempel + PDF) ke folder kegiatan di Drive dokumentasi. */
function apiSimpanBerita(token, dcmId, html) {
  const u = me_(token);
  if (!isStaff_(u)) throw new Error('Akses ditolak.');
  if (String(html || '').length > 1500000) throw new Error('Naskah terlalu besar.');
  const d = findById_('documentation', dcmId);
  if (!d) throw new Error('Dokumentasi tidak ditemukan.');
  const folder = subFolder_(dcmFolder_({ folderId: d.driveFolderId, title: d.title, date: d.date }), 'Publikasi Website');
  const name = ('Berita — ' + ((d.news && d.news.judul) || d.title)).replace(/[\\/:*?"<>|#%]+/g, ' ').slice(0, 110);
  const doc = '<!DOCTYPE html><html lang="id"><head><meta charset="utf-8"><title>' + name.replace(/</g, '&lt;') + '</title></head><body>' + String(html) + '</body></html>';
  const fHtml = folder.createFile(Utilities.newBlob(doc, 'text/html', name + '.html'));
  const fPdf = folder.createFile(Utilities.newBlob(doc, 'text/html', name + '.html').getAs('application/pdf').setName(name + '.pdf'));
  [fHtml, fPdf].forEach(function (f) { try { f.setSharing(DriveApp.Access.DOMAIN_WITH_LINK, DriveApp.Permission.VIEW); } catch (e) { /* kebijakan domain */ } });
  return { folderUrl: folder.getUrl(), html: { id: fHtml.getId(), url: fHtml.getUrl() }, pdf: { id: fPdf.getId(), url: fPdf.getUrl() }, savedBy: u.name, savedAt: new Date().toISOString() };
}

/* ------------------------------------------- Tanda Tangan Elektronik (TTE) */
/** Wakil Rektor membubuhkan TTE (wajib konfirmasi kata sandi). */
function apiSignDoc(token, docId, passHash, docNo) {
  const u = me_(token);
  const delegasi = readSettings_().tteDelegate !== false;
  if (!(u.role === 'warek' || (u.role === 'admin' && delegasi))) throw new Error(u.role === 'admin' ? 'Wakil Rektor menonaktifkan pembubuhan TTE oleh admin.' : 'Tanda tangan elektronik hanya dapat dibubuhkan oleh Wakil Rektor.');
  const full = findById_('users', u.id);
  if (!full || !passHash || full.passHash !== passHash) throw new Error('Kata sandi salah. Tanda tangan dibatalkan.');
  const wr = u.role === 'warek' ? full : readAll_('users').filter(function (x) { return x.role === 'warek'; })[0];
  if (!wr) throw new Error('Akun Wakil Rektor belum ada.');
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  let d, sig;
  try {
    d = findById_('documents', docId);
    if (!d) throw new Error('Berkas tidak ditemukan.');
    if (d.status !== 'menunggu') throw new Error('Berkas ini tidak dalam status menunggu tanda tangan.');
    const files = [];
    (d.files || []).forEach(function (f) {
      if (!f.id) return;
      try { files.push({ name: f.name, hash: hex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, DriveApp.getFileById(f.id).getBlob().getBytes())) }); }
      catch (e) { /* berkas tidak dapat dibaca */ }
    });
    const now = new Date().toISOString();
    sig = {
      id: 'tte_' + Utilities.getUuid().slice(0, 12), code: newTteCode_(), docId: d.id, docTitle: d.title, docType: d.type || '', docFrom: d.from || '',
      docNo: String(docNo || '').slice(0, 80), signerName: wr.signName || KONFIG.WAREK_NAMA_TTD || wr.name, signerTitle: wr.jabatan || 'Wakil Rektor Bidang Kemahasiswaan', signerEmail: wr.email,
      actorName: full.name, actorRole: full.role, actorEmail: full.email,
      signedAt: now, files: files, status: 'valid', createdAt: now, updatedAt: now
    };
    sig.seal = tteSeal_(sig);
    sig.signType = ['qr', 'ttd', 'cap', 'paraf', 'ttdcap'].indexOf(d.signType) >= 0 ? d.signType : 'qr';   // jenis tanda tangan (di luar segel)
    Object.assign(d, { status: 'ditandatangani', signedAt: now, signedBy: full.role === 'admin' ? full.name + ' (a.n. ' + sig.signerName + ')' : sig.signerName, tteId: sig.id, tteCode: sig.code, docNo: sig.docNo, updatedAt: now });
  } finally { lock.releaseLock(); }
  upsert_('signatures', sig);
  upsert_('documents', d);
  return { doc: d, sig: sig };
}
/** Halaman verifikasi publik (tanpa login). Hanya data yang perlu untuk memeriksa keabsahan. */
function apiVerifyTte(code) {
  code = String(code || '').trim().toUpperCase();
  if (!/^UEU-TTE-[A-Z0-9-]{4,30}$/.test(code)) return { found: false };
  const s = readAll_('signatures').filter(function (x) { return x.code === code; })[0];
  if (!s) return { found: false };
  return {
    found: true, sealOk: s.seal === tteSeal_(s), status: s.status, code: s.code, docTitle: s.docTitle, docType: s.docType, docFrom: s.docFrom,
    docNo: s.docNo, signerName: s.signerName, signerTitle: s.signerTitle, signedAt: s.signedAt, files: s.files || [],
    revokedAt: s.revokedAt || '', revokeReason: s.revokeReason || '',
    actorName: s.actorRole === 'admin' ? s.actorName : '', actorRole: s.actorRole || 'warek'
  };
}
/** Cabut TTE (WR atau admin). Kode tetap tercatat dengan status DICABUT. */
function apiRevokeTte(token, id, reason) {
  const u = me_(token);
  if (!isStaff_(u)) throw new Error('Akses ditolak.');
  if (!String(reason || '').trim()) throw new Error('Alasan pencabutan wajib diisi.');
  const s = findById_('signatures', id);
  if (!s) throw new Error('Data TTE tidak ditemukan.');
  if (s.status === 'dicabut') return s;
  Object.assign(s, { status: 'dicabut', revokedAt: new Date().toISOString(), revokedBy: u.name, revokeReason: String(reason).slice(0, 300), updatedAt: new Date().toISOString() });
  upsert_('signatures', s);
  return s;
}
// Harus identik dengan ttePayload() di index.html
function ttePayload_(s) {
  return [s.code, s.docId, s.docTitle, s.docNo || '', s.signerName, s.signerTitle, s.signedAt, (s.files || []).map(function (f) { return f.hash; }).join(','), s.actorName || ''].join('|');
}
function tteSeal_(s) {
  const props = PropertiesService.getScriptProperties();
  let key = props.getProperty('TTE_SECRET');
  if (!key) { key = Utilities.getUuid() + Utilities.getUuid(); props.setProperty('TTE_SECRET', key); }
  return hex_(Utilities.computeHmacSha256Signature(ttePayload_(s), key));
}
function newTteCode_() {
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const used = {}; readAll_('signatures').forEach(function (x) { used[x.code] = true; });
  let code;
  do {
    const h = Utilities.getUuid().replace(/-/g, '');
    let r = ''; for (let i = 0; i < 8; i++) r += A[parseInt(h.substr(i * 2, 2), 16) % 32];
    code = 'UEU-TTE-' + Utilities.formatDate(new Date(), TZ, 'yyyy') + '-' + r;
  } while (used[code]);
  return code;
}
function hex_(bytes) { return bytes.map(function (b) { return ('0' + (b & 0xff).toString(16)).slice(-2); }).join(''); }

/** Simpan Lembar Pengesahan (HTML → PDF) ke Drive; dipakai sebagai lampiran balasan email. */
function apiSavePdf(token, name, html) {
  const u = me_(token);
  if (!isStaff_(u)) throw new Error('Akses ditolak.');
  if (String(html || '').length > 2000000) throw new Error('Dokumen terlalu besar.');
  const safe = String(name || 'Dokumen').replace(/[^\w.\- ]+/g, '_').slice(0, 120);
  const pdf = Utilities.newBlob(String(html), 'text/html', safe + '.html').getAs('application/pdf').setName(safe + '.pdf');
  const root = DriveApp.getFolderById(PropertiesService.getScriptProperties().getProperty('FOLDER_ID'));
  const it = root.getFoldersByName('Lembar Pengesahan TTE');
  const folder = it.hasNext() ? it.next() : root.createFolder('Lembar Pengesahan TTE');
  const file = folder.createFile(pdf);
  try { file.setSharing(DriveApp.Access.DOMAIN_WITH_LINK, DriveApp.Permission.VIEW); } catch (e) { /* kebijakan domain */ }
  return { id: file.getId(), name: safe + '.pdf', url: file.getUrl() };
}
/** Kirim email (dan undangan Google Calendar bila msg.calendar diisi). */
function apiNotify(token, msg) {
  const u = me_(token);
  msg = msg || {};
  if (!emailOk_(msg.to)) throw new Error('Alamat email penerima tidak valid.');
  if (!isStaff_(u)) {
    // Pemohon hanya boleh mengirim tanda terima ke email sendiri, tanpa kalender
    if (String(msg.to).toLowerCase() !== String(u.email).toLowerCase() || msg.calendar) throw new Error('Akses ditolak.');
  }
  const opt = { to: msg.to, subject: String(msg.subject || '').slice(0, 250), htmlBody: msg.html || '', name: KONFIG.NAMA_PENGIRIM };
  if (KONFIG.REPLY_TO) opt.replyTo = KONFIG.REPLY_TO;
  MailApp.sendEmail(opt);
  let eventId = '';
  if (msg.calendar && isStaff_(u)) eventId = upsertEvent_(msg.calendar);
  const rec = {
    id: 'mail_' + Utilities.getUuid().slice(0, 12), to: msg.to, subject: opt.subject, html: String(msg.html || '').slice(0, 40000),
    at: new Date().toISOString(), mode: 'terkirim', relatedId: msg.relatedId || '', eventId: eventId,
    calendar: msg.calendar ? { title: msg.calendar.title, start: msg.calendar.start, end: msg.calendar.end, guests: msg.calendar.guests || [] } : null
  };
  upsert_('outbox', rec);
  return rec;
}

/* ------------------------------------- Berkas bertanda tangan → pemohon */
/** Ambil isi berkas Drive (base64) untuk diunduh/dicetak. Pemohon hanya berkas bertanda tangan miliknya. */
function apiAmbilBerkas(token, fileId) {
  const u = me_(token);
  fileId = String(fileId || '');
  if (!fileId) throw new Error('Berkas tidak valid.');
  if (!isStaff_(u)) {
    const boleh = readAll_('requests').some(function (r) {
      return r.userId === u.id && (r.signedFiles || []).some(function (g) { return (g.files || []).some(function (f) { return f.id === fileId; }); });
    });
    if (!boleh) throw new Error('Akses ditolak.');
  }
  const file = DriveApp.getFileById(fileId);
  if (file.getSize() > 15 * 1024 * 1024) throw new Error('Berkas terlalu besar untuk diunduh dari aplikasi (maks. 15 MB).');
  const blob = file.getBlob();
  return { name: file.getName(), mime: blob.getContentType() || 'application/octet-stream', b64: Utilities.base64Encode(blob.getBytes()) };
}
/** Kirim berkas bertanda tangan ke email pemohon, catat di pengajuan & arsip, tandai selesai. */
function apiKirimBerkasTtd(token, docId) {
  const u = me_(token);
  if (!isStaff_(u)) throw new Error('Akses ditolak.');
  const d = findById_('documents', docId);
  if (!d) throw new Error('Berkas tidak ditemukan.');
  if (d.status !== 'ditandatangani') throw new Error('Berkas belum ditandatangani.');
  const r = d.requestId ? findById_('requests', d.requestId) : null;
  if (!r) throw new Error('Berkas ini tidak terkait pengajuan pemohon.');
  const to = String((r.applicant && r.applicant.email) || '').trim();
  if (!emailOk_(to)) throw new Error('Email pemohon tidak valid.');
  const files = (d.signedFiles || []).filter(function (f) { return f && f.id; });
  if (!files.length) throw new Error('Belum ada berkas bertanda tangan untuk dikirim.');
  const blobs = [];
  let total = 0;
  files.forEach(function (f) {
    const b = DriveApp.getFileById(f.id).getBlob();
    total += b.getBytes().length;
    blobs.push(b.setName(f.name || b.getName()));
  });
  if (total > 20 * 1024 * 1024) throw new Error('Total lampiran melebihi 20 MB.');
  const sig = d.tteId ? findById_('signatures', d.tteId) : null;
  const code = (sig && sig.code) || d.tteCode || '';
  const nama = (r.applicant && r.applicant.name) || 'Bapak/Ibu';
  const subject = '[Selesai] Berkas telah ditandatangani — ' + String(d.title || '').slice(0, 180);
  const html = '<div style="font-family:Arial,sans-serif;font-size:14px;color:#222;line-height:1.6">' +
    '<p>Yth. ' + esc_(nama) + ',</p>' +
    '<p>Berkas yang Anda ajukan telah <b>ditandatangani</b> oleh Wakil Rektor Bidang Kemahasiswaan Universitas Esa Unggul.</p>' +
    '<table style="border-collapse:collapse;font-size:14px">' +
    '<tr><td style="padding:2px 12px 2px 0;color:#666">Perihal</td><td><b>' + esc_(d.title || '-') + '</b></td></tr>' +
    (d.docNo ? '<tr><td style="padding:2px 12px 2px 0;color:#666">Nomor</td><td>' + esc_(d.docNo) + '</td></tr>' : '') +
    (code ? '<tr><td style="padding:2px 12px 2px 0;color:#666">Kode TTE</td><td>' + esc_(code) + '</td></tr>' : '') +
    '<tr><td style="padding:2px 12px 2px 0;color:#666">Tanggal</td><td>' + esc_(Utilities.formatDate(new Date(d.signedAt || new Date()), TZ, 'dd MMMM yyyy, HH:mm')) + ' WIB</td></tr>' +
    '</table>' +
    '<p>Berkas bertanda tangan terlampir pada email ini (' + blobs.length + ' berkas). Berkas juga dapat diunduh atau dicetak melalui menu <b>Pengajuan Saya</b> di aplikasi.</p>' +
    (code ? '<p style="color:#666;font-size:12px">Keabsahan tanda tangan dapat diperiksa dengan kode di atas melalui menu Verifikasi TTE pada aplikasi.</p>' : '') +
    '<p>Salam,<br>' + esc_(KONFIG.NAMA_PENGIRIM) + '</p></div>';
  const opt = { to: to, subject: subject, htmlBody: html, name: KONFIG.NAMA_PENGIRIM, attachments: blobs };
  if (KONFIG.REPLY_TO) opt.replyTo = KONFIG.REPLY_TO;
  MailApp.sendEmail(opt);
  const now = new Date().toISOString();
  const rec = { id: 'mail_' + Utilities.getUuid().slice(0, 12), to: to, subject: subject, html: html.slice(0, 40000), at: now, mode: 'terkirim', relatedId: r.id, eventId: '', calendar: null, attachments: files.map(function (f) { return f.name; }) };
  upsert_('outbox', rec);
  const ringkas = files.map(function (f) { return { id: f.id, name: f.name, mime: f.mime || '', size: f.size || 0 }; });
  r.signedFiles = (r.signedFiles || []).filter(function (x) { return x.docId !== d.id; })
    .concat([{ docId: d.id, docTitle: d.title, code: code, signedAt: d.signedAt || now, files: ringkas }]);
  r.history = r.history || [];
  const masihMenunggu = readAll_('documents').some(function (x) { return x.requestId === r.id && x.id !== d.id && x.status === 'menunggu'; });
  if (!r.needMeeting && r.status === 'disetujui' && !masihMenunggu) {
    r.status = 'selesai';
    r.history.push({ at: now, by: u.name, action: 'Berkas selesai ditandatangani & dikirim', note: '' });
  } else {
    r.history.push({ at: now, by: u.name, action: 'Berkas bertanda tangan dikirim ke email pemohon', note: d.title || '' });
  }
  r.updatedAt = now;
  upsert_('requests', r);
  if (r.userId) upsert_('notifications', { id: 'ntf_' + Utilities.getUuid().slice(0, 12), userId: r.userId, text: 'Berkas "' + String(d.title || '').slice(0, 120) + '" telah ditandatangani dan dikirim ke email Anda. Unduh di menu Pengajuan Saya.', ref: r.id, at: now, read: false });
  d.sentAt = now; d.sentTo = to; d.updatedAt = now;
  upsert_('documents', d);
  return { request: r, doc: d, outbox: rec };
}

function apiCalendar(token, op, payload) {
  const u = me_(token);
  if (!isStaff_(u)) throw new Error('Akses ditolak.');
  if (op === 'delete') {
    const ev = payload && payload.eventId ? calendar_().getEventById(payload.eventId) : null;
    if (ev) ev.deleteEvent();
    return { eventId: '' };
  }
  return { eventId: upsertEvent_(payload) };
}

/* ------------------------------------------------------ Google Calendar */
function calendar_() {
  const cal = KONFIG.CALENDAR_ID ? CalendarApp.getCalendarById(KONFIG.CALENDAR_ID) : CalendarApp.getDefaultCalendar();
  if (!cal) throw new Error('Kalender tidak ditemukan. Periksa KONFIG.CALENDAR_ID.');
  return cal;
}
function upsertEvent_(c) {
  const cal = calendar_();
  const start = new Date(c.start), end = new Date(c.end);
  if (isNaN(start) || isNaN(end)) throw new Error('Waktu acara tidak valid.');
  const guests = (c.guests || []).filter(emailOk_);
  let ev = c.eventId ? cal.getEventById(c.eventId) : null;
  // Undangan dari pihak lain (bukan milik WR): cukup jawab "Hadir", jangan buat acara ganda
  if (ev && !ev.isOwnedByMe()) { try { ev.setMyStatus(CalendarApp.GuestStatus.YES); } catch (e) {} return ev.getId(); }
  if (ev) {
    ev.setTitle(c.title); ev.setTime(start, end); ev.setLocation(c.location || ''); ev.setDescription(c.description || '');
    const existing = ev.getGuestList().map(function (g) { return g.getEmail().toLowerCase(); });
    guests.forEach(function (g) { if (existing.indexOf(g.toLowerCase()) < 0) ev.addGuest(g); });
  } else {
    ev = cal.createEvent(c.title, start, end, { description: c.description || '', location: c.location || '', guests: guests.join(','), sendInvites: true });
  }
  try { ev.addPopupReminder(60); ev.addEmailReminder(24 * 60); } catch (e) {}
  return ev.getId();
}

/* ------------------------------------- Sinkron Google Calendar → agenda */
/** Dipanggil otomatis tiap 15 menit (dipasang oleh aktifkanSistem). Boleh dijalankan manual. */
function sinkronKalender() {
  const cache = CacheService.getScriptCache();
  if (cache.get('sinkron_kal')) return { baru: 0, diubah: 0, batal: 0, undangan: 0, dilewati: true };
  cache.put('sinkron_kal', '1', 300);
  try {
    const h = sinkronKalender_();
    Logger.log('Sinkron kalender: ' + h.baru + ' agenda baru, ' + h.diubah + ' diperbarui, ' + h.batal + ' dibatalkan, ' + h.undangan + ' undangan perlu validasi.');
    return h;
  } finally { cache.remove('sinkron_kal'); }
}
function sinkronKalender_() {
  const cal = calendar_();
  const G = CalendarApp.GuestStatus;
  const sekarang = new Date();
  const mulai = new Date(sekarang.getTime() - KONFIG.SINKRON_HARI_LALU * 864e5);
  const akhir = new Date(sekarang.getTime() + KONFIG.SINKRON_HARI_DEPAN * 864e5);
  const events = cal.getEvents(mulai, akhir);
  const now = sekarang.toISOString();
  const agenda = readAll_('agenda'), inbox = readAll_('inbox');
  const byKey = {}, byId = {}, inbCal = {};
  agenda.forEach(function (a) { if (a.calendarKey) byKey[a.calendarKey] = a; if (a.calendarEventId) byId[a.calendarEventId] = a; });
  inbox.forEach(function (m) { if (m.calendarEventId) inbCal[m.calendarEventId] = m; });
  const hasil = { baru: 0, diubah: 0, batal: 0, undangan: 0 };
  const dilihat = {}, baruAgenda = [], baruInbox = [];

  events.forEach(function (ev) {
    try {
      if (ev.isAllDayEvent()) return;                       // libur, ulang tahun, dsb.
      const id = ev.getId(), rec = ev.isRecurringEvent();
      const tgl = Utilities.formatDate(ev.getStartTime(), TZ, 'yyyy-MM-dd');
      const key = 'cal_' + id + (rec ? '_' + tgl : '');
      dilihat[key] = true;
      const ada = byKey[key] || (!rec ? byId[id] : null);
      if (ada && ada.source !== 'kalender') return;         // dibuat dari dashboard / hasil validasi undangan
      let status = null; try { status = ev.getMyStatus(); } catch (e) {}
      const d = kalenderKeAgenda_(ev, tgl);

      if (status === G.INVITED) {                           // belum dijawab → masuk "Perlu Validasi"
        if (ada || inbCal[id] || ev.getEndTime() < sekarang) return;
        const it = {
          id: 'inb_cal_' + String(id).replace(/[^A-Za-z0-9]/g, '').slice(0, 60), messageId: '', threadId: '',
          from: d.penyelenggara, fromName: d.penyelenggara || 'Google Calendar', subject: d.title,
          receivedAt: (ev.getDateCreated() || sekarang).toISOString(), body: d.description.slice(0, 3000), kind: 'undangan',
          detected: { title: d.title, date: d.date, start: d.start, end: d.end, location: d.location, link: d.link, category: d.category },
          source: 'kalender', confidence: 'tinggi', attachments: [], status: 'baru', calendarEventId: id, createdAt: now, updatedAt: now
        };
        baruInbox.push(it); inbCal[id] = it; hasil.undangan++;
        return;
      }
      if (status === G.NO) {                                // ditolak di Google Calendar
        if (ada && ada.status === 'terjadwal') { ada.status = 'dibatalkan'; ada.cancelNote = 'Ditolak di Google Calendar'; ada.updatedAt = now; upsert_('agenda', ada); hasil.batal++; }
        return;
      }
      delete d.penyelenggara;
      if (ada) {
        const beda = ['title', 'date', 'start', 'end', 'location', 'link'].some(function (k) { return String(ada[k] || '') !== String(d[k] || ''); });
        if (beda) {
          ['title', 'date', 'start', 'end', 'location', 'link', 'mode'].forEach(function (k) { ada[k] = d[k]; });
          if (ada.status === 'dibatalkan' && ada.cancelNote) { ada.status = 'terjadwal'; delete ada.cancelNote; }
          ada.updatedAt = now; upsert_('agenda', ada); hasil.diubah++;
        }
        return;
      }
      const a = Object.assign({
        id: 'agd_' + Utilities.getUuid().replace(/-/g, '').slice(0, 12), status: 'terjadwal', priority: 'normal', prep: [],
        pic: 'Wakil Rektor', source: 'kalender', calendarKey: key, createdAt: now, updatedAt: now
      }, d, rec ? { calendarSeriesId: id } : { calendarEventId: id });
      // undangan yang sudah dijawab "Hadir" langsung di Google Calendar → tandai sudah divalidasi
      const m = inbCal[id];
      if (m && m.status === 'baru') { a.source = 'email'; a.inboxId = m.id; m.status = 'diterima'; m.agendaId = a.id; m.decidedBy = 'Google Calendar'; m.decidedAt = now; m.updatedAt = now; if (m.createdAt !== now) upsert_('inbox', m); }
      baruAgenda.push(a); hasil.baru++;
    } catch (e) { console.error('Sinkron kalender: gagal membaca acara — ' + e); }
  });

  // Acara yang dihapus dari Google Calendar → agenda dibatalkan
  const hariIni = todayStr_(), batasAkhir = Utilities.formatDate(akhir, TZ, 'yyyy-MM-dd');
  agenda.forEach(function (a) {
    if (a.source !== 'kalender' || a.status !== 'terjadwal' || !a.calendarKey || dilihat[a.calendarKey]) return;
    if (a.date < hariIni || a.date > batasAkhir) return;
    a.status = 'dibatalkan'; a.cancelNote = 'Dihapus dari Google Calendar'; a.updatedAt = now; upsert_('agenda', a); hasil.batal++;
  });
  tambahBanyak_('agenda', baruAgenda);
  tambahBanyak_('inbox', baruInbox);
  return hasil;
}
function tambahBanyak_(col, items) {
  if (!items.length) return;
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const sh = sheet_(col), t = new Date();
    sh.getRange(sh.getLastRow() + 1, 1, items.length, 3).setValues(items.map(function (it) { return [it.id, JSON.stringify(it).slice(0, 49000), t]; }));
  } finally { lock.releaseLock(); }
}
function kalenderKeAgenda_(ev, tgl) {
  const jam = function (d) { return Utilities.formatDate(d, TZ, 'HH:mm'); };
  const st = ev.getStartTime(), en = ev.getEndTime();
  const lok = String(ev.getLocation() || '').trim();
  const desk = String(ev.getDescription() || '').replace(/<br\s*\/?>/gi, '\n').replace(/<\/p>/gi, '\n').replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\n{3,}/g, '\n\n').trim();
  const cocok = /https?:\/\/[^\s<>"']*(meet\.google\.com|zoom\.us|teams\.microsoft\.com|teams\.live\.com|webex\.com)[^\s<>"']*/i.exec(lok + '\n' + desk);
  const link = cocok ? cocok[0] : '';
  const lokasiUrl = /^https?:/i.test(lok);
  let tamu = []; try { tamu = ev.getGuestList().map(function (g) { return g.getName() || g.getEmail(); }); } catch (e) {}
  let peny = ''; try { peny = String((ev.getCreators() || [])[0] || ''); } catch (e) {}
  const judul = String(ev.getTitle() || '(tanpa judul)').slice(0, 250);
  return {
    title: judul, category: kategoriKalender_(judul + ' ' + desk), date: tgl, start: jam(st),
    end: Utilities.formatDate(en, TZ, 'yyyy-MM-dd') === tgl ? jam(en) : '23:59',
    mode: link ? (lok && !lokasiUrl ? 'Hybrid' : 'Daring') : 'Luring',
    location: (lokasiUrl ? '' : lok.slice(0, 300)) || (link ? 'Daring' : ''), link: link,
    attendees: tamu.slice(0, 30).join(', '), description: desk.slice(0, 1500), penyelenggara: peny
  };
}
function kategoriKalender_(teks) {
  const t = String(teks || '').toLowerCase();
  if (/rapat pimpinan|rapim/.test(t)) return 'rapim';
  if (/audiensi|silaturahmi|kunjungan|courtesy/.test(t)) return 'audiensi';
  if (/bimbingan|konsultasi|mentoring/.test(t)) return 'bimbingan';
  if (/narasumber|sambutan|seminar|webinar|workshop|pelantikan|wisuda|lomba|festival|upacara|pembukaan|undangan/.test(t)) return 'undangan';
  if (/rapat|meeting|koordinasi|pertemuan|diskusi/.test(t)) return 'rapat';
  return 'lainnya';
}

/** Spesimen tanda tangan / cap / paraf Wakil Rektor (gambar PNG kecil). Hanya WR yang dapat mengubah. */
function apiSimpanSpesimen(token, jenis, img) {
  const u = me_(token);
  if (u.role !== 'warek') throw new Error('Hanya Wakil Rektor yang dapat mengubah spesimen tanda tangan.');
  if (['ttd', 'cap', 'paraf'].indexOf(jenis) < 0) throw new Error('Jenis spesimen tidak dikenal.');
  img = String(img || '');
  if (img && !(img.length <= 46000 && /^data:image\/png;base64,[A-Za-z0-9+\/=]+$/.test(img))) throw new Error('Gambar spesimen tidak valid atau terlalu besar.');
  upsert_('settings', { id: 'spesimen_' + jenis, img: img, updatedAt: new Date().toISOString(), by: u.email });
  return true;
}

/** Abaikan banyak undangan sekaligus (satu kali tulis ke sheet). */
function apiAbaikanBanyak(token, ids, note) {
  const u = me_(token);
  if (!isStaff_(u)) throw new Error('Akses ditolak.');
  const set = {}; (ids || []).forEach(function (id) { set[String(id)] = true; });
  const lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    const sh = sheet_('inbox'), last = sh.getLastRow(); if (last < 2) return 0;
    const rg = sh.getRange(2, 1, last - 1, 3), rows = rg.getValues(), now = new Date(), iso = now.toISOString();
    let n = 0;
    rows.forEach(function (r) {
      if (!set[r[0]]) return;
      let m; try { m = JSON.parse(r[1]); } catch (e) { return; }
      if (!m || m.status !== 'baru') return;
      Object.assign(m, { status: 'diabaikan', note: String(note || '').slice(0, 300), decidedBy: u.name, decidedAt: iso, updatedAt: iso });
      r[1] = JSON.stringify(m); r[2] = now; n++;
    });
    if (n) rg.setValues(rows);
    return n;
  } finally { lock.releaseLock(); }
}

/** Tombol "Periksa email & kalender sekarang" di dashboard. */
function apiSinkronSekarang(token) {
  const u = me_(token);
  if (!isUtama_(u)) throw new Error('Akses ditolak.');
  const out = { kalender: null, email: null, catatan: [] };
  try { out.kalender = sinkronKalender(); } catch (e) { out.catatan.push('Kalender: ' + e.message); }
  try { if (typeof pindaiEmailUndangan === 'function') out.email = pindaiEmailUndangan().length; else out.catatan.push('Pemindai email belum terpasang.'); }
  catch (e) { out.catatan.push('Email: ' + e.message); }
  return out;
}

/* ---------------------------------------------- Aktifkan sistem (sekali) */
/**
 * JALANKAN SEKALI dari editor Apps Script (pilih fungsi ini ▸ Run ▸ izinkan akses).
 *  1. Akun mury@esaunggul.ac.id menjadi Wakil Rektor sekaligus admin utama (sandi tetap).
 *  2. Pasang jadwal otomatis: pindai email undangan (5 menit), sinkron kalender (15 menit),
 *     ringkasan agenda harian (06.00 WIB).
 *  3. Jalankan sinkron kalender dan pindai email 30 hari terakhir sekarang juga.
 * Aman dijalankan ulang.
 */
function aktifkanSistem() {
  migrasiAkunUtama_();
  const pasang = function (fn, buat) {
    ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === fn) ScriptApp.deleteTrigger(t); });
    buat(ScriptApp.newTrigger(fn).timeBased());
  };
  pasang('sinkronKalender', function (b) { b.everyMinutes(15).create(); });
  pasang('kirimPengingatHarian', function (b) { b.everyDays(1).atHour(6).inTimezone(TZ).create(); });
  const adaPemindai = typeof pindaiEmailUndangan === 'function';
  if (adaPemindai) pasang('pindaiEmailUndangan', function (b) { b.everyMinutes(5).create(); });
  Logger.log('Jadwal otomatis terpasang: sinkron kalender (15 menit), pengingat harian (06.00)' + (adaPemindai ? ', pindai email (5 menit).' : '. PERINGATAN: file "Pemindai email" tidak ditemukan.'));
  try { sinkronKalender(); } catch (e) { Logger.log('Sinkron kalender gagal: ' + e.message); }
  if (adaPemindai) {
    try { const n = pe_jalankan_(false, 30, 100); Logger.log('Pindai email 30 hari terakhir: ' + n.length + ' undangan/permintaan TTD masuk ke "Perlu Validasi".'); }
    catch (e) { Logger.log('Pindai email gagal: ' + e.message); }
  }
  Logger.log('SELESAI. Buka dashboard dan masuk dengan ' + KONFIG.WAREK_EMAIL + '.');
}
function migrasiAkunUtama_() {
  const email = String(KONFIG.WAREK_EMAIL || '').trim().toLowerCase();
  if (!emailOk_(email)) throw new Error('Isi KONFIG.WAREK_EMAIL.');
  const users = readAll_('users');
  const sama = users.filter(function (u) { return String(u.email).toLowerCase() === email; });
  let wr = users.filter(function (u) { return u.role === 'warek'; })[0];
  const profil = { unit: 'Rektorat Universitas Esa Unggul', jabatan: 'Wakil Rektor Bidang Kemahasiswaan' };
  if (!wr) {
    wr = sama[0];
    if (wr) Object.assign(wr, profil, { role: 'warek', name: KONFIG.WAREK_NAMA, greet: KONFIG.WAREK_SAPAAN, signName: KONFIG.WAREK_NAMA_TTD });
    else wr = Object.assign({ id: 'usr_' + Utilities.getUuid().slice(0, 12), phone: '', identityNo: '', createdAt: new Date().toISOString(), passHash: '' },
      profil, { role: 'warek', email: email, name: KONFIG.WAREK_NAMA, greet: KONFIG.WAREK_SAPAAN, signName: KONFIG.WAREK_NAMA_TTD });
  } else if (String(wr.email).toLowerCase() !== email) {
    const lama = wr.email;
    const lain = sama.filter(function (u) { return u.id !== wr.id; })[0];
    wr.email = email;
    wr.passHash = lain ? lain.passHash : '';               // sandi terikat ke email: pakai sandi akun mury@ yang sudah ada
    Logger.log('Akun Wakil Rektor dipindah dari ' + lama + ' ke ' + email + '.');
  }
  sama.forEach(function (u) { if (u.id !== wr.id) { delete_('users', u.id); Logger.log('Akun ganda "' + u.name + '" (' + email + ') digabung ke akun Wakil Rektor.'); } });
  wr.active = true; wr.updatedAt = new Date().toISOString();
  upsert_('users', wr);
  const st = readSettings_(); st.warekEmail = email; if (!st.warekName) st.warekName = KONFIG.WAREK_NAMA; saveSettings_(st);
  Logger.log(email + ' sekarang Wakil Rektor sekaligus admin utama.' + (wr.passHash ? ' Kata sandi tetap seperti sebelumnya.' : ' Atur kata sandi lewat "Lupa kata sandi?" di halaman masuk.'));
}

/* ------------------------------------------- Pengingat harian (opsional) */
/** Jalankan sekali untuk memasang pengingat otomatis setiap pagi pukul 06.00 WIB. */
function pasangPengingat() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'kirimPengingatHarian') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('kirimPengingatHarian').timeBased().everyDays(1).atHour(6).inTimezone(TZ).create();
  Logger.log('Pengingat harian dipasang (06.00 WIB).');
}
/** Ringkasan agenda hari ini untuk WR + pengingat H-1 untuk pemohon. */
function kirimPengingatHarian() {
  const st = readSettings_();
  const today = todayStr_();
  const tomorrow = Utilities.formatDate(new Date(Date.now() + 864e5), TZ, 'yyyy-MM-dd');
  const agenda = readAll_('agenda').filter(function (a) { return a.status === 'terjadwal'; });
  const todays = agenda.filter(function (a) { return a.date === today; }).sort(function (a, b) { return a.start.localeCompare(b.start); });
  const docs = readAll_('documents').filter(function (d) { return d.status === 'menunggu'; });
  const tugas = tugasPengingat_(today);
  if (st.warekEmail && (todays.length || docs.length || tugas.length)) {
    const rows = todays.map(function (a) {
      return '<tr><td style="padding:8px 12px;border-bottom:1px solid #EEF2F6;font-weight:bold;white-space:nowrap">' + a.start + '–' + a.end + '</td><td style="padding:8px 12px;border-bottom:1px solid #EEF2F6"><b>' + esc_(a.title) + '</b><br><span style="color:#64748B">' + esc_(a.location || a.mode) + '</span></td></tr>';
    }).join('');
    MailApp.sendEmail({
      to: st.warekEmail, name: KONFIG.NAMA_PENGIRIM,
      subject: 'Agenda hari ini — ' + Utilities.formatDate(new Date(), TZ, 'dd/MM/yyyy') + ' (' + todays.length + ' kegiatan' + (tugas.length ? ', ' + tugas.length + ' tugas perlu ditindaklanjuti' : '') + ')',
      htmlBody: '<div style="font-family:Arial,sans-serif;color:#15202B;max-width:600px"><div style="height:5px;background:#0876B9"></div><h2 style="color:#0876B9">Agenda Hari Ini</h2>' +
        (todays.length ? '<table style="border-collapse:collapse;width:100%;font-size:14px">' + rows + '</table>' : '<p>Tidak ada agenda terjadwal.</p>') +
        tugasHtml_(tugas, today) + '<p style="margin-top:18px"><b>' + docs.length + '</b> berkas menunggu tanda tangan.</p><p style="color:#64748B;font-size:12px">Sistem Agenda WR Kemahasiswaan — Universitas Esa Unggul</p></div>'
    });
  }
  const reqs = readAll_('requests');
  agenda.filter(function (a) { return a.date === tomorrow && a.requestId; }).forEach(function (a) {
    const r = reqs.filter(function (x) { return x.id === a.requestId; })[0];
    if (!r || !emailOk_(r.applicant.email)) return;
    MailApp.sendEmail({
      to: r.applicant.email, name: KONFIG.NAMA_PENGIRIM, subject: '[Pengingat] Besok: ' + a.title,
      htmlBody: '<div style="font-family:Arial,sans-serif;color:#15202B;max-width:600px"><div style="height:5px;background:#EF592F"></div><h2 style="color:#0876B9">Pengingat Jadwal Besok</h2><p>Yth. ' + esc_(r.applicant.name) + ', berikut pengingat jadwal pertemuan Anda dengan Wakil Rektor Bidang Kemahasiswaan:</p>' +
        '<p><b>' + esc_(a.title) + '</b><br>Pukul ' + a.start + '–' + a.end + ' WIB<br>' + esc_(a.location || '') + (a.link ? '<br>Tautan: ' + esc_(a.link) : '') + '</p><p>Mohon hadir 10 menit sebelum jadwal. Terima kasih.</p></div>'
    });
  });
}
/** Tugas terbuka yang terlambat, jatuh tempo, atau sudah masuk jadwal pengingatnya (H-n). */
function tugasPengingat_(today) {
  const base = new Date(today + 'T00:00:00');
  const lim = function (n) { return Utilities.formatDate(new Date(base.getTime() + (Number(n) || 0) * 864e5), TZ, 'yyyy-MM-dd'); };
  const ags = readAll_('agenda'); const agMap = {}; ags.forEach(function (a) { agMap[a.id] = a; });
  const list = readAll_('tasks').filter(function (t) { return t.status !== 'done' && t.due; })
    .map(function (t) { return { title: t.title, due: t.due, time: t.time || '', pic: t.pic || '', remind: t.remind == null ? 1 : t.remind, agenda: t.agendaId && agMap[t.agendaId] ? agMap[t.agendaId].title : '', prio: t.priority }; });
  ags.filter(function (a) { return a.status !== 'dibatalkan' && a.notes && a.notes.actions; }).forEach(function (a) {
    a.notes.actions.forEach(function (x) { if (!x.done && x.due && x.text) list.push({ title: x.text, due: x.due, time: '', pic: x.pic || '', remind: 1, agenda: a.title + ' (notulen)', prio: '' }); });
  });
  return list.filter(function (t) { return t.due <= lim(t.remind); }).sort(function (a, b) { return (a.due + a.time).localeCompare(b.due + b.time); });
}
function tugasHtml_(list, today) {
  if (!list.length) return '';
  return '<h3 style="color:#0876B9;margin:22px 0 6px">Tugas & Tindak Lanjut (' + list.length + ')</h3><table style="border-collapse:collapse;width:100%;font-size:14px">' + list.map(function (t) {
    const late = t.due < today, now = t.due === today;
    const lbl = late ? '<b style="color:#C93B3B">Terlambat</b>' : now ? '<b style="color:#EF592F">Hari ini</b>' : esc_(t.due.split('-').reverse().join('/'));
    return '<tr><td style="padding:8px 12px;border-bottom:1px solid #EEF2F6;white-space:nowrap;vertical-align:top">' + lbl + (t.time ? '<br>' + esc_(t.time) : '') + '</td><td style="padding:8px 12px;border-bottom:1px solid #EEF2F6"><b>' + esc_(t.title) + '</b>' + (t.prio === 'tinggi' ? ' <span style="color:#C93B3B">(prioritas tinggi)</span>' : '') +
      '<br><span style="color:#64748B">' + [t.pic ? 'PIC: ' + esc_(t.pic) : '', t.agenda ? 'Terkait: ' + esc_(t.agenda) : ''].filter(Boolean).join(' · ') + '</span></td></tr>';
  }).join('') + '</table>';
}
function esc_(s) { return String(s || '').replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

/* ------------------------------------------------------- Utilitas admin */
/** Atur ulang kata sandi akun lewat editor (mis. admin lupa sandi). Ubah argumen lalu jalankan. */
function resetSandiManual() {
  const EMAIL = 'admin.rektorat@esaunggul.ac.id';
  const SANDI_BARU = 'SandiBaru#2026';
  const u = readAll_('users').filter(function (x) { return String(x.email).toLowerCase() === EMAIL.toLowerCase(); })[0];
  if (!u) throw new Error('Akun tidak ditemukan: ' + EMAIL);
  u.passHash = hashPass_(u.email, SANDI_BARU); u.active = true;
  upsert_('users', u);
  Logger.log('Sandi ' + EMAIL + ' diatur ulang.');
}
