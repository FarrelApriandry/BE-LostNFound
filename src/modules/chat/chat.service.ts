import { and, asc, desc, eq, inArray, ne, or } from "drizzle-orm";
import { db } from "../../db";
import { chatMessages, chatRooms, items, profiles } from "../../db/schema";
import { chatPolicy } from "../../policies/chat.policy";
import { AppError } from "../../utils/response";

export const chatService = {
  /**
   * Creates or returns an existing unique chat room for (itemId, inquirerId, ownerId) (FR-CHAT-01).
   */
  async createOrGetRoom(itemId: string, inquirerId: string) {
    const [item] = await db
      .select()
      .from(items)
      .where(eq(items.id, itemId))
      .limit(1);

    if (!item) {
      throw new AppError(404, "Laporan barang tidak ditemukan.");
    }

    if (item.userId === inquirerId) {
      throw new AppError(
        400,
        "Tidak dapat memulai ruang obrolan dengan diri sendiri."
      );
    }

    if (
      item.status === "resolved" ||
      item.status === "cancelled" ||
      item.status === "archived_unclaimed"
    ) {
      throw new AppError(
        409,
        `Ruang obrolan tidak dapat dibuat karena barang berstatus '${item.status}'.`
      );
    }

    const [existing] = await db
      .select()
      .from(chatRooms)
      .where(
        and(
          eq(chatRooms.itemId, itemId),
          eq(chatRooms.inquirerId, inquirerId),
          eq(chatRooms.ownerId, item.userId)
        )
      )
      .limit(1);

    if (existing) {
      return { room: existing, created: false };
    }

    const [created] = await db
      .insert(chatRooms)
      .values({
        itemId,
        inquirerId,
        ownerId: item.userId,
      })
      .returning();

    return { room: created, created: true };
  },

  /**
   * Lists all chat rooms where the user is either inquirer or owner.
   */
  async listUserRooms(userId: string) {
    const rooms = await db
      .select({
        id: chatRooms.id,
        itemId: chatRooms.itemId,
        inquirerId: chatRooms.inquirerId,
        ownerId: chatRooms.ownerId,
        createdAt: chatRooms.createdAt,
        updatedAt: chatRooms.updatedAt,
        itemTitle: items.title,
        itemType: items.type,
        itemStatus: items.status,
        itemImageUrl: items.imageUrl,
      })
      .from(chatRooms)
      .innerJoin(items, eq(chatRooms.itemId, items.id))
      .where(
        or(eq(chatRooms.inquirerId, userId), eq(chatRooms.ownerId, userId))
      )
      .orderBy(desc(chatRooms.updatedAt));

    if (rooms.length === 0) {
      return [];
    }

    const roomIds = rooms.map((room) => room.id);
    const counterpartIds = Array.from(
      new Set(
        rooms.map((room) =>
          room.inquirerId === userId ? room.ownerId : room.inquirerId
        )
      )
    );

    // Batch fetch counterpart profiles and latest message per room (eliminates 1 + 2N N+1 queries)
    const [counterpartRows, lastMessageRows] = await Promise.all([
      db
        .select({
          id: profiles.id,
          fullName: profiles.fullName,
          userType: profiles.userType,
          avatarUrl: profiles.avatarUrl,
        })
        .from(profiles)
        .where(inArray(profiles.id, counterpartIds)),
      db
        .selectDistinctOn([chatMessages.roomId], {
          id: chatMessages.id,
          roomId: chatMessages.roomId,
          senderId: chatMessages.senderId,
          message: chatMessages.message,
          isSystemMessage: chatMessages.isSystemMessage,
          createdAt: chatMessages.createdAt,
        })
        .from(chatMessages)
        .where(inArray(chatMessages.roomId, roomIds))
        .orderBy(chatMessages.roomId, desc(chatMessages.createdAt)),
    ]);

    const counterpartMap = new Map(counterpartRows.map((p) => [p.id, p]));
    const lastMessageMap = new Map(
      lastMessageRows.map(({ roomId, ...msg }) => [roomId, msg])
    );

    return rooms.map((room) => {
      const counterpartId =
        room.inquirerId === userId ? room.ownerId : room.inquirerId;

      return {
        ...room,
        isLocked:
          room.itemStatus === "resolved" || room.itemStatus === "cancelled",
        counterpart: counterpartMap.get(counterpartId) || null,
        lastMessage: lastMessageMap.get(room.id) || null,
      };
    });
  },

  /**
   * Verifies that the actor is allowed to access a chat room and returns room + item status.
   */
  async assertRoomAccess(roomId: string, actorId: string, actorRole: string) {
    const [row] = await db
      .select({
        room: chatRooms,
        itemStatus: items.status,
      })
      .from(chatRooms)
      .innerJoin(items, eq(chatRooms.itemId, items.id))
      .where(eq(chatRooms.id, roomId))
      .limit(1);

    if (!row) {
      throw new AppError(404, "Ruang obrolan tidak ditemukan.");
    }

    chatPolicy.assertCanAccessRoom(row.room, actorId, actorRole);

    return row;
  },

  /**
   * Lists chronological messages in a room and marks incoming messages as read.
   */
  async getRoomMessages(roomId: string, actorId: string, actorRole: string) {
    const { room, itemStatus } = await this.assertRoomAccess(
      roomId,
      actorId,
      actorRole
    );

    const messages = await db
      .select({
        id: chatMessages.id,
        roomId: chatMessages.roomId,
        senderId: chatMessages.senderId,
        message: chatMessages.message,
        isSystemMessage: chatMessages.isSystemMessage,
        isRead: chatMessages.isRead,
        createdAt: chatMessages.createdAt,
        senderName: profiles.fullName,
        senderRole: profiles.role,
      })
      .from(chatMessages)
      .innerJoin(profiles, eq(chatMessages.senderId, profiles.id))
      .where(eq(chatMessages.roomId, roomId))
      .orderBy(asc(chatMessages.createdAt));

    // Mark unread messages from counterpart as read for participants
    if (room.inquirerId === actorId || room.ownerId === actorId) {
      await db
        .update(chatMessages)
        .set({ isRead: true })
        .where(
          and(
            eq(chatMessages.roomId, roomId),
            ne(chatMessages.senderId, actorId),
            eq(chatMessages.isRead, false)
          )
        );
    }

    return {
      roomId,
      itemId: room.itemId,
      isLocked: itemStatus === "resolved" || itemStatus === "cancelled",
      messages,
    };
  },

  /**
   * Persists a new chat message if the room is accessible and unlocked.
   */
  async sendMessage(
    roomId: string,
    senderId: string,
    senderRole: string,
    messageText: string
  ) {
    const { itemStatus } = await this.assertRoomAccess(
      roomId,
      senderId,
      senderRole
    );

    if (itemStatus === "resolved" || itemStatus === "cancelled") {
      throw new AppError(
        409,
        `Ruang obrolan telah dikunci karena status barang '${itemStatus}'.`
      );
    }

    const now = new Date();
    const [saved] = await db
      .insert(chatMessages)
      .values({
        roomId,
        senderId,
        message: messageText,
        isSystemMessage: false,
      })
      .returning();

    const [, [sender]] = await Promise.all([
      db
        .update(chatRooms)
        .set({ updatedAt: now })
        .where(eq(chatRooms.id, roomId)),
      db
        .select({ fullName: profiles.fullName, role: profiles.role })
        .from(profiles)
        .where(eq(profiles.id, senderId))
        .limit(1),
    ]);

    return {
      ...saved,
      senderName: sender?.fullName || "Pengguna",
      senderRole: sender?.role || senderRole,
    };
  },
};
