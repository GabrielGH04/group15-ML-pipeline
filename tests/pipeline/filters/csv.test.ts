import { describe, it, expect } from 'vitest'
import { parseCsv, toCsv } from '../../../src/pipeline/filters/csv'
import { createFrame } from '../../../src/pipeline/DataFrame'

describe('parseCsv (source)', () => {
  it('reads a header and rows, and infers column types', () => {
    const frame = parseCsv('age,city\n30,Ankara\n41,Izmir\n')
    expect(frame.columns).toEqual([
      { name: 'age', type: 'number' },
      { name: 'city', type: 'string' },
    ])
    expect(frame.rows).toEqual([[30, 'Ankara'], [41, 'Izmir']])
  })

  it('handles CRLF line endings and blank trailing lines', () => {
    expect(parseCsv('a,b\r\n1,2\r\n\r\n').rows).toEqual([[1, 2]])
  })

  it('handles quoted fields containing commas and escaped quotes', () => {
    const frame = parseCsv('name,note\n"Smith, J","said ""hi"""\n')
    expect(frame.rows[0]).toEqual(['Smith, J', 'said "hi"'])
  })

  it('reads empty cells and NA / ? markers as missing values', () => {
    expect(parseCsv('a,b,c\n1,,NA\n2,?,3\n').rows).toEqual([
      [1, null, null],
      [2, null, 3],
    ])
  })

  it('trims whitespace around values and header names', () => {
    const frame = parseCsv(' a , b \n 1 , x \n')
    expect(frame.columns.map((c) => c.name)).toEqual(['a', 'b'])
    expect(frame.rows[0]).toEqual([1, 'x'])
  })

  it('rejects an empty file', () => {
    expect(() => parseCsv('   \n')).toThrow(expect.objectContaining({ code: 'CSV_EMPTY' }))
  })

  it('rejects a file that has a header but no data rows', () => {
    expect(() => parseCsv('a,b\n')).toThrow(expect.objectContaining({ code: 'CSV_NO_ROWS' }))
  })

  it('rejects a row with the wrong number of fields and names its line', () => {
    expect(() => parseCsv('a,b\n1,2\n3\n')).toThrow(/line 3/i)
    expect(() => parseCsv('a,b\n1,2\n3\n')).toThrow(expect.objectContaining({ code: 'CSV_RAGGED' }))
  })

  it('rejects an empty header name', () => {
    expect(() => parseCsv('a,,c\n1,2,3\n')).toThrow(expect.objectContaining({ code: 'CSV_HEADER' }))
  })

  it('rejects an unterminated quote', () => {
    expect(() => parseCsv('a\n"open\n')).toThrow(expect.objectContaining({ code: 'CSV_QUOTE' }))
  })
})

describe('toCsv (sink)', () => {
  it('writes a header and rows, quoting where needed and leaving missing values empty', () => {
    const frame = createFrame(
      [
        { name: 'name', type: 'string' },
        { name: 'score', type: 'number' },
      ],
      [['Smith, J', 1.5], ['say "hi"', null]],
    )
    expect(toCsv(frame)).toBe('name,score\n"Smith, J",1.5\n"say ""hi""",\n')
  })

  it('round-trips through parseCsv', () => {
    const text = 'a,b\n1,x\n2,y\n'
    expect(toCsv(parseCsv(text))).toBe(text)
  })
})
