import { Elysia } from "elysia";
import { authPlugin } from "../../middlewares/auth.middleware";
import { createTaskSchema, updateTaskSchema } from "./tasks.schema";
import { db } from "../../db";
import { tasks } from "../../db/schema";
import { eq, and, desc } from "drizzle-orm";
import { apiSuccess, apiError } from "../../utils/response";

export const tasksController = new Elysia({ prefix: "/tasks" })
  .use(authPlugin)
  .get(
    "/",
    async ({ user }) => {
      const userTasks = await db
        .select()
        .from(tasks)
        .where(eq(tasks.userId, user!.id))
        .orderBy(desc(tasks.createdAt));

      return apiSuccess(userTasks);
    },
    { isAuth: true }
  )
  .post(
    "/",
    async ({ body, user, set }) => {
      const parseResult = createTaskSchema.safeParse(body);
      if (!parseResult.success) {
        set.status = 400;
        return apiError(
          "Validasi input gagal",
          parseResult.error.flatten().fieldErrors
        );
      }

      const { title, description } = parseResult.data;

      const [newTask] = await db
        .insert(tasks)
        .values({
          userId: user!.id,
          title,
          description: description || null,
        })
        .returning();

      set.status = 201;
      return apiSuccess(newTask, "Task berhasil dibuat");
    },
    { isAuth: true }
  )
  .get(
    "/:id",
    async ({ params: { id }, user, set }) => {
      const [task] = await db
        .select()
        .from(tasks)
        .where(and(eq(tasks.id, id), eq(tasks.userId, user!.id)))
        .limit(1);

      if (!task) {
        set.status = 404;
        return apiError("Task tidak ditemukan.");
      }

      return apiSuccess(task);
    },
    { isAuth: true }
  )
  .patch(
    "/:id",
    async ({ params: { id }, body, user, set }) => {
      const parseResult = updateTaskSchema.safeParse(body);
      if (!parseResult.success) {
        set.status = 400;
        return apiError(
          "Validasi input gagal",
          parseResult.error.flatten().fieldErrors
        );
      }

      const updateData: Record<string, any> = {
        updatedAt: new Date(),
      };
      if (parseResult.data.title !== undefined) updateData.title = parseResult.data.title;
      if (parseResult.data.description !== undefined) updateData.description = parseResult.data.description;
      if (parseResult.data.isCompleted !== undefined) updateData.isCompleted = parseResult.data.isCompleted;

      const [updatedTask] = await db
        .update(tasks)
        .set(updateData)
        .where(and(eq(tasks.id, id), eq(tasks.userId, user!.id)))
        .returning();

      if (!updatedTask) {
        set.status = 404;
        return apiError("Task tidak ditemukan.");
      }

      return apiSuccess(updatedTask, "Task berhasil diperbarui");
    },
    { isAuth: true }
  )
  .delete(
    "/:id",
    async ({ params: { id }, user, set }) => {
      const [deletedTask] = await db
        .delete(tasks)
        .where(and(eq(tasks.id, id), eq(tasks.userId, user!.id)))
        .returning();

      if (!deletedTask) {
        set.status = 404;
        return apiError("Task tidak ditemukan.");
      }

      return apiSuccess({ id: deletedTask.id }, "Task berhasil dihapus");
    },
    { isAuth: true }
  );
