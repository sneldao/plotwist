import { createClient } from "jsr:@supabase/supabase-js@2";
import { SHOWRUNNER_CLOUD_SYSTEM_PROMPT, SHOWRUNNER_SYSTEM_PROMPT } from "./system-prompt.ts";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, content-type, x-client-info, apikey",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Expose-Headers": "x-showrunner-generation",
};

function inferenceConfig() {
  const nebiusKey = Deno.env.get("NEBIUS_API_KEY");
  if (nebiusKey) {
    const baseUrl = (Deno.env.get("NEBIUS_BASE_URL") ?? "https://api.tokenfactory.nebius.com/v1").replace(/\/$/, "");
    return {
      name: "Nebius Token Factory",
      key: nebiusKey,
      url: `${baseUrl}/responses`,
      model: Deno.env.get("NEBIUS_MODEL") ?? "deepseek-ai/DeepSeek-V4.1-Flash-1017-fast",
      cloud: false,
      extra: {
        max_output_tokens: Number(Deno.env.get("NEBIUS_MAX_OUTPUT_TOKENS") ?? "4096"),
        reasoning: { effort: Deno.env.get("NEBIUS_REASONING_EFFORT") ?? "none" },
        chat_template_kwargs: { thinking: false },
      },
    };
  }

  const thesysKey = Deno.env.get("THESYS_API_KEY");
  if (!thesysKey) return null;
  return {
    name: "OpenUI Gateway",
    key: thesysKey,
    url: "https://api.thesys.dev/v1/responses",
    model: Deno.env.get("OPENUI_MODEL") ?? "openai/gpt-5",
    cloud: true,
    extra: {},
  };
}

function jsonResponse(message: string, status: number, extra: Record<string, string> = {}) {
  return new Response(JSON.stringify({ error: message }), {
    status,
    headers: { ...cors, "content-type": "application/json", ...extra },
  });
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (request.method !== "POST") return jsonResponse("Method not allowed", 405);

  const authorization = request.headers.get("Authorization");
  if (!authorization?.startsWith("Bearer ")) return jsonResponse("Missing Authorization", 401);

  let body: { brief?: unknown; chaos?: unknown };
  try {
    body = await request.json();
  } catch {
    return jsonResponse("Bad JSON", 400);
  }

  const brief = typeof body.brief === "string" ? body.brief.trim() : "";
  if (brief.length < 3 || brief.length > 280) return jsonResponse("Brief must be 3 to 280 characters", 400);
  const chaos = body.chaos === undefined ? 7 : Number(body.chaos);
  if (!Number.isInteger(chaos) || chaos < 1 || chaos > 10) return jsonResponse("Chaos must be an integer from 1 to 10", 400);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const inference = inferenceConfig();
  if (!supabaseUrl || !supabaseAnonKey || !inference) return jsonResponse("Function configuration missing", 500);

  const token = authorization.slice("Bearer ".length);
  const authClient = createClient(supabaseUrl, supabaseAnonKey, { auth: { persistSession: false } });
  const { data: authData, error: authError } = await authClient.auth.getUser(token);
  if (authError || !authData.user) return jsonResponse("Invalid session", 401);

  const supabase = createClient(supabaseUrl, supabaseAnonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false },
  });
  const { data: generationId, error: generationError } = await supabase.rpc("pt_showrunner_generation_start", {
    p_brief: brief,
  });
  if (generationError || !generationId) {
    const message = generationError?.message ?? "Generation could not be started";
    return jsonResponse(message, message.includes("rate limit") || message.includes("busy") ? 429 : 403);
  }

  const upstreamAbort = new AbortController();
  request.signal.addEventListener("abort", () => upstreamAbort.abort(), { once: true });
  const upstream = await fetch(inference.url, {
    method: "POST",
    headers: {
      authorization: `Bearer ${inference.key}`,
      "content-type": "application/json",
      accept: "text/event-stream",
    },
    body: JSON.stringify({
      model: inference.model,
      input: `Host brief: ${brief}\nChaos level: ${chaos}/10\nGenerate one ShowScript now.`,
      instructions: inference.cloud ? SHOWRUNNER_CLOUD_SYSTEM_PROMPT : SHOWRUNNER_SYSTEM_PROMPT,
      stream: true,
      store: false,
      ...inference.extra,
    }),
    signal: upstreamAbort.signal,
  }).catch((error) => error instanceof Error ? error : new Error(String(error)));

  if (upstream instanceof Error) {
    return jsonResponse(upstream.name === "AbortError" ? "Generation cancelled" : `${inference.name} unreachable`, upstream.name === "AbortError" ? 499 : 502);
  }
  if (!upstream.ok) {
    await upstream.body?.cancel();
    return jsonResponse(`${inference.name} rejected generation (${upstream.status})`, 502);
  }

  return new Response(upstream.body, {
    status: 200,
    headers: {
      ...cors,
      "content-type": upstream.headers.get("content-type") ?? "text/event-stream",
      "cache-control": "no-cache",
      "x-accel-buffering": "no",
      "x-showrunner-generation": String(generationId),
    },
  });
});
