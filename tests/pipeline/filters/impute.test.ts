import { describe, it, expect } from 'vitest'
import { imputeFilter } from '../../../src/pipeline/filters/impute'
import { parseCsv } from '../../../src/pipeline/filters/csv'
import { columnValues } from '../../../src/pipeline/DataFrame'

const run = (csv: string, options = imputeFilter.defaults, target?: string) => {
  const frame = parseCsv(csv)
  imputeFilter.validate(frame, options, { target })
  return imputeFilter.process(frame, options, { target })
}

describe('imputeFilter', () => {
  it('fills missing numbers with the column mean by default', () => {
    expect(columnValues(run('a\n1\nNA\n3\n'), 'a')).toEqual([1, 2, 3])
  })

  it('fills missing numbers with the median when asked', () => {
    const out = run('a\n1\nNA\n2\n10\n', { ...imputeFilter.defaults, numericStrategy: 'median' })
    expect(columnValues(out, 'a')).toEqual([1, 2, 2, 10])
  })

  it('fills missing categories with the most frequent value', () => {
    expect(columnValues(run('c\nx\nNA\ny\nx\n'), 'c')).toEqual(['x', 'x', 'y', 'x'])
  })

  it('breaks a tie between categories by first appearance', () => {
    expect(columnValues(run('c\ny\nx\nNA\n'), 'c')).toEqual(['y', 'x', 'y'])
  })

  it('drops rows whose target is missing instead of inventing a label', () => {
    const out = run('a,label\n1,yes\n2,NA\n3,no\n', imputeFilter.defaults, 'label')
    expect(columnValues(out, 'label')).toEqual(['yes', 'no'])
    expect(columnValues(out, 'a')).toEqual([1, 3])
  })

  it('leaves complete data unchanged', () => {
    expect(run('a,b\n1,x\n2,y\n').rows).toEqual([[1, 'x'], [2, 'y']])
  })

  it('rejects a column with no values at all', () => {
    const frame = parseCsv('a,b\n1,NA\n2,NA\n')
    expect(() => imputeFilter.validate(frame, imputeFilter.defaults, {})).toThrow(
      expect.objectContaining({ code: 'EMPTY_COLUMN' }),
    )
  })

  it('rejects an unknown strategy', () => {
    const frame = parseCsv('a\n1\n')
    expect(() =>
      imputeFilter.validate(frame, { ...imputeFilter.defaults, numericStrategy: 'mode' as never }, {}),
    ).toThrow(expect.objectContaining({ code: 'BAD_OPTION' }))
  })
})
