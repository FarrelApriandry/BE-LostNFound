import { desc, eq, sql } from "drizzle-orm";
import { db } from "../../db";
import { claimValidations, items, securityPosts } from "../../db/schema";
import { appCache } from "../../utils/cache";
import type { HotspotsQuery } from "./admin.schema";

export const adminService = {
  /**
   * Computes operational security KPI metrics (FR-ADMIN-DASH-01).
   * Consolidates 5 sequential/split queries into 3 parallel queries + short TTL caching.
   */
  async getMetrics() {
    return appCache.getOrSet("admin:metrics", 15_000, async () => {
      const startOfToday = new Date();
      startOfToday.setHours(0, 0, 0, 0);
      const startOfTodayIso = startOfToday.toISOString();

      const [[itemStats], [claimsStats], storedPerPostRows] = await Promise.all([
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
            intakeToday: sql<number>`count(*) filter (where ${items.securityReceivedAt} >= ${startOfTodayIso}::timestamptz)::int`,
          })
          .from(items),
        db
          .select({
            totalClaimsValidated: sql<number>`count(*)::int`,
            resolvedToday: sql<number>`count(*) filter (where ${claimValidations.handoverAt} >= ${startOfTodayIso}::timestamptz)::int`,
          })
          .from(claimValidations),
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
          intakeToday: itemStats.intakeToday,
          resolvedToday: claimsStats.resolvedToday,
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
    });
  },

  /**
   * Computes campus building/location hotspots with highest incident frequency (FR-ADMIN-DASH-02).
   */
  async getHotspots(query: HotspotsQuery) {
    const cacheKey = `admin:hotspots:${query.type ?? "all"}:${query.limit}`;
    return appCache.getOrSet(cacheKey, 30_000, async () => {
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
    });
  },
};
