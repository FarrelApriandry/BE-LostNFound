import { db, client } from "./index";
import { profiles, securityPosts } from "./schema";

export const DEFAULT_SECURITY_POSTS = [
  {
    postName: "Pos 1 - Gerbang Utama Kampus",
    locationDescription: "Gedung jaga gerbang utama universitas",
    phoneExtension: "101",
    isActive: true,
  },
  {
    postName: "Pos 2 - Gedung Rektorat & Perpustakaan",
    locationDescription: "Lobby barat gedung pusat administrasi lantai 1",
    phoneExtension: "102",
    isActive: true,
  },
  {
    postName: "Pos 3 - Zona Fakultas Teknik & Sains",
    locationDescription: "Pos persimpangan Gedung Laboratorium Terpadu",
    phoneExtension: "103",
    isActive: true,
  },
  {
    postName: "Pos 4 - Gelanggang Olahraga & Parkir Timur",
    locationDescription: "Pintu masuk kawasan pusat olahraga",
    phoneExtension: "104",
    isActive: true,
  },
];

/**
 * Seeds official campus security posts (idempotent) and optional development accounts.
 */
export async function seedDatabase(options: { closeConnection?: boolean } = {}) {
  const { closeConnection = false } = options;

  console.log("[Seed] Menyinkronkan data master Pos Satpam Kampus...");
  for (const post of DEFAULT_SECURITY_POSTS) {
    await db
      .insert(securityPosts)
      .values(post)
      .onConflictDoNothing({ target: securityPosts.postName });
  }

  if (process.env.SEED_DEMO_USERS === "true") {
    console.log("[Seed] Menambahkan akun demo (development)...");
    const demoPassword = await Bun.password.hash("password123", {
      algorithm: "bcrypt",
      cost: 10,
    });

    const demoAccounts = [
      {
        email: "satpam@kampus.ac.id",
        passwordHash: demoPassword,
        fullName: "Budi Santoso (Satpam Pos 1)",
        role: "admin_satpam",
        userType: "satpam",
        identityNumber: "NRP-SATPAM-001",
        facultyOrUnit: "Unit Keamanan & Ketertiban Kampus",
        phoneNumber: "081234567801",
      },
      {
        email: "superadmin@kampus.ac.id",
        passwordHash: demoPassword,
        fullName: "Koordinator Keamanan Kampus",
        role: "superadmin",
        userType: "tendik",
        identityNumber: "NIP-198501012010121001",
        facultyOrUnit: "Biro Umum & Keamanan",
        phoneNumber: "081234567802",
      },
      {
        email: "mahasiswa@kampus.ac.id",
        passwordHash: demoPassword,
        fullName: "Andi Pratama",
        role: "user",
        userType: "mahasiswa",
        identityNumber: "2410506001",
        facultyOrUnit: "Fakultas Teknik",
        phoneNumber: "081234567803",
      },
    ];

    for (const acc of demoAccounts) {
      await db
        .insert(profiles)
        .values(acc)
        .onConflictDoNothing({ target: profiles.email });
    }
  }

  console.log("[Seed] Selesai.");
  if (closeConnection) {
    await client.end();
  }
}

if (import.meta.main) {
  seedDatabase({ closeConnection: true }).catch((err) => {
    console.error("[Seed Error]:", err);
    process.exit(1);
  });
}
