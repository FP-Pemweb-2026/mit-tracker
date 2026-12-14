# MIT Tracker - Sistem Pelacakan & Manajemen Kegiatan MIT

**Proyek Akhir Pemrograman Web (ET234305) - Kelas C**  
**Kelompok 10 | Departemen Teknologi Informasi, Institut Teknologi Sepuluh Nopember (ITS)**

**MIT Tracker** adalah aplikasi web full-stack untuk mengelola seluruh alur kegiatan Mentoring IT (MIT) antara **Panitia (Admin)**, **Warga**, dan **Mahasiswa Baru (Maba)** secara terpusat dan real-time. Aplikasi ini menggantikan pencatatan manual berbasis Google Sheets dan SPS yang rumit menjadi satu platform untuk pengaturan ketersediaan mingguan, pengajuan jadwal pertemuan, persetujuan (ACC), pengingat To-Do, pengesahan tanda tangan digital, hingga pelaporan progres mingguan dan threshold per angkatan.

Dokumen kebutuhan lengkap tersedia di [docs/PRD.md](./docs/PRD.md).

---

## 1. Analisis Singkat & Proses Bisnis

### Pengguna Aplikasi (RBAC 3 Peran)
1. **Admin (Panitia MIT):** Mengelola master Kelompok Warga (PIC, kontak, rules), Threshold Minimal per Angkatan (`2022: 4`, `2023: 24`, `2024: 72`), Aturan Warning MIT, Periode Mingguan (`MingguMit`), CRUD & Import CSV akun peserta, Monitoring Keaktifan Warga, serta Reporting Progres Maba dan Export CSV/Excel.
2. **Warga:** Mengatur status ketersediaan mingguan kelompok (`AVAIL` / `TIDAK AVAIL` beserta checklist anggota dan opsi tambah warga luar), meninjau request jadwal masuk dari Maba (ACC dengan jadwal/lokasi/GMaps final & daftar warga hadir, atau Tolak beserta alasan), memantau Dashboard To-Do, serta mengonfirmasi pertemuan selesai dengan **Auto-Save Tanda Tangan Digital**.
3. **Mahasiswa Baru (Maba):** Mencari kelompok/warga yang berstatus `AVAIL` (filter angkatan, kelompok, minggu), mengajukan request jadwal MIT (solo atau mengajak teman Maba lain dalam satu grup), memantau status permintaan, melihat Dashboard To-Do, serta melacak progres mingguan (`x/8`), total TTD sah, dan tracker threshold per angkatan secara real-time.

### Masalah yang Diselesaikan & Hasil yang Dicapai
- **Masalah:** Pencatatan jadwal MIT melalui Google Sheets terpisah dan SPS menyulitkan pemantauan kelompok yang sedang avail, rawan salah catat saat maba mengajukan pertemuan berkelompok, nama maba sering dicantumkan sebelum ACC warga, rekap threshold angkatan masih manual, dan warga harus menggambar TTD berulang kali.
- **Hasil:** Seluruh siklus MIT berjalan end-to-end dalam satu aplikasi dengan validasi aturan bisnis di server, transaksi basis data atomik, notifikasi in-app real-time (SSE), auto-save TTD digital, dan dashboard monitoring yang selalu sinkron dengan database.

### Alur Proses Bisnis (5 Status & Percabangan Keputusan)

```mermaid
flowchart TD
    A["Maba Ajukan Request Jadwal (Solo / Grup Maba)"] --> B["PENDING"]
    B -- "Warga ACC (+ Lokasi, GMaps, Daftar Warga Hadir)" --> C["APPROVED"]
    B -- "Warga Tolak (+ Alasan)" --> D["REJECTED (Final)"]
    B -- "Maba Batalkan Request" --> E["CANCELLED (Final)"]
    C -- "Warga Konfirmasi Selesai + TTD Digital Sah" --> F["COMPLETED (Final)"]
    C -- "Warga / Maba Batalkan Jadwal (+ Alasan)" --> E
```

### Tindakan yang Diizinkan pada Setiap Status

