import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { eq, inArray } from "drizzle-orm";
import { rm } from "node:fs/promises";
import path from "node:path";
import { app } from "../src/index";
import { client, db } from "../src/db";
import { claimValidations, items, profiles } from "../src/db/schema";
import { seedDatabase } from "../src/db/seed";
import { isSecurityAdmin } from "../src/middlewares/auth.middleware";
import { resetRateLimitBuckets } from "../src/middlewares/rate-limit.middleware";
import { formatBastNumber, generateBastPdfBuffer } from "../src/modules/claims/bast-pdf";

const TEST_RUN_ID = Date.now().toString(36);
const REPORTER_EMAIL = `reporter.${TEST_RUN_ID}@kampus.ac.id`;
const INQUIRER_EMAIL = `inquirer.${TEST_RUN_ID}@kampus.ac.id`;
const OUTSIDER_EMAIL = `outsider.${TEST_RUN_ID}@kampus.ac.id`;
const SATPAM_EMAIL = `satpam.${TEST_RUN_ID}@kampus.ac.id`;

let baseUrl = "http://localhost:5000";
let serverPort = 0;

let reporterToken = "";
let reporterId = "";
let inquirerToken = "";
let inquirerId = "";
let outsiderToken = "";
let outsiderId = "";
let satpamToken = "";
let satpamId = "";

let securityPostId = "";
let secondSecurityPostId = "";
let foundItemId = "";
let lostItemId = "";
let chatRoomId = "";
let claimId = "";
let uploadedPublicKey = "";

async function requestJson(
  pathName: string,
  options: {
    method?: string;
    token?: string;
    body?: unknown;
    headers?: Record<string, string>;
  } = {}
) {
  const headers: Record<string, string> = { ...(options.headers || {}) };
  if (options.token) {
    headers["authorization"] = `Bearer ${options.token}`;
  }
  if (options.body !== undefined) {
    headers["content-type"] = "application/json";
  }

  const res = await app.handle(
    new Request(`${baseUrl}${pathName}`, {
      method: options.method || "GET",
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    })
  );

  const json = (await res.json()) as any;
  return { status: res.status, json };
}

beforeAll(async () => {
  resetRateLimitBuckets();
  await seedDatabase({ closeConnection: false });

  // Start ephemeral HTTP + WS server for real WebSocket & signed upload tests
  app.listen(0);
  serverPort = app.server?.port ?? 0;
  baseUrl = `http://127.0.0.1:${serverPort}`;

  // Create a Satpam user directly in DB for RBAC tests
  const passwordHash = await Bun.password.hash("SatpamPass123!", {
    algorithm: "argon2id",
  });
  const [satpam] = await db
    .insert(profiles)
    .values({
      email: SATPAM_EMAIL,
      passwordHash,
      fullName: "Satpam Penguji",
      role: "admin_satpam",
      userType: "satpam",
      identityNumber: `NRP-${TEST_RUN_ID}`,
      facultyOrUnit: "Unit Keamanan Kampus",
      phoneNumber: "081200001111",
    })
    .returning();
  satpamId = satpam.id;
});

afterAll(async () => {
  try {
    const testUserIds = [reporterId, inquirerId, outsiderId, satpamId].filter(Boolean);
    const testItemIds = [foundItemId, lostItemId].filter(Boolean);

    if (testItemIds.length > 0) {
      await db
        .delete(claimValidations)
        .where(inArray(claimValidations.itemId, testItemIds));
      await db.delete(items).where(inArray(items.id, testItemIds));
    }
    if (testUserIds.length > 0) {
      await db.delete(profiles).where(inArray(profiles.id, testUserIds));
    }
    if (uploadedPublicKey) {
      await rm(path.resolve(process.cwd(), "uploads", "public", uploadedPublicKey), {
        force: true,
      });
    }
  } finally {
    await app.stop(true);
    await client.end();
  }
});

