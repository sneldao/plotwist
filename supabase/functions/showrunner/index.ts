import { createClient } from "jsr:@supabase/supabase-js@2";
import { SHOWRUNNER_CLOUD_SYSTEM_PROMPT, SHOWRUNNER_SYSTEM_PROMPT } from "./system-prompt.ts";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, content-type, x-client-info, apikey",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Expose-Headers": "x-showrunner-generation, x-showrunner-provider",
};

type InferenceConfig = {
  name: string;
  key: string;
  url: string;
  model: string;
  cloud: boolean;
  extra: Record<string, unknown>;
};

function inferenceConfigs(): InferenceConfig[] {
  const configs: InferenceConfig[] = [];
  // Judged runs prefer OpenUI Gateway: it validates/corrects OpenUI Lang
  // as it streams. Nebius Token Factory (direct inference, lower latency,
  // no correction) is the fallback when THESYS_API_KEY is absent, and a
  // one-shot retry target if a Gateway attempt fails before streaming.
  const thesysKey = Deno.env.get("THESYS_API_KEY");
  if (thesysKey) {
    configs.push({
      name: "OpenUI Gateway",
      key: thesysKey,
      url: "https://api.thesys.dev/v1/responses",
      model: Deno.env.get("OPENUI_MODEL") ?? "openai/gpt-5",
      cloud: true,
      extra: {},
    });
  }
  const nebiusKey = Deno.env.get("NEBIUS_API_KEY");
  if (nebiusKey) {
    const baseUrl = (Deno.env.get("NEBIUS_BASE_URL") ?? "https://api.tokenfactory.nebius.com/v1").replace(/\/$/, "");
    configs.push({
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
    });
  }
  return configs;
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
  const inferences = inferenceConfigs();
  if (!supabaseUrl || !supabaseAnonKey || !inferences.length) return jsonResponse("Function configuration missing", 500);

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

  // Try providers in preference order; fall through only when an attempt
  // fails before streaming starts (network error or non-200). Once a 200
  // stream is returned it is passed through untouched.
  let upstream: Response | null = null;
  let usedProvider: InferenceConfig | null = null;
  let lastFailure = "no provider configured";
  for (const inference of inferences) {
    if (upstreamAbort.signal.aborted) break;
    let attempt: Response | Error;
    try {
      attempt = await fetch(inference.url, {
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
      });
    } catch (error) {
      attempt = error instanceof Error ? error : new Error(String(error));
    }
    if (attempt instanceof Error) {
      lastFailure = attempt.name === "AbortError" ? "Generation cancelled" : `${inference.name} unreachable`;
      continue;
    }
    if (!attempt.ok) {
      lastFailure = `${inference.name} rejected generation (${attempt.status})`;
      await attempt.body?.cancel();
      continue;
    }
    // Peek until the first output delta (or an error event): some
    // providers (Gateway without credits/BYOK) answer 200, emit
    // response.created, then stream an error. Buffering the peeked
    // chunks lets a pre-output failure fall through to the next provider.
    if (!attempt.body) {
      lastFailure = `${inference.name} returned no stream body`;
      continue;
    }
    const reader = attempt.body.getReader();
    const buffered: Uint8Array[] = [];
    const decoder = new TextDecoder();
    let firstText = "";
    let streamFailed = false;
    for (let peekCount = 0; peekCount < 60; peekCount++) {
      let step: ReadableStreamReadResult<Uint8Array>;
      try {
        step = await Promise.race([
          reader.read(),
          new Promise<never>((_, reject) => setTimeout(() => reject(new Error("peek timeout")), 15_000)),
        ]);
      } catch {
        streamFailed = true;
        break;
      }
      if (step.done) {
        streamFailed = buffered.length === 0;
        break;
      }
      if (step.value) buffered.push(step.value);
      firstText += decoder.decode(step.value, { stream: true });
      if (/"type"\s*:\s*"(error|response\.failed)"/.test(firstText) || /needs credits|insufficient_balance/.test(firstText)) {
        streamFailed = true;
        break;
      }
      if (firstText.includes("response.output_text.delta")) break;
    }
    if (streamFailed) {
      lastFailure = `${inference.name} errored before streaming (possible missing credits/BYOK)`;
      await reader.cancel().catch(() => {});
      continue;
    }
    let bufferedIndex = 0;
    const proxied = new ReadableStream<Uint8Array>({
      async pull(controller) {
        if (bufferedIndex < buffered.length) {
          controller.enqueue(buffered[bufferedIndex]);
          bufferedIndex += 1;
          return;
        }
        const { done, value } = await reader.read();
        if (done) {
          controller.close();
          return;
        }
        if (value) controller.enqueue(value);
      },
      cancel() {
        return reader.cancel();
      },
    });
    upstream = new Response(proxied, { headers: attempt.headers });
    usedProvider = inference;
    break;
  }
  if (!upstream) {
    const cancelled = lastFailure === "Generation cancelled";
    return jsonResponse(lastFailure, cancelled ? 499 : 502);
  }

  return new Response(upstream.body, {
    status: 200,
    headers: {
      ...cors,
      "content-type": upstream.headers.get("content-type") ?? "text/event-stream",
      "cache-control": "no-cache",
      "x-accel-buffering": "no",
      "x-showrunner-generation": String(generationId),
      "x-showrunner-provider": usedProvider?.name ?? "unknown",
    },
  });
});
