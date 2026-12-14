import { createContext, lazy, Suspense, useContext, useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
	action,
	createLibrary,
	defineAction,
	defineComponent,
	useTriggerAction,
} from "@openuidev/react-lang";
// Lazy react-ui primitives: the validator imports this library for its
// schema, so static react-ui imports would drag the charting graph into
// every showrunner surface load. Dynamic chunks load on first use.
const BarChart = lazy(() => import("@openuidev/react-ui").then((mod) => ({ default: mod.BarChart })));
const UiButton = lazy(() => import("@openuidev/react-ui").then((mod) => ({ default: mod.Button })));
import { z } from "zod/v4";

const ShowrunnerContext = createContext(null);

export function ShowrunnerProvider({ role, store, children }) {
	return <ShowrunnerContext.Provider value={{ role, store }}>{children}</ShowrunnerContext.Provider>;
}

function useShowrunner() {
	const context = useContext(ShowrunnerContext);
	if (!context) throw new Error("Showrunner component used outside its provider");
	return context;
}

function useRole() {
	return useShowrunner().role;
}

function useShowrunnerState() {
	const { store } = useShowrunner();
	return useSyncExternalStore(
		(listener) => store.subscribe(listener),
		() => store.snapshot,
	);
}

function visibleTo(componentRole, surfaceRole) {
	return surfaceRole === "host" || surfaceRole === componentRole;
}

function secondsLeft(state) {
	if (state.phase === "ready") return 30;
	if (!state.endsAt) return null;
	const serverNow = Date.now() + (Number.isFinite(state.clockOffsetMs) ? state.clockOffsetMs : 0);
	return Math.max(0, Math.ceil((state.endsAt - serverNow) / 1000));
}

function telemetryTone(state) {
	const telemetry = state.telemetry;
	if (telemetry.signal === "offline") return "Camera optional";
	if (telemetry.signal === "lost") return "Signal lost";
	if (telemetry.deadAir) return "Dead air";
	if (telemetry.talking === true) return "Voice live";
	return "Listening";
}

export const VoteTwistAction = defineAction({
	name: "VoteTwist",
	description: "Choose which plot twist interrupts the pitch",
	params: z.object({
		twistId: z.string(),
	}),
});

export const BuyInAction = defineAction({
	name: "BuyIn",
	description: "Register this audience member as convinced",
	params: z.object({}),
});

export const StartPitchAction = defineAction({
	name: "StartPitch",
	description: "Start the thirty second seller pitch",
	params: z.object({}),
});

export const NextSellerAction = defineAction({
	name: "NextSeller",
	description: "Advance the same room to the next seller",
	params: z.object({}),
});

const TwistOption = defineComponent({
	name: "TwistOption",
	description: "One audience-selectable plot twist. Label is public; sellerCue is private.",
	props: z.object({
		id: z.string().regex(/^[a-z0-9-]{2,24}$/),
		label: z.string().min(3).max(44),
		sellerCue: z.string().min(3).max(84),
		select: action(),
	}),
	component: ({ props }) => {
		const role = useRole();
		const state = useShowrunnerState();
		const triggerAction = useTriggerAction();
		const isWinningTwist = state.twistRevealed && state.twistWinner === props.id;
		// Once the twist lands, the winning option becomes the broadcast
		// interrupt on the projector and the seller's private cue to improvise.
		if (role === "projector" && isWinningTwist && state.phase === "live") {
			return (
				<div className="sr-takeover" role="status">
					<span>PLOT TWIST</span>
					<strong>{props.label}</strong>
				</div>
			);
		}
		if (role === "seller" && isWinningTwist && state.phase !== "closed") {
			return (
				<aside className="sr-twistcue">
					<span>PLOT TWIST — SELL NOW</span>
					<strong>{props.label}</strong>
					<p>{props.sellerCue}</p>
				</aside>
			);
		}
		if (!visibleTo("audience", role) || state.twistRevealed || state.phase === "closed") return null;
		const selected = state.myTwistVote === props.id || (!state.myTwistVote && state.twistWinner === props.id);
		return (
			<button
				type="button"
				data-twist-option={props.id}
				className={`sr-twist ${selected ? "sr-twist--selected" : ""}`}
				aria-pressed={selected}
				disabled={role === "host"}
				onClick={() => triggerAction(props.label, undefined, props.select)}
			>
				<span className="sr-twist__kicker">PLOT TWIST</span>
				<strong>{props.label}</strong>
				{role === "host" ? <small>Private seller cue: {props.sellerCue}</small> : null}
			</button>
		);
	},
});

