/**
 * ============================================================================
 *  PEMINDAI EMAIL UNDANGAN & PERMINTAAN TTD → Dashboard Agenda WR Kemahasiswaan UEU
 * ----------------------------------------------------------------------------
 *  Membaca Gmail Wakil Rektor setiap 5 menit. Email yang berisi undangan /
 *  agenda kegiatan (surat undangan, undangan Google Calendar/Outlook (.ics),
 *  tautan Zoom/Meet, dsb.) dibaca otomatis: judul, tanggal, jam, tempat, dan
 *  tautan rapat. Hasilnya masuk ke menu "Undangan Email" di dashboard dengan
 *  status "Perlu validasi". Admin atau Wakil Rektor lalu memvalidasinya
 *  menjadi agenda (atau mengabaikannya).
 *
 *  Email PERMINTAAN TANDA TANGAN (surat/sertifikat untuk ditandatangani) juga
 *  masuk ke menu yang sama sebagai "Permintaan TTD" beserta lampirannya, untuk
 *  ditandatangani secara elektronik (TTE) di dashboard.
 *
 *  BALASAN: setelah admin/WR menekan "Kirim Balasan" di dashboard, skrip ini
 *  mengirim balasan formal tersebut DARI akun WR sebagai balasan pada
 *  percakapan email aslinya, lengkap dengan Lembar Pengesahan (PDF) dan QR.
 *  Selain itu email tidak diubah atau dihapus; percakapan yang sudah dipindai
 *  hanya diberi label "Dashboard WR".
 *
 *  PEMASANGAN (detail di PANDUAN-PEMASANGAN.md, bagian "Undangan dari Email"):
 *   1. Masuk ke Google dengan akun mury@esaunggul.ac.id.
 *   2. Buka script.google.com ▸ New project ▸ tempel seluruh isi file ini.
 *   3. Isi DB_ID di bawah (dicetak oleh setup() di proyek dashboard).
 *   4. Jalankan ujiPemindaiEmail() untuk melihat hasil baca tanpa menyimpan.
 *   5. Jalankan pasangPemindaiEmail() sekali ▸ beri izin. Selesai.
 * ============================================================================
 */

// ======================= KONFIGURASI PEMINDAI =======================
const PE = {
  // ID spreadsheet database dashboard (lihat log setup() → "DB_ID").
  // Kosongkan HANYA bila file ini ditempel di proyek yang sama dengan Code.gs.
  DB_ID: '',
  // Label Gmail penanda email yang sudah dipindai
  LABEL: 'Dashboard WR',
  // Rentang email yang diperiksa setiap putaran
  HARI_KE_BELAKANG: 3,
  MAKS_PERCAKAPAN: 30,
  // Kata kunci subjek/isi yang menandakan undangan atau agenda kegiatan
  KATA_KUNCI: ['undangan', 'mengundang', 'permohonan narasumber', 'permohonan sambutan', 'permohonan kehadiran',
    'narasumber', 'sambutan', 'audiensi', 'rapat', 'meeting', 'invitation', 'invite', 'seminar', 'webinar',
    'workshop', 'lokakarya', 'pelantikan', 'kegiatan', 'acara', 'agenda', 'pertemuan', 'koordinasi', 'kunjungan',
    'tanda tangan', 'ttd', 'ditandatangani', 'penandatanganan', 'pengesahan', 'legalisasi', 'sertifikat', 'piagam'],
  // Penanda email permintaan tanda tangan (bukan undangan)
  POLA_TTD: /tanda\s*tangan|\bttd\b|ditandatangan|penandatanganan|pengesahan|legalisasi|mohon\s+(di)?sahkan|minta\s+tanda/i,
  // Nama pengirim pada balasan email
  NAMA_PENGIRIM: 'Wakil Rektor Bidang Kemahasiswaan — Universitas Esa Unggul',
  // Pengirim yang diabaikan (kecuali membawa undangan kalender .ics)
  ABAIKAN_PENGIRIM: ['noreply', 'no-reply', 'donotreply', 'mailer-daemon', 'postmaster', 'newsletter', 'notifications@'],
  // Alamat pengirim sistem dashboard (email konfirmasi/undangan yang dikirim
  // dashboard sendiri tidak dipindai lagi). Isi email akun pemasang dashboard.
  AKUN_DASHBOARD: [],
  // Simpan lampiran (PDF surat undangan, TOR) ke Google Drive
  SIMPAN_LAMPIRAN: true,
  FOLDER_LAMPIRAN: 'Lampiran Undangan — Dashboard WR',
  DOMAIN: 'esaunggul.ac.id',
  ZONA: 'Asia/Jakarta'
};
// ====================================================================

