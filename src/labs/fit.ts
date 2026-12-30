/** Will a language model fit in GPU memory, for how many conversations, and what does a million tokens cost? */
export interface Model { name: string; b: number; layers: number; kvHeads: number; headDim: number }
/** Shapes of openly published models of these sizes, with grouped-query attention. */
export const MODELS: Record<string, Model> = {
  s: { name: '8 billion', b: 8.0, layers: 32, kvHeads: 8, headDim: 128 }, m: { name: '32 billion', b: 32.5, layers: 64, kvHeads: 8, headDim: 128 }, l: { name: '70 billion', b: 70.6, layers: 80, kvHeads: 8, headDim: 128 },
}
export const GPUS = [{ gb: 24, name: '24 GB' }, { gb: 48, name: '48 GB' }, { gb: 80, name: '80 GB' }, { gb: 141, name: '141 GB' }]
export function fit(m: Model, bits: number, gb: number, gpus: number, tokens: number) {
  const usable = gb * gpus * 0.9, weights = (m.b * bits) / 8
  const perToken = (2 * m.layers * m.kvHeads * m.headDim * 2) / 1e9 // keys and values, 16-bit, in GB
  const chat = perToken * tokens, overhead = 1.5 * gpus, left = usable - weights - overhead
  return { usable, weights, chat, left, chats: Math.max(0, Math.floor(left / chat)), fits: left > chat }
}
/** price: dollars an hour for all GPUs. rate: tokens a second when busy. use: share of the time it is busy. */
export const perMillion = (price: number, rate: number, use: number) => (price / (rate * 3600 * use)) * 1e6
