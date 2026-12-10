import "./stage.css";
import houseMugUrl from "./house-mug.svg";
import { renderJoinQr } from "../remote/qr.js";

const CUE_PERFORMER = "Performer cue";
const CUE_AUDIENCE = "Audience cue";

const CHANNELS = {
	news: {
		theme: "pt-stage--news",
		ch: "CH 01",
		name: "NEWS",
		headline: "LOCAL MUG REFUSES TO COMMENT",
		cue: "Be the anchor. Interview the mug.",
		note: "BREAKING DESK",
		fig: "Exhibit A - the mug in question",
		cueLabel: CUE_PERFORMER,
	},
	wildlife: {
		theme: "pt-stage--wildlife",
		ch: "CH 02",
		name: "WILDLIFE",
		headline: "Fig. 01: the common desk mug",
		cue: "Be the naturalist. Narrate its movements.",
		note: "FIELD OBSERVATION",
		fig: "Fig. 01 - specimen, undisturbed",
		cueLabel: CUE_PERFORMER,
	},
};

const STANDBY = {
	join: {
		theme: "",
		ch: "CH 00",
		name: "STANDBY",
		headline: "THE AUDIENCE PICKS THE CHANNEL",
		cue: "Give someone the mug. Ask them to sell it. Then open voting.",
		note: "ROOM OPEN",
		fig: "The house mug - awaiting judgement",
		cueLabel: "Host cue",
	},
	vote: {
		theme: "",
		ch: "CH 00",
		name: "STANDBY",
		headline: "VOTE OPEN - CHANNEL UNDECIDED",
		cue: "On your phone, tap the channel you want.",
		note: "POLL RUNNING",
		fig: "The house mug - awaiting judgement",
		cueLabel: CUE_AUDIENCE,
	},
	waiting: {
		theme: "",
		ch: "CH 00",
		name: "RESULT",
		headline: "AWAITING OFFICIAL RESULT",
		cue: "Hold position - result incoming.",
		note: "TALLY PENDING",
		fig: "The house mug - awaiting judgement",
		cueLabel: CUE_PERFORMER,
	},
};

const QR_SIZE = 208;
const SYNC_ERROR = "Room sync interrupted; waiting to reconnect.";
const ACTION_ERROR = "That did not take - press again to retry.";
const IMAGE_TYPES = "image/jpeg,image/png,image/webp";

function safeUrl(raw) {
	if (!raw || typeof raw !== "string") return null;
	try {
		const url = new URL(raw, window.location.href);
		return url.protocol === "http:" || url.protocol === "https:" ? url.href : null;
	} catch {
		return null;
	}
}

const SPRIG =
	'<svg width="70" height="70" viewBox="0 0 70 70" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M8 62 C20 44 34 30 58 14"/><path d="M18 50 C14 44 14 38 18 34 C22 40 22 46 18 50 Z"/><path d="M30 40 C26 34 27 28 31 24 C35 30 34 36 30 40 Z"/><path d="M44 30 C41 24 42 18 47 15 C50 21 48 27 44 30 Z"/></svg>';

