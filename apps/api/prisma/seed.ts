import { PrismaClient, Role } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const defaultPassword = process.env.SEED_DEFAULT_PASSWORD ?? "password123";
  const passwordHash = await Bun.password.hash(defaultPassword, {
    algorithm: "bcrypt",
    cost: 10,
  });

  // 1. Seed Kelompok Warga
  const kelompokSeed = [
    {
      namaKelompok: "Kelompok A",
      deskripsi: "Kelompok Warga Angkatan 2023",
      targetMinKomposisi: 4,
    },
    {
      namaKelompok: "Kelompok B",
      deskripsi: "Kelompok Warga Angkatan 2024",
      targetMinKomposisi: 4,
    },
    {
      namaKelompok: "Kelompok C",
      deskripsi: "Kelompok Warga Angkatan 2022",
      targetMinKomposisi: 4,
    },
  ];

  const kelompokMap = new Map<string, number>();
  for (const item of kelompokSeed) {
    const kelompok = await prisma.kelompokWarga.upsert({
      where: { namaKelompok: item.namaKelompok },
      update: {
        deskripsi: item.deskripsi,
        targetMinKomposisi: item.targetMinKomposisi,
      },
      create: item,
    });
    kelompokMap.set(kelompok.namaKelompok, kelompok.id);
  }

  // 2. Seed Users (Admin, Warga, Maba)
  const usersSeed = [
    {
      nimNrp: "ADMIN001",
      nama: "Admin Panitia MIT",
      email: "admin@mit.local",
      role: Role.ADMIN,
      kelompokId: null,
      noKontak: "081200000001",
    },
    {
      nimNrp: "5025221001",
      nama: "Andi Wijaya",
      email: "andi.warga@mit.local",
      role: Role.WARGA,
      kelompokId: kelompokMap.get("Kelompok A") ?? null,
      noKontak: "081200000011",
    },
    {
      nimNrp: "5025221002",
      nama: "Siti Rahmawati",
      email: "siti.warga@mit.local",
      role: Role.WARGA,
      kelompokId: kelompokMap.get("Kelompok B") ?? null,
      noKontak: "081200000012",
    },
    {
      nimNrp: "5025221003",
      nama: "Raka Pratama",
      email: "raka.warga@mit.local",
      role: Role.WARGA,
      kelompokId: kelompokMap.get("Kelompok C") ?? null,
      noKontak: "081200000013",
    },
    {
      nimNrp: "5025251001",
      nama: "Budi Santoso",
      email: "budi.maba@mit.local",
      role: Role.MABA,
      kelompokId: null,
      noKontak: "081200000101",
    },
    {
      nimNrp: "5025251002",
      nama: "Citra Lestari",
      email: "citra.maba@mit.local",
      role: Role.MABA,
      kelompokId: null,
      noKontak: "081200000102",
    },
    {
      nimNrp: "5025251003",
      nama: "Dimas Nugroho",
      email: "dimas.maba@mit.local",
      role: Role.MABA,
      kelompokId: null,
      noKontak: "081200000103",
    },
  ];

  for (const u of usersSeed) {
    await prisma.user.upsert({
      where: { nimNrp: u.nimNrp },
      update: {
        nama: u.nama,
        email: u.email,
        role: u.role,
        kelompokId: u.kelompokId,
        noKontak: u.noKontak,
      },
      create: {
        ...u,
        passwordHash,
      },
    });
  }

  // 3. Seed Minggu MIT (1 minggu aktif, 1 minggu berikutnya)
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

  for (const m of mingguSeed) {
    await prisma.mingguMit.upsert({
      where: { nomorMinggu: m.nomorMinggu },
      update: {
        tanggalMulai: m.tanggalMulai,
        tanggalSelesai: m.tanggalSelesai,
        targetMinWarga: m.targetMinWarga,
        isActive: m.isActive,
      },
      create: m,
    });
  }

  console.log("[seed] Seed completed successfully.");
  console.log("[seed] Default accounts (password:", defaultPassword + "):");
  console.log("  - ADMIN : admin@mit.local (NIM: ADMIN001)");
  console.log("  - WARGA : andi.warga@mit.local / siti.warga@mit.local / raka.warga@mit.local");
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