const PE_BULAN = {
  jan: 1, januari: 1, january: 1, feb: 2, februari: 2, february: 2, peb: 2, pebruari: 2, mar: 3, maret: 3, march: 3,
  apr: 4, april: 4, mei: 5, may: 5, jun: 6, juni: 6, june: 6, jul: 7, juli: 7, july: 7, agu: 8, agt: 8, ags: 8, agustus: 8,
  aug: 8, august: 8, sep: 9, sept: 9, september: 9, okt: 10, oktober: 10, oct: 10, october: 10, nov: 11, nop: 11,
  november: 11, nopember: 11, des: 12, desember: 12, dec: 12, december: 12
};

/** Dijalankan otomatis setiap 5 menit oleh pasangPemindaiEmail(). */
function pindaiEmailUndangan() {
  const cache = CacheService.getScriptCache();
  if (cache.get('pindai_email')) return [];          // putaran lain sedang berjalan
  cache.put('pindai_email', '1', 300);
  try { return pe_jalankan_(false); } finally { cache.remove('pindai_email'); }
}

/** Uji coba: tampilkan hasil baca di Log tanpa menyimpan atau memberi label. */
function ujiPemindaiEmail() {
  const hasil = pe_jalankan_(true);
  hasil.forEach(function (x) { Logger.log(JSON.stringify({ subjek: x.subject, dari: x.from, terbaca: x.detected, sumber: x.source, keyakinan: x.confidence }, null, 2)); });
  Logger.log(hasil.length + ' undangan terdeteksi (uji coba, tidak disimpan).');
}

/** Pasang jadwal pemindaian setiap 5 menit (cukup sekali). */
function pasangPemindaiEmail() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'pindaiEmailUndangan') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('pindaiEmailUndangan').timeBased().everyMinutes(5).create();
  pe_label_();
  const n = pindaiEmailUndangan();
  Logger.log('Pemindai aktif (setiap 5 menit). Putaran pertama: ' + n.length + ' undangan baru masuk ke dashboard.');
}

/** Hentikan pemindaian otomatis. */
function hapusPemindaiEmail() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'pindaiEmailUndangan') ScriptApp.deleteTrigger(t);
  });
  Logger.log('Pemindai email dihentikan.');
}

/* ------------------------------------------------------------- Inti */
function pe_jalankan_(ujiCoba, hari, maks) {
  const ss = pe_db_();
  const sh = pe_sheet_(ss);
  const sudah = pe_idTersimpan_(sh);
  const uidInbox = pe_uidInbox_(sh);
  const uidAgenda = pe_uidAgenda_(ss);
  const saya = String(Session.getEffectiveUser().getEmail() || '').toLowerCase();
  const label = ujiCoba ? null : pe_label_();
  const kunci = PE.KATA_KUNCI.map(function (k) { return k.indexOf(' ') >= 0 ? '"' + k + '"' : k; }).join(' OR ');
  const q = 'in:inbox newer_than:' + (hari || PE.HARI_KE_BELAKANG) + 'd -label:"' + PE.LABEL + '" -from:me {' + kunci + ' filename:ics}';
  if (!ujiCoba) pe_kirimBalasan_(sh);
  const threads = GmailApp.search(q, 0, maks || PE.MAKS_PERCAKAPAN);
  const hasil = [];

  threads.forEach(function (th) {
    try {
      const msgs = th.getMessages();
      const m = msgs.filter(function (x) { return pe_email_(x.getFrom()) !== saya; })[0];
      if (!m) { if (label) th.addLabel(label); return; }
      const id = 'inb_' + m.getId();
      if (sudah[id]) { if (label) th.addLabel(label); return; }
      const item = pe_baca_(m, th, uidAgenda);
      if (item && item.calendarEventId && uidInbox[item.calendarEventId]) { if (label) th.addLabel(label); return; }   // sudah masuk dari Google Calendar
      if (item) {
        if (item.calendarEventId) uidInbox[item.calendarEventId] = true;
        hasil.push(item);
        if (!ujiCoba) {
          if (PE.SIMPAN_LAMPIRAN) item.attachments = pe_lampiran_(m, item.kind === 'ttd' ? 10 : 3);
          const now = new Date();
          sh.appendRow([item.id, JSON.stringify(item), now]);
          sudah[id] = true;
        }
      }
      if (label) th.addLabel(label);
    } catch (e) {
      console.error('Gagal memproses percakapan: ' + e);
    }
  });
  return hasil;
}

