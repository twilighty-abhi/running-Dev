/** Writes a real HTML file for every page, so that links, search engines and readers without JavaScript get the text.
 *  The app replaces this content when it starts. Runs after `vite build`. */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { parse } from 'yaml'
import { drills } from '../src/drills/index.ts'
import { games } from '../src/games/catalog.ts'
import { sims } from '../src/sims/index.ts'
import { HEADLINE, lead, NAME, NEEDS, REPO, TITLE } from '../src/site.ts'
import { buildIndex, files, idOf, parseLesson, renderYaml, ROOT, type Segment } from './content-lib.ts'

const DIST = join(ROOT, 'dist'), BASE = process.env.BASE ?? '/running-Dev/', SITE = 'https://twilighty-abhi.github.io' + BASE
const shell = readFileSync(join(DIST, 'index.html'), 'utf8'), esc = (s: string) => s.replace(/&(?!\w+;|#)/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'), plain = (h = '') => String(h).replace(/<[^>]+>/g, '')
const { index } = buildIndex(), urls: { path: string; date?: string }[] = []
const link = (p: string, t: string) => `<li><a href="${BASE}${p}">${esc(t)}</a></li>`
function page(path: string, title: string, about: string, body: string, date?: string, head = '') {
  const full = path ? `${title} · Running Dev` : TITLE, d = esc(plain(about)).slice(0, 300), url = SITE + path
  const html = shell
    .replace(/<title>[^<]*<\/title>/, `<title>${esc(full)}</title>`)
    .replace(/(<meta name="description" content=")[^"]*/, `$1${d}`).replace(/(<meta property="og:title" content=")[^"]*/, `$1${esc(title)}`).replace(/(<meta property="og:description" content=")[^"]*/, `$1${d}`).replace(/(<meta property="og:url" content=")[^"]*/, `$1${url}`)
    .replace('</head>', `<link rel="canonical" href="${url}" />\n${head}</head>`)
    .replace('<div id="root"></div>', `<div id="root"><main><div class="in band"><article class="prose"><p class="small"><a href="${BASE}">Running Dev</a></p><h1>${esc(title)}</h1>${body.replaceAll('href="/', `href="${BASE}`)}</article></div></main></div>`)
  const out = path ? join(DIST, path, 'index.html') : join(DIST, 'index.html')
  mkdirSync(dirname(out), { recursive: true }); writeFileSync(out, html); urls.push({ path, date })
}
const seg = (s: Segment): string => s.t === 'html' ? s.html : s.t === 'note' ? s.data.text : s.t === 'size' ? `<h2>What to do at your size</h2><dl class="rows"><div><dt>Small</dt><dd>${s.data.small}</dd></div><div><dt>Medium</dt><dd>${s.data.medium}</dd></div><div><dt>Large</dt><dd>${s.data.large}</dd></div></dl>`
  : s.t === 'rubric' ? `<h2>Score it honestly</h2><ul>${s.data.must.map((m: string) => `<li>${m}</li>`).join('')}</ul>` : s.t === 'scene' && s.data.caption ? `<p>${esc(s.data.caption)}</p>` : ''
const sources = (l: any[] = []) => l.length ? `<h2>Sources</h2><ul>${l.map(s => `<li><a href="${esc(s.url)}">${esc(s.title)}</a></li>`).join('')}</ul>` : ''

// The unprerendered shell is what unknown addresses get.
writeFileSync(join(DIST, '404.html'), shell)
// The front page says in plain HTML what the app says, and tells search engines that this is a course.
const count = Object.keys(index.lessons).length, hours = Math.round(Object.values(index.lessons as Record<string, { minutes: number }>).reduce((a, l) => a + l.minutes, 0) / 60)
const about = `A free, open-source advanced DevOps course for engineers who already ship software. ${count} lessons and ${sims.length} live incidents.`
const course = { '@context': 'https://schema.org', '@type': 'Course', name: HEADLINE, description: lead(count, sims.length), url: SITE, provider: { '@type': 'Organization', name: NAME, url: SITE }, educationalLevel: 'Advanced', coursePrerequisites: NEEDS, isAccessibleForFree: true, inLanguage: 'en', license: `${REPO}/blob/main/LICENSE`, offers: { '@type': 'Offer', category: 'Free', price: 0, priceCurrency: 'USD' }, hasCourseInstance: { '@type': 'CourseInstance', courseMode: 'Online', courseWorkload: `PT${hours}H` } }
page('', HEADLINE, about, `<p>${lead(count, sims.length)}</p><p>Free and <a href="${REPO}">open source</a>. No sign-up. ${NEEDS}</p><p><a href="/course">See the whole course</a></p><h2>What you will learn</h2>${index.course.parts.map((p: any) => `<h3><a href="/course/${p.id}">${esc(p.title)}</a></h3><p>${esc(p.topics)}.</p>`).join('')}`, undefined, `<script type="application/ld+json">${JSON.stringify(course).replaceAll('<', '\\u003c')}</script>\n`)
page('course', 'The course', 'Every part and lesson of Running Dev.', index.course.parts.map((p: any) => `<h2>${esc(p.title)}</h2><ul>${p.lessons.filter((l: string) => index.lessons[`${p.id}/${l}`]).map((l: string) => link(`learn/${p.id}/${l}`, index.lessons[`${p.id}/${l}`].title)).join('')}</ul>`).join(''))
for (const p of index.course.parts) page(`course/${p.id}`, p.title, p.summary, `<p>${p.summary}</p><ul>${p.lessons.filter((l: string) => index.lessons[`${p.id}/${l}`]).map((l: string) => link(`learn/${p.id}/${l}`, index.lessons[`${p.id}/${l}`].title)).join('')}</ul>`)
const KIND: Record<string, string> = { stories: 'Stories', incidents: 'Decisions', replays: 'Real outages', blueprints: 'Blueprints', companies: 'How others do it', capstones: 'Capstones' }
page('practice', 'Practice', 'Live incidents, real outages, decisions, labs and number drills.', `<h2>Live incidents</h2><ul>${sims.map(s => link(`incident/${s.id}`, s.title)).join('')}</ul>` + Object.entries(KIND).filter(([k]) => k !== 'companies').map(([k, t]) => `<h2>${t}</h2><ul>${Object.entries(index[k]).map(([id, e]: any) => link(`${k}/${id}`, e.title)).join('')}</ul>`).join(''))
for (const f of files()) {
  const { kind, id } = idOf(f), src = readFileSync(f, 'utf8')
  if (kind === 'lessons' || kind === 'companies' || kind === 'capstones') {
    const { meta, segs } = parseLesson(src), dir = { lessons: 'learn', companies: 'companies', capstones: 'capstones' }[kind]
    page(`${dir}/${id}`, meta.title, meta.summary, `<p><em>${meta.summary}</em></p>${segs.map(seg).join('')}${sources(meta.sources)}`, meta.verified)
  } else if (KIND[kind]) {
    const y = renderYaml(parse(src)), steps = (y.steps ?? y.stages ?? []).map((s: any) => `<h2>${esc(`${s.t ? s.t + ' ' : ''}${s.title}`)}</h2>${s.text}`).join('')
    page(`${kind}/${id}`, y.title, y.summary, `<p>${y.summary}</p>${y.brief ?? ''}${steps}${(y.options ?? []).map((o: any) => `<h2>${esc(plain(o.text))}</h2><p>${o.why}</p>`).join('')}${y.lesson ?? ''}${sources(y.sources)}`, y.verified)
  } else if (kind === 'cheatsheets') { const y = parse(src); page(`cheatsheets/${id}`, y.title, `One-page summary: ${y.title}`, y.sections.map((s: any) => `<h2>${esc(s.title)}</h2>`).join('')) }
}
for (const s of sims) page(`incident/${s.id}`, s.title, s.summary, `<p>${esc(s.brief)}</p><p>This is a live simulation and needs JavaScript.</p>`)
page('games', 'Games', 'Short games that train what you need on a bad day.', `<ul>${games.map(g => link(`games/${g.id}`, g.title)).join('')}</ul>`)
for (const g of games) page(`games/${g.id}`, g.title, g.summary, `<p>${esc(g.summary)}</p><p>${esc(g.how)}</p><p>This game needs JavaScript.</p>`)
for (const d of drills) page(`drills/${d.id}`, d.title, d.summary, `<p>${esc(d.summary)}</p>`)
for (const m of readFileSync(join(ROOT, 'src/labs/catalog.ts'), 'utf8').matchAll(/id: '([^']+)', part: '[^']+', title: '((?:[^'\\]|\\.)*)', summary: '((?:[^'\\]|\\.)*)'/g)) page(`labs/${m[1]}`, m[2].replaceAll("\\'", "'"), m[3].replaceAll("\\'", "'"), `<p>${esc(m[3].replaceAll("\\'", "'"))}</p><p>This lab needs JavaScript.</p>`)
const terms = files().filter(f => idOf(f).kind === 'glossary').flatMap(f => renderYaml(parse(readFileSync(f, 'utf8'))) as any[]).sort((a, b) => a.term.localeCompare(b.term))
page('glossary', 'Glossary', `${terms.length} DevOps terms in plain words.`, `<dl class="rows">${terms.map(t => `<div><dt>${esc(t.term)}</dt><dd>${t.def}</dd></div>`).join('')}</dl>`)
const models = renderYaml(parse(readFileSync(join(ROOT, 'content/models.yaml'), 'utf8'))) as any[]
page('toolkit', 'Thinking toolkit', 'The questions experienced engineers ask before they touch anything.', models.map(m => `<h2>${esc(m.name)}</h2><p>${m.oneLine}</p>${m.idea}`).join(''))
page('companies', 'How others do it', 'What is public about how well-known teams run systems.', `<ul>${Object.entries(index.companies).map(([id, e]: any) => link(`companies/${id}`, e.title)).join('')}</ul>`)
page('capstones', 'Capstones', 'Projects with no single right answer.', `<ul>${Object.entries(index.capstones).map(([id, e]: any) => link(`capstones/${id}`, e.title)).join('')}</ul>`)
page('about', 'About Running Dev', 'What is real, what is a model, and how the course is made.', '<p>Running Dev is a free, open-source course on advanced DevOps, for engineers who already ship software.</p>')
for (const p of ['record', 'review', 'incident']) { mkdirSync(join(DIST, p), { recursive: true }); writeFileSync(join(DIST, p, 'index.html'), shell) }
writeFileSync(join(DIST, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(u => `<url><loc>${SITE}${u.path}</loc>${u.date ? `<lastmod>${u.date}</lastmod>` : ''}</url>`).join('\n')}\n</urlset>\n`)
console.log(`${urls.length} pages written as HTML`)
