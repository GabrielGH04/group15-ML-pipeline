import { describe, it, expect } from 'vitest'
import { scaleFilter } from '../../../src/pipeline/filters/scale'
import { parseCsv } from '../../../src/pipeline/filters/csv'
import { columnValues } from '../../../src/pipeline/DataFrame'

const run = (csv: string, options = scaleFilter.defaults, target?: string) => {
  const frame = parseCsv(csv)
  scaleFilter.validate(frame, options, { target })
  return scaleFilter.process(frame, options, { target })
}

describe('scaleFilter', () => {
  it('min-max scales numbers into [0, 1] by default', () => {
    expect(columnValues(run('x\n2\n4\n6\n'), 'x')).toEqual([0, 0.5, 1])
  })

  it('z-score scales numbers to mean 0 and unit variance', () => {
    const values = columnValues(run('x\n2\n4\n6\n', { method: 'zscore' }), 'x') as number[]
    expect(values[0]).toBeCloseTo(-1.2247, 4)
    expect(values[1]).toBeCloseTo(0, 6)
    expect(values[2]).toBeCloseTo(1.2247, 4)
  })

  it('maps a constant column to 0 instead of dividing by zero', () => {
    expect(columnValues(run('x\n5\n5\n'), 'x')).toEqual([0, 0])
    expect(columnValues(run('x\n5\n5\n', { method: 'zscore' }), 'x')).toEqual([0, 0])
  })

  it('leaves text columns and the target untouched', () => {
    const out = run('x,c,y\n0,a,10\n10,b,20\n', scaleFilter.defaults, 'y')
    expect(out.rows).toEqual([[0, 'a', 10], [1, 'b', 20]])
  })

  it('rejects missing values and suggests adding imputation first', () => {
    const frame = parseCsv('x\n1\nNA\n')
    expect(() => scaleFilter.validate(frame, scaleFilter.defaults, {})).toThrow(
      expect.objectContaining({ code: 'MISSING_VALUES', hint: expect.stringMatching(/imputation/i) }),
    )
  })

  it('rejects an unknown method', () => {
    const frame = parseCsv('x\n1\n')
    expect(() => scaleFilter.validate(frame, { method: 'log' as never }, {})).toThrow(
      expect.objectContaining({ code: 'BAD_OPTION' }),
    )
  })
})
