import { PipelineError } from './errors'

/** One value in a table. `null` means missing. */
export type Cell = number | string | null

export type ColumnType = 'number' | 'string'

export interface Column {
  readonly name: string
  readonly type: ColumnType
}

/**
 * The message that flows through every pipe.
 *
 * Frames are frozen: a filter can never change its input, it can only return a
 * new frame. This keeps filters independent of one another, which is the core
 * rule of the Pipe-and-Filter pattern.
 */
export interface DataFrame {
  readonly columns: readonly Column[]
  readonly rows: readonly (readonly Cell[])[]
}

export function createFrame(columns: readonly Column[], rows: readonly (readonly Cell[])[]): DataFrame {
  const seen = new Set<string>()
  for (const column of columns) {
    if (seen.has(column.name)) {
      throw new PipelineError('DUPLICATE_COLUMN', `Duplicate column name "${column.name}"`)
    }
    seen.add(column.name)
  }
  rows.forEach((row, i) => {
    if (row.length !== columns.length) {
      throw new PipelineError(
        'ROW_SHAPE',
        `Row ${i + 1} has ${row.length} values but there are ${columns.length} columns`,
      )
    }
  })
  return Object.freeze({
    columns: Object.freeze(columns.map((c) => Object.freeze({ ...c }))),
    rows: Object.freeze(rows.map((r) => Object.freeze([...r]))),
  })
}

export function columnIndex(frame: DataFrame, name: string): number {
  const index = frame.columns.findIndex((c) => c.name === name)
  if (index === -1) throw new PipelineError('UNKNOWN_COLUMN', `Unknown column "${name}"`)
  return index
}

export function columnValues(frame: DataFrame, name: string): Cell[] {
  const index = columnIndex(frame, name)
  return frame.rows.map((row) => row[index])
}

/** Names of the columns of one type, leaving out the target column. */
export function featureColumns(frame: DataFrame, type: ColumnType, target?: string): string[] {
  return frame.columns.filter((c) => c.type === type && c.name !== target).map((c) => c.name)
}

export function inferType(values: readonly Cell[]): ColumnType {
  return values.every((v) => v === null || typeof v === 'number') ? 'number' : 'string'
}

/** Replace the values of one column, returning a new frame. */
export function mapColumn(
  frame: DataFrame,
  name: string,
  fn: (value: Cell, rowIndex: number) => Cell,
): DataFrame {
  const index = columnIndex(frame, name)
  const rows = frame.rows.map((row, r) => row.map((v, c) => (c === index ? fn(v, r) : v)))
  return createFrame(frame.columns, rows)
}
