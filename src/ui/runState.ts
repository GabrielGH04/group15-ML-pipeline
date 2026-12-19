import type { PipelineEvent, RunResult, StageSnapshot } from '../pipeline/Pipeline'
import type { PipelineError } from '../pipeline/errors'

export type StageStatus = 'pending' | 'running' | 'done' | 'error' | 'skipped'

export interface LogEntry {
  id: number
  /** Milliseconds since the run started. */
  atMs: number
  stageId: string
  kind: 'start' | 'complete' | 'error' | 'skipped'
  message: string
}

/** Everything the UI shows about one pipeline run. Derived only from pipeline events. */
export interface RunState {
  phase: 'idle' | 'running' | 'success' | 'failed'
  stages: StageStatus[]
  snapshots: StageSnapshot[]
  error?: { index: number; stageId: string; error: PipelineError }
  log: LogEntry[]
}

export const idleRun: RunState = { phase: 'idle', stages: [], snapshots: [], log: [] }

export function startRun(stageCount: number): RunState {
  return { phase: 'running', stages: Array<StageStatus>(stageCount).fill('pending'), snapshots: [], log: [] }
}

function describe(event: PipelineEvent): string {
  switch (event.type) {
    case 'stage-start':
      return 'received a frame from its input pipe'
    case 'stage-complete': {
      const s = event.snapshot
      return `wrote to its output pipe: ${s.rowsIn} → ${s.rowsOut} rows, ${s.columnsIn} → ${s.columnsOut} columns`
    }
    case 'stage-error':
      return `failed: ${event.error.message}`
    case 'stage-skipped':
      return 'skipped because an upstream stage failed'
  }
}

const STATUS_BY_EVENT: Record<PipelineEvent['type'], StageStatus> = {
  'stage-start': 'running',
  'stage-complete': 'done',
  'stage-error': 'error',
  'stage-skipped': 'skipped',
}

const KIND_BY_EVENT: Record<PipelineEvent['type'], LogEntry['kind']> = {
  'stage-start': 'start',
  'stage-complete': 'complete',
  'stage-error': 'error',
  'stage-skipped': 'skipped',
}

/** Pure reducer: returns the next state for one pipeline event. */
export function applyEvent(state: RunState, event: PipelineEvent, atMs: number): RunState {
  const stages = state.stages.map((s, i) => (i === event.index ? STATUS_BY_EVENT[event.type] : s))
  const log = [
    ...state.log,
    { id: state.log.length, atMs, stageId: event.stageId, kind: KIND_BY_EVENT[event.type], message: describe(event) },
  ]
  return {
    ...state,
    stages,
    log,
    snapshots: event.type === 'stage-complete' ? [...state.snapshots, event.snapshot] : state.snapshots,
    error: event.type === 'stage-error' ? { index: event.index, stageId: event.stageId, error: event.error } : state.error,
  }
}

export function finishRun(state: RunState, result: RunResult): RunState {
  return { ...state, phase: result.status === 'success' ? 'success' : 'failed' }
}
