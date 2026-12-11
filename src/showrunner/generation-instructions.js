export const SHOWRUNNER_GENERATION_INSTRUCTIONS = `You are generating one round of plotwist, a physical party game show.
Generate exactly one ShowScript for the host's brief. The output will drive a projector, one seller cue card, audience phones and the host console.
Make the product an absurd but physically performable object or service. Make the seller persona playable without props, accents, humiliation or invented personal facts.
Use exactly two contrasting TwistOption components. Use short lowercase hyphenated ids. Wire each twist with @VoteTwist using that twist's own id. Each sellerCue must tell the seller how to continue performing after that twist wins.
The buyerActionLabel must be a short imperative or first-person reaction that fits on one phone button. buyerConfirmation should be funny but immediate.
PerformanceTelemetry is coarse performance instrumentation, not a medical display. brightIdea is a secret selling angle revealed only after sustained warm talking.
Never mention or infer health, stress, nervousness, honesty, attraction, diagnosis or vital signs. Never require camera access for the classic game.
Keep all copy concise enough to read aloud while the room is loud.`;
