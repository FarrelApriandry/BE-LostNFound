import { z } from "zod";

export const createChatRoomSchema = z.object({
  itemId: z.string().uuid("Item ID harus berupa UUID valid."),
});

export const sendMessageSchema = z.object({
  message: z
    .string()
    .trim()
    .min(1, "Pesan tidak boleh kosong.")
    .max(2000, "Pesan maksimal 2000 karakter."),
});

export const wsIncomingEventSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("join"),
    roomId: z.string().uuid("Room ID harus berupa UUID valid."),
  }),
  z.object({
    type: z.literal("message"),
    roomId: z.string().uuid("Room ID harus berupa UUID valid."),
    message: z
      .string()
      .trim()
      .min(1, "Pesan tidak boleh kosong.")
      .max(2000, "Pesan maksimal 2000 karakter."),
  }),
  z.object({
    type: z.literal("ping"),
  }),
]);

export type CreateChatRoomInput = z.infer<typeof createChatRoomSchema>;
export type SendMessageInput = z.infer<typeof sendMessageSchema>;
