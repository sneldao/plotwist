import { useCallback, useEffect, useRef, useState } from "react";
import { classifyAvatarError, parseOpeningLine, parseTwistCue } from "./masky-lines.js";
import { useStoreSnapshot } from "./react-shared.jsx";

/**
 * Seller puppet booth (promoted from the Masky pilot).
 *
 * Provider chain, in order, with transparent fallthrough:
 * 1. Masky live conversation (server-side key; audio ~4s, video ~24s,
 *    ~0.2 credits/short turn measured 13 Dec).
 * 2. Tavus conversation (only when TAVUS_API_KEY/TAVUS_PERSONA_ID secrets
 *    exist; Daily embed URL).
 * 3. Local puppet: an animated SVG boiler bot + speechSynthesis lines.
 *    Zero credits, works offline, always available.
 *
 * Turns are capped (MAX_TURNS per session) and the human seller still
 * drives: the avatar speaks the generated cue lines, it does not improvise
 * the pitch. Embed URLs are capability secrets — held in memory only,
 * never written to room state.
 */

const MAX_TURNS = 6;

function speakLocal(text, setSpeaking, timerRef) {
	try {
		const synth = globalThis.speechSynthesis;
		if (synth) {
			synth.cancel();
			const utterance = new SpeechSynthesisUtterance(text);
			utterance.rate = 1.05;
			synth.speak(utterance);
		}
	} catch {
		// Silent puppet is fine — mouth animation still reads.
	}
	setSpeaking(true);
	if (timerRef.current) clearTimeout(timerRef.current);
	timerRef.current = setTimeout(
		() => setSpeaking(false),
		Math.min(8000, 1400 + text.length * 45),
	);
}

function LocalPuppet({ speaking }) {
	return (
		<div className={`sr-puppet${speaking ? " is-speaking" : ""}`} aria-hidden="true">
			<svg viewBox="0 0 160 120" role="presentation">
				<line x1="80" y1="8" x2="80" y2="26" stroke="#f6a93a" strokeWidth="4" />
				<circle cx="80" cy="8" r="6" fill="#ffb03a" />
				<rect x="34" y="26" width="92" height="62" rx="14" fill="#2b2119" stroke="#f6a93a" strokeWidth="3" />
				<circle cx="62" cy="52" r="7" fill="#fff3d6" />
				<circle cx="98" cy="52" r="7" fill="#fff3d6" />
				<rect className="sr-puppet__mouth" x="66" y="68" width="28" height="6" rx="3" fill="#ffb03a" />
				<rect x="48" y="88" width="64" height="22" rx="6" fill="#241a12" stroke="#f6a93a" strokeWidth="3" />
			</svg>
		</div>
	);
}

