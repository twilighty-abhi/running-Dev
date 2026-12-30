---
title: Blame buys silence, and silence hides the next outage
summary: Judge how bad news travels in your team, respond to mistakes so that people keep reporting them, and keep real accountability.
level: operate
minutes: 9
verified: 2026-12-31
terms: [Westrum, generative culture, just culture, blameless, second story, psychological safety]
models: [chestertons-fence, make-it-visible]
check:
  - q: An engineer reports that they nearly deleted a production volume, and nothing was harmed. What response keeps such reports coming?
    options: ["Remind the team to be careful", "Thank them, find why it was easy to do, and change that", "Note it on their review so it is not repeated", "Ignore it, since there was no impact"]
    answer: 1
    why: A near miss is a free incident. A warning or a mark on a record teaches people to keep the next one to themselves.
  - q: Your team scores 5.8 out of 7 on the Westrum questions. The team next door scores 4.9. What can you say?
    options: ["Your team culture is 18% better than the culture of the team next door", "Little about rank, so watch how each team's own score and comments move", "The team next door has a pathological culture and needs intervention", "Any score above five means there is no further work to do on culture"]
    answer: 1
    why: The score is an average of opinions on a 1 to 7 scale. It is useful for noticing change in one group and weak for ranking groups.
  - q: Which case belongs to management and not to the incident review?
    options: ["A typo in a command that the tool accepted", "A skipped test that the whole team routinely skips under deadline", "Someone who repeatedly and knowingly disables a safety control against clear warnings", "A wrong guess about which service was failing"]
    answer: 2
    why: Repeated, knowing disregard is a conduct question. The others describe conditions the system allows, which is what the review is for.
sources:
  - title: "DORA: Generative organizational culture"
    url: https://dora.dev/capabilities/generative-organizational-culture/
    note: Westrum's three types as DORA presents them, and the six survey statements
  - title: "Google SRE Book: Postmortem Culture"
    url: https://sre.google/sre-book/postmortem-culture/
    note: What blameless means and why blame stops reporting
  - title: "Richard Cook: How Complex Systems Fail"
    url: https://how.complexsystems.fail/
    note: Hindsight bias and why "human error" ends an inquiry early
---
You cannot fix what nobody tells you. The engineer who saw the disk filling, the reviewer with a doubt and the person who typed the wrong command all hold information, and each decides whether sharing it is safe. Your response to the last one decided.

```predict
q: 'A review ends with "root cause: the engineer ran the script against production". What has the team learned?'
options: ["The cause, so it can be trained away", "Where the story stopped, and little about why it could happen", "That the script is safe"]
answer: 1
why: It names the last action before the harm. It does not say why production was reachable, why the two looked alike, or why the action seemed right.
```

## Two stories

The first story is short: someone made a mistake. The second asks what that person saw at the time. What did the screen show? What were they trying to achieve? What had worked a hundred times before?

The second story is the one with repairs in it. Watch [the same incident told twice](/stories/the-second-story).

Google's SRE book describes a blameless review as one that assumes everyone acted with good intentions on the information they had. Its line: you cannot fix people, but you can fix systems and processes.

## Westrum's three cultures

The sociologist Ron Westrum sorted organisations by how information flows.

| | Pathological | Bureaucratic | Generative |
|---|---|---|---|
| Runs on | power | rules | performance |
| Messengers are | punished | neglected | trained |
| Failure leads to | scapegoating | justice | inquiry |

DORA turned the generative column into six statements, rated 1 (strongly disagree) to 7 (strongly agree) and averaged: information is actively sought; messengers are not punished; responsibilities are shared; cross-functional collaboration is encouraged and rewarded; failures are treated as chances to improve the system; new ideas are welcomed. Present them unlabelled and anonymously.

Know what you are holding. Westrum offered a typology, a way of sorting, and DORA built the survey measure and reports that higher scores predict delivery and organisational performance. That is an association in survey data. A score is six opinions from whoever answered, so use it to start a conversation and to watch one group over time.

## Accountability that does not silence

Blameless is not consequence-free. Sort the behaviour before you respond:

- **An honest slip.** Fix the system that let it matter.
- **A risky shortcut**, often one everyone takes. Ask what pressure makes it sensible, change that, and coach.
- **Knowing disregard for others' safety.** Handle it as conduct, privately, outside the review.

Nearly everything in software operations is in the first two. If you find yourself reaching for the third often, the problem is probably the incentives.

## What a lead does on Monday

- Say your own mistake first, with the same detail you want from others.
- Thank the person who brings bad news, in the channel where they brought it.
- Ask "how did it look at the time?" before "why did you do that?".
- Never use an incident account in a performance review.
- Act on one thing people reported, and say that it came from their report.

The last one matters most. People stop reporting when reports go nowhere, not only when they are punished. The mechanics of the review are in [reviews that change something](/learn/observability/reviews-that-change-something).

```size
small: Ask "what nearly went wrong this week?" over lunch, and fix one of the answers.
medium: A blameless review for incidents and near misses, with the lead going first. A short culture survey twice a year if you will act on it.
large: Managers trained in responding to bad news, a written just culture policy agreed with HR and legal before anyone needs it, and trends per group, never a league table.
```

## Where it still bites

One public dressing-down undoes a year of written policy. Culture is read from what happens to people, not from the document.

Regulators, customers or an executive may want a name. A lead's job is to take that conversation, so the engineer does not.

Polite teams can be silent too. No conflict is not evidence of safety. Look for whether juniors disagree in reviews and whether near misses get reported at all.

## When to ignore this lesson

Deliberate harm, such as sabotage or data theft, is a security and legal matter from the first minute. Do not run it as a learning review.
