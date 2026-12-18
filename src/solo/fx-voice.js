// Embodiment layer — the performer's voice as physical force.
// Splits the mic analyser into bass/mid/treble band energies with
// attack/release smoothing. When there is no mic, hold-to-project drives
// a synthetic but input-state-honest equivalent: the same band structure,
// derived from the held state, never pretending to be audio.
//
// The bands feed three consumers: the transmission shader (the broadcast
// strains), the stage chrome (rgb-split + grain surge via CSS vars), and
// the voice highway (frequency-textured ribbon).

export function createVoiceBands() {
	const smooth = { level: 0, bass: 0, mid: 0, treble: 0 };
	let freqBuffer = null;

	// Fast attack, slower release — the visual response feels alive but
	// doesn't strobe.
	function ease(key, target, dt) {
		const rate = target > smooth[key] ? 18 : 6;
		smooth[key] += (target - smooth[key]) * Math.min(1, dt * rate);
	}

	function update(dt, { analyser, level, holdActive, now }) {
		if (analyser) {
			if (!freqBuffer || freqBuffer.length !== analyser.frequencyBinCount) {
				freqBuffer = new Uint8Array(analyser.frequencyBinCount);
			}
			analyser.getByteFrequencyData(freqBuffer);
			// fftSize 512 → 256 bins over ~24kHz: bass 1-8, mid 9-60, treble 61-160.
			const band = (lo, hi) => {
				let sum = 0;
				for (let i = lo; i <= hi; i++) sum += freqBuffer[i] || 0;
				return sum / ((hi - lo + 1) * 255);
			};
			ease("bass", Math.min(1, band(1, 8) * 2.2), dt);
			ease("mid", Math.min(1, band(9, 60) * 2.0), dt);
			ease("treble", Math.min(1, band(61, 160) * 2.6), dt);
			ease("level", Math.min(1, level * 5), dt);
		} else if (holdActive) {
			// Synthetic bands from the held state: slow bass swell, mid
			// presence, sparse treble crackle — mirroring how a voice would
			// distribute, but honestly labelled synthetic everywhere it matters.
			const t = now / 1000;
			ease("bass", 0.45 + 0.3 * Math.sin(t * 2.9) * Math.sin(t * 0.7), dt);
			ease("mid", 0.4 + 0.25 * Math.sin(t * 7.3 + 1.7), dt);
			ease("treble", Math.max(0, 0.22 * Math.sin(t * 13.7) * Math.sin(t * 5.3)), dt);
			ease("level", 0.55, dt);
		} else {
			ease("bass", 0, dt);
			ease("mid", 0, dt);
			ease("treble", 0, dt);
			ease("level", 0, dt);
		}
		return smooth;
	}

	return { update, bands: smooth };
}
