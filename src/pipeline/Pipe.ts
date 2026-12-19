import { PipelineError } from './errors'

type Waiter<T> = {
  resolve: (result: IteratorResult<T>) => void
  reject: (error: unknown) => void
}

/**
 * A pipe: the only connection between two filters.
 *
 * It is an asynchronous channel with a capacity of one value, so `write`
 * resolves only once the downstream filter has taken the value (backpressure).
 * The writer ends the stream with `close()`, or with `fail(error)` to tell the
 * reader that something upstream broke.
 */
export class Pipe<T> implements AsyncIterable<T> {
  private buffer: { value: T; delivered: () => void } | null = null
  private reader: Waiter<T> | null = null
  private closed = false
  private failure: unknown = null
  private count = 0

  /** How many values have been read out of this pipe. */
  get transferred(): number {
    return this.count
  }

  write(value: T): Promise<void> {
    if (this.closed) return Promise.reject(new PipelineError('PIPE_CLOSED', 'Cannot write to a closed pipe'))
    return new Promise<void>((delivered) => {
      if (this.reader) {
        const reader = this.reader
        this.reader = null
        this.count++
        reader.resolve({ done: false, value })
        delivered()
      } else {
        this.buffer = { value, delivered }
      }
    })
  }

  read(): Promise<IteratorResult<T>> {
    if (this.buffer) {
      const { value, delivered } = this.buffer
      this.buffer = null
      this.count++
      delivered()
      return Promise.resolve({ done: false, value })
    }
    if (this.failure !== null) return Promise.reject(this.failure)
    if (this.closed) return Promise.resolve({ done: true, value: undefined })
    return new Promise((resolve, reject) => {
      this.reader = { resolve, reject }
    })
  }

  close(): void {
    this.closed = true
    this.wakeReader()
  }

  fail(error: unknown): void {
    this.failure = error
    this.closed = true
    this.wakeReader()
  }

  private wakeReader(): void {
    if (!this.reader) return
    const reader = this.reader
    this.reader = null
    if (this.failure !== null) reader.reject(this.failure)
    else reader.resolve({ done: true, value: undefined })
  }

  async *[Symbol.asyncIterator](): AsyncIterator<T> {
    for (;;) {
      const next = await this.read()
      if (next.done) return
      yield next.value
    }
  }
}
