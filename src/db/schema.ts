import {
  pgTable,
  uuid,
  varchar,
  text,
  boolean,
  timestamp,
  index,
  unique,
  check,
} from "drizzle-orm/pg-core";
import { relations, sql } from "drizzle-orm";

/**
 * Allowed user roles for RBAC authorization (SRS Bab 4.4).
 */
export const USER_ROLES = ["user", "admin_satpam", "superadmin"] as const;
export type UserRole = (typeof USER_ROLES)[number];

/**
 * Allowed campus user types (SRS Bab 4.4).
 */
export const USER_TYPES = ["mahasiswa", "tendik", "satpam", "dosen", "umum"] as const;
export type UserType = (typeof USER_TYPES)[number];

/**
 * Allowed item report types (SRS Bab 4.4).
 */
export const ITEM_TYPES = ["lost", "found"] as const;
export type ItemType = (typeof ITEM_TYPES)[number];

/**
 * Allowed item categories (SRS Bab 5.1.1 & 9.1).
 */
export const ITEM_CATEGORIES = [
  "Elektronik",
  "Dokumen",
  "Dompet/Tas",
  "Kunci",
  "Pakaian",
  "Lainnya",
] as const;
export type ItemCategory = (typeof ITEM_CATEGORIES)[number];

/**
 * Allowed lifecycle statuses for an item (SRS Bab 3.6 & 4.4).
 */
export const ITEM_STATUSES = [
  "active",
  "stored_at_security",
  "in_claim_process",
  "resolved",
  "cancelled",
  "archived_unclaimed",
] as const;
export type ItemStatus = (typeof ITEM_STATUSES)[number];

/**
 * 1. Profiles Table (Civitas Akademika & Petugas Satpam)
 */
export const profiles = pgTable(
  "profiles",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    email: varchar("email", { length: 255 }).notNull().unique(),
    passwordHash: varchar("password_hash", { length: 255 }).notNull(),
    fullName: varchar("full_name", { length: 255 }).notNull(),
    role: varchar("role", { length: 30 }).default("user").notNull(),
    userType: varchar("user_type", { length: 30 }).default("mahasiswa").notNull(),
    identityNumber: varchar("identity_number", { length: 100 }).notNull(),
    facultyOrUnit: varchar("faculty_or_unit", { length: 150 }),
    phoneNumber: varchar("phone_number", { length: 50 }),
    avatarUrl: text("avatar_url"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("idx_profiles_role").on(table.role),
    check(
      "profiles_role_check",
      sql`${table.role} IN ('user', 'admin_satpam', 'superadmin')`
    ),
    check(
      "profiles_user_type_check",
      sql`${table.userType} IN ('mahasiswa', 'tendik', 'satpam', 'dosen', 'umum')`
    ),
  ]
);

/**
 * 2. Security Posts Table (Master Pos Satpam Kampus)
 */