| Status | Aksi yang Diizinkan | Aktor | Status Tujuan |
| :--- | :--- | :--- | :--- |
| `PENDING` | Menyetujui (ACC) beserta jadwal final, lokasi, link GMaps, & warga hadir | Warga | `APPROVED` |
| `PENDING` | Menolak permintaan beserta alasan | Warga | `REJECTED` |
| `PENDING` | Membatalkan pengajuan | Maba (Pengaju) | `CANCELLED` |
| `APPROVED` | Mengonfirmasi pertemuan selesai & menerbitkan TTD digital sah | Warga (Peserta) / Admin | `COMPLETED` |
| `APPROVED` | Membatalkan jadwal sebelum pertemuan selesai beserta alasan | Warga / Maba (Pengaju) | `CANCELLED` |
| `REJECTED` | Read-only (status final, tidak dapat diubah lagi) | Semua | - |
| `CANCELLED` | Read-only (status final, tidak dapat diubah lagi) | Semua | - |
| `COMPLETED` | Read-only & tampil pada riwayat TTD serta progres/reporting | Semua | - |

### Aturan Bisnis & Transaksi Basis Data (`prisma.$transaction`)
1. **Pembatasan Perpindahan Status:** Backend memvalidasi status saat ini sebelum aksi dijalankan (misalnya pertemuan `COMPLETED`, `REJECTED`, atau `CANCELLED` ditolak dengan HTTP `409` / `400` jika dicoba di-ACC, ditolak, atau diselesaikan ulang).
2. **Pemeriksaan Batas Berdasarkan Data Tersimpan:**
   - Validasi jadwal ketersediaan harus berstatus `AVAIL` dan tanggal usulan berada pada rentang `MingguMit` terkait.
   - Pemeriksaan batas anjuran Rules MIT dari tabel `aturan_mit` (`warnMaxMabaPerForum = 4`, `warnMaxMabaPerWargaMinggu = 12`, `warnJamSelesaiMaks = 22:00`) secara real-time berdasarkan data tersimpan (soft warning non-blocking yang dapat dikonfigurasi Admin).
   - Evaluasi progres mingguan (`targetMinWarga = 8`) dan kelulusan **Threshold Angkatan** berdasarkan tabel `threshold_angkatan`.
3. **Pencegahan Tindakan Ganda / Bertentangan:**
   - Unique constraint `@@unique([mabaId, wargaId])` pada `ttd_pertemuan` menjamin **1 Warga = 1 TTD Sah per Maba** sepanjang periode MIT.
   - Pencegahan pengajuan ganda aktif dari maba ke ketersediaan yang sama dan validasi hak peserta (hanya warga peserta yang dapat mengonfirmasi TTD atas namanya sendiri).
4. **Transaksi Atomik & Rollback (`prisma.$transaction`):**
   - Aksi kritis (pengajuan request + insert `pertemuan_maba` + notifikasi; ACC/tolak + update `pertemuan_warga` + notifikasi; konfirmasi selesai + insert `ttd_pertemuan` + simpan `saved_ttd_url` + catat log `notifikasi`) dibungkus dalam `prisma.$transaction`. Apabila salah satu operasi gagal, seluruh perubahan pada aksi tersebut dibatalkan otomatis (rollback).

---

## 2. Arsitektur, Tech Stack & Struktur Repositori

### Tech Stack
- **Monorepo & Build:** Bun Workspaces + Turborepo + TypeScript
- **Frontend (`apps/web`):** Next.js 16 (App Router) + React 19 + Tailwind CSS v4 + shadcn/ui + Fetch API + EventSource (SSE)
- **Backend (`apps/api`):** Bun + Express 5 REST API + Prisma ORM v6 + Zod + JWT (`jose`) + bcrypt + Server-Sent Events (SSE)
- **Database & Cache:** PostgreSQL 16 + Redis 7 (cache unread notifikasi & token blacklist)
- **Container & CI/CD:** Docker Multi-stage Build + Docker Compose + GitHub Actions CI/CD

### Struktur Repositori