/** Ubah satu pesan Gmail menjadi item inbox, atau null bila bukan undangan. */
function pe_baca_(m, th, uidAgenda) {
  const fromRaw = m.getFrom();
  const from = pe_email_(fromRaw);
  const fromName = pe_nama_(fromRaw) || from;
  const subject = String(m.getSubject() || '(tanpa subjek)');
  const body = String(m.getPlainBody() || '').replace(/\r/g, '').replace(/\n{3,}/g, '\n\n').trim();
  const ics = pe_cariIcs_(m);
  const ev = ics ? pe_ics_(ics) : null;

  // Abaikan email sistem dashboard sendiri
  if (ev && ev.uid && uidAgenda[ev.uid]) return null;
  if (PE.AKUN_DASHBOARD.map(function (x) { return String(x).toLowerCase(); }).indexOf(from) >= 0) return null;
  if (/^\s*\[(Disetujui|Dibatalkan|Diterima|Tidak Disetujui|Perlu Revisi|Selesai|Pengingat|Agenda Hari Ini)\]/i.test(subject)) return null;
  if (!ev && PE.ABAIKAN_PENGIRIM.some(function (k) { return from.indexOf(k) >= 0; })) return null;

  const teks = subject + '\n' + body;
  let ttd = !ev && PE.POLA_TTD.test(teks);
  if (!ev && !ttd && !pe_miripUndangan_(teks)) return null;

  const det = pe_parse_(subject, body, ev, m.getDate());
  // Email teks biasa tanpa tanggal dan tanpa kata undangan yang tegas → bukan undangan
  // undangan rapat "pengesahan …" dengan jam yang jelas tetap dianggap undangan
  if (ttd && /undang|invitation/i.test(subject) && det.detected.start) ttd = false;
  if (!ev && !ttd && !det.detected.date && !/undang|invitation|narasumber|sambutan|audiensi|permohonan kehadiran/i.test(teks)) return null;
  if (ttd) { det.detected.category = 'ttd'; det.detected.title = pe_judulTtd_(subject); det.confidence = 'tinggi'; }
  return {
    id: 'inb_' + m.getId(), messageId: m.getId(), threadId: th.getId(),
    from: from, fromName: fromName, subject: subject.slice(0, 250),
    receivedAt: m.getDate().toISOString(), body: body.slice(0, 3000),
    kind: ttd ? 'ttd' : 'undangan', detected: det.detected, source: det.source, confidence: det.confidence,
    attachments: [], status: 'baru', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
    calendarEventId: ev && ev.uid ? ev.uid : ''
  };
}

