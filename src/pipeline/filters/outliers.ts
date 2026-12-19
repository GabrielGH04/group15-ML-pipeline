import { columnIndex, columnValues, createFrame, featureColumns } from '../DataFrame'
import type { Filter } from '../Filter'
import { PipelineError } from '../errors'
import { presentNumbers, quantile } from './stats'

export interface OutlierOptions {
  /** IQR multiplier: values outside [Q1 - k·IQR, Q3 + k·IQR] are outliers. */
  k: number
}

/** Removes rows with a numeric feature far outside its interquartile range (Tukey's rule). */
export const outlierFilter: Filter<OutlierOptions> = {
  id: 'outliers',
  name: 'Outlier removal',
  description: 'Drops rows with a value outside Q1 − k·IQR … Q3 + k·IQR (missing values are ignored).',
  defaults: { k: 1.5 },

  validate(_frame, options) {
    if (!(options.k > 0)) {
      throw new PipelineError('BAD_OPTION', `Outlier removal: k must be greater than 0 (got ${options.k})`, 'Use 1.5 for the usual rule or 3 for extreme outliers only')
    }
  },

  process(frame, options, context) {
    const bounds = featureColumns(frame, 'number', context.target).map((name) => {
      const xs = presentNumbers(columnValues(frame, name))
      const q1 = quantile(xs, 0.25)
      const q3 = quantile(xs, 0.75)
      const spread = (q3 - q1) * options.k
      return { index: columnIndex(frame, name), low: q1 - spread, high: q3 + spread }
    })
    const rows = frame.rows.filter((row) =>
      bounds.every(({ index, low, high }) => {
        const v = row[index]
        return typeof v !== 'number' || (v >= low && v <= high)
      }),
    )
    return createFrame(frame.columns, rows)
  },
}
