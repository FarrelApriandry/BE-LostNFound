import { z } from "zod";
import { ITEM_TYPES } from "../../db/schema";

export const hotspotsQuerySchema = z.object({
  type: z.enum(ITEM_TYPES).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});

export type HotspotsQuery = z.infer<typeof hotspotsQuerySchema>;
