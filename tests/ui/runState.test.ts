import { describe, it, expect } from 'vitest'
import { startRun, applyEvent, finishRun } from '../../src/ui/runState'
import { createFrame } from '../../src/pipeline/DataFrame'
import { PipelineError } from '../../src/pipeline/errors'
import type { StageSnapshot } from '../../src/pipeline/Pipeline'

const frame = createFrame([{ name: 'x', type: 'number' }], [[1]])
const snapshot = (index: number, stageId: string): StageSnapshot => ({
  index,
  stageId,
  stageName: stageId,
  output: frame,
  rowsIn: 2,
  rowsOut: 1,
  columnsIn: 1,
  columnsOut: 1,
  durationMs: 0.5,
})

describe('run state', () => {
  it('starts with every stage pending and the run in progress', () => {
    const state = startRun(3)
    expect(state.phase).toBe('running')
    expect(state.stages).toEqual(['pending', 'pending', 'pending'])
    expect(state.snapshots).toEqual([])
  })

  it('marks a stage running, then done with its snapshot', () => {
    let state = startRun(2)
    state = applyEvent(state, { type: 'stage-start', index: 0, stageId: 'scale' }, 1)
    expect(state.stages[0]).toBe('running')
    state = applyEvent(state, { type: 'stage-complete', index: 0, stageId: 'scale', snapshot: snapshot(0, 'scale') }, 2)
    expect(state.stages).toEqual(['done', 'pending'])
    expect(state.snapshots).toHaveLength(1)
  })

  it('records an error and marks downstream stages skipped', () => {
    const error = new PipelineError('MISSING_VALUES', 'has missing', 'add imputation')
    let state = startRun(3)
    state = applyEvent(state, { type: 'stage-error', index: 1, stageId: 'scale', error }, 3)
    state = applyEvent(state, { type: 'stage-skipped', index: 2, stageId: 'encode' }, 3)
    expect(state.stages).toEqual(['pending', 'error', 'skipped'])
    expect(state.error).toEqual({ index: 1, stageId: 'scale', error })
  })

  it('writes one log line per event with its time and stage', () => {
    let state = startRun(1)
    state = applyEvent(state, { type: 'stage-start', index: 0, stageId: 'impute' }, 12.3)
    state = applyEvent(state, { type: 'stage-complete', index: 0, stageId: 'impute', snapshot: snapshot(0, 'impute') }, 15)
    expect(state.log.map((l) => [l.kind, l.stageId])).toEqual([
      ['start', 'impute'],
      ['complete', 'impute'],
    ])
    expect(state.log[0].atMs).toBe(12.3)
    expect(state.log[1].message).toMatch(/2 → 1 rows/)
  })

  it('does not mutate the previous state', () => {
    const before = startRun(1)
    applyEvent(before, { type: 'stage-start', index: 0, stageId: 'impute' }, 1)
    expect(before.stages).toEqual(['pending'])
    expect(before.log).toEqual([])
  })

  it('finishes as success or failed from the run result', () => {
    expect(finishRun(startRun(1), { status: 'success', snapshots: [], output: frame }).phase).toBe('success')
    expect(finishRun(startRun(1), { status: 'failed', snapshots: [] }).phase).toBe('failed')
  })
})
