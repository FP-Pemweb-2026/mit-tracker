# Product Requirements Document (PRD)
# Sistem Pelacakan & Manajemen Kegiatan MIT

| Atribut | Detail |
| :--- | :--- |
| **Nama Produk** | Sistem Pelacakan MIT (MIT Tracker) |
| **Versi Dokumen** | v2.1 (Revisi: Ketersediaan Mingguan Avail/Tutup, Request Jadwal oleh Maba + Pilih Teman Maba, Kelompok Warga Lintas Angkatan + Multi-Warga Fleksibel, Threshold per Angkatan, & Auto-Save TTD) |
| **Konteks** | Final Project Pemrograman Web (PEMWEB) |
| **Target Pengguna** | Panitia (Admin), Warga, Mahasiswa Baru (Maba) |
| **Status** | Terverifikasi dengan Dokumen Rules & Spreadsheet MIT |

---

## 1. Ringkasan Eksekutif

**Sistem Pelacakan MIT (MIT Tracker)** adalah aplikasi berbasis web yang dirancang untuk menggantikan proses pencatatan manual (*Google Sheets* mingguan terpisah dan SPS yang rumit) dalam kegiatan **MIT** mahasiswa baru dengan warga.

Aplikasi ini menyatukan:
1. Pengelolaan **Kelompok Warga** (grup/tim MIT lintas angkatan, mis. Kelompok 1–24+, lengkap dengan PIC dan aturan kelompok) serta **Threshold Minimal per Angkatan Warga** oleh Admin (contoh: `2022: 4`, `2023: 24`, `2024: 72`).
2. Pengaturan **Ketersediaan Mingguan Kelompok/Warga** secara ringkas: warga cukup menandai apakah kelompoknya **Avail** atau **Tidak Avail** pada minggu tersebut (tidak perlu membuat banyak slot jam satu per satu), lengkap dengan catatan ketersediaan umum.
3. **Request Jadwal oleh Maba (Solo atau Kelompok Maba)**: maba mencari kelompok/warga yang berstatus **Avail**, mengusulkan **tanggal & jam pertemuan**, serta dapat **memilih teman Maba lain** yang ikut dalam satu forum pertemuan yang sama.
4. **ACC & Penentuan Warga Peserta Fleksibel**: warga menerima/menyesuaikan usulan jadwal maba (tanggal/jam final, lokasi & Google Maps), serta memilih secara fleksibel siapa saja warga yang hadir (**checklist anggota kelompok** + opsi **tambah warga lain di luar kelompok**).
5. **Dashboard To-Do**, **Konfirmasi Selesai dengan Auto-Save Tanda Tangan Digital**, **Notifikasi Real-Time (SSE)**, serta pelaporan progres mingguan (`x/8`) dan **Threshold per Angkatan** secara *real-time*.

> **Catatan Ruang Lingkup:** Pencatatan detail isi pertemuan/wawancara dan dokumentasi foto fisik tetap dilakukan di buku MIT fisik. Sistem ini **tidak menggunakan fitur logbook** dan berfokus pada ketersediaan, pengajuan jadwal, persetujuan (ACC), pengingat pertemuan, verifikasi tanda tangan, serta pelaporan progres secara *real-time*.

---

## 2. Latar Belakang & Analisis Masalah

### 2.1 Kondisi Saat Ini (Berdasarkan Rules & Spreadsheet MIT)
Dalam pelaksanaan kegiatan MIT, mahasiswa baru (maba) diwajibkan bertemu dengan warga secara tatap muka dan mencatat hasil pertemuan beserta tanda tangannya. Berdasarkan ketentuan resmi pada *Rules MIT*:
1. Maba wajib menemui total warga sesuai ketentuan (contoh: **100 warga**) dan **memenuhi threshold minimal di setiap angkatan warga** (contoh: `2022: 4 warga`, `2023: 24 warga`, `2024: 72 warga`).
2. Setiap maba wajib menemui **minimal 8 warga setiap minggunya** (sanksi pengurangan *life point* jika kurang tanpa alasan jelas).
3. Warga tergabung dalam **Kelompok Warga** (misal Kelompok 1 sampai 24+, beranggotakan beberapa warga dan **boleh lintas angkatan**) yang masing-masing memiliki **PIC (kontak)** dan **rules kelompok** sendiri.
4. Dalam praktiknya, warga tidak membuat slot jam satu per satu — kelompok warga cukup menginformasikan apakah minggu itu **bisa menerima MIT (Avail)** beserta catatan waktu luang umum, lalu **maba (sering kali dalam grup 2–4 maba)** yang menghubungi/mengajukan usulan tanggal & jam pertemuan.
5. Dalam 1 minggu, seorang warga maksimal menandatangani buku dari **12 maba**, dan 1 sesi forum MIT umumnya terdiri dari **maksimal 4 maba** (fleksibel sesuai kesepakatan). Sesi MIT berakhir maksimal pukul **22.00 WIB**, durasi minimal **30 menit**, dan lokasi maksimal radius **5 KM dari ITS**.
6. Pada satu pertemuan MIT, warga yang hadir bersifat fleksibel: bisa seluruh anggota kelompok, sebagian anggota kelompok, maupun tambahan warga dari luar kelompok.
7. Nama maba **dilarang dicantumkan** pada jadwal sebelum mendapat **persetujuan (ACC)** dari warga/PIC.

