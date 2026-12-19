# TDD evidence: ML Preprocessing Pipeline

**Source plan:** the inline plan agreed in chat (Group 15, Homework III, Pipe-and-Filter: ML preprocessing pipeline).
No `*.plan.md` file was used. The user journeys below were written during this TDD run.

## User journeys

1. As a student, I want to pick a dataset and run it through a chain of preprocessing filters, so that I get model-ready numeric data.
2. As a student, I want to enable, disable, reorder and configure filters, so that I can see how each stage changes the data.
3. As a presenter, I want to see each stage light up and the frame it wrote, so that I can show the Pipe-and-Filter pattern working.
4. As a user, I want clear errors when the input or the filter order is wrong, so that I know how to fix it.

## Task report

| Task | RED evidence | GREEN evidence |
|---|---|---|
| Core (DataFrame, Pipe, Pipeline), five filters, CSV source/sink, registry, datasets | `npx vitest run`: 10 files failed with *Cannot find module* (commit `test: add failing tests for DataFrame, Pipe, …`) | `npx vitest run`: 10 files, 83 tests passed (commit `feat(pipeline): Pipe-and-Filter core …`) |
| Refactor: stage callbacks grouped as `StageHooks` | n/a | Still 83 passed, `tsc -b` clean (commit `refactor(pipeline): …`) |
| Optional `stageDelayMs` for the UI animation | 1 failed: run took 0.05 ms, expected ≥ 75 ms (commit `test: add failing test for optional per-stage delay`) | 10 files, 84 passed (commit `feat(pipeline): optional stageDelayMs …`) |
| UI run-state reducer and formatting helpers | 2 files failed with *Cannot find module* (commit `test: add failing tests for UI run-state reducer …`) | 12 files, 96 passed (commit `feat(ui): run-state reducer …`) |

## Test specification

| # | What is guaranteed | Test file | Type | Result |
|---|---|---|---|---|
| 1 | Frames are immutable, reject wrong row lengths and duplicate columns, and report unknown columns | `tests/pipeline/DataFrame.test.ts` | unit | PASS |
| 2 | A pipe delivers in order, applies backpressure, closes, passes failures to a waiting reader, and counts values | `tests/pipeline/Pipe.test.ts` | unit | PASS |
| 3 | The pipeline runs filters in order, records a snapshot per stage, emits start/complete events, stops at a failing stage and skips later stages, wraps unexpected errors as `FILTER_CRASH`, passes the target context, and supports a per-stage delay | `tests/pipeline/Pipeline.test.ts` | unit | PASS |
| 4 | The CSV source handles quotes, CRLF, whitespace and missing markers, and rejects empty, header-only, ragged (with line number), unnamed-header and unterminated-quote input. The sink quotes correctly and round-trips | `tests/pipeline/filters/csv.test.ts` | unit | PASS |
| 5 | Imputation uses mean, median or mode (ties go to first seen), drops rows with a missing target, and rejects empty columns and bad options | `tests/pipeline/filters/impute.test.ts` | unit | PASS |
| 6 | Outlier removal applies the IQR rule, ignores the target, text columns and missing values, and rejects k ≤ 0 | `tests/pipeline/filters/outliers.test.ts` | unit | PASS |
| 7 | Scaling does min-max or z-score, maps constant columns to 0, leaves text and the target alone, and rejects missing values with an imputation hint | `tests/pipeline/filters/scale.test.ts` | unit | PASS |
| 8 | Encoding does one-hot (sorted, in place) or label encoding, keeps the target, and rejects missing values and too many categories (with a label-encoding hint) | `tests/pipeline/filters/encode.test.ts` | unit | PASS |
| 9 | Feature extraction adds squares and interactions, drops low-variance features, never touches the target, and rejects text features (with an encoding hint) and missing values | `tests/pipeline/filters/features.test.ts` | unit | PASS |
| 10 | The registry uses scenario order and builds from enabled stages only. Iris and churn run end to end to fully numeric output. Malformed CSV fails with `CSV_RAGGED`. Churn without imputation fails at Scaling with `MISSING_VALUES`. Features placed before encoding fails with `NOT_NUMERIC` | `tests/e2e/pipeline.e2e.test.ts` | integration / e2e | PASS |
| 11 | The UI state reducer maps pipeline events to stage statuses, snapshots, errors and log lines without mutating state | `tests/ui/runState.test.ts` | unit | PASS |
| 12 | Cells are formatted (dash for missing, 4 decimals), frames become table rows with truncation, and missing cells are counted | `tests/ui/format.test.ts` | unit | PASS |

## Coverage

`npx vitest run --coverage` (scope: `src/pipeline`, `src/data`, `src/ui/runState.ts`, `src/ui/format.ts`):
statements 99.75%, branches 97.79%, functions 100%, lines 100%. The threshold is 80%.

## Known gaps

- The React components (`src/ui/components/*`, `usePipelineRunner`) have no automated tests.
  They were checked by hand in Chrome against the dev server:
  - The Iris run completes every stage (30 × 5 → 30 × 9).
  - The churn run with Imputation off fails at Scaling with `MISSING_VALUES`, and the later stages show as skipped.
  - The malformed CSV shows `CSV_RAGGED` for line 4, and Run is disabled.
  - The console shows no errors or warnings.
- `npx astryx doctor --built .` reports 0 failures. One warning is expected: `main.tsx` imports the built theme CSS, which `astryx theme build` says to do.
