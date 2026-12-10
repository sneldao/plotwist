import "./remote.css";
import { renderJoinQr, renderQr } from "./qr.js";

export { renderJoinQr, renderQr };

const CHANNELS = {
	news: {
		kicker: "● LIVE",
		name: "NEWS",
		icon: "📰",
		buttonHint: "Breaking the mug story",
		stageLine: "“LOCAL MUG REFUSES TO COMMENT”",
		role: "PRESS: shout a question.",
	},
	wildlife: {
		kicker: "FIG. 01",
		name: "WILDLIFE",
		icon: "🌿",
		buttonHint: "Nature documentary",
		stageLine: "“Fig. 01: the common desk mug”",
		role: "FIELD CREW: make jungle noises.",
	},
};

const voteKey = (roundId) => `plotwist.vote.${roundId ?? "lobby"}`;

function readStoredVote(roundId) {
	try {
		return localStorage.getItem(voteKey(roundId));
	} catch {
		return null;
	}
}

function storeVote(roundId, channel) {
	try {
		localStorage.setItem(voteKey(roundId), channel);
	} catch {
		/* private mode — the visible state still updates */
	}
}

function buzz(pattern) {
	try {
		if (typeof navigator !== "undefined" && "vibrate" in navigator) {
			navigator.vibrate(pattern);
		}
	} catch {
		/* haptics are best-effort */
	}
}

/**
 * Mount the audience remote into `root`.
 *
 * @param {HTMLElement} root
 * @param {object} show — the shared show interface supplied by Agent B:
 *   show.subscribe(render) replays the current snapshot immediately and
 *   pushes updates; show.vote(channel) returns a promise. Snapshots carry
 *   { roomCode, joinUrl, roundId, phase, propUrl, winner, myVote? }.
 *   When `show` is nullish, the remote renders a static demo of the vote
 *   phase so the surface can be playtested before cloud setup lands.
 * @returns {() => void} unmount function.
 */