```text
.
├── apps/
│   ├── web/                          # Frontend (Next.js 16 App Router, React 19, Tailwind CSS v4, shadcn/ui)
│   │   ├── public/                   # Aset statis, ikon, dan logo MIT Tracker
│   │   └── src/
│   │       ├── app/                  # Halaman berbasis peran (/login, /profil, /admin/*, /warga/*, /maba/*)
│   │       ├── components/           # Komponen modular (admin, warga, maba, todo, shared, layout, ui)
│   │       ├── context/              # AuthContext & ThemeContext (Day / Moonlight mode)
│   │       ├── lib/                  # API client (Fetch API), validasi, dan utilitas frontend
│   │       └── types/                # Definisi tipe TypeScript frontend
│   └── api/                          # Backend (Express 5, Prisma v6, PostgreSQL, Redis, Bun)
│       ├── prisma/
│       │   ├── schema.prisma         # Skema 12 tabel relasional & 3 enum
│       │   ├── migrations/           # Riwayat migrasi SQL (init & v2.1 redesign)
│       │   ├── seed.ts               # Seeder database MIT & validasi 29 kelompok
│       │   └── seed-users.csv        # Contoh dataset akun demo (Admin, Warga, Maba)
│       ├── src/
│       │   ├── routes/               # 15 modul route Express (/api/v1/*)
│       │   ├── controllers/          # Handler HTTP request/response & validasi parameter
│       │   ├── services/             # Logika bisnis, aturan validasi, & prisma.$transaction
│       │   ├── middlewares/          # Autentikasi JWT, RBAC, dan error handler global
│       │   └── lib/                  # Prisma client, Redis, JWT, CSV parser, infer angkatan, signature
│       ├── tests/                    # 14 file integration/unit test API (bun test)
│       └── docker-entrypoint.sh      # Auto-wait PostgreSQL, prisma migrate deploy, & startup API
├── docker/
│   ├── Dockerfile.be                 # Multi-stage image produksi untuk apps/api
│   ├── Dockerfile.fe                 # Multi-stage standalone image untuk apps/web
│   ├── docker-compose.db.yml         # PostgreSQL 16 + Redis 7 (persistent named volumes)
│   ├── docker-compose.be.yml         # Container Backend (:4000)
│   ├── docker-compose.fe.yml         # Container Frontend (:3000)
│   └── docker-compose.yml            # Full stack (db + be + fe)
├── docs/
│   ├── PRD.md                        # Product Requirements Document v2.1
│   └── screenshots/                  # Tangkapan layar aplikasi & bukti pengujian
├── .github/workflows/                # Pipeline CI (typecheck, lint, test, build) & CD
├── Makefile                          # Shortcut perintah Docker per layer
├── package.json                      # Bun workspace root
├── turbo.json                        # Pipeline Turborepo
└── .env.example                      # Template variabel lingkungan
```

---

## 3. Skema Database & ERD

Aplikasi menggunakan **PostgreSQL 16** dan **Prisma ORM v6** dengan total **12 tabel** dan **3 enum** (`Role`, `PermintaanStatus`, `NotifikasiTipe`):
- **Relasi Induk-Detail:** `minggu_mit` -> `ketersediaan_mingguan` -> `pertemuan_mit` -> `ttd_pertemuan`, serta `kelompok_warga` -> `users`.
- **3 Relasi Many-to-Many (Tabel Penghubung):**
  1. `ketersediaan_warga`: menghubungkan `ketersediaan_mingguan` dengan banyak `users` (warga yang avail pada minggu tersebut, baik dari kelompok maupun luar kelompok).
  2. `pertemuan_maba`: menghubungkan `pertemuan_mit` dengan banyak `users` (1 hingga N maba peserta dalam satu forum pertemuan).
  3. `pertemuan_warga`: menghubungkan `pertemuan_mit` dengan banyak `users` (1 hingga N warga peserta yang hadir secara fleksibel).
- **Integritas Data Utama:** `UNIQUE(maba_id, warga_id)` pada `ttd_pertemuan` mencegah duplikasi TTD dari warga yang sama.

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
        enum role "ADMIN, WARGA, MABA"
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
        enum status "PENDING, APPROVED, REJECTED, CANCELLED, COMPLETED"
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

---

## 4. Cara Menjalankan Aplikasi