function buildMonitor(root, modeLabel) {
	const el = document.createElement("section");
	el.className = "pt-stage";
	el.setAttribute("aria-label", "plotwist stage monitor");
	el.innerHTML = `
		<header class="pt-stage__mast">
			<div class="pt-stage__brand">
				<span class="pt-stage__word">plotwist</span>
				<span class="pt-stage__bug" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
			</div>
			<div class="pt-stage__service">
				<span class="pt-stage__service-label">Broadcast service</span>
				<span class="pt-stage__lamp" aria-hidden="true"></span>
				<span class="pt-stage__mode"></span>
			</div>
		</header>
		<div class="pt-stage__screen">
			<div class="pt-stage__strap">
				<span class="pt-stage__ch"></span>
				<span class="pt-stage__channel"></span>
				<span class="pt-stage__strap-note"></span>
			</div>
			<div class="pt-stage__field">
				<figure class="pt-stage__art">
					<span class="pt-stage__tick" aria-hidden="true"></span>
					${SPRIG.replace("<svg ", '<svg class="pt-stage__sprig pt-stage__sprig--tr" ')}
					<div class="pt-stage__subject">
						<img class="pt-stage__mug" alt="The house mug: a woodcut ceramic mug in ochre glaze">
						<span class="pt-stage__prop" hidden><img alt="Host-submitted prop photo"></span>
						<svg class="pt-stage__anno" viewBox="-8 55 398 330" preserveAspectRatio="none" aria-hidden="true">
							<path class="pt-stage__anno-line" d="M345 207 L376 232 V353 L232 382" pathLength="1" fill="none"/>
							<circle class="pt-stage__anno-dot" cx="345" cy="207" r="7"/>
						</svg>
					</div>
					<div class="pt-stage__ident" hidden></div>
					${SPRIG.replace("<svg ", '<svg class="pt-stage__sprig pt-stage__sprig--bl" ')}
					<figcaption class="pt-stage__fig"></figcaption>
				</figure>
				<div class="pt-stage__copy">
					<h1 class="pt-stage__headline"></h1>
					<dl class="pt-stage__meta">
						<div><dt>Room</dt><dd class="pt-stage__meta-room">-</dd></div>
						<div><dt>Round</dt><dd class="pt-stage__meta-round">-</dd></div>
						<div><dt>Prop</dt><dd class="pt-stage__meta-prop">House mug</dd></div>
					</dl>
					<div class="pt-stage__join" hidden>
						<div class="pt-stage__qr"></div>
						<div class="pt-stage__join-copy">
							<div class="pt-stage__join-title">Scan to use your phone as a remote</div>
							<div class="pt-stage__join-hint">Or enter the room code on the homepage.</div>
						</div>
					</div>
				</div>
			</div>
			<div class="pt-stage__cue">
				<span class="pt-stage__cue-label"></span>
				<span class="pt-stage__cue-text"></span>
			</div>
		</div>
		<footer class="pt-stage__controls">
			<span class="pt-stage__premise"></span>
			<span class="pt-stage__status" role="status" aria-live="polite"></span>
		</footer>`;

	root.append(el);

	return {
		el,
		screen: el.querySelector(".pt-stage__screen"),
		mode: el.querySelector(".pt-stage__mode"),
		ch: el.querySelector(".pt-stage__ch"),
		channel: el.querySelector(".pt-stage__channel"),
		note: el.querySelector(".pt-stage__strap-note"),
		headline: el.querySelector(".pt-stage__headline"),
		cueWrap: el.querySelector(".pt-stage__cue"),
		cue: el.querySelector(".pt-stage__cue-text"),
		cueLabel: el.querySelector(".pt-stage__cue-label"),
		fig: el.querySelector(".pt-stage__fig"),
		ident: el.querySelector(".pt-stage__ident"),
		copy: el.querySelector(".pt-stage__copy"),
		mug: el.querySelector(".pt-stage__mug"),
		prop: el.querySelector(".pt-stage__prop"),
		propImg: el.querySelector(".pt-stage__prop img"),
		meta: el.querySelector(".pt-stage__meta"),
		metaRoom: el.querySelector(".pt-stage__meta-room"),
		metaRound: el.querySelector(".pt-stage__meta-round"),
		metaProp: el.querySelector(".pt-stage__meta-prop"),
		join: el.querySelector(".pt-stage__join"),
		qr: el.querySelector(".pt-stage__qr"),
		controls: el.querySelector(".pt-stage__controls"),
		premise: el.querySelector(".pt-stage__premise"),
		status: el.querySelector(".pt-stage__status"),
		init() {
			this.mug.src = houseMugUrl;
			this.mode.textContent = modeLabel;
		},
	};
}

