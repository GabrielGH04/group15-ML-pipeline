/**
 * The single error type that crosses a pipe.
 *
 * `code` is machine-readable (the UI and tests branch on it), `message` says what
 * went wrong, and the optional `hint` tells the user how to fix the pipeline.
 */
export class PipelineError extends Error {
  readonly code: string
  readonly hint?: string

  constructor(code: string, message: string, hint?: string) {
    super(message)
    this.name = 'PipelineError'
    this.code = code
    this.hint = hint
  }
}

/** Turn anything a filter threw into a PipelineError, keeping real ones as-is. */
export function toPipelineError(error: unknown, stageName: string): PipelineError {
  if (error instanceof PipelineError) return error
  const detail = error instanceof Error ? error.message : String(error)
  return new PipelineError('FILTER_CRASH', `${stageName} failed unexpectedly: ${detail}`)
}
