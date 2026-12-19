import { columnValues, createFrame, featureColumns, type Cell, type Column } from '../DataFrame'
import type { Filter } from '../Filter'
import { PipelineError } from '../errors'
import { requireComplete, requireOneOf } from './stats'

export interface EncodeOptions {
  method: 'onehot' | 'label'
  /** One-hot is refused above this many categories, to avoid exploding the column count. */
  maxCategories: number
}

const categoriesOf = (values: readonly Cell[]) => [...new Set(values.map(String))].sort()

/** Turns categorical (text) features into numbers: one-hot 0/1 columns or integer labels. */
export const encodeFilter: Filter<EncodeOptions> = {
  id: 'encode',
  name: 'Encoding',
  description: 'Converts categorical features to numbers (one-hot columns or integer labels).',
  defaults: { method: 'onehot', maxCategories: 20 },

  validate(frame, options, context) {
    requireOneOf(options.method, ['onehot', 'label'], 'encoding method', this.name)
    const categorical = featureColumns(frame, 'string', context.target)
    requireComplete(frame, categorical, this.name)
    if (options.method !== 'onehot') return
    for (const name of categorical) {
      const count = categoriesOf(columnValues(frame, name)).length
      if (count > options.maxCategories) {
        throw new PipelineError(
          'TOO_MANY_CATEGORIES',
          `Column "${name}" has ${count} categories; one-hot allows at most ${options.maxCategories}`,
          'Switch the method to label encoding',
        )
      }
    }
  },

  process(frame, options, context) {
    const categorical = new Set(featureColumns(frame, 'string', context.target))
    const columns: Column[] = []
    // For each source column, a function producing its output cells for one row.
    const producers: ((row: readonly Cell[]) => Cell[])[] = []

    frame.columns.forEach((column, c) => {
      if (!categorical.has(column.name)) {
        columns.push(column)
        producers.push((row) => [row[c]])
        return
      }
      const categories = categoriesOf(columnValues(frame, column.name))
      if (options.method === 'label') {
        columns.push({ name: column.name, type: 'number' })
        producers.push((row) => [categories.indexOf(String(row[c]))])
      } else {
        for (const category of categories) columns.push({ name: `${column.name}=${category}`, type: 'number' })
        producers.push((row) => categories.map((category) => (String(row[c]) === category ? 1 : 0)))
      }
    })

    return createFrame(columns, frame.rows.map((row) => producers.flatMap((produce) => produce(row))))
  },
}
