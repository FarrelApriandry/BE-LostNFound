import { Elysia } from "elysia";
import { authPlugin } from "../../middlewares/auth.middleware";
import { registerSchema, loginSchema } from "./auth.schema";
import { db } from "../../db";
import { users } from "../../db/schema";
import { eq } from "drizzle-orm";
import { apiSuccess, apiError } from "../../utils/response";

export const authController = new Elysia({ prefix: "/auth" })
  .use(authPlugin)
  .post("/register", async ({ body, jwt, set }) => {
    const parseResult = registerSchema.safeParse(body);
    if (!parseResult.success) {
      set.status = 400;
      return apiError(
        "Validasi input gagal",
        parseResult.error.flatten().fieldErrors
      );
    }

    const { name, email, password } = parseResult.data;

    // Check if user already exists
    const existing = await db
      .select()
      .from(users)
      .where(eq(users.email, email.toLowerCase()))
      .limit(1);

    if (existing.length > 0) {
      set.status = 409;
      return apiError("Email sudah terdaftar. Silakan gunakan email lain.");
    }

    // Hash password with Bun native secure hasher
    const hashedPassword = await Bun.password.hash(password, {
      algorithm: "bcrypt",
      cost: 10,
    });

    const [newUser] = await db
      .insert(users)
      .values({
        name,
        email: email.toLowerCase(),
        password: hashedPassword,
      })
      .returning();

    const token = await jwt.sign({
      id: newUser.id,
      email: newUser.email,
      role: newUser.role,
    });

    set.status = 201;
    return apiSuccess(
      {
        token,
        user: {
          id: newUser.id,
          name: newUser.name,
          email: newUser.email,
          role: newUser.role,
        },
      },
      "Registrasi berhasil"
    );
  })
  .post("/login", async ({ body, jwt, set }) => {
    const parseResult = loginSchema.safeParse(body);
    if (!parseResult.success) {
      set.status = 400;
      return apiError(
        "Validasi input gagal",
        parseResult.error.flatten().fieldErrors
      );
    }

    const { email, password } = parseResult.data;

    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.email, email.toLowerCase()))
      .limit(1);

    if (!user) {
      set.status = 401;
      return apiError("Email atau password tidak sesuai.");
    }

    const isMatch = await Bun.password.verify(password, user.password);
    if (!isMatch) {
      set.status = 401;
      return apiError("Email atau password tidak sesuai.");
    }

    const token = await jwt.sign({
      id: user.id,
      email: user.email,
      role: user.role,
    });

    return apiSuccess(
      {
        token,
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
        },
      },
      "Login berhasil"
    );
  })
  .get(
    "/me",
    async ({ user, set }) => {
      if (!user) {
        set.status = 401;
        return apiError("Unauthorized");
      }

      const [dbUser] = await db
        .select({
          id: users.id,
          name: users.name,
          email: users.email,
          role: users.role,
          createdAt: users.createdAt,
        })
        .from(users)
        .where(eq(users.id, user.id))
        .limit(1);

      if (!dbUser) {
        set.status = 404;
        return apiError("Pengguna tidak ditemukan.");
      }

      return apiSuccess(dbUser);
    },
    { isAuth: true }
  );
