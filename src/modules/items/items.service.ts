import { and, desc, eq, gte, ilike, lte, or, sql } from "drizzle-orm";
import { db } from "../../db";
import { items, profiles, securityPosts } from "../../db/schema";
import { isSecurityAdmin } from "../../middlewares/auth.middleware";
import { AppError } from "../../utils/response";
import type { CreateItemInput, ListItemsQuery, UpdateItemInput } from "./items.schema";

export const itemsService = {
  /**
   * Lists items with search, multi-filter, and pagination (FR-ITEM-02).
   */
  async list(query: ListItemsQuery) {
    const conditions = [];

    if (query.type) {
      conditions.push(eq(items.type, query.type));
    }
    if (query.status) {
      conditions.push(eq(items.status, query.status));
    }
    if (query.category) {
      conditions.push(ilike(items.category, query.category));
    }
    if (query.location) {
      conditions.push(ilike(items.location, `%${query.location}%`));
    }
    if (query.securityPostId) {
      conditions.push(eq(items.securityPostId, query.securityPostId));
    }
    if (query.dateFrom) {
      conditions.push(gte(items.createdAt, new Date(query.dateFrom)));
    }
    if (query.dateTo) {
      conditions.push(lte(items.createdAt, new Date(query.dateTo)));
    }
    if (query.search) {
      const pattern = `%${query.search}%`;
      conditions.push(
        or(
          ilike(items.title, pattern),
          ilike(items.description, pattern),
          ilike(items.location, pattern),
          ilike(items.category, pattern)
        )!
      );
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
    const offset = (query.page - 1) * query.limit;

    const [{ total }] = await db
      .select({ total: sql<number>`count(*)::int` })
      .from(items)
      .where(whereClause);

    const rows = await db
      .select({
        id: items.id,
        userId: items.userId,
        title: items.title,
        description: items.description,
        category: items.category,
        type: items.type,
        location: items.location,
        imageUrl: items.imageUrl,
        status: items.status,
        securityPostId: items.securityPostId,
        storageLockerNumber: items.storageLockerNumber,
        securityReceivedAt: items.securityReceivedAt,
        createdAt: items.createdAt,
        updatedAt: items.updatedAt,
        reporterName: profiles.fullName,
        reporterUserType: profiles.userType,
        reporterUnit: profiles.facultyOrUnit,
        securityPostName: securityPosts.postName,
        securityPostLocation: securityPosts.locationDescription,
        securityPostPhone: securityPosts.phoneExtension,
      })
      .from(items)
      .leftJoin(profiles, eq(items.userId, profiles.id))
      .leftJoin(securityPosts, eq(items.securityPostId, securityPosts.id))
      .where(whereClause)
      .orderBy(desc(items.createdAt))
      .limit(query.limit)
      .offset(offset);

    const totalPages = Math.max(1, Math.ceil(total / query.limit));

    return {
      items: rows,
      meta: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages,
      },
    };
  },

  /**
   * Retrieves full detail of a single item including reporter and security post info.
   */
  async getById(itemId: string) {
    const [row] = await db
      .select({
        id: items.id,
        userId: items.userId,
        title: items.title,
        description: items.description,
        category: items.category,
        type: items.type,
        location: items.location,
        imageUrl: items.imageUrl,
        contactInfo: items.contactInfo,
        status: items.status,
        securityPostId: items.securityPostId,
        storageLockerNumber: items.storageLockerNumber,
        securityReceivedAt: items.securityReceivedAt,
        securityReceivedBy: items.securityReceivedBy,
        createdAt: items.createdAt,
        updatedAt: items.updatedAt,
        reporter: {
          id: profiles.id,
          fullName: profiles.fullName,
          userType: profiles.userType,
          facultyOrUnit: profiles.facultyOrUnit,
        },
        securityPost: {
          id: securityPosts.id,
          postName: securityPosts.postName,
          locationDescription: securityPosts.locationDescription,
          phoneExtension: securityPosts.phoneExtension,
        },
      })
      .from(items)
      .leftJoin(profiles, eq(items.userId, profiles.id))
      .leftJoin(securityPosts, eq(items.securityPostId, securityPosts.id))
      .where(eq(items.id, itemId))
      .limit(1);

    if (!row) {
      throw new AppError(404, "Laporan barang tidak ditemukan.");
    }

    return {
      ...row,
      securityPost: row.securityPost?.id ? row.securityPost : null,
    };
  },

  /**
   * Publishes a new lost/found item report with initial status 'active' (FR-ITEM-01).
   */
  async create(userId: string, input: CreateItemInput) {
    const [created] = await db
      .insert(items)
      .values({
        userId,
        title: input.title,
        description: input.description,
        category: input.category,
        type: input.type,
        location: input.location,
        imageUrl: input.imageUrl || null,
        contactInfo: input.contactInfo || null,
        status: "active",
      })
      .returning();

    return created;
  },

  /**
   * Updates an item report if owned by the caller (or admin) and still 'active' (FR-ITEM-03).
   */
  async update(
    itemId: string,
    actorId: string,
    actorRole: string,
    input: UpdateItemInput
  ) {
    const [existing] = await db
      .select()
      .from(items)
      .where(eq(items.id, itemId))
      .limit(1);

    if (!existing) {
      throw new AppError(404, "Laporan barang tidak ditemukan.");
    }

    if (existing.userId !== actorId && !isSecurityAdmin(actorRole)) {
      throw new AppError(
        403,
        "Forbidden: Anda hanya dapat mengubah laporan milik Anda sendiri."
      );
    }

    if (existing.status !== "active" && !isSecurityAdmin(actorRole)) {
      throw new AppError(
        409,
        "Laporan yang sudah diterima Pos Satpam atau selesai tidak dapat diubah."
      );
    }

    const updateData: Partial<typeof items.$inferInsert> = {
      updatedAt: new Date(),
    };
    if (input.title !== undefined) updateData.title = input.title;
    if (input.description !== undefined) updateData.description = input.description;
    if (input.category !== undefined) updateData.category = input.category;
    if (input.location !== undefined) updateData.location = input.location;
    if (input.imageUrl !== undefined) updateData.imageUrl = input.imageUrl;
    if (input.contactInfo !== undefined) updateData.contactInfo = input.contactInfo;

    const [updated] = await db
      .update(items)
      .set(updateData)
      .where(eq(items.id, itemId))
      .returning();

    return updated;
  },

  /**
   * Cancels an active item report by setting status to 'cancelled' (FR-ITEM-03).
   */
  async cancel(itemId: string, actorId: string, actorRole: string) {
    const [existing] = await db
      .select()
      .from(items)
      .where(eq(items.id, itemId))
      .limit(1);

    if (!existing) {
      throw new AppError(404, "Laporan barang tidak ditemukan.");
    }

    if (existing.userId !== actorId && !isSecurityAdmin(actorRole)) {
      throw new AppError(
        403,
        "Forbidden: Anda hanya dapat membatalkan laporan milik Anda sendiri."
      );
    }

    if (existing.status !== "active") {
      throw new AppError(
        409,
        `Laporan dengan status '${existing.status}' tidak dapat dibatalkan.`
      );
    }

    const [cancelled] = await db
      .update(items)
      .set({
        status: "cancelled",
        updatedAt: new Date(),
      })
      .where(eq(items.id, itemId))
      .returning();

    return cancelled;
  },
};
