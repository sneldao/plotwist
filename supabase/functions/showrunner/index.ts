import { createClient } from "jsr:@supabase/supabase-js@2";
import { SHOWRUNNER_CLOUD_SYSTEM_PROMPT, SHOWRUNNER_SYSTEM_PROMPT } from "./system-prompt.ts";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, content-type, x-client-info, apikey",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Expose-Headers": "x-showrunner-generation, x-showrunner-provider, x-monid-trends",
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

// Monid supplies live trending topics (Google Trends via litescrape) so
// generated ShowScripts can riff on real current events. The API key stays
// server-side; every failure degrades to no trends rather than blocking
// generation. Module scope caches across warm isolates.
const MONID_API_URL = "https://api.monid.ai";
const MONID_PROVIDER = "litescrape";
const MONID_ENDPOINT = "/google/trends";
const TRENDS_CACHE_MS = 10 * 60 * 1000;
const TRENDS_MISS_CACHE_MS = 60 * 1000;
// /v1/run can hold the request open until the provider run finishes
// (~5-12s observed), so the POST needs a longer timeout than poll GETs.
const TRENDS_DEADLINE_MS = 20_000;
const TRENDS_RUN_TIMEOUT_MS = 18_000;
const TRENDS_POLL_MS = 1_500;

let trendsCache: { topics: string[]; fetchedAt: number } | null = null;
let trendsInflight: Promise<string[]> | null = null;

function monidKey(): string | null {
  return Deno.env.get("MONID_API_KEY")?.trim() || null;
}

async function monidRequest(path: string, init: RequestInit, timeoutMs = 8_000): Promise<unknown | null> {
  const key = monidKey();
  if (!key) return null;
  try {
    const response = await fetch(`${MONID_API_URL}${path}`, {
      ...init,
      headers: {
        authorization: `Bearer ${key}`,
        "content-type": "application/json",
        "x-monid-client": "plotwist-showrunner/1.0",
      },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!response.ok) return null;
    return await response.json();
  } catch {
    return null;
  }
}

function cleanTrendTopics(run: unknown): string[] {
  const output = (run as { output?: { results?: unknown; trends?: unknown } })?.output;
  const results = Array.isArray(output?.results) ? output.results : output?.trends;
  if (!Array.isArray(results)) return [];
  const seen = new Set<string>();
  const topics: string[] = [];
  for (const item of results) {
    const raw = (item as { query?: unknown; name?: unknown });
    const query = typeof raw?.query === "string" ? raw.query : raw?.name;
    if (typeof query !== "string") continue;
    const topic = query.replace(/[\r\n]+/g, " ").trim().slice(0, 80);
    const dedupe = topic.toLowerCase();
    if (topic.length < 3 || seen.has(dedupe)) continue;
    seen.add(dedupe);
    topics.push(topic);
    if (topics.length >= 8) break;
  }
  return topics;
}

async function pollMonidRun(runId: string, deadline: number): Promise<unknown | null> {
  while (Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, TRENDS_POLL_MS));
    const run = await monidRequest(`/v1/runs/${encodeURIComponent(runId)}`, { method: "GET" });
    const status = (run as { status?: string })?.status;
    if (status === "COMPLETED") return run;
    if (status === "FAILED" || status === "BLOCKED" || status === "STOPPED") return null;
  }
  return null;
}

async function loadTrendingTopics(): Promise<string[]> {
  const key = monidKey();
  if (!key) return [];
  const cacheTtl = trendsCache?.topics.length ? TRENDS_CACHE_MS : TRENDS_MISS_CACHE_MS;
  if (trendsCache && Date.now() - trendsCache.fetchedAt < cacheTtl) return trendsCache.topics;
  if (trendsInflight) return trendsInflight;
  trendsInflight = (async () => {
    const deadline = Date.now() + TRENDS_DEADLINE_MS;
    const geo = (Deno.env.get("MONID_TRENDS_GEO") ?? "US").toUpperCase();
    const started = await monidRequest("/v1/run", {
      method: "POST",
      body: JSON.stringify({
        provider: MONID_PROVIDER,
        endpoint: MONID_ENDPOINT,
        input: { queryParams: { geo, limit: 12 } },
      }),
    }, TRENDS_RUN_TIMEOUT_MS);
    let run = started;
    const status = (started as { status?: string } | null)?.status;
    const runId = (started as { runId?: string } | null)?.runId;
    if (status !== "COMPLETED" && runId) run = await pollMonidRun(runId, deadline);
    const topics = run ? cleanTrendTopics(run) : [];
    trendsCache = { topics, fetchedAt: Date.now() };
    return topics;
  })().finally(() => {
    trendsInflight = null;
  });
  // Callers race this fetch against a latency budget; keep it alive past
  // the response so a cold miss still warms the isolate cache.
  (globalThis as { EdgeRuntime?: { waitUntil?: (p: Promise<unknown>) => void } }).EdgeRuntime?.waitUntil?.(
    trendsInflight.catch(() => []),
  );
  return trendsInflight;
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

  // A cold Monid run holds for 5-12s while the model itself starts
  // streaming in under a second, so the trends fetch races a small budget.
  // A miss is not a loss: the inflight fetch keeps populating the isolate
  // cache, and the next generation picks the topics up. x-monid-trends
  // always reports what was actually injected.
  const trends = await Promise.race([
    loadTrendingTopics(),
    new Promise<string[]>((resolve) => setTimeout(() => resolve([]), 3000)),
  ]);
  const trendLine = trends.length
    ? `Live trending topics right now: ${trends.join("; ")}\nIf one fits the fiction, let it shape the product, a twist or the verdict; otherwise ignore it.\n`
    : "";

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
          input: `Host brief: ${brief}\nChaos level: ${chaos}/10\n${trendLine}Generate one ShowScript now.`,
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
      "x-monid-trends": String(trends.length),
    },
  });
});
