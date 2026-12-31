# Changelog

Notable changes. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow
[Semantic Versioning](https://semver.org/).

## Unreleased

## 0.11.0 (2026-12-31)

### Changed

- A new front page. It says that this is an advanced DevOps course, who it is for, what you should know first and what is in
  it, next to a live incident you can answer straight away.
- Below that: who should look elsewhere, all 18 parts with their topics, one lesson taken apart, and plain answers about
  price, time and who wrote it. The numbers are counted from the content.
- People who come back see their next lesson and today's incident first.
- Page title, description, link preview and README say the same thing, and search engines are told that it is a course.
- Rush hour moved from the front page to the games.

## 0.10.0 (2026-12-31)

### Added

- Ten live incidents, which makes twenty: a message that crashes every worker, rows that vanish, a check that kills healthy
  pods, a push campaign, a migration nobody can get past, a removed firewall rule, ports that run out, a certificate nobody
  read again, monitoring that dies, and an address that moved.
- Seven games, which makes fourteen: Ship or stop, Same network, Find the change, Fit them in, Cold case, Twelve weeks and
  Big enough.
- Six more puzzles for Four by four, so that the daily one repeats after two weeks.
- Six badges.

### Changed

- The games page has three groups: against the clock, puzzles and judgement calls.
- The badge "Seen it all" asks for ten different incidents, as before. A new one asks for twenty.

## 0.9.1 (2026-12-31)

### Added

- Seven quick games: Rush hour, Bad line, Four by four, Page or sleep, Weak link, In what order, and Longer or shorter.
- Today's shift: one incident, one puzzle and one game a day, the same for everyone.
- Levels and 12 badges, worked out from what you finished.
- A number drill on how long a restore takes.
- `rundev`: an exercise with an expired certificate.

### Changed

- A new design for every page, with its own type, colours and drawings, in light and dark.
- Charts have legends that show the colour.

### Fixed

- Real outage pages squeezed their text into a narrow column.
- Headings follow one another in order, for people who use a screen reader.

## 0.9.0 (2026-12-31)

### Added

- The site: production view, course, lessons, stories, decisions, real outages, live incidents, labs, drills, blueprints,
  cheatsheets, glossary, thinking toolkit, search, spaced review and progress record.
- Content pipeline and checks for Markdown and YAML content.
- 259 lessons in 18 parts, with a cheatsheet and glossary for each part.
- 10 live incidents, 15 real outages, 36 decisions, 35 stories, 16 labs, 4 drills, 2 blueprints, 6 capstones and 15 company
  profiles.
- `rundev`, a local practice cluster with eight exercises.
- A page of plain HTML for every route, with a sitemap.

### Known limits

- No outside expert has reviewed the content yet.
- Many cluster and hardware commands were checked against documentation and not run on real machines.
