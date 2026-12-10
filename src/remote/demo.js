/**
 * Local stand-in for the shared show interface (Agent B's lane).
 * Lets Agents A/C and the human playtest the room flow with zero cloud:
 *
 *   const show = createDemoShow();
 *   mountRemote(remoteRoot, show);
 *
 * Phases: join → vote → reveal, driven by the host helpers below.
 * vote() resolves immediately and records the pick as myVote so refresh
 * restore can be exercised against it too.
 */

const EXAMPLE_JOIN_URL = "https://plotwist.example/r/DEMO";

export function createDemoShow(opts = {}) {
	const listeners = new Set();
	let round = 0;
	let state = {
		roomCode: opts.roomCode ?? "DEMO",
		joinUrl: opts.joinUrl ?? EXAMPLE_JOIN_URL,
		roundId: "demo-round-1",
		phase: "join",
		propUrl: null,
		winner: null,
		myVote: null,
	};

	const emit = () => {
		const snap = { ...state };
		for (const fn of listeners) fn(snap);
	};

	return {
		subscribe(render) {
			listeners.add(render);
			render({ ...state });
			return () => listeners.delete(render);
		},
		async vote(channel) {
			if (state.phase !== "vote") throw new Error("vote is closed");
			if (channel !== "news" && channel !== "wildlife") throw new Error("unknown channel");
			state = { ...state, myVote: channel };
			emit();
		},
		openVote() {
			state = { ...state, phase: "vote", winner: null };
			emit();
		},
		reveal(winner = "news") {
			state = { ...state, phase: "reveal", winner };
			emit();
		},
		replay() {
			round += 1;
			state = {
				...state,
				roundId: `demo-round-${round + 1}`,
				phase: "vote",
				winner: null,
				myVote: null,
			};
			emit();
		},
		backToJoin() {
			state = { ...state, phase: "join", winner: null, myVote: null };
			emit();
		},
		get snapshot() {
			return { ...state };
		},
	};
}
