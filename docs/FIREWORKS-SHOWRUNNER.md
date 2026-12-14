# Fireworks ShowScript distillation experiment (proposed)

Status: **proposal only, 2026-12-14**. No Fireworks training run has been
launched, no adapter is deployed, and this document does not change the live
showrunner path. `NEBIUS_API_KEY`, `THESYS_API_KEY`, and any Fireworks key are
server-only and must never be printed, committed, or exposed through a
`VITE_` variable.

## Why this is the canonical fit

The showrunner already has the three ingredients Fireworks' free-training
promotion is designed for:

1. a stable skill file: `src/showrunner/generation-instructions.js`;
2. a deterministic validator: the real OpenUI parser plus game-contract checks
   in `src/showrunner/validate.js`;
3. a repeatable evaluation harness:
   `npm run evaluate:showrunner -- --count 20`.

The latest documented tightened-contract evaluation in `docs/UX-RESEARCH.md`
was **18/20 valid**, with structural flakes rather than length failures. Treat
that as a moving baseline to re-measure, not as a permanent fact. The point of
the experiment is therefore both quality and cost: preserve or improve strict
validity while removing most of the generation-instruction preamble.

## Fireworks constraints

- Free serverless LoRA training covers
  `accounts/fireworks/models/glm-5p3-flash` and
  `accounts/fireworks/models/inkling-2-small` through 2027-01-07.
- Trainer tokens and rollout sampling from active run checkpoints are free;
  post-training evaluation and serving are billed.
- One active free run per model per account; free runs use spare capacity.
- Use the latest Training SDK (promotion floor: 1.2.44) and record the exact
  SDK, cookbook, base-model, adapter, dataset, spec, and instruction hashes in
  the run manifest.

## Experiment design

1. **Freeze the contract.** Record hashes for `library.jsx`, the generated
   OpenUI spec, `generation-instructions.js`, `validate.js`, and the eval
   script. If `library.jsx` changes, run `npm run generate:showrunner` first;
   do not train across a spec drift.
2. **Brief curriculum.** Generate 60–100 synthetic host briefs spanning the
   existing fixture themes, chaos levels, edge lengths, and deliberately
   adversarial copy constraints. Split by brief family/theme, not randomly, so
   near-duplicates do not leak into evaluation.
3. **Rejection sampling.** Prompt GLM-5.3-Flash with the full generation
   instructions. Keep only ShowScripts that pass the real parser and game
   contract. Training examples pair the original brief + chaos level with the
   accepted ShowScript, **without** the long instruction preamble.
4. **SFT first.** Train one GLM LoRA on those accepted pairs. Inkling 2 Small
   is a second arm only after the GLM harness and eval are frozen. This is a
   skill-distillation experiment, not a broad attempt to make the model invent
   a new game.
5. **Held-out comparison.** Compare three arms on unseen briefs:
   - base model without instructions;
   - base model with the full instructions;
   - tuned adapter without instructions.
6. **Metrics.** Strict-valid rate, failure class (parse, orphaned statement,
   missing required action, length violation, safety/contract violation),
   median time-to-first-token, median total latency, input tokens, output
   tokens, estimated cost per valid show, and host regeneration burden.

## Promotion gate

Promote the adapter only if, on the frozen held-out brief set:

- strict validity is at least statistically comparable to the prompted base
  arm, and ideally closes the structural-flake gap left by the 18/20 pass;
- input tokens drop materially because the instruction preamble is absent;
- latency does not regress beyond noise;
- generated output still respects the game contract and the safety boundaries
  around health/stress inference and camera requirements.

A model that produces shorter but structurally invalid ShowScripts is a failed
arm. A model that is valid only when the full instructions remain in the prompt
is also a failed arm, because it does not capture the serving-cost benefit.

## Operational cautions

- Keep the curated fixture fallback and label it honestly as a fixture.
- Do not present adapter-generated output as live generation until the actual
  deployed path uses the adapter end to end.
- Do not regress the distinction between multiplayer showrunner, solo mode,
  spike mode, and sales rehearsal.
- Re-run `npm run validate:showrunner` and
  `npm run evaluate:showrunner -- --count 20` before trusting any change in
  generation validity claims.

## References

- [Fireworks promotion](https://fireworks.ai/blog/train-inkling-2-small-and-glm-5.3-flash-for-free)
- [Free Serverless Training constraints](https://docs.fireworks.ai/fine-tuning/training-api/free-training)
