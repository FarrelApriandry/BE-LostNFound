import { eq, inArray, like } from "drizzle-orm";
import { db, client } from "../src/db";
import {
  chatMessages,
  chatRooms,
  items,
  profiles,
  securityPosts,
} from "../src/db/schema";
import { seedDatabase } from "../src/db/seed";

const BENCH_TAG = "[BENCH]";
const BENCH_USERS = [
  {
    email: "bench.mahasiswa@kampus.ac.id",
    fullName: "Benchmark Mahasiswa",
    role: "user" as const,
    userType: "mahasiswa" as const,
    identityNumber: "BENCH-MHS-001",
    facultyOrUnit: "Fakultas Teknik",
    phoneNumber: "081299990001",
  },
  {
    email: "bench.penemu@kampus.ac.id",
    fullName: "Benchmark Penemu",
    role: "user" as const,
    userType: "mahasiswa" as const,
    identityNumber: "BENCH-MHS-002",
    facultyOrUnit: "Fakultas Ekonomi",
    phoneNumber: "081299990002",
  },
  {
    email: "bench.satpam@kampus.ac.id",
    fullName: "Benchmark Admin Satpam",
    role: "admin_satpam" as const,
    userType: "satpam" as const,
    identityNumber: "BENCH-SATPAM-001",
    facultyOrUnit: "Unit Keamanan Kampus",
    phoneNumber: "081299990003",
  },
];

const CATEGORIES = [
  "Elektronik",
  "Dokumen",
  "Dompet/Tas",
  "Kunci",
  "Pakaian",
  "Lainnya",
] as const;

const LOCATIONS = [
  "Gedung Kuliah Umum Lt. 2",
  "Perpustakaan Pusat",
  "Masjid Kampus",
  "Kantin Teknik",
  "Parkir Timur",
  "Gedung Rektorat",
];

async function cleanup() {
  console.log("[Bench Seed] Membersihkan data benchmark...");
  const benchItems = await db
    .select({ id: items.id })
    .from(items)
    .where(like(items.title, `${BENCH_TAG}%`));

  if (benchItems.length > 0) {
    await db
      .delete(items)
      .where(
        inArray(
          items.id,
          benchItems.map((i) => i.id)
        )
      );
  }

  await db.delete(profiles).where(
    inArray(
      profiles.email,
      BENCH_USERS.map((u) => u.email)
    )
  );
  console.log("[Bench Seed] Cleanup selesai.");
}

async function seed() {
  await seedDatabase({ closeConnection: false });

  // Clean existing bench data first for deterministic counts
  await cleanup();

  const passwordHash = await Bun.password.hash("BenchPass123!", {
    algorithm: "argon2id",
  });

  const insertedUsers = await db
    .insert(profiles)
    .values(
      BENCH_USERS.map((u) => ({
        ...u,
        passwordHash,
      }))
    )
    .returning();

  const mahasiswa = insertedUsers.find((u) => u.email === "bench.mahasiswa@kampus.ac.id")!;
  const penemu = insertedUsers.find((u) => u.email === "bench.penemu@kampus.ac.id")!;
  const satpam = insertedUsers.find((u) => u.email === "bench.satpam@kampus.ac.id")!;

  const posts = await db.select().from(securityPosts);
  const firstPostId = posts[0]?.id ?? null;

  const benchItemsData = Array.from({ length: 40 }, (_, i) => {
    const isFound = i % 2 === 0;
    const isStored = i % 4 === 0;
    const isResolved = i % 8 === 7;
    const status = isResolved
      ? "resolved"
      : isStored
      ? "stored_at_security"
      : "active";

    return {
      userId: i % 2 === 0 ? penemu.id : mahasiswa.id,
      title: `${BENCH_TAG} ${
        i % 3 === 0 ? "Dompet Kulit Hitam" : i % 3 === 1 ? "KTM & Kunci Motor" : "Charger Laptop USB-C"
      } #${i + 1}`,
      description: `Laporan pengujian beban sistem nomor ${i + 1} di lingkungan kampus.`,
      category: CATEGORIES[i % CATEGORIES.length],
      type: isFound ? ("found" as const) : ("lost" as const),
      location: LOCATIONS[i % LOCATIONS.length],
      contactInfo: "081299990000",
      status: status as "active" | "stored_at_security" | "resolved",
      securityPostId: isStored || isResolved ? firstPostId : null,
      storageLockerNumber: isStored ? `L-BENCH-${(i % 10) + 1}` : null,
      securityReceivedAt: isStored ? new Date() : null,
      securityReceivedBy: isStored ? satpam.id : null,
    };
  });

  const insertedItems = await db.insert(items).values(benchItemsData).returning();

  // Create 15 chat rooms involving bench.mahasiswa & bench.penemu so GET /api/chat/rooms triggers N+1 queries clearly
  const roomTargets = insertedItems.slice(0, 15);
  const insertedRooms = await db
    .insert(chatRooms)
    .values(
      roomTargets.map((item) => ({
        itemId: item.id,
        inquirerId: item.userId === penemu.id ? mahasiswa.id : penemu.id,
        ownerId: item.userId,
      }))
    )
    .returning();

  const messagesToInsert = insertedRooms.flatMap((room, idx) => [
    {
      roomId: room.id,
      senderId: room.inquirerId,
      message: `Halo, apakah barang pada room benchmark #${idx + 1} masih tersedia?`,
      isSystemMessage: false,
      isRead: true,
    },
    {
      roomId: room.id,
      senderId: room.ownerId,
      message: `Masih ada kak, silakan konfirmasi ciri-ciri barangnya (${idx + 1}).`,
      isSystemMessage: false,
      isRead: false,
    },
  ]);

  await db.insert(chatMessages).values(messagesToInsert);

  console.log(
    `[Bench Seed] Berhasil membuat ${insertedUsers.length} user, ${insertedItems.length} item, ${insertedRooms.length} chat room, ${messagesToInsert.length} pesan.`
  );
  console.log(`[Bench Seed] Sample item ID: ${insertedItems[0]?.id}`);
}

const isCleanup = process.argv.includes("--cleanup");
(isCleanup ? cleanup() : seed())
  .then(async () => {
    await client.end();
  })
  .catch(async (err) => {
    console.error("[Bench Seed Error]:", err);
    await client.end();
    process.exit(1);
  });