const PerformanceTelemetry = defineComponent({
	name: "PerformanceTelemetry",
	description: "Coarse seller performance instrumentation supplied locally by Livewire.",
	props: z.object({
		voiceLabel: z.string().min(2).max(16),
		warmthLabel: z.string().min(2).max(16),
		deadAirLabel: z.string().min(2).max(16),
		brightIdea: z.string().min(3).max(64),
	}),
	component: ({ props }) => {
		const role = useRole();
		const state = useShowrunnerState();
		const telemetry = state.telemetry;
		const warmth = Math.max(0, Math.min(100, telemetry.warmth));
		const active = telemetry.signal !== "offline";
		// Warmth history for the built-in BarChart primitive (react-ui).
		const [history, setHistory] = useState([]);
		const tickRef = useRef(0);
		useEffect(() => {
			if (!active) return;
			setHistory((prev) => {
				const last = prev.at(-1);
				if (last && Math.abs(last.warmth - Math.round(warmth)) < 3) return prev;
				tickRef.current += 1;
				return [...prev.slice(-23), { tick: String(tickRef.current), warmth: Math.round(warmth) }];
			});
		}, [active, warmth]);
		if (!visibleTo("projector", role)) return null;
		// A dead camera card adds noise on the public projector; only surfaces
		// that can run Livewire (host) or an actually-live feed render it.
		if (role === "projector" && !active) return null;
		return (
			<aside className={`sr-telemetry ${active ? "sr-telemetry--active" : ""}`} data-signal={telemetry.signal}>
				<div className="sr-telemetry__row">
					<span>{props.voiceLabel}</span>
					<strong>{telemetryTone(state)}</strong>
				</div>
				<div className="sr-telemetry__row sr-telemetry__row--meter">
					<span>{props.warmthLabel}</span>
					<strong>{active ? `${Math.round(warmth)}%` : "OPTIONAL"}</strong>
				</div>
				<meter className="sr-telemetry__nativemeter" min={0} max={100} value={warmth}>Lamp warmth {Math.round(warmth)}%</meter>
				{active && history.length > 2 ? (
					<Suspense fallback={null}>
						<BarChart
							data={history}
							categoryKey="tick"
							height={84}
							condensed
							legend={false}
							showYAxis={false}
							grid={false}
							customPalette={["#e0641f"]}
						/>
					</Suspense>
				) : (
					<div className="sr-telemetry__meter" aria-hidden="true">
						<span style={{ width: `${warmth}%` }} />
					</div>
				)}
				<div className="sr-telemetry__row">
					<span>{props.deadAirLabel}</span>
					<strong>{active && telemetry.deadAir ? "DRAINING" : "—"}</strong>
				</div>
				<div className="sr-telemetry__bright" aria-live="polite">
					{active && warmth >= 100 ? props.brightIdea : telemetry.signal === "offline" ? "Livewire optional — classic mode continues" : "BRIGHT IDEA LOCKED"}
				</div>
			</aside>
		);
	},
});

