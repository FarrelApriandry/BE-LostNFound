import { and, desc, eq, ilike, or, sql } from "drizzle-orm";
import { db } from "../../db";
import {
  chatMessages,
  chatRooms,
  claimValidations,
  items,
  profiles,
  securityPosts,
} from "../../db/schema";
import { claimPolicy } from "../../policies/claim.policy";
import { invalidateCatalogCaches } from "../../utils/cache";
import { AppError } from "../../utils/response";
import { createPrivateReadUrl } from "../../utils/storage";
import { formatBastNumber, generateBastPdfBuffer } from "./bast-pdf";
import type { ListClaimsQuery, ValidateClaimInput } from "./claims.schema";

export const claimsService = {
  /**
   * Validates ownership claim, inserts immutable BAST record, resolves item,
   * and auto-locks related chat rooms in a single ACID transaction (FR-CLAIM-VAL-02/03).
   */
  async validateAndResolve(officerId: string, input: ValidateClaimInput) {
    return db.transaction(async (tx) => {
      const [item] = await tx
        .select()
        .from(items)
        .where(eq(items.id, input.itemId))
        .limit(1);

      if (!item) {
        throw new AppError(404, "Laporan barang tidak ditemukan.");
      }

      if (item.status === "resolved") {
        throw new AppError(409, "Barang ini sudah berstatus resolved (telah diserahkan).");
      }

      if (
        item.status !== "stored_at_security" &&
        item.status !== "in_claim_process"
      ) {
        throw new AppError(
          409,
          `Barang berstatus '${item.status}'. Lakukan intake fisik di Pos Satpam terlebih dahulu sebelum menerbitkan BAST.`
        );
      }

      const [existingClaim] = await tx
        .select({ id: claimValidations.id })
        .from(claimValidations)
        .where(eq(claimValidations.itemId, input.itemId))
        .limit(1);

      if (existingClaim) {
        throw new AppError(409, "BAST untuk barang ini sudah pernah diterbitkan.");
      }

      const targetPostId = input.securityPostId ?? item.securityPostId;
      if (!targetPostId) {
        throw new AppError(
          400,
          "ID Pos Satpam wajib diisi karena barang belum terikat ke pos penjaga."
        );
      }

      const [post] = await tx
        .select()
        .from(securityPosts)
        .where(eq(securityPosts.id, targetPostId))
        .limit(1);

      if (!post) {
        throw new AppError(404, "Pos Satpam tidak ditemukan.");
      }

      const now = new Date();

      const [claim] = await tx
        .insert(claimValidations)
        .values({
          itemId: input.itemId,
          securityOfficerId: officerId,
          securityPostId: targetPostId,
          claimantName: input.claimantName,
          claimantIdentityNumber: input.claimantIdentityNumber,
          claimantUserType: input.claimantUserType,
          claimantPhone: input.claimantPhone,
          proofDescription: input.proofDescription,
          claimantIdPhotoUrl: input.claimantIdPhotoUrl || null,
          handoverPhotoUrl: input.handoverPhotoUrl,
          officerNotes: input.officerNotes || null,
          handoverAt: now,
        })
        .returning();

      const [updatedItem] = await tx
        .update(items)
        .set({
          status: "resolved",
          securityPostId: targetPostId,
          updatedAt: now,
        })
        .where(eq(items.id, input.itemId))
        .returning();

      // Auto-lock all chat rooms associated with this item by sending system message
      const rooms = await tx
        .select({ id: chatRooms.id })
        .from(chatRooms)
        .where(eq(chatRooms.itemId, input.itemId));

      const bastNumber = formatBastNumber(now, input.itemId);

      if (rooms.length > 0) {
        await tx.insert(chatMessages).values(
          rooms.map((room) => ({
            roomId: room.id,
            senderId: officerId,
            message: `Barang telah resmi diserahkan melalui BAST (${bastNumber}) dan berstatus RESOLVED. Percakapan dikunci.`,
            isSystemMessage: true,
          }))
        );

        await tx
          .update(chatRooms)
          .set({ updatedAt: now })
          .where(eq(chatRooms.itemId, input.itemId));
      }

      invalidateCatalogCaches();

      return {
        bastNumber,
        claim,
        item: updatedItem,
      };
    });
  },

  /**
   * Lists BAST archive records for Security Admin dashboard.
   */
  async list(query: ListClaimsQuery) {
    const conditions = [];
    if (query.securityPostId) {
      conditions.push(eq(claimValidations.securityPostId, query.securityPostId));
    }
    if (query.search) {
      const pattern = `%${query.search}%`;
      conditions.push(
        or(
          ilike(claimValidations.claimantName, pattern),
          ilike(claimValidations.claimantIdentityNumber, pattern),
          ilike(items.title, pattern)
        )!
      );
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
    const offset = (query.page - 1) * query.limit;

    const [[{ total }], rows] = await Promise.all([
      db
        .select({ total: sql<number>`count(*)::int` })
        .from(claimValidations)
        .leftJoin(items, eq(claimValidations.itemId, items.id))
        .where(whereClause),
      db
        .select({
          id: claimValidations.id,
          itemId: claimValidations.itemId,
          claimantName: claimValidations.claimantName,
          claimantIdentityNumber: claimValidations.claimantIdentityNumber,
          claimantUserType: claimValidations.claimantUserType,
          handoverAt: claimValidations.handoverAt,
          createdAt: claimValidations.createdAt,
          itemTitle: items.title,
          itemCategory: items.category,
          securityPostName: securityPosts.postName,
          officerName: profiles.fullName,
        })
        .from(claimValidations)
        .leftJoin(items, eq(claimValidations.itemId, items.id))
        .leftJoin(
          securityPosts,
          eq(claimValidations.securityPostId, securityPosts.id)
        )
        .leftJoin(profiles, eq(claimValidations.securityOfficerId, profiles.id))
        .where(whereClause)
        .orderBy(desc(claimValidations.handoverAt))
        .limit(query.limit)
        .offset(offset),
    ]);

    return {
      claims: rows.map((row) => ({
        ...row,
        bastNumber: formatBastNumber(row.handoverAt, row.itemId),
      })),
      meta: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
    };
  },

  /**
   * Fetches full BAST claim details with authorization check and signed private URLs.
   */
  async getById(
    claimId: string,
    actorId: string,
    actorRole: string,
    baseUrl: string,
    actorIdentityNumber?: string
  ) {
    const [row] = await db
      .select({
        claim: claimValidations,
        item: {
          id: items.id,
          userId: items.userId,
          title: items.title,
          category: items.category,
          type: items.type,
          location: items.location,
          storageLockerNumber: items.storageLockerNumber,
          status: items.status,
        },
        securityPost: {
          id: securityPosts.id,
          postName: securityPosts.postName,
          locationDescription: securityPosts.locationDescription,
          phoneExtension: securityPosts.phoneExtension,
        },
        officer: {
          id: profiles.id,
          fullName: profiles.fullName,
          identityNumber: profiles.identityNumber,
        },
      })
      .from(claimValidations)
      .innerJoin(items, eq(claimValidations.itemId, items.id))
      .innerJoin(
        securityPosts,
        eq(claimValidations.securityPostId, securityPosts.id)
      )
      .innerJoin(profiles, eq(claimValidations.securityOfficerId, profiles.id))
      .where(eq(claimValidations.id, claimId))
      .limit(1);

    if (!row) {
      throw new AppError(404, "Data BAST / klaim tidak ditemukan.");
    }

    claimPolicy.assertCanView({
      itemOwnerId: row.item.userId,
      claimantIdentityNumber: row.claim.claimantIdentityNumber,
      actorId,
      actorRole,
      actorIdentityNumber,
    });

    const [signedIdPhotoUrl, signedHandoverPhotoUrl] = await Promise.all([
      createPrivateReadUrl(row.claim.claimantIdPhotoUrl, baseUrl),
      createPrivateReadUrl(row.claim.handoverPhotoUrl, baseUrl),
    ]);

    return {
      bastNumber: formatBastNumber(row.claim.handoverAt, row.claim.itemId),
      ...row.claim,
      claimantIdPhotoUrl: signedIdPhotoUrl,
      handoverPhotoUrl: signedHandoverPhotoUrl,
      item: row.item,
      securityPost: row.securityPost,
      officer: row.officer,
    };
  },

  /**
   * Generates official PDF document for a validated BAST claim (FR-CLAIM-VAL-04).
   */
  async exportPdf(claimId: string): Promise<{ buffer: Buffer; fileName: string }> {
    const [row] = await db
      .select({
        claim: claimValidations,
        item: items,
        securityPost: securityPosts,
        officer: profiles,
      })
      .from(claimValidations)
      .innerJoin(items, eq(claimValidations.itemId, items.id))
      .innerJoin(
        securityPosts,
        eq(claimValidations.securityPostId, securityPosts.id)
      )
      .innerJoin(profiles, eq(claimValidations.securityOfficerId, profiles.id))
      .where(eq(claimValidations.id, claimId))
      .limit(1);

    if (!row) {
      throw new AppError(404, "Data BAST tidak ditemukan.");
    }

    const [finder] = await db
      .select({
        fullName: profiles.fullName,
        identityNumber: profiles.identityNumber,
      })
      .from(profiles)
      .where(eq(profiles.id, row.item.userId))
      .limit(1);

    const bastNumber = formatBastNumber(row.claim.handoverAt, row.item.id);
    const buffer = await generateBastPdfBuffer({
      claimId: row.claim.id,
      bastNumber,
      handoverAt: row.claim.handoverAt,
      securityPostName: row.securityPost.postName,
      securityPostLocation: row.securityPost.locationDescription,
      itemId: row.item.id,
      itemTitle: row.item.title,
      itemCategory: row.item.category,
      itemLocation: row.item.location,
      finderName: finder?.fullName || "Civitas Pelapor",
      finderIdentityNumber: finder?.identityNumber || "-",
      storageLockerNumber: row.item.storageLockerNumber,
      claimantName: row.claim.claimantName,
      claimantUserType: row.claim.claimantUserType,
      claimantIdentityNumber: row.claim.claimantIdentityNumber,
      claimantPhone: row.claim.claimantPhone,
      proofDescription: row.claim.proofDescription,
      hasIdPhoto: Boolean(row.claim.claimantIdPhotoUrl),
      hasHandoverPhoto: Boolean(row.claim.handoverPhotoUrl),
      officerName: row.officer.fullName,
      officerIdentityNumber: row.officer.identityNumber,
      officerNotes: row.claim.officerNotes,
    });

    const shortCode = row.item.id.slice(0, 8).toUpperCase();
    return {
      buffer,
      fileName: `BAST-LNF-${shortCode}.pdf`,
    };
  },
};
