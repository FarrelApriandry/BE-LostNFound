import http from "k6/http";
import { check, sleep } from "k6";
import { Trend, Counter } from "k6/metrics";
import { textSummary } from "https://jslib.k6.io/k6-summary/0.0.4/index.js";

const BASE_URL = __ENV.BASE_URL || "http://127.0.0.1:5000";
const SUMMARY_PATH = __ENV.SUMMARY_PATH || "benchmarks/results/k6-local-summary.json";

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
    local_load: {
      executor: "constant-vus",
      vus: 10,
      duration: "30s",
    },
  },
  thresholds: {
    http_req_failed: ["rate<0.01"],
  },
};

export function setup() {
  const loginHeaders = {
    "Content-Type": "application/json",
    "X-Forwarded-For": "10.99.0.1",
  };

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
    {
      headers: {
        "Content-Type": "application/json",
        "X-Forwarded-For": "10.99.0.2",
      },
    }
  );

  const itemsRes = http.get(`${BASE_URL}/api/items?page=1&limit=5`, {
    headers: { "X-Forwarded-For": "10.99.0.3" },
  });

  const userToken = userLogin.json("data.token");
  const adminToken = adminLogin.json("data.token");
  const sampleItems = itemsRes.json("data");
  const sampleItemId = Array.isArray(sampleItems) && sampleItems.length > 0 ? sampleItems[0].id : "";

  if (!userToken || !adminToken || !sampleItemId) {
    throw new Error(
      `Setup gagal: userToken=${Boolean(userToken)}, adminToken=${Boolean(adminToken)}, sampleItemId=${sampleItemId}`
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

export default function (data) {
  const simIp = `10.20.${__VU}.${(__ITER % 200) + 1}`;
  const baseHeaders = {
    "X-Forwarded-For": simIp,
    "Accept-Encoding": "gzip, br",
  };
  const userHeaders = {
    ...baseHeaders,
    Authorization: `Bearer ${data.userToken}`,
  };
  const adminHeaders = {
    ...baseHeaders,
    Authorization: `Bearer ${data.adminToken}`,
  };

  const resHealth = http.get(`${BASE_URL}/health`, { headers: baseHeaders });
  recordCheck(resHealth, "health", epHealth);

  const resItems = http.get(
    `${BASE_URL}/api/items?page=1&limit=20&search=Dompet`,
    { headers: baseHeaders }
  );
  recordCheck(resItems, "items_list", epItemsList);

  const resDetail = http.get(`${BASE_URL}/api/items/${data.sampleItemId}`, {
    headers: baseHeaders,
  });
  recordCheck(resDetail, "items_detail", epItemsDetail);

  const resPosts = http.get(`${BASE_URL}/api/security/posts`, {
    headers: baseHeaders,
  });
  recordCheck(resPosts, "security_posts", epSecurityPosts);

  const resRooms = http.get(`${BASE_URL}/api/chat/rooms`, {
    headers: userHeaders,
  });
  recordCheck(resRooms, "chat_rooms", epChatRooms);

  const resMetrics = http.get(`${BASE_URL}/api/admin/metrics`, {
    headers: adminHeaders,
  });
  recordCheck(resMetrics, "admin_metrics", epAdminMetrics);

  const resHotspots = http.get(`${BASE_URL}/api/admin/hotspots?limit=5`, {
    headers: adminHeaders,
  });
  recordCheck(resHotspots, "admin_hotspots", epAdminHotspots);

  sleep(0.1);
}

export function handleSummary(data) {
  return {
    stdout: textSummary(data, { indent: "  ", enableColors: false }),
    [SUMMARY_PATH]: JSON.stringify(data, null, 2),
  };
}
