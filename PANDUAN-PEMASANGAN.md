# Sistem Agenda & Layanan Wakil Rektor Bidang Kemahasiswaan — Universitas Esa Unggul

Dashboard untuk mengelola jadwal Wakil Rektor (WR) Bidang Kemahasiswaan: agenda, rapat, bimbingan, audiensi, undangan kegiatan, permohonan tanda tangan berkas, dan dokumentasi kegiatan. Setelah pengajuan disetujui, pemohon otomatis menerima **email konfirmasi** dan **undangan Google Calendar**. Email undangan yang masuk ke **mury@esaunggul.ac.id** juga otomatis tampil di dashboard dan tinggal divalidasi menjadi agenda.

## Isi folder

| File | Fungsi |
|---|---|
| `index.html` | Seluruh aplikasi (tampilan + logika) dalam satu file. Logo Esa Unggul sudah tertanam. |
| `apps-script/Code.gs` | Backend Google Apps Script: database Google Sheets, Gmail, Google Calendar, Drive. |
| `apps-script/PemindaiEmail.gs` | Pemindai Gmail WR: email undangan → menu *Undangan Email* di dashboard. Dipasang di akun mury@esaunggul.ac.id. |
| `contoh-TTE-UEU-TTE-2026-DEMO0001.png` | Contoh cap tanda tangan elektronik (QR berlogo Esa Unggul) siap tempel. |
| `docs/` | Situs GitHub Pages untuk domain **warekesaunggul.com** (gerbang + Mode Demo). |
| `apps-script/appsscript.json` | Pengaturan proyek Apps Script (zona waktu Asia/Jakarta, izin akses). |

## Dua mode penggunaan

| | **Mode Demo** | **Mode Server (produksi)** |
|---|---|---|
| Cara buka | Klik ganda `index.html` | Tautan Web App Google Apps Script |
| Data | Tersimpan di browser itu saja | Google Sheets, dipakai bersama semua pengguna |
| Email | Disimulasikan (pratinjau + tombol "Kirim via Gmail") | **Terkirim otomatis** via Gmail |
| Google Calendar | Tombol "Buat di Google Calendar" | **Undangan otomatis** ke pemohon & WR |
| Unggah berkas/foto | Disimpan di browser (terbatas) | Google Drive |

Mode Demo untuk mencoba dan presentasi. Untuk dipakai sungguhan, pasang Mode Server (±15 menit).

### Akun Mode Demo

| Peran | Email | Kata sandi |
|---|---|---|
| Wakil Rektor | warek.kemahasiswaan@esaunggul.ac.id | warek123 |
| Admin Rektorat | admin.rektorat@esaunggul.ac.id | admin123 |
| Dosen | dosen@esaunggul.ac.id | dosen123 |
| Mahasiswa | rina.amelia@student.esaunggul.ac.id | mhs123 |
| Pihak Luar | mitra@contoh-mitra.co.id | mitra123 |

Di halaman masuk, cukup klik kartu akun demo.

---

## Memasang Mode Server (Google Apps Script)

Sebaiknya gunakan **akun Google Workspace @esaunggul.ac.id milik sekretariat/admin rektorat** (bukan akun pribadi). Email konfirmasi akan dikirim dari akun ini, dan agenda dibuat di Google Calendar akun ini, lalu WR serta pemohon diundang sebagai tamu.