/** Pembacaan murni (tanpa Gmail) — juga dipakai untuk pengujian. */
function pe_parse_(subject, body, ev, diterima) {
  const teks = subject + '\n' + body;
  const ref = diterima || new Date();
  let d;
  if (ev && ev.date) {
    d = { title: ev.summary || pe_judul_(subject), date: ev.date, start: ev.start || '', end: ev.end || '',
      location: ev.location || pe_field_(body) || '', link: pe_link_((ev.location || '') + '\n' + (ev.description || '') + '\n' + body) };
    if (ev.cancelled) d.title = 'DIBATALKAN: ' + d.title;
  } else {
    const jam = pe_jam_(body) || pe_jam_(subject) || {};
    d = { title: pe_judul_(subject), date: pe_tanggal_(teks, ref), start: jam.start || '', end: jam.end || '',
      location: pe_field_(body), link: pe_link_(body) };
  }
  if (/^https?:\/\//i.test(d.location)) { if (!d.link) d.link = d.location.split(/\s/)[0]; d.location = ''; }
  if (!d.location && d.link) d.location = 'Daring (' + pe_platform_(d.link) + ')';
  d.category = pe_kategori_(teks);
  return { detected: d, source: ev && ev.date ? 'ics' : 'teks', confidence: d.date && d.start ? 'tinggi' : d.date ? 'sedang' : 'rendah' };
}

function pe_miripUndangan_(teks) {
  const t = teks.toLowerCase();
  return PE.KATA_KUNCI.some(function (k) { return t.indexOf(k) >= 0; });
}

/* ------------------------------------------------------- Pembaca teks */
function pe_judul_(subject) {
  let s = String(subject || '').trim();
  for (let i = 0; i < 4; i++) s = s.replace(/^\s*(re|fw|fwd|tr|bls|balas|terusan)\s*:\s*/i, '');
  s = s.replace(/^\s*(updated invitation|invitation|undangan diperbarui|undangan|undang|permohonan)\s*(with note)?\s*[:\-–]\s*/i, '');
  s = s.replace(/\s+@\s+.*\(.*\)\s*$/, '');                  // ekor gaya Google Calendar
  s = s.replace(/^\s*(undangan|permohonan)\s+(?=\S{3})/i, '');
  s = s.replace(/^\s*kepada\s+yth\.?.*$/i, '').trim();
  return (s || String(subject || '')).slice(0, 150);
}

function pe_judulTtd_(subject) {
  let s = pe_judul_(subject);
  s = s.replace(/^\s*(permohonan|mohon|permintaan)?\s*(tanda\s*tangan|ttd|pengesahan|penandatanganan|legalisasi)\s*(dan\s+\w+\s*)?[:\-–]?\s*/i, '');
  return (s.trim() || pe_judul_(subject)).slice(0, 150);
}

function pe_tanggal_(teks, ref) {
  const t = String(teks || '');
  const today = new Date(ref.getFullYear(), ref.getMonth(), ref.getDate());
  const kandidat = [];
  const push = function (y, mo, d) {
    if (!mo || mo < 1 || mo > 12 || d < 1 || d > 31) return;
    if (y && y < 100) y += 2000;
    if (!y) { y = today.getFullYear(); if (new Date(y, mo - 1, d) < today) y++; }
    const dt = new Date(y, mo - 1, d);
    if (dt.getMonth() !== mo - 1) return;
    kandidat.push(dt);
  };
  let r;
  // 21 Desember 2026 / 21 Des 2026 / 21 Desember
  const reId = /\b(\d{1,2})\s*(?:-|\s)\s*([A-Za-z]{3,9})\.?(?:\s*[,\-]?\s*(\d{4}))?\b/g;
  while ((r = reId.exec(t))) { const mo = PE_BULAN[r[2].toLowerCase()]; if (mo) push(r[3] ? +r[3] : 0, mo, +r[1]); }
  // December 21, 2026
  const reEn = /\b([A-Za-z]{3,9})\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})\b/g;
  while ((r = reEn.exec(t))) { const mo = PE_BULAN[r[1].toLowerCase()]; if (mo) push(+r[3], mo, +r[2]); }
  // 21/12/2026 atau 21-12-2026
  const reNum = /\b(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})\b/g;
  while ((r = reNum.exec(t))) push(+r[3], +r[2], +r[1]);
  // 2026-12-21
  const reIso = /\b(20\d{2})-(\d{2})-(\d{2})\b/g;
  while ((r = reIso.exec(t))) push(+r[1], +r[2], +r[3]);
  if (!kandidat.length) return '';
  const depan = kandidat.filter(function (x) { return x >= today; }).sort(function (a, b) { return a - b; });
  return pe_iso_(depan[0] || kandidat[0]);
}

