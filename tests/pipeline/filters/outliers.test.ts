import { describe, it, expect } from 'vitest'
import { outlierFilter } from '../../../src/pipeline/filters/outliers'
import { parseCsv } from '../../../src/pipeline/filters/csv'
import { columnValues } from '../../../src/pipeline/DataFrame'

const run = (csv: string, options = outlierFilter.defaults, target?: string) => {
  const frame = parseCsv(csv)
  outlierFilter.validate(frame, options, { target })
  return outlierFilter.process(frame, options, { target })
}

describe('outlierFilter (IQR rule)', () => {
  it('removes rows with a value far outside the interquartile range', () => {
    expect(columnValues(run('x\n1\n2\n3\n4\n5\n100\n'), 'x')).toEqual([1, 2, 3, 4, 5])
  })

  it('keeps every row when the multiplier is very large', () => {
    expect(run('x\n1\n2\n3\n4\n5\n100\n', { k: 100 }).rows).toHaveLength(6)
  })

  it('ignores the target column', () => {
    const out = run('x,y\n1,1\n2,2\n3,3\n4,4\n5,500\n', outlierFilter.defaults, 'y')
    expect(out.rows).toHaveLength(5)
  })

  it('ignores text columns', () => {
    expect(run('x,c\n1,a\n2,b\n3,c\n4,d\n').rows).toHaveLength(4)
  })

  it('rejects a multiplier that is not positive', () => {
    const frame = parseCsv('x\n1\n')
    expect(() => outlierFilter.validate(frame, { k: 0 }, {})).toThrow(
      expect.objectContaining({ code: 'BAD_OPTION' }),
    )
  })

  it('ignores missing numbers when computing bounds and keeps those rows', () => {
    const out = run('x\n1\n2\nNA\n3\n4\n5\n100\n')
    expect(columnValues(out, 'x')).toEqual([1, 2, null, 3, 4, 5])
  })
})