1. Buka **https://script.google.com** → **Proyek baru**. Beri nama, mis. *Agenda WR Kemahasiswaan*.
2. **Code.gs**: hapus isi bawaan, lalu tempel seluruh isi `apps-script/Code.gs`.
3. **appsscript.json**: buka ⚙️ *Project Settings* → centang **Show "appsscript.json" manifest file in editor**. Kembali ke Editor, buka `appsscript.json`, lalu ganti isinya dengan `apps-script/appsscript.json`.
4. **index.html**: klik **＋ → HTML**, beri nama `index` (tanpa .html). Hapus isi bawaan, lalu tempel seluruh isi `index.html`.
5. Di `Code.gs`, sesuaikan bagian **KONFIGURASI**:
   - `WAREK_EMAIL`: email Google Calendar Wakil Rektor.
   - `WAREK_NAMA` / `WAREK_SAPAAN`: nama dan sapaan WR di beranda (bawaan: *Dr. Mury Kuswari* / *Pak Dr. Mury Kuswari*).
   - `WAREK_NAMA_TTD`: nama dan gelar pada tanda tangan elektronik (bawaan: *Dr. Mury Kuswari, S.Pd., M.Si*). Setelah terpasang, nama ini dapat diubah WR di *Profil Saya*.
   - `CALENDAR_ID` (opsional): ID kalender bersama bila tidak ingin memakai kalender utama.
   - `EMAIL_UNDANGAN`: kotak email yang dipindai untuk undangan (bawaan: `mury@esaunggul.ac.id`). Akun ini otomatis diberi akses edit ke database saat `setup`.
   - `FOLDER_DOKUMENTASI`: ID folder Google Drive tempat semua dokumentasi kegiatan disimpan. Bawaannya folder `1fOWHWch64D6072EJQ81lTRrSNcOu1cwC` (https://drive.google.com/drive/folders/1fOWHWch64D6072EJQ81lTRrSNcOu1cwC). **Bagikan folder ini ke akun pemasang skrip sebagai Editor** sebelum menjalankan `setup`.
   - `AI_MODEL` / `AI_EFFORT`: model penulis berita (bawaan `claude-opus-5-5`, tingkat `low` agar selesai dalam batas waktu Apps Script).
5b. ⚙️ **Project Settings → Script Properties → Add script property**: `SANDI_AWAL` = kata sandi awal akun admin & WR (minimal 10 karakter, buat sendiri). Kata sandi ini sengaja tidak ditulis di kode karena repositori dapat dibuat publik.
6. Pilih fungsi **`setup`** di toolbar, lalu klik **Run**. Izinkan akses (Sheets, Drive, Gmail, Calendar). Lihat *Execution log*: tautan database dan akun yang dibuat akan tampil di sana.
7. **Deploy → New deployment → Select type: Web app**
   - *Execute as*: **Me**
   - *Who has access*: **Anyone** (agar mahasiswa & pihak luar bisa membuka). Jika kebijakan Workspace kampus tidak mengizinkan pilihan ini, pilih *Anyone within Universitas Esa Unggul*. Dengan pilihan itu, pihak luar tidak bisa mengakses.
   - Klik **Deploy**, lalu salin **Web app URL**. Tautan inilah yang dibagikan ke pengguna (bisa dipendekkan, mis. `s.id/agenda-warek`).
8. (Disarankan) Jalankan fungsi **`pasangPengingat`** sekali. Sistem akan mengirim email **ringkasan pagi ke WR** setiap pukul 06.00 WIB, berisi agenda hari ini, **tugas & tindak lanjut yang terlambat/jatuh tempo/masuk jadwal pengingat**, dan berkas yang menunggu TTD. Sistem juga mengirim **pengingat H-1 ke pemohon**.
9. Masuk sebagai admin (email akun pemasang + kata sandi dari Script Property `SANDI_AWAL`), lalu segera **ganti kata sandi** di *Profil Saya*. Lakukan hal yang sama untuk akun WR.
10. Di *Profil Saya*, admin mengisi **nama lengkap** dan **nama sapaan** (mis. *Bu Sari*). Setiap kali masuk, sistem menyapa sesuai nama tersebut.

11. (Opsional, disarankan) Pasang **pemindai email undangan**. Lihat bagian berikutnya.
12. (Opsional, disarankan) Aktifkan **penulis berita AI**. Lihat bagian *Dokumentasi, Google Drive & Berita Website*.

> **Memperbarui aplikasi:** setelah mengubah kode, pilih **Deploy → Manage deployments → ✏️ → Version: New version → Deploy**. URL tetap sama.

### Undangan & Permintaan TTD dari Email (pemindai Gmail)

Selain undangan, email **permintaan tanda tangan** ke mury@esaunggul.ac.id juga masuk otomatis, misalnya "Permohonan tanda tangan sertifikat", "mohon pengesahan", atau "TTD SK". Email ini tampil di menu **Undangan & TTD Email** dengan tanda *Permintaan TTD*, lengkap dengan lampirannya (maks. 10 berkas).
1. **Tanda Tangani & Balas**: lampiran otomatis menjadi berkas TTE. Sertifikat dengan banyak berkas otomatis dipecah satu QR per berkas. Masukkan kata sandi, lalu tanda tangani.
2. **Balas & Kirim**: sistem menyusun **balasan formal** sesuai pengirim:
   - instansi/organisasi → "Yth. [nama instansi]";
   - dosen/perorangan → "Yth. Bapak/Ibu …";
   - mahasiswa → "Yth. Saudara/Saudari …".
   Balasan berisi kode dan tautan verifikasi. Draf dapat disunting sebelum dikirim.
3. Balasan dikirim **dari mury@esaunggul.ac.id sebagai balasan pada percakapan email aslinya** (paling lambat ±5 menit). Lampirannya **Lembar Pengesahan (PDF)** dan **QR TTE (PNG)**. Status di dashboard berubah menjadi *Balasan terkirim*.
4. Bila dokumen perlu diperbaiki, pilih **Kembalikan**. Sistem menyusun surat balasan formal berisi perbaikan yang diperlukan.
5. Saat memvalidasi undangan, centang **"Balas pengundang dengan surat konfirmasi kehadiran"** untuk mengirim konfirmasi kehadiran yang formal.

Semua draf balasan memakai susunan surat dinas: sapaan "Yth.", "Dengan hormat,", rujukan surat pengirim, isi, kalimat penutup, dan "Hormat kami," dengan nama dan gelar WR. Jika dikirim admin, susunannya menjadi "a.n. Wakil Rektor Bidang Kemahasiswaan" beserta nama admin.

> Pemindai versi baru berjalan **setiap 5 menit**. Jika versi lama sudah terpasang, tempel ulang `PemindaiEmail.gs`, lalu jalankan `pasangPemindaiEmail` sekali lagi. Jalankan juga `setup` sekali lagi di proyek dashboard agar folder berkas dibagikan ke akun pemindai.

#### Langkah pemasangan pemindai

Fitur ini membaca email masuk di **mury@esaunggul.ac.id** setiap 15 menit. Email berupa surat undangan, permohonan narasumber/sambutan, audiensi, rapat, atau undangan kalender (Google Calendar/Outlook) akan muncul di menu **Undangan Email** dengan status *Perlu validasi*. Tanggal, jam, tempat, dan tautan Zoom/Meet dibaca otomatis. Agenda baru dibuat setelah **admin atau Wakil Rektor menekan "Validasi & Jadwalkan"**.

Pemindai harus berjalan **di akun mury@esaunggul.ac.id**, karena Google hanya mengizinkan skrip membaca Gmail milik akun yang menjalankannya.

1. Pastikan langkah 6 (`setup`) sudah dijalankan. Salin nilai **DB_ID** dari *Execution log*.
2. Pastikan spreadsheet database sudah dibagikan ke mury@esaunggul.ac.id sebagai **Editor**. `setup` melakukannya otomatis. Jika log menyebut gagal, bagikan secara manual dari Google Sheets.
3. **Keluar, lalu masuk ke Google dengan akun mury@esaunggul.ac.id.** Buka **https://script.google.com** → **Proyek baru**, beri nama *Pemindai Undangan WR*.
4. Hapus isi bawaan, lalu tempel seluruh isi `apps-script/PemindaiEmail.gs`.
5. Di bagian **KONFIGURASI PEMINDAI**:
   - Isi `DB_ID` dengan nilai dari langkah 1.
   - Isi `AKUN_DASHBOARD` dengan email akun pemasang dashboard, mis. `['admin.rektorat@esaunggul.ac.id']`. Dengan begitu, email konfirmasi dari dashboard sendiri tidak ikut terbaca sebagai undangan.
6. Pilih fungsi **`ujiPemindaiEmail`** → **Run** → izinkan akses (Gmail, Sheets, Drive). *Execution log* menampilkan undangan yang terbaca dari 3 hari terakhir **tanpa menyimpan apa pun**. Gunakan ini untuk memeriksa hasil baca.
7. Pilih fungsi **`pasangPemindaiEmail`** → **Run**. Pemindai kini berjalan otomatis setiap 15 menit.

Catatan:
- Email **tidak diubah, dihapus, atau dibalas**. Percakapan yang sudah dipindai hanya diberi label Gmail **"Dashboard WR"**.
- Lampiran (PDF surat undangan/TOR, maks. 3 berkas × 10 MB) disalin ke folder Drive *Lampiran Undangan — Dashboard WR* milik akun WR, dan dibagikan terbatas ke domain esaunggul.ac.id.
- Kata kunci dan pengirim yang diabaikan dapat diubah di `KATA_KUNCI` dan `ABAIKAN_PENGIRIM`. Untuk menghentikan pemindaian, jalankan `hapusPemindaiEmail`.
- Saat memvalidasi, admin dapat mencentang **"Kirim email konfirmasi kehadiran ke pengundang"**. Opsi ini tidak tercentang secara bawaan.

---

## Domain warekesaunggul.com (GitHub Pages)

Folder `docs/` di repositori GitHub adalah situs untuk **https://warekesaunggul.com**:

| File | Fungsi |
|---|---|
| `docs/index.html` | Halaman gerbang. Bila `APPS_SCRIPT_URL` sudah diisi, menampilkan sistem asli (Web App Apps Script) secara penuh di domain ini. Bila masih kosong, mengarahkan ke Mode Demo. |
| `docs/demo/` | Aplikasi Mode Demo (data tersimpan di browser masing-masing). |
| `docs/CNAME` | Nama domain `warekesaunggul.com` untuk GitHub Pages. |

### 1. Aktifkan GitHub Pages (deploy otomatis)
1. Buka **github.com/murykuswari/warek-kemahasiswaan → Settings → Pages**.
2. *Build and deployment* → **Source: GitHub Actions**. (Bukan lagi *Deploy from a branch*.)
3. *Custom domain*: isi `warekesaunggul.com` → **Save**. Setelah DNS aktif dan sertifikat terbit (beberapa menit sampai 24 jam), centang **Enforce HTTPS**.

Sejak itu, setiap perubahan di branch `main` pada `index.html` atau folder `docs/` otomatis diterbitkan oleh workflow **Deploy situs (GitHub Pages)** (`.github/workflows/deploy-pages.yml`). Workflow ini juga otomatis menyalin `index.html` terbaru ke `/demo/`, jadi tidak perlu disalin manual. Status deploy terlihat di tab **Actions**; untuk menjalankan ulang secara manual pilih workflow tersebut → **Run workflow**.

> Repositori ini **public**. Jangan pernah menulis kata sandi, token, atau kunci API di dalam kode. Simpan di *Script Properties* (Apps Script) atau *Secrets* (GitHub).

### 2. Atur DNS di penyedia domain
Di panel DNS tempat domain warekesaunggul.com dibeli, tambahkan:

| Tipe | Nama/Host | Nilai |
|---|---|---|
| A | `@` | `185.199.108.153` |
| A | `@` | `185.199.109.153` |
| A | `@` | `185.199.110.153` |
| A | `@` | `185.199.111.153` |
| AAAA | `@` | `2606:50c0:8000::153` |
| AAAA | `@` | `2606:50c0:8001::153` |
| AAAA | `@` | `2606:50c0:8002::153` |
| AAAA | `@` | `2606:50c0:8003::153` |
| CNAME | `www` | `murykuswari.github.io` |

Hapus catatan A/CNAME lama untuk `@` dan `www` (mis. halaman parkir bawaan registrar). Perubahan DNS biasanya aktif dalam 10 menit sampai 24 jam.

Disarankan juga memverifikasi domain di **GitHub → Settings (akun) → Pages → Add a domain** (menambah satu catatan TXT), agar domain tidak dapat dipakai akun GitHub lain.

### 3. Sambungkan ke sistem asli (Apps Script)
1. Setelah Web App di-deploy (lihat *Memasang Mode Server*), salin **Web app URL** (`https://script.google.com/macros/s/…/exec`).
2. Di GitHub: **Settings → Secrets and variables → Actions → tab Variables → New repository variable**
   - Name: `APPS_SCRIPT_URL`
   - Value: URL Web App tadi
3. Buka tab **Actions → Deploy situs (GitHub Pages) → Run workflow**. Dalam 1–2 menit, warekesaunggul.com menampilkan sistem asli. (Alternatif: isi langsung baris `const APPS_SCRIPT_URL = '';` di `docs/index.html`.)
4. Di `Code.gs`, `KONFIG.URL_PUBLIK` sudah berisi `https://warekesaunggul.com`, sehingga QR tanda tangan elektronik mengarah ke `https://warekesaunggul.com/?tte=KODE`. Halaman gerbang meneruskan kode tersebut ke halaman verifikasi.

Catatan:
- Web App sebaiknya di-deploy dengan akses **Anyone**. Jika hanya *Anyone within Universitas Esa Unggul*, sebagian browser memblokir login Google di dalam bingkai. Pengguna dapat memakai tautan **Buka di tab baru** yang muncul di halaman gerbang.

### 4. Deploy otomatis Apps Script (opsional)
Workflow **Deploy Apps Script** (`.github/workflows/deploy-apps-script.yml`) mengirim `apps-script/*.gs`, `appsscript.json`, dan `index.html` ke proyek Apps Script setiap ada perubahan di `main`, lalu memperbarui deployment Web App (URL tetap sama). Selama belum dikonfigurasi, workflow ini dilewati tanpa error.

Persiapan sekali saja:
1. Buka **script.google.com/home/usersettings** dengan akun pemilik proyek → aktifkan **Google Apps Script API**.
2. Di komputer (perlu Node.js): `npm install -g @google/clasp@2.4.2`, lalu `clasp login` dan masuk dengan akun pemilik proyek.
3. Buka berkas `~/.clasprc.json` (Windows: `C:\Users\<nama>\.clasprc.json`), salin seluruh isinya.
4. GitHub → **Settings → Secrets and variables → Actions**:
   - tab **Secrets** → *New repository secret* → `CLASPRC_JSON` = isi berkas tadi.
   - tab **Variables** → `SCRIPT_ID` = Apps Script ▸ **Project Settings ▸ IDs ▸ Script ID**.
   - tab **Variables** → `DEPLOYMENT_ID` = Apps Script ▸ **Deploy ▸ Manage deployments** ▸ *Deployment ID* Web App (berawalan `AKfycb…`).
5. **Actions → Deploy Apps Script → Run workflow** untuk mencoba.

> `CLASPRC_JSON` setara akses penuh ke akun Google tersebut. Simpan hanya sebagai **Secret**, jangan pernah di kode. Jika bocor, cabut di **myaccount.google.com/permissions**.

## Alur kerja

```
Pemohon (dosen / mahasiswa / pihak luar)
  1. Daftar akun + isi biodata lengkap (email wajib)
  2. Lihat "Jadwal Tersedia" → pilih slot kosong, atau usulkan waktu sendiri (untuk undangan)
  3. Isi keperluan + unggah berkas (centang "Perlu TTD" bila perlu ditandatangani)
  4. Kirim → menerima email tanda terima
                     │
Admin Rektorat       ▼
  5. Verifikasi: Setujui & Jadwalkan / Minta Revisi / Tolak / Teruskan ke WR
     (sistem memberi peringatan otomatis jika jadwal bentrok)
                     │ disetujui
                     ▼
  6. Otomatis: agenda dibuat, slot dikunci, berkas "Perlu TTD" masuk daftar TTD,
     EMAIL KONFIRMASI + UNDANGAN GOOGLE CALENDAR ke pemohon & WR
                     │
Wakil Rektor         ▼
  7. Melihat agenda hari ini + checklist persiapan, memutuskan pengajuan yang diteruskan,
     menandai berkas sudah ditandatangani (pemohon otomatis diberi tahu via email)
                     │
Admin                ▼
  8. Tandai agenda selesai → input dokumentasi (foto, ringkasan, hasil & tindak lanjut)
     → cetak laporan dokumentasi

Email undangan ke mury@esaunggul.ac.id
  a. Pemindai (tiap 15 menit) membaca judul, tanggal, jam, tempat, tautan rapat
  b. Masuk menu "Undangan Email" → status "Perlu validasi" (+ peringatan bila bentrok)
  c. Admin / WR: Validasi & Jadwalkan (periksa & lengkapi data) → masuk agenda
     atau Abaikan (bisa dikembalikan)
```

## Fitur per peran

**Wakil Rektor**: tanda tangan elektronik ber-QR, beranda harian (agenda hari ini dengan progres persiapan, 7 hari ke depan), panel *Perlu Keputusan Anda*, *Undangan dari Email* untuk divalidasi, berkas menunggu tanda tangan, kalender bulanan berwarna per kategori, dokumentasi kegiatan.

**Admin Rektorat**: semua fitur WR ditambah verifikasi pengajuan, validasi undangan dari email, pembuatan agenda internal, pembukaan slot ketersediaan massal (rentang tanggal, hari, durasi, jeda; slot yang bentrok dilewati otomatis), manajemen berkas TTD, input dokumentasi, manajemen pengguna, riwayat email, pengaturan, dan ekspor CSV agenda.

**Dosen / Mahasiswa / Pihak Luar**: biodata, jadwal tersedia, formulir pengajuan 4 langkah, pelacakan status (Diajukan → Verifikasi → Keputusan → Terjadwal), notifikasi, perbaikan & pengiriman ulang jika diminta revisi, tombol tambah ke Google Calendar.

## Tanda Tangan Elektronik (TTE) dengan QR berlogo Esa Unggul

Wakil Rektor dapat menandatangani berkas secara elektronik sebagai pengganti tanda tangan basah.

Nama pada TTE: **Dr. Mury Kuswari, S.Pd., M.Si** (dapat diubah WR di *Profil Saya → Nama & gelar pada tanda tangan elektronik*).

**Menandatangani** (akun Wakil Rektor, atau admin atas mandat): buka *Berkas & Tanda Tangan* → **Tanda Tangani (TTE)**. Isi nomor surat bila ada, masukkan **kata sandi akun** sebagai konfirmasi, centang pernyataan persetujuan, lalu klik **Tanda Tangani Secara Elektronik**. Sistem akan:
1. membuat **kode TTE unik**, mis. `UEU-TTE-2026-7KQ2M9XA`;
2. menghitung **sidik jari SHA-256** setiap lampiran digital, sehingga perubahan berkas sekecil apa pun dapat diketahui;
3. mengunci data tersebut dengan **segel HMAC-SHA256** memakai kunci rahasia yang tersimpan di server (Script Properties `TTE_SECRET`). Data yang diubah langsung di spreadsheet akan terdeteksi sebagai **TIDAK SAH**;
4. membuat **kode QR dengan logo Esa Unggul kecil di tengah**. Kode QR memakai tingkat koreksi galat tertinggi (H), sehingga tetap terbaca walau tertutup logo;
5. memberi tahu pemohon lewat notifikasi dan email yang memuat kode verifikasi dan tombol *Cek Keabsahan*.

**Memakai hasil TTE:**
- **Unduh QR (PNG)**: cap TTE siap ditempel di Word/PDF pada posisi tanda tangan.
- **Lembar Pengesahan**: halaman resmi berkop UEU dengan QR pada blok tanda tangan. Dapat dicetak atau disimpan sebagai PDF untuk dilampirkan pada dokumen.

**Memeriksa keabsahan (siapa pun, tanpa login):** pindai QR dengan kamera HP. Cara lain: buka tautan *Cek keabsahan tanda tangan elektronik* di halaman masuk, lalu ketik kodenya. Hasil yang mungkin muncul:
- ✅ **TANDA TANGAN ELEKTRONIK SAH**: penanda tangan, jabatan, waktu, dokumen, nomor, dan segel terverifikasi.
- ❌ **TIDAK DITEMUKAN — TIDAK SAH**: kode tidak terdaftar (QR palsu atau buatan sendiri).
- ❌ **TIDAK SAH — DATA TIDAK UTUH**: data TTE diubah setelah ditandatangani.
- ⚠️ **TANDA TANGAN DICABUT**: dicabut oleh WR/admin, beserta alasannya.
- **Cocokkan berkas**: penerima dapat memilih berkas yang ia terima untuk dibandingkan sidik jarinya dengan berkas asli. Pemeriksaan berjalan di perangkat penerima, berkas tidak diunggah.

**TTE oleh admin (mandat Wakil Rektor).** Admin rektorat dapat membubuhkan TTE atas nama Wakil Rektor untuk mengesahkan sertifikat atau surat yang dibuat sekretariat.
- *Tambah Berkas* → unggah satu atau banyak berkas. Centang **"Satu berkas = satu dokumen"** untuk sertifikat atau piagam peserta, sehingga setiap berkas mendapat QR sendiri. Lalu klik **Simpan & Tanda Tangani**.
- **Tanda Tangani Massal** di halaman Berkas untuk mengesahkan banyak berkas yang menunggu sekaligus. Bila diisi awalan nomor, nomor urut ditambahkan otomatis (‑001, ‑002, …).
- Nama penanda tangan tetap Wakil Rektor. Nama admin pembubuh **tercatat dan tampil** di halaman verifikasi ("Dibubuhkan oleh … atas mandat penanda tangan").
- WR dapat **mencabut mandat** kapan saja di *Profil Saya → Izinkan admin rektorat membubuhkan TTE atas nama saya*. Hanya akun WR yang dapat mengubah pengaturan ini.

**Aturan keamanan:** TTE hanya dapat dibubuhkan oleh Wakil Rektor atau admin yang diberi mandat, dan selalu wajib dengan kata sandi. Data TTE tidak dapat dibuat atau dihapus lewat jalur lain, hanya dapat **dicabut**. Admin tetap dapat mencatat **TTD basah** untuk berkas yang ditandatangani manual.

> **Catatan hukum.** TTE ini termasuk *tanda tangan elektronik tidak tersertifikasi*. Menurut Pasal 11 UU ITE dan PP No. 71 Tahun 2019, tanda tangan semacam ini tetap memiliki kekuatan hukum selama memenuhi syaratnya: terkait hanya dengan penanda tangan, berada dalam kuasa penanda tangan, serta perubahan tanda tangan dan dokumen dapat diketahui. Sistem ini dirancang memenuhi syarat-syarat tersebut, dan cocok untuk surat internal, rekomendasi, pengesahan proposal, dan sejenisnya. Untuk dokumen yang memerlukan kekuatan pembuktian tertinggi (kontrak dengan pihak luar, ijazah, dokumen ke kementerian), gunakan **TTE tersertifikasi** dari Penyelenggara Sertifikasi Elektronik (PSrE) berinduk Kominfo, misalnya BSrE–BSSN. Sebaiknya terbitkan juga **SK/Peraturan Rektor** yang menetapkan TTE ber-QR ini sebagai pengganti tanda tangan basah di lingkungan UEU.

## Pengajuan Masuk (penanda ajuan baru)

- Beranda Wakil Rektor dan admin menampilkan kartu **Pengajuan Masuk** (lonceng berdering bila ada yang baru) dengan dua kolom terpisah: **Permohonan tanda tangan** dan **Bimbingan, meeting & kegiatan**. Ajuan yang belum dibuka diberi titik merah **baru** (tersimpan per akun di perangkat masing-masing).
- Menu *Pengajuan Masuk* punya pilihan **Semua jenis / Tanda tangan / Bimbingan, meeting & kegiatan**; ajuan baru tampil paling atas.
- Di Mode Server, data diperiksa otomatis tiap 90 detik dan muncul pemberitahuan bila ada ajuan baru.
- Pengajuan **tanda tangan** langsung punya tombol **Bubuhkan Tanda Tangan** (tanpa langkah "Setujui & Jadwalkan"): berkas lampiran terpilih otomatis, jenis yang diminta (tanda tangan / tanda tangan + cap / paraf) sudah terpilih dan bisa diganti. Bisa dilakukan Wakil Rektor atau admin rektorat (bila mandat aktif). Hasilnya mengikuti alur TTE yang sudah ada: tersimpan di Arsip Berkas TTD, dikirim ke email pemohon sebagai lampiran, dan dapat diunduh pemohon di dashboard.
- **Pratinjau & atur posisi sebelum ditandatangani.** Setelah mengisi kata sandi, tekan *Lanjut: Pratinjau & Atur Posisi*. Halaman berkas tampil apa adanya dengan kotak tanda tangan yang sudah **diletakkan otomatis** dan proporsional: di bawah baris *Mengetahui / Hormat kami / Menyetujui / Wakil Rektor* bila ada, atau di ruang kosong di bawah isi surat. Posisi bisa diatur **manual**: geser kotak, tarik titik oranye di sudut untuk mengubah ukuran (perbandingan tetap), pakai penggeser *Ukuran*, tombol *Kiri/Tengah/Kanan bawah*, tombol panah keyboard, pindah halaman, atau *Posisi otomatis* untuk kembali. Setelah **Setujui & Tanda Tangani**, berkas langsung ditandatangani tepat di posisi itu, dikirim ke email pemohon, dan tampil di dashboard pemohon. Untuk beberapa berkas, setiap berkas diatur sendiri. Pratinjau PDF memakai pdf.js (Apache-2.0) di `docs/lib/pdfjs/`.
- **Tanda tangan ulang.** Pada berkas yang sudah ditandatangani (detail berkas atau *Arsip Berkas TTD*), tekan **Tanda Tangan Ulang**, pilih *Tanda tangan* (perbaiki posisi/ukuran/jenis pada berkas yang sama) atau *Berkas direvisi* (unggah PDF/JPG/PNG baru), isi alasan, lalu tandatangani seperti biasa dengan pratinjau posisi. Kode TTE lama **dicabut otomatis setelah** tanda tangan baru berhasil dan tercatat "Diganti tanda tangan ulang …" di halaman verifikasi. Berkas lama tetap ada di *Riwayat tanda tangan sebelumnya*. Berkas baru dikirim ke email dan dashboard pemohon. Bila proses dihentikan di tengah jalan, tanda tangan lama tetap berlaku; buka berkasnya lalu pilih *Lanjutkan* atau *Batalkan*.
- **Empat jenis tanda tangan Wakil Rektor:** *Paraf*, *Tanda tangan*, *Cap*, dan *Barcode*. Paraf, tanda tangan, dan cap dibubuhkan **hanya gambarnya** (tanpa tulisan jabatan, nama, kode, atau catatan kaki); kode verifikasinya tetap tercatat di arsip dan metadata PDF. Barcode tetap memuat QR, nama, jabatan, dan kode verifikasi. Berkas lama berjenis *Tanda tangan + cap* tetap sah dan tampil seperti sebelumnya.
- **Tanda Tangani Berkas Saya.** WR (atau admin bermandat) dapat mengunggah berkas sendiri lalu menandatanganinya: tombol ada di Beranda (*Tanda Tangani Berkas*), menu *Berkas & Tanda Tangan*, dan *Arsip Berkas TTD*. Pilih berkas PDF/JPG/PNG (boleh beberapa), jenis tanda tangan (Paraf, Tanda tangan, Cap, Barcode), jenis dokumen, dan judul (opsional), lalu kata sandi → pratinjau & atur posisi → *Setujui & Tanda Tangani*. Hasilnya langsung bisa diunduh/dicetak dan tersimpan di Arsip Berkas TTD dengan kode verifikasi sendiri per berkas (tidak ada email yang dikirim).
- Spesimen tanda tangan, cap, dan paraf yang sudah diunggah di *Profil & Biodata* dipakai apa adanya; fitur ini tidak mengubah atau mengganti spesimen.

## Rapat, Notulen & Rapat Lanjutan

Menu **Rapat & Notulen** menampilkan semua rapat per **topik**, sehingga Wakil Rektor dapat melihat satu topik rapat secara utuh dari pertemuan pertama sampai terakhir.

**Mencatat notulen.** Setelah rapat berlangsung (atau saat klik **Tandai Selesai** pada agenda rapat), formulir **Notulen & Catatan Rapat** terbuka otomatis:
- Peserta yang hadir
- Poin penting pembahasan
- Keputusan / kesimpulan
- Tindak lanjut: tugas, PIC, dan tenggat. Setiap tindak lanjut bisa dicentang selesai.
- Unggah catatan: notulen PDF/Word, foto papan tulis, bahan paparan (boleh lebih dari satu). Di Mode Server, berkas tersimpan ke folder Drive dokumentasi.

Notulen juga dapat ditulis atau diubah kapan saja dari detail agenda (bagian *Notulen & catatan rapat*).

**Rapat lanjutan.** Klik **Simpan & Jadwalkan Rapat Lanjutan** (di formulir notulen), **Rapat Lanjutan** (di detail agenda yang selesai), atau **Jadwalkan Rapat Lanjutan** (di halaman rangkaian rapat). Sistem otomatis:
- **mengunci topik** agar sama dengan rapat sebelumnya, dan memberi nomor *Pertemuan ke-2, ke-3, …*;
- menyalin tempat, peserta, PIC, dan jam rapat sebelumnya, dengan tanggal usulan satu minggu kemudian (hari kerja);
- memasukkan **keputusan terakhir** dan **tindak lanjut yang belum selesai** ke keperluan rapat, serta menjadikannya daftar persiapan *Laporan tindak lanjut: …*.

**Melihat secara utuh.** Kartu setiap topik di menu *Rapat & Notulen* menunjukkan jumlah pertemuan (bulatan 1–2–3: hijau = selesai dengan notulen, garis putus-putus = terjadwal), jadwal berikutnya, keputusan terakhir, tindak lanjut terbuka, dan tanda *Notulen belum diisi*. Klik kartu untuk membuka **rangkaian rapat**: linimasa semua pertemuan lengkap dengan poin penting, keputusan, tindak lanjut, dan berkas. Rangkaian dapat **dicetak** sebagai notulen atau **disalin** sebagai ringkasan teks. Di Daftar Agenda, rapat lanjutan bertanda *Lanjutan ke-n* dan rapat bernotulen bertanda *Notulen*.

Notulen hanya dapat dilihat admin dan Wakil Rektor.

## Tugas & Tindak Lanjut (pengingat)

Menu **Tugas & Tindak Lanjut** mengumpulkan semua hal yang harus diselesaikan dalam satu daftar:

| Sumber | Cara menambah |
|---|---|
| **Follow-up agenda** | Buka detail agenda → bagian *Tindak lanjut agenda* → **Tambah Tindak Lanjut** |
| **Hasil diskusi** | Tombol **Tugas Baru** → jenis *Hasil diskusi*; tulis ringkasan diskusi di *Catatan* |
| **Dari notulen** | Otomatis: setiap butir *tindak lanjut* di notulen rapat langsung masuk daftar |
| **Tugas lain** | Kolom *Tambah tugas cepat* di atas daftar (cukup judul + tenggat) |

- Setiap tugas memiliki **tenggat** (tanggal dan jam opsional), **PIC**, **prioritas**, tautan ke agenda, dan jadwal **pengingat**: hari H, H-1, H-2, H-3, atau H-7.
- Daftar dikelompokkan menjadi **Terlambat, Hari ini, Besok, 7 hari ke depan, Nanti, Tanpa tenggat**. Tersedia tab, pencarian, saringan sumber/PIC, dan tombol **Salin Daftar** untuk ditempel ke WhatsApp atau email.
- Centang kotak untuk menandai selesai. Nama orang yang menyelesaikan dan waktunya akan tercatat. Mencentang butir dari notulen juga memperbarui notulennya.

**Pengingat muncul di:**
1. **Beranda**: kartu *Tugas & Tindak Lanjut* menampilkan tugas terlambat, jatuh tempo, dan yang sudah masuk jadwal pengingat, dan kalimat ringkasan hero menyebut jumlahnya.
2. **Menu samping**: angka di menu = tugas terlambat + jatuh tempo hari ini.
3. **Lonceng notifikasi** dan **pesan pengingat** saat masuk.
4. **Email ringkasan pagi 06.00 WIB** ke WR (Mode Server, setelah `pasangPengingat` dijalankan).

Tugas hanya terlihat oleh admin dan WR, tidak pernah dikirim ke akun pemohon. Pada instalasi lama, sheet `tasks` dibuat otomatis saat tugas pertama disimpan.

## Dokumentasi, Google Drive & Berita Website (AI pakar branding)

### Penyimpanan ke Google Drive
Semua foto dan berkas yang diunggah di menu **Dokumentasi Kegiatan** otomatis masuk ke folder Drive dokumentasi (`KONFIG.FOLDER_DOKUMENTASI`). Sistem membuat subfolder rapi per kegiatan:

```
Folder dokumentasi/
└── 2027/
    └── 2027-07-10 — Pelepasan Kontingen PIMNAS 2027/
        ├── foto-1.jpg, foto-2.jpg, …        (foto dikompres ±1600 px)
        ├── daftar-hadir.pdf, materi.pptx    (berkas pendukung)
        └── Publikasi Website/
            ├── Berita — <judul>.html        (siap tempel ke CMS website)
            └── Berita — <judul>.pdf
```

- Foto dan berkas dapat diunggah **banyak sekaligus**. Berkas dibagikan "siapa pun di esaunggul.ac.id yang memiliki tautan dapat melihat".
- Admin maupun WR dapat menginput dokumentasi. Pemohon tidak memiliki akses.
- Menghapus dokumentasi di dashboard **tidak** menghapus file di Drive (tetap sebagai arsip).
- Jika folder tidak dapat diakses, unggahan ditolak dengan pesan yang jelas. Periksa kembali izin Editor akun pemasang. Log `setup` juga menampilkan status folder ini.

### Publikasi website (branding)
Centang **Publikasikan di website (kebutuhan branding)** pada formulir dokumentasi. Kolom tambahan akan muncul:

| Kolom | Kegunaan |
|---|---|
| Nama kegiatan, tanggal, tempat, deskripsi, hasil & tindak lanjut, peserta | Data dasar berita (wajib: nama, tanggal, deskripsi) |
| Waktu kegiatan, penyelenggara/unit, jumlah peserta | Kelengkapan 5W+1H |
| Narasumber/tokoh | Disebut sesuai nama & jabatan yang diisi |
| Kutipan + sumber kutipan | Satu-satunya sumber kutipan langsung dalam berita |
| Pesan kunci/keunggulan | Nilai yang ingin ditonjolkan untuk citra UEU |
| Sasaran pembaca, nada tulisan | Menyesuaikan gaya bahasa |
| Kata kunci SEO, kontak humas | Untuk meta & penutup berita |

**Memilih foto:** setiap foto yang diunggah memiliki centang **Berita** (tampil di publikasi) dan tombol **★** (foto sampul). Foto dapat dipilih **lebih dari satu**, dan pilihan dapat diubah lagi di editor berita dari foto yang sudah diunggah.

### Berita otomatis oleh AI
Klik **Simpan & Buat Berita AI** (atau **Buat Berita dengan AI** di detail dokumentasi). AI bertindak sebagai **pakar branding & humas perguruan tinggi** dan menyusun:
judul, subjudul, lead (5W+1H), isi berita piramida terbalik (300–550 kata), kutipan, **keterangan untuk setiap foto terpilih** (AI melihat fotonya), meta deskripsi SEO, slug, kata kunci, tagar, dan caption media sosial.

Aturan yang dipegang AI: bahasa Indonesia baku, tidak mengarang fakta/angka/nama/kutipan, dan tidak mencantumkan nomor telepon atau email pribadi.

Setelah itu, berita terbuka di **editor** untuk ditinjau dan diubah. Status publikasi: *Draf → Menunggu persetujuan → Disetujui → Terbit di website* (isi tautan beritanya). Dari **Pratinjau**, berita dapat **Disalin sebagai HTML** (tempel ke editor website mode HTML), **Disalin sebagai teks**, atau **Disimpan ke Drive** (HTML + PDF di subfolder *Publikasi Website*).

> AI membantu menyusun draf. **Selalu tinjau** nama, gelar, dan angka sebelum menerbitkan.

### Mengaktifkan penulis berita AI (Claude API)
1. Buat kunci API di **https://platform.claude.com** (akun Console Anthropic milik kampus) → *API Keys* → *Create Key*. Pemakaian ditagih per token (satu berita umumnya hanya beberapa sen dolar AS).
2. Di editor Apps Script: ⚙️ **Project Settings → Script Properties → Add script property**.
   - Property: `ANTHROPIC_API_KEY`
   - Value: kunci API tersebut
3. Simpan. Pastikan `appsscript.json` terbaru (berisi izin `script.external_request`), lalu **Deploy → Manage deployments → New version**. Saat pertama kali dipakai, izinkan akses "Connect to an external service".

Kunci hanya tersimpan di server (Script Properties) dan tidak pernah dikirim ke browser. Selama kunci belum dipasang, tombol AI tetap berfungsi tetapi menghasilkan **draf template otomatis** dari data yang diisi.

Data yang dikirim ke AI hanya isi dokumentasi kegiatan tersebut dan foto yang dicentang **Berita** (maks. 6 foto). Tidak ada data pemohon, email, atau agenda lain yang dikirim.

## Privasi jadwal Wakil Rektor

Pemohon (mahasiswa, dosen, pihak luar) hanya melihat **jam yang sudah terisi** sebagai "Sudah ada agenda". Judul, tempat, dan peserta kegiatan tidak pernah dikirim ke mereka. Saat menambah atau mengubah agenda, admin dapat memilih **keterangan umum** yang boleh dilihat pemohon, misalnya Mengajar, Rapat Pimpinan, Meeting Biro, Rapat Koordinasi, Tugas Luar Kampus, Dinas Luar Kota, Menerima Tamu, Kegiatan Kemahasiswaan, Bimbingan Mahasiswa, Ujian / Sidang, Acara Seremonial, atau Tidak di Kantor. Admin juga bisa mengisi keterangan sendiri (maks. 40 karakter). Jika pemohon mengusulkan waktu yang bentrok, sistem memberi peringatan.

## Keamanan & privasi

- Kata sandi disimpan dalam bentuk hash SHA-256, bukan teks asli.
- Server memeriksa hak akses setiap permintaan. Pemohon hanya dapat melihat pengajuan dan notifikasinya sendiri, tidak dapat melihat agenda WR, tidak dapat menyetujui pengajuan, tidak dapat mengubah perannya, dan hanya dapat mengirim email tanda terima ke alamatnya sendiri.
- Berkas di Google Drive dibagikan terbatas ke domain esaunggul.ac.id.
- Database (Google Sheets) dan folder Drive hanya dapat diakses pemilik akun pemasang dan akun pemindai email (mury@esaunggul.ac.id). Jangan bagikan spreadsheet tersebut ke pihak lain.
- Undangan dari email hanya terlihat oleh admin dan Wakil Rektor, tidak pernah oleh pemohon.
- Halaman verifikasi TTE hanya menampilkan data yang diperlukan untuk memeriksa keabsahan (tanpa email, catatan, atau data pemohon). Jangan pernah membagikan nilai `TTE_SECRET`.
- Kunci AI (`ANTHROPIC_API_KEY`) hanya disimpan di Script Properties. Jangan menulisnya di kode atau membagikannya.
- Lupa kata sandi admin: ubah email & sandi di fungsi `resetSandiManual()` pada Code.gs, lalu jalankan dari editor.

## Batasan yang perlu diketahui

- Kuota email Google Workspace ±1.500 penerima/hari (lebih dari cukup untuk kebutuhan ini).
- Satu entri data maksimal ±49.000 karakter. Foto & berkas disimpan di Drive, sehingga batas ini aman.
- Pembacaan otomatis undangan bersifat bantuan. Surat dengan format tidak lazim (mis. tanggal hanya ada di lampiran PDF/gambar) bisa terbaca tanpa tanggal/jam dan diberi tanda *Perlu dicek*. Selalu periksa sebelum menyimpan.
- Pemindai hanya melihat email 3 hari terakhir di Kotak Masuk. Email yang sudah diarsipkan sebelum terpindai tidak ikut terbaca.
- Pembuatan berita AI berlangsung ±10–40 detik. Bila muncul pesan batas waktu atau "layanan AI menolak permintaan", coba lagi beberapa saat kemudian.
- Thumbnail foto Drive hanya tampil bagi pengguna yang masuk dengan akun @esaunggul.ac.id. Untuk website publik, unggah ulang foto terpilih ke CMS website atau ubah berbagi folder *Publikasi Website* menjadi publik.
- Tautan Google Meet tidak dibuat otomatis. Admin menempelkan tautan rapat saat menyetujui pengajuan daring.
- Pihak luar yang tidak memakai akun Google tetap menerima undangan kalender sebagai lampiran email (.ics) yang bisa ditambahkan ke Outlook/iPhone.
