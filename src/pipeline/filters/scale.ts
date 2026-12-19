import { columnValues, featureColumns, mapColumn } from '../DataFrame'
import type { Filter } from '../Filter'
import { mean, presentNumbers, requireComplete, requireOneOf, variance } from './stats'

export interface ScaleOptions {
  method: 'minmax' | 'zscore'
}

/** Rescales numeric features: min-max into [0, 1], or z-score to mean 0 and unit variance. */
export const scaleFilter: Filter<ScaleOptions> = {
  id: 'scale',
  name: 'Scaling',
  description: 'Rescales numeric features (min-max to [0, 1] or z-score standardisation).',
  defaults: { method: 'minmax' },

  validate(frame, options, context) {
    requireOneOf(options.method, ['minmax', 'zscore'], 'scaling method', this.name)
    requireComplete(frame, featureColumns(frame, 'number', context.target), this.name)
  },

  process(frame, options, context) {
    return featureColumns(frame, 'number', context.target).reduce((acc, name) => {
      const xs = presentNumbers(columnValues(acc, name))
      if (options.method === 'zscore') {
        const m = mean(xs)
        const sd = Math.sqrt(variance(xs))
        return mapColumn(acc, name, (v) => (sd === 0 ? 0 : ((v as number) - m) / sd))
      }
      const min = Math.min(...xs)
      const range = Math.max(...xs) - min
      return mapColumn(acc, name, (v) => (range === 0 ? 0 : ((v as number) - min) / range))
    }, frame)
  },
}