### 2.2 Pemetaan Masalah ke Solusi

| No | Masalah Saat Ini | Dampak | Solusi dalam Sistem |
| :-: | :--- | :--- | :--- |
| 1 | Sistem sebelumnya (SPS) terasa rumit digunakan | Pengguna enggan memperbarui data secara rutin | Antarmuka web responsif berbasis peran (*role-based dashboard*) dengan alur kerja ringkas |
| 2 | Panitia kesulitan memantau kelompok/warga mana yang sedang avail minggu ini | Distribusi maba tidak merata; warga aktif/pasif sulit terlacak | Status **Avail / Tidak Avail** per kelompok warga per minggu + Dashboard Monitoring Admin |
| 3 | Pengajuan jadwal lewat chat & sheets tidak terstruktur, apalagi saat maba datang berkelompok | Salah catat peserta maba, lupa jadwal, dan nama diisi sebelum ACC | Maba mengajukan **Request Jadwal** (+ pilih teman Maba dalam 1 grup) → **ACC Warga (+ Lokasi & GMaps)** → otomatis masuk **Dashboard To-Do** semua peserta |
| 4 | Kehadiran warga di tiap sesi fleksibel (sebagian kelompok / gabung warga luar) | Maba bingung siapa saja warga & angkatan apa yang akan ditemui | **Checklist anggota kelompok + tambah warga luar kelompok** pada ketersediaan & saat ACC, dengan info angkatan yang transparan |
| 5 | Rekap threshold per angkatan manual & warga harus menggambar TTD berulang-ulang | Rawan salah hitung angkatan dan merepotkan saat konfirmasi banyak maba | Kalkulasi otomatis **Threshold per Angkatan** + **Auto-Save TTD Digital** (1 klik pakai TTD tersimpan) |

---

## 3. Tujuan Produk & Metrik Keberhasilan

### 3.1 Tujuan Produk
- Menyederhanakan alur ketersediaan warga (**cukup set Avail / Tidak Avail per minggu**) dan pengajuan jadwal oleh Maba (solo maupun berkelompok) tanpa *spreadsheet* manual.
- Memberikan transparansi daftar kelompok yang sedang **Avail**, anggota warga & angkatan masing-masing, PIC, serta rules kelompok.
- Memastikan perhitungan progres mingguan (`x/8`) dan **Threshold per Angkatan** (mis. `2022: x/4`, `2023: x/24`, `2024: x/72`) selalu akurat secara *real-time*.
- Mempercepat pengesahan TTD di lapangan dengan **Auto-Save TTD Digital** dan **Notifikasi Real-Time (SSE)**.

### 3.2 Metrik Keberhasilan (Success Metrics)
- **100%** jadwal pertemuan resmi berasal dari request maba yang sudah di-ACC warga.
- **Pembaruan Real-Time:** Total TTD sah, progres mingguan, threshold per angkatan, dan notifikasi lonceng langsung terbarui tanpa refresh manual.
- **Efisiensi di Lapangan:** Warga mengatur status avail mingguan dalam **1 klik**, dan mengonfirmasi TTD sah maba berikutnya dengan TTD tersimpan dalam **≤ 2 klik**.

---

## 4. Peran Pengguna & Hak Akses (User Roles)

Sistem memiliki **3 peran utama** dengan pemisahan hak akses (*Role-Based Access Control / RBAC*):

| Fitur / Modul | Admin (Panitia) | Warga | Maba |
| :--- | :---: | :---: | :---: |
| CRUD Kelompok Warga (Nama, PIC, Kontak PIC, Rules Kelompok) | ✅ | ❌ | ❌ |
| Manajemen Threshold Minimal per Angkatan & Aturan Warning MIT | ✅ | ❌ | ❌ |
| Manajemen Periode Mingguan (Week Config) | ✅ | ❌ | ❌ |
| CRUD & Import Akun (Warga + Angkatan + Kelompok, & Maba) | ✅ | ❌ | ❌ |
| Monitoring Status Keaktifan Warga/Kelompok per Minggu | ✅ | ❌ | ❌ |
| Reporting Progres MIT Maba (Mingguan & Threshold Angkatan) + Export | ✅ | ❌ | ❌ |
| Mengatur Status Ketersediaan Mingguan Kelompok (`Avail` / `Tidak Avail` + Catatan + Checklist Default Warga) | ❌ (Read-Only) | ✅ | ❌ |
| Melihat Daftar Kelompok/Warga yang `Avail` (Filter Angkatan, Kelompok, Minggu) | ✅ | ✅ (Kelompok Sendiri) | ✅ |
| Mengajukan Request Jadwal MIT (Usul Tanggal/Jam + Pilih Teman Maba) & Membatalkan | ❌ | ❌ | ✅ |
| ACC / Tolak Request Jadwal + Pilih Warga Peserta (Checklist Kelompok + Warga Luar) + Lokasi & GMaps | ❌ | ✅ | ❌ |
| Dashboard To-Do / Reminder + Modal Detail (Daftar Maba, Daftar Warga, Tempat, GMaps) | ❌ | ✅ | ✅ |
| Konfirmasi Selesai & TTD Sah (+ Auto-Save / Pilih TTD Tersimpan) | ✅ (Override/Audit) | ✅ | ❌ |
| Melihat Total TTD, Progres Mingguan (`x/8`) & Tracker Threshold Angkatan | ✅ (Semua Maba) | ❌ | ✅ (Milik Sendiri) |
| Notifikasi In-App Real-Time (SSE) | ✅ | ✅ | ✅ |

