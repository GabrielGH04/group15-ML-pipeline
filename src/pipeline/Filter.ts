import type { DataFrame } from './DataFrame'

/** Run-wide settings every filter can read, such as which column is the label. */
export interface FilterContext {
  readonly target?: string
}

/**
 * A filter: one self-contained processing stage.
 *
 * A filter knows nothing about the stages before or after it. It only receives
 * a frame from its input pipe and returns a new frame for its output pipe.
 *
 * - `validate` checks that the incoming frame and options are acceptable and
 *   throws a PipelineError (with a hint) when they are not.
 * - `process` does the transformation. It is only called after `validate`.
 */
export interface Filter<O extends object = object> {
  readonly id: string
  readonly name: string
  readonly description: string
  readonly defaults: O
  validate(frame: DataFrame, options: O, context: FilterContext): void
  process(frame: DataFrame, options: O, context: FilterContext): DataFrame
}

/** One stage of a pipeline: a filter plus the options it runs with. */
export interface StageConfig {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  readonly filter: Filter<any>
  readonly options?: object
}
