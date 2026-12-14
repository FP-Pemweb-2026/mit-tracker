-- DropForeignKey
ALTER TABLE "jadwal_ketersediaan" DROP CONSTRAINT "jadwal_ketersediaan_minggu_id_fkey";

-- DropForeignKey
ALTER TABLE "jadwal_ketersediaan" DROP CONSTRAINT "jadwal_ketersediaan_warga_id_fkey";

-- DropForeignKey
ALTER TABLE "notifikasi" DROP CONSTRAINT "notifikasi_ref_permintaan_id_fkey";

-- DropForeignKey
ALTER TABLE "permintaan_mit" DROP CONSTRAINT "permintaan_mit_diajukan_oleh_id_fkey";

-- DropForeignKey
ALTER TABLE "permintaan_mit" DROP CONSTRAINT "permintaan_mit_jadwal_id_fkey";

-- DropForeignKey
ALTER TABLE "permintaan_mit" DROP CONSTRAINT "permintaan_mit_maba_id_fkey";

-- DropForeignKey
ALTER TABLE "permintaan_mit" DROP CONSTRAINT "permintaan_mit_minggu_id_fkey";

-- DropForeignKey
ALTER TABLE "permintaan_mit" DROP CONSTRAINT "permintaan_mit_warga_id_fkey";

-- AlterTable
ALTER TABLE "kelompok_warga" DROP COLUMN "target_min_komposisi",
ADD COLUMN     "kontak_pic" TEXT,
ADD COLUMN     "pic_user_id" INTEGER,
ADD COLUMN     "rules" TEXT;

-- AlterTable
ALTER TABLE "notifikasi" DROP COLUMN "ref_permintaan_id",
ADD COLUMN     "ref_pertemuan_id" INTEGER;

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "angkatan" INTEGER,
ADD COLUMN     "saved_ttd_url" TEXT;

-- DropTable
DROP TABLE "jadwal_ketersediaan";

-- DropTable
DROP TABLE "permintaan_mit";

-- DropEnum
DROP TYPE "JadwalStatus";

