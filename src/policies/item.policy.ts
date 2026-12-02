import type { Item } from "../db/schema";
import { isSecurityAdmin } from "../middlewares/auth.middleware";
import { AppError } from "../utils/response";

/**
 * Object-level authorization policies for Item reports (OWASP API1: BOLA).
 */
export const itemPolicy = {
  assertCanUpdate(
    item: Pick<Item, "userId" | "status">,
    actorId: string,
    actorRole: string
  ) {
    if (item.userId !== actorId && !isSecurityAdmin(actorRole)) {
      throw new AppError(
        403,
        "Forbidden: Anda hanya dapat mengubah laporan milik Anda sendiri."
      );
    }
    if (item.status !== "active" && !isSecurityAdmin(actorRole)) {
      throw new AppError(
        409,
        "Laporan yang sudah diterima Pos Satpam atau selesai tidak dapat diubah."
      );
    }
  },

  assertCanCancel(
    item: Pick<Item, "userId" | "status">,
    actorId: string,
    actorRole: string
  ) {
    if (item.userId !== actorId && !isSecurityAdmin(actorRole)) {
      throw new AppError(
        403,
        "Forbidden: Anda hanya dapat membatalkan laporan milik Anda sendiri."
      );
    }
    if (item.status !== "active") {
      throw new AppError(
        409,
        `Laporan dengan status '${item.status}' tidak dapat dibatalkan.`
      );
    }
  },
};
