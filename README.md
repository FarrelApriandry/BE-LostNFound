# BE-LostNFound — Backend Sistem Informasi Terpadu Lost & Found Kampus

Dokumentasi terpusat untuk memahami arsitektur, skema basis data, mekanisme keamanan, kontrak REST API, protokol WebSocket, alur bisnis, serta panduan pengembangan dan pengujian backend **Lost & Found (`lostnfound`)**.

Seluruh implementasi mengacu pada cetak biru [docs/SRS.md](docs/SRS.md) dengan validasi skema menggunakan **Zod**.

---

## 1. Ringkasan Sistem & Tech Stack

**BE-LostNFound** melayani dua klien utama secara *decoupled*:
- **Aplikasi Mobile (Civitas Akademika: Mahasiswa/Tendik/Dosen)** — pelaporan barang hilang/temuan, penelusuran katalog, pengecekan status loker Pos Satpam, dan *real-time chat*.
- **Dashboard Web Admin (Petugas Satpam & Koordinator Keamanan)** — pencatatan penerimaan fisik (*intake*), pengelolaan loker/pos jaga, uji klaim & penerbitan **Berita Acara Serah Terima (BAST) Digital**, ekspor PDF resmi, serta analitik KPI & *hotspot* kehilangan.

### Tumpukan Teknologi
| Komponen | Teknologi | Keterangan |
| :--- | :--- | :--- |
| **Runtime** | **Bun** (`>= 1.1`, teruji pada `v1.4.2`) | Runtime JS/TS, test runner (`bun test`), password hashing (`Bun.password` Argon2id) |
| **Web Framework** | **ElysiaJS** (`^1.4`) | REST API & native Pub/Sub WebSocket (`WS /ws/chat`) |
| **Database & ORM** | **Neon PostgreSQL** + **Drizzle ORM** (`postgres.js`) | Serverless pooling (`DATABASE_URL_POOLED`) & migrasi via `drizzle-kit` |
| **Validation** | **Zod** (`^3.24`) | Validasi body, query params, dan UUID params secara terpusat |
| **Auth** | **@elysiajs/jwt** | Stateless Bearer JWT + RBAC guard (`user`, `admin_satpam`, `superadmin`) |
| **Object Storage** | **@aws-sdk/client-s3** + presigner | S3-compatible presigned URLs (dengan *local signed fallback* saat S3 dev belum dikonfigurasi) |
| **PDF Generator** | **pdf-lib** | Pembuatan dokumen resmi BAST Digital format PDF (pure-JS, kompatibel dengan bundle serverless Vercel) |
| **API Docs** | **@elysiajs/swagger** | Dokumentasi interaktif OpenAPI di `/swagger` |

---

## 2. Arsitektur & Struktur Direktori

Backend menggunakan pendekatan **Modular Monolith** dengan pemisahan tanggung jawab (*Controller → Service → Drizzle DB*):

