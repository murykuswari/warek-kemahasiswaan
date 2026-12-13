# Sistem Agenda & Layanan Wakil Rektor Bidang Kemahasiswaan — Universitas Esa Unggul

Dashboard untuk mengelola jadwal Wakil Rektor (WR) Bidang Kemahasiswaan: agenda, rapat, bimbingan, audiensi, undangan kegiatan, permohonan tanda tangan berkas, dan dokumentasi kegiatan. Setelah pengajuan disetujui, pemohon otomatis menerima **email konfirmasi** dan **undangan Google Calendar**. Email undangan yang masuk ke **mury@esaunggul.ac.id** juga otomatis tampil di dashboard dan tinggal divalidasi menjadi agenda.

## Isi folder

| File | Fungsi |
|---|---|
| `index.html` | Seluruh aplikasi (tampilan + logika) dalam satu file. Logo Esa Unggul sudah tertanam. |
| `apps-script/Code.gs` | Backend Google Apps Script: database Google Sheets, Gmail, Google Calendar, Drive. |
| `apps-script/PemindaiEmail.gs` | Pemindai Gmail WR: email undangan → menu *Undangan Email* di dashboard. Dipasang di akun mury@esaunggul.ac.id. |
| `contoh-TTE-UEU-TTE-2026-DEMO0001.png` | Contoh cap tanda tangan elektronik (QR berlogo Esa Unggul) siap tempel. |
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
   - `SANDI_AWAL`: kata sandi awal akun admin & WR (wajib diganti setelah masuk pertama kali).
   - `CALENDAR_ID` (opsional): ID kalender bersama bila tidak ingin memakai kalender utama.
   - `EMAIL_UNDANGAN`: kotak email yang dipindai untuk undangan (bawaan: `mury@esaunggul.ac.id`). Akun ini otomatis diberi akses edit ke database saat `setup`.
6. Pilih fungsi **`setup`** di toolbar, lalu klik **Run**. Izinkan akses (Sheets, Drive, Gmail, Calendar). Lihat *Execution log*: tautan database dan akun yang dibuat akan tampil di sana.
7. **Deploy → New deployment → Select type: Web app**
   - *Execute as*: **Me**
   - *Who has access*: **Anyone** (agar mahasiswa & pihak luar bisa membuka). Jika kebijakan Workspace kampus tidak mengizinkan pilihan ini, pilih *Anyone within Universitas Esa Unggul*. Dengan pilihan itu, pihak luar tidak bisa mengakses.
   - Klik **Deploy**, lalu salin **Web app URL**. Tautan inilah yang dibagikan ke pengguna (bisa dipendekkan, mis. `s.id/agenda-warek`).
8. (Opsional) Jalankan fungsi **`pasangPengingat`** sekali. Sistem akan mengirim email **ringkasan agenda harian ke WR** setiap pukul 06.00 WIB dan **pengingat H-1 ke pemohon**.
9. Masuk sebagai admin (email akun pemasang + `SANDI_AWAL`), lalu segera **ganti kata sandi** di *Profil Saya*. Lakukan hal yang sama untuk akun WR.
10. Di *Profil Saya*, admin mengisi **nama lengkap** dan **nama sapaan** (mis. *Bu Sari*). Setiap kali masuk, sistem menyapa sesuai nama tersebut.

11. (Opsional, disarankan) Pasang **pemindai email undangan**. Lihat bagian berikutnya.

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

## Privasi jadwal Wakil Rektor

Pemohon (mahasiswa, dosen, pihak luar) hanya melihat **jam yang sudah terisi** sebagai "Sudah ada agenda". Judul, tempat, dan peserta kegiatan tidak pernah dikirim ke mereka. Saat menambah atau mengubah agenda, admin dapat memilih **keterangan umum** yang boleh dilihat pemohon, misalnya Mengajar, Rapat Pimpinan, Meeting Biro, Rapat Koordinasi, Tugas Luar Kampus, Dinas Luar Kota, Menerima Tamu, Kegiatan Kemahasiswaan, Bimbingan Mahasiswa, Ujian / Sidang, Acara Seremonial, atau Tidak di Kantor. Admin juga bisa mengisi keterangan sendiri (maks. 40 karakter). Jika pemohon mengusulkan waktu yang bentrok, sistem memberi peringatan.

## Keamanan & privasi

- Kata sandi disimpan dalam bentuk hash SHA-256, bukan teks asli.
- Server memeriksa hak akses setiap permintaan. Pemohon hanya dapat melihat pengajuan dan notifikasinya sendiri, tidak dapat melihat agenda WR, tidak dapat menyetujui pengajuan, tidak dapat mengubah perannya, dan hanya dapat mengirim email tanda terima ke alamatnya sendiri.
- Berkas di Google Drive dibagikan terbatas ke domain esaunggul.ac.id.
- Database (Google Sheets) dan folder Drive hanya dapat diakses pemilik akun pemasang dan akun pemindai email (mury@esaunggul.ac.id). Jangan bagikan spreadsheet tersebut ke pihak lain.
- Undangan dari email hanya terlihat oleh admin dan Wakil Rektor, tidak pernah oleh pemohon.
- Halaman verifikasi TTE hanya menampilkan data yang diperlukan untuk memeriksa keabsahan (tanpa email, catatan, atau data pemohon). Jangan pernah membagikan nilai `TTE_SECRET`.
- Lupa kata sandi admin: ubah email & sandi di fungsi `resetSandiManual()` pada Code.gs, lalu jalankan dari editor.

## Batasan yang perlu diketahui

- Kuota email Google Workspace ±1.500 penerima/hari (lebih dari cukup untuk kebutuhan ini).
- Satu entri data maksimal ±49.000 karakter. Foto & berkas disimpan di Drive, sehingga batas ini aman.
- Pembacaan otomatis undangan bersifat bantuan. Surat dengan format tidak lazim (mis. tanggal hanya ada di lampiran PDF/gambar) bisa terbaca tanpa tanggal/jam dan diberi tanda *Perlu dicek*. Selalu periksa sebelum menyimpan.
- Pemindai hanya melihat email 3 hari terakhir di Kotak Masuk. Email yang sudah diarsipkan sebelum terpindai tidak ikut terbaca.
- Tautan Google Meet tidak dibuat otomatis. Admin menempelkan tautan rapat saat menyetujui pengajuan daring.
- Pihak luar yang tidak memakai akun Google tetap menerima undangan kalender sebagai lampiran email (.ics) yang bisa ditambahkan ke Outlook/iPhone.
