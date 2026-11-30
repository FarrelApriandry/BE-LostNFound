# Template 3: Backend Only (Bun + Elysia + Drizzle + JWT + Zod)

Boilerplate backend REST API berkinerja tinggi yang dibangun di atas runtime **Bun**, framework **ElysiaJS**, ORM **Drizzle**, otentikasi aman berbasis **JWT**, validasi skema menggunakan **Zod**, serta dokumentasi interaktif **Swagger/OpenAPI**.

## 🛠️ Tech Stack
- **Runtime**: [Bun](https://bun.sh/)
- **Framework**: [ElysiaJS](https://elysiajs.com/)
- **Database ORM**: [Drizzle ORM](https://orm.drizzle.team/) & `drizzle-kit`
- **Database Driver**: [postgres.js](https://github.com/porsager/postgres)
- **Validation**: [Zod](https://zod.dev/)
- **Auth**: `@elysiajs/jwt` + `Bun.password` (Bcrypt)
- **API Docs**: `@elysiajs/swagger` (OpenAPI)

## 📁 Struktur Direktori
```text
src/
├── db/
│   ├── index.ts              # Setup client Drizzle & koneksi PostgreSQL
│   └── schema.ts             # Skema tabel users & tasks
├── middlewares/
│   └── auth.middleware.ts    # JWT verification guard & derive user
├── modules/
│   ├── auth/
│   │   ├── auth.schema.ts    # Zod schemas (register, login)
│   │   └── auth.controller.ts# Endpoints: /api/auth/register, login, me
│   └── tasks/
│       ├── tasks.schema.ts   # Zod schemas (create, update)
│       └── tasks.controller.ts # CRUD /api/tasks (Protected)
├── utils/
│   └── response.ts           # Helper response standar (success/error)
└── index.ts                  # Entrypoint, CORS, Swagger, Error Handler
```

## 🚀 Memulai (Quickstart)

1. **Install dependencies:**
   ```bash
   bun install
   ```

2. **Konfigurasi Environment:**
   Salin `.env.example` ke `.env`:
   ```bash
   cp .env.example .env
   ```
   Pastikan PostgreSQL Anda berjalan (lokal, Neon, atau Docker container) dan sesuaikan `DATABASE_URL` serta `JWT_SECRET`.

3. **Sinkronisasi Skema Database:**
   ```bash
   bun run db:push
   ```
   *(Opsional) Drizzle Studio GUI:*
   ```bash
   bun run db:studio
   ```

4. **Jalankan Server Development:**
   ```bash
   bun run dev
   ```
   - Server API: [http://localhost:3000](http://localhost:3000)
   - Swagger OpenAPI Docs: [http://localhost:3000/swagger](http://localhost:3000/swagger)

5. **Typecheck & Production:**
   ```bash
   bun run typecheck
   bun run start
   ```
