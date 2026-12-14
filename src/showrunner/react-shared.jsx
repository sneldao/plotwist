import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Renderer } from "@openuidev/react-lang";
import { ThemeProvider } from "@openuidev/react-ui";
import "@openuidev/react-ui/index.css";
import { showrunnerLibrary, ShowrunnerProvider } from "./library.jsx";
import { handleShowrunnerAction } from "./store.js";

// Broadcast theme tokens for @openuidev/react-ui primitives composed inside
// our custom components (Button, BarChart). Only verified token keys.
const BROADCAST_THEME = {
	interactiveAccentDefault: "#e0641f",
	interactiveAccentHover: "#c81f14",
	interactiveAccentPressed: "#a52d16",
	interactiveAccentDisabled: "rgba(29, 24, 18, 0.35)",
};

export function useStoreSnapshot(store) {
	return useSyncExternalStore(
		(listener) => store.subscribe(listener),
		() => store.snapshot,
	);
}

export function SurfacePanel({ surface, title, note, store, program, isStreaming, hideHeader = false }) {
	const [errors, setErrors] = useState([]);
	const snap = useStoreSnapshot(store);
	const [wipe, setWipe] = useState(0);
	const prevBeatRef = useRef({ phase: snap.phase, revealed: snap.twistRevealed });

	// Cover transition: a synchronized wipe across every surface on the two
	// broadcast beats (pitch start, twist reveal) — Interlude-style cover,
	// adapted to phase changes instead of page navigations.
	useEffect(() => {
		const prev = prevBeatRef.current;
		const phaseEdge = prev.phase === "ready" && snap.phase === "live";
		const revealEdge = !prev.revealed && snap.twistRevealed;
		if (phaseEdge || revealEdge) setWipe((count) => count + 1);
		prevBeatRef.current = { phase: snap.phase, revealed: snap.twistRevealed };
	}, [snap.phase, snap.twistRevealed]);

	return (
		<section className={`sr-surface sr-surface--${surface}`}>
			{hideHeader ? null : (
				<header>
					<strong>{title}</strong>
					<span>{note}</span>
				</header>
			)}
			<div className="sr-surface__body">
				<ShowrunnerProvider role={surface} store={store}>
					{program?.trim() ? (
						<ThemeProvider lightTheme={BROADCAST_THEME}>
							<Renderer
								library={showrunnerLibrary}
								response={program}
								isStreaming={isStreaming}
								onAction={(event) => handleShowrunnerAction(store, event)}
								onError={(nextErrors) => setErrors(nextErrors)}
							/>
						</ThemeProvider>
					) : (
						<div className="sr-waiting">Waiting for the showrunner program…</div>
					)}
				</ShowrunnerProvider>
				{isStreaming ? (
					<div className="sr-skeleton" aria-hidden="true">
						<span />
						<span />
						<span />
					</div>
				) : null}
				{wipe > 0 ? <div key={wipe} className="sr-wipe" aria-hidden="true" /> : null}
			</div>
			{!isStreaming && errors.length ? (
				<details className="sr-errors" open>
					<summary>OpenUI parse/runtime errors</summary>
					{errors.map((error) => (
						<p key={`${error.code}-${error.statementId ?? "root"}-${error.message}`}>{error.code}: {error.message}</p>
					))}
				</details>
			) : null}
		</section>
	);
}
