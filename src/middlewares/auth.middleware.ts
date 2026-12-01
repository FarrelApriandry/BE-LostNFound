import { Elysia } from "elysia";
import { jwt } from "@elysiajs/jwt";
import { apiError } from "../utils/response";
import type { UserRole, UserType } from "../db/schema";

export interface AuthUser {
  id: string;
  email: string;
  role: UserRole;
  userType: UserType;
  fullName: string;
  identityNumber: string;
}

const JWT_SECRET =
  process.env.JWT_SECRET || "default_super_secret_jwt_key_min_32_characters";
const JWT_EXPIRATION = process.env.JWT_EXPIRATION || "7d";

/**
 * Checks whether a role has Satpam/Admin privileges.
 */
export function isSecurityAdmin(role?: string | null): boolean {
  return role === "admin_satpam" || role === "superadmin";
}

/**
 * Elysia JWT authentication & RBAC guard plugin (SRS FR-AUTH-03).
 */
export const authPlugin = new Elysia({ name: "auth-plugin" })
  .use(
    jwt({
      name: "jwt",
      secret: JWT_SECRET,
      exp: JWT_EXPIRATION,
    })
  )
  .derive({ as: "scoped" }, async ({ jwt, headers }) => {
    const authHeader = headers["authorization"];
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return { user: null as AuthUser | null };
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      return { user: null as AuthUser | null };
    }

    const payload = (await jwt.verify(token)) as AuthUser | false;
    if (!payload || !payload.id) {
      return { user: null as AuthUser | null };
    }

    return {
      user: payload,
    };
  })
  .macro({
    isAuth(enabled: boolean) {
      if (!enabled) return;
      return {
        beforeHandle({ user, set }: { user?: AuthUser | null; set: any }) {
          if (!user) {
            set.status = 401;
            return apiError(
              "Unauthorized: Token otentikasi tidak valid atau telah kedaluwarsa."
            );
          }
        },
      };
    },
    roles(allowedRoles: UserRole[]) {
      return {
        beforeHandle({ user, set }: { user?: AuthUser | null; set: any }) {
          if (!user) {
            set.status = 401;
            return apiError(
              "Unauthorized: Token otentikasi tidak valid atau telah kedaluwarsa."
            );
          }
          if (!allowedRoles.includes(user.role)) {
            set.status = 403;
            return apiError(
              "Forbidden: Anda tidak memiliki hak akses untuk fitur ini."
            );
          }
        },
      };
    },
  });
