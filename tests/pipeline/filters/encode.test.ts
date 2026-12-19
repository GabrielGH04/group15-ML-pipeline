import { describe, it, expect } from 'vitest'
import { encodeFilter } from '../../../src/pipeline/filters/encode'
import { parseCsv } from '../../../src/pipeline/filters/csv'

const run = (csv: string, options = encodeFilter.defaults, target?: string) => {
  const frame = parseCsv(csv)
  encodeFilter.validate(frame, options, { target })
  return encodeFilter.process(frame, options, { target })
}

describe('encodeFilter', () => {
  it('one-hot encodes a category into sorted 0/1 columns in its place', () => {
    const out = run('n,color,m\n1,red,7\n2,blue,8\n3,red,9\n')
    expect(out.columns).toEqual([
      { name: 'n', type: 'number' },
      { name: 'color=blue', type: 'number' },
      { name: 'color=red', type: 'number' },
      { name: 'm', type: 'number' },
    ])
    expect(out.rows).toEqual([
      [1, 0, 1, 7],
      [2, 1, 0, 8],
      [3, 0, 1, 9],
    ])
  })

  it('label encodes categories as sorted integer codes', () => {
    const out = run('color\nred\nblue\ngreen\n', { ...encodeFilter.defaults, method: 'label' })
    expect(out.columns).toEqual([{ name: 'color', type: 'number' }])
    expect(out.rows).toEqual([[2], [0], [1]])
  })

  it('leaves the target column as it is', () => {
    const out = run('x,species\n1,setosa\n2,virginica\n', encodeFilter.defaults, 'species')
    expect(out.rows).toEqual([[1, 'setosa'], [2, 'virginica']])
  })

  it('returns numeric-only data unchanged', () => {
    expect(run('x,y\n1,2\n').rows).toEqual([[1, 2]])
  })

  it('rejects missing categories', () => {
    const frame = parseCsv('c\na\nNA\n')
    expect(() => encodeFilter.validate(frame, encodeFilter.defaults, {})).toThrow(
      expect.objectContaining({ code: 'MISSING_VALUES' }),
    )
  })

  it('rejects one-hot on a column with too many categories and suggests label encoding', () => {
    const csv = 'c\n' + Array.from({ length: 5 }, (_, i) => `v${i}`).join('\n') + '\n'
    const frame = parseCsv(csv)
    expect(() => encodeFilter.validate(frame, { method: 'onehot', maxCategories: 4 }, {})).toThrow(
      expect.objectContaining({ code: 'TOO_MANY_CATEGORIES', hint: expect.stringMatching(/label/i) }),
    )
  })

  it('rejects an unknown method', () => {
    const frame = parseCsv('c\na\n')
    expect(() =>
      encodeFilter.validate(frame, { ...encodeFilter.defaults, method: 'hash' as never }, {}),
    ).toThrow(expect.objectContaining({ code: 'BAD_OPTION' }))
  })
})
