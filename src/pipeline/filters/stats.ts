import type { Cell, DataFrame } from '../DataFrame'
import { columnValues } from '../DataFrame'
import { PipelineError } from '../errors'

/** Present numbers of a column, skipping missing values. */
export const presentNumbers = (values: readonly Cell[]): number[] =>
  values.filter((v): v is number => typeof v === 'number')

export const mean = (xs: readonly number[]): number => xs.reduce((a, b) => a + b, 0) / xs.length

export function median(xs: readonly number[]): number {
  return quantile(xs, 0.5)
}

/** Quantile with linear interpolation between the two nearest ranks. */
export function quantile(xs: readonly number[], q: number): number {
  const sorted = [...xs].sort((a, b) => a - b)
  const position = (sorted.length - 1) * q
  const lower = Math.floor(position)
  const upper = Math.ceil(position)
  return sorted[lower] + (sorted[upper] - sorted[lower]) * (position - lower)
}

/** Population variance. */
export function variance(xs: readonly number[]): number {
  const m = mean(xs)
  return mean(xs.map((x) => (x - m) ** 2))
}

/** Throw MISSING_VALUES if any of the named columns still has a missing value. */
export function requireComplete(frame: DataFrame, columns: readonly string[], stageName: string): void {
  for (const name of columns) {
    const missing = columnValues(frame, name).filter((v) => v === null).length
    if (missing > 0) {
      throw new PipelineError(
        'MISSING_VALUES',
        `${stageName} cannot handle missing values: column "${name}" has ${missing} missing`,
        `Enable the Imputation stage and place it before ${stageName}`,
      )
    }
  }
}

/** Throw BAD_OPTION unless `value` is one of `allowed`. */
export function requireOneOf<T extends string>(
  value: T,
  allowed: readonly T[],
  option: string,
  stageName: string,
): void {
  if (!allowed.includes(value)) {
    throw new PipelineError(
      'BAD_OPTION',
      `${stageName}: "${value}" is not a valid ${option}`,
      `Choose one of: ${allowed.join(', ')}`,
    )
  }
}
