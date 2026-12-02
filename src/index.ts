import { Elysia } from "elysia";
import { cors } from "@elysiajs/cors";
import { swagger } from "@elysiajs/swagger";
import { checkDatabaseHealth } from "./db";
import { createRateLimiter } from "./middlewares/rate-limit.middleware";
import { securityHeaders } from "./middlewares/security.middleware";
import { adminController } from "./modules/admin/admin.controller";
import { authController } from "./modules/auth/auth.controller";
import { chatController } from "./modules/chat/chat.controller";
import { chatWsController } from "./modules/chat/chat.ws";
import { claimsController } from "./modules/claims/claims.controller";
import { itemsController } from "./modules/items/items.controller";
import { securityController } from "./modules/security/security.controller";
import { uploadsController } from "./modules/uploads/uploads.controller";
import { AppError, apiSuccess, apiError } from "./utils/response";

const PORT = Number(process.env.PORT) || 5000;
const apiRateLimiter = createRateLimiter({
  windowMs: 60_000,
  max: 60,
  keyPrefix: "api-global",
});

export const app = new Elysia()
  .use(securityHeaders)
  .use(
    cors({
      origin: process.env.CORS_ORIGIN || "*",
      methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
      credentials: true,
    })
  )
  .use(
    swagger({
      path: "/swagger",
      documentation: {
        info: {
          title: "Lost & Found Kampus API",
          version: "1.0.0",
          description:
            "REST API & WebSocket backend Sistem Informasi Terpadu Lost & Found Kampus berbasis ElysiaJS, Bun, Drizzle ORM (Neon PostgreSQL), JWT, dan Zod.",
        },
        tags: [
          { name: "Auth", description: "Autentikasi akun civitas & petugas satpam" },
          { name: "Items", description: "Pelaporan & katalog barang hilang/temuan" },
          { name: "Security", description: "Pos Satpam, intake fisik, dan relokasi loker" },
          { name: "Claims", description: "Validasi klaim & BAST Digital + ekspor PDF" },
          { name: "Admin", description: "KPI monitoring & analisis hotspot" },
          { name: "Chat", description: "Ruang obrolan & WebSocket real-time" },
        ],
        components: {
          securitySchemes: {
            bearerAuth: {
              type: "http",
              scheme: "bearer",
              bearerFormat: "JWT",
            },
          },
        },
      },
    })
  )
  .onError(({ code, error, set }) => {
    if (error instanceof AppError) {
      set.status = error.statusCode;
      return apiError(error.message, error.details);
    }

    if (code === "NOT_FOUND") {
      set.status = 404;
      return apiError("Endpoint tidak ditemukan.");
    }

    if (code === "VALIDATION" || code === "PARSE") {
      set.status = 400;
      return apiError("Validasi request gagal.", (error as Error)?.message);
    }

    console.error(`[Error] ${code}:`, error);
    set.status = 500;
    const isProd = process.env.NODE_ENV === "production";
    return apiError(
      "Terjadi kesalahan internal pada server.",
      isProd ? undefined : (error as Error)?.message
    );
  })
  .get("/", () =>
    apiSuccess(
      {
        service: "Lost & Found Kampus API",
        version: "1.0.0",
        docs: "/swagger",
      },
      "Backend server berjalan normal"
    )
  )
  .get("/health", async ({ set }) => {
    const dbOk = await checkDatabaseHealth();
    if (!dbOk) {
      set.status = 503;
      return apiError("Database tidak dapat dijangkau.");
    }
    return apiSuccess({
      status: "ok",
      database: "connected",
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
    });
  })
  .use(chatWsController)
  .group("/api", (api) =>
    api
      .use(apiRateLimiter)
      .use(authController)
      .use(uploadsController)
      .use(itemsController)
      .use(securityController)
      .use(claimsController)
      .use(chatController)
      .use(adminController)
  );

if (import.meta.main && !process.env.VERCEL) {
  app.listen(PORT);
  console.log(
    `\n🦊 Lost & Found API siap di: http://${app.server?.hostname}:${app.server?.port}`
  );
  console.log(
    `📚 Swagger OpenAPI docs: http://${app.server?.hostname}:${app.server?.port}/swagger\n`
  );
}

export default app;
export type App = typeof app;
