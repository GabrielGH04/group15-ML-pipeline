import { describe, it, expect } from 'vitest'
import { FILTERS, buildPipeline, defaultStages } from '../../src/pipeline/registry'
import { DATASETS, getDataset } from '../../src/data/datasets'
import { parseCsv } from '../../src/pipeline/filters/csv'

describe('filter registry', () => {
  it('lists the stages in the scenario order: impute \u2192 outliers \u2192 scaling \u2192 encoding \u2192 feature extraction', () => {
    expect(FILTERS.map((f) => f.id)).toEqual(['impute', 'outliers', 'scale', 'encode', 'features'])
  })

  it('builds a pipeline from enabled stages only', async () => {
    const stages = defaultStages().map((s) => ({ ...s, enabled: s.id === 'scale' }))
    const result = await buildPipeline(stages).run(parseCsv('x\n0\n10\n'))
    expect(result.snapshots.map((s) => s.stageId)).toEqual(['scale'])
  })

  it('refuses to run when every stage is disabled', () => {
    const stages = defaultStages().map((s) => ({ ...s, enabled: false }))
    expect(() => buildPipeline(stages)).toThrow(/at least one filter/i)
  })

  it('rejects an unknown stage id', () => {
    expect(() => buildPipeline([{ id: 'nope', enabled: true, options: {} }])).toThrow(/unknown filter/i)
  })
})

describe('end-to-end: sample datasets through the default pipeline', () => {
  for (const dataset of DATASETS.filter((d) => !d.broken)) {
    it(`${dataset.name}: every stage succeeds and the output is fully numeric`, async () => {
      const result = await buildPipeline(defaultStages()).run(parseCsv(dataset.csv), {
        context: { target: dataset.target },
      })
      expect(result.error).toBeUndefined()
      expect(result.status).toBe('success')
      expect(result.snapshots).toHaveLength(FILTERS.length)
      const features = result.output!.columns.filter((c) => c.name !== dataset.target)
      expect(features.every((c) => c.type === 'number')).toBe(true)
      expect(result.output!.rows.every((r) => r.every((v) => v !== null))).toBe(true)
    })
  }

  it('the malformed sample fails at the source with a line number', () => {
    const broken = DATASETS.find((d) => d.broken)!
    expect(() => parseCsv(broken.csv)).toThrow(expect.objectContaining({ code: 'CSV_RAGGED' }))
  })

  it('churn without imputation fails at scaling and skips the later stages', async () => {
    const churn = getDataset('churn')
    const stages = defaultStages().map((s) => ({ ...s, enabled: s.id !== 'impute' }))
    const result = await buildPipeline(stages).run(parseCsv(churn.csv), {
      context: { target: churn.target },
    })
    expect(result.status).toBe('failed')
    expect(result.error?.code).toBe('MISSING_VALUES')
    expect(result.snapshots.map((s) => s.stageId)).toEqual(['outliers'])
    expect(result.failedStage).toBe(1)
  })

  it('feature extraction placed before encoding fails with a hint', async () => {
    const churn = getDataset('churn')
    const order = ['impute', 'features', 'encode']
    const stages = order.map((id) => defaultStages().find((s) => s.id === id)!)
    const result = await buildPipeline(stages).run(parseCsv(churn.csv), {
      context: { target: churn.target },
    })
    expect(result.error?.code).toBe('NOT_NUMERIC')
  })

  it('getDataset throws for an unknown id', () => {
    expect(() => getDataset('nope')).toThrow(/unknown dataset/i)
  })
})
