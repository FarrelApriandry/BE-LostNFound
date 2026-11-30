import { z } from "zod";

export const validateClaimSchema = z.object({
  itemId: z.string().uuid("Item ID harus berupa UUID valid."),
  securityPostId: z
    .string()
    .uuid("Security Post ID harus berupa UUID valid.")
    .optional(),
  claimantName: z
    .string()
    .trim()
    .min(2, "Nama penerima minimal 2 karakter.")
    .max(255),
  claimantIdentityNumber: z
    .string()
    .trim()
    .min(3, "Nomor identitas (NIM/NIP) minimal 3 karakter.")
    .max(100),
  claimantUserType: z
    .enum(["mahasiswa", "tendik", "dosen", "umum"])
    .default("mahasiswa"),
  claimantPhone: z
    .string()
    .trim()
    .min(6, "Nomor WhatsApp/telepon minimal 6 karakter.")
    .max(50),
  proofDescription: z
    .string()
    .trim()
    .min(5, "Rincian pembuktian kepemilikan wajib diisi (minimal 5 karakter).")
    .max(2000),
  claimantIdPhotoUrl: z.string().trim().max(2000).optional(),
  handoverPhotoUrl: z
    .string()
    .trim()
    .min(1, "URL foto dokumentasi serah terima wajib diisi.")
    .max(2000),
  officerNotes: z.string().trim().max(2000).optional(),
});

export const listClaimsQuerySchema = z.object({
  securityPostId: z.string().uuid().optional(),
  search: z.string().trim().max(150).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export type ValidateClaimInput = z.infer<typeof validateClaimSchema>;
export type ListClaimsQuery = z.infer<typeof listClaimsQuerySchema>;