---

## 5. Aturan Bisnis (Business Rules)

1. **Target Mingguan Maba:** Setiap maba wajib memperoleh minimal **8 tanda tangan warga terverifikasi per minggu** (default `8`, dapat dikonfigurasi oleh Admin per periode minggu).
2. **Threshold per Angkatan Warga (Menggantikan Komposisi Kelompok):**
   - Setiap akun `WARGA` memiliki atribut **`angkatan`** (tahun angkatan, mis. `2022`, `2023`, `2024`).
   - Admin menetapkan **Threshold Minimal per Angkatan** (contoh: `2022 = 4`, `2023 = 24`, `2024 = 72`; total target = penjumlahan seluruh threshold angkatan, mis. `100` warga).
   - Maba dinyatakan memenuhi syarat threshold apabila di **setiap angkatan** (dengan threshold > 0), jumlah warga unik yang sudah memberi TTD sah mencapai `>= target_min_warga` angkatan tersebut.
3. **Kelompok Warga (Grup MIT Lintas Angkatan):**
   - **Kelompok Warga** adalah tim/grup warga untuk melaksanakan MIT bersama (mis. `Kelompok 1` s.d. `Kelompok 24+`).
   - Anggota dalam satu kelompok **boleh lintas angkatan** (campuran berbagai angkatan).
   - Setiap kelompok dapat memiliki **PIC**, **Kontak PIC**, dan **Rules/Aturan Kelompok** (ditampilkan ke Maba sebelum mengajukan request). Kelompok Warga **tidak** memiliki target komposisi sendiri.
4. **Ketersediaan Mingguan Kelompok/Warga (Avail / Tidak Avail):**
   - Warga **tidak perlu membuat slot tanggal/jam spesifik satu per satu**.
   - Pada setiap minggu (`MingguMit`), kelompok warga cukup mengatur status **`AVAIL` (Buka MIT)** atau **`TIDAK AVAIL` (Tutup)**, dilengkapi dengan:
     - **Checklist default anggota kelompok yang avail** minggu itu (semua anggota atau sebagian) + opsi **tambah warga luar kelompok**,
     - **Catatan ketersediaan umum** (mis. *"Weekdays setelah maghrib, maks 2 pertemuan/minggu"*).
   - Hanya kelompok/warga yang berstatus **`AVAIL`** pada minggu terpilih yang dapat menerima pengajuan request jadwal dari Maba.
5. **Pengajuan Jadwal oleh Maba (Solo atau Kelompok MIT Maba):**
   - Maba memilih kelompok/warga yang berstatus **`AVAIL`** lalu mengusulkan sendiri **Tanggal**, **Jam Mulai – Jam Selesai**, **Lokasi Usulan (opsional)**, dan **Catatan**.
   - **Pilih Anggota Kelompok Maba (Multi-User Maba):**
     - Saat mengajukan request, maba pengaju dapat memilih **0 atau beberapa akun Maba lain** yang ikut dalam sesi pertemuan tersebut.
     - Pengaju tercatat sebagai perwakilan (`diajukan_oleh_id`), dan seluruh maba dalam 1 pengajuan terhubung dalam 1 pertemuan yang sama (1 kali pengajuan, tidak perlu masing-masing maba mengirim request terpisah).
6. **Aturan Batas Bersifat Warning (Non-Blocking) & Dapat Diubah Admin:**
   - Seluruh batas anjuran dari *Rules MIT* bersifat **peringatan visual (*soft warning*)**, **bukan blokir keras**, sehingga alur lapangan tetap fleksibel:
     - **Anjuran Maks. Maba per Forum** (default `4` maba): jika maba memilih anggota grup melebihi batas ini, sistem menampilkan *warning* di form request namun **tetap mengizinkan submit**.
     - **Anjuran Maks. Maba per Warga per Minggu** (default `12` maba/minggu): jika warga sudah mencapai/melewati batas ini di minggu terkait, sistem menampilkan *warning* di modal ACC / monitoring namun **tetap mengizinkan ACC & konfirmasi TTD**.
     - **Anjuran Jam Selesai Maksimal** (default `22:00 WIB`): jika jam selesai melewati batas ini, sistem menampilkan *warning* non-blocking.
   - Seluruh angka batas tersebut **dapat diubah oleh Admin** sewaktu-waktu melalui pengaturan aturan MIT.
