import { Elysia } from "elysia";
import { authPlugin } from "../../middlewares/auth.middleware";
import { apiSuccess } from "../../utils/response";
import { parseOrThrow, parseUuidParam } from "../../utils/validation";
import { createChatRoomSchema, sendMessageSchema } from "./chat.schema";
import { chatService } from "./chat.service";

export const chatController = new Elysia({ prefix: "/chat" })
  .use(authPlugin)
  .post(
    "/rooms",
    async ({ body, user, set }) => {
      const input = parseOrThrow(createChatRoomSchema, body);
      const { room, created } = await chatService.createOrGetRoom(
        input.itemId,
        user!.id
      );
      set.status = created ? 201 : 200;
      return apiSuccess(
        room,
        created
          ? "Ruang obrolan berhasil dibuat."
          : "Ruang obrolan sudah ada."
      );
    },
    {
      isAuth: true,
      detail: {
        tags: ["Chat"],
        summary: "Buat atau buka ruang obrolan terkait barang",
        security: [{ bearerAuth: [] }],
      },
    }
  )
  .get(
    "/rooms",
    async ({ user }) => {
      const rooms = await chatService.listUserRooms(user!.id);
      return apiSuccess(rooms);
    },
    {
      isAuth: true,
      detail: {
        tags: ["Chat"],
        summary: "Daftar riwayat ruang obrolan pengguna",
        security: [{ bearerAuth: [] }],
      },
    }
  )
  .get(
    "/rooms/:id/messages",
    async ({ params, user }) => {
      const roomId = parseUuidParam(params.id, "Room ID");
      const result = await chatService.getRoomMessages(
        roomId,
        user!.id,
        user!.role
      );
      return apiSuccess(result);
    },
    {
      isAuth: true,
      detail: {
        tags: ["Chat"],
        summary: "Ambil histori pesan percakapan suatu room",
        security: [{ bearerAuth: [] }],
      },
    }
  )
  .post(
    "/rooms/:id/messages",
    async ({ params, body, user, set }) => {
      const roomId = parseUuidParam(params.id, "Room ID");
      const input = parseOrThrow(sendMessageSchema, body);
      const saved = await chatService.sendMessage(
        roomId,
        user!.id,
        user!.role,
        input.message
      );
      set.status = 201;
      return apiSuccess(saved, "Pesan terkirim.");
    },
    {
      isAuth: true,
      detail: {
        tags: ["Chat"],
        summary: "Kirim pesan ke room (HTTP fallback)",
        security: [{ bearerAuth: [] }],
      },
    }
  );
