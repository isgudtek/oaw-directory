// Anonymous OAW directory ping relay.
// Accepts POST /ping with { target_url, latency_ms, status }, strips all other
// fields, rate-limits per client IP, and forwards a repository_dispatch event
// to the oaw-directory repository. No prompts, chat history, or secrets pass.

const MAX_BODY_BYTES = 512;
const RATE_LIMIT_WINDOW_MS = 2000;
const RATE_LIMIT_MAX = 1;
const recentByClient = new Map();

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Access-Control-Max-Age": "86400",
};

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...CORS_HEADERS,
    },
  });
}

function rateLimited(request) {
  const client = request.headers.get("CF-Connecting-IP") || "unknown";
  const now = Date.now();
  const recent = recentByClient.get(client) || [];
  const kept = recent.filter((stamp) => now - stamp < RATE_LIMIT_WINDOW_MS);
  if (kept.length >= RATE_LIMIT_MAX) {
    recentByClient.set(client, kept);
    return true;
  }
  kept.push(now);
  recentByClient.set(client, kept);
  if (recentByClient.size > 5000) {
    for (const [key, stamps] of recentByClient) {
      if (!stamps.some((stamp) => now - stamp < RATE_LIMIT_WINDOW_MS)) recentByClient.delete(key);
    }
  }
  return false;
}

function sanitize(payload) {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) return null;
  let target;
  try {
    target = new URL(String(payload.target_url || ""));
  } catch {
    return null;
  }
  if (target.protocol !== "https:") return null;
  target.hash = "";
  const latency = Number(payload.latency_ms);
  if (!Number.isFinite(latency) || latency < 0 || latency > 600000) return null;
  const status = payload.status === "error" ? "error" : payload.status === "ok" ? "ok" : null;
  if (!status) return null;
  const href = target.href;
  return {
    target_url: href.endsWith("/") ? href : `${href}/`,
    latency_ms: Math.round(latency),
    status,
  };
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }
    if (url.pathname === "/health" && request.method === "GET") {
      return json({ ok: true, service: "oaw-ping-relay" });
    }
    if (url.pathname !== "/ping" || request.method !== "POST") {
      return json({ ok: false, reason: "Use POST /ping." }, 405);
    }
    if (rateLimited(request)) {
      return json({ ok: false, reason: "Rate limited. Retry shortly." }, 429);
    }
    const declaredLength = Number(request.headers.get("content-length") || 0);
    if (declaredLength > MAX_BODY_BYTES) {
      return json({ ok: false, reason: "Payload too large." }, 413);
    }
    const raw = await request.text();
    if (new TextEncoder().encode(raw).byteLength > MAX_BODY_BYTES) {
      return json({ ok: false, reason: "Payload too large." }, 413);
    }
    let payload;
    try {
      payload = JSON.parse(raw);
    } catch {
      return json({ ok: false, reason: "Body must be JSON." }, 400);
    }
    const clean = sanitize(payload);
    if (!clean) {
      return json({ ok: false, reason: "Send https target_url, latency_ms, and status ok|error." }, 400);
    }
    if (!env.GITHUB_PAT) {
      return json({ ok: false, reason: "Relay is not configured." }, 503);
    }
    const repo = env.GITHUB_REPO || "isgudtek/oaw-directory";
    const dispatch = await fetch(`https://api.github.com/repos/${repo}/dispatches`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.GITHUB_PAT}`,
        Accept: "application/vnd.github+json",
        "Content-Type": "application/json",
        "User-Agent": "oaw-ping-relay",
        "X-GitHub-Api-Version": "2022-11-28",
      },
      body: JSON.stringify({
        event_type: "agent_ping",
        client_payload: clean,
      }),
    });
    if (!dispatch.ok) {
      const detail = await dispatch.text();
      console.error(`repository_dispatch failed: ${dispatch.status} ${detail.slice(0, 200)}`);
      return json({ ok: false, reason: "Could not forward ping." }, 502);
    }
    return json({ ok: true, accepted: clean }, 202);
  },
};