export function AvatarBooth({ store }) {
	const state = useStoreSnapshot(store);
	const [provider, setProvider] = useState("idle");
	const [embedUrl, setEmbedUrl] = useState(null);
	const [busy, setBusy] = useState(false);
	const [speaking, setSpeaking] = useState(false);
	const [camOn, setCamOn] = useState(false);
	const [note, setNote] = useState("Avatar idle — start the seller puppet, or use the local puppet (no credits).");
	const sessionRef = useRef(null);
	const turnsRef = useRef(0);
	const openingForRef = useRef(null);
	const revealedRef = useRef(state.twistRevealed);
	const pollRef = useRef(null);
	const speakTimerRef = useRef(null);
	const videoRef = useRef(null);
	const streamRef = useRef(null);

	const pitchKey = state.roundId ?? `${state.sellerNumber}`;

	useEffect(
		() => () => {
			if (pollRef.current) clearInterval(pollRef.current);
			if (speakTimerRef.current) clearTimeout(speakTimerRef.current);
			for (const track of streamRef.current?.getTracks() ?? []) track.stop();
			try {
				globalThis.speechSynthesis?.cancel();
			} catch {}
		},
		[],
	);

	const injectTurn = useCallback(async (text, kind) => {
		const session = sessionRef.current;
		if (!session || !text) return;
		if (turnsRef.current >= MAX_TURNS) {
			setNote(`Turn cap reached (${MAX_TURNS} per session) — avatar rests, seller carries it live.`);
			return;
		}
		turnsRef.current += 1;
		const turnNo = turnsRef.current;
		if (session.provider === "local") {
			speakLocal(text, setSpeaking, speakTimerRef);
			setNote(`Local puppet ${kind} line (${turnNo}/${MAX_TURNS}) — no provider credits used.`);
			return;
		}
		try {
			const { injectAvatarTurn, fetchAvatarStatus } = await import("./avatar-client.js");
			const res = await injectAvatarTurn(session.provider, session.conversationId, text);
			setNote(
				`${session.provider} ${kind} turn queued in ${res.latencyMs ?? "?"}ms upstream (${turnNo}/${MAX_TURNS}) — audio lands in seconds.`,
			);
			if (session.provider === "masky" && session.shareSlug) {
				if (pollRef.current) clearInterval(pollRef.current);
				let tries = 0;
				pollRef.current = setInterval(() => {
					tries += 1;
					void fetchAvatarStatus("masky", { shareSlug: session.shareSlug })
						.then((status) => {
							if (status.videoReady) {
								setNote(`Avatar ${kind} video is live in the booth.`);
								if (pollRef.current) clearInterval(pollRef.current);
							} else if (status.audioReady) {
								setNote(`Avatar ${kind} audio is live — video still rendering.`);
							}
							if (tries >= 12 && pollRef.current) clearInterval(pollRef.current);
						})
						.catch(() => {});
				}, 2000);
			}
		} catch (error) {
			const reason = classifyAvatarError(error);
			setNote(`${session.provider} ${kind} turn failed (${reason}) — switching to local puppet.`);
			sessionRef.current = { provider: "local" };
			setProvider("local");
			setEmbedUrl(null);
			speakLocal(text, setSpeaking, speakTimerRef);
		}
	}, []);

	// Opening line once per pitch while a session is live.
	useEffect(() => {
		if (!sessionRef.current || state.phase !== "live") return;
		if (openingForRef.current === pitchKey) return;
		openingForRef.current = pitchKey;
		const opening = parseOpeningLine(state.program);
		if (opening) void injectTurn(opening, "opening");
	}, [state.phase, pitchKey, state.program, injectTurn]);

	// Reveal cue line on the twist beat.
	useEffect(() => {
		const was = revealedRef.current;
		revealedRef.current = state.twistRevealed;
		if (was || !state.twistRevealed || !sessionRef.current) return;
		const cue = parseTwistCue(state.program, state.twistWinner);
		if (cue) void injectTurn(cue, "reveal");
	}, [state.twistRevealed, state.twistWinner, state.program, injectTurn]);

	async function startWith(providerName) {
		const { startAvatarSession } = await import("./avatar-client.js");
		const session = await startAvatarSession(providerName);
		sessionRef.current = {
			provider: providerName,
			conversationId: session.conversationId,
			shareSlug: session.shareSlug,
		};
		setProvider(providerName);
		setEmbedUrl(session.liveUrl);
		setNote(`${providerName} seller live (session ${session.latencyMs ?? "?"}ms) — opening turn next.`);
		openingForRef.current = pitchKey;
		const opening = parseOpeningLine(state.program);
		if (opening) await injectTurn(opening, "opening");
	}

	async function start() {
		setBusy(true);
		setNote("Starting avatar seller…");
		try {
			await startWith("masky");
			return;
		} catch (error) {
			const first = classifyAvatarError(error);
			try {
				await startWith("tavus");
				setNote((prev) => `Masky unavailable (${first}) — Tavus engaged. ${prev}`);
				return;
			} catch (error2) {
				sessionRef.current = { provider: "local" };
				setProvider("local");
				setEmbedUrl(null);
				setNote(
					`Providers unavailable (Masky: ${first}; Tavus: ${classifyAvatarError(error2)}) — local puppet engaged, zero credits needed.`,
				);
				openingForRef.current = pitchKey;
				const opening = parseOpeningLine(state.program);
				if (opening && turnsRef.current < MAX_TURNS) {
					turnsRef.current += 1;
					speakLocal(opening, setSpeaking, speakTimerRef);
				}
			}
		} finally {
			setBusy(false);
		}
	}

	async function stop() {
		if (pollRef.current) clearInterval(pollRef.current);
		if (speakTimerRef.current) clearTimeout(speakTimerRef.current);
		try {
			globalThis.speechSynthesis?.cancel();
		} catch {}
		const session = sessionRef.current;
		if (session && session.provider !== "local") {
			try {
				const { endAvatarSession } = await import("./avatar-client.js");
				await endAvatarSession(session.provider, session.conversationId);
			} catch {}
		}
		sessionRef.current = null;
		setProvider("idle");
		setEmbedUrl(null);
		setSpeaking(false);
		setNote("Avatar stopped. (Embed URL was memory-only and is discarded.)");
	}

	async function toggleCam() {
		if (streamRef.current) {
			for (const track of streamRef.current.getTracks()) track.stop();
			streamRef.current = null;
			if (videoRef.current) videoRef.current.srcObject = null;
			setCamOn(false);
			return;
		}
		try {
			const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
			streamRef.current = stream;
			if (videoRef.current) videoRef.current.srcObject = stream;
			setCamOn(true);
		} catch {
			setNote("Camera unavailable — avatar/local puppet still work.");
		}
	}

	function engageLocal() {
		if (pollRef.current) clearInterval(pollRef.current);
		sessionRef.current = { provider: "local" };
		setProvider("local");
		setEmbedUrl(null);
		setNote("Local puppet engaged — zero credits, works offline.");
	}

	const active = provider !== "idle";
	return (
		<section className="sr-avatarbooth" aria-label="Avatar seller">
			<div className="sr-booth">
				{embedUrl ? (
					<iframe src={embedUrl} title="Avatar seller (live)" allow="autoplay; encrypted-media; fullscreen" />
				) : provider === "local" ? (
					<LocalPuppet speaking={speaking} />
				) : (
					<>
						<video ref={videoRef} autoPlay playsInline muted hidden={!camOn} />
						{camOn ? null : (
							<div className="sr-booth__idle" aria-hidden="true">
								<span className="sr-booth__lamp">◐</span>
								<span>THE SELLER</span>
							</div>
						)}
					</>
				)}
				<span className="sr-booth__plate">THE SELLER{provider !== "idle" ? ` · ${provider.toUpperCase()}` : ""}</span>
			</div>
			<div className="sr-avatarbooth__controls">
				{active ? (
					<button type="button" onClick={() => void stop()} disabled={busy}>Stop avatar</button>
				) : (
					<button type="button" onClick={() => void start()} disabled={busy}>Start avatar seller</button>
				)}
				<button type="button" onClick={engageLocal} disabled={provider === "local"}>Local puppet (no credits)</button>
				<button type="button" onClick={() => void toggleCam()}>{camOn ? "Stop seller cam" : "Start seller cam"}</button>
				<p className="sr-avatarbooth__note" role="status">{note}</p>
			</div>
		</section>
	);
}
