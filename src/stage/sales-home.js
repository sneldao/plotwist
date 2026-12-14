// Sales-mode home card (Agent B): one clear shopping-TV poster for the
// lamp game. Local demo button only — no room traffic until a link is
// followed. Scoped under .sales-home; joins the stage palette.

import lampUrl from "./morning-lamp.svg";
import "./sales-home.css";

export function mountSalesHome(root) {
	const el = document.createElement("section");
	el.className = "sales-home";
	el.innerHTML = `
		<header class="sales-home__mast">
			<span class="sales-home__brand">plotwist</span>
			<span class="sales-home__net">SHOPPING NETWORK</span>
		</header>
		<div class="sales-home__hero">
			<div class="sales-home__intro">
				<h1 class="sales-home__title">Sell me this lamp.</h1>
				<p class="sales-home__lede">One seller has 30 seconds to pitch it. Everyone else taps “I'd buy it” — or sends optional testnet paid applause in Fiber-enabled rooms.</p>
				<div class="sales-home__actions">
					<a class="sales-home__primary" href="?mode=sell&host=1">Host on a big screen</a>
					<a class="sales-home__secondary" href="?mode=sell&join=1">Join as a buyer</a>
					<a class="sales-home__secondary" href="?mode=sell&amp;rehearse=1">Try the plot twist</a>
					<a class="sales-home__secondary" href="?mode=solo">Play solo — 3 lots</a>
				</div>
				<p class="sales-home__note">Free buy intent only. Optional paid applause is testnet CKB and requires a Fiber-enabled host.</p>
			</div>
			<figure class="sales-home__ticket">
				<p class="sales-home__lot">LOT 01 · THE MORNING LAMP</p>
				<img class="sales-home__img" alt="Woodcut illustration of a bedside lamp" />
				<figcaption class="sales-home__pitch">“A lamp that won't wake up before you do.”</figcaption>
				<p class="sales-home__sample-label">Solo sample · not a live room</p>
				<div class="sales-home__sample">
					<b class="sales-home__sold" aria-live="polite">SOLD 0</b>
					<button type="button" class="sales-home__buy">I'd buy it</button>
				</div>
				<p class="sales-home__demo-msg" role="status"></p>
			</figure>
		</div>`;

	el.querySelector(".sales-home__img").src = lampUrl;

	let bought = false;
	const sold = el.querySelector(".sales-home__sold");
	const buy = el.querySelector(".sales-home__buy");
	const msg = el.querySelector(".sales-home__demo-msg");
	buy.addEventListener("click", () => {
		if (bought) return;
		bought = true;
		sold.textContent = "SOLD 1";
		msg.textContent =
			"That's one demo sale. In a live room everyone sees it on the big screen.";
		buy.disabled = true;
		buy.textContent = "Bought!";
	});

	root.append(el);
}
