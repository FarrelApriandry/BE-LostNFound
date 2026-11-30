import { Elysia } from "elysia";
import { cors } from "@elysiajs/cors";
import { swagger } from "@elysiajs/swagger";
import { authController } from "./modules/auth/auth.controller";
import { tasksController } from "./modules/tasks/tasks.controller";
import { apiSuccess, apiError } from "./utils/response";

const PORT = Number(process.env.PORT) || 3000;

const app = new Elysia()
  // CORS Middleware
  .use(
    cors({
      origin: process.env.CORS_ORIGIN || "*",
      methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
      credentials: true,
    })
  )
  // Swagger / OpenAPI documentation
  .use(
    swagger({
      path: "/swagger",
      documentation: {
        info: {
          title: "Elysia + Drizzle + JWT + Zod API",
          version: "1.0.0",
          description:
            "REST API boilerplate berkinerja tinggi yang ditenagai oleh Bun, Elysia, Drizzle ORM, autentikasi JWT, dan validasi Zod.",
        },
        tags: [
          { name: "Auth", description: "Autentikasi akun & profil" },
          { name: "Tasks", description: "Manajemen tasks CRUD terlindungi" },
        ],
      },
    })
  )
  // Global Error Handler
  .onError(({ code, error, set }) => {
    console.error(`[Error] ${code}:`, error);

    if (code === "NOT_FOUND") {
      set.status = 404;
      return apiError("Endpoint tidak ditemukan.");
    }

    if (code === "VALIDATION") {
      set.status = 400;
      return apiError("Validasi request gagal.", error.message);
    }

    set.status = 500;
    return apiError("Terjadi kesalahan internal pada server.", (error as any)?.message);
  })
  // Health check & root endpoints
  .get("/", () =>
    apiSuccess(
      {
        service: "Elysia Backend API",
        version: "1.0.0",
        docs: "/swagger",
      },
      "Backend server berjalan normal 🚀"
    )
  )
  .get("/health", () =>
    apiSuccess({
      status: "ok",
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
    })
  )
  // Group Modules
  .group("/api", (app) => app.use(authController).use(tasksController))
  // Listen
  .listen(PORT);

console.log(`\n🦊 Elysia backend server siap di: http://${app.server?.hostname}:${app.server?.port}`);
console.log(`📚 Swagger OpenAPI docs: http://${app.server?.hostname}:${app.server?.port}/swagger\n`);

export type App = typeof app;
