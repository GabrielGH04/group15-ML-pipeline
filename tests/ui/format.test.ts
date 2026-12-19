import { describe, it, expect } from 'vitest'
import { formatCell, frameToRows, missingCount } from '../../src/ui/format'
import { createFrame } from '../../src/pipeline/DataFrame'

describe('formatCell', () => {
  it('shows a dash for a missing value', () => {
    expect(formatCell(null)).toBe('—')
  })

  it('rounds numbers to at most 4 decimals and drops trailing zeros', () => {
    expect(formatCell(0.123456)).toBe('0.1235')
    expect(formatCell(2.5)).toBe('2.5')
    expect(formatCell(3)).toBe('3')
  })

  it('shows text as it is', () => {
    expect(formatCell('setosa')).toBe('setosa')
  })
})

describe('frameToRows', () => {
  const frame = createFrame(
    [
      { name: 'a', type: 'number' },
      { name: 'b', type: 'string' },
    ],
    [[1, 'x'], [2, 'y'], [3, 'z']],
  )

  it('turns rows into keyed objects with a row id', () => {
    const { rows } = frameToRows(frame, 10)
    expect(rows[0]).toEqual({ __row: 1, a: 1, b: 'x' })
  })

  it('limits the number of rows and says when it cut some off', () => {
    const { rows, truncated } = frameToRows(frame, 2)
    expect(rows).toHaveLength(2)
    expect(truncated).toBe(true)
    expect(frameToRows(frame, 3).truncated).toBe(false)
  })
})

describe('missingCount', () => {
  it('counts the missing cells in a frame', () => {
    const frame = createFrame(
      [
        { name: 'a', type: 'number' },
        { name: 'b', type: 'string' },
      ],
      [[null, 'x'], [2, null], [null, null]],
    )
    expect(missingCount(frame)).toBe(4)
  })
})