```text
BE-LostNFound/
├── drizzle.config.ts                # Konfigurasi drizzle-kit (memakai DATABASE_URL direct)
├── drizzle/                         # File migrasi SQL Drizzle yang di-generate dari schema
├── package.json                     # Scripts: dev, start, db:push, db:migrate, db:seed, typecheck, test
├── tsconfig.json                    # Konfigurasi TypeScript strict + @/* path alias
├── .github/workflows/ci.yml         # CI otomatis (typecheck, migrate, seed, bun test)
├── .env.example                     # Template environment variables
├── docs/
│   ├── SRS.md                       # Dokumen SRS acuan utama
│   ├── LaporanAnalisis.md           # Analisis masalah & kebutuhan stakeholder
│   └── schema_old_lnf_db.sql        # Referensi skema prototipe lama
├── tests/
│   └── api.test.ts                  # Unit & integration tests (HTTP + DB + WebSocket + PDF + 429 + BOLA)
└── src/
    ├── index.ts                     # Entrypoint Elysia, CORS, Swagger/Scalar, global error handler
    ├── db/
    │   ├── index.ts                 # Client postgres.js (pooled), instance Drizzle, & checkDatabaseHealth()
    │   ├── schema.ts                # Definisi 7 tabel PostgreSQL (6 domain + revoked_tokens), constraints, indeks
    │   └── seed.ts                  # Seeder idempoten 4 Pos Satpam kampus (+ opsional akun demo)
    ├── middlewares/
    │   ├── security.middleware.ts   # HTTP security headers (nosniff, DENY frame, referrer policy)
    │   ├── rate-limit.middleware.ts # Rate limiting IP (5/min auth, 60/min API -> 429)
    │   └── auth.middleware.ts       # Plugin JWT (+ jti revocation check) & macro isAuth / roles (RBAC)
    ├── policies/
    │   ├── item.policy.ts           # Otorisasi object-level laporan barang (OWASP API1)
    │   ├── claim.policy.ts          # Otorisasi object-level dokumen BAST
    │   └── chat.policy.ts           # Otorisasi partisipan ruang obrolan
    ├── utils/
    │   ├── response.ts              # Helper apiSuccess, apiPaginated, apiError, & class AppError
    │   ├── validation.ts            # Helper Zod parseOrThrow & parseUuidParam
    │   └── storage.ts               # Adapter S3 presigned URLs & local signed upload/read fallback
    └── modules/
        ├── auth/                    # Registrasi, login, profil (/api/auth/*)
        ├── uploads/                 # Presigned URL umum & local fallback endpoints (/api/uploads/*)
        ├── items/                   # Katalog, pelaporan, edit/batal barang (/api/items/*)
        ├── security/                # Pos Satpam, intake fisik, relokasi loker (/api/security/*)
        ├── claims/                  # Validasi BAST, auto-resolve, & generator PDF (/api/claims/*)
        ├── chat/                    # Ruang obrolan REST (/api/chat/*) & WebSocket (/ws/chat)
        └── admin/                   # Dashboard KPI metrics & hotspot lokasi (/api/admin/*)
```

---

## 3. Setup Awal & Konfigurasi Environment

### 3.1 Instalasi & Database
```bash
# 1. Install dependencies
bun install

# 2. Salin konfigurasi environment (jika belum ada)
cp .env.example .env

# 3. Jalankan migrasi SQL atau sinkronkan skema tabel ke PostgreSQL
bun run db:migrate
# atau: bun run db:push

# 4. Seed 4 data master Pos Satpam resmi kampus
bun run db:seed

# (Opsional) Seed beserta akun demo development (password: password123)
# Akun: satpam@kampus.ac.id (admin_satpam), superadmin@kampus.ac.id (superadmin), mahasiswa@kampus.ac.id (user)
SEED_DEMO_USERS=true bun run db:seed
```

### 3.2 Variabel Environment (`.env`)
| Variabel | Wajib | Keterangan |
| :--- | :---: | :--- |
| `PORT` | Ya | Port HTTP/WS server (default `5000` sesuai SRS & `.env`) |
| `NODE_ENV` | Ya | `development` atau `production` (di `production`, detail error internal tidak dikirim ke client) |
| `JWT_SECRET` | Ya | Secret penandatangan JWT & local signed URLs (minimal 32 karakter) |
| `JWT_EXPIRATION` | Tidak | Masa berlaku token JWT (default `7d`) |
| `CORS_ORIGIN` | Tidak | Origin CORS yang diizinkan (default `*`) |
| `DATABASE_URL` | Ya | Direct PostgreSQL URL (dipakai `drizzle-kit push/generate`) |
| `DATABASE_URL_POOLED` | Disarankan | Neon PgBouncer pooled URL (dipakai aplikasi runtime di `src/db/index.ts`, `prepare: false`) |
| `AWS_ENDPOINT_URL_S3` | Opsional | Endpoint S3-compatible (misal Neon Storage / R2 / AWS S3) |
| `AWS_ACCESS_KEY_ID` | Opsional | Access Key ID S3 |
| `AWS_SECRET_ACCESS_KEY` | Opsional | Secret Access Key S3 (jika kosong atau masih placeholder, otomatis memakai fallback lokal) |
| `AWS_REGION` | Opsional | Region S3 (default `ap-southeast-1`) |
| `S3_PUBLIC_BUCKET` | Opsional | Nama bucket publik foto barang (default `item-images`) |
| `S3_PRIVATE_BUCKET` | Opsional | Nama bucket privat dokumen KTM/BAST (default `security-claims`) |