function applyScene(ui, scene) {
	ui.el.classList.remove("pt-stage--news", "pt-stage--wildlife");
	if (scene.theme) ui.el.classList.add(scene.theme);
	ui.ch.textContent = scene.ch;
	ui.channel.textContent = scene.name;
	ui.note.textContent = scene.note;
	ui.headline.textContent = scene.headline;
	ui.cue.textContent = scene.cue;
	ui.cueLabel.textContent = scene.cueLabel;
	ui.fig.textContent = scene.fig;
	if (scene.theme) {
		/* Official cut: headline becomes the lower-third / specimen tag under
		   the anchored subject; the performer cue joins the copy column. */
		ui.ident.append(ui.headline);
		ui.ident.hidden = false;
		ui.copy.append(ui.cueWrap);
	} else {
		ui.copy.prepend(ui.headline);
		ui.ident.hidden = true;
		ui.screen.append(ui.cueWrap);
	}
}

/* Replay the cut animation only when the class is (re)added; CSS keeps it
   to one finite pass and honours prefers-reduced-motion. */
function animateCut(ui) {
	ui.el.classList.remove("pt-stage--animate");
	void ui.el.offsetWidth;
	ui.el.classList.add("pt-stage--animate");
}

function makeButton(label, onPress, className = "") {
	const btn = document.createElement("button");
	btn.type = "button";
	btn.className = `pt-stage__btn ${className}`.trim();
	btn.textContent = label;
	btn.addEventListener("click", onPress);
	return btn;
}

/* ------------------------------------------------------------------ */
/* Host stage                                                          */
/* ------------------------------------------------------------------ */