### Prerequisites
- [Bun](https://bun.sh/) `>= 1.2`
- [Docker](https://www.docker.com/) & Docker Compose v2+

### Menjalankan Full Stack via Docker (Direkomendasikan untuk Demo)
```bash
make init-env
make deploy-all
```
Container `app-api` akan otomatis menunggu PostgreSQL siap dan menjalankan `prisma migrate deploy` saat startup.

### Local Development (Tanpa Build Container App)
1. Copy environment variables:
   ```bash
   make init-env
   ```
2. Install dependencies:
   ```bash
   bun install
   ```
3. Start database & cache (PostgreSQL + Redis):
   ```bash
   make deploy-db
   ```
4. Generate Prisma client, jalankan migrasi & dev servers:
   ```bash
   bun run db:generate
   bun run --cwd apps/api db:migrate
   bun run dev
   ```

Default ports:
- Frontend: `http://localhost:3000`
- Backend: `http://localhost:4000` (health check: `GET /health`)
- PostgreSQL: `localhost:5432`
- Redis: `localhost:6379`

### Akun Login
Login pada halaman `http://localhost:3000/login` dapat menggunakan **NIM/NRP** maupun **Email** dengan password default **`password123`**:

**Dataset Demo (`apps/api/prisma/seed-users.csv`):**

| Peran | NIM / NRP | Email | Password |
| :--- | :--- | :--- | :--- |
| Admin | `ADMIN001` | `admin@mit.local` | `password123` |
| Warga | `5025221001` | `andi.warga@mit.local` | `password123` |
| Maba | `5025251001` | `budi.maba@mit.local` | `password123` |

**Dataset Produksi / Peserta MIT ITS (jika memakai seed CSV lengkap):**
- Admin: `admin@mit.local` (password: `password123`)
- Warga: `<nrpwarga>@student.its.ac.id` atau `<nrpwarga>` (password: `password123`)
- Maba: `<nrpmaba>@student.its.ac.id` atau `<nrpmaba>` (password: `password123`)

### Seed dan Reset Database MIT

Letakkan `data-do-not-commit.csv` dan `data-do-not-commit-pic.json` di root proyek. Keduanya berisi data pribadi dan tidak dimasukkan ke Git atau image Docker. File PIC berbentuk objek JSON yang memetakan nama kelompok ke NRP PIC, misalnya `{"Kelompok 1": "NRP_PIC"}`; seluruh Kelompok 1-29 harus memiliki PIC yang merupakan anggota kelompok pada CSV.

Jalankan `bun run --cwd apps/api prisma/seed.ts --validate` dari root proyek untuk memeriksa kedua file tanpa mengubah database. Gunakan `bun run --cwd apps/api db:seed` untuk mengisi atau memperbarui data. Password CSV hanya dipakai untuk pengguna baru. Seeder mempertahankan admin dan password pengguna yang sudah ada, lalu menghapus akun dan kelompok contoh lama. Jika data contoh masih dipakai oleh data lain, operasi dapat gagal dan transaksi akan dibatalkan.

**Reset akan menghapus seluruh isi database tujuan, termasuk pertemuan dan akun yang sudah ada.** Periksa `DATABASE_URL` container dan buat cadangan terlebih dahulu. Setelah versi API ini terpasang di server Docker, jalankan perintah berikut dari direktori server yang berisi kedua file:

```bash
docker cp data-do-not-commit.csv app-api:/app/data-do-not-commit.csv
docker cp data-do-not-commit-pic.json app-api:/app/data-do-not-commit-pic.json
docker exec -w /app/apps/api app-api bun run db:reset
```

Perintah ini memvalidasi CSV dan semua PIC sebelum reset. Jika validasi berhasil, perintah akan menghapus data, menjalankan migrasi, lalu mengisi ulang database. File yang disalin ke container akan hilang saat container dibuat ulang. Saat file seed tidak tersedia, startup Docker melewati seed otomatis.

### Docker Deployment Commands

```bash
make deploy-db      # Start PostgreSQL & Redis
make deploy-be      # Build & deploy backend (apps/api)
make deploy-fe      # Build & deploy frontend (apps/web)
make deploy-all     # Build & deploy full stack (db + be + fe)

make stop-db        # Stop PostgreSQL & Redis
make stop-be        # Stop backend
make stop-fe        # Stop frontend
make stop-all       # Stop all services

make logs-db        # Tail DB & Redis logs
make logs-be        # Tail backend logs
make logs-fe        # Tail frontend logs
make status         # Show running containers
```

### Workspace & Automated Test Commands

```bash
bun run dev                       # Jalankan frontend & backend dalam mode dev
bun run build                     # Build seluruh aplikasi via Turborepo
bun run lint                      # Jalankan linter di seluruh workspace
bun run typecheck                 # Type-check TypeScript di seluruh workspace
bun run db:generate               # Generate Prisma Client
bun test --cwd apps/api           # Jalankan seluruh automated test API (14 test suites)
```

---

## 5. Bukti 3 Skenario Pengujian

> **Catatan:** Lengkapi tangkapan layar bukti pengujian pada folder `docs/screenshots/` di bawah ini setelah menjalankan pengujian di localhost.

### Skenario 1: Alur Utama Berhasil (End-to-End)
1. **Warga** login lalu mengatur status ketersediaan minggu aktif menjadi `AVAIL` beserta checklist anggota kelompok dan catatan.
2. **Maba** login, mencari kelompok/warga yang `AVAIL` pada menu **Cari Warga**, lalu mengajukan request jadwal MIT (status tersimpan `PENDING`).
3. **Warga** meninjau request masuk, klik **ACC** dengan jadwal final, lokasi, link Google Maps, dan daftar warga hadir (status berubah menjadi `APPROVED` dan otomatis muncul di **Dashboard To-Do** Maba & Warga).
4. **Warga** melakukan **Konfirmasi Selesai / TTD Sah** memakai Digital Signature Pad (status berubah menjadi `COMPLETED`, `ttd_pertemuan` tercatat atomik, `saved_ttd_url` tersimpan, dan progres Maba langsung bertambah).

<!-- Ganti dengan screenshot bukti uji Skenario 1 -->
- Bukti UI & Database tersimpan: `docs/screenshots/uji-1-alur-berhasil.png`

### Skenario 2: Positive Case & Negative Case
- **Positive Case:**
  - Login valid (`200 OK`) dan pengalihan otomatis sesuai role (`Admin`, `Warga`, `Maba`).
  - Pengajuan request valid pada jadwal `AVAIL`, ACC warga, dan konfirmasi TTD sah berhasil memperbarui status, progres, dan notifikasi real-time (SSE).
- **Negative Case:**
  - Login dengan kredensial salah atau akses endpoint tanpa token/role yang sesuai ditolak (`401 Unauthorized` / `403 Forbidden`).
  - Input tidak valid (misalnya link Google Maps bukan `https://...`, jam selesai <= jam mulai, atau field wajib kosong) ditolak (`400 Bad Request`).
  - Tindakan ganda atau transisi status ilegal (pengajuan ganda aktif ke ketersediaan sama, TTD ganda dari warga yang sama, atau ACC ulang pertemuan yang sudah `REJECTED`/`COMPLETED`) ditolak (`409 Conflict` / `400 Bad Request`) dan transaksi dibatalkan (rollback).

<!-- Ganti dengan screenshot bukti uji Skenario 2 -->
- Bukti Positive Case: `docs/screenshots/uji-2-positive-case.png`
- Bukti Negative Case (Error UI & Network Tab 400/401/409): `docs/screenshots/uji-2-negative-case.png`

### Skenario 3: Kesesuaian Rekap Dashboard dengan Data & Automated Test
- Membandingkan angka ringkasan pada **Dashboard Admin** (Monitoring Keaktifan Warga & Reporting Progres Maba) serta **Dashboard Maba** (Progres Mingguan `x/8`, Total TTD Sah, dan Threshold Angkatan) terhadap hasil query langsung pada tabel `users`, `ketersediaan_mingguan`, `pertemuan_mit`, dan `ttd_pertemuan` di PostgreSQL untuk seluruh data yang memenuhi filter.
- Menjalankan automated integration test suite (`bun test` pada `apps/api/tests/`) yang mencakup 14 modul endpoint dan aturan bisnis.

<!-- Ganti dengan screenshot bukti uji Skenario 3 -->
- Bukti Rekap Dashboard vs Data Database: `docs/screenshots/uji-3-dashboard-vs-db.png`
- Bukti Output `bun test`: `docs/screenshots/uji-3-bun-test.png`

---

## 6. Tangkapan Layar Aplikasi

> Simpan file gambar di folder `docs/screenshots/` sesuai nama file di bawah agar tampil otomatis di GitHub.

| Halaman | Preview |
| :--- | :--- |
| **Halaman Login (Day / Moonlight Mode)** | `docs/screenshots/01-login.png` |
| **Dashboard Admin - Monitoring Keaktifan Warga** | `docs/screenshots/02-admin-monitoring.png` |
| **Dashboard Admin - Reporting Progres Maba & Export** | `docs/screenshots/03-admin-reporting.png` |
| **Admin - Kelompok Warga, Minggu MIT & Aturan Threshold** | `docs/screenshots/04-admin-config.png` |
| **Halaman Warga - Ketersediaan Mingguan (`AVAIL`)** | `docs/screenshots/05-warga-jadwal.png` |
| **Halaman Warga - Review Request, Modal ACC & TTD Digital** | `docs/screenshots/06-warga-review-ttd.png` |
| **Halaman Maba - Dashboard Progres, Threshold & To-Do** | `docs/screenshots/07-maba-dashboard.png` |
| **Halaman Maba - Cari Warga `AVAIL` & Status Permintaanku** | `docs/screenshots/08-maba-cari-permintaan.png` |

---

## 7. Kontribusi Anggota (Kelompok 10)

Pembagian pekerjaan merujuk pada [GitHub Project FP-Pemweb-2026](https://github.com/orgs/FP-Pemweb-2026/projects/1) serta seluruh tahap integrasi dan pengujian:

| Nama & NRP | GitHub | Peran | Kontribusi Utama |
| :--- | :--- | :--- | :--- |
| **Evandra Raditya F** (`5027251001`) | [@evandrarf](https://github.com/evandrarf) | Backend 1 (BE-1) & Infrastruktur | Setup Monorepo, Docker & CI/CD; Skema Database Prisma & Seeder (`#1`); API Autentikasi JWT & Middleware RBAC (`#2`); API CRUD Kelompok Warga (`#5`); API Periode Mingguan (`#6`); API Monitoring Warga & Reporting Admin (`#22`); API Export CSV/Excel (`#25`); API CRUD & Import CSV Akun (`#27`); Redesign v2.1 (Threshold Angkatan, Aturan Warning MIT, SSE Notifikasi, Seeder 29 Kelompok); Pengujian Backend & Integrasi. |
| **Keisya Halimah Mulia** (`5027251068`) | [@keisyaahm](https://github.com/keisyaahm) | Backend 2 (BE-2) | API CRUD Ketersediaan Mingguan Warga (`#9`); API Daftar Jadwal Ketersediaan untuk Maba (`#10`); API Pengajuan Request MIT, Pembatalan & Anti-Duplikasi Maba (`#13`); API Review Request ACC (+ Lokasi & GMaps) & Tolak Warga (`#14`); API Dashboard To-Do & Konfirmasi Selesai/TTD Sah dengan `$transaction` (`#17`); API Dashboard Progres Maba (`#18`); API Notifikasi In-App & Trigger Event Otomatis (`#29`); Pengujian API, End-to-End & Dokumentasi. |
| **Keisya Dira A** (`5027251055`) | [@keishies](https://github.com/keishies) | Frontend 1 (FE-1) | Setup API Client, Auth Context & Protected Route per Role (`#3`); Halaman Login, Profil & Layout Dashboard Responsif (`#4`); Halaman Maba Eksplorasi Cari Warga (`#12`); Modal Pengajuan Request & Halaman Status Permintaan Maba (`#15`); Komponen Dashboard To-Do & Modal Detail Pertemuan GMaps (`#19`); Dashboard Progres Maba & Riwayat TTD (`#21`); Halaman Admin Reporting Progres Maba & Modal Detail (`#24`); Integrasi Export Laporan CSV/Excel (`#26`); Pengujian Frontend & End-to-End. |
| **Malikha Syarifa Dewi** (`5027251032`) | [@malikhasyaa](https://github.com/malikhasyaa) | Frontend 2 (FE-2) | Halaman Admin CRUD Kelompok Warga & Pemetaan Anggota (`#7`); Halaman Admin Manajemen Periode Mingguan (`#8`); Halaman Warga Kelola Ketersediaan Mingguan (`#11`); Halaman Warga Request Masuk & Modal ACC/Tolak (`#16`); Aksi Konfirmasi Selesai / TTD Sah & Batal Jadwal Warga (`#20`); Halaman Admin Monitoring Keaktifan Warga (`#23`); Halaman Admin Manajemen Akun & Modal Import CSV (`#28`); Komponen Lonceng Notifikasi In-App & Digital Signature Pad (`#30`); Pengujian Frontend & End-to-End. |
