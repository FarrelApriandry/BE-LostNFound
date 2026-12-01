import { Elysia } from "elysia";
import { z } from "zod";
import { authPlugin } from "../../middlewares/auth.middleware";
import { AppError, apiSuccess } from "../../utils/response";
import { parseOrThrow } from "../../utils/validation";
import {
  ALLOWED_IMAGE_MIME_TYPES,
  MAX_UPLOAD_BYTES,
  createPresignedUpload,
  readLocalUpload,
  saveLocalUpload,
  verifySignedLocalToken,
  type StorageScope,
} from "../../utils/storage";

export const presignedRequestSchema = z.object({
  fileName: z.string().trim().min(1, "Nama file wajib diisi.").max(255),
  contentType: z.enum(ALLOWED_IMAGE_MIME_TYPES, {
    errorMap: () => ({
      message: "Tipe file harus berupa image/jpeg, image/png, atau image/webp.",
    }),
  }),
  fileSize: z
    .number()
    .int()
    .positive()
    .max(MAX_UPLOAD_BYTES, "Ukuran file maksimal 5 MB.")
    .optional(),
  purpose: z
    .enum(["item_image", "claimant_id", "handover_photo"])
    .default("item_image"),
});

export const uploadsController = new Elysia({ prefix: "/uploads" })
  .use(authPlugin)
  .post(
    "/presigned",
    async ({ body, user, request }) => {
      const input = parseOrThrow(presignedRequestSchema, body);
      const isPrivateDoc =
        input.purpose === "claimant_id" || input.purpose === "handover_photo";

      if (
        isPrivateDoc &&
        user!.role !== "admin_satpam" &&
        user!.role !== "superadmin"
      ) {
        throw new AppError(
          403,
          "Forbidden: Hanya petugas satpam yang dapat mengunggah dokumen BAST/KTM privat."
        );
      }

      const scope: StorageScope = isPrivateDoc ? "private" : "public";
      const folder = isPrivateDoc ? `bast/${input.purpose}` : "items";
      const url = new URL(request.url);
      const baseUrl = `${url.protocol}//${url.host}`;

      const result = await createPresignedUpload({
        fileName: input.fileName,
        contentType: input.contentType,
        scope,
        folder,
        baseUrl,
      });

      return apiSuccess(result, "Presigned upload URL berhasil dibuat.");
    },
    {
      isAuth: true,
      detail: {
        tags: ["Items"],
        summary: "Minta presigned upload URL (publik/privat)",
        security: [{ bearerAuth: [] }],
      },
    }
  )
  .put(
    "/local",
    async ({ query, request }) => {
      const scope = query.scope as StorageScope;
      const key = decodeURIComponent(query.key || "");
      const expires = Number(query.expires);
      const sig = query.sig || "";

      if (scope !== "public" && scope !== "private") {
        throw new AppError(400, "Scope storage tidak valid.");
      }

      const valid = verifySignedLocalToken(
        `upload:${scope}:${key}`,
        expires,
        sig
      );
      if (!valid) {
        throw new AppError(403, "Upload signature tidak valid atau kedaluwarsa.");
      }

      const buffer = await request.arrayBuffer();
      await saveLocalUpload(scope, key, buffer);
      return apiSuccess({ key, scope }, "File berhasil diunggah.");
    },
    {
      detail: {
        tags: ["Items"],
        summary: "Fallback local signed upload endpoint (development)",
      },
    }
  )
  .get(
    "/public/:key",
    async ({ params, set }) => {
      const key = decodeURIComponent(params.key);
      const { buffer, contentType } = await readLocalUpload("public", key);
      set.headers["content-type"] = contentType;
      set.headers["cache-control"] = "public, max-age=86400";
      return new Response(new Uint8Array(buffer), {
        headers: { "content-type": contentType },
      });
    },
    {
      detail: {
        tags: ["Items"],
        summary: "Akses file foto barang publik (fallback local)",
      },
    }
  )
  .get(
    "/private/:key",
    async ({ params, query }) => {
      const key = decodeURIComponent(params.key);
      const expires = Number(query.expires);
      const sig = query.sig || "";

      const valid = verifySignedLocalToken(`read:private:${key}`, expires, sig);
      if (!valid) {
        throw new AppError(
          403,
          "Tautan akses dokumen privat tidak valid atau telah kedaluwarsa."
        );
      }

      const { buffer, contentType } = await readLocalUpload("private", key);
      return new Response(new Uint8Array(buffer), {
        headers: {
          "content-type": contentType,
          "cache-control": "private, no-store",
        },
      });
    },
    {
      detail: {
        tags: ["Claims"],
        summary: "Akses dokumen privat BAST/KTM via signed URL (max 15 menit)",
      },
    }
  );
