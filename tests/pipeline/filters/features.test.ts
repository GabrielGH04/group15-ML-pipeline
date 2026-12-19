import { describe, it, expect } from 'vitest'
import { featureFilter } from '../../../src/pipeline/filters/features'
import { parseCsv } from '../../../src/pipeline/filters/csv'
import { columnValues } from '../../../src/pipeline/DataFrame'

const run = (csv: string, options = featureFilter.defaults, target?: string) => {
  const frame = parseCsv(csv)
  featureFilter.validate(frame, options, { target })
  return featureFilter.process(frame, options, { target })
}

const names = (csv: string, options = featureFilter.defaults, target?: string) =>
  run(csv, options, target).columns.map((c) => c.name)

describe('featureFilter', () => {
  it('adds a squared feature for every numeric feature by default', () => {
    const out = run('a,b\n1,2\n3,4\n')
    expect(out.columns.map((c) => c.name)).toEqual(['a', 'b', 'a^2', 'b^2'])
    expect(columnValues(out, 'b^2')).toEqual([4, 16])
  })

  it('adds pairwise interaction features when enabled', () => {
    const opts = { polynomial: false, interactions: true, varianceThreshold: 0 }
    const out = run('a,b,c\n1,2,3\n2,3,5\n', opts)
    expect(out.columns.map((c) => c.name)).toEqual(['a', 'b', 'c', 'a*b', 'a*c', 'b*c'])
    expect(columnValues(out, 'a*c')).toEqual([3, 10])
  })

  it('drops low-variance features, keeping the target', () => {
    const opts = { polynomial: false, interactions: false, varianceThreshold: 0 }
    expect(names('a,const,y\n1,5,1\n2,5,1\n', opts, 'y')).toEqual(['a', 'y'])
  })

  it('never derives features from the target', () => {
    expect(names('a,y\n1,0\n2,1\n', featureFilter.defaults, 'y')).toEqual(['a', 'y', 'a^2'])
  })

  it('rejects text features and suggests running encoding first', () => {
    const frame = parseCsv('a,c\n1,x\n')
    expect(() => featureFilter.validate(frame, featureFilter.defaults, {})).toThrow(
      expect.objectContaining({ code: 'NOT_NUMERIC', hint: expect.stringMatching(/encoding/i) }),
    )
  })

  it('rejects missing values', () => {
    const frame = parseCsv('a\n1\nNA\n')
    expect(() => featureFilter.validate(frame, featureFilter.defaults, {})).toThrow(
      expect.objectContaining({ code: 'MISSING_VALUES' }),
    )
  })

  it('rejects a negative variance threshold', () => {
    const frame = parseCsv('a\n1\n')
    expect(() =>
      featureFilter.validate(frame, { ...featureFilter.defaults, varianceThreshold: -1 }, {}),
    ).toThrow(expect.objectContaining({ code: 'BAD_OPTION' }))
  })
})
