import { Elysia } from "elysia";
import { cors } from "@elysiajs/cors";
import { swagger } from "@elysiajs/swagger";
import { checkDatabaseHealth } from "./db";
import { performanceMiddleware } from "./middlewares/performance.middleware";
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
  .use(performanceMiddleware)
  .use(
    cors({
      origin: process.env.CORS_ORIGIN || "*",
      methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
      credentials: true,
    })
  )
  .use(
    swagger({
      path: "/docs-legacy",
      specPath: "/swagger/json",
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
  .get(
    "/swagger",
    ({ set }) => {
      set.headers["content-type"] = "text/html; charset=utf-8";
      return `<!doctype html>
<html lang="id">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Lost &amp; Found Kampus API — Dokumentasi OpenAPI</title>
    <meta name="description" content="Dokumentasi REST API &amp; WebSocket Sistem Informasi Terpadu Lost &amp; Found Kampus berbasis ElysiaJS, Bun, dan Neon PostgreSQL." />
    <link rel="preconnect" href="https://cdn.jsdelivr.net" crossorigin />
    <link rel="dns-prefetch" href="https://cdn.jsdelivr.net" />
    <style>
      *, *::before, *::after { box-sizing: border-box; }
      html, body { margin: 0; padding: 0; background: #0f1117; color: #f4f4f5; font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif; line-height: 1.5; }
      .lnf-topbar { padding: 16px 24px; background: #161922; border-bottom: 1px solid #272b36; display: flex; flex-wrap: wrap; gap: 12px; align-items: center; justify-content: space-between; }
      .lnf-topbar h1 { margin: 0; font-size: 1.1rem; font-weight: 700; color: #ffffff; }
      .lnf-topbar p { margin: 2px 0 0; font-size: 0.875rem; color: #d4d4d8; }
      .lnf-badges { display: flex; gap: 10px; flex-wrap: wrap; align-items: center; }
      .lnf-badge { font-size: 0.82rem; padding: 6px 12px; border-radius: 8px; background: #232838; color: #f4f4f5; border: 1px solid #3f4760; text-decoration: none; }
      .lnf-btn { font-size: 0.85rem; font-weight: 600; padding: 8px 16px; border-radius: 8px; background: #2563eb; color: #ffffff; border: 1px solid #3b82f6; cursor: pointer; }
      .lnf-btn:hover { background: #1d4ed8; }
      .lnf-main { max-width: 1040px; margin: 0 auto; padding: 28px 24px; min-height: calc(100vh - 76px); }
      .lnf-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 16px; margin-top: 20px; }
      .lnf-card { background: #161922; border: 1px solid #272b36; border-radius: 10px; padding: 16px 18px; }
      .lnf-card h2 { margin: 0 0 8px; font-size: 0.98rem; color: #ffffff; }
      .lnf-card ul { margin: 0; padding-left: 18px; font-size: 0.86rem; color: #d4d4d8; }
      .lnf-card li { margin: 4px 0; }
      code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 0.82em; color: #93c5fd; }
      #scalar-mount { margin-top: 20px; }
    </style>
  </head>
  <body>
    <header class="lnf-topbar">
      <div>
        <h1>Lost &amp; Found Kampus API (v1.0.0)</h1>
        <p>REST API &amp; WebSocket Backend &bull; ElysiaJS + Bun + Neon PostgreSQL + Drizzle ORM</p>
      </div>
      <nav class="lnf-badges" aria-label="Tautan API">
        <a class="lnf-badge" href="/swagger/json">OpenAPI Spec (JSON)</a>
        <a class="lnf-badge" href="/health">Health Check</a>
        <button id="load-scalar-btn" type="button" class="lnf-btn">Buka Interactive Scalar UI</button>
      </nav>
    </header>
    <main class="lnf-main">
      <div id="facade-overview">
        <p style="margin:0;color:#e4e4e7;">
          Endpoint dokumentasi interaktif menggunakan pola <strong>On-Demand Facade</strong> untuk mencegah blokir skrip pihak ketiga (~1 MB) saat pemuatan awal. Klik <strong>Buka Interactive Scalar UI</strong> untuk memuat playground Scalar lengkap.
        </p>
        <section class="lnf-grid" aria-label="Ringkasan Modul API">
          <article class="lnf-card">
            <h2>Auth &amp; Profil</h2>
            <ul>
              <li><code>POST /api/auth/register</code> — Registrasi civitas</li>
              <li><code>POST /api/auth/login</code> — Autentikasi Bearer JWT</li>
              <li><code>POST /api/auth/logout</code> — Cabut sesi (jti blacklist)</li>
              <li><code>GET /api/auth/me</code> — Profil aktif</li>
            </ul>
          </article>
          <article class="lnf-card">
            <h2>Items &amp; Katalog</h2>
            <ul>
              <li><code>GET /api/items</code> — Penelusuran &amp; filter barang</li>
              <li><code>GET /api/items/:id</code> — Detail laporan &amp; pos</li>
              <li><code>POST /api/items</code> — Publikasi barang hilang/temuan</li>
              <li><code>POST /api/items/presigned-upload</code> — Upload S3</li>
            </ul>
          </article>
          <article class="lnf-card">
            <h2>Pos Satpam &amp; Klaim BAST</h2>
            <ul>
              <li><code>GET /api/security/posts</code> — Daftar pos jaga</li>
              <li><code>POST /api/security/items/:id/intake</code> — Intake loker</li>
              <li><code>POST /api/claims/validate</code> — Terbitkan BAST</li>
              <li><code>GET /api/claims/:id/pdf</code> — Ekspor PDF BAST</li>
            </ul>
          </article>
          <article class="lnf-card">
            <h2>Admin &amp; Real-time Chat</h2>
            <ul>
              <li><code>GET /api/admin/metrics</code> — KPI operasional</li>
              <li><code>GET /api/admin/hotspots</code> — Lokasi rawan</li>
              <li><code>GET /api/chat/rooms</code> — Daftar ruang obrolan</li>
              <li><code>WS /ws/chat</code> — Pesan real-time WebSocket</li>
            </ul>
          </article>
        </section>
      </div>
      <div id="scalar-mount"></div>
    </main>
    <script>
      document.getElementById("load-scalar-btn").addEventListener("click", function () {
        var btn = this;
        btn.disabled = true;
        btn.textContent = "Memuat Scalar UI...";
        var overview = document.getElementById("facade-overview");
        if (overview) overview.style.display = "none";
        var mount = document.getElementById("scalar-mount");
        var ref = document.createElement("script");
        ref.id = "api-reference";
        ref.setAttribute("data-url", "/swagger/json");
        mount.appendChild(ref);
        var script = document.createElement("script");
        script.src = "https://cdn.jsdelivr.net/npm/@scalar/api-reference@latest/dist/browser/standalone.min.js";
        script.crossOrigin = "anonymous";
        document.body.appendChild(script);
      });
    </script>
  </body>
</html>`;
    },
    { detail: { hide: true } }
  )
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
