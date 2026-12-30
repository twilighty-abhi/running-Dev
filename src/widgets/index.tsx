import { lazy, type ComponentType } from 'react'
/** Small live calculators that lessons embed with a ```widget block. */
export const widgets: Record<string, ComponentType> = {
  'canary-time': lazy(() => import('./CanaryTime.tsx')),
}
