import { createFrame, inferType, type Cell, type DataFrame } from '../DataFrame'
import { PipelineError } from '../errors'

const MISSING_MARKERS = new Set(['', 'NA', 'N/A', 'NaN', 'null', '?'])

/** Split CSV text into records of raw fields, honouring quotes. Returns [lineNumber, fields][]. */
function tokenize(text: string): [number, string[]][] {
  const records: [number, string[]][] = []
  let fields: string[] = []
  let field = ''
  let inQuotes = false
  let line = 1
  let recordLine = 1
  let fieldQuoted = false

  const endField = () => {
    fields.push(fieldQuoted ? field : field.trim())
    field = ''
    fieldQuoted = false
  }
  const endRecord = () => {
    endField()
    const blank = fields.length === 1 && fields[0] === ''
    if (!blank) records.push([recordLine, fields])
    fields = []
  }

  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (inQuotes) {
      if (ch === '"' && text[i + 1] === '"') {
        field += '"'
        i++
      } else if (ch === '"') {
        inQuotes = false
      } else {
        if (ch === '\n') line++
        field += ch
      }
    } else if (ch === '"' && field.trim() === '') {
      inQuotes = true
      fieldQuoted = true
      field = ''
    } else if (ch === ',') {
      endField()
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++
      endRecord()
      line++
      recordLine = line
    } else if (!fieldQuoted) {
      field += ch
    }
  }
  if (inQuotes) {
    throw new PipelineError('CSV_QUOTE', `Unterminated quoted field starting on line ${recordLine}`)
  }
  if (field !== '' || fields.length > 0) endRecord()
  return records
}

function toCell(raw: string): Cell {
  if (MISSING_MARKERS.has(raw)) return null
  const n = Number(raw)
  return Number.isFinite(n) ? n : raw
}

/**
 * Source: turns CSV text into the first DataFrame of the pipeline.
 * The first record is the header. Types are inferred per column.
 */
export function parseCsv(text: string): DataFrame {
  const records = tokenize(text)
  if (records.length === 0) throw new PipelineError('CSV_EMPTY', 'The CSV file is empty')

  const [, header] = records[0]
  header.forEach((name, i) => {
    if (name === '') {
      throw new PipelineError('CSV_HEADER', `Header column ${i + 1} has no name`)
    }
  })
  const body = records.slice(1)
  if (body.length === 0) {
    throw new PipelineError('CSV_NO_ROWS', 'The CSV file has a header but no data rows')
  }

  const rows = body.map(([lineNo, fields]) => {
    if (fields.length !== header.length) {
      throw new PipelineError(
        'CSV_RAGGED',
        `Line ${lineNo} has ${fields.length} fields but the header has ${header.length}`,
        'Check that line for a missing or extra comma',
      )
    }
    return fields.map(toCell)
  })

  // A column that mixes numbers and text is a text column: keep its numbers as text.
  const columns = header.map((name, c) => ({ name, type: inferType(rows.map((r) => r[c])) }))
  const typedRows = rows.map((row) =>
    row.map((v, c) => (columns[c].type === 'string' && typeof v === 'number' ? String(v) : v)),
  )
  return createFrame(columns, typedRows)
}

function quote(value: Cell): string {
  if (value === null) return ''
  const s = String(value)
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

/** Sink: writes a DataFrame back out as CSV text. */
export function toCsv(frame: DataFrame): string {
  const lines = [frame.columns.map((c) => quote(c.name)).join(',')]
  for (const row of frame.rows) lines.push(row.map(quote).join(','))
  return lines.join('\n') + '\n'
}