7. **ACC Fleksibel & Pemilihan Warga Peserta Pertemuan:**
   - Saat mereview request jadwal dari Maba, Warga/PIC dapat:
     - **Menyetujui (ACC)** dengan mengonfirmasi atau menyesuaikan **Tanggal & Jam Final**, **Nama Tempat**, **Link Google Maps**, dan **Catatan**, serta
     - **Memilih siapa saja Warga yang ikut hadir pada pertemuan itu** secara fleksibel: **checklist anggota kelompok** (semua atau sebagian) + **tambah warga lain di luar kelompok**.
     - Atau **Menolak** request dengan menyertakan alasan singkat.
   - Setelah **ACC**, jadwal resmi langsung masuk ke **Dashboard To-Do** seluruh Maba peserta grup tersebut dan seluruh Warga peserta pertemuan tersebut.
8. **Anti-Duplikasi (1 Warga = 1 Tanda Tangan Sah) pada Pertemuan Multi-Warga & Multi-Maba:**
   - Satu warga hanya dihitung **1 kali** sebagai tanda tangan sah untuk maba yang sama sepanjang seluruh periode MIT.
   - Dalam 1 pertemuan yang dihadiri beberapa warga dan beberapa maba, masing-masing warga yang hadir mengonfirmasi TTD sah untuk maba yang hadir — setiap pasangan `(maba, warga)` baru langsung menambah progres mingguan dan **Threshold Angkatan** milik maba tersebut.
9. **Auto-Save Tanda Tangan Digital Warga:**
   - Saat warga menandatangani di *Digital Signature Pad* pertama kali, tanda tangan tersebut **otomatis tersimpan** ke profil warga (`saved_ttd_url`).
   - Pada konfirmasi berikutnya, warga tinggal memilih **"Gunakan TTD Tersimpan"** (1 klik, lengkap dengan pratinjau) atau **"Gambar TTD Baru"** (dengan opsi memperbarui TTD tersimpan).
10. **Pembatalan Terkontrol:**
   - Maba pengaju dapat membatalkan request `pending`, atau membatalkan jadwal `approved` dengan alasan sebelum waktu pertemuan dimulai.
   - Warga dapat membatalkan jadwal `approved` dengan alasan jika berhalangan (otomatis mengirim notifikasi real-time ke seluruh maba peserta).

---

## 6. Alur Kerja Utama (End-to-End User Flow)

```mermaid
flowchart TD
    A["Admin: Atur Kelompok Warga (PIC & Rules), Threshold per Angkatan, & Periode Minggu"] --> B["Warga: Set Status Ketersediaan Minggu Ini (AVAIL / TIDAK AVAIL + Checklist Anggota + Catatan Umum)"]
    B --> C["Maba: Cari Kelompok/Warga yang AVAIL (Filter Angkatan/Kelompok)"]
    C --> D["Maba: Ajukan Request Jadwal (Usul Tanggal & Jam + Pilih Teman Maba yang Ikut + Catatan)"]
    D --> E{"Warga: Review Request Masuk"}
    E -- "Tolak + Alasan" --> F["Status: Ditolak (Notifikasi Real-Time ke Maba)"]
    E -- "ACC + Pilih Warga yang Hadir (Checklist Kelompok + Warga Luar) + Konfirmasi Tanggal, Jam, Lokasi & GMaps" --> G["Status: Disetujui (ACC)"]
    G --> H["Masuk ke Dashboard To-Do Seluruh Maba & Warga Peserta"]
    H --> I["Pelaksanaan Pertemuan MIT di Lokasi"]
    I --> J["Masing-masing Warga Peserta: Klik 'Konfirmasi Selesai / TTD Sah' -> Pilih TTD Tersimpan (Auto-Save) atau Gambar Baru"]
    J --> K["Tercatat TTD per (Maba x Warga) -> Total TTD, Progres Mingguan (x/8), & Threshold Angkatan Maba Update Real-Time"]
    K --> L["Dashboard Monitoring Warga & Reporting Admin Terbarui Real-Time"]
```

---

## 7. Spesifikasi Fitur (Functional Requirements)

Prioritas menggunakan metode **MoSCoW**:
- **P0 (Must Have):** Wajib ada pada rilis utama.
- **P1 (Should Have):** Sangat dianjurkan untuk melengkapi pengalaman pengguna.
- **P2 (Could Have):** Pengembangan opsional / nilai tambah.

### 7.1 Modul Autentikasi & Akun
- **[P0] Login & Logout:** Login menggunakan NIM/NRP atau Email + Password dengan pengalihan otomatis sesuai peran (`Admin`, `Warga`, `Maba`).
- **[P0] Profil Pengguna:** Menampilkan identitas dasar (Nama, NIM/NRP, **Angkatan** & **Kelompok Warga** untuk role Warga, Nomor Kontak/WhatsApp).
- **[P0] Kelola TTD Tersimpan (Khusus Warga):** Melihat pratinjau tanda tangan digital tersimpan, menggambar/mengganti TTD baru, atau menghapus TTD tersimpan.
- **[P1] Ganti Password:** Mengubah kata sandi secara mandiri.

