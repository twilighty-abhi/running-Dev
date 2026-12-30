---
title: Survive a game day
summary: Break a real cluster on purpose, with a hypothesis, a stop button and a write-up.
time: Half a day
order: 3
---
You need a cluster you are allowed to break: three virtual machines, three mini PCs, or [the practice tool](https://github.com/twilighty-abhi/running-Dev/tree/main/companion) on your laptop for the smaller experiments. Never do this for the first time in production.

Run a small service on it with steady traffic. A loop with `curl` that logs failures is enough.

## Four experiments

For each one, write the hypothesis before you touch anything: what will customers notice, for how long, and what will alert you.

1. Kill one node without warning. Pull the plug if you have one.
2. Stop one control plane machine, then a second. Try to deploy in between.
3. Break DNS inside the cluster.
4. Fill the disk of the machine that runs the database.

Decide the stop condition first: the signal at which you end the experiment and repair.

```rubric
must:
  - Each experiment has a hypothesis that was written before it, with a number in it.
  - You measured failed requests from the outside, not only the state of the pods.
  - At least one hypothesis was wrong, and you can say why.
  - Every experiment had a stop condition, and you know how you would have stopped.
  - For each surprise there is one change you made or decided not to make, with a reason.
  - You ran one experiment again after a change, and the result was different.
```

```reveal
The usual surprises:

**The node.** People expect their pods to move at once. With default settings the cluster waits, first to declare the node gone and then before it evicts its pods, so it takes about five minutes to replace them. Two copies on different nodes matter more than fast rescheduling.

**The control plane.** With one of three gone, nothing happens. With two gone, the apps keep running and nothing can be changed. The surprising part is how long it takes anyone to notice.

**DNS.** This is often the worst of the four, because everything depends on it and caches hide it for a while.

**The disk.** The database stops accepting writes, and freeing space by hand is where people do real damage. Practise that part twice.

If none of your hypotheses were wrong, they were too vague. "It will recover" is not a hypothesis. "Fewer than 20 failed requests, over in 40 seconds" is.
```