export function mountRemote(root, show) {
	let snapshot = null;
	let selected = null;
	let voting = null;
	let voteError = null;
	let restored = false;
	let unsub = null;
	let dead = false;

	root.innerHTML = "";
	root.classList.add("plotwist-remote");

	const roomBar = document.createElement("div");
	roomBar.className = "pw-room";

	const main = document.createElement("div");
	main.className = "pw-main";

	const status = document.createElement("p");
	status.className = "pw-status";
	status.setAttribute("role", "status");
	status.setAttribute("aria-live", "polite");

	root.append(roomBar, status, main);

	function setStatus(text, tone = "") {
		status.textContent = text;
		if (tone) status.dataset.tone = tone;
		else delete status.dataset.tone;
	}

	function renderRoomBar() {
		roomBar.innerHTML = "";
		const label = document.createElement("span");
		label.textContent = snapshot?.roomCode ? "You’re in" : "plotwist";
		const code = document.createElement("span");
		code.className = "pw-room-code";
		code.textContent = snapshot?.roomCode ?? "····";
		roomBar.append(label, code);
	}

	function renderChoices() {
		const wrap = document.createElement("div");
		wrap.className = "pw-choices";
		wrap.dataset.voted = selected ? "true" : "false";

		const interactive = snapshot?.phase === "vote" && !voting;

		for (const [channel, meta] of Object.entries(CHANNELS)) {
			const btn = document.createElement("button");
			btn.type = "button";
			btn.className = `pw-choice pw-choice-${channel === "news" ? "news" : "wild"}`;
			btn.dataset.channel = channel;
			btn.setAttribute("aria-pressed", selected === channel ? "true" : "false");
			btn.disabled = !interactive;

			const kicker = document.createElement("span");
			kicker.className = "pw-choice-kicker";
			kicker.textContent = `${meta.icon} ${meta.kicker}`;

			const name = document.createElement("span");
			name.className = "pw-choice-name";
			name.textContent = meta.name;

			const hint = document.createElement("span");
			hint.className = "pw-choice-hint";
			hint.textContent =
				voting === channel ? "Sending…" : selected === channel ? "✓ Your pick — tap the other to switch" : meta.buttonHint;

			btn.append(kicker, name, hint);
			btn.addEventListener("click", () => castVote(channel));
			wrap.append(btn);
		}
		return wrap;
	}

	async function castVote(channel) {
		if (snapshot?.phase !== "vote" || voting) return;
		voting = channel;
		voteError = null;
		paint();
		try {
			await show?.vote?.(channel);
			if (dead) return;
			selected = channel;
			storeVote(snapshot?.roundId, channel);
			buzz(15);
			setStatus("Vote landed — look back up. 👀", "good");
		} catch {
			if (dead) return;
			voteError = channel;
			setStatus("Couldn’t reach the room — tap again to retry.", "bad");
			buzz([30, 40, 30]);
		} finally {
			voting = null;
			if (!dead) paint();
		}
	}

	function paint() {
		if (dead) return;
		renderRoomBar();
		main.innerHTML = "";

		if (!snapshot) {
			setStatus("Connecting to the room…");
			const p = document.createElement("p");
			p.className = "pw-title";
			p.textContent = "Look up at the projector.";
			main.append(p);
			return;
		}

		const phase = snapshot.phase ?? "join";

		if (phase === "join") {
			const eyebrow = document.createElement("p");
			eyebrow.className = "pw-eyebrow";
			eyebrow.textContent = "YOU’RE IN — FIRST VOTE OPENS SOON";
			const title = document.createElement("p");
			title.className = "pw-title";
			title.textContent = "Look up. When the host opens the vote, tap a channel.";
			main.append(eyebrow, title, renderChoices());
			if (!selected) setStatus("Get ready — pick NEWS or WILDLIFE when it opens.");
			return;
		}

		if (phase === "vote") {
			const eyebrow = document.createElement("p");
			eyebrow.className = "pw-eyebrow";
			eyebrow.textContent = "VOTE NOW — PICK A CHANNEL";
			main.append(eyebrow, renderChoices());
			if (voteError && !voting) {
				/* status already explains the retry */
			} else if (!selected && !voting) {
				setStatus("One tap. Then look back up at the performer.");
			}
			return;
		}

		if (phase === "reveal") {
			const winner = snapshot.winner;
			const meta = winner ? CHANNELS[winner] : null;
			const card = document.createElement("div");
			card.className = "pw-cue";

			const eyebrow = document.createElement("p");
			eyebrow.className = "pw-eyebrow";
			eyebrow.textContent = winner ? "THE ROOM CHOSE" : "LOOK UP";

			const role = document.createElement("p");
			role.className = "pw-cue-role";
			role.textContent = meta ? `${meta.icon} ${meta.role}` : "The reveal is on the projector.";

			card.append(eyebrow, role);

			if (meta?.stageLine) {
				const stage = document.createElement("p");
				stage.className = "pw-cue-stage";
				stage.textContent = `On stage: ${meta.stageLine}`;
				card.append(stage);
			}

			if (winner && selected) {
				const me = document.createElement("p");
				me.className = "pw-cue-me";
				me.textContent =
					selected === winner ? "You called it. 🎉" : "The room overruled you — play along. 🎭";
				card.append(me);
			}

			const stay = document.createElement("p");
			stay.className = "pw-stay";
			stay.textContent = "Stay put — the next round starts here. No need to rescan.";

			main.append(card, stay);
			setStatus(winner ? "Now do your part." : "Watch the projector.", "good");
			return;
		}

		setStatus("Look up at the projector.");
	}

	if (!show || typeof show.subscribe !== "function") {
		snapshot = {
			roomCode: "DEMO",
			joinUrl: "",
			roundId: "demo",
			phase: "vote",
			propUrl: null,
			winner: null,
		};
		paint();
		return () => {
			dead = true;
			root.innerHTML = "";
		};
	}

	unsub = show.subscribe((next) => {
		if (dead) return;
		const roundChanged = snapshot?.roundId !== next?.roundId;
		snapshot = next;
		if (roundChanged || selected == null) {
			selected = next?.myVote ?? readStoredVote(next?.roundId);
			restored = false;
			if (selected && next?.phase !== "join") {
				setStatus("Welcome back — your pick is still in. 👀", "good");
				restored = true;
			}
		}
		if (next?.phase === "reveal") {
			voting = null;
			voteError = null;
		}
		if (next?.phase === "vote" && !restored && selected && roundChanged) {
			setStatus("Welcome back — your pick is still in. 👀", "good");
			restored = true;
		}
		paint();
	});

	return () => {
		dead = true;
		try {
			typeof unsub === "function" ? unsub() : unsub?.unsubscribe?.();
		} catch {
			/* unsubscribe is best-effort */
		}
		root.innerHTML = "";
	};
}

export default mountRemote;