export function mountStage(root, show) {
	if (show.snapshot?.mode === "demo") return mountPreview(root);

	const ui = buildMonitor(root, "On air");
	ui.init();

	let disposed = false;
	let pending = false;
	let unsubscribe = null;
	let qrCleanup = null;
	let lastPhase = "";
	let lastRoundId = "";
	let lastScene = null;
	let lastQrKey = "";
	let lastProp = "";
	let lastRevealKey = "";
	let syncError = false;
	let actionFailed = false;
	let actionKey = "";
	let actionBtn = null;
	let fileInput = null;

	const syncStatus = () => {
		ui.status.textContent = syncError ? SYNC_ERROR : actionFailed ? ACTION_ERROR : "";
	};

	const syncPending = () => {
		if (actionBtn) actionBtn.disabled = pending;
		if (fileInput) fileInput.disabled = pending;
	};

	const runAction = (action) => {
		if (pending || disposed || typeof action !== "function") return;
		pending = true;
		actionKey = `${lastPhase}|${lastRoundId}`;
		actionFailed = false;
		syncPending();
		Promise.resolve()
			.then(action)
			.then(() => {
				actionFailed = false;
			})
			.catch(() => {
				actionFailed = actionKey === `${lastPhase}|${lastRoundId}`;
			})
			.finally(() => {
				pending = false;
				if (!disposed) {
					syncPending();
					syncStatus();
				}
			});
	};

	const CONTROLS = {
		join: { label: "Open voting", run: () => show.openVote() },
		vote: { label: "Close vote & reveal", run: () => show.reveal() },
		reveal: { label: "Pass the mug", run: () => show.replay() },
	};

	function rebuildControls(phase) {
		for (const node of ui.controls.querySelectorAll("button,label")) node.remove();
		actionBtn = null;
		fileInput = null;
		const def = CONTROLS[phase];
		if (def) {
			actionBtn = makeButton(def.label, () => runAction(def.run), "pt-stage__btn--primary");
			ui.controls.append(actionBtn);
		}
		if (phase === "join" && typeof show.uploadProp === "function") {
			const label = document.createElement("label");
			label.className = "pt-stage__btn pt-stage__file";
			label.textContent = "Use a mug photo";
			fileInput = document.createElement("input");
			fileInput.type = "file";
			fileInput.accept = IMAGE_TYPES;
			fileInput.setAttribute("aria-label", "Use a mug photo");
			fileInput.addEventListener("change", () => {
				const file = fileInput.files?.[0];
				fileInput.value = "";
				if (file) runAction(() => show.uploadProp(file));
			});
			label.append(fileInput);
			ui.controls.append(label);
		}
		syncPending();
	}

	function updateProp(snap) {
		const url = safeUrl(snap.propUrl);
		if (url === lastProp) return;
		lastProp = url;
		if (!url) {
			ui.prop.hidden = true;
			ui.mug.removeAttribute("aria-hidden");
			ui.propImg.removeAttribute("src");
			ui.metaProp.textContent = "House mug";
			return;
		}
		ui.metaProp.textContent = "Host photo";
		ui.mug.setAttribute("aria-hidden", "true");
		ui.propImg.src = url;
		ui.prop.hidden = false;
	}

	ui.propImg.addEventListener("error", () => {
		ui.prop.hidden = true;
		ui.mug.removeAttribute("aria-hidden");
		ui.metaProp.textContent = "House mug";
	});

	function updateJoin(snap, showJoin) {
		ui.join.hidden = !showJoin;
		if (!showJoin) return;
		const joinUrl = safeUrl(snap.joinUrl);
		const key = `${joinUrl || ""}|${snap.roomCode || ""}`;
		if (key !== lastQrKey) {
			lastQrKey = key;
			if (qrCleanup) qrCleanup();
			qrCleanup = renderJoinQr(ui.qr, { ...snap, joinUrl }, { size: QR_SIZE, caption: true });
		}
	}

	function render(snap) {
		if (disposed || !snap) return;
		const phase = snap.phase || "join";
		const roundId = snap.roundId ? String(snap.roundId) : "";
		const channel =
			phase === "reveal" && Object.hasOwn(CHANNELS, snap.winner) ? CHANNELS[snap.winner] : null;
		const scene = phase === "reveal" ? (channel ?? STANDBY.waiting) : (STANDBY[phase] ?? STANDBY.join);
		const isOfficial = channel !== null;
		const revealKey = isOfficial ? `${roundId}|${snap.winner}` : "";
		const firstCut = isOfficial && lastPhase !== "" && revealKey !== lastRevealKey;
		if (isOfficial) lastRevealKey = revealKey;
		if (scene !== lastScene) {
			lastScene = scene;
			applyScene(ui, scene);
		}
		if (firstCut) animateCut(ui);
		if (roundId !== lastRoundId || phase !== lastPhase) actionFailed = false;
		lastRoundId = roundId;
		lastPhase = phase;
		syncError = !!snap.error;
		ui.metaRoom.textContent = snap.roomCode || "-";
		ui.metaRound.textContent = roundId ? roundId.slice(0, 8) : "-";
		updateProp(snap);
		updateJoin(snap, phase === "join" || phase === "vote");
		if (phase !== ui.controls.dataset.phase) {
			ui.controls.dataset.phase = phase;
			rebuildControls(phase);
		}
		syncStatus();
	}

	unsubscribe = show.subscribe(render) || null;

	return () => {
		if (disposed) return;
		disposed = true;
		if (typeof unsubscribe === "function") unsubscribe();
		if (qrCleanup) qrCleanup();
		ui.el.remove();
	};
}

/* ------------------------------------------------------------------ */
/* Solo preview                                                        */
/* ------------------------------------------------------------------ */

/* Paired "who does what" lines shown next to the cut button after each
   manual cut — the solo visitor is both roles here. */
const PREVIEW_RESULT = {
	news: {
		onair: "News is on air.",
		teller: "Storyteller: “We go live to the mug.”",
		crowd: "Audience: Shout a question.",
	},
	wildlife: {
		onair: "Wildlife is on air.",
		teller: "Storyteller: “Here we see the common desk mug…”",
		crowd: "Audience: Make jungle noises.",
	},
};

