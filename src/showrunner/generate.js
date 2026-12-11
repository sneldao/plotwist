import { streamShowrunnerGeneration } from "./gateway-client.js";

let supabasePromise = null;

async function getSupabase() {
	const url = import.meta.env?.VITE_SUPABASE_URL;
	const key = import.meta.env?.VITE_SUPABASE_PUBLISHABLE_KEY;
	if (!url || !key) {
		throw new Error("Supabase is not configured (VITE_SUPABASE_URL / VITE_SUPABASE_PUBLISHABLE_KEY)");
	}
	if (!supabasePromise) {
		supabasePromise = import("@supabase/supabase-js").then(({ createClient }) => ({
			client: createClient(url, key),
			url,
			key,
		}));
	}
	return supabasePromise;
}

export async function generateShowrunnerProgram({ brief, chaos = 7, signal, onText }) {
	const { client, url, key } = await getSupabase();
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
