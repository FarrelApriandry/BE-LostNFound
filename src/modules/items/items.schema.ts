import { z } from "zod";
import { ITEM_STATUSES, ITEM_TYPES } from "../../db/schema";
import { ALLOWED_IMAGE_MIME_TYPES, MAX_UPLOAD_BYTES } from "../../utils/storage";

export const createItemSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, "Judul barang minimal 3 karakter.")
    .max(255, "Judul barang maksimal 255 karakter."),
  description: z
    .string()
    .trim()
    .max(2000, "Deskripsi maksimal 2000 karakter.")
    .default(""),
  category: z
    .string()
    .trim()
    .min(2, "Kategori minimal 2 karakter.")
    .max(100)
    .default("Lainnya"),
  type: z.enum(ITEM_TYPES, {
    errorMap: () => ({ message: "Tipe laporan harus 'lost' atau 'found'." }),
  }),
  location: z
    .string()
    .trim()
    .min(2, "Lokasi kejadian minimal 2 karakter.")
    .max(255, "Lokasi kejadian maksimal 255 karakter."),
  imageUrl: z
    .string()
    .trim()
    .url("Format URL foto tidak valid.")
    .max(2000)
    .optional(),
  contactInfo: z
    .string()
    .trim()
    .max(255, "Info kontak maksimal 255 karakter.")
    .optional(),
});

export const updateItemSchema = z.object({
  title: z.string().trim().min(3).max(255).optional(),
  description: z.string().trim().max(2000).optional(),
  category: z.string().trim().min(2).max(100).optional(),
  location: z.string().trim().min(2).max(255).optional(),
  imageUrl: z.string().trim().url().max(2000).nullable().optional(),
  contactInfo: z.string().trim().max(255).nullable().optional(),
});

export const listItemsQuerySchema = z.object({
  type: z.enum(ITEM_TYPES).optional(),
  status: z.enum(ITEM_STATUSES).optional(),
  category: z.string().trim().optional(),
  location: z.string().trim().optional(),
  securityPostId: z.string().uuid().optional(),
  search: z.string().trim().max(150).optional(),
  dateFrom: z.string().datetime().optional(),
  dateTo: z.string().datetime().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export const itemPresignedUploadSchema = z.object({
  fileName: z.string().trim().min(1, "Nama file wajib diisi.").max(255),
  contentType: z.enum(ALLOWED_IMAGE_MIME_TYPES, {
    errorMap: () => ({
      message: "Tipe file harus berupa image/jpeg, image/png, atau image/webp.",
    }),
  }),
  fileSize: z.number().int().positive().max(MAX_UPLOAD_BYTES).optional(),
});

export type CreateItemInput = z.infer<typeof createItemSchema>;
export type UpdateItemInput = z.infer<typeof updateItemSchema>;
export type ListItemsQuery = z.infer<typeof listItemsQuerySchema>;