### 7.2 Modul Admin (Panitia)
- **[P0] CRUD Kelompok Warga:**
  - Tambah, lihat, ubah, dan hapus kelompok warga (mis. `Kelompok 1` s.d. `Kelompok 24+`).
  - Field kelompok: **Nama Kelompok**, **PIC (pilih salah satu anggota warga)**, **Kontak PIC**, **Deskripsi / Rules Khusus Kelompok** (tanpa target komposisi kelompok).
  - Menetapkan dan memindahkan anggota warga (boleh lintas angkatan) ke kelompoknya.
- **[P0] Manajemen Threshold per Angkatan & Pengaturan Aturan MIT:**
  - Tambah, ubah, dan hapus aturan threshold per tahun angkatan (mis. `2022 → 4 warga`, `2023 → 24 warga`, `2024 → 72 warga`).
  - Menampilkan total target warga keseluruhan (penjumlahan threshold semua angkatan, mis. `100 warga`) dan jumlah warga terdaftar per angkatan.
  - **Pengaturan Aturan Warning (Non-Blocking):** Admin dapat mengubah batas anjuran **Maks. Maba per Forum** (default `4`), **Maks. Maba per Warga per Minggu** (default `12`), dan **Batas Jam Selesai** (default `22:00 WIB`) — hanya memunculkan *warning* tanpa memblokir transaksi.
- **[P0] Manajemen Periode Mingguan (Week Config):**
  - Menambah dan mengatur daftar minggu MIT (`Minggu 1`, `Minggu 2`, dst.), rentang tanggal mulai–selesai, status minggu aktif, dan target minimal warga per minggu (default: `8`).
- **[P0] Dashboard Monitoring Status Keaktifan Warga & Kelompok:**
  - Menampilkan status tiap kelompok/warga pada minggu terpilih: **Avail (Buka MIT)**, **Tidak Avail (Tutup)**, **Belum Set Status**, **Jumlah Request Masuk**, **Jumlah ACC**, dan **Jumlah TTD Diberikan** (termasuk indikator kapasitas mingguan warga `x/12`).
  - Filter berdasarkan **Angkatan**, **Kelompok Warga**, **Minggu**, **Status Avail**, dan pencarian nama/NRP.
- **[P0] Reporting Progres MIT Maba:**
  - Tabel rekap seluruh maba: Nama, NIM/NRP, Total TTD Sah (mis. `34/100`), Progres Minggu Aktif (`6/8`), Status Target Mingguan (`Memenuhi` / `Belum Memenuhi`), dan **Status Threshold Angkatan** (`Lengkap` / `Belum Lengkap`, beserta rincian per angkatan mis. `2022: 2/4 · 2023: 10/24 · 2024: 22/72`).
  - Modal/halaman detail per maba berisi rincian warga yang sudah ditemui (Nama, Angkatan, Kelompok, Tanggal, Pratinjau TTD Sah) dan kekurangan per angkatan.
- **[P1] Export Laporan (CSV / Excel):** Unduh rekap progres maba (termasuk kolom per angkatan) dan laporan keaktifan warga dalam format `.csv` atau `.xlsx`.
- **[P1] CRUD & Import Akun (CSV):** Tambah, ubah, hapus akun Warga (termasuk kolom **`angkatan`** dan `nama_kelompok`) & Maba, serta import massal via CSV.

### 7.3 Modul Warga
- **[P0] Pengaturan Ketersediaan Mingguan Kelompok (Avail / Tidak Avail):**
  - Memilih **Minggu MIT** lalu cukup toggle status **`AVAIL` (Buka MIT)** atau **`TIDAK AVAIL` (Tutup)**.
  - **Checklist Anggota Kelompok yang Avail:** otomatis menampilkan daftar anggota kelompoknya (tombol cepat *"Semua Anggota"* / *"Hanya Saya"*) + opsi **tambah warga lain di luar kelompok**.
  - **Catatan Ketersediaan Umum (opsional):** mis. hari/jam biasa luang, lokasi preferensi, atau info batas pertemuan minggu tersebut.
  - **Lokasi Default & Link Google Maps Default (opsional):** otomatis terisi (*pre-filled*) saat ACC request.
- **[P0] Kelola Request Jadwal MIT Masuk:**
  - Daftar permintaan `Pending` yang diajukan maba ke kelompok/warga, menampilkan: **Daftar Maba dalam grup request** (pengaju + teman maba yang diajak), **Tanggal & Jam usulan Maba**, lokasi usulan, dan catatan.
  - **Modal ACC Fleksibel:**
    - Konfirmasi atau ubah **Tanggal & Jam Final**, **Nama Tempat**, **Link Google Maps**, dan **Catatan Warga**.
    - **Checklist Warga Peserta Pertemuan:** memilih siapa saja anggota kelompok yang ikut hadir di sesi itu (bisa semua atau sebagian) + **tambah warga lain di luar kelompok** jika ada rekan dari kelompok lain yang ikut.
  - **Aksi Tolak:** menolak permintaan dengan menyertakan alasan singkat.
