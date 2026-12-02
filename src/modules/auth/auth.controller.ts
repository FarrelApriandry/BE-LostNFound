import crypto from "node:crypto";
import { Elysia } from "elysia";
import { authPlugin } from "../../middlewares/auth.middleware";
import { createRateLimiter } from "../../middlewares/rate-limit.middleware";
import { apiSuccess } from "../../utils/response";
import { parseOrThrow } from "../../utils/validation";
import { loginSchema, registerSchema, updateProfileSchema } from "./auth.schema";
import { authService } from "./auth.service";

const authRateLimiter = createRateLimiter({
  windowMs: 60_000,
  max: 5,
  keyPrefix: "auth-strict",
  message: "Terlalu banyak percobaan login/registrasi. Coba lagi dalam 1 menit.",
});

export const authController = new Elysia({ prefix: "/auth" })
  .use(authPlugin)
  .group("", (strict) =>
    strict
      .use(authRateLimiter)
      .post(
        "/register",
        async ({ body, jwt, set }) => {
          const input = parseOrThrow(registerSchema, body);
          const user = await authService.register(input);

          const token = await jwt.sign({
            jti: crypto.randomUUID(),
            id: user.id,
            email: user.email,
            role: user.role,
            userType: user.userType,
            fullName: user.fullName,
            identityNumber: user.identityNumber,
          });

          set.status = 201;
          return apiSuccess({ token, user }, "Registrasi akun berhasil.");
        },
        {
          detail: {
            tags: ["Auth"],
            summary: "Registrasi akun civitas akademika",
            description:
              "Mendaftarkan akun baru (mahasiswa/tendik/dosen/umum) dengan role default 'user' dan mengembalikan JWT Bearer token.",
          },
        }
      )
      .post(
        "/login",
        async ({ body, jwt }) => {
          const input = parseOrThrow(loginSchema, body);
          const user = await authService.login(input);

          const token = await jwt.sign({
            jti: crypto.randomUUID(),
            id: user.id,
            email: user.email,
            role: user.role,
            userType: user.userType,
            fullName: user.fullName,
            identityNumber: user.identityNumber,
          });

          return apiSuccess({ token, user }, "Login berhasil.");
        },
        {
          detail: {
            tags: ["Auth"],
            summary: "Login akun pengguna & petugas satpam",
            description:
              "Memverifikasi email dan kata sandi, lalu mengembalikan JWT Bearer token serta profil pengguna.",
          },
        }
      )
  )
  .post(
    "/logout",
    async ({ user }) => {
      await authService.revokeToken(user!.id, user!.jti, user!.exp);
      return apiSuccess(
        { loggedOut: true },
        "Logout berhasil. Token sesi telah dicabut."
      );
    },
    {
      isAuth: true,
      detail: {
        tags: ["Auth"],
        summary: "Logout dan cabut token JWT aktif",
        security: [{ bearerAuth: [] }],
      },
    }
  )
  .get(
    "/me",
    async ({ user }) => {
      const profile = await authService.getProfileById(user!.id);
      return apiSuccess(profile);
    },
    {
      isAuth: true,
      detail: {
        tags: ["Auth"],
        summary: "Ambil profil pengguna aktif",
        security: [{ bearerAuth: [] }],
      },
    }
  )
  .patch(
    "/me",
    async ({ body, user }) => {
      const input = parseOrThrow(updateProfileSchema, body);
      const updated = await authService.updateProfile(user!.id, input);
      return apiSuccess(updated, "Profil berhasil diperbarui.");
    },
    {
      isAuth: true,
      detail: {
        tags: ["Auth"],
        summary: "Perbarui profil pengguna aktif",
        security: [{ bearerAuth: [] }],
      },
    }
  );
