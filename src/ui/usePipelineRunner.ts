import { useCallback, useMemo, useRef, useState } from 'react'
import { DATASETS, getDataset } from '../data/datasets'
import type { DataFrame } from '../pipeline/DataFrame'
import type { RunResult } from '../pipeline/Pipeline'
import { toPipelineError, type PipelineError } from '../pipeline/errors'
import { parseCsv } from '../pipeline/filters/csv'
import { buildPipeline, defaultStages, type StageSetting } from '../pipeline/registry'
import { applyEvent, finishRun, idleRun, startRun, type RunState } from './runState'

/** Where the source CSV came from: a bundled sample or an uploaded file. */
export interface SourceSelection {
  datasetId: string | null
  label: string
  csv: string
  target: string | null
}

export type ParsedSource = { frame: DataFrame; error?: undefined } | { frame?: undefined; error: PipelineError }

const ANIMATION_DELAY_MS = 200

const fromDataset = (id: string): SourceSelection => {
  const d = getDataset(id)
  return { datasetId: d.id, label: d.name, csv: d.csv, target: d.target }
}

/**
 * All UI state for one pipeline session: the source, the stage configuration,
 * and the live state of the current run (fed by the pipeline's events).
 */
export function usePipelineRunner() {
  const [source, setSource] = useState<SourceSelection>(() => fromDataset(DATASETS[0].id))
  const [stages, setStages] = useState<StageSetting[]>(defaultStages)
  const [animate, setAnimate] = useState(() => !window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [run, setRun] = useState<RunState>(idleRun)
  const [result, setResult] = useState<RunResult | null>(null)
  /** The enabled stages as they were when the current run started (labels for the flow view). */
  const [runStages, setRunStages] = useState<StageSetting[]>([])
  const runId = useRef(0)

  const parsed: ParsedSource = useMemo(() => {
    try {
      return { frame: parseCsv(source.csv) }
    } catch (error) {
      return { error: toPipelineError(error, 'Source') }
    }
  }, [source.csv])

  const resetRun = useCallback(() => {
    runId.current++
    setRun(idleRun)
    setResult(null)
    setRunStages([])
  }, [])

  const selectDataset = useCallback((id: string) => {
    setSource(fromDataset(id))
    resetRun()
  }, [resetRun])

  const uploadCsv = useCallback(async (file: File) => {
    const csv = await file.text()
    let target: string | null = null
    try {
      const columns = parseCsv(csv).columns
      target = columns[columns.length - 1]?.name ?? null
    } catch {
      // The parse error is shown from `parsed`; nothing to pick a target from.
    }
    setSource({ datasetId: null, label: file.name, csv, target })
    resetRun()
  }, [resetRun])

  const setTarget = useCallback((target: string | null) => {
    setSource((s) => ({ ...s, target }))
    resetRun()
  }, [resetRun])

  const updateStages = useCallback((update: (current: StageSetting[]) => StageSetting[]) => {
    setStages(update)
    resetRun()
  }, [resetRun])

  const toggleStage = (id: string, enabled: boolean) =>
    updateStages((list) => list.map((s) => (s.id === id ? { ...s, enabled } : s)))

  const moveStage = (index: number, direction: -1 | 1) =>
    updateStages((list) => {
      const next = [...list]
      const other = index + direction
      if (other < 0 || other >= next.length) return list
      ;[next[index], next[other]] = [next[other], next[index]]
      return next
    })

  const setStageOption = (id: string, key: string, value: unknown) =>
    updateStages((list) => list.map((s) => (s.id === id ? { ...s, options: { ...s.options, [key]: value } } : s)))

  const resetStages = () => updateStages(() => defaultStages())

  const runPipeline = useCallback(async () => {
    if (!parsed.frame) return
    const myRun = ++runId.current
    const enabled = stages.filter((s) => s.enabled)
    let pipeline
    try {
      pipeline = buildPipeline(stages)
    } catch (error) {
      setRun({ ...idleRun, phase: 'failed', error: { index: -1, stageId: 'pipeline', error: toPipelineError(error, 'Pipeline') } })
      return
    }

    setRunStages(enabled)
    setResult(null)
    let state = startRun(enabled.length)
    setRun(state)
    const startedAt = performance.now()

    const outcome = await pipeline.run(parsed.frame, {
      context: { target: source.target ?? undefined },
      stageDelayMs: animate ? ANIMATION_DELAY_MS : 0,
      onEvent: (event) => {
        if (runId.current !== myRun) return // a newer run or a config change superseded this one
        state = applyEvent(state, event, performance.now() - startedAt)
        setRun(state)
      },
    })
    if (runId.current !== myRun) return
    setRun(finishRun(state, outcome))
    setResult(outcome)
  }, [animate, parsed.frame, source.target, stages])

  return {
    source,
    parsed,
    stages,
    animate,
    run,
    result,
    runStages,
    setAnimate,
    selectDataset,
    uploadCsv,
    setTarget,
    toggleStage,
    moveStage,
    setStageOption,
    resetStages,
    runPipeline,
  }
}

export type PipelineRunner = ReturnType<typeof usePipelineRunner>
