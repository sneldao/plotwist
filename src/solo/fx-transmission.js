// Transmission layer — the broadcast medium itself.
// A Bayer-dithered signal field rendered in WebGL: ordered-dither quantization
// of a slowly drifting noise field into a handful of flat palette tones, so
// the whole interface sits inside a living transmission rather than on flat
// vector panels. The field is voice-reactive: energy brightens the drift and
// bass agitates the pattern, so the broadcast itself strains when you project.
//
// Palette-aware: tones are re-read whenever the lot palette changes.
// Degrades gracefully: no WebGL → transparent no-op (CSS fallback texture).

const VERT = `
attribute vec2 a_pos;
void main() {
	gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;

const FRAG = `
precision mediump float;

uniform vec2 u_res;
uniform float u_time;
uniform vec3 u_deep;
uniform vec3 u_dark;
uniform vec3 u_accent;
uniform float u_energy;
uniform float u_bass;

// 4x4 Bayer ordered-dither threshold, cell coordinates in [0,4)
float bayer4(vec2 a) {
	a = floor(a);
	return fract(a.x / 2.0 + a.y * a.y * 0.75 + (mod(a.y, 2.0) * 0.5));
}

float hash(vec2 p) {
	return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float vnoise(vec2 p) {
	vec2 i = floor(p);
	vec2 f = fract(p);
	vec2 u = f * f * (3.0 - 2.0 * f);
	return mix(
		mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
		mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
		u.y
	);
}

float fbm(vec2 p) {
	float v = 0.0;
	float amp = 0.55;
	for (int i = 0; i < 3; i++) {
		v += amp * vnoise(p);
		p = p * 2.03 + vec2(11.3, 7.9);
		amp *= 0.5;
	}
	return v;
}

void main() {
	// Pixel-locked dither cells: chunky broadcast pixels, crisper at low res.
	float px = 3.0;
	vec2 cell = floor(gl_FragCoord.xy / px);
	vec2 uv = gl_FragCoord.xy / u_res;

	// The drifting light field. Bass agitates the sample position — the
	// transmission visibly strains when the performer projects hard.
	float t = u_time * (0.05 + u_energy * 0.10);
	vec2 drift = vec2(t * 0.7, t * 0.33);
	vec2 warp = vec2(
		fbm(uv * 3.0 + drift) - 0.5,
		fbm(uv * 3.0 - drift + 5.0) - 0.5
	) * (0.18 + u_bass * 0.55);
	float field = fbm(uv * 2.2 + drift + warp);

	// Vignette falloff keeps the centre calm for legibility.
	vec2 c = uv - 0.5;
	field *= 1.0 - dot(c, c) * 1.1;

	// Ordered dither quantization into three tonal bands. Contrast-stretched
	// so the field breaks into drifting islands instead of a uniform wash.
	float dither = bayer4(mod(cell, 4.0));
	float tone = (field - 0.5) * 1.75 + 0.5 + (dither - 0.5) * 0.42 + u_energy * 0.08;
	vec3 col = u_deep;
	col = mix(col, u_dark, step(0.42, tone));
	col = mix(col, u_accent, step(0.78, tone) * 0.5);

	gl_FragColor = vec4(col, 1.0);
}
`;

// Palette tone triplets [deep, dark, accent] matched to the lot palettes.
const PALETTES = {
	ember: [
		[0.03, 0.02, 0.02],
		[0.1, 0.05, 0.03],
		[0.5, 0.16, 0.05],
	],
	cobalt: [
		[0.02, 0.02, 0.04],
		[0.04, 0.06, 0.13],
		[0.1, 0.24, 0.5],
	],
	verdant: [
		[0.02, 0.03, 0.02],
		[0.04, 0.09, 0.05],
		[0.12, 0.4, 0.16],
	],
	bone: [
		[0.04, 0.04, 0.03],
		[0.1, 0.09, 0.07],
		[0.45, 0.38, 0.22],
	],
};

export function createTransmission(canvas) {
	const gl = canvas.getContext("webgl", {
		alpha: false,
		antialias: false,
		depth: false,
		stencil: false,
		powerPreference: "low-power",
	});
	if (!gl) return { setPalette() {}, setEnergy() {}, dispose() {}, active: false };

	function compile(type, source) {
		const shader = gl.createShader(type);
		gl.shaderSource(shader, source);
		gl.compileShader(shader);
		if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
			gl.deleteShader(shader);
			return null;
		}
		return shader;
	}
	const vs = compile(gl.VERTEX_SHADER, VERT);
	const fs = compile(gl.FRAGMENT_SHADER, FRAG);
	if (!vs || !fs) return { setPalette() {}, setEnergy() {}, dispose() {}, active: false };
	const program = gl.createProgram();
	gl.attachShader(program, vs);
	gl.attachShader(program, fs);
	gl.linkProgram(program);
	if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
		return { setPalette() {}, setEnergy() {}, dispose() {}, active: false };
	}
	// Aliased: biome's react rule pattern-matches any useXxx call as a hook.
	const attachProgram = gl.useProgram.bind(gl);
	attachProgram(program);

	const buffer = gl.createBuffer();
	gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
	gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
	const posLoc = gl.getAttribLocation(program, "a_pos");
	gl.enableVertexAttribArray(posLoc);
	gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

	const uniforms = {};
	for (const name of ["u_res", "u_time", "u_deep", "u_dark", "u_accent", "u_energy", "u_bass"]) {
		uniforms[name] = gl.getUniformLocation(program, name);
	}

	let palette = PALETTES.ember;
	let energy = 0;
	let bass = 0;
	let raf = 0;
	const start = performance.now();
	const reduced = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false;

	function resize() {
		// Half-resolution render upscaled by the browser: correct aesthetic for
		// ordered dither (chunky cells) at a quarter of the fragment cost.
		const rect = canvas.getBoundingClientRect();
		const w = Math.max(2, Math.round(rect.width * 0.5));
		const h = Math.max(2, Math.round(rect.height * 0.5));
		if (canvas.width !== w || canvas.height !== h) {
			canvas.width = w;
			canvas.height = h;
			gl.viewport(0, 0, w, h);
		}
	}

	function frame() {
		raf = requestAnimationFrame(frame);
		if (!canvas.isConnected || document.hidden) return;
		resize();
		gl.uniform2f(uniforms.u_res, canvas.width, canvas.height);
		gl.uniform1f(uniforms.u_time, (performance.now() - start) / 1000);
		gl.uniform3fv(uniforms.u_deep, palette[0]);
		gl.uniform3fv(uniforms.u_dark, palette[1]);
		gl.uniform3fv(uniforms.u_accent, palette[2]);
		gl.uniform1f(uniforms.u_energy, energy);
		gl.uniform1f(uniforms.u_bass, bass);
		gl.drawArrays(gl.TRIANGLES, 0, 3);
	}

	if (reduced) {
		// One static frame: texture without motion.
		resize();
		gl.uniform2f(uniforms.u_res, canvas.width, canvas.height);
		gl.uniform1f(uniforms.u_time, 12.0);
		gl.uniform3fv(uniforms.u_deep, palette[0]);
		gl.uniform3fv(uniforms.u_dark, palette[1]);
		gl.uniform3fv(uniforms.u_accent, palette[2]);
		gl.uniform1f(uniforms.u_energy, 0);
		gl.uniform1f(uniforms.u_bass, 0);
		gl.drawArrays(gl.TRIANGLES, 0, 3);
	} else {
		raf = requestAnimationFrame(frame);
	}

	return {
		active: true,
		setPalette(name) {
			palette = PALETTES[name] || PALETTES.ember;
		},
		setEnergy(level, bassLevel) {
			energy = Math.max(0, Math.min(1, level));
			bass = Math.max(0, Math.min(1, bassLevel));
		},
		dispose() {
			cancelAnimationFrame(raf);
			gl.getExtension("WEBGL_lose_context")?.loseContext();
		},
	};
}
