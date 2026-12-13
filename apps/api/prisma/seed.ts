import { PrismaClient, Role } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const defaultPassword = process.env.SEED_DEFAULT_PASSWORD ?? "password123";
  const passwordHash = await Bun.password.hash(defaultPassword, {
    algorithm: "bcrypt",
    cost: 10,
  });

  // 1. Seed Singleton Aturan MIT (Soft Warning Defaults)
  await prisma.aturanMit.upsert({
    where: { id: 1 },
    update: {},
    create: {
      id: 1,
      warnMaxMabaPerForum: 4,
      warnMaxMabaPerWargaMinggu: 12,
      warnJamSelesaiMaks: "22:00",
    },
  });

  // 2. Seed Threshold Minimal per Angkatan Warga
  const thresholdSeed = [
    { angkatan: 2022, targetMinWarga: 4 },
    { angkatan: 2023, targetMinWarga: 24 },
    { angkatan: 2024, targetMinWarga: 72 },
  ];

  for (const t of thresholdSeed) {
    await prisma.thresholdAngkatan.upsert({
      where: { angkatan: t.angkatan },
      update: { targetMinWarga: t.targetMinWarga },
      create: t,
    });
  }

  // 3. Seed Kelompok Warga (Lintas Angkatan + PIC + Rules)
  const kelompokSeed = [
    {
      namaKelompok: "Kelompok A",
      deskripsi: "Kelompok Warga Lintas Angkatan (2022, 2023, 2024)",
      kontakPic: "wa.me/6281200000011 (Andi)",
      rules:
        "1. Weekdays setelah kuliah selesai (maks. 22.00 WIB)\n2. Area ITS / maks. radius 5 KM dari ITS\n3. Siapkan topik obrolan sebelum bertemu",
    },
    {
      namaKelompok: "Kelompok B",
      deskripsi: "Kelompok Warga Lintas Angkatan (2022 & 2024)",
      kontakPic: "wa.me/6281200000012 (Siti)",
      rules:
        "1. Konfirmasi minimal H-10 jam sebelum jadwal\n2. Tidak boleh merokok/vape saat forum\n3. Durasi pertemuan minimal 30 menit",
    },
    {
      namaKelompok: "Kelompok C",
      deskripsi: "Kelompok Warga Lintas Angkatan (2022 & 2024)",
      kontakPic: "wa.me/6281200000013 (Raka)",
      rules:
        "1. Menerima forum santai di Kantin / Perpus ITS\n2. Maksimal keterlambatan 15 menit",
    },
  ];

  const kelompokMap = new Map<string, number>();
  for (const item of kelompokSeed) {
    const kelompok = await prisma.kelompokWarga.upsert({
      where: { namaKelompok: item.namaKelompok },
      update: {
        deskripsi: item.deskripsi,
        kontakPic: item.kontakPic,
        rules: item.rules,
      },
      create: item,
    });
    kelompokMap.set(kelompok.namaKelompok, kelompok.id);
  }

  // 4. Seed Users (Admin, Warga Lintas Angkatan, Maba)
  const usersSeed = [
    {
      nimNrp: "ADMIN001",
      nama: "Admin Panitia MIT",
      email: "admin@mit.local",
      role: Role.ADMIN,
      angkatan: null,
      kelompokId: null,
      noKontak: "081200000001",
    },
    {
      nimNrp: "5025221001",
      nama: "Andi Wijaya",
      email: "andi.warga@mit.local",
      role: Role.WARGA,
      angkatan: 2022,
      kelompokId: kelompokMap.get("Kelompok A") ?? null,
      noKontak: "081200000011",
    },
    {
      nimNrp: "5025231001",
      nama: "Dewi Anggraini",
      email: "dewi.warga@mit.local",
      role: Role.WARGA,
      angkatan: 2023,
      kelompokId: kelompokMap.get("Kelompok A") ?? null,
      noKontak: "081200000014",
    },
    {
      nimNrp: "5025241001",
      nama: "Fajar Hidayat",
      email: "fajar.warga@mit.local",
      role: Role.WARGA,
      angkatan: 2024,
      kelompokId: kelompokMap.get("Kelompok A") ?? null,
      noKontak: "081200000015",
    },
    {
      nimNrp: "5025221002",
      nama: "Siti Rahmawati",
      email: "siti.warga@mit.local",
      role: Role.WARGA,
      angkatan: 2022,
      kelompokId: kelompokMap.get("Kelompok B") ?? null,
      noKontak: "081200000012",
    },
    {
      nimNrp: "5025241002",
      nama: "Nadia Kusuma",
      email: "nadia.warga@mit.local",
      role: Role.WARGA,
      angkatan: 2024,
      kelompokId: kelompokMap.get("Kelompok B") ?? null,
      noKontak: "081200000016",
    },
    {
      nimNrp: "5025221003",
      nama: "Raka Pratama",
      email: "raka.warga@mit.local",
      role: Role.WARGA,
      angkatan: 2022,
      kelompokId: kelompokMap.get("Kelompok C") ?? null,
      noKontak: "081200000013",
    },
    {
      nimNrp: "5025251001",
      nama: "Budi Santoso",
      email: "budi.maba@mit.local",
      role: Role.MABA,
      angkatan: null,
      kelompokId: null,
      noKontak: "081200000101",
    },
    {
      nimNrp: "5025251002",
      nama: "Citra Lestari",
      email: "citra.maba@mit.local",
      role: Role.MABA,
      angkatan: null,
      kelompokId: null,
      noKontak: "081200000102",
    },
    {
      nimNrp: "5025251003",
      nama: "Dimas Nugroho",
      email: "dimas.maba@mit.local",
      role: Role.MABA,
      angkatan: null,
      kelompokId: null,
      noKontak: "081200000103",
    },
  ];

  const userMap = new Map<string, number>();
  for (const u of usersSeed) {
    const user = await prisma.user.upsert({
      where: { nimNrp: u.nimNrp },
      update: {
        nama: u.nama,
        email: u.email,
        role: u.role,
        angkatan: u.angkatan,
        kelompokId: u.kelompokId,
        noKontak: u.noKontak,
      },
      create: {
        ...u,
        passwordHash,
      },
    });
    userMap.set(user.email, user.id);
  }

  // Assign PIC to each KelompokWarga
  const picAssignments = [
    { namaKelompok: "Kelompok A", email: "andi.warga@mit.local" },
    { namaKelompok: "Kelompok B", email: "siti.warga@mit.local" },
    { namaKelompok: "Kelompok C", email: "raka.warga@mit.local" },
  ];
  for (const p of picAssignments) {
    const kId = kelompokMap.get(p.namaKelompok);
    const uId = userMap.get(p.email);
    if (kId && uId) {
      await prisma.kelompokWarga.update({
        where: { id: kId },
        data: { picUserId: uId },
      });
    }
  }

  // 5. Seed Minggu MIT (1 minggu aktif, 1 minggu berikutnya)
  const mingguSeed = [
    {
      nomorMinggu: 1,
      tanggalMulai: new Date("2026-09-01T00:00:00.000Z"),
      tanggalSelesai: new Date("2026-09-07T00:00:00.000Z"),
      targetMinWarga: 8,
      isActive: true,
    },
    {
      nomorMinggu: 2,
      tanggalMulai: new Date("2026-09-08T00:00:00.000Z"),
      tanggalSelesai: new Date("2026-09-14T00:00:00.000Z"),
      targetMinWarga: 8,
      isActive: false,
    },
  ];

  const mingguMap = new Map<number, number>();
  for (const m of mingguSeed) {
    const minggu = await prisma.mingguMit.upsert({
      where: { nomorMinggu: m.nomorMinggu },
      update: {
        tanggalMulai: m.tanggalMulai,
        tanggalSelesai: m.tanggalSelesai,
        targetMinWarga: m.targetMinWarga,
        isActive: m.isActive,
      },
      create: m,
    });
    mingguMap.set(minggu.nomorMinggu, minggu.id);
  }

  // 6. Seed Default KetersediaanMingguan on Minggu 1 (Kelompok A & Kelompok B AVAIL)
  const minggu1Id = mingguMap.get(1);
  const kelompokAId = kelompokMap.get("Kelompok A");
  const kelompokBId = kelompokMap.get("Kelompok B");
  const andiId = userMap.get("andi.warga@mit.local");
  const sitiId = userMap.get("siti.warga@mit.local");

  if (minggu1Id && kelompokAId && andiId) {
    const kA = await prisma.ketersediaanMingguan.upsert({
      where: {
        kelompokId_mingguId: { kelompokId: kelompokAId, mingguId: minggu1Id },
      },
      update: {},
      create: {
        kelompokId: kelompokAId,
        mingguId: minggu1Id,
        updatedById: andiId,
        isAvailable: true,
        catatanKetersediaan: "Tersedia Senin–Jumat pukul 16.00–21.00 WIB setelah jam kuliah.",
        lokasiDefault: "Kantin Pusat ITS",
        gmapsUrlDefault: "https://maps.google.com/?q=ITS+Surabaya",
      },
    });

    const anggotaA = await prisma.user.findMany({
      where: { kelompokId: kelompokAId, role: Role.WARGA },
      select: { id: true },
    });
    for (const member of anggotaA) {
      await prisma.ketersediaanWarga.upsert({
        where: {
          ketersediaanId_wargaId: { ketersediaanId: kA.id, wargaId: member.id },
        },
        update: {},
        create: {
          ketersediaanId: kA.id,
          wargaId: member.id,
          isFromKelompok: true,
        },
      });
    }
  }

  if (minggu1Id && kelompokBId && sitiId) {
    const kB = await prisma.ketersediaanMingguan.upsert({
      where: {
        kelompokId_mingguId: { kelompokId: kelompokBId, mingguId: minggu1Id },
      },
      update: {},
      create: {
        kelompokId: kelompokBId,
        mingguId: minggu1Id,
        updatedById: sitiId,
        isAvailable: true,
        catatanKetersediaan: "Weekdays setelah maghrib (18.30–21.30 WIB), Rabu bisa siang.",
        lokasiDefault: "Perpustakaan Pusat ITS Lt. 2",
      },
    });

    const anggotaB = await prisma.user.findMany({
      where: { kelompokId: kelompokBId, role: Role.WARGA },
      select: { id: true },
    });
    for (const member of anggotaB) {
      await prisma.ketersediaanWarga.upsert({
        where: {
          ketersediaanId_wargaId: { ketersediaanId: kB.id, wargaId: member.id },
        },
        update: {},
        create: {
          ketersediaanId: kB.id,
          wargaId: member.id,
          isFromKelompok: true,
        },
      });
    }
  }

  console.log("[seed] Seed v2.1 completed successfully.");
  console.log("[seed] Default accounts (password:", defaultPassword + "):");
  console.log("  - ADMIN : admin@mit.local (NIM: ADMIN001)");
  console.log(
    "  - WARGA : andi.warga@mit.local (2022) / dewi.warga@mit.local (2023) / fajar.warga@mit.local (2024) / siti.warga@mit.local / nadia.warga@mit.local / raka.warga@mit.local"
  );
  console.log("  - MABA  : budi.maba@mit.local / citra.maba@mit.local / dimas.maba@mit.local");
}

main()
  .catch((err) => {
    console.error("[seed] Error:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
