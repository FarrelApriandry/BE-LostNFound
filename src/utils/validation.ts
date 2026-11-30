import { z } from "zod";
import { AppError } from "./response";

/**
 * Validates input against a Zod schema and returns the parsed output (with defaults applied).
 * Throws AppError(400) if validation fails.
 */
export function parseOrThrow<TSchema extends z.ZodTypeAny>(
  schema: TSchema,
  input: unknown
): z.output<TSchema> {
  const result = schema.safeParse(input);
  if (!result.success) {
    throw new AppError(
      400,
      "Validasi input gagal.",
      result.error.flatten().fieldErrors
    );
  }
  return result.data;
}

export const uuidSchema = z.string().uuid("Format UUID tidak valid.");

/**
 * Validates a route UUID param and returns the parsed string.
 */
export function parseUuidParam(id: string, label = "ID"): string {
  const result = uuidSchema.safeParse(id);
  if (!result.success) {
    throw new AppError(400, `${label} harus berupa UUID yang valid.`);
  }
  return result.data;
}
