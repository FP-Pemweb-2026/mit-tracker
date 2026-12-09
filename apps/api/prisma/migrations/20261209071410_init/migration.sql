-- CreateEnum
CREATE TYPE "Role" AS ENUM ('ADMIN', 'WARGA', 'MABA');

-- CreateEnum
CREATE TYPE "JadwalStatus" AS ENUM ('OPEN', 'FULL', 'CLOSED');

-- CreateEnum
CREATE TYPE "PermintaanStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'CANCELLED', 'COMPLETED');

-- CreateEnum
CREATE TYPE "NotifikasiTipe" AS ENUM ('REQUEST', 'APPROVED', 'REJECTED', 'CANCELLED', 'REMINDER', 'COMPLETED');

-- CreateTable
CREATE TABLE "kelompok_warga" (
    "id" SERIAL NOT NULL,
    "nama_kelompok" TEXT NOT NULL,
    "deskripsi" TEXT,
    "target_min_komposisi" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "kelompok_warga_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "users" (
    "id" SERIAL NOT NULL,
    "nim_nrp" TEXT NOT NULL,
    "nama" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "role" "Role" NOT NULL,
    "kelompok_id" INTEGER,
    "no_kontak" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "minggu_mit" (
    "id" SERIAL NOT NULL,
    "nomor_minggu" INTEGER NOT NULL,
    "tanggal_mulai" DATE NOT NULL,
    "tanggal_selesai" DATE NOT NULL,
    "target_min_warga" INTEGER NOT NULL DEFAULT 8,
    "is_active" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "minggu_mit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "jadwal_ketersediaan" (
    "id" SERIAL NOT NULL,
    "warga_id" INTEGER NOT NULL,
    "minggu_id" INTEGER NOT NULL,
    "tanggal" DATE NOT NULL,
    "jam_mulai" VARCHAR(8) NOT NULL,
    "jam_selesai" VARCHAR(8) NOT NULL,
    "kuota_maks" INTEGER NOT NULL,
    "lokasi_default" TEXT,
    "gmaps_url_default" TEXT,
    "catatan_slot" TEXT,
    "status" "JadwalStatus" NOT NULL DEFAULT 'OPEN',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "jadwal_ketersediaan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "permintaan_mit" (
    "id" SERIAL NOT NULL,
    "jadwal_id" INTEGER NOT NULL,
    "maba_id" INTEGER NOT NULL,
    "warga_id" INTEGER NOT NULL,
    "minggu_id" INTEGER NOT NULL,
    "diajukan_oleh_id" INTEGER,
    "kode_grup" TEXT,
    "status" "PermintaanStatus" NOT NULL DEFAULT 'PENDING',
    "catatan_maba" TEXT,
    "alasan_tolak_atau_batal" TEXT,
    "waktu_pertemuan_final" TIMESTAMP(3),
    "lokasi_final" TEXT,
    "gmaps_url_final" TEXT,
    "catatan_warga" TEXT,
    "ttd_digital_url" TEXT,
    "approved_at" TIMESTAMP(3),
    "completed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "permintaan_mit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notifikasi" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "judul" TEXT NOT NULL,
    "pesan" TEXT NOT NULL,
    "tipe" "NotifikasiTipe" NOT NULL,
    "ref_permintaan_id" INTEGER,
    "is_read" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notifikasi_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "kelompok_warga_nama_kelompok_key" ON "kelompok_warga"("nama_kelompok");

-- CreateIndex
CREATE UNIQUE INDEX "users_nim_nrp_key" ON "users"("nim_nrp");

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE INDEX "users_role_idx" ON "users"("role");

-- CreateIndex
CREATE INDEX "users_kelompok_id_idx" ON "users"("kelompok_id");

-- CreateIndex
CREATE UNIQUE INDEX "minggu_mit_nomor_minggu_key" ON "minggu_mit"("nomor_minggu");

-- CreateIndex
CREATE INDEX "minggu_mit_is_active_idx" ON "minggu_mit"("is_active");

-- CreateIndex
CREATE INDEX "jadwal_ketersediaan_warga_id_minggu_id_idx" ON "jadwal_ketersediaan"("warga_id", "minggu_id");

-- CreateIndex
CREATE INDEX "jadwal_ketersediaan_minggu_id_status_idx" ON "jadwal_ketersediaan"("minggu_id", "status");

-- CreateIndex
CREATE INDEX "permintaan_mit_maba_id_warga_id_status_idx" ON "permintaan_mit"("maba_id", "warga_id", "status");

-- CreateIndex
CREATE INDEX "permintaan_mit_warga_id_minggu_id_status_idx" ON "permintaan_mit"("warga_id", "minggu_id", "status");

-- CreateIndex
CREATE INDEX "permintaan_mit_maba_id_minggu_id_status_idx" ON "permintaan_mit"("maba_id", "minggu_id", "status");

-- CreateIndex
CREATE INDEX "permintaan_mit_jadwal_id_status_idx" ON "permintaan_mit"("jadwal_id", "status");

-- CreateIndex
CREATE INDEX "permintaan_mit_kode_grup_idx" ON "permintaan_mit"("kode_grup");

-- CreateIndex
CREATE INDEX "notifikasi_user_id_is_read_idx" ON "notifikasi"("user_id", "is_read");

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_kelompok_id_fkey" FOREIGN KEY ("kelompok_id") REFERENCES "kelompok_warga"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "jadwal_ketersediaan" ADD CONSTRAINT "jadwal_ketersediaan_warga_id_fkey" FOREIGN KEY ("warga_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "jadwal_ketersediaan" ADD CONSTRAINT "jadwal_ketersediaan_minggu_id_fkey" FOREIGN KEY ("minggu_id") REFERENCES "minggu_mit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "permintaan_mit" ADD CONSTRAINT "permintaan_mit_jadwal_id_fkey" FOREIGN KEY ("jadwal_id") REFERENCES "jadwal_ketersediaan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "permintaan_mit" ADD CONSTRAINT "permintaan_mit_maba_id_fkey" FOREIGN KEY ("maba_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "permintaan_mit" ADD CONSTRAINT "permintaan_mit_warga_id_fkey" FOREIGN KEY ("warga_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "permintaan_mit" ADD CONSTRAINT "permintaan_mit_minggu_id_fkey" FOREIGN KEY ("minggu_id") REFERENCES "minggu_mit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "permintaan_mit" ADD CONSTRAINT "permintaan_mit_diajukan_oleh_id_fkey" FOREIGN KEY ("diajukan_oleh_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifikasi" ADD CONSTRAINT "notifikasi_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifikasi" ADD CONSTRAINT "notifikasi_ref_permintaan_id_fkey" FOREIGN KEY ("ref_permintaan_id") REFERENCES "permintaan_mit"("id") ON DELETE SET NULL ON UPDATE CASCADE;
