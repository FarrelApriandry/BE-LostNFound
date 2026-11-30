import { Elysia } from "elysia";
import { jwt } from "@elysiajs/jwt";
import { apiError } from "../utils/response";

export interface AuthUser {
  id: string;
  email: string;
  role: string;
}

export const authPlugin = new Elysia({ name: "auth-plugin" })
  .use(
    jwt({
      name: "jwt",
      secret:
        process.env.JWT_SECRET || "default_super_secret_jwt_key_min_32_characters",
    })
  )
  .derive({ as: "scoped" }, async ({ jwt, headers, set }) => {
    const authHeader = headers["authorization"];
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return { user: null };
    }

    const token = authHeader.slice(7).trim();
    const payload = (await jwt.verify(token)) as AuthUser | false;

    if (!payload) {
      return { user: null };
    }

    return {
      user: payload,
    };
  })
  .macro(({ onBeforeHandle }) => ({
    isAuth(enabled: boolean) {
      if (!enabled) return;
      onBeforeHandle(({ user, set }: { user?: AuthUser | null; set: any }) => {
        if (!user) {
          set.status = 401;
          return apiError("Unauthorized: Token otentikasi tidak valid atau telah kedaluwarsa.");
        }
      });
    },
  }));
