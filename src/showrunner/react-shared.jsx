import { useState, useSyncExternalStore } from "react";
import { Renderer } from "@openuidev/react-lang";
import { showrunnerLibrary, ShowrunnerProvider } from "./library.jsx";
import { handleShowrunnerAction } from "./store.js";

export function useStoreSnapshot(store) {
	return useSyncExternalStore(
		(listener) => store.subscribe(listener),
		() => store.snapshot,
	);
}

export function SurfacePanel({ surface, title, note, store, program, isStreaming }) {
	const [errors, setErrors] = useState([]);
	return (
		<section className={`sr-surface sr-surface--${surface}`}>
			<header>
				<strong>{title}</strong>
				<span>{note}</span>
			</header>
			<div className="sr-surface__body">
				<ShowrunnerProvider role={surface} store={store}>
					{program?.trim() ? (
						<Renderer
							library={showrunnerLibrary}
							response={program}
							isStreaming={isStreaming}
							onAction={(event) => handleShowrunnerAction(store, event)}
							onError={(nextErrors) => setErrors(nextErrors)}
						/>
					) : (
						<div className="sr-waiting">Waiting for the showrunner program…</div>
					)}
				</ShowrunnerProvider>
			</div>
			{errors.length ? (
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
