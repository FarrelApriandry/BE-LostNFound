import { z } from "zod";

export const PUBLIC_REGISTER_USER_TYPES = [
  "mahasiswa",
  "tendik",
  "dosen",
  "umum",
] as const;

export const registerSchema = z.object({
  email: z
    .string()
    .trim()
    .email("Format email tidak valid.")
    .max(255, "Email maksimal 255 karakter."),
  password: z
    .string()
    .min(6, "Kata sandi minimal 6 karakter.")
    .max(128, "Kata sandi maksimal 128 karakter."),
  fullName: z
    .string()
    .trim()
    .min(2, "Nama lengkap minimal 2 karakter.")
    .max(255, "Nama lengkap maksimal 255 karakter."),
  userType: z.enum(PUBLIC_REGISTER_USER_TYPES).default("mahasiswa"),
  identityNumber: z
    .string()
    .trim()
    .min(3, "Nomor identitas (NIM/NIP) minimal 3 karakter.")
    .max(100, "Nomor identitas maksimal 100 karakter."),
  facultyOrUnit: z
    .string()
    .trim()
    .max(150, "Fakultas atau unit kerja maksimal 150 karakter.")
    .optional(),
  phoneNumber: z
    .string()
    .trim()
    .max(50, "Nomor telepon maksimal 50 karakter.")
    .optional(),
});

export const loginSchema = z.object({
  email: z.string().trim().email("Format email tidak valid."),
  password: z.string().min(1, "Kata sandi tidak boleh kosong."),
});

export const updateProfileSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Nama lengkap minimal 2 karakter.")
    .max(255)
    .optional(),
  facultyOrUnit: z.string().trim().max(150).nullable().optional(),
  phoneNumber: z.string().trim().max(50).nullable().optional(),
  avatarUrl: z.string().trim().url("Format URL avatar tidak valid.").nullable().optional(),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
