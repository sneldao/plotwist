import { createClient } from "jsr:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, content-type, x-client-info, apikey",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") {
    return new Response("ok", { headers: cors });
  }
  if (request.method !== "POST") {
    return new Response("Method not allowed", { status: 405, headers: cors });
  }
  const authorization = request.headers.get("Authorization");
  if (!authorization) {
    return new Response("Missing Authorization", { status: 401, headers: cors });
  }

  let body: { code?: string; roundId?: string };
  try {
    body = await request.json();
  } catch {
    return new Response("Bad JSON", { status: 400, headers: cors });
  }
  if (!body?.code || !body?.roundId) {
    return new Response("Missing code or roundId", { status: 400, headers: cors });
  }

  const url = Deno.env.get("SUPABASE_URL");
  const key = Deno.env.get("SUPABASE_ANON_KEY");
  if (!url || !key) {
    return new Response("Function configuration missing", {
      status: 500,
      headers: cors,
    });
  }

  // The caller's JWT flows through; pt_act does the real user + host check.
  const supabase = createClient(url, key,
    {
      global: { headers: { Authorization: authorization } },
      auth: { persistSession: false },
    },
  );
  const { error } = await supabase.rpc("pt_act", {
    p_code: body.code,
    p_round: body.roundId,
    p_op: "reveal",
  });
  if (error) {
    return new Response(error.message, { status: 403, headers: cors });
  }
  return new Response("ok", { headers: cors });
});