- **[P0] Dashboard To-Do / Jadwal Mendatang Warga:**
  - Menampilkan seluruh pertemuan yang sudah di-ACC di mana warga terdaftar sebagai peserta pertemuan, diurutkan dari waktu terdekat dengan badge pengingat (`Hari Ini`, `Besok`, `H-2`).
  - Modal Detail menampilkan daftar seluruh Maba peserta, **daftar seluruh Warga peserta sesi**, lokasi + tombol Google Maps, dan catatan.
- **[P0] Konfirmasi Pertemuan Selesai & Auto-Save TTD Digital:**
  - Setiap warga peserta dapat mengonfirmasi **"Selesai / TTD Sah"** per maba yang hadir (atau batch untuk semua maba yang hadir dalam pertemuan tersebut).
  - **Auto-Save Signature Flow:**
    - Belum punya TTD tersimpan → gambar di *Digital Signature Pad* → otomatis tersimpan ke profil warga saat submit.
    - Sudah punya TTD tersimpan → langsung tampil pilihan **"Gunakan TTD Tersimpan"** (1 klik, ada pratinjau) atau **"Gambar TTD Baru"** (dengan opsi perbarui TTD tersimpan).
- **[P1] Pembatalan Jadwal:** Pembatalan jadwal `approved` dengan alasan + notifikasi real-time ke seluruh maba peserta.

### 7.4 Modul Maba
- **[P0] Dashboard Progres, Total TTD & Threshold Angkatan:**
  - **Progress Bar Target Mingguan:** Capaian minggu aktif (`x / 8 Warga Minggu Ini`).
  - **Total Tanda Tangan Sah:** Counter jelas terhadap total target seluruh angkatan (mis. `30 / 100 Warga`).
  - **Tracker Threshold per Angkatan:** Ringkasan progres per angkatan warga (mis. *Angkatan 2022: 2/4*, *Angkatan 2023: 10/24*, *Angkatan 2024: 18/72*) agar maba tahu angkatan mana yang perlu dikejar.
- **[P0] Cari Kelompok / Warga yang Avail:**
  - Menampilkan daftar kelompok warga (dan warga) yang berstatus **`AVAIL`** pada minggu terpilih.
  - Menampilkan info jelas: **Nama Kelompok**, **PIC & Kontak PIC**, **Rules Kelompok**, **Catatan Ketersediaan Mingguan**, serta **Daftar Warga yang Avail beserta Angkatan masing-masing** (termasuk tanda warga mana yang sudah pernah ditemui ✓).
  - Filter berdasarkan **Angkatan Warga**, **Kelompok Warga**, **Minggu MIT**, dan pencarian nama warga/kelompok.
- **[P0] Form Request Jadwal MIT (+ Pilih Kelompok / Teman Maba):**
  - Maba memilih kelompok yang `AVAIL` lalu mengisi:
    - **Tanggal Usulan** (dalam rentang minggu aktif),
    - **Jam Mulai – Jam Selesai Usulan** (peringatan jika > `22.00 WIB`),
    - **Pilih Teman Maba yang Ikut (opsional, multi-select pencarian user Maba):** bisa solo atau mengajak teman Maba lain dalam 1 grup pertemuan (muncul *warning* non-blocking jika melebihi batas anjuran forum dari Admin, default `4 maba`),
    - **Lokasi Usulan (opsional)** & **Catatan singkat Maba**.
  - Seluruh Maba yang dipilih otomatis melihat pengajuan tersebut di halaman **Permintaanku** dan (setelah di-ACC) di **Dashboard To-Do** masing-masing.
- **[P0] Dashboard To-Do / Reminder Pertemuan Mendatang:**
  - Daftar seluruh jadwal MIT berstatus `APPROVED` (baik yang diajukan sendiri maupun diajak teman maba), diurutkan dari waktu terdekat + Modal Detail (daftar warga peserta + angkatan, teman maba satu sesi, lokasi + tombol Google Maps, catatan).
- **[P0] Pelacakan Status Permintaan & Riwayat Tanda Tangan:**
  - Tab **Permintaanku**: pantau status `Menunggu ACC`, `Disetujui`, `Ditolak (+ alasan)`, `Dibatalkan`, `Selesai`.
  - **Riwayat TTD Sah**: daftar seluruh warga yang sudah memberi TTD sah (Nama, **Angkatan**, Kelompok, Minggu, Tanggal, dan pratinjau TTD digital).
- **[P1] Notifikasi In-App Real-Time (SSE):** Pembaruan badge & daftar notifikasi instan via *Server-Sent Events* (untuk pengajuan masuk, diajak ke grup request oleh teman maba, ACC/tolak, pembatalan, dan TTD sah) dengan klik langsung menuju halaman terkait.

---

## 8. Rancangan Struktur Data (High-Level Data Model)

