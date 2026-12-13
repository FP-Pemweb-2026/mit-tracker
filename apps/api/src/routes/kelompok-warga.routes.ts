import { Role } from "@prisma/client";
import { Router } from "express";
import { z } from "zod";
import { AppError, asyncHandler, parseIntParam, sendSuccess } from "../lib/http";
import { prisma } from "../lib/prisma";
import { requireAuth, requireRole } from "../middleware/auth";

export const kelompokWargaPublicRouter = Router();
export const kelompokWargaAdminRouter = Router();

const createKelompokSchema = z.object({
  namaKelompok: z
    .string("Nama kelompok wajib diisi")
    .trim()
    .min(1, "Nama kelompok wajib diisi")
    .max(100, "Nama kelompok maksimal 100 karakter"),
  deskripsi: z
    .string()
    .trim()
    .max(500, "Deskripsi maksimal 500 karakter")
    .optional()
    .nullable(),
  picUserId: z
    .number("PIC harus berupa ID user")
    .int("ID PIC harus bilangan bulat")
    .positive("ID PIC tidak valid")
    .optional()
    .nullable(),
  kontakPic: z
    .string()
    .trim()
    .max(120, "Kontak PIC maksimal 120 karakter")
    .optional()
    .nullable(),
  rules: z
    .string()
    .trim()
    .max(3000, "Rules kelompok maksimal 3000 karakter")
    .optional()
    .nullable(),
});

const updateKelompokSchema = createKelompokSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: "Minimal satu field harus diisi untuk diperbarui",
  });

const mapMembersSchema = z.object({
  wargaIds: z
    .array(z.number().int("ID warga harus bilangan bulat").positive("ID warga tidak valid"))
    .default([]),
  mode: z.enum(["set", "add"]).optional().default("set"),
});