const StageScene = defineComponent({
	name: "StageScene",
	description: "Public projector scene for the product pitch.",
	props: z.object({
		productName: z.string().min(3).max(40),
		productPromise: z.string().min(3).max(56),
		visualMotif: z.string().min(1).max(8),
		palette: z.enum(["ember", "cobalt", "verdant", "bone"]),
		countdownLabel: z.string().min(2).max(20),
	}),
	component: ({ props }) => {
		const role = useRole();
		const state = useShowrunnerState();
		if (!visibleTo("projector", role)) return null;
		const remaining = secondsLeft(state);
		return (
			<section className="sr-stage" data-palette={props.palette} data-phase={state.phase}>
				<div className="sr-stage__mast">
					<span>SHOPPING NETWORK</span>
					{state.phase === "live" ? <span className="sr-stage__live">● LIVE</span> : null}
					<b>SELLER {state.sellerNumber}</b>
				</div>
				<div className="sr-stage__product">
					<span className="sr-stage__motif">{props.visualMotif}</span>
					<h1>{props.productName}</h1>
					<p>{props.productPromise}</p>
				</div>
				<div className="sr-stage__dials">
					<div className="sr-stage__dial">
						<span>{props.countdownLabel}</span>
						<div className="sr-stage__ringwrap">
							<svg className="sr-stage__ring" viewBox="0 0 44 44" aria-hidden="true">
								<circle className="sr-stage__ring-bg" cx="22" cy="22" r="19" />
								<line className="sr-stage__ring-spoke" x1="22" y1="4" x2="22" y2="40" />
								<line className="sr-stage__ring-spoke" x1="4" y1="22" x2="40" y2="22" />
								<circle
									className="sr-stage__ring-fg"
									cx="22"
									cy="22"
									r="19"
									strokeDasharray={`${Math.max(0, Math.min(1, (remaining ?? 30) / 30)) * 119.4} 119.4`}
								/>
							</svg>
							<strong>{remaining ?? "--"}</strong>
						</div>
					</div>
					<div className="sr-stage__dial sr-stage__dial--sold">
						<span>SOLD</span>
						<strong key={state.soldCount} className="sr-stage__sold">{state.soldCount}</strong>
						<span className="sr-stage__tally" aria-hidden="true">
							{"▎".repeat(Math.min(state.soldCount, 10))}{state.soldCount > 10 ? `+${state.soldCount - 10}` : ""}
						</span>
					</div>
					<div className="sr-stage__dial">
						<span>TWIST</span>
						<strong>{state.twistRevealed ? state.twistWinner?.toUpperCase() : state.twistWinner ? "CHOSEN" : "VOTING"}</strong>
					</div>
				</div>
				{state.twistRevealed && state.twistCounts && Object.values(state.twistCounts).some((n) => n > 0) ? (
					<div className="sr-stage__tallychart">
						<span className="sr-stage__tallylabel">THE ROOM VOTED</span>
						<Suspense fallback={null}>
							<BarChart
								data={state.twistIds.map((id) => ({ id: id.toUpperCase(), votes: state.twistCounts[id] ?? 0 }))}
								categoryKey="id"
								height={96}
								condensed
								legend={false}
								showYAxis={false}
								grid={false}
								customPalette={["#e0641f", "#2446b8"]}
							/>
						</Suspense>
					</div>
				) : null}
			</section>
		);
	},
});

const SellerBrief = defineComponent({
	name: "SellerBrief",
	description: "Private cue card for the human seller.",
	props: z.object({
		persona: z.string().min(3).max(40),
		hiddenFlaw: z.string().min(3).max(72),
		forbiddenClaim: z.string().min(3).max(72),
		recoveryLine: z.string().min(3).max(80),
	}),
	component: ({ props }) => {
		const role = useRole();
		const state = useShowrunnerState();
		if (!visibleTo("seller", role)) return null;
		// Progressive disclosure: persona first, flaw when live, tripwires
		// (forbidden claim + recovery) only inside the cornered cue card.
		return (
			<section className="sr-seller">
				<span className="sr-seller__secret">SELLER ONLY</span>
				<h2>{props.persona}</h2>
				{state.phase === "ready" ? (
					<p className="sr-seller__locked">Unlocks live.</p>
				) : (
					<>
						<dl>
							<div><dt>Hidden flaw</dt><dd>{props.hiddenFlaw}</dd></div>
						</dl>
						<details className="sr-seller__cornered">
							<summary>Cornered? Open the tripwires</summary>
							<dl>
								<div><dt>Never claim</dt><dd>{props.forbiddenClaim}</dd></div>
								<div><dt>If cornered</dt><dd>{props.recoveryLine}</dd></div>
							</dl>
						</details>
					</>
				)}
			</section>
		);
	},
});

const AudienceScene = defineComponent({
	name: "AudienceScene",
	description: "Audience phone interface: twist vote first, then one buyer action.",
	props: z.object({
		twistA: TwistOption.ref,
		twistB: TwistOption.ref,
		buyerActionLabel: z.string().min(2).max(24),
		buyerConfirmation: z.string().min(2).max(52),
		buy: action(),
	}),
	component: ({ props, renderNode }) => {
		const role = useRole();
		const state = useShowrunnerState();
		const triggerAction = useTriggerAction();
		// Projector and seller never see the voting UI, but after the reveal the
		// winning TwistOption renders its takeover/cue on their surfaces.
		if ((role === "projector" || role === "seller") && state.twistRevealed) {
			return (
				<>
					{renderNode(props.twistA)}
					{renderNode(props.twistB)}
				</>
			);
		}
		if (!visibleTo("audience", role)) return null;
		if (state.phase === "closed") {
			return (
				<section className="sr-audience sr-audience--closed">
					<span>FINAL COUNT</span>
					<strong>SOLD {state.soldCount}</strong>
					<p>Stay here for the next seller.</p>
				</section>
			);
		}
		if (!state.twistRevealed) {
			return (
				<section className="sr-audience">
					<span className="sr-audience__eyebrow">YOUR CALL</span>
					<h2>Pick the twist.</h2>
					<div className="sr-audience__choices">{renderNode(props.twistA)}{renderNode(props.twistB)}</div>
				</section>
			);
		}
		return (
			<section className="sr-audience sr-audience--buy">
				<span className="sr-audience__eyebrow">TWIST LIVE</span>
				<h2>{state.boughtByMe ? props.buyerConfirmation : "Convinced?"}</h2>
				<button
					type="button"
					className="sr-buy"
					disabled={state.boughtByMe || state.phase !== "live" || role === "host"}
					onClick={() => triggerAction(props.buyerActionLabel, undefined, props.buy)}
				>
					{state.boughtByMe ? "LOCKED IN" : props.buyerActionLabel}
				</button>
				{state.boughtByMe ? <p>Look up. The room knows.</p> : null}
			</section>
		);
	},
});

