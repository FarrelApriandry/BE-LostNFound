import { Elysia } from "elysia";
import { authPlugin } from "../../middlewares/auth.middleware";
import { apiPaginated, apiSuccess } from "../../utils/response";
import { parseOrThrow, parseUuidParam } from "../../utils/validation";
import { listClaimsQuerySchema, validateClaimSchema } from "./claims.schema";
import { claimsService } from "./claims.service";

export const claimsController = new Elysia({ prefix: "/claims" })
  .use(authPlugin)
  .get(
    "/",
    async ({ query }) => {
      const parsedQuery = parseOrThrow(listClaimsQuerySchema, query);
      const result = await claimsService.list(parsedQuery);
      return apiPaginated(result.claims, result.meta);
    },
    {
      roles: ["admin_satpam", "superadmin"],
      detail: {
        tags: ["Claims"],
        summary: "Arsip daftar Berita Acara Serah Terima (BAST)",
        security: [{ bearerAuth: [] }],
      },
    }
  )
  .post(
    "/validate",
    async ({ body, user, set }) => {
      const input = parseOrThrow(validateClaimSchema, body);
      const result = await claimsService.validateAndResolve(user!.id, input);
      set.status = 201;
      return apiSuccess(
        result,
        "Klaim sah diverifikasi, BAST diterbitkan, dan status barang diubah menjadi resolved."
      );
    },
    {
      roles: ["admin_satpam", "superadmin"],
      detail: {
        tags: ["Claims"],
        summary: "Validasi uji kepemilikan, terbitkan BAST & auto-resolve barang",
        security: [{ bearerAuth: [] }],
      },
    }
  )
  .get(
    "/:id",
    async ({ params, user, request }) => {
      const id = parseUuidParam(params.id, "Claim ID");
      const url = new URL(request.url);
      const baseUrl = `${url.protocol}//${url.host}`;
      const result = await claimsService.getById(
        id,
        user!.id,
        user!.role,
        baseUrl,
        user!.identityNumber
      );
      return apiSuccess(result);
    },
    {
      isAuth: true,
      detail: {
        tags: ["Claims"],
        summary: "Detail rincian Berita Acara Serah Terima (BAST)",
        security: [{ bearerAuth: [] }],
      },
    }
  )
  .get(
    "/:id/export-pdf",
    async ({ params }) => {
      const id = parseUuidParam(params.id, "Claim ID");
      const { buffer, fileName } = await claimsService.exportPdf(id);
      return new Response(new Uint8Array(buffer), {
        headers: {
          "content-type": "application/pdf",
          "content-disposition": `attachment; filename="${fileName}"`,
          "cache-control": "private, no-store",
        },
      });
    },
    {
      roles: ["admin_satpam", "superadmin"],
      detail: {
        tags: ["Claims"],
        summary: "Unduh dokumen resmi BAST Digital format PDF",
        security: [{ bearerAuth: [] }],
      },
    }
  );
