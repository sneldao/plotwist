// Voice highway — the performer feedback centrepiece.
// A scrolling amplitude ribbon: your voice (or your held projection) drawn
// as a living waveform, SingStar-style. The visualisation is input-state
// honest: mic draws the true RMS level, hold-to-project draws the projection
// state as a steady synthetic band. It never fabricates audio.
//
// Usage:
//   const highway = createVoiceHighway(canvas, () => ({ level, danger, live }));
//   The getter runs every animation frame; level is 0..1.

const HISTORY_SECONDS = 8;
const FPS = 60;

export function createVoiceHighway(canvas, getState) {
	const ctx = canvas.getContext("2d");
	const capacity = HISTORY_SECONDS * FPS;
	const samples = new Float32Array(capacity);
	let head = 0;
	let raf = 0;
	let lastTime = 0;

	function resize() {
		const rect = canvas.getBoundingClientRect();
		const dpr = Math.min(2, globalThis.devicePixelRatio || 1);
		const w = Math.max(1, Math.round(rect.width * dpr));
		const h = Math.max(1, Math.round(rect.height * dpr));
		if (canvas.width !== w || canvas.height !== h) {
			canvas.width = w;
			canvas.height = h;
		}
	}

	function draw(now) {
		raf = requestAnimationFrame(draw);
		if (!canvas.isConnected) return;
		resize();
		const dt = lastTime ? Math.min(0.1, (now - lastTime) / 1000) : 0.016;
		lastTime = now;

		const state = getState() || { level: 0, danger: false, live: false };
		const target = state.live ? state.level : 0;
		const current = samples[(head + capacity - 1) % capacity] || 0;
		samples[head] = current + (target - current) * Math.min(1, dt * 14);
		head = (head + 1) % capacity;

		const w = canvas.width;
		const h = canvas.height;
		ctx.clearRect(0, 0, w, h);
		const mid = h / 2;
		const accent = state.danger ? "#d63d2a" : getComputedStyle(canvas).color || "#e0641f";

		ctx.strokeStyle = "rgba(246, 234, 208, 0.14)";
		ctx.lineWidth = Math.max(1, h * 0.01);
		ctx.beginPath();
		ctx.moveTo(0, mid);
		ctx.lineTo(w, mid);
		ctx.stroke();

		// Frequency texture: bass swells the ribbon's amplitude, treble
		// crackles its edges. A voice with body reads physically different
		// from a thin one — the highway embodies, not just displays.
		const bass = state.bass || 0;
		const treble = state.treble || 0;
		const tNow = now / 1000;

		ctx.beginPath();
		for (let i = 0; i < capacity; i++) {
			const s = samples[(head + i) % capacity];
			const x = (i / capacity) * w;
			const ripple = 1 + bass * 0.45 * Math.sin((i / capacity) * 21 + tNow * 6);
			const jitter = treble * (h * 0.05) * Math.sin((i / capacity) * 160 + tNow * 31);
			const amp = Math.max(s * 0.9, 0.015) * (h * 0.46) * ripple + jitter;
			ctx.lineTo(x, mid - amp);
		}
		for (let i = capacity - 1; i >= 0; i--) {
			const s = samples[(head + i) % capacity];
			const x = (i / capacity) * w;
			const ripple = 1 + bass * 0.45 * Math.sin((i / capacity) * 21 + tNow * 6);
			const jitter = treble * (h * 0.05) * Math.sin((i / capacity) * 160 + tNow * 31);
			const amp = Math.max(s * 0.9, 0.015) * (h * 0.46) * ripple - jitter;
			ctx.lineTo(x, mid + amp);
		}
		ctx.closePath();
		ctx.fillStyle = accent;
		ctx.globalAlpha = state.live ? 0.92 : 0.35;
		ctx.fill();
		ctx.globalAlpha = 1;

		// Treble crackle: a sparse bright thread along the top edge when the
		// voice has air in it.
		if (state.live && treble > 0.08) {
			ctx.beginPath();
			for (let i = 0; i < capacity; i += 2) {
				const s = samples[(head + i) % capacity];
				const x = (i / capacity) * w;
				const ripple = 1 + bass * 0.45 * Math.sin((i / capacity) * 21 + tNow * 6);
				const jitter = treble * (h * 0.05) * Math.sin((i / capacity) * 160 + tNow * 31);
				const amp = Math.max(s * 0.9, 0.015) * (h * 0.46) * ripple + jitter;
				ctx.lineTo(x, mid - amp);
			}
			ctx.strokeStyle = "rgba(246, 234, 208, 0.5)";
			ctx.lineWidth = Math.max(1, h * 0.008);
			ctx.globalAlpha = Math.min(1, treble * 1.6);
			ctx.stroke();
			ctx.globalAlpha = 1;
		}
	}

	raf = requestAnimationFrame(draw);

	return {
		dispose() {
			cancelAnimationFrame(raf);
		},
	};
}
