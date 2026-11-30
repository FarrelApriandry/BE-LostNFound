import { Elysia } from "elysia";
import { authPlugin } from "../../middlewares/auth.middleware";
import { apiPaginated, apiSuccess } from "../../utils/response";
import { createPresignedUpload } from "../../utils/storage";
import { parseOrThrow, parseUuidParam } from "../../utils/validation";
import {
  createItemSchema,
  itemPresignedUploadSchema,
  listItemsQuerySchema,
  updateItemSchema,
} from "./items.schema";
import { itemsService } from "./items.service";

export const itemsController = new Elysia({ prefix: "/items" })
  .use(authPlugin)
  .get(
    "/",
    async ({ query }) => {
      const parsedQuery = parseOrThrow(listItemsQuerySchema, query);
      const result = await itemsService.list(parsedQuery);
      return apiPaginated(result.items, result.meta);
    },
    {
      detail: {
        tags: ["Items"],
        summary: "Penelusuran katalog barang hilang & temuan",
        description:
          "Menampilkan katalog barang dengan filter type, status, category, location, search, rentang tanggal, dan paginasi.",
      },
    }
  )
  .get(
    "/:id",
    async ({ params }) => {
      const id = parseUuidParam(params.id, "Item ID");
      const item = await itemsService.getById(id);
      return apiSuccess(item);
    },
    {
      detail: {
        tags: ["Items"],
        summary: "Detail lengkap barang & info pos satpam",
      },
    }
  )
  .post(
    "/",
    async ({ body, user, set }) => {
      const input = parseOrThrow(createItemSchema, body);
      const created = await itemsService.create(user!.id, input);
      set.status = 201;
      return apiSuccess(created, "Laporan barang berhasil dipublikasikan.");
    },
    {
      isAuth: true,
      detail: {
        tags: ["Items"],
        summary: "Publikasikan laporan barang hilang / temuan",
        security: [{ bearerAuth: [] }],
      },
    }
  )
  .post(
    "/presigned-upload",
    async ({ body, request }) => {
      const input = parseOrThrow(itemPresignedUploadSchema, body);
      const url = new URL(request.url);
      const baseUrl = `${url.protocol}//${url.host}`;

      const result = await createPresignedUpload({
        fileName: input.fileName,
        contentType: input.contentType,
        scope: "public",
        folder: "items",
        baseUrl,
      });

      return apiSuccess(result, "Presigned upload URL foto barang berhasil dibuat.");
    },
    {
      isAuth: true,
      detail: {
        tags: ["Items"],
        summary: "Minta presigned URL untuk upload foto barang (SRS 4.5)",
        security: [{ bearerAuth: [] }],
      },
    }
  )
  .patch(
    "/:id",
    async ({ params, body, user }) => {
      const id = parseUuidParam(params.id, "Item ID");
      const input = parseOrThrow(updateItemSchema, body);
      const updated = await itemsService.update(id, user!.id, user!.role, input);
      return apiSuccess(updated, "Laporan barang berhasil diperbarui.");
    },
    {
      isAuth: true,
      detail: {
        tags: ["Items"],
        summary: "Ubah rincian laporan milik sendiri (status active)",
        security: [{ bearerAuth: [] }],
      },
    }
  )
  .delete(
    "/:id",
    async ({ params, user }) => {
      const id = parseUuidParam(params.id, "Item ID");
      const cancelled = await itemsService.cancel(id, user!.id, user!.role);
      return apiSuccess(cancelled, "Laporan barang berhasil dibatalkan.");
    },
    {
      isAuth: true,
      detail: {
        tags: ["Items"],
        summary: "Batalkan laporan milik sendiri (status active -> cancelled)",
        security: [{ bearerAuth: [] }],
      },
    }
  );
