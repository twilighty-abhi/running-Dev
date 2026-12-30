---
title: A postmortem is finished when the system has changed, not when the document is filed
summary: Run a blameless review that finds contributing causes and produces a few actions that get done.
level: operate
minutes: 8
verified: 2026-12-31
terms: [postmortem, blameless, incident review, action items, root cause]
models: [chestertons-fence, what-changed]
check:
  - q: A review concludes "human error, the engineer ran the command on production". What is the most useful next question?
    options: ["Who trained this engineer, and who approved their access to production?", "What made production look like the safe place to run it, and what would have stopped it?", "How can we remind people to be careful?", "Should the engineer lose access?"]
    answer: 1
    why: The person acted on what they could see. The system allowed the command and gave no signal. Those can be changed, and the next tired person benefits.
  - q: Which action item is most likely to prevent a repeat?
    options: ["Improve monitoring across the services that were involved", "Remind the team to check configs", "Reject config files over the size limit at build time, owner Sam, by 15 January", "Be more careful with deploys"]
    answer: 2
    why: It names a mechanism, an owner and a date, and it works when everyone is tired. The others cannot be checked.
  - q: When should the team decide which incidents get a written review?
    options: ["After each incident, case by case, once the facts are in", "In advance, with triggers such as customer impact, data loss or a manual rollback", "Only when a customer asks", "Once a year"]
    answer: 1
    why: Criteria agreed beforehand stop the choice becoming a judgement about the people involved.
sources:
  - title: "Google SRE Book: Postmortem Culture"
    url: https://sre.google/sre-book/postmortem-culture/
    note: Triggers, blamelessness, review of every draft
  - title: "Google SRE Workbook: Postmortem Culture"
    url: https://sre.google/workbook/postmortem-culture/
    note: A bad and a good example, action items with owner, priority and measurable end
---
The meeting is not the product. A review that ends with a well written document and no change has bought you a description of your next outage.

Blame is what stops the change. People who expect to be punished tidy the timeline, and you fix a story that did not happen.

```predict
q: Which sentence belongs in a blameless review?
options: ["Ravi should have checked the config region before running it", "The deploy tool accepted a config for a region the author had not selected", "The team was careless"]
answer: 1
why: It states what the system did and can be acted on. "Should have" describes a world with hindsight that nobody had at the time.
```

## Decide the triggers first

Google's list is a good start: customer-visible harm over a threshold, any data loss, a human having to step in (a rollback, rerouting traffic), slow resolution, and monitoring that failed to notice. Anyone may also ask for one.

## What goes in

- **Impact in numbers.** Failed orders, minutes, customers.
- **A timeline of what people knew**, not only what was true. "14:05, errors seen, believed to be the payment provider."
- **Contributing factors, plural.** A change, a missing limit, a dashboard that hid it, an unclear owner. Stopping at one "root cause" usually stops at the most obvious one.
- **What went well and where you got lucky.** Luck is a risk you have not fixed.
- **Actions**, each with owner, priority, date and a way to know it is done.

Ask how before why. "How did it look to you at 14:05?" gets evidence. "Why did you do that?" gets a defence.

## Actions that land

Rank them by what they do, and prefer the top of this list:

1. Remove the hazard. The dangerous command no longer exists.
2. Limit the reach. It can now touch one region, not all of them.
3. Detect it sooner.
4. Make recovery faster.
5. Document or train. Useful, and the weakest.

Pick two or three and finish them. Twenty actions is a way of doing none. Put them in the same backlog as other work, with a date that someone checks. The SRE Workbook's example of a bad review has vague verbs, equal priority on everything and no tracking.

Then have someone who was not involved read the draft, and share it widely. The SRE book puts it bluntly: "An unreviewed postmortem might as well never have existed."

```size
small: Half a page. What happened, why it could happen, one change. Make the change this week.
medium: A template, a 45 minute review within a week, actions in the backlog, a monthly look at open ones.
large: A facilitator from outside the team, a searchable archive, trend analysis across reviews, and leadership that reads them and funds the fixes.
```

## Where it still bites

Blameless does not mean nameless or without responsibility. Teams still own their actions, and repeated neglect of agreed work is a management problem to handle elsewhere, not in the review.

Regulators and customers sometimes want one cause in one sentence. Give them the honest short version and keep the full account inside.

## When to ignore this lesson

A blip that repaired itself and harmed nobody needs a ticket. If it happens a third time, review the pattern.
