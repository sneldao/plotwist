import { getSupabaseBrowser } from "../show/supabase-client.js";

/**
 * Avatar provider client (Masky/Tavus via the `avatar` Edge Function).
 * Provider keys never reach the browser. The Masky liveUrl is a
 * capability secret: returned to the requesting host only and kept in
 * memory by the booth — never persisted or shared into room state.
 */

async function avatarAction(body) {
	const { client, url, key } = await getSupabaseBrowser();
	const existing = await client.auth.getSession();
	const anon = existing.data.session ? null : await client.auth.signInAnonymously();
	const session = existing.data.session ?? anon?.data.session;
	if (!session?.access_token) {
		throw new Error(existing.error?.message ?? anon?.error?.message ?? "Anonymous sign-in failed");
	}
	const response = await fetch(`${String(url).replace(/\/$/, "")}/functions/v1/avatar`, {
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
		const error = new Error(payload.error ?? `Avatar provider failed (${response.status})`);
		error.status = response.status;
		error.code = payload.code ?? null;
		throw error;
	}
	return payload;
}

export function startAvatarSession(provider) {
	return avatarAction({ action: "session", provider });
}

export function injectAvatarTurn(provider, conversationId, text) {
	return avatarAction({ action: "turn", provider, conversationId, text });
}

export function fetchAvatarStatus(provider, { shareSlug, conversationId } = {}) {
	return avatarAction({ action: "status", provider, shareSlug, conversationId });
}

export function endAvatarSession(provider, conversationId) {
	return avatarAction({ action: "end", provider, conversationId });
}