```mermaid
erDiagram
    KELOMPOK_WARGA ||--o{ USERS : "beranggotakan (lintas angkatan)"
    KELOMPOK_WARGA ||--o{ KETERSEDIAAN_MINGGUAN : "set avail per minggu"
    MINGGU_MIT ||--o{ KETERSEDIAAN_MINGGUAN : "periode"
    KETERSEDIAAN_MINGGUAN ||--o{ KETERSEDIAAN_WARGA : "warga default avail"
    USERS ||--o{ KETERSEDIAAN_WARGA : "avail di minggu ini"
    KETERSEDIAAN_MINGGUAN ||--o{ PERTEMUAN_MIT : "menerima request jadwal"
    MINGGU_MIT ||--o{ PERTEMUAN_MIT : "dihitung pada minggu"
    PERTEMUAN_MIT ||--o{ PERTEMUAN_MABA : "peserta maba (1..N)"
    USERS ||--o{ PERTEMUAN_MABA : "ikut sebagai maba"
    PERTEMUAN_MIT ||--o{ PERTEMUAN_WARGA : "peserta warga (1..N fleksibel)"
    USERS ||--o{ PERTEMUAN_WARGA : "ikut sebagai warga"
    PERTEMUAN_MIT ||--o{ TTD_PERTEMUAN : "pengesahan TTD (maba x warga)"
    USERS ||--o{ TTD_PERTEMUAN : "menandatangani / menerima"
    USERS ||--o{ NOTIFIKASI : "menerima"

    ATURAN_MIT {
        int id PK "singleton config"
        int warn_max_maba_per_forum "default 4 (warning only)"
        int warn_max_maba_per_warga_minggu "default 12 (warning only)"
        time warn_jam_selesai_maks "default 22:00 (warning only)"
        datetime updated_at
    }

    THRESHOLD_ANGKATAN {
        int id PK
        int angkatan UK "mis. 2022, 2023, 2024"
        int target_min_warga "mis. 4, 24, 72"
    }

    KELOMPOK_WARGA {
        int id PK
        string nama_kelompok UK "mis. Kelompok 1 .. Kelompok 29"
        int pic_user_id FK "nullable, warga PIC"
        string kontak_pic "nullable, WA/link kontak"
        text rules "nullable, aturan khusus kelompok"
        text deskripsi "nullable"
    }

    USERS {
        int id PK
        string nim_nrp UK
        string nama
        string email UK
        string password_hash
        enum role "admin, warga, maba"
        int angkatan "nullable, khusus warga (2022/2023/2024)"
        int kelompok_id FK "nullable, khusus warga"
        string no_kontak "nullable"
        text saved_ttd_url "nullable, auto-save TTD digital warga"
    }

    MINGGU_MIT {
        int id PK
        int nomor_minggu UK
        date tanggal_mulai
        date tanggal_selesai
        int target_min_warga "default 8"
        boolean is_active
    }

    KETERSEDIAAN_MINGGUAN {
        int id PK
        int kelompok_id FK "nullable, jika grup kelompok"
        int owner_warga_id FK "nullable, jika warga individu"
        int updated_by_id FK "warga yang set avail"
        int minggu_id FK
        boolean is_available "true = AVAIL, false = TIDAK AVAIL"
        text catatan_ketersediaan "nullable, mis. weekdays stlh maghrib"
        string lokasi_default "nullable"
        string gmaps_url_default "nullable"
    }

    KETERSEDIAAN_WARGA {
        int id PK
        int ketersediaan_id FK
        int warga_id FK
        boolean is_from_kelompok "penanda anggota kelompok vs warga luar"
    }

    PERTEMUAN_MIT {
        int id PK
        int ketersediaan_id FK
        int minggu_id FK
        int diajukan_oleh_id FK "maba perwakilan pengaju"
        date tanggal_usulan "diisi maba saat request"
        time jam_mulai_usulan "diisi maba saat request"
        time jam_selesai_usulan "diisi maba saat request"
        string lokasi_usulan "nullable, diisi maba"
        text catatan_maba "nullable"
        enum status "pending, approved, rejected, cancelled, completed"
        text alasan_tolak_atau_batal "nullable"
        datetime waktu_pertemuan_final "dikonfirmasi/ubah saat ACC"
        string lokasi_final "diisi saat ACC"
        string gmaps_url_final "diisi saat ACC"
        text catatan_warga "nullable"
        datetime approved_at "nullable"
        datetime completed_at "nullable"
    }

    PERTEMUAN_MABA {
        int id PK
        int pertemuan_id FK
        int maba_id FK
        boolean is_pengaju "true untuk maba pengaju"
    }

    PERTEMUAN_WARGA {
        int id PK
        int pertemuan_id FK
        int warga_id FK
        boolean is_from_kelompok "anggota kelompok atau warga luar"
    }

    TTD_PERTEMUAN {
        int id PK
        int pertemuan_id FK
        int maba_id FK
        int warga_id FK
        int minggu_id FK
        text ttd_digital_url "nullable, dari saved_ttd_url atau baru"
        datetime signed_at
    }

    NOTIFIKASI {
        int id PK
        int user_id FK
        string judul
        text pesan
        enum tipe "REQUEST, APPROVED, REJECTED, CANCELLED, REMINDER, COMPLETED"
        int ref_pertemuan_id FK "nullable"
        boolean is_read
        datetime created_at
    }
```

