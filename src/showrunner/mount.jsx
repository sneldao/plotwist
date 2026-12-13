import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { ProgramGenerator } from "./generator.jsx";
import { SHOWRUNNER_PROGRAM } from "./program.js";
import { SurfacePanel, useStoreSnapshot } from "./react-shared.jsx";
import { parseOpeningLine, parseTwistCue } from "./masky-lines.js";
import { createShowrunnerStore } from "./store.js";
import { createShowrunnerTelemetry } from "./telemetry.js";
import "./showrunner.css";

function FixtureControls({ telemetry }) {
	return (
		<section className="sr-fixture" aria-label="Telemetry fixture controls">
			<div>
				<strong>LIVEWIRE REPLAY FIXTURE</strong>
				<span>Scripted reducer input for renderer development — not camera evidence.</span>
			</div>
			<button type="button" onClick={() => void telemetry.stop()}>Camera off</button>
			<button type="button" onClick={() => void telemetry.startReplay()}>Start replay</button>
			<button type="button" onClick={() => telemetry.reset()}>Reset replay</button>
		</section>
	);
}

/**
 * Broadcast capture rig for demo filming (docs/BURN-DEMO.md v2):
 * hands-free loop (start -> vote "ex" 2.5s -> reveal 10s -> buy 12.5s),
 * a seller-cam booth (local getUserMedia video, placeholder card when no
 * camera), confetti + airhorn on sale, klaxon + alarm frame on reveal.
 */
let demoAudioCtx = null;
function demoTone(freq, { dur = 0.15, type = "sine", gain = 0.05, delay = 0 } = {}) {
	try {
		demoAudioCtx ??= new (globalThis.AudioContext || globalThis.webkitAudioContext)();
		if (demoAudioCtx.state === "suspended") void demoAudioCtx.resume();
		const at = demoAudioCtx.currentTime + delay;
		const osc = demoAudioCtx.createOscillator();
		const env = demoAudioCtx.createGain();
		osc.type = type;
		osc.frequency.value = freq;
		env.gain.setValueAtTime(gain, at);
		env.gain.exponentialRampToValueAtTime(0.0001, at + dur);
		osc.connect(env).connect(demoAudioCtx.destination);
		osc.start(at);
		osc.stop(at + dur + 0.03);
	} catch {
		// Audio is garnish for the recording; absence is fine.
	}
}
function playKlaxon() {
	for (let i = 0; i < 3; i++) {
		demoTone(392, { dur: 0.16, type: "sawtooth", gain: 0.05, delay: i * 0.34 });
		demoTone(523, { dur: 0.16, type: "sawtooth", gain: 0.05, delay: i * 0.34 + 0.17 });
	}
}
function playAirhorn() {
	demoTone(466, { dur: 0.55, type: "sawtooth", gain: 0.045 });
	demoTone(622, { dur: 0.55, type: "sawtooth", gain: 0.045 });
	demoTone(784, { dur: 0.4, type: "triangle", gain: 0.05, delay: 0.1 });
}