-- CreateTable
CREATE TABLE "aturan_mit" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "warn_max_maba_per_forum" INTEGER NOT NULL DEFAULT 4,
    "warn_max_maba_per_warga_minggu" INTEGER NOT NULL DEFAULT 12,
    "warn_jam_selesai_maks" VARCHAR(8) NOT NULL DEFAULT '22:00',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "aturan_mit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "threshold_angkatan" (
    "id" SERIAL NOT NULL,
    "angkatan" INTEGER NOT NULL,
    "target_min_warga" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "threshold_angkatan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ketersediaan_mingguan" (
    "id" SERIAL NOT NULL,
    "kelompok_id" INTEGER,
    "owner_warga_id" INTEGER,
    "minggu_id" INTEGER NOT NULL,
    "updated_by_id" INTEGER NOT NULL,
    "is_available" BOOLEAN NOT NULL DEFAULT true,
    "catatan_ketersediaan" TEXT,
    "lokasi_default" TEXT,
    "gmaps_url_default" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ketersediaan_mingguan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ketersediaan_warga" (
    "id" SERIAL NOT NULL,
    "ketersediaan_id" INTEGER NOT NULL,
    "warga_id" INTEGER NOT NULL,
    "is_from_kelompok" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ketersediaan_warga_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pertemuan_mit" (
    "id" SERIAL NOT NULL,
    "ketersediaan_id" INTEGER NOT NULL,
    "minggu_id" INTEGER NOT NULL,
    "diajukan_oleh_id" INTEGER NOT NULL,
    "tanggal_usulan" DATE NOT NULL,
    "jam_mulai_usulan" VARCHAR(8) NOT NULL,
    "jam_selesai_usulan" VARCHAR(8) NOT NULL,
    "lokasi_usulan" TEXT,
    "catatan_maba" TEXT,
    "status" "PermintaanStatus" NOT NULL DEFAULT 'PENDING',
    "alasan_tolak_atau_batal" TEXT,
    "waktu_pertemuan_final" TIMESTAMP(3),
    "lokasi_final" TEXT,
    "gmaps_url_final" TEXT,
    "catatan_warga" TEXT,
    "approved_at" TIMESTAMP(3),
    "completed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "pertemuan_mit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pertemuan_maba" (
    "id" SERIAL NOT NULL,
    "pertemuan_id" INTEGER NOT NULL,
    "maba_id" INTEGER NOT NULL,
    "is_pengaju" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pertemuan_maba_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pertemuan_warga" (
    "id" SERIAL NOT NULL,
    "pertemuan_id" INTEGER NOT NULL,
    "warga_id" INTEGER NOT NULL,
    "is_from_kelompok" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pertemuan_warga_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ttd_pertemuan" (
    "id" SERIAL NOT NULL,
    "pertemuan_id" INTEGER NOT NULL,
    "maba_id" INTEGER NOT NULL,
    "warga_id" INTEGER NOT NULL,
    "minggu_id" INTEGER NOT NULL,
    "ttd_digital_url" TEXT,
    "signed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ttd_pertemuan_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "threshold_angkatan_angkatan_key" ON "threshold_angkatan"("angkatan");

-- CreateIndex
CREATE INDEX "ketersediaan_mingguan_minggu_id_is_available_idx" ON "ketersediaan_mingguan"("minggu_id", "is_available");

-- CreateIndex
CREATE UNIQUE INDEX "ketersediaan_mingguan_kelompok_id_minggu_id_key" ON "ketersediaan_mingguan"("kelompok_id", "minggu_id");

-- CreateIndex
CREATE UNIQUE INDEX "ketersediaan_mingguan_owner_warga_id_minggu_id_key" ON "ketersediaan_mingguan"("owner_warga_id", "minggu_id");

-- CreateIndex
CREATE INDEX "ketersediaan_warga_warga_id_idx" ON "ketersediaan_warga"("warga_id");

-- CreateIndex
CREATE UNIQUE INDEX "ketersediaan_warga_ketersediaan_id_warga_id_key" ON "ketersediaan_warga"("ketersediaan_id", "warga_id");

-- CreateIndex
CREATE INDEX "pertemuan_mit_ketersediaan_id_status_idx" ON "pertemuan_mit"("ketersediaan_id", "status");

-- CreateIndex
CREATE INDEX "pertemuan_mit_minggu_id_status_idx" ON "pertemuan_mit"("minggu_id", "status");

-- CreateIndex
CREATE INDEX "pertemuan_mit_diajukan_oleh_id_idx" ON "pertemuan_mit"("diajukan_oleh_id");

-- CreateIndex
CREATE INDEX "pertemuan_maba_maba_id_idx" ON "pertemuan_maba"("maba_id");

-- CreateIndex
CREATE UNIQUE INDEX "pertemuan_maba_pertemuan_id_maba_id_key" ON "pertemuan_maba"("pertemuan_id", "maba_id");

-- CreateIndex
CREATE INDEX "pertemuan_warga_warga_id_idx" ON "pertemuan_warga"("warga_id");

-- CreateIndex
CREATE UNIQUE INDEX "pertemuan_warga_pertemuan_id_warga_id_key" ON "pertemuan_warga"("pertemuan_id", "warga_id");

-- CreateIndex
CREATE INDEX "ttd_pertemuan_pertemuan_id_idx" ON "ttd_pertemuan"("pertemuan_id");

-- CreateIndex
CREATE INDEX "ttd_pertemuan_warga_id_minggu_id_idx" ON "ttd_pertemuan"("warga_id", "minggu_id");

-- CreateIndex
CREATE INDEX "ttd_pertemuan_maba_id_minggu_id_idx" ON "ttd_pertemuan"("maba_id", "minggu_id");

-- CreateIndex
CREATE UNIQUE INDEX "ttd_pertemuan_maba_id_warga_id_key" ON "ttd_pertemuan"("maba_id", "warga_id");

-- CreateIndex
CREATE INDEX "kelompok_warga_pic_user_id_idx" ON "kelompok_warga"("pic_user_id");

-- CreateIndex
CREATE INDEX "users_angkatan_idx" ON "users"("angkatan");

-- AddForeignKey
ALTER TABLE "kelompok_warga" ADD CONSTRAINT "kelompok_warga_pic_user_id_fkey" FOREIGN KEY ("pic_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ketersediaan_mingguan" ADD CONSTRAINT "ketersediaan_mingguan_kelompok_id_fkey" FOREIGN KEY ("kelompok_id") REFERENCES "kelompok_warga"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ketersediaan_mingguan" ADD CONSTRAINT "ketersediaan_mingguan_owner_warga_id_fkey" FOREIGN KEY ("owner_warga_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ketersediaan_mingguan" ADD CONSTRAINT "ketersediaan_mingguan_minggu_id_fkey" FOREIGN KEY ("minggu_id") REFERENCES "minggu_mit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ketersediaan_mingguan" ADD CONSTRAINT "ketersediaan_mingguan_updated_by_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ketersediaan_warga" ADD CONSTRAINT "ketersediaan_warga_ketersediaan_id_fkey" FOREIGN KEY ("ketersediaan_id") REFERENCES "ketersediaan_mingguan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ketersediaan_warga" ADD CONSTRAINT "ketersediaan_warga_warga_id_fkey" FOREIGN KEY ("warga_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pertemuan_mit" ADD CONSTRAINT "pertemuan_mit_ketersediaan_id_fkey" FOREIGN KEY ("ketersediaan_id") REFERENCES "ketersediaan_mingguan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pertemuan_mit" ADD CONSTRAINT "pertemuan_mit_minggu_id_fkey" FOREIGN KEY ("minggu_id") REFERENCES "minggu_mit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pertemuan_mit" ADD CONSTRAINT "pertemuan_mit_diajukan_oleh_id_fkey" FOREIGN KEY ("diajukan_oleh_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pertemuan_maba" ADD CONSTRAINT "pertemuan_maba_pertemuan_id_fkey" FOREIGN KEY ("pertemuan_id") REFERENCES "pertemuan_mit"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pertemuan_maba" ADD CONSTRAINT "pertemuan_maba_maba_id_fkey" FOREIGN KEY ("maba_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pertemuan_warga" ADD CONSTRAINT "pertemuan_warga_pertemuan_id_fkey" FOREIGN KEY ("pertemuan_id") REFERENCES "pertemuan_mit"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pertemuan_warga" ADD CONSTRAINT "pertemuan_warga_warga_id_fkey" FOREIGN KEY ("warga_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ttd_pertemuan" ADD CONSTRAINT "ttd_pertemuan_pertemuan_id_fkey" FOREIGN KEY ("pertemuan_id") REFERENCES "pertemuan_mit"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ttd_pertemuan" ADD CONSTRAINT "ttd_pertemuan_maba_id_fkey" FOREIGN KEY ("maba_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ttd_pertemuan" ADD CONSTRAINT "ttd_pertemuan_warga_id_fkey" FOREIGN KEY ("warga_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ttd_pertemuan" ADD CONSTRAINT "ttd_pertemuan_minggu_id_fkey" FOREIGN KEY ("minggu_id") REFERENCES "minggu_mit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifikasi" ADD CONSTRAINT "notifikasi_ref_pertemuan_id_fkey" FOREIGN KEY ("ref_pertemuan_id") REFERENCES "pertemuan_mit"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Seed singleton AturanMit defaults
INSERT INTO "aturan_mit" ("id", "warn_max_maba_per_forum", "warn_max_maba_per_warga_minggu", "warn_jam_selesai_maks", "updated_at")
VALUES (1, 4, 12, '22:00', CURRENT_TIMESTAMP)
ON CONFLICT ("id") DO NOTHING;

-- Seed default ThresholdAngkatan from Rules MIT
INSERT INTO "threshold_angkatan" ("angkatan", "target_min_warga", "updated_at")
VALUES
  (2022, 4, CURRENT_TIMESTAMP),
  (2023, 24, CURRENT_TIMESTAMP),
  (2024, 72, CURRENT_TIMESTAMP)
ON CONFLICT ("angkatan") DO NOTHING;

-- Backfill angkatan for existing WARGA accounts from NRP digits 5-6 (e.g. 5027241047 -> 2024)
UPDATE "users"
SET "angkatan" = 2000 + substring("nim_nrp" from 5 for 2)::int
WHERE "role" = 'WARGA'
  AND "angkatan" IS NULL
  AND "nim_nrp" ~ '^[0-9]{4}(1[5-9]|2[0-9]|3[0-5])';
