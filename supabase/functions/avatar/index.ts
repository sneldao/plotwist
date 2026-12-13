import { createClient } from "jsr:@supabase/supabase-js@2";

/**
 * Avatar provider router (promotion of the Masky pilot — see
 * docs/UX-RESEARCH.md). Providers, in preference order per request:
 *
 * 1. masky  — live conversational avatar; private tokenized liveUrl embed.
 *             Measured 13 Dec: audio ~4s, video ~24s, ~0.19 cr/turn.
 * 2. tavus  — conversational avatar via Daily embed (conversation_url).
 *             Requires TAVUS_API_KEY + TAVUS_PERSONA_ID secrets; without
 *             them this adapter reports `not_configured` and the client
 *             falls through to the local puppet.
 * 3. local  — client-only SVG puppet + speechSynthesis; no server cost,
 *             no credits. Handled entirely in the browser booth.
 *
 * Auth: caller's Supabase session (same gate as showrunner). All provider
 * keys stay server-side. Live URLs are capability secrets: returned only
 * to the authenticated caller, kept in memory by the client, never
 * persisted into room state.
 */

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, content-type, x-client-info, apikey",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function jsonResponse(payload: unknown, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { ...cors, "content-type": "application/json" },
  });
}

type Provider = "masky" | "tavus";