### 3.3 Mode Storage (S3 vs Local Fallback)
Modul `src/utils/storage.ts` mengecek `isS3Configured()`:
- **Mode S3**: Jika kredensial S3 valid, `presigned-upload` menghasilkan *presigned `PUT` URL* ke S3, dan `GET /api/claims/:id` menghasilkan *presigned `GET` URL* berumur **maksimal 15 menit (900 detik)** untuk dokumen privat (`claimant_id_photo_url` dan `handover_photo_url`).
- **Mode Local Fallback**: Jika kredensial S3 belum terisi (atau masih placeholder), sistem otomatis mengeluarkan URL ter-tanda tangan HMAC (`PUT /api/uploads/local?...`) yang menyimpan file di folder `./uploads/{public|private}/` dengan validasi ukuran maksimal **5 MB** dan MIME gambar (`image/jpeg`, `image/png`, `image/webp`). File privat hanya dapat dibaca melalui tautan bertanda tangan `GET /api/uploads/private/:key` yang kedaluwarsa dalam 15 menit.

---

## 4. Desain Basis Data & Siklus Hidup Barang

Skema didefinisikan di [src/db/schema.ts](src/db/schema.ts) dengan 6 tabel utama pada PostgreSQL:

```text
profiles ──(1:N)──▶ items ──(N:1)──▶ security_posts
   │                  │                     ▲
   │                  ├──(1:1)──▶ claim_validations ──(N:1)──┘
   │                  │
   └──(1:N)──▶ chat_rooms ◀──(1:N)── items
                   │
                (1:N)
                   ▼
             chat_messages
```

### Ringkasan 6 Tabel
1. **`profiles`**: Menyimpan akun civitas & petugas satpam.
   - `role`: `'user' | 'admin_satpam' | 'superadmin'` (registrasi publik selalu memaksa `'user'`).
   - `user_type`: `'mahasiswa' | 'tendik' | 'satpam' | 'dosen' | 'umum'`.
   - Kata sandi di-hash menggunakan `Bun.password.hash(..., { algorithm: "argon2id" })`.
2. **`security_posts`**: Master pos satpam kampus (`post_name` unique, `location_description`, `phone_extension`, `is_active`).
3. **`items`**: Laporan barang hilang (`type: 'lost'`) & temuan (`type: 'found'`).
   - Menyimpan referensi pos satpam (`security_post_id`), `storage_locker_number`, `security_received_at`, `security_received_by`.
   - Indeks: `(status, type)`, `(security_post_id)`, `(created_at DESC)`.
4. **`claim_validations`**: Rekam **Berita Acara Serah Terima (BAST) Digital** bersifat *append-only* dengan relasi **1-to-1** (`item_id` unique) dan mengikat petugas validator (`security_officer_id`) serta pos penyerahan (`security_post_id`).
5. **`chat_rooms`**: Ruang obrolan unik per kombinasi `(item_id, inquirer_id, owner_id)`.
6. **`chat_messages`**: Histori pesan per room dengan flag `is_system_message` (pesan sistem saat BAST terbit) dan `is_read`.
7. **`revoked_tokens`**: Daftar hitam `jti` token JWT yang telah dicabut melalui `POST /api/auth/logout` hingga waktu `expires_at` terlewati.

### Siklus Hidup Status Barang (`items.status`)
```text
  [POST /api/items]
          │
          ▼
       active ────(DELETE /api/items/:id oleh pemilik)────▶ cancelled
          │
          │ (PATCH /api/security/intake/:id oleh Satpam)
          ▼
  stored_at_security ◀──(PATCH /api/security/claim-status/:id)──▶ in_claim_process
          │                                                              │
          └──────────────(POST /api/claims/validate oleh Satpam)─────────┘
                                         │
                                         ▼
                                     resolved
                         (BAST tersimpan + Chat room dikunci)
```
*(Status `archived_unclaimed` juga didukung pada constraint skema untuk arsip retensi > 6 bulan).*

---

## 5. Autentikasi, RBAC, & Format Response Standar