function DemoControls({ store }) {
	const state = useStoreSnapshot(store);
	const timersRef = useRef([]);
	const confettiRef = useRef(null);
	const videoRef = useRef(null);
	const streamRef = useRef(null);
	const prevSoldRef = useRef(state.soldCount);
	const prevRevealedRef = useRef(state.twistRevealed);
	const [running, setRunning] = useState(false);
	const [camOn, setCamOn] = useState(false);
	const [camNote, setCamNote] = useState("Seller cam off — placeholder card shows in frame.");
	const [avatarUrl, setAvatarUrl] = useState(null);
	const [avatarBusy, setAvatarBusy] = useState(false);
	const [avatarNote, setAvatarNote] = useState("Masky pilot idle — start the avatar seller to perform the cue card live.");
	const avatarSessionRef = useRef(null);
	const avatarPollRef = useRef(null);

	useEffect(
		() => () => {
			if (avatarPollRef.current) clearInterval(avatarPollRef.current);
			for (const timer of timersRef.current) clearTimeout(timer);
			for (const track of streamRef.current?.getTracks() ?? []) track.stop();
		},
		[],
	);

	useEffect(() => {
		document
			.querySelector(".sr-shell--demo")
			?.classList.toggle("sr-demo--alarm", state.twistRevealed && state.phase === "live");
		if (state.twistRevealed && !prevRevealedRef.current) {
			playKlaxon();
			const session = avatarSessionRef.current;
			const cue = session ? parseTwistCue(state.program, state.twistWinner) : null;
			if (session && cue) {
				void (async () => {
					try {
						const { injectMaskyTurn, fetchMaskyStatus } = await import("./masky-client.js");
						await injectMaskyTurn(session.conversationId, cue);
						setAvatarNote("Avatar reveal turn queued — audio lands in seconds, video follows.");
						if (avatarPollRef.current) clearInterval(avatarPollRef.current);
						let tries = 0;
						avatarPollRef.current = setInterval(() => {
							tries += 1;
							void fetchMaskyStatus(session.shareSlug)
								.then((status) => {
									if (status.videoReady) {
										setAvatarNote("Avatar reveal video is live in the booth.");
										if (avatarPollRef.current) clearInterval(avatarPollRef.current);
									} else if (status.audioReady) {
										setAvatarNote("Avatar reveal audio is live — video still rendering.");
									}
									if (tries >= 12 && avatarPollRef.current) clearInterval(avatarPollRef.current);
								})
								.catch(() => {});
						}, 2000);
					} catch (error) {
						setAvatarNote(`Avatar reveal turn failed: ${error instanceof Error ? error.message : String(error)}`);
					}
				})();
			}
		}
		prevRevealedRef.current = state.twistRevealed;
	}, [state.twistRevealed, state.phase, state.program, state.twistWinner]);

	useEffect(() => {
		if (state.soldCount <= prevSoldRef.current) return;
		prevSoldRef.current = state.soldCount;
		playAirhorn();
		const reduced = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
		const host = confettiRef.current;
		if (reduced || !host) return;
		const colours = ["#f03a22", "#ffb03a", "#fff3d6", "#2446b8", "#e0641f"];
		for (let i = 0; i < 70; i++) {
			const piece = document.createElement("span");
			piece.className = "sr-confetti-piece";
			piece.style.left = `${Math.random() * 100}%`;
			piece.style.background = colours[i % colours.length];
			piece.style.animationDelay = `${Math.random() * 0.5}s`;
			piece.style.animationDuration = `${1.8 + Math.random() * 1.6}s`;
			host.append(piece);
		}
		const clear = setTimeout(() => {
			host.innerHTML = "";
		}, 4000);
		timersRef.current.push(clear);
	}, [state.soldCount]);

	async function toggleCam() {
		if (streamRef.current) {
			for (const track of streamRef.current.getTracks()) track.stop();
			streamRef.current = null;
			if (videoRef.current) videoRef.current.srcObject = null;
			setCamOn(false);
			setCamNote("Seller cam off — placeholder card shows in frame.");
			return;
		}
		try {
			const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
			streamRef.current = stream;
			if (videoRef.current) videoRef.current.srcObject = stream;
			setCamOn(true);
			setCamNote("Seller cam live — perform to the cue card inside the frame.");
		} catch {
			setCamNote("Camera unavailable — placeholder card stays in frame (fine for screen-only cuts).");
		}
	}

	async function toggleAvatar() {
		if (avatarSessionRef.current) {
			avatarSessionRef.current = null;
			if (avatarPollRef.current) clearInterval(avatarPollRef.current);
			setAvatarUrl(null);
			setAvatarNote("Avatar seller stopped. (Conversation stays private on Masky; embed URL was memory-only.)");
			return;
		}
		setAvatarBusy(true);
		setAvatarNote("Starting avatar seller…");
		try {
			const { startMaskySellerSession, injectMaskyTurn } = await import("./masky-client.js");
			const session = await startMaskySellerSession();
			avatarSessionRef.current = session;
			setAvatarUrl(session.liveUrl);
			const opening = parseOpeningLine(state.program);
			if (opening) {
				await injectMaskyTurn(session.conversationId, opening);
				setAvatarNote("Avatar seller live — opening turn queued (audio ~4s, video ~24s measured).");
			} else {
				setAvatarNote("Avatar seller live — no opening line parsed from the current program.");
			}
		} catch (error) {
			setAvatarNote(`Avatar start failed: ${error instanceof Error ? error.message : String(error)}`);
		} finally {
			setAvatarBusy(false);
		}
	}

	return (
		<section className="sr-fixture sr-demo-controls" aria-label="Demo loop controls">
			<div>
				<strong>DEMO LOOP</strong>
				<span>Plays start → vote “ex” → reveal → buy hands-free. Perform to the seller cue.</span>
			</div>
			<button
				type="button"
				disabled={running}
				onClick={async () => {
					for (const timer of timersRef.current) clearTimeout(timer);
					timersRef.current = [];
					setRunning(true);
					try {
						if (state.phase === "closed") await store.nextSeller();
						await store.startPitch();
					} catch {
						// Already live/ready mismatch — loop timers below are harmless no-ops.
					}
					const after = (ms, fn) => timersRef.current.push(setTimeout(fn, ms));
					after(2500, () => void store.voteTwist("ex").catch(() => {}));
					after(12500, () => void store.buyIn().catch(() => {}));
					after(15000, () => setRunning(false));
				}}
			>
				{running ? "Loop playing…" : "Play demo loop"}
			</button>
			<div className="sr-booth">
				{avatarUrl ? (
					<iframe src={avatarUrl} title="Masky seller avatar (live)" allow="autoplay; encrypted-media; fullscreen" />
				) : null}
				<video ref={videoRef} autoPlay playsInline muted hidden={!camOn || avatarUrl !== null} />
				{camOn || avatarUrl ? null : (
					<div className="sr-booth__idle" aria-hidden="true">
						<span className="sr-booth__lamp">◐</span>
						<span>THE SELLER</span>
					</div>
				)}
				<span className="sr-booth__plate">THE SELLER</span>
			</div>
			<button type="button" onClick={() => void toggleCam()}>
				{camOn ? "Stop seller cam" : "Start seller cam"}
			</button>
			<button type="button" disabled={avatarBusy} onClick={() => void toggleAvatar()}>
				{avatarUrl ? "Stop avatar seller" : "Start avatar seller (Masky pilot)"}
			</button>
			<span className="sr-demo-controls__note">{camNote}</span>
			<span className="sr-demo-controls__note">{avatarNote}</span>
			<div className="sr-confetti" ref={confettiRef} aria-hidden="true" />
		</section>
	);
}

