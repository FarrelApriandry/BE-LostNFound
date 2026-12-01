import { desc, eq, gte, sql } from "drizzle-orm";
import { db } from "../../db";
import { claimValidations, items, securityPosts } from "../../db/schema";
import type { HotspotsQuery } from "./admin.schema";

export const adminService = {
  /**
   * Computes operational security KPI metrics (FR-ADMIN-DASH-01).
   */
  async getMetrics() {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const [
      [itemStats],
      [intakeTodayRow],
      [claimsStats],
      [resolvedTodayRow],
      storedPerPostRows,
    ] = await Promise.all([
      db
        .select({
          totalItems: sql<number>`count(*)::int`,
          lostCount: sql<number>`count(*) filter (where ${items.type} = 'lost')::int`,
          foundCount: sql<number>`count(*) filter (where ${items.type} = 'found')::int`,
          active: sql<number>`count(*) filter (where ${items.status} = 'active')::int`,
          storedAtSecurity: sql<number>`count(*) filter (where ${items.status} = 'stored_at_security')::int`,
          inClaimProcess: sql<number>`count(*) filter (where ${items.status} = 'in_claim_process')::int`,
          resolved: sql<number>`count(*) filter (where ${items.status} = 'resolved')::int`,
          cancelled: sql<number>`count(*) filter (where ${items.status} = 'cancelled')::int`,
          archivedUnclaimed: sql<number>`count(*) filter (where ${items.status} = 'archived_unclaimed')::int`,
        })
        .from(items),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(items)
        .where(gte(items.securityReceivedAt, startOfToday)),
      db
        .select({ totalClaimsValidated: sql<number>`count(*)::int` })
        .from(claimValidations),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(claimValidations)
        .where(gte(claimValidations.handoverAt, startOfToday)),
      db
        .select({
          securityPostId: securityPosts.id,
          postName: securityPosts.postName,
          storedCount: sql<number>`count(${items.id}) filter (where ${items.status} in ('stored_at_security', 'in_claim_process'))::int`,
          resolvedCount: sql<number>`count(${items.id}) filter (where ${items.status} = 'resolved')::int`,
        })
        .from(securityPosts)
        .leftJoin(items, eq(items.securityPostId, securityPosts.id))
        .groupBy(securityPosts.id, securityPosts.postName),
    ]);

    const effectiveTotal = Math.max(
      0,
      itemStats.totalItems - itemStats.cancelled
    );
    const recoveryRatePercent =
      effectiveTotal > 0
        ? Number(((itemStats.resolved / effectiveTotal) * 100).toFixed(2))
        : 0;

    return {
      summary: {
        totalItems: itemStats.totalItems,
        lostCount: itemStats.lostCount,
        foundCount: itemStats.foundCount,
        intakeToday: intakeTodayRow.count,
        resolvedToday: resolvedTodayRow.count,
        totalClaimsValidated: claimsStats.totalClaimsValidated,
        recoveryRatePercent,
      },
      byStatus: {
        active: itemStats.active,
        storedAtSecurity: itemStats.storedAtSecurity,
        inClaimProcess: itemStats.inClaimProcess,
        resolved: itemStats.resolved,
        cancelled: itemStats.cancelled,
        archivedUnclaimed: itemStats.archivedUnclaimed,
      },
      storedPerPost: storedPerPostRows,
    };
  },

  /**
   * Computes campus building/location hotspots with highest incident frequency (FR-ADMIN-DASH-02).
   */
  async getHotspots(query: HotspotsQuery) {
    const whereClause = query.type ? eq(items.type, query.type) : undefined;

    const rows = await db
      .select({
        location: items.location,
        totalIncidents: sql<number>`count(*)::int`,
        lostCount: sql<number>`count(*) filter (where ${items.type} = 'lost')::int`,
        foundCount: sql<number>`count(*) filter (where ${items.type} = 'found')::int`,
        resolvedCount: sql<number>`count(*) filter (where ${items.status} = 'resolved')::int`,
      })
      .from(items)
      .where(whereClause)
      .groupBy(items.location)
      .orderBy(desc(sql`count(*)`))
      .limit(query.limit);

    return rows;
  },
};