### 5.1 Mekanisme Auth, RBAC, Policy, & Rate Limiting
- Setiap endpoint terproteksi membaca header `Authorization: Bearer <JWT>`.
- Token diverifikasi melalui `@elysiajs/jwt` dan dicek terhadap tabel `revoked_tokens` (`jti`).
- Macro Elysia 1.4 (`src/middlewares/auth.middleware.ts`):
  - `isAuth: true` → menolak request tanpa token valid / sudah logout dengan HTTP **401**.
  - `roles: ["admin_satpam", "superadmin"]` → menolak user tanpa token dengan **401**, dan menolak role non-admin dengan **403 Forbidden**.
- Object-Level Policies (`src/policies/`): mengecek kepemilikan laporan (`item.policy.ts`), hak lihat dokumen BAST (`claim.policy.ts`), dan keanggotaan room chat (`chat.policy.ts`).
- Rate Limiter (`src/middlewares/rate-limit.middleware.ts`): membatasi `/api/auth/login` & `/api/auth/register` maks **5 req/menit/IP** serta `/api/*` umum maks **60 req/menit/IP** (mengembalikan HTTP **429**).

### 5.2 Format Response Konsisten (`src/utils/response.ts`)
- **Sukses**:
  ```json
  {
    "success": true,
    "message": "Pesan opsional",
    "data": {}
  }
  ```
- **Sukses dengan Paginasi**:
  ```json
  {
    "success": true,
    "data": [],
    "meta": { "page": 1, "limit": 20, "total": 45, "totalPages": 3 }
  }
  ```
- **Error**:
  ```json
  {
    "success": false,
    "error": "Deskripsi error yang ramah pengguna",
    "details": {}
  }
  ```

---

## 6. Referensi Lengkap Endpoint REST API & WebSocket

Base URL lokal: `http://localhost:5000` | Swagger UI: `http://localhost:5000/swagger`

### 6.1 Healthcheck
| Method | Endpoint | Akses | Deskripsi |
| :--- | :--- | :--- | :--- |
| `GET` | `/` | Publik | Info service & link `/swagger` |
| `GET` | `/health` | Publik | Cek status server & koneksi database (`SELECT 1`) |

### 6.2 Modul Auth (`/api/auth`)
| Method | Endpoint | Akses | Body / Query | Deskripsi |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Publik (5/min) | `{ email, password (>=6), fullName, userType, identityNumber, facultyOrUnit?, phoneNumber? }` | Daftar akun civitas (`role` dipaksa `'user'`), mengembalikan `{ token, user }` |
| `POST` | `/api/auth/login` | Publik (5/min) | `{ email, password }` | Autentikasi civitas/satpam, mengembalikan `{ token, user }` |
| `POST` | `/api/auth/logout` | Bearer JWT | — | Mencabut token JWT aktif ke `revoked_tokens` (token lama ditolak `401`) |
| `GET` | `/api/auth/me` | Bearer JWT | — | Mengambil profil pengguna aktif |
| `PATCH` | `/api/auth/me` | Bearer JWT | `{ fullName?, facultyOrUnit?, phoneNumber?, avatarUrl? }` | Memperbarui profil pengguna aktif |