function pe_jam_(teks) {
  const t = String(teks || '');
  const J = '(\\d{1,2})[.:](\\d{2})(?![.:\\/]?\\d)\\s*(am|pm|a\\.m\\.|p\\.m\\.)?';
  const SAMPAI = '\\s*(?:WIB|WITA|WIT)?\\s*(?:-|–|—|s\\.?\\s?d\\.?|sampai(?:\\s+dengan)?|hingga|until|to)\\s*';
  const fmt = function (h, mnt, ap) {
    h = +h; mnt = +mnt; ap = String(ap || '').toLowerCase().replace(/\./g, '');
    if (ap === 'pm' && h < 12) h += 12; if (ap === 'am' && h === 12) h = 0;
    if (h > 23 || mnt > 59) return '';
    return ('0' + h).slice(-2) + ':' + ('0' + mnt).slice(-2);
  };
  const tambah = function (hm, menit) {
    const x = (+hm.slice(0, 2)) * 60 + (+hm.slice(3)) + menit;
    const h = Math.min(23, Math.floor(x / 60)); return ('0' + h).slice(-2) + ':' + ('0' + (x % 60)).slice(-2);
  };
  const pola = [
    new RegExp('(?:pukul|pkl\\.?|jam|waktu|time)\\s*[:\\-]?\\s*' + J + '(?:' + SAMPAI + '(?:' + J + '|selesai))?', 'i'),
    new RegExp('\\b' + J + SAMPAI + J, 'i')
  ];
  for (let i = 0; i < pola.length; i++) {
    const r = pola[i].exec(t);
    if (!r) continue;
    const start = fmt(r[1], r[2], r[3]);
    if (!start) continue;
    let end = r[4] ? fmt(r[4], r[5], r[6] || (r[3] && +r[4] < +r[1] ? 'pm' : '')) : '';
    if (!end || end <= start) end = tambah(start, 60);
    return { start: start, end: end };
  }
  return null;
}

function pe_field_(teks) {
  const t = String(teks || '');
  const r = /^\s*(?:tempat|lokasi|venue|location|ruang(?:an)?|bertempat(?:\s+di)?)\s*[:\-]\s*(.+)$/im.exec(t)
    || /\bbertempat\s+di\s+([^\n.;]+)/i.exec(t);
  if (!r) return '';
  return r[1].replace(/\s+/g, ' ').replace(/[.,;]+$/, '').trim().slice(0, 120);
}

