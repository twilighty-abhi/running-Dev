---
title: Serve a model someone depends on
summary: Put a small language model behind an API, find its limit, and protect it from its users.
time: A weekend
order: 6
---
You do not need a GPU. A small open model on llama.cpp or Ollama runs on a laptop, slowly, and slow is useful: you will reach its limits before your coffee is ready.

Serve it for an imaginary support team of twenty people who paste customer emails and ask for a summary.

## What to build

1. The model behind an HTTP API that streams its answer.
2. Measurements: time to first token, time between tokens, requests waiting.
3. A limit on prompt length, on answers and on waiting requests, with a clear refusal.
4. Twenty test emails with expected facts, and a script that scores the model against them.
5. A release of a changed prompt or model that goes through that score first.

## Then answer

- How many people can use it at the same moment before the first token takes more than two seconds?
- What would it cost for a month on a rented GPU, and on a paid API? Which would you choose?

```rubric
must:
  - You know the time to first token with one user and at the limit, from measurement.
  - One very long prompt no longer slows everyone else, or you can show by how much it does.
  - Too many requests get a quick refusal instead of a long wait.
  - The score has a number, and a worse prompt fails it.
  - A change to the prompt went through the same check as a change to the code.
  - The cost comparison states how busy the GPU would really be.
  - An email that contains instructions cannot make the system do anything but write a bad summary.
```

```reveal
The useful surprise is how early the limit comes and what causes it. Two or three long emails at once can fill the memory for conversations, and then everyone waits. That is why the limit on prompt length does more than any tuning.

The cost comparison usually goes against owning a GPU at this size. Twenty people sending a few hundred emails a day keep a GPU busy for a few percent of the time, and you pay for all of it. Use [the sizing lab](/labs/model-fit) with your own numbers. Reasons to run it yourself anyway: the emails may not leave your network, or you need a model nobody offers.

On the scores: twenty emails are few, but they beat none by a wide margin. Check facts that must appear and things that must not, rather than comparing whole texts.

On the last point: the model will sometimes obey text inside an email. You cannot fully prevent that, so the design has to make it harmless. A summariser that has no tools and no access to other data can only be tricked into a wrong summary.
```
