import { describe, it, expect } from 'vitest'
import {
  createFrame,
  columnIndex,
  columnValues,
  inferType,
  featureColumns,
} from '../../src/pipeline/DataFrame'
import { PipelineError } from '../../src/pipeline/errors'

const cols = [
  { name: 'age', type: 'number' as const },
  { name: 'city', type: 'string' as const },
]

describe('createFrame', () => {
  it('builds a frame with the given columns and rows', () => {
    const frame = createFrame(cols, [[30, 'Ankara'], [41, 'Izmir']])
    expect(frame.columns.map((c) => c.name)).toEqual(['age', 'city'])
    expect(frame.rows).toHaveLength(2)
  })

  it('returns an immutable frame so filters cannot mutate their input', () => {
    const frame = createFrame(cols, [[30, 'Ankara']])
    expect(Object.isFrozen(frame)).toBe(true)
    expect(Object.isFrozen(frame.rows)).toBe(true)
    expect(Object.isFrozen(frame.rows[0])).toBe(true)
  })

  it('rejects a row whose length does not match the columns', () => {
    expect(() => createFrame(cols, [[30]])).toThrow(PipelineError)
  })

  it('rejects duplicate column names', () => {
    expect(() => createFrame([cols[0], cols[0]], [])).toThrow(/duplicate column/i)
  })
})

describe('column helpers', () => {
  const frame = createFrame(cols, [[30, 'Ankara'], [null, 'Izmir']])

  it('finds a column index by name', () => {
    expect(columnIndex(frame, 'city')).toBe(1)
  })

  it('throws a PipelineError for an unknown column', () => {
    expect(() => columnIndex(frame, 'salary')).toThrow(/unknown column/i)
  })

  it('returns all values of one column', () => {
    expect(columnValues(frame, 'age')).toEqual([30, null])
  })

  it('lists feature columns of a type, excluding the target', () => {
    const f = createFrame(
      [...cols, { name: 'income', type: 'number' }],
      [[1, 'a', 2]],
    )
    expect(featureColumns(f, 'number', 'income')).toEqual(['age'])
    expect(featureColumns(f, 'string')).toEqual(['city'])
  })
})

describe('inferType', () => {
  it('is number when every non-missing value is a number', () => {
    expect(inferType([1, null, 2.5])).toBe('number')
  })

  it('is string when any value is text', () => {
    expect(inferType([1, 'x'])).toBe('string')
  })

  it('treats an all-missing column as number', () => {
    expect(inferType([null, null])).toBe('number')
  })
})
