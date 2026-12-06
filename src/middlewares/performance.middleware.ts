import { Elysia } from "elysia";

const MIN_COMPRESS_BYTES = 512;

function resolveCacheControl(method: string, pathname: string): string | null {
  if (method !== "GET" && method !== "HEAD") return null;

  if (pathname === "/api/security/posts") {
    return "public, max-age=60, stale-while-revalidate=300";
  }
  if (pathname === "/api/items" || pathname.startsWith("/api/items/")) {
    return "public, max-age=5, stale-while-revalidate=30";
  }
  if (pathname === "/swagger" || pathname === "/swagger/json") {
    return "public, max-age=300, stale-while-revalidate=600";
  }
  return null;
}

function isCompressibleContentType(contentType: string): boolean {
  const normalized = contentType.toLowerCase();
  return (
    normalized.includes("application/json") ||
    normalized.includes("text/") ||
    normalized.includes("application/javascript") ||
    normalized.includes("application/xml")
  );
}

/**
 * Applies HTTP Cache-Control headers and gzip compression on eligible responses
 * when the client advertises gzip support via Accept-Encoding.
 */
export const performanceMiddleware = new Elysia({
  name: "performance-middleware",
}).mapResponse({ as: "global" }, ({ request, responseValue, set }) => {
  const url = new URL(request.url);
  const status = typeof set.status === "number" ? set.status : 200;

  if (status < 400) {
    const cacheHeader = resolveCacheControl(request.method, url.pathname);
    if (cacheHeader && !set.headers["cache-control"]) {
      set.headers["cache-control"] = cacheHeader;
    }
  }

  if (status === 204 || status === 304) {
    return;
  }

  const acceptEncoding = request.headers.get("accept-encoding") || "";
  if (!acceptEncoding.toLowerCase().includes("gzip")) {
    return;
  }

  let bodyBytes: Uint8Array<ArrayBuffer> | null = null;
  let contentType = String(set.headers["content-type"] || "");

  if (typeof responseValue === "string") {
    if (!contentType) {
      contentType = "text/plain; charset=utf-8";
    }
    bodyBytes = new TextEncoder().encode(responseValue) as Uint8Array<ArrayBuffer>;
  } else if (
    responseValue !== null &&
    responseValue !== undefined &&
    typeof responseValue === "object" &&
    !(responseValue instanceof Response) &&
    !(responseValue instanceof Uint8Array)
  ) {
    if (!contentType) {
      contentType = "application/json; charset=utf-8";
    }
    bodyBytes = new TextEncoder().encode(
      JSON.stringify(responseValue)
    ) as Uint8Array<ArrayBuffer>;
  } else {
    return;
  }

  if (
    bodyBytes.byteLength < MIN_COMPRESS_BYTES ||
    !isCompressibleContentType(contentType)
  ) {
    return;
  }

  const headers = new Headers();
  for (const [k, v] of Object.entries(set.headers)) {
    if (v !== undefined) {
      headers.set(k, String(v));
    }
  }
  headers.set("content-type", contentType);
  headers.set("content-encoding", "gzip");
  headers.set("vary", "Accept-Encoding");
  headers.delete("content-length");

  const compressed = Bun.gzipSync(bodyBytes) as Uint8Array<ArrayBuffer>;
  return new Response(compressed, {
    status,
    headers,
  });
});
