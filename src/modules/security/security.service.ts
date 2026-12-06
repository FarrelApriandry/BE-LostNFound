import { asc, eq } from "drizzle-orm";
import { db } from "../../db";
import { items, securityPosts } from "../../db/schema";
import { AppError } from "../../utils/response";
import { appCache, invalidateCatalogCaches } from "../../utils/cache";
import type {
  SecurityClaimStatusInput,
  SecurityIntakeInput,
  SecurityRelocateInput,
} from "./security.schema";

export const securityService = {
  /**
   * Lists campus security posts (FR-SECPOS).
   */
  async listPosts(includeInactive = false) {
    return appCache.getOrSet(
      `security:posts:${includeInactive ? "all" : "active"}`,
      300_000,
      async () => {
        if (includeInactive) {
          return db
            .select()
            .from(securityPosts)
            .orderBy(asc(securityPosts.postName));
        }
        return db
          .select()
          .from(securityPosts)
          .where(eq(securityPosts.isActive, true))
          .orderBy(asc(securityPosts.postName));
      }
    );
  },

  /**
   * Confirms physical item intake at a security post and allocates a locker (FR-SECPOS-01).
   */
  async intakeItem(
    itemId: string,
    officerId: string,
    input: SecurityIntakeInput
  ) {
    const [post] = await db
      .select()
      .from(securityPosts)
      .where(eq(securityPosts.id, input.securityPostId))
      .limit(1);

    if (!post || !post.isActive) {
      throw new AppError(404, "Pos Satpam tidak ditemukan atau tidak aktif.");
    }

    const [existing] = await db
      .select()
      .from(items)
      .where(eq(items.id, itemId))
      .limit(1);

    if (!existing) {
      throw new AppError(404, "Laporan barang tidak ditemukan.");
    }

    if (
      existing.status === "resolved" ||
      existing.status === "cancelled" ||
      existing.status === "archived_unclaimed"
    ) {
      throw new AppError(
        409,
        `Barang dengan status '${existing.status}' tidak dapat dilakukan intake.`
      );
    }

    const now = new Date();
    const [updated] = await db
      .update(items)
      .set({
        status: "stored_at_security",
        securityPostId: input.securityPostId,
        storageLockerNumber: input.storageLockerNumber,
        securityReceivedAt: existing.securityReceivedAt ?? now,
        securityReceivedBy: officerId,
        updatedAt: now,
      })
      .where(eq(items.id, itemId))
      .returning();

    invalidateCatalogCaches();
    return {
      item: updated,
      securityPost: post,
    };
  },

  /**
   * Relocates an already stored item to a new locker or security post (FR-SECPOS-02).
   */
  async relocateItem(itemId: string, input: SecurityRelocateInput) {
    const [existing] = await db
      .select()
      .from(items)
      .where(eq(items.id, itemId))
      .limit(1);

    if (!existing) {
      throw new AppError(404, "Laporan barang tidak ditemukan.");
    }

    if (
      existing.status !== "stored_at_security" &&
      existing.status !== "in_claim_process"
    ) {
      throw new AppError(
        409,
        "Hanya barang yang tersimpan di pos satpam yang dapat direlokasi."
      );
    }

    const targetPostId = input.securityPostId ?? existing.securityPostId;
    if (!targetPostId) {
      throw new AppError(400, "Pos Satpam tujuan wajib ditentukan.");
    }

    const [post] = await db
      .select()
      .from(securityPosts)
      .where(eq(securityPosts.id, targetPostId))
      .limit(1);

    if (!post || !post.isActive) {
      throw new AppError(404, "Pos Satpam tujuan tidak ditemukan atau tidak aktif.");
    }

    const [updated] = await db
      .update(items)
      .set({
        securityPostId: targetPostId,
        storageLockerNumber: input.storageLockerNumber,
        updatedAt: new Date(),
      })
      .where(eq(items.id, itemId))
      .returning();

    invalidateCatalogCaches();
    return {
      item: updated,
      securityPost: post,
    };
  },

  /**
   * Transitions item between 'stored_at_security' and 'in_claim_process' (SRS Bab 3.6).
   */
  async updateClaimProcessStatus(
    itemId: string,
    input: SecurityClaimStatusInput
  ) {
    const [existing] = await db
      .select()
      .from(items)
      .where(eq(items.id, itemId))
      .limit(1);

    if (!existing) {
      throw new AppError(404, "Laporan barang tidak ditemukan.");
    }

    if (
      input.status === "in_claim_process" &&
      existing.status !== "stored_at_security"
    ) {
      throw new AppError(
        409,
        "Proses uji klaim hanya dapat dimulai dari status 'stored_at_security'."
      );
    }

    if (
      input.status === "stored_at_security" &&
      existing.status !== "in_claim_process"
    ) {
      throw new AppError(
        409,
        "Pengembalian status ke 'stored_at_security' hanya berlaku dari 'in_claim_process'."
      );
    }

    const [updated] = await db
      .update(items)
      .set({
        status: input.status,
        updatedAt: new Date(),
      })
      .where(eq(items.id, itemId))
      .returning();

    invalidateCatalogCaches();
    return updated;
  },
};
