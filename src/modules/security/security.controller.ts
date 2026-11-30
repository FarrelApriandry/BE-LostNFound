import { Elysia } from "elysia";
import { authPlugin, isSecurityAdmin } from "../../middlewares/auth.middleware";
import { apiSuccess } from "../../utils/response";
import { parseOrThrow, parseUuidParam } from "../../utils/validation";
import {
  securityClaimStatusSchema,
  securityIntakeSchema,
  securityRelocateSchema,
} from "./security.schema";
import { securityService } from "./security.service";

export const securityController = new Elysia({ prefix: "/security" })
  .use(authPlugin)
  .get(
    "/posts",
    async ({ query, user }) => {
      const includeInactive =
        query.includeInactive === "true" && isSecurityAdmin(user?.role);
      const posts = await securityService.listPosts(includeInactive);
      return apiSuccess(posts);
    },
    {
      detail: {
        tags: ["Security"],
        summary: "Daftar seluruh pos satpam resmi kampus",
      },
    }
  )
  .patch(
    "/intake/:id",
    async ({ params, body, user }) => {
      const id = parseUuidParam(params.id, "Item ID");
      const input = parseOrThrow(securityIntakeSchema, body);
      const result = await securityService.intakeItem(id, user!.id, input);
      return apiSuccess(
        result,
        "Barang fisik berhasil dicatat masuk ke Pos Satpam."
      );
    },
    {
      roles: ["admin_satpam", "superadmin"],
      detail: {
        tags: ["Security"],
        summary: "Konfirmasi intake fisik barang di Pos Satpam & set nomor loker",
        security: [{ bearerAuth: [] }],
      },
    }
  )
  .patch(
    "/relocate/:id",
    async ({ params, body }) => {
      const id = parseUuidParam(params.id, "Item ID");
      const input = parseOrThrow(securityRelocateSchema, body);
      const result = await securityService.relocateItem(id, input);
      return apiSuccess(result, "Lokasi loker/pos barang berhasil diperbarui.");
    },
    {
      roles: ["admin_satpam", "superadmin"],
      detail: {
        tags: ["Security"],
        summary: "Pindahkan catatan loker/pos barang",
        security: [{ bearerAuth: [] }],
      },
    }
  )
  .patch(
    "/claim-status/:id",
    async ({ params, body }) => {
      const id = parseUuidParam(params.id, "Item ID");
      const input = parseOrThrow(securityClaimStatusSchema, body);
      const updated = await securityService.updateClaimProcessStatus(id, input);
      return apiSuccess(updated, "Status proses klaim barang diperbarui.");
    },
    {
      roles: ["admin_satpam", "superadmin"],
      detail: {
        tags: ["Security"],
        summary: "Mulai atau tolak proses uji klaim (stored_at_security <-> in_claim_process)",
        security: [{ bearerAuth: [] }],
      },
    }
  );
