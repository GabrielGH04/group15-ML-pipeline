import { describe, it, expect } from 'vitest'
import { Pipe } from '../../src/pipeline/Pipe'

describe('Pipe', () => {
  it('delivers values to the reader in the order they were written', async () => {
    const pipe = new Pipe<number>()
    const received: number[] = []
    const reader = (async () => {
      for await (const v of pipe) received.push(v)
    })()
    await pipe.write(1)
    await pipe.write(2)
    pipe.close()
    await reader
    expect(received).toEqual([1, 2])
  })

  it('applies backpressure: a write waits until the reader takes the value', async () => {
    const pipe = new Pipe<string>()
    let delivered = false
    const write = pipe.write('a').then(() => {
      delivered = true
    })
    await Promise.resolve()
    expect(delivered).toBe(false)
    await pipe.read()
    await write
    expect(delivered).toBe(true)
  })

  it('reports done once closed and drained', async () => {
    const pipe = new Pipe<number>()
    pipe.close()
    expect(await pipe.read()).toEqual({ done: true, value: undefined })
  })

  it('rejects writes after it is closed', async () => {
    const pipe = new Pipe<number>()
    pipe.close()
    await expect(pipe.write(1)).rejects.toThrow(/closed/i)
  })

  it('passes a failure on to the reader', async () => {
    const pipe = new Pipe<number>()
    pipe.fail(new Error('upstream broke'))
    await expect(pipe.read()).rejects.toThrow('upstream broke')
  })

  it('fails a pending reader when the writer fails later', async () => {
    const pipe = new Pipe<number>()
    const pending = pipe.read()
    pipe.fail(new Error('late failure'))
    await expect(pending).rejects.toThrow('late failure')
  })

  it('wakes a pending reader with done when closed', async () => {
    const pipe = new Pipe<number>()
    const pending = pipe.read()
    pipe.close()
    expect((await pending).done).toBe(true)
  })

  it('counts the values that passed through it', async () => {
    const pipe = new Pipe<number>()
    const reader = (async () => {
      for await (const _ of pipe) void _
    })()
    await pipe.write(1)
    await pipe.write(2)
    pipe.close()
    await reader
    expect(pipe.transferred).toBe(2)
  })
})