> **Catatan Integritas Data:**
> - `PERTEMUAN_MABA` mendukung 1 request diikuti 1 hingga N maba (grup MIT maba) dalam satu sesi pertemuan.
> - `PERTEMUAN_WARGA` mendukung 1 pertemuan diikuti 1 hingga N warga secara fleksibel (checklist anggota kelompok + warga luar kelompok).
> - `TTD_PERTEMUAN` memiliki unique constraint `(maba_id, warga_id)` sehingga aturan **1 Warga = 1 TTD Sah per Maba** terjaga ketat, dan setiap pengesahan langsung menambah poin ke **Threshold Angkatan** warga terkait.

---

## 9. Kebutuhan Non-Fungsional (Non-Functional Requirements)

1. **Usability (Kemudahan Penggunaan):**
   - Antarmuka bersih, ringan, dan bebas alur berbelit (menjawab keluhan SPS yang rumit).
   - Warga mengatur status `Avail` mingguan dalam **1 klik**, dan mengonfirmasi TTD selesai memakai **TTD tersimpan** dalam **≤ 2 klik**.
   - Maba mencari kelompok yang `Avail` berdasarkan angkatan dan mengirim request jadwal (termasuk pilih teman maba) dalam **maksimal 3 langkah**.
2. **Responsive Design (Mobile-Friendly):**
   - Optimal di **mobile browser** (saat Maba membuka Google Maps dan Warga menandatangani/mengonfirmasi langsung di lapangan) serta **desktop** (untuk Panitia saat monitoring dan export laporan).
3. **Keamanan & Integritas Data:**
   - Password tersimpan dengan hash aman (*bcrypt*).
   - Proteksi otorisasi di sisi server (*middleware RBAC*) agar tiap role hanya bisa mengakses data dan aksi yang diizinkan (termasuk validasi bahwa hanya warga peserta pertemuan yang dapat mengonfirmasi TTD atas namanya sendiri).
   - Validasi format URL Google Maps (`https://...`) dan sanitasi input untuk mencegah XSS/SQL Injection.
4. **Performa & Real-Time:**
   - Waktu muat dashboard dan tabel reporting < 2 detik untuk skala satu angkatan (~200–500 pengguna).
   - Pembaruan notifikasi in-app *real-time* menggunakan **Server-Sent Events (SSE)** dengan *auto-reconnect* dan cache unread count di Redis.

---

## 10. Cakupan Rilis v2.1 vs Pengembangan Lanjutan

### Cakupan Rilis Utama (v2.1)
- Autentikasi 3 role (`Admin`, `Warga`, `Maba`) + Profil (termasuk manajemen TTD tersimpan warga).
- **Admin:** CRUD Kelompok Warga (PIC, Kontak, Rules), **CRUD Threshold per Angkatan**, Manajemen Periode Mingguan, Monitoring Status Avail & Keaktifan Warga, Reporting Progres Maba (Mingguan + Threshold Angkatan), Export CSV/Excel, serta CRUD/Import Akun CSV (termasuk kolom `angkatan`).
- **Warga:** Toggle **Ketersediaan Mingguan (`AVAIL` / `TIDAK AVAIL` + Checklist Anggota Kelompok + Tambah Warga Luar + Catatan Umum)**, ACC/Tolak Request Jadwal dari Maba (dengan penyesuaian **checklist warga yang hadir** + lokasi & GMaps), Dashboard To-Do + Modal Detail, serta Konfirmasi Selesai / TTD Sah dengan **Auto-Save & Pilih TTD Tersimpan**.
- **Maba:** Eksplorasi kelompok/warga yang **`AVAIL`** (filter **Angkatan**, Kelompok, Minggu), **Request Jadwal MIT (+ Pilih Teman Maba dalam 1 grup)**, Dashboard Progres (Target Mingguan `x/8`, Total TTD Sah, **Tracker Threshold per Angkatan**), Dashboard To-Do/Reminder + Modal Detail, Riwayat TTD, dan Notifikasi In-App Real-Time (SSE).

### Di Luar Cakupan Saat Ini (Future Enhancements)
- Integrasi notifikasi otomatis ke luar aplikasi (WhatsApp Bot, Email reminder, atau sinkronisasi Google Calendar).
- *Embedded interactive map* (Google Maps JavaScript API berbayar); cukup menggunakan tautan (*link*) Google Maps.
- Scan QR Code saat pertemuan untuk mempercepat konfirmasi kehadiran secara massal.

---

## 11. Arsitektur & Tech Stack Terimplementasi

- **Monorepo:** Bun Workspaces + Turborepo (`apps/api`, `apps/web`).
- **Frontend:** Next.js (App Router, TypeScript), Tailwind CSS, shadcn/ui.
- **Backend:** Express.js + Bun runtime, Prisma ORM, PostgreSQL, Redis (JWT blacklist & cache unread notifikasi), SSE untuk notifikasi *real-time*.
- **Deployment:** Docker Compose (`postgres`, `redis`, `api`, `web`), auto-migration & initial seed saat startup, Nginx reverse proxy + Certbot SSL, serta CI/CD otomatis via GitHub Actions.