function ShowrunnerSpike({ store, telemetry, demo = false }) {
	const state = useStoreSnapshot(store);
	// Shared-element reveal (spike/demo surfaces): the chosen twist card
	// flies from the audience panel into the projector takeover. Separate
	// room devices cannot share geometry, so there the takeover slam alone
	// carries the beat.
	const [flip, setFlip] = useState(null);
	const flipCardRef = useRef(null);
	const trackedTwistRef = useRef(null);
	const prevRevealedRef = useRef(state.twistRevealed);
	useEffect(() => {
		if (state.twistRevealed) return undefined;
		const id = state.myTwistVote ?? state.twistWinner ?? state.fallbackTwistId;
		if (!id) return undefined;
		const timer = setInterval(() => {
			const el = document.querySelector(`[data-twist-option="${id}"]`);
			if (el) {
				const r = el.getBoundingClientRect();
				trackedTwistRef.current = {
					id,
					rect: { x: r.x, y: r.y, w: r.width, h: r.height },
					label: el.querySelector("strong")?.textContent || id.toUpperCase(),
				};
			}
		}, 200);
		return () => clearInterval(timer);
	}, [state.twistRevealed, state.myTwistVote, state.twistWinner, state.fallbackTwistId]);
	useEffect(() => {
		const was = prevRevealedRef.current;
		prevRevealedRef.current = state.twistRevealed;
		if (was || !state.twistRevealed || !trackedTwistRef.current) return undefined;
		if (globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return undefined;
		const from = trackedTwistRef.current;
		setFlip(from);
		requestAnimationFrame(() => {
			const clone = flipCardRef.current;
			const target = document.querySelector(".sr-surface--projector .sr-takeover");
			if (!clone || !target) return;
			const t = target.getBoundingClientRect();
			const dx = t.x - from.rect.x;
			const dy = t.y - from.rect.y;
			const sx = t.width / from.rect.w;
			const sy = t.height / from.rect.h;
			clone.animate(
				[
					{ transform: "translate(0,0) scale(1,1)", opacity: 1 },
					{ transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`, opacity: 1 },
				],
				{ duration: 650, easing: "cubic-bezier(0.6, 0, 0.2, 1)", fill: "forwards" },
			);
		});
		const clear = setTimeout(() => setFlip(null), 780);
		return () => clearTimeout(clear);
	}, [state.twistRevealed]);
	const program = state.program ?? SHOWRUNNER_PROGRAM;
	const isStreaming = state.programStatus === "generating";
	return (
		<main className={demo ? "sr-shell sr-shell--demo" : "sr-shell"}>
			{demo ? (<div className="sr-marquee" aria-hidden="true"><span>★ SHOPPING NETWORK ★ LIVE ★ ONE PROMPT · EVERY SCREEN ★</span></div>) : null}
			<header className="sr-hero">
				<div>
					<span className="sr-hero__eyebrow">OPENUI SHOWRUNNER SPIKE</span>
					<h1>One program. Every interface in the room.</h1>
					<p>
						A ShowScript is rendered independently through the official OpenUI renderer for four
						roles. Generated actions mutate one shared local store.
					</p>
				</div>
				<div className="sr-hero__stamp">WILDCARD / {state.programStatus === "generated" ? "GENERATED" : "FIXTURE"}</div>
			</header>

			<ProgramGenerator store={store} />

			{demo ? <DemoControls store={store} /> : null}

			<div className="sr-grid">
				<SurfacePanel surface="projector" title="Projector" note="public stage" store={store} program={program} isStreaming={isStreaming} />
				<SurfacePanel surface="audience" title="Audience phone" note="twist then buy" store={store} program={program} isStreaming={isStreaming} />
				<SurfacePanel surface="seller" title="Seller cue" note="private brief" store={store} program={program} isStreaming={isStreaming} />
				<SurfacePanel surface="host" title="Host console" note="all sections + controls" store={store} program={program} isStreaming={isStreaming} />
			</div>

			{state.actionCounts && state.actionCounts.vote + state.actionCounts.buy + state.actionCounts.start + state.actionCounts.next > 0 ? (
				<p className="sr-actioncounts">
					Generated actions fired — Twist votes ×{state.actionCounts.vote} · Starts ×{state.actionCounts.start} · Buys ×{state.actionCounts.buy} · Next seller ×{state.actionCounts.next}
				</p>
			) : null}
			{flip ? (
				<div
					ref={flipCardRef}
					className="sr-flipclone"
					style={{ left: flip.rect.x, top: flip.rect.y, width: flip.rect.w, height: flip.rect.h }}
					aria-hidden="true"
				>
					{flip.label}
				</div>
			) : null}
			{demo ? null : <FixtureControls telemetry={telemetry} />}

			<details className="sr-source">
				<summary>ShowScript source rendered by every surface</summary>
				<pre>{program}</pre>
			</details>
		</main>
	);
}

export function mountShowrunnerSpike(root) {
	root.textContent = "";
	root.classList.add("showrunner-route");
	const mount = document.createElement("div");
	root.append(mount);
	const store = createShowrunnerStore({ program: SHOWRUNNER_PROGRAM });
	const telemetry = createShowrunnerTelemetry(store);
	const demo = new URLSearchParams(globalThis.location?.search ?? "").get("demo") === "1";
	const reactRoot = createRoot(mount);
	reactRoot.render(<ShowrunnerSpike store={store} telemetry={telemetry} demo={demo} />);
	return () => {
		store.dispose();
		void telemetry.dispose();
		reactRoot.unmount();
		mount.remove();
		root.classList.remove("showrunner-route");
	};
}