### 6.3 Modul Items (`/api/items`) & Uploads (`/api/uploads`)
| Method | Endpoint | Akses | Parameter / Body | Deskripsi |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/items` | Publik | Query: `type`, `status`, `category`, `location`, `securityPostId`, `search`, `dateFrom`, `dateTo`, `page` (1), `limit` (max 50) | Katalog barang + info pelapor & Pos Satpam |
| `GET` | `/api/items/:id` | Publik | Param `:id` (UUID) | Detail lengkap barang & info pos penjaga/loker |
| `POST` | `/api/items` | Bearer JWT | `{ title, description?, category?, type ('lost'\|'found'), location, imageUrl?, contactInfo? }` | Publikasi laporan baru (`status: 'active'`) |
| `POST` | `/api/items/presigned-upload` | Bearer JWT | `{ fileName, contentType ('image/jpeg'\|'image/png'\|'image/webp'), fileSize? }` | Meminta URL upload foto barang (S3 / local signed) |
| `PATCH` | `/api/items/:id` | Pemilik / Satpam | `{ title?, description?, category?, location?, imageUrl?, contactInfo? }` | Edit laporan (pemilik hanya bisa edit saat status `'active'`) |
| `DELETE` | `/api/items/:id` | Pemilik / Satpam | Param `:id` (UUID) | Membatalkan laporan `'active'` menjadi `'cancelled'` |
| `POST` | `/api/uploads/presigned` | Bearer JWT | `{ fileName, contentType, fileSize?, purpose ('item_image'\|'claimant_id'\|'handover_photo') }` | Presigned URL; `claimant_id` & `handover_photo` khusus `admin_satpam`/`superadmin` (bucket privat) |
| `PUT` | `/api/uploads/local` | Signed URL | Query `scope`, `key`, `expires`, `sig` + binary body | Endpoint upload lokal (mode fallback dev) |
| `GET` | `/api/uploads/public/:key` | Publik | Param `:key` | Mengakses foto barang publik (mode fallback dev) |
| `GET` | `/api/uploads/private/:key` | Signed URL | Query `expires`, `sig` | Mengakses foto KTM/handover privat berbatas waktu ≤ 15 menit |

### 6.4 Modul Security Posts & Inventaris Pos (`/api/security`)
| Method | Endpoint | Akses | Parameter / Body | Deskripsi |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/security/posts` | Publik | Query `includeInactive=true` (khusus admin) | Daftar Pos Satpam resmi kampus |
| `PATCH` | `/api/security/intake/:id` | `admin_satpam` / `superadmin` | `{ securityPostId, storageLockerNumber }` | Konfirmasi penerimaan fisik barang di pos, ubah status menjadi `'stored_at_security'` |
| `PATCH` | `/api/security/relocate/:id` | `admin_satpam` / `superadmin` | `{ securityPostId?, storageLockerNumber }` | Memindahkan loker/pos penyimpanan barang |
| `PATCH` | `/api/security/claim-status/:id` | `admin_satpam` / `superadmin` | `{ status ('in_claim_process'\|'stored_at_security') }` | Memulai sesi uji klaim atau mengembalikan status jika uji bukti gagal |

### 6.5 Modul Claims & BAST Digital (`/api/claims`)
| Method | Endpoint | Akses | Parameter / Body | Deskripsi |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/claims` | `admin_satpam` / `superadmin` | Query: `securityPostId`, `search`, `page`, `limit` | Arsip daftar BAST Digital |
| `POST` | `/api/claims/validate` | `admin_satpam` / `superadmin` | `{ itemId, securityPostId?, claimantName, claimantIdentityNumber, claimantUserType, claimantPhone, proofDescription, claimantIdPhotoUrl?, handoverPhotoUrl, officerNotes? }` | Transaksi ACID: simpan `claim_validations`, ubah status item → `'resolved'`, kirim pesan sistem & kunci seluruh chat room terkait |
| `GET` | `/api/claims/:id` | Satpam / Pemilik item | Param `:id` (Claim UUID) | Detail BAST + tautan foto privat ber-expiry 15 menit |
| `GET` | `/api/claims/:id/export-pdf` | `admin_satpam` / `superadmin` | Param `:id` (Claim UUID) | Unduh PDF resmi Berita Acara Serah Terima (`BAST/LNF/{TAHUN}/{BULAN}/{KODE}`) |

### 6.6 Modul Admin Analytics (`/api/admin`)
| Method | Endpoint | Akses | Parameter | Deskripsi |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/admin/metrics` | `admin_satpam` / `superadmin` | — | KPI dashboard: `totalItems`, `lostCount`, `foundCount`, `intakeToday`, `resolvedToday`, `totalClaimsValidated`, `recoveryRatePercent`, `byStatus`, & `storedPerPost` |
| `GET` | `/api/admin/hotspots` | `admin_satpam` / `superadmin` | Query: `type? ('lost'\|'found')`, `limit? (1-50)` | Lokasi/gedung dengan frekuensi insiden tertinggi |

