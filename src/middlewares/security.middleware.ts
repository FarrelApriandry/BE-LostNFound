import { Elysia } from "elysia";

/**
 * Applies defensive HTTP security headers on all responses.
 */
export const securityHeaders = new Elysia({ name: "security-headers" }).onAfterHandle(
  ({ set }) => {
    set.headers["x-content-type-options"] = "nosniff";
    set.headers["x-frame-options"] = "DENY";
    set.headers["referrer-policy"] = "strict-origin-when-cross-origin";
    set.headers["x-xss-protection"] = "0";
  }
);