export const securityPosts = pgTable("security_posts", {
  id: uuid("id").defaultRandom().primaryKey(),
  postName: varchar("post_name", { length: 150 }).notNull().unique(),
  locationDescription: text("location_description").notNull(),
  phoneExtension: varchar("phone_extension", { length: 50 }),
  isActive: boolean("is_active").default(true).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

/**
 * 3. Items Table (Laporan Barang Hilang & Temuan)
 */
export const items = pgTable(
  "items",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    title: varchar("title", { length: 255 }).notNull(),
    description: text("description").default("").notNull(),
    category: varchar("category", { length: 100 }).default("Lainnya").notNull(),
    type: varchar("type", { length: 20 }).notNull(),
    location: varchar("location", { length: 255 }).notNull(),
    imageUrl: text("image_url"),
    contactInfo: varchar("contact_info", { length: 255 }),
    status: varchar("status", { length: 30 }).default("active").notNull(),
    securityPostId: uuid("security_post_id").references(() => securityPosts.id, {
      onDelete: "set null",
    }),
    storageLockerNumber: varchar("storage_locker_number", { length: 100 }),
    securityReceivedAt: timestamp("security_received_at", { withTimezone: true }),
    securityReceivedBy: uuid("security_received_by").references(() => profiles.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("idx_items_user_id").on(table.userId),
    index("idx_items_status_type").on(table.status, table.type),
    index("idx_items_security_post").on(table.securityPostId),
    index("idx_items_created_at").on(table.createdAt.desc()),
    check("items_type_check", sql`${table.type} IN ('lost', 'found')`),
    check(
      "items_status_check",
      sql`${table.status} IN ('active', 'stored_at_security', 'in_claim_process', 'resolved', 'cancelled', 'archived_unclaimed')`
    ),
  ]
);

/**
 * 4. Claim Validations Table (Berita Acara Serah Terima / BAST Digital - Append-Only)
 */
export const claimValidations = pgTable(
  "claim_validations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    itemId: uuid("item_id")
      .notNull()
      .unique()
      .references(() => items.id, { onDelete: "cascade" }),
    securityOfficerId: uuid("security_officer_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "restrict" }),
    securityPostId: uuid("security_post_id")
      .notNull()
      .references(() => securityPosts.id, { onDelete: "restrict" }),
    claimantName: varchar("claimant_name", { length: 255 }).notNull(),
    claimantIdentityNumber: varchar("claimant_identity_number", { length: 100 }).notNull(),
    claimantUserType: varchar("claimant_user_type", { length: 50 })
      .default("mahasiswa")
      .notNull(),
    claimantPhone: varchar("claimant_phone", { length: 50 }).notNull(),
    proofDescription: text("proof_description").notNull(),
    claimantIdPhotoUrl: text("claimant_id_photo_url"),
    handoverPhotoUrl: text("handover_photo_url").notNull(),
    officerNotes: text("officer_notes"),
    handoverAt: timestamp("handover_at", { withTimezone: true }).defaultNow().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("idx_claim_validations_handover_at").on(table.handoverAt.desc())]
);

/**
 * 5. Chat Rooms Table (Ruang Obrolan Terkait Barang)
 */
export const chatRooms = pgTable(
  "chat_rooms",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    itemId: uuid("item_id")
      .notNull()
      .references(() => items.id, { onDelete: "cascade" }),
    inquirerId: uuid("inquirer_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    ownerId: uuid("owner_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    unique("unique_item_chat_participants").on(
      table.itemId,
      table.inquirerId,
      table.ownerId
    ),
    index("idx_chat_rooms_item_id").on(table.itemId),
    index("idx_chat_rooms_participants").on(table.inquirerId, table.ownerId),
    index("idx_chat_rooms_updated_at").on(table.updatedAt.desc()),
  ]
);

/**
 * 6. Chat Messages Table (Pesan Obrolan Real-time)
 */
export const chatMessages = pgTable(
  "chat_messages",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    roomId: uuid("room_id")
      .notNull()
      .references(() => chatRooms.id, { onDelete: "cascade" }),
    senderId: uuid("sender_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    message: text("message").notNull(),
    isSystemMessage: boolean("is_system_message").default(false).notNull(),
    isRead: boolean("is_read").default(false).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("idx_chat_messages_room").on(table.roomId, table.createdAt.asc()),
    index("idx_chat_messages_room_desc").on(table.roomId, table.createdAt.desc()),
  ]
);

/**
 * 7. Revoked Tokens Table (JWT Logout Blacklist)
 */
export const revokedTokens = pgTable(
  "revoked_tokens",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    jti: varchar("jti", { length: 128 }).notNull().unique(),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    revokedAt: timestamp("revoked_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("idx_revoked_tokens_expires_at").on(table.expiresAt)]
);

/**
 * Drizzle Relations
 */
export const profilesRelations = relations(profiles, ({ many }) => ({
  reportedItems: many(items, { relationName: "reporter" }),
  receivedItems: many(items, { relationName: "securityReceiver" }),
  validatedClaims: many(claimValidations),
  inquiredRooms: many(chatRooms, { relationName: "inquirer" }),
  ownedRooms: many(chatRooms, { relationName: "owner" }),
  messages: many(chatMessages),
}));

export const securityPostsRelations = relations(securityPosts, ({ many }) => ({
  items: many(items),
  claimValidations: many(claimValidations),
}));

export const itemsRelations = relations(items, ({ one, many }) => ({
  reporter: one(profiles, {
    fields: [items.userId],
    references: [profiles.id],
    relationName: "reporter",
  }),
  securityPost: one(securityPosts, {
    fields: [items.securityPostId],
    references: [securityPosts.id],
  }),
  securityReceiver: one(profiles, {
    fields: [items.securityReceivedBy],
    references: [profiles.id],
    relationName: "securityReceiver",
  }),
  claimValidation: one(claimValidations, {
    fields: [items.id],
    references: [claimValidations.itemId],
  }),
  chatRooms: many(chatRooms),
}));

export const claimValidationsRelations = relations(claimValidations, ({ one }) => ({
  item: one(items, {
    fields: [claimValidations.itemId],
    references: [items.id],
  }),
  securityOfficer: one(profiles, {
    fields: [claimValidations.securityOfficerId],
    references: [profiles.id],
  }),
  securityPost: one(securityPosts, {
    fields: [claimValidations.securityPostId],
    references: [securityPosts.id],
  }),
}));

export const chatRoomsRelations = relations(chatRooms, ({ one, many }) => ({
  item: one(items, {
    fields: [chatRooms.itemId],
    references: [items.id],
  }),
  inquirer: one(profiles, {
    fields: [chatRooms.inquirerId],
    references: [profiles.id],
    relationName: "inquirer",
  }),
  owner: one(profiles, {
    fields: [chatRooms.ownerId],
    references: [profiles.id],
    relationName: "owner",
  }),
  messages: many(chatMessages),
}));

export const chatMessagesRelations = relations(chatMessages, ({ one }) => ({
  room: one(chatRooms, {
    fields: [chatMessages.roomId],
    references: [chatRooms.id],
  }),
  sender: one(profiles, {
    fields: [chatMessages.senderId],
    references: [profiles.id],
  }),
}));

export type Profile = typeof profiles.$inferSelect;
export type NewProfile = typeof profiles.$inferInsert;
export type SecurityPost = typeof securityPosts.$inferSelect;
export type NewSecurityPost = typeof securityPosts.$inferInsert;
export type Item = typeof items.$inferSelect;
export type NewItem = typeof items.$inferInsert;
export type ClaimValidation = typeof claimValidations.$inferSelect;
export type NewClaimValidation = typeof claimValidations.$inferInsert;
export type ChatRoom = typeof chatRooms.$inferSelect;
export type NewChatRoom = typeof chatRooms.$inferInsert;
export type ChatMessage = typeof chatMessages.$inferSelect;
export type NewChatMessage = typeof chatMessages.$inferInsert;
