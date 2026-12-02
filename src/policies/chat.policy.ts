import type { ChatRoom } from "../db/schema";
import { isSecurityAdmin } from "../middlewares/auth.middleware";
import { AppError } from "../utils/response";

/**
 * Object-level authorization policies for Chat Rooms & Messages (OWASP API1: BOLA).
 */
export const chatPolicy = {
  assertCanAccessRoom(
    room: Pick<ChatRoom, "inquirerId" | "ownerId">,
    actorId: string,
    actorRole: string
  ) {
    const isParticipant =
      room.inquirerId === actorId || room.ownerId === actorId;

    if (!isParticipant && !isSecurityAdmin(actorRole)) {
      throw new AppError(
        403,
        "Forbidden: Anda bukan partisipan dari ruang obrolan ini."
      );
    }
  },
};
