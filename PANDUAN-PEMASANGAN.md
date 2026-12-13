# Sistem Agenda & Layanan Wakil Rektor Bidang Kemahasiswaan — Universitas Esa Unggul

Dashboard untuk mengelola jadwal Wakil Rektor (WR) Bidang Kemahasiswaan: agenda, rapat, bimbingan, audiensi, undangan kegiatan, permohonan tanda tangan berkas, dan dokumentasi kegiatan. Setelah pengajuan disetujui, pemohon otomatis menerima **email konfirmasi** dan **undangan Google Calendar**.

## Isi folder

| File | Fungsi |
|---|---|
| `index.html` | Seluruh aplikasi (tampilan + logika) dalam satu file. Logo Esa Unggul sudah tertanam. |
| `apps-script/Code.gs` | Backend Google Apps Script: database Google Sheets, Gmail, Google Calendar, Drive. |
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
   - `SANDI_AWAL`: kata sandi awal akun admin & WR (wajib diganti setelah masuk pertama kali).
   - `CALENDAR_ID` (opsional): ID kalender bersama bila tidak ingin memakai kalender utama.
6. Pilih fungsi **`setup`** di toolbar, lalu klik **Run**. Izinkan akses (Sheets, Drive, Gmail, Calendar). Lihat *Execution log*: tautan database dan akun yang dibuat akan tampil di sana.
7. **Deploy → New deployment → Select type: Web app**
   - *Execute as*: **Me**
   - *Who has access*: **Anyone** (agar mahasiswa & pihak luar bisa membuka). Jika kebijakan Workspace kampus tidak mengizinkan pilihan ini, pilih *Anyone within Universitas Esa Unggul*. Dengan pilihan itu, pihak luar tidak bisa mengakses.
   - Klik **Deploy**, lalu salin **Web app URL**. Tautan inilah yang dibagikan ke pengguna (bisa dipendekkan, mis. `s.id/agenda-warek`).
8. (Opsional) Jalankan fungsi **`pasangPengingat`** sekali. Sistem akan mengirim email **ringkasan agenda harian ke WR** setiap pukul 06.00 WIB dan **pengingat H-1 ke pemohon**.
9. Masuk sebagai admin (email akun pemasang + `SANDI_AWAL`), lalu segera **ganti kata sandi** di *Profil Saya*. Lakukan hal yang sama untuk akun WR.
10. Di *Profil Saya*, admin mengisi **nama lengkap** dan **nama sapaan** (mis. *Bu Sari*). Setiap kali masuk, sistem menyapa sesuai nama tersebut.

> **Memperbarui aplikasi:** setelah mengubah kode, pilih **Deploy → Manage deployments → ✏️ → Version: New version → Deploy**. URL tetap sama.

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
```

## Fitur per peran

**Wakil Rektor**: beranda harian (agenda hari ini dengan progres persiapan, 7 hari ke depan), panel *Perlu Keputusan Anda*, berkas menunggu tanda tangan, kalender bulanan berwarna per kategori, dokumentasi kegiatan.

**Admin Rektorat**: semua fitur WR ditambah verifikasi pengajuan, pembuatan agenda internal, pembukaan slot ketersediaan massal (rentang tanggal, hari, durasi, jeda; slot yang bentrok dilewati otomatis), manajemen berkas TTD, input dokumentasi, manajemen pengguna, riwayat email, pengaturan, dan ekspor CSV agenda.

**Dosen / Mahasiswa / Pihak Luar**: biodata, jadwal tersedia, formulir pengajuan 4 langkah, pelacakan status (Diajukan → Verifikasi → Keputusan → Terjadwal), notifikasi, perbaikan & pengiriman ulang jika diminta revisi, tombol tambah ke Google Calendar.

## Privasi jadwal Wakil Rektor

Pemohon (mahasiswa, dosen, pihak luar) hanya melihat **jam yang sudah terisi** sebagai "Sudah ada agenda". Judul, tempat, dan peserta kegiatan tidak pernah dikirim ke mereka. Saat menambah atau mengubah agenda, admin dapat memilih **keterangan umum** yang boleh dilihat pemohon, misalnya Mengajar, Rapat Pimpinan, Meeting Biro, Rapat Koordinasi, Tugas Luar Kampus, Dinas Luar Kota, Menerima Tamu, Kegiatan Kemahasiswaan, Bimbingan Mahasiswa, Ujian / Sidang, Acara Seremonial, atau Tidak di Kantor. Admin juga bisa mengisi keterangan sendiri (maks. 40 karakter). Jika pemohon mengusulkan waktu yang bentrok, sistem memberi peringatan.

## Keamanan & privasi

- Kata sandi disimpan dalam bentuk hash SHA-256, bukan teks asli.
- Server memeriksa hak akses setiap permintaan. Pemohon hanya dapat melihat pengajuan dan notifikasinya sendiri, tidak dapat melihat agenda WR, tidak dapat menyetujui pengajuan, tidak dapat mengubah perannya, dan hanya dapat mengirim email tanda terima ke alamatnya sendiri.
- Berkas di Google Drive dibagikan terbatas ke domain esaunggul.ac.id.
- Database (Google Sheets) dan folder Drive hanya dapat diakses pemilik akun pemasang. Jangan bagikan spreadsheet tersebut.
- Lupa kata sandi admin: ubah email & sandi di fungsi `resetSandiManual()` pada Code.gs, lalu jalankan dari editor.

## Batasan yang perlu diketahui

- Kuota email Google Workspace ±1.500 penerima/hari (lebih dari cukup untuk kebutuhan ini).
- Satu entri data maksimal ±49.000 karakter. Foto & berkas disimpan di Drive, sehingga batas ini aman.
- Tautan Google Meet tidak dibuat otomatis. Admin menempelkan tautan rapat saat menyetujui pengajuan daring.
- Pihak luar yang tidak memakai akun Google tetap menerima undangan kalender sebagai lampiran email (.ics) yang bisa ditambahkan ke Outlook/iPhone.
