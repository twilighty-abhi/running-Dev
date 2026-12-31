# Decisions

Short records of choices that are not obvious from the code. Newest last.

## D-001 A separate repository from Design with Machines Lab (2026-12-31)
Different subject and audience. The learning model (stories, incidents, drills, blueprints, thinking toolkit) carries over.
The code does not, apart from ideas: the look is new, and a smaller scene engine fits it better than the original.

## D-002 Content is Markdown and YAML, not TypeScript (2026-12-31)
The Go course keeps content in TypeScript. Here most contributors are operators, and Markdown is easier to write, review
and read on GitHub. The price is our own checker, `scripts/check-content.ts`.

## D-003 Our own cluster models instead of webernetes (2026-12-31)
ngrok's webernetes ports parts of Kubernetes to TypeScript. It is experimental (0.6.1 at the time) and lacks resource
requests, storage and RBAC, which this course needs. Small focused models are easier to test and to explain. Worth another
look if we ever want a sandbox cluster.

## D-004 259 planned lessons, not 400 to 450 (2026-12-31)
The research proposed more than 600 lessons with heavy overlap. Merging them gave 259. Fewer, denser lessons are easier to
verify and to keep current, which matters more in this field than coverage.

## D-005 A weekly budget instead of streaks (2026-12-31)
Streaks punish a missed day and reward showing up over learning. A target with an error budget teaches the idea it is
named after, and it never resets to zero. No XP, no leaderboards, no locked lessons.

## D-006 The daily incident is chosen by date, on the client (2026-12-31)
No server is needed, and everyone gets the same one. The pool is small at first and repeats. It grows with the course.

## D-007 The raw research is not published (2026-12-31)
It was collected by agents, and much of it is unverified, including claims about real companies. Lessons are checked
against primary sources when they are written, and list them.

## D-008 The companion is a command line tool, not a local web app (2026-12-31)
The plan was a local server with its own page. A command line tool needs no open port, no token and no defence against
other websites, and its users already live in a terminal. It keeps its own kubeconfig and names its context in every call.

## D-009 Every page is also plain HTML (2026-12-31)
GitHub Pages answers unknown paths with a 404 status, even when the app then renders the page. Writing a file for each
route fixes links, previews and search, and lets people read lessons without JavaScript.

## D-010 0.9 until people have reviewed it (2026-12-31)
Everything planned is written and every check passes. The checks cannot tell whether an experienced operator would agree
with the advice. Version 1.0 waits for that review.

## D-011 A bright look instead of a quiet dark one (2026-12-31)
The first look was dark, thin and restrained. It was tidy, and it did not make anyone want to start. The new one takes its
colours and drawings from the lunch app the course is about, and puts something to play at the top of the front page.
Reading pages stay calm, because long text needs it.

## D-012 Games, levels and badges (2026-12-31)
This relaxes D-005. Short games give people a reason to open the site on a day when a lesson is too much. Levels and badges
name what someone has finished. They are computed from progress, so nothing is taken away for missing a day, and there is
still no leaderboard and nothing is locked. Each wrong answer explains itself, because a game that only scores teaches little.

## D-013 The front page says what this is before it plays (2026-12-31)
D-011 put a game at the top of the front page. People who arrived for the first time could not tell that it was a DevOps
course, or for whom. The first screen now states the subject, the level, the audience, the contents and the price. The
picture beside it is an incident from the course, because a graph and a question need no instructions. The games are still
one click away. The page also says who should look elsewhere: "advanced" means little unless someone is turned away.
