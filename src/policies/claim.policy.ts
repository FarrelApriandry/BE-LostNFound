import { isSecurityAdmin } from "../middlewares/auth.middleware";
import { AppError } from "../utils/response";

/**
 * Object-level authorization policies for BAST Claim Validations (OWASP API1: BOLA).
 */
export const claimPolicy = {
  assertCanView(params: {
    itemOwnerId: string;
    claimantIdentityNumber: string;
    actorId: string;
    actorRole: string;
    actorIdentityNumber?: string;
  }) {
    const isAdmin = isSecurityAdmin(params.actorRole);
    const isItemOwner = params.itemOwnerId === params.actorId;
    const isClaimant =
      Boolean(params.actorIdentityNumber) &&
      params.claimantIdentityNumber === params.actorIdentityNumber;

    if (!isAdmin && !isItemOwner && !isClaimant) {
      throw new AppError(
        403,
        "Forbidden: Anda tidak memiliki akses ke dokumen BAST ini."
      );
    }
  },
};