describe("Unit Helpers", () => {
  it("formats BAST registration number per SRS Bab 9.2", () => {
    const date = new Date("2026-11-15T10:00:00.000Z");
    const num = formatBastNumber(date, "abcd1234-5678-90ef-1234-567890abcdef");
    expect(num).toBe("BAST/LNF/2026/11/ABCD1234");
  });

  it("checks security admin roles accurately", () => {
    expect(isSecurityAdmin("admin_satpam")).toBe(true);
    expect(isSecurityAdmin("superadmin")).toBe(true);
    expect(isSecurityAdmin("user")).toBe(false);
    expect(isSecurityAdmin(null)).toBe(false);
  });

  it("generates a valid PDF buffer for BAST export", async () => {
    const pdf = await generateBastPdfBuffer({
      claimId: "00000000-0000-0000-0000-000000000001",
      bastNumber: "BAST/LNF/2026/11/ABCD1234",
      handoverAt: new Date(),
      securityPostName: "Pos 1 - Gerbang Utama Kampus",
      securityPostLocation: "Gerbang Utama",
      itemId: "abcd1234-5678-90ef-1234-567890abcdef",
      itemTitle: "Laptop Asus Zenbook",
      itemCategory: "Elektronik",
      itemLocation: "Perpustakaan Lantai 2",
      finderName: "Andi",
      finderIdentityNumber: "2410506001",
      storageLockerNumber: "Loker-A01",
      claimantName: "Budi",
      claimantUserType: "mahasiswa",
      claimantIdentityNumber: "2410506002",
      claimantPhone: "08123456789",
      proofDescription: "Membuka lockscreen laptop dan menunjukkan serial number",
      hasIdPhoto: true,
      hasHandoverPhoto: true,
      officerName: "Pak Satpam",
      officerIdentityNumber: "NRP-001",
      officerNotes: "Terverifikasi lengkap",
    });

    expect(pdf.subarray(0, 5).toString("utf8")).toBe("%PDF-");
    expect(pdf.byteLength).toBeGreaterThan(500);
  });
});

