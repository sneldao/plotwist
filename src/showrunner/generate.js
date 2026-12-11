import { getSupabaseBrowser } from "../show/supabase-client.js";
import { streamShowrunnerGeneration } from "./gateway-client.js";

export async function generateShowrunnerProgram({ brief, chaos = 7, signal, onText }) {
	const { client, url, key } = await getSupabaseBrowser();
	const existing = await client.auth.getSession();
	const anon = existing.data.session ? null : await client.auth.signInAnonymously();
	const session = existing.data.session ?? anon?.data.session;
	if (!session?.access_token) {
		throw new Error(existing.error?.message ?? anon?.error?.message ?? "Anonymous sign-in failed");
	}
	return streamShowrunnerGeneration({
		supabaseUrl: url,
		publishableKey: key,
		accessToken: session.access_token,
		brief,
		chaos,
		signal,
		onText,
	});
}
