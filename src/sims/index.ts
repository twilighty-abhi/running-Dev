import { blankGraphs } from './blank-graphs.ts'
import { greenTick } from './green-tick.ts'
import { halfPrice } from './half-price.ts'
import { lockQueue } from './lock-queue.ts'
import { oldAddress } from './old-address.ts'
import { poisonMessage } from './poison-message.ts'
import { portsGone } from './ports-gone.ts'
import { probeSpiral } from './probe-spiral.ts'
import { staleCertificate } from './stale-certificate.ts'
import { vanishingRows } from './vanishing-rows.ts'
import { badConfig } from './bad-config.ts'
import { coldCache } from './cold-cache.ts'
import { gpuQueue } from './gpu-queue.ts'
import { poolExhausted } from './pool-exhausted.ts'
import { leakedKey } from './leaked-key.ts'
import { quorumLost } from './quorum-lost.ts'
import { retryStorm } from './retry-storm.ts'
import { silentModel } from './silent-model.ts'
import { spotWave } from './spot-wave.ts'
import type { Sim } from './types.ts'
import { walDisk } from './wal-disk.ts'

export const sims: Sim[] = [retryStorm, badConfig, walDisk, poolExhausted, coldCache, gpuQueue, quorumLost, leakedKey, spotWave, silentModel,
  poisonMessage, vanishingRows, probeSpiral, halfPrice, lockQueue, greenTick, portsGone, staleCertificate, blankGraphs, oldAddress]
export const simById = (id: string) => sims.find(s => s.id === id)
/** The same incident for everyone on a given local date. */
export function today(d = new Date()) {
  const n = Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5)
  return sims[n % sims.length]
}
