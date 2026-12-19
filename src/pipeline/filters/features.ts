import { columnIndex, columnValues, createFrame, featureColumns, type Column } from '../DataFrame'
import type { Filter } from '../Filter'
import { PipelineError } from '../errors'
import { presentNumbers, requireComplete, variance } from './stats'

export interface FeatureOptions {
  /** Add x^2 for every numeric feature. */
  polynomial: boolean
  /** Add a*b for every pair of numeric features. */
  interactions: boolean
  /** Drop features whose variance is at or below this value (0 drops constant columns). */
  varianceThreshold: number
}

/** Feature extraction: derives polynomial / interaction features, then drops low-variance ones. */
export const featureFilter: Filter<FeatureOptions> = {
  id: 'features',
  name: 'Feature extraction',
  description: 'Adds squared and pairwise interaction features, then removes low-variance features.',
  defaults: { polynomial: true, interactions: false, varianceThreshold: 0 },

  validate(frame, options, context) {
    if (!(options.varianceThreshold >= 0)) {
      throw new PipelineError('BAD_OPTION', 'Feature extraction: the variance threshold cannot be negative', 'Use 0 to drop only constant columns')
    }
    const text = featureColumns(frame, 'string', context.target)
    if (text.length > 0) {
      throw new PipelineError(
        'NOT_NUMERIC',
        `Feature extraction needs numeric features, but ${text.map((n) => `"${n}"`).join(', ')} ${text.length === 1 ? 'is' : 'are'} text`,
        'Place the Encoding stage before Feature extraction',
      )
    }
    requireComplete(frame, featureColumns(frame, 'number', context.target), this.name)
  },

  process(frame, options, context) {
    const base = featureColumns(frame, 'number', context.target)
    const derived: { column: Column; compute: (row: readonly (number | string | null)[]) => number }[] = []
    const at = (name: string) => columnIndex(frame, name)

    if (options.polynomial) {
      for (const a of base) derived.push({ column: { name: `${a}^2`, type: 'number' }, compute: (r) => (r[at(a)] as number) ** 2 })
    }
    if (options.interactions) {
      base.forEach((a, i) =>
        base.slice(i + 1).forEach((b) =>
          derived.push({ column: { name: `${a}*${b}`, type: 'number' }, compute: (r) => (r[at(a)] as number) * (r[at(b)] as number) }),
        ),
      )
    }

    const expanded = createFrame(
      [...frame.columns, ...derived.map((d) => d.column)],
      frame.rows.map((row) => [...row, ...derived.map((d) => d.compute(row))]),
    )

    const keep = expanded.columns.filter(
      (column) =>
        column.name === context.target ||
        column.type !== 'number' ||
        variance(presentNumbers(columnValues(expanded, column.name))) > options.varianceThreshold,
    )
    const keepIndex = keep.map((column) => columnIndex(expanded, column.name))
    return createFrame(keep, expanded.rows.map((row) => keepIndex.map((i) => row[i])))
  },
}
