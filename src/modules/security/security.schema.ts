import { z } from "zod";

export const securityIntakeSchema = z.object({
  securityPostId: z.string().uuid("ID Pos Satpam harus berupa UUID valid."),
  storageLockerNumber: z
    .string()
    .trim()
    .min(1, "Nomor loker/rak wajib diisi.")
    .max(100, "Nomor loker/rak maksimal 100 karakter."),
});

export const securityRelocateSchema = z.object({
  securityPostId: z
    .string()
    .uuid("ID Pos Satpam harus berupa UUID valid.")
    .optional(),
  storageLockerNumber: z
    .string()
    .trim()
    .min(1, "Nomor loker/rak minimal 1 karakter.")
    .max(100, "Nomor loker/rak maksimal 100 karakter."),
});

export const securityClaimStatusSchema = z.object({
  status: z.enum(["in_claim_process", "stored_at_security"], {
    errorMap: () => ({
      message: "Status hanya boleh 'in_claim_process' atau 'stored_at_security'.",
    }),
  }),
});

export type SecurityIntakeInput = z.infer<typeof securityIntakeSchema>;
export type SecurityRelocateInput = z.infer<typeof securityRelocateSchema>;
export type SecurityClaimStatusInput = z.infer<typeof securityClaimStatusSchema>;
