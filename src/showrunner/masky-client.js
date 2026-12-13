import { getSupabaseBrowser } from "../show/supabase-client.js";

/**
 * Masky pilot client (demo surfaces only). All Masky credentials stay
 * server-side in the `masky` Edge Function; this module only forwards the
 * caller's Supabase session and returns the private live-embed URL to the
 * requesting host — it is kept in memory, never persisted or shared into
 * room state (the URL is a capability token).
 */

async function maskyAction(body) {
	const { client, url, key } = await getSupabaseBrowser();
	const existing = await client.auth.getSession();
	const anon = existing.data.session ? null : await client.auth.signInAnonymously();
	const session = existing.data.session ?? anon?.data.session;
	if (!session?.access_token) {
		throw new Error(existing.error?.message ?? anon?.error?.message ?? "Anonymous sign-in failed");
	}
	const response = await fetch(`${String(url).replace(/\/$/, "")}/functions/v1/masky`, {
		method: "POST",
		headers: {
			"content-type": "application/json",
			authorization: `Bearer ${session.access_token}`,
			apikey: key,
		},
		body: JSON.stringify(body),
	});
	const payload = await response.json().catch(() => ({}));
	if (!response.ok) {
		throw new Error(payload.error ?? `Masky pilot failed (${response.status})`);
	}
	return payload;
}

export function startMaskySellerSession() {
	return maskyAction({ action: "session" });
}

export function injectMaskyTurn(conversationId, text) {
	return maskyAction({ action: "turn", conversationId, text });
}

export function fetchMaskyStatus(shareSlug) {
	return maskyAction({ action: "status", shareSlug });
}