export function mountPreview(root, { onHost, onJoin, joinOpen = false } = {}) {
	const ui = buildMonitor(root, "Solo demo");
	ui.init();
	ui.el.classList.add("pt-stage--preview");
	ui.meta.hidden = true;
	ui.controls.hidden = true;
	ui.cueWrap.hidden = true;

	let disposed = false;
	let current = "news";

	applyScene(ui, CHANNELS[current]);

	/* Station card between the masthead and the screen: the remote you hold
	   plus the way into a real room. */
	const deck = document.createElement("section");
	deck.className = "pt-deck";

	const kicker = document.createElement("p");
	kicker.className = "pt-deck__kicker";
	kicker.textContent = "CHANNEL GAME · SOLO DEMO";

	const title = document.createElement("h2");
	title.className = "pt-deck__title";
	title.textContent = "You have the remote.";

	const intro = document.createElement("p");
	intro.className = "pt-deck__intro";
	intro.textContent =
		"Someone is trying to sell you this mug. Turn their pitch into a wildlife documentary.";

	const cutBtn = makeButton(
		"Cut to Wildlife",
		() => {
			if (disposed) return;
			current = current === "news" ? "wildlife" : "news";
			applyScene(ui, CHANNELS[current]);
			animateCut(ui);
			intro.textContent =
				"In a live room, one person tells the story. Everyone else votes on their phones.";
			cutBtn.textContent = `Cut to ${current === "news" ? "Wildlife" : "News"}`;
			const res = PREVIEW_RESULT[current];
			onair.textContent = res.onair;
			teller.textContent = res.teller;
			crowd.textContent = res.crowd;
			result.hidden = false;
		},
		"pt-stage__btn--primary pt-deck__cut",
	);

	const result = document.createElement("div");
	result.className = "pt-deck__result";
	result.setAttribute("role", "status");
	result.setAttribute("aria-live", "polite");
	result.hidden = true;
	const onair = document.createElement("p");
	onair.className = "pt-deck__onair";
	const teller = document.createElement("p");
	teller.className = "pt-deck__line pt-deck__line--teller";
	const crowd = document.createElement("p");
	crowd.className = "pt-deck__line pt-deck__line--crowd";
	result.append(onair, teller, crowd);

	const links = document.createElement("div");
	links.className = "pt-deck__links";

	if (typeof onHost === "function") {
		const hostBtn = makeButton("Host on a big screen", () => onHost(), "pt-deck__link");
		links.append(hostBtn);
	}

	if (typeof onJoin === "function") {
		const details = document.createElement("details");
		details.className = "pt-deck__join";
		details.open = joinOpen;
		const summary = document.createElement("summary");
		summary.textContent = "Enter a room code";
		const form = document.createElement("form");
		form.noValidate = true;
		const label = document.createElement("label");
		label.htmlFor = "pt-join-code";
		label.textContent = "Room code";
		const input = document.createElement("input");
		input.id = "pt-join-code";
		input.name = "code";
		input.type = "text";
		input.autocomplete = "off";
		input.autocapitalize = "characters";
		input.maxLength = 8;
		input.setAttribute("aria-describedby", "pt-join-hint");
		const hint = document.createElement("p");
		hint.id = "pt-join-hint";
		hint.className = "pt-deck__hint";
		hint.textContent = "8 letters or numbers";
		const error = document.createElement("p");
		error.className = "pt-deck__error";
		error.setAttribute("role", "alert");
		error.textContent = "Enter the 8 letters or numbers shown on the host screen.";
		error.hidden = true;
		const submit = document.createElement("button");
		submit.type = "submit";
		submit.className = "pt-stage__btn pt-stage__btn--primary";
		submit.textContent = "Join room";
		form.append(label, input, hint, submit, error);
		form.addEventListener("submit", (e) => {
			e.preventDefault();
			if (onJoin(input.value)) {
				error.hidden = true;
			} else {
				error.hidden = false;
			}
		});
		details.append(summary, form);
		links.append(details);
	}

	deck.append(kicker, title, intro, cutBtn, result, links);
	ui.screen.before(deck);
	if (joinOpen) deck.querySelector("#pt-join-code")?.focus();

	return () => {
		if (disposed) return;
		disposed = true;
		ui.el.remove();
	};
}
