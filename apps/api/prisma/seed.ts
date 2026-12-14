import { PrismaClient, Role } from "@prisma/client";
import { resolve } from "node:path";
import { parseCsv } from "../src/lib/csv";
import { inferAngkatanFromNimNrp } from "../src/lib/angkatan";

const prisma = new PrismaClient();
const root = resolve(import.meta.dir, "../../..");
const csvPath = resolve(process.env.SEED_CSV_PATH ?? resolve(root, "data-do-not-commit.csv"));
const picPath = resolve(process.env.SEED_PIC_PATH ?? resolve(root, "data-do-not-commit-pic.json"));
const dummyNrp = [
  "5025221001", "5025231001", "5025241001", "5025221002", "5025241002",
  "5025221003", "5025251001", "5025251002", "5025251003",
];
const dummyGroups = ["Kelompok A", "Kelompok B", "Kelompok C"];

async function main() {
  const rows = parseCsv(await Bun.file(csvPath).text());
  const headers = rows.shift()?.map((value) => value.trim().toLowerCase()) ?? [];
  const required = ["nim_nrp", "nama", "email", "role", "password", "nama_kelompok", "no_kontak"];
  for (const header of required) {
    if (!headers.includes(header)) throw new Error(`Kolom CSV tidak ditemukan: ${header}`);
  }
  const seenNrp = new Set<string>();
  const seenEmail = new Set<string>();
  const users = rows.map((row, index) => {
    const field = (name: string) => (row[headers.indexOf(name)] ?? "").trim();
    const nimNrp = field("nim_nrp");
    const nama = field("nama");
    const email = field("email").toLowerCase();
    const role = field("role");
    const password = row[headers.indexOf("password")] ?? "";
    const namaKelompok = field("nama_kelompok");
    const noKontak = field("no_kontak") || null;
    const angkatan = role === Role.WARGA ? inferAngkatanFromNimNrp(nimNrp) : null;
    if (!nimNrp || !nama || !email || !password || (role !== Role.WARGA && role !== Role.MABA)) {
      throw new Error(`Data wajib atau role tidak valid di baris CSV ${index + 2}`);
    }
    if (seenNrp.has(nimNrp.toLowerCase()) || seenEmail.has(email)) {
      throw new Error(`NRP atau email duplikat di baris CSV ${index + 2}`);
    }
    if ((role === Role.WARGA && (!angkatan || !/^Kelompok ([1-9]|1\d|2\d)$/.test(namaKelompok))) ||
        (role === Role.MABA && namaKelompok)) {
      throw new Error(`Angkatan atau kelompok tidak valid di baris CSV ${index + 2}`);
    }
    seenNrp.add(nimNrp.toLowerCase());
    seenEmail.add(email);
    return { nimNrp, nama, email, role: role as Role, password, namaKelompok, noKontak, angkatan };
  });
  if (!users.length) throw new Error("CSV tidak berisi pengguna");
  const picByGroup = await Bun.file(picPath).json() as Record<string, string>;
  for (let n = 1; n <= 29; n++) {
    const group = `Kelompok ${n}`;
    if (!users.some((u) => u.nimNrp === picByGroup[group] && u.namaKelompok === group && u.role === Role.WARGA)) {
      throw new Error(`PIC ${group} belum ada atau tidak sesuai anggota CSV; periksa ${picPath}`);
    }
  }
  if (users.some((u) => dummyNrp.includes(u.nimNrp) || u.nimNrp === "ADMIN001" || u.email === "admin@mit.local")) {
    throw new Error("CSV berbenturan dengan akun admin atau akun dummy lama");
  }
  if (process.argv.includes("--validate")) {
    console.log(`[seed] Validasi berhasil: ${users.length} pengguna dan 29 PIC.`);
    return;
  }

  const passwordHashes = new Map<string, string>();
  for (const password of new Set(users.map((u) => u.password))) {
    passwordHashes.set(password, await Bun.password.hash(password, { algorithm: "bcrypt", cost: 10 }));
  }
  const adminPasswordHash = await Bun.password.hash(process.env.SEED_DEFAULT_PASSWORD ?? "password123", {
    algorithm: "bcrypt", cost: 10,
  });

  await prisma.$transaction(async (tx) => {
    await tx.aturanMit.upsert({
      where: { id: 1 }, update: {},
      create: { id: 1, warnMaxMabaPerForum: 4, warnMaxMabaPerWargaMinggu: 12, warnJamSelesaiMaks: "22:00" },
    });
    for (const item of [
      { angkatan: 2022, targetMinWarga: 4 },
      { angkatan: 2023, targetMinWarga: 24 },
      { angkatan: 2024, targetMinWarga: 72 },
    ]) {
      await tx.thresholdAngkatan.upsert({ where: { angkatan: item.angkatan }, update: { targetMinWarga: item.targetMinWarga }, create: item });
    }
    await tx.user.upsert({
      where: { nimNrp: "ADMIN001" }, update: {},
      create: { nimNrp: "ADMIN001", nama: "Admin Panitia MIT", email: "admin@mit.local", role: Role.ADMIN, noKontak: "081200000001", passwordHash: adminPasswordHash },
    });

    // Remove only accounts and groups from the previous example seed.
    const unexpectedMembers = await tx.user.count({ where: { kelompok: { namaKelompok: { in: dummyGroups } }, nimNrp: { notIn: dummyNrp } } });
    if (unexpectedMembers) throw new Error("Kelompok contoh berisi anggota lain; pindahkan anggotanya sebelum menjalankan seed");
    await tx.kelompokWarga.updateMany({ where: { namaKelompok: { in: dummyGroups } }, data: { picUserId: null } });
    await tx.ketersediaanMingguan.deleteMany({ where: { kelompok: { namaKelompok: { in: dummyGroups } } } });
    await tx.user.deleteMany({
      where: {
        nimNrp: { in: dummyNrp },
        email: { endsWith: "@mit.local" },
        role: { not: Role.ADMIN },
      },
    });
    await tx.kelompokWarga.deleteMany({ where: { namaKelompok: { in: dummyGroups } } });

    const groups = new Map<string, number>();
    for (let n = 1; n <= 29; n++) {
      const namaKelompok = `Kelompok ${n}`;
      const group = await tx.kelompokWarga.upsert({ where: { namaKelompok }, update: {}, create: { namaKelompok } });
      groups.set(namaKelompok, group.id);
    }
    const ids = new Map<string, number>();
    for (const u of users) {
      const data = { nama: u.nama, email: u.email, role: u.role, angkatan: u.angkatan, kelompokId: groups.get(u.namaKelompok) ?? null, noKontak: u.noKontak };
      const user = await tx.user.upsert({
        where: { nimNrp: u.nimNrp }, update: data,
        create: { nimNrp: u.nimNrp, ...data, passwordHash: passwordHashes.get(u.password)! },
      });
      ids.set(u.nimNrp, user.id);
    }
    for (const [name, nrp] of Object.entries(picByGroup)) {
      if (groups.has(name)) {
        await tx.kelompokWarga.update({ where: { namaKelompok: name }, data: { picUserId: ids.get(nrp)! } });
      }
    }
    for (const item of [
      { nomorMinggu: 1, tanggalMulai: new Date("2026-09-01T00:00:00.000Z"), tanggalSelesai: new Date("2026-09-07T00:00:00.000Z"), targetMinWarga: 8, isActive: true },
      { nomorMinggu: 2, tanggalMulai: new Date("2026-09-08T00:00:00.000Z"), tanggalSelesai: new Date("2026-09-14T00:00:00.000Z"), targetMinWarga: 8, isActive: false },
    ]) {
      await tx.mingguMit.upsert({ where: { nomorMinggu: item.nomorMinggu }, update: item, create: item });
    }
  }, { timeout: 60000 });
  console.log(`[seed] Selesai: ${users.length} pengguna dan 29 kelompok.`);
}

main().catch((error) => {
  console.error("[seed] Error:", error);
  process.exitCode = 1;
}).finally(async () => { await prisma.$disconnect(); });
