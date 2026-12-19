import { describe, it, expect } from 'vitest'
import { Pipeline, type PipelineEvent } from '../../src/pipeline/Pipeline'
import { createFrame, type DataFrame } from '../../src/pipeline/DataFrame'
import { PipelineError } from '../../src/pipeline/errors'
import type { Filter } from '../../src/pipeline/Filter'

const source = createFrame([{ name: 'x', type: 'number' }], [[1], [2], [3]])

/** Test filter: multiplies column x by a factor. */
const multiply: Filter<{ factor: number }> = {
  id: 'multiply',
  name: 'Multiply',
  description: 'x * factor',
  defaults: { factor: 2 },
  validate(_frame, options) {
    if (options.factor === 0) throw new PipelineError('BAD_OPTION', 'factor must not be 0')
  },
  process(frame, options) {
    return createFrame(frame.columns as never, frame.rows.map((r) => [(r[0] as number) * options.factor]))
  },
}

/** Test filter: drops the first row. */
const dropFirst: Filter = {
  id: 'drop-first',
  name: 'Drop first',
  description: 'removes row 0',
  defaults: {},
  validate() {},
  process(frame) {
    return createFrame(frame.columns as never, frame.rows.slice(1) as never)
  },
}

const crash: Filter = {
  id: 'crash',
  name: 'Crash',
  description: 'throws a non-pipeline error',
  defaults: {},
  validate() {},
  process() {
    throw new TypeError('boom')
  },
}

const xs = (f: DataFrame | undefined) => f?.rows.map((r) => r[0])

describe('Pipeline', () => {
  it('passes data through every filter in order', async () => {
    const result = await new Pipeline([
      { filter: multiply, options: { factor: 10 } },
      { filter: dropFirst },
    ]).run(source)
    expect(result.status).toBe('success')
    expect(xs(result.output)).toEqual([20, 30])
  })

  it('uses a filter\u2019s defaults when no options are given', async () => {
    const result = await new Pipeline([{ filter: multiply }]).run(source)
    expect(xs(result.output)).toEqual([2, 4, 6])
  })

  it('records a snapshot of the data leaving each stage', async () => {
    const result = await new Pipeline([{ filter: multiply }, { filter: dropFirst }]).run(source)
    expect(result.snapshots.map((s) => s.stageId)).toEqual(['multiply', 'drop-first'])
    expect(xs(result.snapshots[0].output)).toEqual([2, 4, 6])
    expect(result.snapshots[1].rowsIn).toBe(3)
    expect(result.snapshots[1].rowsOut).toBe(2)
  })

  it('emits start and complete events for every stage', async () => {
    const events: PipelineEvent[] = []
    await new Pipeline([{ filter: multiply }, { filter: dropFirst }]).run(source, {
      onEvent: (e) => events.push(e),
    })
    expect(events.map((e) => `${e.type}:${e.index}`)).toEqual([
      'stage-start:0',
      'stage-complete:0',
      'stage-start:1',
      'stage-complete:1',
    ])
  })

  it('stops at a failing stage, reports it, and skips the stages after it', async () => {
    const events: PipelineEvent[] = []
    const result = await new Pipeline([
      { filter: dropFirst },
      { filter: multiply, options: { factor: 0 } },
      { filter: dropFirst },
    ]).run(source, { onEvent: (e) => events.push(e) })

    expect(result.status).toBe('failed')
    expect(result.failedStage).toBe(1)
    expect(result.error?.code).toBe('BAD_OPTION')
    expect(result.output).toBeUndefined()
    expect(events.map((e) => e.type)).toEqual([
      'stage-start',
      'stage-complete',
      'stage-start',
      'stage-error',
      'stage-skipped',
    ])
  })

  it('wraps an unexpected error from a filter in a PipelineError', async () => {
    const result = await new Pipeline([{ filter: crash }]).run(source)
    expect(result.status).toBe('failed')
    expect(result.error).toBeInstanceOf(PipelineError)
    expect(result.error?.code).toBe('FILTER_CRASH')
    expect(result.error?.message).toMatch(/boom/)
  })

  it('passes the run context (target column) to filters', async () => {
    let seen: string | undefined
    const spy: Filter = { ...dropFirst, id: 'spy', process: (f, _o, ctx) => ((seen = ctx.target), f) }
    await new Pipeline([{ filter: spy }]).run(source, { context: { target: 'x' } })
    expect(seen).toBe('x')
  })

  it('can pause before each stage so the UI can animate the data flow', async () => {
    const started = performance.now()
    const result = await new Pipeline([{ filter: multiply }, { filter: dropFirst }]).run(source, {
      stageDelayMs: 40,
    })
    expect(result.status).toBe('success')
    expect(performance.now() - started).toBeGreaterThanOrEqual(75)
  })

  it('refuses to build a pipeline with no filters', () => {
    expect(() => new Pipeline([])).toThrow(/at least one filter/i)
  })
})