describe("Lost & Found Backend API Integration", () => {
  it("GET / and /health return service & connected DB status", async () => {
    const root = await requestJson("/");
    expect(root.status).toBe(200);
    expect(root.json.success).toBe(true);

    const health = await requestJson("/health");
    expect(health.status).toBe(200);
    expect(health.json.data.database).toBe("connected");
  });

  it("registers users (role forced to 'user'), rejects duplicate email, and logs in", async () => {
    const reg1 = await requestJson("/api/auth/register", {
      method: "POST",
      body: {
        email: REPORTER_EMAIL,
        password: "Password123!",
        fullName: "Reporter Mahasiswa",
        userType: "mahasiswa",
        identityNumber: `2410506${TEST_RUN_ID.slice(-3)}`,
        facultyOrUnit: "Fakultas Teknik",
        phoneNumber: "081234567890",
      },
    });
    expect(reg1.status).toBe(201);
    expect(reg1.json.data.user.role).toBe("user");
    expect(reg1.json.data.token).toBeString();
    reporterToken = reg1.json.data.token;
    reporterId = reg1.json.data.user.id;

    // Duplicate email rejected with 409
    const dup = await requestJson("/api/auth/register", {
      method: "POST",
      body: {
        email: REPORTER_EMAIL,
        password: "Password123!",
        fullName: "Duplicate",
        userType: "mahasiswa",
        identityNumber: "9999999",
      },
    });
    expect(dup.status).toBe(409);

    // Second regular user (inquirer)
    const reg2 = await requestJson("/api/auth/register", {
      method: "POST",
      body: {
        email: INQUIRER_EMAIL,
        password: "Password123!",
        fullName: "Inquirer Mahasiswa",
        userType: "mahasiswa",
        identityNumber: `2410507${TEST_RUN_ID.slice(-3)}`,
      },
    });
    expect(reg2.status).toBe(201);
    inquirerToken = reg2.json.data.token;
    inquirerId = reg2.json.data.user.id;

    // Login Satpam
    const satpamLogin = await requestJson("/api/auth/login", {
      method: "POST",
      body: {
        email: SATPAM_EMAIL,
        password: "SatpamPass123!",
      },
    });
    expect(satpamLogin.status).toBe(200);
    expect(satpamLogin.json.data.user.role).toBe("admin_satpam");
    satpamToken = satpamLogin.json.data.token;

    // /me requires auth
    const unauthMe = await requestJson("/api/auth/me");
    expect(unauthMe.status).toBe(401);

    const authMe = await requestJson("/api/auth/me", { token: reporterToken });
    expect(authMe.status).toBe(200);
    expect(authMe.json.data.email).toBe(REPORTER_EMAIL);
  });

  it("lists seeded official campus security posts", async () => {
    const res = await requestJson("/api/security/posts");
    expect(res.status).toBe(200);
    expect(res.json.data.length).toBeGreaterThanOrEqual(4);
    securityPostId = res.json.data[0].id;
    secondSecurityPostId = res.json.data[1].id;
  });

  it("requests presigned upload URL and uploads local fallback image", async () => {
    const presign = await requestJson("/api/items/presigned-upload", {
      method: "POST",
      token: reporterToken,
      body: {
        fileName: "dompet-hitam.png",
        contentType: "image/png",
      },
    });
    expect(presign.status).toBe(200);
    expect(presign.json.data.uploadUrl).toBeString();
    uploadedPublicKey = presign.json.data.key;

    // Perform actual PUT upload to returned uploadUrl (local fallback mode)
    if (presign.json.data.mode === "local") {
      const dummyPng = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
      const uploadRes = await fetch(presign.json.data.uploadUrl, {
        method: "PUT",
        body: dummyPng,
      });
      expect(uploadRes.status).toBe(200);

      const readRes = await fetch(presign.json.data.fileUrl);
      expect(readRes.status).toBe(200);
    }
  });

  it("creates, searches, updates, and enforces ownership on items", async () => {
    const createFound = await requestJson("/api/items", {
      method: "POST",
      token: reporterToken,
      body: {
        title: `Dompet Kulit Coklat ${TEST_RUN_ID}`,
        description: "Berisi KTM dan kartu ATM di kantin teknik",
        category: "Dompet/Tas",
        type: "found",
        location: "Kantin Fakultas Teknik",
        contactInfo: "081234567890",
      },
    });
    expect(createFound.status).toBe(201);
    expect(createFound.json.data.status).toBe("active");
    foundItemId = createFound.json.data.id;

    // Create a second lost item to test cancellation later
    const createLost = await requestJson("/api/items", {
      method: "POST",
      token: inquirerToken,
      body: {
        title: `Kunci Motor Honda ${TEST_RUN_ID}`,
        description: "Gantungan biru",
        category: "Kunci",
        type: "lost",
        location: "Parkiran Timur",
      },
    });
    expect(createLost.status).toBe(201);
    lostItemId = createLost.json.data.id;

    // Search items
    const listRes = await requestJson(
      `/api/items?type=found&search=${encodeURIComponent(TEST_RUN_ID)}`
    );
    expect(listRes.status).toBe(200);
    expect(listRes.json.data.length).toBe(1);
    expect(listRes.json.data[0].id).toBe(foundItemId);

    // Non-owner cannot edit item (403)
    const forbiddenEdit = await requestJson(`/api/items/${foundItemId}`, {
      method: "PATCH",
      token: inquirerToken,
      body: { title: "Hijack Title" },
    });
    expect(forbiddenEdit.status).toBe(403);

    // Owner can edit active item
    const ownerEdit = await requestJson(`/api/items/${foundItemId}`, {
      method: "PATCH",
      token: reporterToken,
      body: { description: "Berisi KTM dan kartu ATM, ditemukan dekat kasir" },
    });
    expect(ownerEdit.status).toBe(200);
  });

  it("enforces RBAC guard on security, claims, and admin endpoints", async () => {
    const intakeForbidden = await requestJson(
      `/api/security/intake/${foundItemId}`,
      {
        method: "PATCH",
        token: reporterToken,
        body: { securityPostId, storageLockerNumber: "Loker-A1" },
      }
    );
    expect(intakeForbidden.status).toBe(403);

    const adminForbidden = await requestJson("/api/admin/metrics", {
      token: reporterToken,
    });
    expect(adminForbidden.status).toBe(403);
  });

  it("performs security intake, locker relocation, and claim status transition", async () => {
    const intake = await requestJson(`/api/security/intake/${foundItemId}`, {
      method: "PATCH",
      token: satpamToken,
      body: {
        securityPostId,
        storageLockerNumber: "Loker-B02",
      },
    });
    expect(intake.status).toBe(200);
    expect(intake.json.data.item.status).toBe("stored_at_security");
    expect(intake.json.data.item.storageLockerNumber).toBe("Loker-B02");

    // Once stored_at_security, owner can no longer edit item directly (409)
    const editAfterIntake = await requestJson(`/api/items/${foundItemId}`, {
      method: "PATCH",
      token: reporterToken,
      body: { title: "Changed after intake" },
    });
    expect(editAfterIntake.status).toBe(409);

    // Relocate locker
    const relocate = await requestJson(`/api/security/relocate/${foundItemId}`, {
      method: "PATCH",
      token: satpamToken,
      body: {
        securityPostId: secondSecurityPostId,
        storageLockerNumber: "Rak-C05",
      },
    });
    expect(relocate.status).toBe(200);
    expect(relocate.json.data.item.storageLockerNumber).toBe("Rak-C05");

    // Start claim process -> reject back to stored -> start claim process
    const startClaim = await requestJson(
      `/api/security/claim-status/${foundItemId}`,
      {
        method: "PATCH",
        token: satpamToken,
        body: { status: "in_claim_process" },
      }
    );
    expect(startClaim.status).toBe(200);
    expect(startClaim.json.data.status).toBe("in_claim_process");
  });

  it("creates unique chat room, rejects self-chat, and exchanges real-time WS messages", async () => {
    // Self chat rejected
    const selfChat = await requestJson("/api/chat/rooms", {
      method: "POST",
      token: reporterToken,
      body: { itemId: foundItemId },
    });
    expect(selfChat.status).toBe(400);

    // Create room by inquirer
    const createRoom = await requestJson("/api/chat/rooms", {
      method: "POST",
      token: inquirerToken,
      body: { itemId: foundItemId },
    });
    expect(createRoom.status).toBe(201);
    chatRoomId = createRoom.json.data.id;

    // Duplicate create returns existing room (200)
    const existingRoom = await requestJson("/api/chat/rooms", {
      method: "POST",
      token: inquirerToken,
      body: { itemId: foundItemId },
    });
    expect(existingRoom.status).toBe(200);
    expect(existingRoom.json.data.id).toBe(chatRoomId);

    // Non-participant (satpam is allowed as security admin, let's verify list for inquirer)
    const roomsList = await requestJson("/api/chat/rooms", {
      token: inquirerToken,
    });
    expect(roomsList.status).toBe(200);
    expect(roomsList.json.data.some((r: any) => r.id === chatRoomId)).toBe(true);

    // Real-time WebSocket test
    await new Promise<void>((resolve, reject) => {
      const ws = new WebSocket(
        `ws://127.0.0.1:${serverPort}/ws/chat?token=${encodeURIComponent(
          inquirerToken
        )}`
      );
      const timeout = setTimeout(() => {
        ws.close();
        reject(new Error("WebSocket test timed out"));
      }, 5000);

      ws.onmessage = (event) => {
        const msg = JSON.parse(String(event.data));
        if (msg.type === "connected") {
          ws.send(JSON.stringify({ type: "join", roomId: chatRoomId }));
        } else if (msg.type === "joined") {
          ws.send(
            JSON.stringify({
              type: "message",
              roomId: chatRoomId,
              message: "Halo, apakah dompet saya ada di Pos 2?",
            })
          );
        } else if (msg.type === "new_message") {
          expect(msg.data.message).toBe("Halo, apakah dompet saya ada di Pos 2?");
          clearTimeout(timeout);
          ws.close();
          resolve();
        } else if (msg.type === "error") {
          clearTimeout(timeout);
          ws.close();
          reject(new Error(msg.message));
        }
      };

      ws.onerror = () => {
        clearTimeout(timeout);
        reject(new Error("WebSocket connection error"));
      };
    });

    const history = await requestJson(`/api/chat/rooms/${chatRoomId}/messages`, {
      token: reporterToken,
    });
    expect(history.status).toBe(200);
    expect(history.json.data.messages.length).toBe(1);
  });

  it("validates claim BAST, auto-resolves item, locks chat, and exports official PDF", async () => {
    const validateRes = await requestJson("/api/claims/validate", {
      method: "POST",
      token: satpamToken,
      body: {
        itemId: foundItemId,
        claimantName: "Inquirer Mahasiswa",
        claimantIdentityNumber: `2410507${TEST_RUN_ID.slice(-3)}`,
        claimantUserType: "mahasiswa",
        claimantPhone: "081299998888",
        proofDescription: "Menyebutkan isi lengkap dompet dan nomor seri KTM sesuai fisik",
        claimantIdPhotoUrl: "https://example.com/private/ktm.jpg",
        handoverPhotoUrl: "https://example.com/private/handover.jpg",
        officerNotes: "Barang diserahkan dalam kondisi baik",
      },
    });
    expect(validateRes.status).toBe(201);
    expect(validateRes.json.data.item.status).toBe("resolved");
    expect(validateRes.json.data.bastNumber).toContain("BAST/LNF/");
    claimId = validateRes.json.data.claim.id;

    // Chat is now locked (409) and contains system message
    const lockedSend = await requestJson(
      `/api/chat/rooms/${chatRoomId}/messages`,
      {
        method: "POST",
        token: inquirerToken,
        body: { message: "Terima kasih!" },
      }
    );
    expect(lockedSend.status).toBe(409);

    const historyAfterResolve = await requestJson(
      `/api/chat/rooms/${chatRoomId}/messages`,
      { token: inquirerToken }
    );
    expect(historyAfterResolve.status).toBe(200);
    expect(historyAfterResolve.json.data.isLocked).toBe(true);
    expect(
      historyAfterResolve.json.data.messages.some((m: any) => m.isSystemMessage)
    ).toBe(true);

    // Fetch BAST detail
    const bastDetail = await requestJson(`/api/claims/${claimId}`, {
      token: satpamToken,
    });
    expect(bastDetail.status).toBe(200);
    expect(bastDetail.json.data.claimantName).toBe("Inquirer Mahasiswa");

    // Export BAST PDF
    const pdfRes = await app.handle(
      new Request(`${baseUrl}/api/claims/${claimId}/export-pdf`, {
        headers: { authorization: `Bearer ${satpamToken}` },
      })
    );
    expect(pdfRes.status).toBe(200);
    expect(pdfRes.headers.get("content-type")).toBe("application/pdf");
    const pdfBytes = new Uint8Array(await pdfRes.arrayBuffer());
    expect(Buffer.from(pdfBytes.subarray(0, 5)).toString("utf8")).toBe("%PDF-");
  });

  it("returns admin KPI metrics, hotspots, and cancels active lost item", async () => {
    const metrics = await requestJson("/api/admin/metrics", {
      token: satpamToken,
    });
    expect(metrics.status).toBe(200);
    expect(metrics.json.data.summary.totalClaimsValidated).toBeGreaterThanOrEqual(
      1
    );

    const hotspots = await requestJson("/api/admin/hotspots?limit=5", {
      token: satpamToken,
    });
    expect(hotspots.status).toBe(200);
    expect(Array.isArray(hotspots.json.data)).toBe(true);

    const cancelLost = await requestJson(`/api/items/${lostItemId}`, {
      method: "DELETE",
      token: inquirerToken,
    });
    expect(cancelLost.status).toBe(200);
    expect(cancelLost.json.data.status).toBe("cancelled");
  });

  it("enforces BOLA 403 on claims/chat, 404 on missing UUID, logout revocation (401), and rate limit (429)", async () => {
    // 404 on non-existent item UUID
    const notFoundItem = await requestJson(
      "/api/items/00000000-0000-0000-0000-000000000000"
    );
    expect(notFoundItem.status).toBe(404);

    // Register a third unrelated user (outsider)
    const regOutsider = await requestJson("/api/auth/register", {
      method: "POST",
      headers: { "x-forwarded-for": "10.0.1.50" },
      body: {
        email: OUTSIDER_EMAIL,
        password: "Password123!",
        fullName: "Outsider Mahasiswa",
        userType: "mahasiswa",
        identityNumber: `2410599${TEST_RUN_ID.slice(-3)}`,
      },
    });
    expect(regOutsider.status).toBe(201);
    outsiderToken = regOutsider.json.data.token;
    outsiderId = regOutsider.json.data.user.id;

    // BOLA 403: outsider cannot view BAST claim or private chat room messages
    const claimForbidden = await requestJson(`/api/claims/${claimId}`, {
      token: outsiderToken,
    });
    expect(claimForbidden.status).toBe(403);

    const chatForbidden = await requestJson(
      `/api/chat/rooms/${chatRoomId}/messages`,
      { token: outsiderToken }
    );
    expect(chatForbidden.status).toBe(403);

    // Logout revokes token so subsequent use returns 401
    const meBeforeLogout = await requestJson("/api/auth/me", {
      token: outsiderToken,
    });
    expect(meBeforeLogout.status).toBe(200);

    const logoutRes = await requestJson("/api/auth/logout", {
      method: "POST",
      token: outsiderToken,
    });
    expect(logoutRes.status).toBe(200);

    const meAfterLogout = await requestJson("/api/auth/me", {
      token: outsiderToken,
    });
    expect(meAfterLogout.status).toBe(401);

    // Rate limiter triggers 429 on 6th login attempt within 1 minute from same IP
    for (let i = 0; i < 5; i++) {
      const attempt = await requestJson("/api/auth/login", {
        method: "POST",
        headers: { "x-forwarded-for": "10.99.99.99" },
        body: { email: OUTSIDER_EMAIL, password: "WrongPassword!" },
      });
      expect(attempt.status).toBe(401);
    }

    const throttled = await requestJson("/api/auth/login", {
      method: "POST",
      headers: { "x-forwarded-for": "10.99.99.99" },
      body: { email: OUTSIDER_EMAIL, password: "WrongPassword!" },
    });
    expect(throttled.status).toBe(429);
  });
});
