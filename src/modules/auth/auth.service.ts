import { eq, lt } from "drizzle-orm";
import { db } from "../../db";
import {
  profiles,
  revokedTokens,
  type Profile,
  type UserRole,
  type UserType,
} from "../../db/schema";
import { AppError } from "../../utils/response";
import { markTokenRevoked } from "../../middlewares/auth.middleware";
import type { RegisterInput, LoginInput, UpdateProfileInput } from "./auth.schema";

export interface PublicProfile {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  userType: UserType;
  identityNumber: string;
  facultyOrUnit: string | null;
  phoneNumber: string | null;
  avatarUrl: string | null;
  createdAt: Date;
  updatedAt: Date;
}

function toPublicProfile(profile: Profile): PublicProfile {
  return {
    id: profile.id,
    email: profile.email,
    fullName: profile.fullName,
    role: profile.role as UserRole,
    userType: profile.userType as UserType,
    identityNumber: profile.identityNumber,
    facultyOrUnit: profile.facultyOrUnit,
    phoneNumber: profile.phoneNumber,
    avatarUrl: profile.avatarUrl,
    createdAt: profile.createdAt,
    updatedAt: profile.updatedAt,
  };
}

export const authService = {
  /**
   * Registers a new campus user account with default role `'user'` (FR-AUTH-01).
   */
  async register(input: RegisterInput): Promise<PublicProfile> {
    const normalizedEmail = input.email.toLowerCase();

    const [existing] = await db
      .select({ id: profiles.id })
      .from(profiles)
      .where(eq(profiles.email, normalizedEmail))
      .limit(1);

    if (existing) {
      throw new AppError(409, "Email sudah terdaftar. Silakan gunakan email lain.");
    }

    const passwordHash = await Bun.password.hash(input.password, {
      algorithm: "argon2id",
    });

    const [created] = await db
      .insert(profiles)
      .values({
        email: normalizedEmail,
        passwordHash,
        fullName: input.fullName,
        role: "user",
        userType: input.userType,
        identityNumber: input.identityNumber,
        facultyOrUnit: input.facultyOrUnit || null,
        phoneNumber: input.phoneNumber || null,
      })
      .returning();

    return toPublicProfile(created);
  },

  /**
   * Authenticates email and password credentials (FR-AUTH-02).
   */
  async login(input: LoginInput): Promise<PublicProfile> {
    const normalizedEmail = input.email.toLowerCase();

    const [profile] = await db
      .select()
      .from(profiles)
      .where(eq(profiles.email, normalizedEmail))
      .limit(1);

    if (!profile) {
      throw new AppError(401, "Email atau kata sandi tidak sesuai.");
    }

    const isValid = await Bun.password.verify(input.password, profile.passwordHash);
    if (!isValid) {
      throw new AppError(401, "Email atau kata sandi tidak sesuai.");
    }

    return toPublicProfile(profile);
  },

  /**
   * Retrieves the authenticated user's profile.
   */
  async getProfileById(userId: string): Promise<PublicProfile> {
    const [profile] = await db
      .select()
      .from(profiles)
      .where(eq(profiles.id, userId))
      .limit(1);

    if (!profile) {
      throw new AppError(404, "Profil pengguna tidak ditemukan.");
    }

    return toPublicProfile(profile);
  },

  /**
   * Updates editable fields on the authenticated user's profile.
   */
  async updateProfile(userId: string, input: UpdateProfileInput): Promise<PublicProfile> {
    const updatePayload: Partial<typeof profiles.$inferInsert> = {
      updatedAt: new Date(),
    };

    if (input.fullName !== undefined) updatePayload.fullName = input.fullName;
    if (input.facultyOrUnit !== undefined) updatePayload.facultyOrUnit = input.facultyOrUnit;
    if (input.phoneNumber !== undefined) updatePayload.phoneNumber = input.phoneNumber;
    if (input.avatarUrl !== undefined) updatePayload.avatarUrl = input.avatarUrl;

    const [updated] = await db
      .update(profiles)
      .set(updatePayload)
      .where(eq(profiles.id, userId))
      .returning();

    if (!updated) {
      throw new AppError(404, "Profil pengguna tidak ditemukan.");
    }

    return toPublicProfile(updated);
  },

  /**
   * Revokes a JWT token ID (jti) on logout so it can no longer be used.
   */
  async revokeToken(userId: string, jti?: string, expSeconds?: number): Promise<void> {
    if (!jti) return;

    const expiresAt = expSeconds
      ? new Date(expSeconds * 1000)
      : new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    await db
      .insert(revokedTokens)
      .values({
        jti,
        userId,
        expiresAt,
      })
      .onConflictDoNothing({ target: revokedTokens.jti });

    markTokenRevoked(jti);

    // Prune already-expired revocation rows opportunistically
    await db
      .delete(revokedTokens)
      .where(lt(revokedTokens.expiresAt, new Date()));
  },
};
