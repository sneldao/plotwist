import { createClient } from "jsr:@supabase/supabase-js@2";

/**
 * Masky pilot proxy (demo surfaces only — see docs/UX-RESEARCH.md).
 *
 * Keeps MASKY_API_KEY server-side. Actions:
 * - session: create a private conversation with the configured pilot
 *   avatar; returns the tokenized liveUrl (a capability secret — callers
 *   must keep it in memory only, never persist or broadcast it).
 * - turn: inject a verbatim `speak` turn (<=500 chars). Audio lands in
 *   ~4s, video ~24s (measured 13 Dec); the live viewer plays chunks as
 *   they render.
 * - status: poll a conversation by share slug for the latest turn's
 *   audio/video readiness.
 *
 * Auth: caller's Supabase session (anon or signed-in) validated the same
 * way as the showrunner function. Pilot only — not wired into room state.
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

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (request.method !== "POST") return jsonResponse({ error: "Method not allowed" }, 405);

  const authorization = request.headers.get("Authorization");
  if (!authorization?.startsWith("Bearer ")) return jsonResponse({ error: "Missing Authorization" }, 401);

  let body: { action?: unknown; conversationId?: unknown; text?: unknown; shareSlug?: unknown };
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: "Bad JSON" }, 400);
  }
  const action = typeof body.action === "string" ? body.action : "";
  if (!["session", "turn", "status"].includes(action)) {
    return jsonResponse({ error: "Unknown action" }, 400);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const maskyKey = Deno.env.get("MASKY_API_KEY");
  const avatarId = Deno.env.get("MASKY_AVATAR_ID");
  const avatarOwner = Deno.env.get("MASKY_AVATAR_OWNER");
  if (!supabaseUrl || !supabaseAnonKey || !maskyKey || !avatarId || !avatarOwner) {
    return jsonResponse({ error: "Masky pilot is not configured" }, 503);
  }

  const authClient = createClient(supabaseUrl, supabaseAnonKey, { auth: { persistSession: false } });
  const { data: authData, error: authError } = await authClient.auth.getUser(
    authorization.slice("Bearer ".length),
  );
  if (authError || !authData.user) return jsonResponse({ error: "Invalid session" }, 401);

  const maskyHeaders = {
    authorization: `Bearer ${maskyKey}`,
    "content-type": "application/json",
  };

  try {
    if (action === "session") {
      const upstream = await fetch("https://masky.ai/api/conversations", {
        method: "POST",
        headers: maskyHeaders,
        body: JSON.stringify({ avatarOwnerUserId: avatarOwner, avatarId }),
      });
      const payload = await upstream.json().catch(() => ({}));
      if (!upstream.ok) {
        return jsonResponse(
          { error: payload.error ?? payload.message ?? `Masky session failed (${upstream.status})` },
          upstream.status === 402 ? 402 : 502,
        );
      }
      return jsonResponse({
        conversationId: payload.conversationId,
        shareSlug: payload.shareSlug,
        liveUrl: payload.liveUrl,
      });
    }

    if (action === "turn") {
      const conversationId = typeof body.conversationId === "string" ? body.conversationId : "";
      const text = typeof body.text === "string" ? body.text.trim() : "";
      if (!conversationId || text.length < 3 || text.length > 500) {
        return jsonResponse({ error: "turn needs conversationId and 3-500 chars of text" }, 400);
      }
      const upstream = await fetch(`https://masky.ai/api/conversations/${encodeURIComponent(conversationId)}/turn`, {
        method: "POST",
        headers: maskyHeaders,
        body: JSON.stringify({ userText: text, output: "video", mode: "speak" }),
      });
      const payload = await upstream.json().catch(() => ({}));
      if (!upstream.ok) {
        return jsonResponse(
          { error: payload.error ?? payload.message ?? `Masky turn failed (${upstream.status})` },
          upstream.status === 402 ? 402 : 502,
        );
      }
      return jsonResponse({
        turnId: payload.turn?.id ?? null,
        status: payload.turn?.status ?? "pending",
        creditCost: payload.turn?.creditCost ?? null,
      });
    }

    const shareSlug = typeof body.shareSlug === "string" ? body.shareSlug : "";
    if (!shareSlug) return jsonResponse({ error: "status needs shareSlug" }, 400);
    const upstream = await fetch(
      `https://masky.ai/api/conversations/by-slug/${encodeURIComponent(shareSlug)}`,
      { headers: maskyHeaders },
    );
    const payload = await upstream.json().catch(() => ({}));
    if (!upstream.ok) {
      return jsonResponse(
        { error: payload.error ?? payload.message ?? `Masky status failed (${upstream.status})` },
        502,
      );
    }
    const turns = Array.isArray(payload.turns) ? payload.turns : [];
    const latest = turns.at(-1) ?? null;
    return jsonResponse({
      turnCount: turns.length,
      latestStatus: latest?.status ?? null,
      audioReady: Boolean(latest?.audioUrl),
      videoReady: Boolean(latest?.videoUrl),
      creditCost: latest?.creditCost ?? null,
    });
  } catch (error) {
    return jsonResponse({ error: error instanceof Error ? error.message : "Masky pilot error" }, 502);
  }
});
