---
title: A prompt edit is a release, so make it pass a test
summary: Build a scored test set that blocks bad changes to prompts, models and serving settings.
level: design
minutes: 9
verified: 2026-12-31
terms: [eval, golden set, LLM judge, behaviour unit, regression]
models: [one-change-at-a-time, undo-first]
check:
  - q: Which of these changes should run your evals?
    options: ["Only a new model", "Only a change to application code", "Any change to model, prompt, tools, settings or engine", "Only changes a user asked for"]
    answer: 2
    why: Each of them changes what the system says. A prompt line can lower quality as much as a model swap.
  - q: An eval asserts that the reply equals a saved string. It fails at random. What is the better check?
    options: ["Set a longer timeout and retry", "Check properties the answer must have", "Delete the eval", "Run it only on Fridays"]
    answer: 1
    why: Wording varies between runs, even at temperature zero on a shared server. Test facts, format and forbidden content.
  - q: You use a second model to grade answers. What must you do before trusting it?
    options: ["Compare its grades with human grades", "Make it larger than the first model", "Give it the same system prompt", "Run it once on one example"]
    answer: 0
    why: A judge is a measuring tool with its own errors. Calibrate it, and pin its version so the scale does not move.
sources:
  - title: "Anthropic: An update on recent Claude Code quality reports (April 2026)"
    url: https://www.anthropic.com/engineering/april-23-postmortem
    note: A prompt instruction that passed one eval set and failed a broader one; the controls added afterwards
  - title: "Thinking Machines: Defeating nondeterminism in LLM inference"
    url: https://thinkingmachines.ai/blog/defeating-nondeterminism-in-llm-inference/
    note: Why identical requests can differ at temperature zero
  - title: "Google SRE Workbook: Canarying Releases"
    url: https://sre.google/workbook/canarying-releases/
    note: Comparing a new version against a control
---
Code changes go through tests. The sentence in the system prompt that changes every answer often goes through a text box.

An **eval** is a test for behaviour: inputs, and a way to score what comes back.

```predict
q: In April 2026 Anthropic described adding one instruction to a system prompt to make answers shorter. Weeks of testing showed no regressions. What did a broader set of evaluations show later?
options: ["No change", "A 3% drop on one evaluation", "A large speed gain only", "A crash"]
answer: 1
why: The first set did not measure what the line harmed. They reverted it and added broader, per-model evals for prompt changes.
```

## Version the whole thing

What decides an answer is more than the model: model and revision, precision, engine and flags, chat template (the wrapper that turns a conversation into model input), system prompt, tool definitions, sampling settings, retrieval index. Keep them in one versioned file.

```yaml
model: Qwen/Qwen3-8B
revision: "replace-with-a-commit-hash"
engine: vllm 0.36.0
precision: fp8
prompt: prompts/support-reply@14
temperature: 0.2
max_tokens: 600
index: policies-2026-12-20
```

Log that version with every response. When quality drops, the first question is what changed.

## Three layers of checks

1. **Rules.** Valid JSON, required fields, no card numbers, the right tool called with legal arguments. Cheap, exact, run on everything.
2. **Scored examples.** A set of real inputs with expected facts. Score each task separately.
3. **Judged quality.** A person, or a model as judge for tone and helpfulness, checked against people.

Start with 30 to 100 examples from real use. Add every incident and every complaint as a case. A set that never grows stops finding things.

## The gate

Run it in the pipeline on any change to that file. Block on any rule failure, and on a drop beyond the noise in a score. Measure the noise first: run the unchanged system five times and see how far the score moves. A 2 point drop means little if reruns move 4.

Then release like code: a small share of users, split by user so a conversation stays on one version, compared against the old one on errors, latency, length and whatever users do when unhappy. [Rolling out a model](/learn/mlops/rolling-out-a-model) covers shadow and canary.

```size
small: Twenty real examples in a file and a script that prints pass or fail. Run it before you change the prompt.
medium: The set in the repository, run in CI on every change, versions logged, and rollback to the previous file in one step.
large: Sets per use case and language, per-model runs for every prompt change, a calibrated judge, and sampling of production answers.
```

## Where it goes wrong

The set measures what you thought of. The change that hurts is often in what you did not: long conversations, rare languages, a tool nobody tested.

Scores invite gaming. If you tune a prompt until the set passes, keep some examples the author never sees.

Judges drift. A new judge version moves every score, so pin it and re-baseline on purpose.

## When to skip it

If a person reads and edits every output before it matters, their review is the gate. For a throwaway prototype, try ten inputs by hand. The moment answers reach customers unread, or a second person can edit the prompt, write the file.
