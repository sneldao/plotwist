let supabasePromise = null;

/** One browser Supabase client per app context; anonymous sessions share its storage. */
export function getSupabaseBrowser() {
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
