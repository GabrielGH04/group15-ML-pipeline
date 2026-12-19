import type { DataFrame } from './DataFrame'
import type { FilterContext, StageConfig } from './Filter'
import { Pipe } from './Pipe'
import { PipelineError, toPipelineError } from './errors'

export type PipelineEvent =
  | { type: 'stage-start'; index: number; stageId: string }
  | { type: 'stage-complete'; index: number; stageId: string; snapshot: StageSnapshot }
  | { type: 'stage-error'; index: number; stageId: string; error: PipelineError }
  | { type: 'stage-skipped'; index: number; stageId: string }

/** What one stage produced, kept so the UI can show the data after every pipe. */
export interface StageSnapshot {
  readonly index: number
  readonly stageId: string
  readonly stageName: string
  readonly output: DataFrame
  readonly rowsIn: number
  readonly rowsOut: number
  readonly columnsIn: number
  readonly columnsOut: number
  readonly durationMs: number
}

export interface RunResult {
  readonly status: 'success' | 'failed'
  readonly output?: DataFrame
  readonly snapshots: readonly StageSnapshot[]
  readonly failedStage?: number
  readonly error?: PipelineError
}

export interface RunOptions {
  readonly context?: FilterContext
  readonly onEvent?: (event: PipelineEvent) => void
  /** Optional pause before each stage runs, so a UI can show the data moving. */
  readonly stageDelayMs?: number
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

/** Callbacks a running filter uses to report its progress to the pipeline. */
interface StageHooks {
  start(): void
  complete(snapshot: StageSnapshot): void
  error(error: PipelineError): void
  skipped(): void
}

/** Marks a failure that happened further upstream, so later stages report "skipped". */
class UpstreamFailure {
  readonly error: PipelineError
  constructor(error: PipelineError) {
    this.error = error
  }
}

/**
 * Connects filters with pipes and runs them.
 *
 * For n filters it creates n + 1 pipes: the source writes into pipe 0, filter i
 * reads pipe i and writes pipe i + 1, and the sink reads the last pipe. Every
 * filter runs as its own concurrent task; the only thing they share is a pipe.
 */
export class Pipeline {
  private readonly stages: readonly StageConfig[]

  constructor(stages: readonly StageConfig[]) {
    if (stages.length === 0) {
      throw new PipelineError('EMPTY_PIPELINE', 'A pipeline needs at least one filter', 'Enable a stage')
    }
    this.stages = stages
  }

  async run(source: DataFrame, options: RunOptions = {}): Promise<RunResult> {
    const context = options.context ?? {}
    const emit = options.onEvent ?? (() => {})
    const pipes = Array.from({ length: this.stages.length + 1 }, () => new Pipe<DataFrame>())
    const snapshots: StageSnapshot[] = []
    let failure: { index: number; error: PipelineError } | undefined

    const filterTasks = this.stages.map((stage, index) => {
      const stageId = stage.filter.id
      return this.runFilter(stage, index, pipes[index], pipes[index + 1], context, options.stageDelayMs ?? 0, {
        start: () => emit({ type: 'stage-start', index, stageId }),
        complete: (snapshot) => {
          snapshots.push(snapshot)
          emit({ type: 'stage-complete', index, stageId, snapshot })
        },
        error: (error) => {
          failure = { index, error }
          emit({ type: 'stage-error', index, stageId, error })
        },
        skipped: () => emit({ type: 'stage-skipped', index, stageId }),
      })
    })

    // Sink: drain the last pipe.
    const sink = (async () => {
      let last: DataFrame | undefined
      try {
        for await (const frame of pipes[pipes.length - 1]) last = frame
      } catch {
        last = undefined
      }
      return last
    })()

    // Source: push the input frame into the first pipe.
    await pipes[0].write(source)
    pipes[0].close()

    await Promise.all(filterTasks)
    const output = await sink

    if (failure) {
      return { status: 'failed', snapshots, failedStage: failure.index, error: failure.error }
    }
    return { status: 'success', output, snapshots }
  }

  private async runFilter(
    stage: StageConfig,
    index: number,
    input: Pipe<DataFrame>,
    output: Pipe<DataFrame>,
    context: FilterContext,
    delayMs: number,
    hooks: StageHooks,
  ): Promise<void> {
    const { filter } = stage
    const options = { ...filter.defaults, ...(stage.options ?? {}) }
    try {
      for await (const frame of input) {
        hooks.start()
        if (delayMs > 0) await sleep(delayMs)
        const started = performance.now()
        let result: DataFrame
        try {
          filter.validate(frame, options, context)
          result = filter.process(frame, options, context)
        } catch (error) {
          const pipelineError = toPipelineError(error, filter.name)
          hooks.error(pipelineError)
          output.fail(new UpstreamFailure(pipelineError))
          return
        }
        hooks.complete({
          index,
          stageId: filter.id,
          stageName: filter.name,
          output: result,
          rowsIn: frame.rows.length,
          rowsOut: result.rows.length,
          columnsIn: frame.columns.length,
          columnsOut: result.columns.length,
          durationMs: performance.now() - started,
        })
        await output.write(result)
      }
      output.close()
    } catch (upstream) {
      // Our input pipe failed: an earlier stage broke, so this one is skipped.
      hooks.skipped()
      output.fail(upstream)
    }
  }
}
