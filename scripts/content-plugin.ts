import type { Plugin } from 'vite'
import { parse } from 'yaml'
import { buildIndex, CONTENT, files, idOf, parseLesson, renderYaml } from './content-lib.ts'
import { readFileSync } from 'node:fs'

/** Turns content/*.md and *.yaml into JS modules, and serves two virtual modules built from all of it. */
export function content(): Plugin {
  const js = (v: unknown) => ({ code: `export default ${JSON.stringify(v)}`, map: null })
  return {
    name: 'running-dev-content',
    resolveId: id => (id.startsWith('virtual:rd-') ? '\0' + id : null),
    load(id) {
      if (id === '\0virtual:rd-index') return js(buildIndex().index)
      if (id === '\0virtual:rd-search') return js(buildIndex().search)
      if (id === '\0virtual:rd-glossary')
        return js(files().filter(f => idOf(f).kind === 'glossary').flatMap(f => (renderYaml(parse(readFileSync(f, 'utf8'))) as any[]).map(t => ({ ...t, part: idOf(f).id }))).sort((a, b) => a.term.localeCompare(b.term, 'en', { sensitivity: 'base' })))
      return null
    },
    transform(src, id) {
      if (!id.startsWith(CONTENT) || !/\.(md|yaml)$/.test(id)) return null
      if (process.env.LENIENT) { try { if (id.endsWith('.md')) parseLesson(src); else parse(src) } catch { return js(null) } }
      if (id.endsWith('.yaml')) return js(renderYaml(parse(src)))
      const { meta, segs, heads } = parseLesson(src)
      return js({ meta, segs, heads })
    },
    configureServer(s) {
      s.watcher.add(CONTENT)
      s.watcher.on('all', (_e, f) => {
        if (!f.startsWith(CONTENT)) return
        for (const v of ['index', 'search', 'glossary']) { const m = s.moduleGraph.getModuleById('\0virtual:rd-' + v); if (m) s.moduleGraph.invalidateModule(m) }
        s.ws.send({ type: 'full-reload' })
      })
    },
  }
}
