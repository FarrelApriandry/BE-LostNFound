import { Elysia } from "elysia";
import { cors } from "@elysiajs/cors";
import { swagger } from "@elysiajs/swagger";
import { checkDatabaseHealth } from "./db";
import { apiSuccess, apiError } from "./utils/response";

const PORT = Number(process.env.PORT) || 5000;

export const app = new Elysia()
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
          description: "Backend REST API & WebSocket Sistem Informasi Lost & Found Kampus.",
        },
      },
    })
  )
  .onError(({ code, error, set }) => {
    if (code === "NOT_FOUND") {
      set.status = 404;
      return apiError("Endpoint tidak ditemukan.");
    }
    set.status = 500;
    return apiError("Terjadi kesalahan internal pada server.", (error as Error)?.message);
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
  });

if (import.meta.main) {
  app.listen(PORT);
  console.log(`\n🦊 Lost & Found API berjalan di http://${app.server?.hostname}:${app.server?.port}`);
}

export type App = typeof app;
