import type { Cell, DataFrame } from '../pipeline/DataFrame'

export type TableRow = { __row: number } & Record<string, Cell>

/** Display text for one cell: a dash for missing, numbers rounded to 4 decimals. */
export function formatCell(value: Cell): string {
  if (value === null) return '—'
  if (typeof value === 'number') return String(Number(value.toFixed(4)))
  return value
}

/** Rows of a frame as keyed objects for the Table component, at most `limit` of them. */
export function frameToRows(frame: DataFrame, limit: number): { rows: TableRow[]; truncated: boolean } {
  const rows = frame.rows.slice(0, limit).map((row, r) => {
    const entry: TableRow = { __row: r + 1 }
    frame.columns.forEach((column, c) => {
      entry[column.name] = row[c]
    })
    return entry
  })
  return { rows, truncated: frame.rows.length > limit }
}

export function missingCount(frame: DataFrame): number {
  return frame.rows.reduce((total, row) => total + row.filter((v) => v === null).length, 0)
}