### 6.7 Modul Chat REST (`/api/chat`) & WebSocket (`/ws/chat`)
| Method | Endpoint | Akses | Parameter / Body | Deskripsi |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/chat/rooms` | Bearer JWT | `{ itemId }` | Membuka/mengambil room unik `(itemId, inquirerId, ownerId)` (menolak chat ke diri sendiri) |
| `GET` | `/api/chat/rooms` | Bearer JWT | — | Daftar room pengguna beserta info barang, lawan bicara, & pesan terakhir |
| `GET` | `/api/chat/rooms/:id/messages` | Partisipan / Satpam | Param `:id` (Room UUID) | Mengambil histori pesan kronologis & menandai pesan masuk sebagai terbaca (`isRead: true`) |
| `POST` | `/api/chat/rooms/:id/messages` | Partisipan / Satpam | `{ message }` | HTTP fallback untuk mengirim pesan (ditolak `409` jika item sudah `resolved`/`cancelled`) |
| `WS` | `/ws/chat` | Token Handshake | Query `?token=<JWT>` atau header `Authorization: Bearer <JWT>` | Saluran WebSocket real-time |

#### Protokol Pesan WebSocket `/ws/chat`
1. **Koneksi**: Hubungkan ke `ws://localhost:5000/ws/chat?token=<JWT>`. Server membalas `{"type":"connected","userId":"..."}` (atau menutup koneksi `4001` jika token tidak valid).
2. **Join Room**: Kirim `{"type":"join","roomId":"<UUID>"}`. Server memverifikasi keanggotaan room dan membalas `{"type":"joined","roomId":"<UUID>"}`.
3. **Kirim Pesan**: Kirim `{"type":"message","roomId":"<UUID>","message":"Halo!"}`. Server menyimpan ke `chat_messages` dan melakukan broadcast ke seluruh anggota room berupa `{"type":"new_message","data":{...}}`.
4. **Heartbeat**: Kirim `{"type":"ping"}` → server membalas `{"type":"pong"}`.

---

## 7. Alur Bisnis End-to-End (Untuk Developer Baru)

1. **Pelaporan Barang**: Civitas login via `POST /api/auth/login` → unggah foto via `POST /api/items/presigned-upload` + `PUT` ke `uploadUrl` → kirim laporan ke `POST /api/items` (status awal `'active'`).
2. **Penitipan ke Pos Satpam (Intake)**: Saat penemu menyerahkan fisik barang ke Pos Satpam, petugas login sebagai `admin_satpam`, memilih Pos Satpam dari `GET /api/security/posts`, lalu memanggil `PATCH /api/security/intake/:id` dengan `storageLockerNumber` (status menjadi `'stored_at_security'`).
3. **Koordinasi Chat**: Pemilik barang membuka chat lewat `POST /api/chat/rooms`, lalu berkomunikasi real-time lewat `WS /ws/chat`.
4. **Uji Klaim & Penerbitan BAST**: Saat pemilik datang ke pos jaga, petugas dapat menandai `'in_claim_process'` via `PATCH /api/security/claim-status/:id`. Jika bukti sah, petugas mengunggah foto KTM & foto serah terima via `POST /api/uploads/presigned` (`purpose: "claimant_id"` / `"handover_photo"`), lalu memanggil `POST /api/claims/validate`.
5. **Auto-Resolve & PDF**: Transaksi pada `POST /api/claims/validate` otomatis mengubah item menjadi `'resolved'`, mengirim pesan sistem ke seluruh chat room barang tersebut, mengunci percakapan baru, dan petugas bisa mengunduh lembar BAST resmi lewat `GET /api/claims/:id/export-pdf`.

---

## 8. Menjalankan Server, Typecheck, & Pengujian

```bash
# Development server (hot watch)
bun run dev

# Production start
bun run start

# Static TypeScript typecheck
bun run typecheck

# Jalankan seluruh automated unit & integration tests
bun test

# Buka Drizzle Studio GUI untuk inspeksi database
bun run db:studio
```

---

