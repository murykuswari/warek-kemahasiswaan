# Agenda & Layanan Wakil Rektor Bidang Kemahasiswaan — Universitas Esa Unggul

Dashboard untuk menjadwalkan agenda, pertemuan, bimbingan, undangan kegiatan, permohonan tanda tangan berkas, dan dokumentasi kegiatan Wakil Rektor Bidang Kemahasiswaan.

- `index.html`: aplikasi lengkap. Buka langsung di browser untuk Mode Demo.
- `apps-script/index.html`: **pemuat kecil** untuk Apps Script. Aplikasi lengkap diambil dari https://warekesaunggul.com/app/ (diterbitkan otomatis dari `index.html`), jadi perubahan tampilan tidak perlu disalin ke Apps Script lagi. Catatan: penyaring HTML Apps Script menghapus teks setelah `//` di luar string, jadi jangan menaruh aplikasi lengkap langsung di Apps Script.
- `apps-script/`: backend Google Apps Script (Google Sheets, Gmail, Google Calendar, Drive).
- `apps-script/PemindaiEmail.gs`: email undangan dan permintaan tanda tangan yang masuk ke mury@esaunggul.ac.id otomatis tampil di dashboard. Undangan divalidasi menjadi agenda; permintaan TTD langsung ditandatangani (TTE). Setelah itu dibalas dengan surat formal dari Gmail WR.
- Tanda tangan elektronik (TTE): QR berlogo Esa Unggul + halaman verifikasi publik sebagai pengganti tanda tangan basah, atas nama Dr. Mury Kuswari, S.Pd., M.Si. Admin dapat membubuhkan TTE atas mandat WR (sertifikat massal). Contoh: `contoh-TTE-UEU-TTE-2026-DEMO0001.png`.
- Notulen rapat (poin penting, keputusan, tindak lanjut ber-PIC & tenggat, unggah catatan) dan **rapat lanjutan** dengan topik terkunci. Menu *Rapat & Notulen* menampilkan setiap topik rapat secara utuh dari pertemuan pertama sampai terakhir.
- **Tugas & Tindak Lanjut** dari agenda, hasil diskusi, dan notulen, dengan tenggat, PIC, prioritas, dan pengingat (H-0 s.d. H-7). Muncul di Beranda, lonceng notifikasi, dan email ringkasan pagi WR.
- Dokumentasi kegiatan tersimpan otomatis ke folder Google Drive dokumentasi (subfolder per kegiatan). Ada opsi **Publikasi website (branding)**: AI pakar branding (Claude) mengolah data kegiatan menjadi berita siap terbit, dengan banyak foto yang bisa dipilih dari foto yang sudah diunggah, editor, status persetujuan, salin HTML, dan simpan ke Drive.
- `docs/`: situs untuk domain **https://warekesaunggul.com** (GitHub Pages), diterbitkan otomatis oleh GitHub Actions setiap ada perubahan di `main`. URL Apps Script cukup diisi di variabel repo `APPS_SCRIPT_URL`; selama kosong tampil Mode Demo di `/demo/`.
- `.github/workflows/`: deploy otomatis situs (GitHub Pages) dan backend Apps Script (clasp). Lihat `PANDUAN-PEMASANGAN.md`.
- `PANDUAN-PEMASANGAN.md`: langkah pemasangan Mode Server dan alur kerja.

- Akun: **Lupa kata sandi** di halaman masuk (kode verifikasi 6 digit dikirim ke email, berlaku 15 menit, maks. 5 percobaan) dan **Ganti kata sandi** di *Profil Saya* (wajib sandi lama). Setiap perubahan sandi dikirimi notifikasi email.

Peran: Wakil Rektor, Admin Rektorat, Dosen, Mahasiswa, Pihak Luar.