function pe_link_(teks) {
  const r = /https?:\/\/(?:[\w-]+\.)*(?:meet\.google\.com|zoom\.us|teams\.microsoft\.com|teams\.live\.com|webex\.com)\/[^\s<>"')\]]+/i.exec(String(teks || ''));
  return r ? r[0].replace(/[.,;]+$/, '') : '';
}
function pe_platform_(link) {
  return /zoom/.test(link) ? 'Zoom' : /meet\.google/.test(link) ? 'Google Meet' : /teams/.test(link) ? 'Microsoft Teams' : /webex/.test(link) ? 'Webex' : 'tautan';
}

function pe_kategori_(teks) {
  const t = String(teks || '').toLowerCase();
  if (/rapat pimpinan|rapim/.test(t)) return 'rapim';
  if (/audiensi|silaturahmi|kunjungan|bertemu|courtesy/.test(t)) return 'audiensi';
  if (/penandatanganan|tanda tangan|pengesahan/.test(t) && !/seminar|webinar/.test(t)) return 'ttd';
  if (/narasumber|sambutan|seminar|webinar|workshop|pelantikan|wisuda|lomba|festival|upacara|pembukaan/.test(t)) return 'undangan';
  if (/rapat|meeting|koordinasi|pertemuan/.test(t)) return 'rapat';
  return 'undangan';
}

/* --------------------------------------------------- Undangan kalender */
function pe_cariIcs_(m) {
  try {
    const att = m.getAttachments({ includeInlineImages: false, includeAttachments: true }) || [];
    for (let i = 0; i < att.length; i++) {
      const n = String(att[i].getName() || '').toLowerCase(), ct = String(att[i].getContentType() || '').toLowerCase();
      if (/\.ics$/.test(n) || ct.indexOf('calendar') >= 0) return att[i].getDataAsString();
    }
  } catch (e) { /* abaikan */ }
  try {
    const raw = m.getRawContent();
    const i = raw.indexOf('BEGIN:VCALENDAR');
    if (i >= 0) return raw.slice(i, raw.indexOf('END:VCALENDAR', i) + 13);
  } catch (e) { /* abaikan */ }
  return '';
}

function pe_ics_(txt) {
  const lines = String(txt || '').replace(/\r\n/g, '\n').replace(/\n[ \t]/g, '').split('\n');
  const ev = {}; let inEv = false, method = '';
  lines.forEach(function (ln) {
    if (/^METHOD:/i.test(ln)) method = ln.split(':')[1].trim().toUpperCase();
    if (/^BEGIN:VEVENT/i.test(ln)) { inEv = true; return; }
    if (/^END:VEVENT/i.test(ln)) { inEv = false; return; }
    if (!inEv) return;
    const i = ln.indexOf(':'); if (i < 0) return;
    const key = ln.slice(0, i), val = ln.slice(i + 1);
    const name = key.split(';')[0].toUpperCase();
    if (ev[name] === undefined) ev[name] = { params: key, value: val };
  });
  const un = function (v) { return String(v || '').replace(/\\n/gi, '\n').replace(/\\([,;\\])/g, '$1').trim(); };
  const out = { summary: un(ev.SUMMARY && ev.SUMMARY.value), location: un(ev.LOCATION && ev.LOCATION.value),
    description: un(ev.DESCRIPTION && ev.DESCRIPTION.value), uid: un(ev.UID && ev.UID.value),
    cancelled: method === 'CANCEL' || /CANCELLED/i.test(ev.STATUS ? ev.STATUS.value : '') };
  const s = ev.DTSTART ? pe_icsWaktu_(ev.DTSTART) : null;
  const e = ev.DTEND ? pe_icsWaktu_(ev.DTEND) : null;
  if (s) { out.date = s.date; out.start = s.time; }
  if (e && s && e.date === s.date) out.end = e.time;
  if (out.start && !out.end) { const h = Math.min(23, +out.start.slice(0, 2) + 1); out.end = ('0' + h).slice(-2) + out.start.slice(2); }
  return out;
}
function pe_icsWaktu_(f) {
  const v = String(f.value).trim();
  if (/VALUE=DATE(?!-)/i.test(f.params) || /^\d{8}$/.test(v)) return { date: v.slice(0, 4) + '-' + v.slice(4, 6) + '-' + v.slice(6, 8), time: '' };
  const r = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})?(Z)?$/.exec(v); if (!r) return null;
  let d;
  if (r[7]) d = new Date(Date.UTC(+r[1], +r[2] - 1, +r[3], +r[4], +r[5]));
  else {
    const tz = (/TZID=([^;:]+)/i.exec(f.params) || [])[1];
    if (!tz || /jakarta|bangkok|ho_chi_minh|se asia|wib/i.test(tz)) return { date: r[1] + '-' + r[2] + '-' + r[3], time: r[4] + ':' + r[5] };
    try { d = Utilities.parseDate(r[1] + r[2] + r[3] + r[4] + r[5], tz.replace(/"/g, ''), 'yyyyMMddHHmm'); }
    catch (e) { return { date: r[1] + '-' + r[2] + '-' + r[3], time: r[4] + ':' + r[5] }; }
  }
  return { date: Utilities.formatDate(d, PE.ZONA, 'yyyy-MM-dd'), time: Utilities.formatDate(d, PE.ZONA, 'HH:mm') };
}

/* ------------------------------------------------- Kirim balasan antrean */
/** Mengirim balasan yang disusun di dashboard (status 'antre') dari akun WR, pada percakapan aslinya. */
function pe_kirimBalasan_(sh) {
  const last = sh.getLastRow(); if (last < 2) return 0;
  const rows = sh.getRange(2, 1, last - 1, 2).getValues();
  let n = 0;
  rows.forEach(function (r, i) {
    let it; try { it = JSON.parse(r[1]); } catch (e) { return; }
    if (!it || !it.reply || it.reply.status !== 'antre') return;
    const rep = it.reply;
    try {
      const msg = GmailApp.getMessageById(it.messageId);
      const files = (rep.attachments || []).filter(function (a) { return a.id; }).map(function (a) {
        const b = DriveApp.getFileById(a.id).getBlob(); if (a.name) b.setName(a.name); return b;
      });
      const opt = { htmlBody: rep.html || String(rep.body || '').replace(/\n/g, '<br>'), attachments: files, name: PE.NAMA_PENGIRIM };
      msg.reply(String(rep.body || ''), opt);
      rep.status = 'terkirim'; rep.sentAt = new Date().toISOString(); rep.error = '';
    } catch (e) {
      rep.status = 'gagal'; rep.error = String(e).slice(0, 300);
      console.error('Balasan gagal: ' + e);
    }
    it.updatedAt = new Date().toISOString();
    sh.getRange(i + 2, 2, 1, 2).setValues([[JSON.stringify(it), new Date()]]);
    n++;
  });
  return n;
}

/* ---------------------------------------------------------- Penyimpanan */
function pe_db_() {
  const id = PE.DB_ID || PropertiesService.getScriptProperties().getProperty('DB_ID');
  if (!id) throw new Error('Isi PE.DB_ID dengan ID spreadsheet database dashboard (lihat log setup()).');
  return SpreadsheetApp.openById(id);
}
function pe_sheet_(ss) {
  let sh = ss.getSheetByName('inbox');
  if (!sh) {
    sh = ss.insertSheet('inbox');
    sh.getRange(1, 1, 1, 3).setValues([['id', 'data', 'updatedAt']]).setFontWeight('bold');
    sh.setFrozenRows(1); sh.setColumnWidth(2, 600);
  }
  return sh;
}
function pe_idTersimpan_(sh) {
  const out = {}; const last = sh.getLastRow();
  if (last >= 2) sh.getRange(2, 1, last - 1, 1).getValues().forEach(function (r) { if (r[0]) out[r[0]] = true; });
  return out;
}
function pe_uidInbox_(sh) {
  const out = {}; const last = sh.getLastRow(); if (last < 2) return out;
  sh.getRange(2, 2, last - 1, 1).getValues().forEach(function (r) {
    try { const m = JSON.parse(r[0]); if (m && m.calendarEventId) out[m.calendarEventId] = true; } catch (e) { /* abaikan */ }
  });
  return out;
}
function pe_uidAgenda_(ss) {
  const out = {}; const sh = ss.getSheetByName('agenda'); if (!sh) return out;
  const last = sh.getLastRow(); if (last < 2) return out;
  sh.getRange(2, 2, last - 1, 1).getValues().forEach(function (r) {
    try { const a = JSON.parse(r[0]); if (a && a.calendarEventId) out[a.calendarEventId] = true; if (a && a.calendarSeriesId) out[a.calendarSeriesId] = true; } catch (e) { /* abaikan */ }
  });
  return out;
}
function pe_label_() {
  return GmailApp.getUserLabelByName(PE.LABEL) || GmailApp.createLabel(PE.LABEL);
}
function pe_lampiran_(m, maks) {
  const out = [];
  try {
    const att = (m.getAttachments({ includeInlineImages: false }) || []).filter(function (a) {
      return !/\.ics$/i.test(a.getName()) && a.getSize() <= 10 * 1024 * 1024;
    }).slice(0, maks || 3);
    if (!att.length) return out;
    const it = DriveApp.getFoldersByName(PE.FOLDER_LAMPIRAN);
    const baru = !it.hasNext();
    const folder = baru ? DriveApp.createFolder(PE.FOLDER_LAMPIRAN) : it.next();
    // akun dashboard perlu membaca lampiran untuk menghitung sidik jari TTE
    if (baru) PE.AKUN_DASHBOARD.forEach(function (e) { try { folder.addViewer(e); } catch (x) { /* abaikan */ } });
    att.forEach(function (a) {
      const f = folder.createFile(a.copyBlob()).setName(a.getName());
      try { f.setSharing(DriveApp.Access.DOMAIN_WITH_LINK, DriveApp.Permission.VIEW); } catch (e) { /* kebijakan domain */ }
      out.push({ name: a.getName(), url: f.getUrl(), size: a.getSize(), id: f.getId() });
    });
  } catch (e) { console.error('Lampiran gagal disimpan: ' + e); }
  return out;
}

/* ----------------------------------------------------------- Utilitas */
function pe_email_(s) { const r = /<([^>]+)>/.exec(String(s || '')); return String(r ? r[1] : s || '').trim().toLowerCase(); }
function pe_nama_(s) { const r = /^\s*"?([^"<]+?)"?\s*</.exec(String(s || '')); return r ? r[1].trim() : ''; }
function pe_iso_(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