## 9. Catatan Deployment & Keamanan
- **Vercel Deployment**:
  - Repositori dilengkapi [vercel.json](vercel.json) dengan `"bunVersion": "1.x"` agar Vercel menjalankan ElysiaJS menggunakan runtime Bun (wajib untuk `Bun.password`) serta `export default app` di [src/index.ts](src/index.ts).
  - Masukkan seluruh environment variables (`DATABASE_URL_POOLED`, `DATABASE_URL`, `JWT_SECRET`, `CORS_ORIGIN`, dan kredensial S3) di **Vercel Project Settings → Environment Variables**.
  - **Penting untuk Storage & WebSocket di Serverless**: Di Vercel filesystem bersifat *ephemeral/read-only* (fallback lokal diarahkan ke `/tmp/uploads` hanya untuk sementara), sehingga untuk produksi wajib mengisi kredensial S3-compatible (`AWS_ENDPOINT_URL_S3`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_REGION`). Selain itu, koneksi *long-lived* WebSocket (`WS /ws/chat`) tidak didukung di Vercel Serverless Functions — gunakan endpoint HTTP chat (`/api/chat/rooms/:id/messages`) atau deploy backend ke container/VM Bun jika membutuhkan WebSocket persisten.
- Pastikan `JWT_SECRET` diganti dengan string acak minimal 32–64 karakter pada environment produksi.
- Pastikan `CORS_ORIGIN` dibatasi ke domain resmi aplikasi web admin/kampus di produksi.
- Untuk produksi dengan penyimpanan awan, isi seluruh variabel `AWS_ENDPOINT_URL_S3`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, dan `AWS_REGION` di `.env` agar unggahan otomatis berpindah dari fallback lokal ke S3-compatible storage.

---

## 10. Optimasi Performa & Benchmark (`baseline` vs `optimized`)

Repositori ini menyediakan dua *branch* perbandingan untuk keperluan evaluasi performa sistem terintegrasi:
- **`baseline`**: Kondisi awal implementasi backend sebelum optimasi, dilengkapi skrip benchmark (`benchmarks/`).
- **`optimized`**: Implementasi backend yang telah dioptimasi dengan tetap menjaga 100% kelulusan *automated tests* (`14 pass, 0 fail`).

### 10.1 Ringkasan Perubahan Optimasi (`optimized`)
1. **Eliminasi N+1 Query & Paralelisasi SQL**:
   - [`src/modules/chat/chat.service.ts`](src/modules/chat/chat.service.ts): Mengubah `listUserRooms` dari pola `1 + 2N` query menjadi 3 query tetap menggunakan batch `inArray` + PostgreSQL `DISTINCT ON (room_id)`, serta memparalelkan pembaruan room & pengambilan profil pengirim pada `sendMessage`.
   - [`src/modules/items/items.service.ts`](src/modules/items/items.service.ts) & [`src/modules/claims/claims.service.ts`](src/modules/claims/claims.service.ts): Menjalankan `count(*)` dan `SELECT` paginasi secara paralel via `Promise.all`.
   - [`src/modules/admin/admin.service.ts`](src/modules/admin/admin.service.ts): Mengonsolidasikan 5 query KPI pada `getMetrics()` menjadi 3 query agregasi paralel menggunakan `FILTER (WHERE ...)`.
2. **In-Memory Singleflight TTL Cache & Invalidasi Mutasi**:
   - [`src/utils/cache.ts`](src/utils/cache.ts): `TtlCache` berkapasitas terbatasi (`500` entri) dengan *singleflight request coalescing* pada `securityService.listPosts` (300s), `itemsService.list/getById` (15s), `adminService.getMetrics` (15s), dan `adminService.getHotspots` (30s), disertai `invalidateCatalogCaches()` di setiap jalur mutasi tulis.
   - [`src/middlewares/auth.middleware.ts`](src/middlewares/auth.middleware.ts) & [`src/modules/auth/auth.service.ts`](src/modules/auth/auth.service.ts): Caching pengecekan `revoked_tokens` (TTL 10s) dengan *write-through* `markTokenRevoked(jti)` saat logout.
3. **Indeks Basis Data, Tuning Connection Pool, & Pruning Rate Limiter**:
   - [`src/db/schema.ts`](src/db/schema.ts): Penambahan 5 indeks B-Tree baru (`idx_items_user_id`, `idx_claim_validations_handover_at`, `idx_chat_rooms_item_id`, `idx_chat_rooms_updated_at`, `idx_chat_messages_room_desc`).
   - [`src/db/index.ts`](src/db/index.ts): Tuning pool `postgres.js` (`max: 15` lokal / `5` serverless, `idle_timeout: 20`, `connect_timeout: 10`).
   - [`src/middlewares/rate-limit.middleware.ts`](src/middlewares/rate-limit.middleware.ts): Pembersihan berkala entri kedaluwarsa (`MAX_BUCKETS = 10_000`).
4. **Kompresi `gzip`, `Cache-Control`, & Pola *On-Demand Facade* `/swagger`**:
   - [`src/middlewares/performance.middleware.ts`](src/middlewares/performance.middleware.ts): Kompresi `Bun.gzipSync` untuk respons `>= 512 B` serta header `Cache-Control` + `stale-while-revalidate`.
   - [`src/index.ts`](src/index.ts): Rute `/swagger` menyajikan ringkasan modul API ringan (`lang="id"`, `preconnect` CDN) dan memuat bundel eksternal Scalar (`~1 MB`) secara *lazy* saat tombol **Buka Interactive Scalar UI** ditekan.

### 10.2 Hasil Perbandingan Terukur (`k6` & Google Lighthouse)
| Metrik Uji | `baseline` | `optimized` | Peningkatan |
| :--- | :---: | :---: | :---: |
| **`k6` Throughput (10 VUs, 30s)** | `27,02 req/s` (`850 req`) | **`241,20 req/s` (`7.528 req`)** | **8,93x** |
| **`k6` Durasi Global (avg / p95)** | `342,54 ms` / `1.345,35 ms` | **`25,52 ms` / `133,45 ms`** | **-92,5% / -90,1%** |
| **`GET /api/chat/rooms` (tanpa cache)** | `945,40 ms` (`p95 1,68s`) | **`134,52 ms` (`p95 152,8 ms`)** | **-85,8% Avg** |
| **`GET /api/admin/metrics` / `/api/items`** | `731,07 ms` / `231,46 ms` | **`3,13 ms` / `2,02 ms`** | **-99,6% / -99,1%** |
| **Transfer Payload per Request (`gzip`)** | `4.686 B/req` | **`1.289 B/req`** | **-72,5%** |
| **Lighthouse `/swagger` Lokal (Perf / A11y / CLS)** | `47` / `93` / `0,255` | **`100` / `100` / `0`** | **+53 Perf / -100% CLS** |
| **Lighthouse Cloud `lostnfound.untidar.site` (Perf / LCP)** | `95` / `2,8 s` | **`96` / `2,6 s`** | **+1 Perf / -0,2 s LCP** |

> **Catatan Pengujian Cloud (`https://api-lnf.vercel.app`)**: Hasil mentah uji beban & Lighthouse tersimpan lengkap di [`benchmarks/results/`](benchmarks/results/). Pada domain `*.vercel.app`, traffic generator otomatis `k6` terkena *Vercel Edge Security Checkpoint* (`HTTP 403/429` pada `k6-cloud.txt`), dan audit Lighthouse `/swagger` pasca-deploy pada domain tersebut memicu `429` setelah rangkaian uji dari IP yang sama.

### 10.3 Menjalankan Benchmark Ulang
```bash
# 1. Seed dataset benchmark (40 item [BENCH], 15 chat room, 3 akun uji)
bun benchmarks/seed-bench.ts

# 2. Jalankan server di terminal terpisah
PORT=5055 bun run start

# 3. Jalankan k6 load test lokal
BASE_URL=http://127.0.0.1:5055 SUMMARY_PATH=benchmarks/results/optimized/k6-local-summary.json k6 run benchmarks/k6-local.js

# 4. Jalankan audit Google Lighthouse
npx lighthouse http://127.0.0.1:5055/swagger --chrome-flags="--headless=new --no-sandbox" --output=html --output=json

# 5. (Opsional) Bersihkan data benchmark dari database
bun benchmarks/seed-bench.ts --cleanup
```

Dokumentasi laporan lengkap tersedia pada [docs/LaporanOptimasi_Kel04_LostNFound.pdf](docs/LaporanOptimasi_Kel04_LostNFound.pdf).