const ControlRoom = defineComponent({
	name: "ControlRoom",
	description: "Host controls generated as part of the show program.",
	props: z.object({
		startLabel: z.string().min(2).max(32),
		start: action(),
		nextLabel: z.string().min(2).max(32),
		next: action(),
	}),
	component: ({ props }) => {
		const role = useRole();
		const state = useShowrunnerState();
		const triggerAction = useTriggerAction();
		if (role !== "host") return null;
		return (
			<section className="sr-control">
				<span>DIRECTOR CONTROLS</span>
				<div>
					<Suspense fallback={<button type="button" disabled={state.phase !== "ready"} onClick={() => triggerAction(props.startLabel, undefined, props.start)}>{props.startLabel}</button>}>
						<UiButton variant="primary" size="large" disabled={state.phase !== "ready"} onClick={() => triggerAction(props.startLabel, undefined, props.start)}>{props.startLabel}</UiButton>
					</Suspense>
					<Suspense fallback={<button type="button" disabled={state.phase !== "closed"} onClick={() => triggerAction(props.nextLabel, undefined, props.next)}>{props.nextLabel}</button>}>
						<UiButton variant="secondary" size="large" disabled={state.phase !== "closed"} onClick={() => triggerAction(props.nextLabel, undefined, props.next)}>{props.nextLabel}</UiButton>
					</Suspense>
				</div>
				{state.error ? <p role="status">{state.error}</p> : null}
			</section>
		);
	},
});

const VerdictCard = defineComponent({
	name: "VerdictCard",
	description: "Closing verdict and next seller handoff.",
	props: z.object({
		soldOutLine: z.string().min(3).max(60),
		flopLine: z.string().min(3).max(60),
		nextSellerCue: z.string().min(3).max(64),
	}),
	component: ({ props }) => {
		const role = useRole();
		const state = useShowrunnerState();
		if (!visibleTo("projector", role)) return null;
		if (state.phase !== "closed") return null;
		const sold = state.soldCount > 0;
		return (
			<section className="sr-verdict sr-verdict--closed">
				<span>FINAL VERDICT</span>
				<strong>{sold ? props.soldOutLine : props.flopLine}</strong>
				<p>{props.nextSellerCue}</p>
			</section>
		);
	},
});

const ShowScript = defineComponent({
	name: "ShowScript",
	description: "One generated room-scale game show program.",
	props: z.object({
		stage: StageScene.ref,
		seller: SellerBrief.ref,
		audience: AudienceScene.ref,
		telemetry: PerformanceTelemetry.ref,
		control: ControlRoom.ref,
		verdict: VerdictCard.ref,
	}),
	component: ({ props, renderNode }) => (
		<div className="sr-program">
			{renderNode(props.stage)}
			{renderNode(props.telemetry)}
			{renderNode(props.seller)}
			{renderNode(props.audience)}
			{renderNode(props.control)}
			{renderNode(props.verdict)}
		</div>
	),
});

export const showrunnerLibrary = createLibrary({
	root: "ShowScript",
	components: [ShowScript, StageScene, SellerBrief, AudienceScene, TwistOption, PerformanceTelemetry, ControlRoom, VerdictCard],
	actions: [VoteTwistAction, BuyInAction, StartPitchAction, NextSellerAction],
	componentGroups: [
		{
			name: "Show",
			components: ["ShowScript", "StageScene", "SellerBrief", "AudienceScene", "TwistOption", "PerformanceTelemetry", "ControlRoom", "VerdictCard"],
			notes: [
				"Keep every string short enough to say aloud during a party game.",
				"Use exactly two TwistOption components and wire each to @VoteTwist with its own id.",
				"Never include medical, health, stress, honesty or nervousness claims.",
			],
		},
	],
});
