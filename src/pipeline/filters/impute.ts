import { columnValues, createFrame, type Cell } from '../DataFrame'
import type { Filter } from '../Filter'
import { PipelineError } from '../errors'
import { mean, median, presentNumbers, requireOneOf } from './stats'

export interface ImputeOptions {
  numericStrategy: 'mean' | 'median'
}

function mostFrequent(values: readonly Cell[]): Cell {
  const counts = new Map<Cell, number>()
  for (const v of values) if (v !== null) counts.set(v, (counts.get(v) ?? 0) + 1)
  let best: Cell = null
  let bestCount = 0
  // Map keeps insertion order, so ties go to the value seen first.
  for (const [value, count] of counts) {
    if (count > bestCount) {
      best = value
      bestCount = count
    }
  }
  return best
}

/** Fills in missing values: numbers with the mean or median, text with the most frequent value. */
export const imputeFilter: Filter<ImputeOptions> = {
  id: 'impute',
  name: 'Imputation',
  description: 'Fills missing values (mean / median for numbers, most frequent for categories).',
  defaults: { numericStrategy: 'mean' },

  validate(frame, options) {
    requireOneOf(options.numericStrategy, ['mean', 'median'], 'numeric strategy', this.name)
    for (const column of frame.columns) {
      if (columnValues(frame, column.name).every((v) => v === null)) {
        throw new PipelineError(
          'EMPTY_COLUMN',
          `Column "${column.name}" has no values to learn a fill value from`,
          'Remove the column from the dataset',
        )
      }
    }
  },

  process(frame, options, context) {
    const targetIndex = frame.columns.findIndex((c) => c.name === context.target)
    const rows = frame.rows.filter((row) => targetIndex === -1 || row[targetIndex] !== null)

    const fills = frame.columns.map((column, c) => {
      const values = rows.map((r) => r[c])
      if (column.type === 'number') {
        const xs = presentNumbers(values)
        return options.numericStrategy === 'median' ? median(xs) : mean(xs)
      }
      return mostFrequent(values)
    })

    return createFrame(
      frame.columns,
      rows.map((row) => row.map((v, c) => (v === null ? fills[c] : v))),
    )
  },
}
