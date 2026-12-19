import type { Filter } from './Filter'
import { Pipeline } from './Pipeline'
import { PipelineError } from './errors'
import { imputeFilter } from './filters/impute'
import { outlierFilter } from './filters/outliers'
import { scaleFilter } from './filters/scale'
import { encodeFilter } from './filters/encode'
import { featureFilter } from './filters/features'

/** Every available filter, in the default (scenario) order. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const FILTERS: readonly Filter<any>[] = [imputeFilter, outlierFilter, scaleFilter, encodeFilter, featureFilter]

/** How the UI describes one stage: which filter, whether it runs, and its options. */
export interface StageSetting {
  id: string
  enabled: boolean
  options: object
}

export function getFilter(id: string) {
  const filter = FILTERS.find((f) => f.id === id)
  if (!filter) throw new PipelineError('UNKNOWN_FILTER', `Unknown filter "${id}"`)
  return filter
}

export function defaultStages(): StageSetting[] {
  return FILTERS.map((f) => ({ id: f.id, enabled: true, options: { ...f.defaults } }))
}

/** Assemble a Pipeline from the UI's stage list, keeping order and skipping disabled stages. */
export function buildPipeline(stages: readonly StageSetting[]): Pipeline {
  return new Pipeline(
    stages.filter((s) => s.enabled).map((s) => ({ filter: getFilter(s.id), options: s.options })),
  )
}
