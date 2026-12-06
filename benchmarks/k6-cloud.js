import http from "k6/http";
import { check } from "k6";
import { Trend, Counter } from "k6/metrics";
import { textSummary } from "https://jslib.k6.io/k6-summary/0.0.4/index.js";

const BASE_URL = __ENV.BASE_URL || "https://api-lnf.vercel.app";
const SUMMARY_PATH = __ENV.SUMMARY_PATH || "benchmarks/results/k6-cloud-summary.json";

const epHealth = new Trend("ep_health_ms", true);
const epItemsList = new Trend("ep_items_list_ms", true);
const epItemsDetail = new Trend("ep_items_detail_ms", true);
const epSecurityPosts = new Trend("ep_security_posts_ms", true);
const epChatRooms = new Trend("ep_chat_rooms_ms", true);
const epAdminMetrics = new Trend("ep_admin_metrics_ms", true);
const epAdminHotspots = new Trend("ep_admin_hotspots_ms", true);
const epErrors = new Counter("ep_non_200_count");

export const options = {
  scenarios: {
    // Tetap di bawah batas 60 req/menit/IP agar bebas HTTP 429 pada production Vercel
    api_endpoints: {
      executor: "constant-arrival-rate",
      rate: 48,
      timeUnit: "1m",
      duration: "75s",
      preAllocatedVUs: 4,
      maxVUs: 8,
      exec: "hitApiEndpoint",
    },
    // /health berada di luar grup /api rate limiter -> uji konkurensi Serverless + Neon DB
    health_concurrency: {
      executor: "constant-vus",
      vus: 4,
      duration: "20s",
      exec: "hitHealth",
    },
  },
  thresholds: {
    http_req_failed: ["rate<0.02"],
  },
};

export function setup() {
  const loginHeaders = { "Content-Type": "application/json" };

  const userLogin = http.post(
    `${BASE_URL}/api/auth/login`,
    JSON.stringify({
      email: "bench.mahasiswa@kampus.ac.id",
      password: "BenchPass123!",
    }),
    { headers: loginHeaders }
  );

  const adminLogin = http.post(
    `${BASE_URL}/api/auth/login`,
    JSON.stringify({
      email: "bench.satpam@kampus.ac.id",
      password: "BenchPass123!",
    }),
    { headers: loginHeaders }
  );

  const itemsRes = http.get(`${BASE_URL}/api/items?page=1&limit=5`);
  const userToken = userLogin.json("data.token");
  const adminToken = adminLogin.json("data.token");
  const sampleItems = itemsRes.json("data");
  const sampleItemId = Array.isArray(sampleItems) && sampleItems.length > 0 ? sampleItems[0].id : "";

  if (!userToken || !adminToken || !sampleItemId) {
    throw new Error(
      `Cloud setup gagal: userLogin=${userLogin.status}, adminLogin=${adminLogin.status}, sampleItemId=${sampleItemId}`
    );
  }

  return { userToken, adminToken, sampleItemId };
}

function recordCheck(res, label, trend) {
  trend.add(res.timings.duration);
  const ok = check(res, {
    [`${label} status 200`]: (r) => r.status === 200,
  });
  if (!ok) {
    epErrors.add(1);
  }
}

export function hitHealth() {
  const res = http.get(`${BASE_URL}/health`, {
    headers: { "Accept-Encoding": "gzip, br" },
  });
  recordCheck(res, "health", epHealth);
}

export function hitApiEndpoint(data) {
  const idx = __ITER % 6;
  const baseHeaders = { "Accept-Encoding": "gzip, br" };

  if (idx === 0) {
    const res = http.get(
      `${BASE_URL}/api/items?page=1&limit=20&search=Dompet`,
      { headers: baseHeaders }
    );
    recordCheck(res, "items_list", epItemsList);
  } else if (idx === 1) {
    const res = http.get(`${BASE_URL}/api/items/${data.sampleItemId}`, {
      headers: baseHeaders,
    });
    recordCheck(res, "items_detail", epItemsDetail);
  } else if (idx === 2) {
    const res = http.get(`${BASE_URL}/api/security/posts`, {
      headers: baseHeaders,
    });
    recordCheck(res, "security_posts", epSecurityPosts);
  } else if (idx === 3) {
    const res = http.get(`${BASE_URL}/api/chat/rooms`, {
      headers: { ...baseHeaders, Authorization: `Bearer ${data.userToken}` },
    });
    recordCheck(res, "chat_rooms", epChatRooms);
  } else if (idx === 4) {
    const res = http.get(`${BASE_URL}/api/admin/metrics`, {
      headers: { ...baseHeaders, Authorization: `Bearer ${data.adminToken}` },
    });
    recordCheck(res, "admin_metrics", epAdminMetrics);
  } else {
    const res = http.get(`${BASE_URL}/api/admin/hotspots?limit=5`, {
      headers: { ...baseHeaders, Authorization: `Bearer ${data.adminToken}` },
    });
    recordCheck(res, "admin_hotspots", epAdminHotspots);
  }
}

export function handleSummary(data) {
  return {
    stdout: textSummary(data, { indent: "  ", enableColors: false }),
    [SUMMARY_PATH]: JSON.stringify(data, null, 2),
  };
}
