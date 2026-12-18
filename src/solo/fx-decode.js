// Authorship layer — text that compiles into existence.
// Every string the showrunner writes descrambles glyph-by-glyph before
// resolving: the interface permanently performs its own generation, which
// is the literal truth of the product — the model really did just write it.
//
// decodeText(node, text) animates node into text. While a decode is in
// flight, direct writes to the node must be suppressed — writeLive() does
// exactly that, so render loops can keep writing every frame without
// stomping the animation.

const GLYPHS = "█▓▒░#%&@$?≠∆◊*+ABDKMPRTXZ01235789";

const active = new WeakMap();

const reduced = () => globalThis.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false;

function scrambleChar() {
	return GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
}

// Animate `node` toward `text`. Each character scrambles for a jittered
// window then locks in, loosely left-to-right but with organic disorder —
// compiled, not typed. Returns immediately; the animation self-manages.
export function decodeText(node, text, { duration = 850, flicker = 2 } = {}) {
	const prior = active.get(node);
	if (prior) prior.cancelled = true;
	if (reduced()) {
		node.textContent = text;
		return;
	}
	const state = { cancelled: false };
	active.set(node, state);

	const chars = [...text];
	// Lock-in time per character: staggered across the duration with jitter,
	// so the string resolves in a wave rather than a rigid sweep.
	const locks = chars.map((_, i) => {
		const spread = chars.length > 1 ? i / (chars.length - 1) : 1;
		return duration * 0.25 + spread * duration * 0.62 + Math.random() * duration * 0.13;
	});
	const startAt = performance.now();
	let frames = 0;

	function tick(now) {
		if (state.cancelled || !node.isConnected) return;
		const elapsed = now - startAt;
		frames++;
		let done = true;
		let out = "";
		for (let i = 0; i < chars.length; i++) {
			const ch = chars[i];
			if (ch === " " || ch === "\n") {
				out += ch;
				continue;
			}
			if (elapsed >= locks[i]) {
				out += ch;
			} else {
				done = false;
				// Flicker throttling: glyphs re-roll every N frames, so the
				// scramble crackles rather than boiling at full frame rate.
				out += frames % flicker === 0 ? scrambleChar() : state.prev?.[i] || scrambleChar();
			}
		}
		if (done) {
			node.textContent = text;
			active.delete(node);
			return;
		}
		state.prev = out;
		node.textContent = out;
		requestAnimationFrame(tick);
	}
	requestAnimationFrame(tick);
}

// Write-through guard for render loops: writes text unless a decode is
// mid-flight on the node, in which case the decode owns the content.
export function writeLive(node, text) {
	if (active.has(node)) return;
	if (node.textContent !== text) node.textContent = text;
}

export function isDecoding(node) {
	return active.has(node);
}