// Field yang boleh diubah sendiri oleh WARGA (namaKelompok TIDAK termasuk).
const updateOwnKelompokSchema = z
  .object({
    deskripsi: z
      .string()
      .trim()
      .max(500, "Deskripsi maksimal 500 karakter")
      .optional()
      .nullable(),
    picUserId: z
      .number("PIC harus berupa ID user")
      .int("ID PIC harus bilangan bulat")
      .positive("ID PIC tidak valid")
      .optional()
      .nullable(),
    kontakPic: z
      .string()
      .trim()
      .max(120, "Kontak PIC maksimal 120 karakter")
      .optional()
      .nullable(),
    rules: z
      .string()
      .trim()
      .max(3000, "Rules kelompok maksimal 3000 karakter")
      .optional()
      .nullable(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Minimal satu field harus diisi untuk diperbarui",
  });

const kelompokInclude = {
  pic: {
    select: {
      id: true,
      nimNrp: true,
      nama: true,
      angkatan: true,
      noKontak: true,
    },
  },
  warga: {
    where: { role: Role.WARGA },
    orderBy: [{ angkatan: "asc" as const }, { nama: "asc" as const }],
    select: {
      id: true,
      nimNrp: true,
      nama: true,
      angkatan: true,
      noKontak: true,
    },
  },
  _count: {
    select: {
      warga: {
        where: { role: Role.WARGA },
      },
    },
  },
};

async function listKelompokWarga() {
  const rows = await prisma.kelompokWarga.findMany({
    orderBy: [{ namaKelompok: "asc" }],
    include: kelompokInclude,
  });

  return rows.map((k) => ({
    id: k.id,
    namaKelompok: k.namaKelompok,
    deskripsi: k.deskripsi,
    picUserId: k.picUserId,
    kontakPic: k.kontakPic,
    rules: k.rules,
    pic: k.pic,
    anggota: k.warga,
    jumlahWarga: k._count.warga,
  }));
}

async function resolvePicUserId(
  picUserId: number | null | undefined
): Promise<number | null> {
  if (picUserId === undefined || picUserId === null) return null;
  const user = await prisma.user.findUnique({
    where: { id: picUserId },
    select: { id: true, role: true },
  });
  if (!user) {
    throw new AppError(422, `User PIC dengan ID ${picUserId} tidak ditemukan`, [
      { field: "picUserId", message: "User PIC tidak ditemukan" },
    ]);
  }
  if (user.role !== Role.WARGA) {
    throw new AppError(422, "PIC kelompok harus berasal dari akun ber-role WARGA", [
      { field: "picUserId", message: "Hanya akun WARGA yang dapat menjadi PIC" },
    ]);
  }
  return user.id;
}

/**
 * Untuk self-service WARGA: PIC wajib anggota kelompok yang sama.
 */
async function resolveOwnKelompokPic(
  picUserId: number | null | undefined,
  kelompokId: number
): Promise<number | null> {
  if (picUserId === undefined || picUserId === null) return null;
  const user = await prisma.user.findUnique({
    where: { id: picUserId },
    select: { id: true, role: true, kelompokId: true, nama: true },
  });
  if (!user) {
    throw new AppError(422, `User PIC dengan ID ${picUserId} tidak ditemukan`, [
      { field: "picUserId", message: "User PIC tidak ditemukan" },
    ]);
  }
  if (user.role !== Role.WARGA) {
    throw new AppError(422, "PIC kelompok harus berasal dari akun ber-role WARGA", [
      { field: "picUserId", message: "Hanya akun WARGA yang dapat menjadi PIC" },
    ]);
  }
  if (user.kelompokId !== kelompokId) {
    throw new AppError(422, `PIC "${user.nama}" harus anggota kelompok ini`, [
      { field: "picUserId", message: "PIC harus anggota kelompok ini" },
    ]);
  }
  return user.id;
}

async function assertUniqueNamaKelompok(namaKelompok: string, excludeId?: number) {
  const existing = await prisma.kelompokWarga.findFirst({
    where: {
      namaKelompok: { equals: namaKelompok, mode: "insensitive" },
      ...(excludeId !== undefined ? { id: { not: excludeId } } : {}),
    },
    select: { id: true },
  });

  if (existing) {
    throw new AppError(409, `Kelompok dengan nama "${namaKelompok}" sudah terdaftar`, [
      { field: "namaKelompok", message: "Nama kelompok sudah digunakan" },
    ]);
  }
}

// GET /api/v1/kelompok-warga (Auth: Semua Role)
kelompokWargaPublicRouter.get(
  "/",
  requireAuth,
  asyncHandler(async (_req, res) => {
    const data = await listKelompokWarga();
    return sendSuccess(res, data, "OK");
  })
);

// GET /api/v1/kelompok-warga/mine (Auth: user pemilik kelompok)
kelompokWargaPublicRouter.get(
  "/mine",
  requireAuth,
  asyncHandler(async (req, res) => {
    const kelompokId = req.user!.kelompokId;
    if (kelompokId === null) {
      return sendSuccess(res, null, "Anda belum tergabung dalam kelompok warga");
    }

    const k = await prisma.kelompokWarga.findUnique({
      where: { id: kelompokId },
      include: kelompokInclude,
    });
    if (!k) {
      return sendSuccess(res, null, "Kelompok warga tidak ditemukan");
    }

    return sendSuccess(
      res,
      {
        id: k.id,
        namaKelompok: k.namaKelompok,
        deskripsi: k.deskripsi,
        picUserId: k.picUserId,
        kontakPic: k.kontakPic,
        rules: k.rules,
        pic: k.pic,
        anggota: k.warga,
        jumlahWarga: k._count.warga,
      },
      "OK"
    );
  })
);

// PATCH /api/v1/kelompok-warga/mine (Auth: WARGA)
// Warga hanya boleh mengubah deskripsi, PIC, kontak PIC, dan rules.
// Nama kelompok tidak dapat diubah dan PIC wajib anggota kelompok yang sama.
kelompokWargaPublicRouter.patch(
  "/mine",
  requireAuth,
  requireRole(Role.WARGA),
  asyncHandler(async (req, res) => {
    const kelompokId = req.user!.kelompokId;
    if (kelompokId === null) {
      throw new AppError(400, "Anda belum tergabung dalam kelompok warga");
    }

    if (
      req.body &&
      typeof req.body === "object" &&
      "namaKelompok" in (req.body as Record<string, unknown>)
    ) {
      throw new AppError(400, "Nama kelompok tidak dapat diubah oleh warga", [
        {
          field: "namaKelompok",
          message: "Hanya admin yang dapat mengubah nama kelompok",
        },
      ]);
    }

    const body = updateOwnKelompokSchema.parse(req.body ?? {});

    const existing = await prisma.kelompokWarga.findUnique({
      where: { id: kelompokId },
    });
    if (!existing) {
      throw new AppError(404, "Kelompok warga tidak ditemukan");
    }

    let nextPicUserId: number | null | undefined = undefined;
    if (body.picUserId !== undefined) {
      nextPicUserId = await resolveOwnKelompokPic(body.picUserId, kelompokId);
    }

    const updated = await prisma.kelompokWarga.update({
      where: { id: kelompokId },
      data: {
        ...(body.deskripsi !== undefined ? { deskripsi: body.deskripsi } : {}),
        ...(nextPicUserId !== undefined ? { picUserId: nextPicUserId } : {}),
        ...(body.kontakPic !== undefined ? { kontakPic: body.kontakPic } : {}),
        ...(body.rules !== undefined ? { rules: body.rules } : {}),
      },
      include: kelompokInclude,
    });

    return sendSuccess(
      res,
      {
        id: updated.id,
        namaKelompok: updated.namaKelompok,
        deskripsi: updated.deskripsi,
        picUserId: updated.picUserId,
        kontakPic: updated.kontakPic,
        rules: updated.rules,
        pic: updated.pic,
        anggota: updated.warga,
        jumlahWarga: updated._count.warga,
      },
      "Detail kelompok berhasil diperbarui"
    );
  })
);

// GET /api/v1/admin/kelompok-warga (Auth: ADMIN)
kelompokWargaAdminRouter.get(
  "/",
  requireAuth,
  requireRole(Role.ADMIN),
  asyncHandler(async (_req, res) => {
    const data = await listKelompokWarga();
    return sendSuccess(res, data, "OK");
  })
);

// POST /api/v1/admin/kelompok-warga (Auth: ADMIN)
kelompokWargaAdminRouter.post(
  "/",
  requireAuth,
  requireRole(Role.ADMIN),
  asyncHandler(async (req, res) => {
    const body = createKelompokSchema.parse(req.body ?? {});
    await assertUniqueNamaKelompok(body.namaKelompok);
    const picUserId = await resolvePicUserId(body.picUserId);

    const created = await prisma.kelompokWarga.create({
      data: {
        namaKelompok: body.namaKelompok,
        deskripsi: body.deskripsi ?? null,
        picUserId,
        kontakPic: body.kontakPic ?? null,
        rules: body.rules ?? null,
      },
      include: kelompokInclude,
    });

    return sendSuccess(
      res,
      {
        id: created.id,
        namaKelompok: created.namaKelompok,
        deskripsi: created.deskripsi,
        picUserId: created.picUserId,
        kontakPic: created.kontakPic,
        rules: created.rules,
        pic: created.pic,
        anggota: created.warga,
        jumlahWarga: created._count.warga,
      },
      "Kelompok warga berhasil dibuat",
      201
    );
  })
);

// PATCH /api/v1/admin/kelompok-warga/:id (Auth: ADMIN)
kelompokWargaAdminRouter.patch(
  "/:id",
  requireAuth,
  requireRole(Role.ADMIN),
  asyncHandler(async (req, res) => {
    const id = parseIntParam(req.params.id, "id");
    const body = updateKelompokSchema.parse(req.body ?? {});

    const existing = await prisma.kelompokWarga.findUnique({ where: { id } });
    if (!existing) {
      throw new AppError(404, "Kelompok warga tidak ditemukan");
    }

    if (body.namaKelompok !== undefined) {
      await assertUniqueNamaKelompok(body.namaKelompok, id);
    }

    let nextPicUserId: number | null | undefined = undefined;
    if (body.picUserId !== undefined) {
      nextPicUserId = await resolvePicUserId(body.picUserId);
    }

    const updated = await prisma.kelompokWarga.update({
      where: { id },
      data: {
        ...(body.namaKelompok !== undefined ? { namaKelompok: body.namaKelompok } : {}),
        ...(body.deskripsi !== undefined ? { deskripsi: body.deskripsi } : {}),
        ...(nextPicUserId !== undefined ? { picUserId: nextPicUserId } : {}),
        ...(body.kontakPic !== undefined ? { kontakPic: body.kontakPic } : {}),
        ...(body.rules !== undefined ? { rules: body.rules } : {}),
      },
      include: kelompokInclude,
    });

    return sendSuccess(
      res,
      {
        id: updated.id,
        namaKelompok: updated.namaKelompok,
        deskripsi: updated.deskripsi,
        picUserId: updated.picUserId,
        kontakPic: updated.kontakPic,
        rules: updated.rules,
        pic: updated.pic,
        anggota: updated.warga,
        jumlahWarga: updated._count.warga,
      },
      "Kelompok warga berhasil diperbarui"
    );
  })
);

// DELETE /api/v1/admin/kelompok-warga/:id (Auth: ADMIN)
kelompokWargaAdminRouter.delete(
  "/:id",
  requireAuth,
  requireRole(Role.ADMIN),
  asyncHandler(async (req, res) => {
    const id = parseIntParam(req.params.id, "id");

    const existing = await prisma.kelompokWarga.findUnique({
      where: { id },
      include: {
        _count: {
          select: { warga: true },
        },
      },
    });

    if (!existing) {
      throw new AppError(404, "Kelompok warga tidak ditemukan");
    }

    if (existing._count.warga > 0) {
      throw new AppError(
        409,
        `Tidak dapat menghapus kelompok "${existing.namaKelompok}" karena masih memiliki ${existing._count.warga} warga terdaftar. Pindahkan warga terlebih dahulu.`
      );
    }

    await prisma.kelompokWarga.delete({ where: { id } });
    return sendSuccess(res, { id }, "Kelompok warga berhasil dihapus");
  })
);

// PATCH /api/v1/admin/kelompok-warga/:id/members (Auth: ADMIN)
kelompokWargaAdminRouter.patch(
  "/:id/members",
  requireAuth,
  requireRole(Role.ADMIN),
  asyncHandler(async (req, res) => {
    const id = parseIntParam(req.params.id, "id");
    const { wargaIds, mode } = mapMembersSchema.parse(req.body ?? {});

    const kelompok = await prisma.kelompokWarga.findUnique({ where: { id } });
    if (!kelompok) {
      throw new AppError(404, "Kelompok warga tidak ditemukan");
    }

    const uniqueIds = Array.from(new Set(wargaIds));

    if (uniqueIds.length > 0) {
      const users = await prisma.user.findMany({
        where: { id: { in: uniqueIds } },
        select: { id: true, role: true, nama: true },
      });

      const foundMap = new Map(users.map((u) => [u.id, u]));
      const missingIds = uniqueIds.filter((uid) => !foundMap.has(uid));
      const nonWarga = users.filter((u) => u.role !== Role.WARGA);

      if (missingIds.length > 0 || nonWarga.length > 0) {
        const fieldErrors = [
          ...missingIds.map((uid) => ({
            field: "wargaIds",
            message: `User ID ${uid} tidak ditemukan`,
          })),
          ...nonWarga.map((u) => ({
            field: "wargaIds",
            message: `User "${u.nama}" (ID ${u.id}) ber-role ${u.role}, bukan WARGA`,
          })),
        ];
        throw new AppError(
          422,
          "Daftar wargaIds mengandung user tidak valid atau bukan ber-role WARGA",
          fieldErrors
        );
      }
    }

    await prisma.$transaction(async (tx) => {
      if (mode === "set") {
        await tx.user.updateMany({
          where: {
            kelompokId: id,
            role: Role.WARGA,
            ...(uniqueIds.length > 0 ? { id: { notIn: uniqueIds } } : {}),
          },
          data: { kelompokId: null },
        });
      }

      if (uniqueIds.length > 0) {
        await tx.user.updateMany({
          where: { id: { in: uniqueIds }, role: Role.WARGA },
          data: { kelompokId: id },
        });
      }

      if (
        mode === "set" &&
        kelompok.picUserId !== null &&
        !uniqueIds.includes(kelompok.picUserId)
      ) {
        await tx.kelompokWarga.update({
          where: { id },
          data: { picUserId: null },
        });
      }
    });

    const members = await prisma.user.findMany({
      where: { kelompokId: id, role: Role.WARGA },
      orderBy: [{ angkatan: "asc" }, { nama: "asc" }],
      select: {
        id: true,
        nimNrp: true,
        nama: true,
        email: true,
        angkatan: true,
        noKontak: true,
      },
    });

    return sendSuccess(
      res,
      {
        id: kelompok.id,
        namaKelompok: kelompok.namaKelompok,
        jumlahWarga: members.length,
        members,
      },
      "Pemetaan warga berhasil diperbarui"
    );
  })
);