async function maskyCall(path: string, init: RequestInit = {}) {
  const key = Deno.env.get("MASKY_API_KEY");
  if (!key) throw Object.assign(new Error("Masky is not configured"), { code: "not_configured" });
  const response = await fetch(`https://masky.ai/api${path}`, {
    ...init,
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json", ...(init.headers ?? {}) },
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = payload.error ?? payload.message ?? `Masky failed (${response.status})`;
    throw Object.assign(new Error(message), { status: response.status });
  }
  return payload;
}

async function tavusCall(path: string, init: RequestInit = {}) {
  const key = Deno.env.get("TAVUS_API_KEY");
  if (!key) throw Object.assign(new Error("Tavus is not configured"), { code: "not_configured" });
  const response = await fetch(`https://tavusapi.com/v2${path}`, {
    ...init,
    headers: { "x-api-key": key, "content-type": "application/json", ...(init.headers ?? {}) },
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = payload.message ?? payload.error ?? `Tavus failed (${response.status})`;
    throw Object.assign(new Error(message), { status: response.status });
  }
  return payload;
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (request.method !== "POST") return jsonResponse({ error: "Method not allowed" }, 405);

  const authorization = request.headers.get("Authorization");
  if (!authorization?.startsWith("Bearer ")) return jsonResponse({ error: "Missing Authorization" }, 401);

  let body: {
    action?: unknown;
    provider?: unknown;
    conversationId?: unknown;
    shareSlug?: unknown;
    text?: unknown;
  };
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: "Bad JSON" }, 400);
  }
  const action = typeof body.action === "string" ? body.action : "";
  const provider: Provider = body.provider === "tavus" ? "tavus" : "masky";
  if (!["session", "turn", "status", "end"].includes(action)) {
    return jsonResponse({ error: "Unknown action" }, 400);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY");
  if (!supabaseUrl || !supabaseAnonKey) return jsonResponse({ error: "Function configuration missing" }, 503);

  const authClient = createClient(supabaseUrl, supabaseAnonKey, { auth: { persistSession: false } });
  const { data: authData, error: authError } = await authClient.auth.getUser(
    authorization.slice("Bearer ".length),
  );
  if (authError || !authData.user) return jsonResponse({ error: "Invalid session" }, 401);

  const startedAt = Date.now();
  try {
    if (provider === "masky") {
      const avatarId = Deno.env.get("MASKY_AVATAR_ID");
      const avatarOwner = Deno.env.get("MASKY_AVATAR_OWNER");
      if (!Deno.env.get("MASKY_API_KEY") || !avatarId || !avatarOwner) {
        return jsonResponse({ error: "Masky is not configured", code: "not_configured" }, 503);
      }
      if (action === "session") {
        const payload = await maskyCall("/conversations", {
          method: "POST",
          body: JSON.stringify({ avatarOwnerUserId: avatarOwner, avatarId }),
        });
        return jsonResponse({
          provider,
          conversationId: payload.conversationId,
          shareSlug: payload.shareSlug,
          liveUrl: payload.liveUrl,
          latencyMs: Date.now() - startedAt,
        });
      }
      if (action === "turn") {
        const conversationId = typeof body.conversationId === "string" ? body.conversationId : "";
        const text = typeof body.text === "string" ? body.text.trim() : "";
        if (!conversationId || text.length < 3 || text.length > 500) {
          return jsonResponse({ error: "turn needs conversationId and 3-500 chars of text" }, 400);
        }
        const payload = await maskyCall(`/conversations/${encodeURIComponent(conversationId)}/turn`, {
          method: "POST",
          body: JSON.stringify({ userText: text, output: "video", mode: "speak" }),
        });
        return jsonResponse({
          provider,
          turnId: payload.turn?.id ?? null,
          status: payload.turn?.status ?? "pending",
          latencyMs: Date.now() - startedAt,
        });
      }
      if (action === "status") {
        const shareSlug = typeof body.shareSlug === "string" ? body.shareSlug : "";
        if (!shareSlug) return jsonResponse({ error: "status needs shareSlug" }, 400);
        const payload = await maskyCall(`/conversations/by-slug/${encodeURIComponent(shareSlug)}`);
        const turns = Array.isArray(payload.turns) ? payload.turns : [];
        const latest = turns.at(-1) ?? null;
        return jsonResponse({
          provider,
          turnCount: turns.length,
          latestStatus: latest?.status ?? null,
          audioReady: Boolean(latest?.audioUrl),
          videoReady: Boolean(latest?.videoUrl),
          creditCost: latest?.creditCost ?? null,
          latencyMs: Date.now() - startedAt,
        });
      }
      return jsonResponse({ provider, ended: true, latencyMs: Date.now() - startedAt });
    }

    // Tavus adapter (env-gated).
    if (!Deno.env.get("TAVUS_API_KEY")) {
      return jsonResponse({ error: "Tavus is not configured", code: "not_configured" }, 503);
    }
    if (action === "session") {
      const personaId = Deno.env.get("TAVUS_PERSONA_ID");
      const replicaId = Deno.env.get("TAVUS_REPLICA_ID");
      if (!personaId) return jsonResponse({ error: "Tavus persona is not configured", code: "not_configured" }, 503);
      const payload = await tavusCall("/conversations", {
        method: "POST",
        body: JSON.stringify({
          persona_id: personaId,
          ...(replicaId ? { replica_id: replicaId } : {}),
          properties: { participant_left_recording_enabled: false },
        }),
      });
      return jsonResponse({
        provider,
        conversationId: payload.conversation_id,
        shareSlug: payload.conversation_id,
        liveUrl: payload.conversation_url,
        latencyMs: Date.now() - startedAt,
      });
    }
    const conversationId = typeof body.conversationId === "string" ? body.conversationId : "";
    if (!conversationId) return jsonResponse({ error: "needs conversationId" }, 400);
    if (action === "turn") {
      const text = typeof body.text === "string" ? body.text.trim() : "";
      if (text.length < 3 || text.length > 500) {
        return jsonResponse({ error: "turn needs 3-500 chars of text" }, 400);
      }
      await tavusCall(`/conversations/${encodeURIComponent(conversationId)}/chat`, {
        method: "POST",
        body: JSON.stringify({
          message: { role: "user", content: `Say exactly this line in character, word for word: ${text}` },
        }),
      });
      return jsonResponse({ provider, status: "queued", latencyMs: Date.now() - startedAt });
    }
    if (action === "status") {
      const payload = await tavusCall(`/conversations/${encodeURIComponent(conversationId)}`);
      return jsonResponse({
        provider,
        latestStatus: payload.status ?? null,
        audioReady: payload.status === "active",
        videoReady: payload.status === "active",
        latencyMs: Date.now() - startedAt,
      });
    }
    await tavusCall(`/conversations/${encodeURIComponent(conversationId)}`, { method: "DELETE" }).catch(() => {});
    return jsonResponse({ provider, ended: true, latencyMs: Date.now() - startedAt });
  } catch (error) {
    const status = (error as { status?: number }).status;
    const message = error instanceof Error ? error.message : "Avatar provider error";
    return jsonResponse(
      { error: message, provider, latencyMs: Date.now() - startedAt },
      status === 402 ? 402 : status && status >= 400 && status < 500 ? status : 502,
    );
  }
});
