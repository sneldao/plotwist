import { createElement } from "react";
import { createRoot } from "react-dom/client";
import { BarChart, ThemeProvider } from "@openuidev/react-ui";
import "@openuidev/react-ui/index.css";

/**
 * Verdict receipt chart: the one place solo mounts real OpenUI primitives
 * directly. Lazily imported by panel.js only when a verdict renders, so the
 * curated offline path never pays for react-dom. If anything fails to load,
 * the caller keeps the plaintext rows as the receipt of record.
 */
export function mountVerdictChart(container, rows, { accent = "#e0641f" } = {}) {
	const data = rows.map((row) => ({ category: row.label, points: row.points }));
	const root = createRoot(container);
	root.render(
		createElement(
			ThemeProvider,
			{ lightTheme: { interactiveAccentDefault: accent } },
			createElement(BarChart, {
				data,
				categoryKey: "category",
				orientation: "horizontal",
				height: 360,
				density: "compact",
				condensed: true,
				legend: false,
				grid: false,
				showYAxis: false,
				isAnimationActive: true,
				customPalette: [accent],
				barRadius: 3,
			}),
		),
	);
	return () => root.unmount();
}
