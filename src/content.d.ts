declare module 'virtual:rd-index' { const v: import('./types.ts').Index; export default v }
declare module 'virtual:rd-search' { const v: { u: string; k: string; t: string; s: string }[]; export default v }
declare module 'virtual:rd-glossary' { const v: { term: string; def: string; see?: string; part: string }[]; export default v }
declare module '*.md' { const v: unknown; export default v }
declare module '*.yaml' { const v: unknown; export default v }
