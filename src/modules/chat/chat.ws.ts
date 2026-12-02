import { Elysia } from "elysia";
import {
  authPlugin,
  isTokenRevoked,
  type AuthUser,
} from "../../middlewares/auth.middleware";
import { AppError } from "../../utils/response";
import { wsIncomingEventSchema } from "./chat.schema";
import { chatService } from "./chat.service";

const connectedUsers = new Map<string, AuthUser>();

/**
 * Real-time WebSocket chat channel at WS /ws/chat (SRS Bab 4.5 & FR-CHAT-02).
 * Clients authenticate via `?token=<JWT>` query parameter or `Authorization: Bearer <JWT>` header.
 */
export const chatWsController = new Elysia()
  .use(authPlugin)
  .ws("/ws/chat", {
    async open(ws) {
      const queryToken = (ws.data.query as Record<string, string | undefined>)
        ?.token;
      const authHeader = ws.data.headers?.["authorization"];
      const bearerToken = authHeader?.startsWith("Bearer ")
        ? authHeader.slice(7).trim()
        : undefined;
      const token = queryToken || bearerToken;

      if (!token) {
        ws.send(
          JSON.stringify({
            type: "error",
            message: "Unauthorized: Token JWT wajib disertakan pada handshake.",
          })
        );
        ws.close(4001, "Unauthorized");
        return;
      }

      const payload = (await ws.data.jwt.verify(token)) as AuthUser | false;
      if (!payload || !payload.id || (await isTokenRevoked(payload.jti))) {
        ws.send(
          JSON.stringify({
            type: "error",
            message: "Unauthorized: Token JWT tidak valid atau kedaluwarsa.",
          })
        );
        ws.close(4001, "Unauthorized");
        return;
      }

      connectedUsers.set(ws.id, payload);
      ws.send(
        JSON.stringify({
          type: "connected",
          userId: payload.id,
        })
      );
    },

    async message(ws, raw) {
      const authUser = connectedUsers.get(ws.id);
      if (!authUser) {
        ws.send(JSON.stringify({ type: "error", message: "Unauthorized" }));
        ws.close(4001, "Unauthorized");
        return;
      }

      let parsedPayload: unknown = raw;
      if (typeof raw === "string") {
        try {
          parsedPayload = JSON.parse(raw);
        } catch {
          ws.send(
            JSON.stringify({
              type: "error",
              message: "Format JSON WebSocket tidak valid.",
            })
          );
          return;
        }
      }

      const eventResult = wsIncomingEventSchema.safeParse(parsedPayload);
      if (!eventResult.success) {
        ws.send(
          JSON.stringify({
            type: "error",
            message: "Payload event WebSocket tidak valid.",
            details: eventResult.error.flatten().fieldErrors,
          })
        );
        return;
      }

      const event = eventResult.data;

      try {
        if (event.type === "ping") {
          ws.send(JSON.stringify({ type: "pong" }));
          return;
        }

        if (event.type === "join") {
          await chatService.assertRoomAccess(
            event.roomId,
            authUser.id,
            authUser.role
          );
          ws.subscribe(`room:${event.roomId}`);
          ws.send(JSON.stringify({ type: "joined", roomId: event.roomId }));
          return;
        }

        if (event.type === "message") {
          const saved = await chatService.sendMessage(
            event.roomId,
            authUser.id,
            authUser.role,
            event.message
          );
          const broadcastPayload = JSON.stringify({
            type: "new_message",
            data: saved,
          });
          ws.publish(`room:${event.roomId}`, broadcastPayload);
          ws.send(broadcastPayload);
        }
      } catch (err) {
        const message =
          err instanceof AppError
            ? err.message
            : "Terjadi kesalahan saat memproses pesan WebSocket.";
        ws.send(JSON.stringify({ type: "error", message }));
      }
    },

    close(ws) {
      connectedUsers.delete(ws.id);
    },
  });
