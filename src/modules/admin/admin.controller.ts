import { Elysia } from "elysia";
import { authPlugin } from "../../middlewares/auth.middleware";
import { apiSuccess } from "../../utils/response";
import { parseOrThrow } from "../../utils/validation";
import { hotspotsQuerySchema } from "./admin.schema";
import { adminService } from "./admin.service";

export const adminController = new Elysia({ prefix: "/admin" })
  .use(authPlugin)
  .get(
    "/metrics",
    async () => {
      const metrics = await adminService.getMetrics();
      return apiSuccess(metrics);
    },
    {
      roles: ["admin_satpam", "superadmin"],
      detail: {
        tags: ["Admin"],
        summary: "KPI monitoring keamanan & tingkat pengembalian barang",
        security: [{ bearerAuth: [] }],
      },
    }
  )
  .get(
    "/hotspots",
    async ({ query }) => {
      const parsed = parseOrThrow(hotspotsQuerySchema, query);
      const hotspots = await adminService.getHotspots(parsed);
      return apiSuccess(hotspots);
    },
    {
      roles: ["admin_satpam", "superadmin"],
      detail: {
        tags: ["Admin"],
        summary: "Statistik sebaran lokasi/gedung rawan kehilangan barang",
        security: [{ bearerAuth: [] }],
      },
    }
  );
