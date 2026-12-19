import { VStack, HStack } from '@astryxdesign/core/Layout'
import { Text, Heading } from '@astryxdesign/core/Text'
import { Card } from '@astryxdesign/core/Card'
import { Badge } from '@astryxdesign/core/Badge'
import { Banner } from '@astryxdesign/core/Banner'
import { Button } from '@astryxdesign/core/Button'
import { Icon } from '@astryxdesign/core/Icon'
import { Switch } from '@astryxdesign/core/Switch'
import { Stepper, Step } from '@astryxdesign/core/Stepper'
import { ArrowDownTrayIcon, PlayIcon } from '@heroicons/react/24/outline'
import { getFilter } from '../../pipeline/registry'
import { toCsv } from '../../pipeline/filters/csv'
import type { StageStatus } from '../runState'
import type { PipelineRunner } from '../usePipelineRunner'

const STEP_STATUS: Record<StageStatus, 'accent' | 'success' | 'warning' | 'error' | undefined> = {
  pending: undefined,
  running: 'accent',
  done: 'success',
  error: 'error',
  skipped: 'warning',
}

function downloadCsv(text: string, filename: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv' }))
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}

/**
 * The pipeline drawn as Source → filter → … → Sink. Every step lights up from the
 * pipeline's own events while the run is in progress.
 */
export function FlowCard({ runner }: { runner: PipelineRunner }) {
  const { run, result, parsed, source, stages, runStages, animate } = runner
  const shown = run.phase === 'idle' ? stages.filter((s) => s.enabled) : runStages
  const running = run.phase === 'running'

  // Index of the step the stepper treats as current (0 = source, last = sink).
  const firstOpen = run.stages.findIndex((s) => s !== 'done')
  const activeStep =
    run.phase === 'idle' ? 0 : run.phase === 'success' ? shown.length + 2 : (firstOpen === -1 ? shown.length : firstOpen) + 1

  const output = result?.output
  const pipelineError = run.error

  return (
    <Card padding={4} elevation="low">
      <VStack gap={4}>
        <HStack hAlign="between" vAlign="center" gap={3} wrap="wrap">
          <VStack gap={0}>
            <Heading level={3} accessibilityLevel={2}>
              3 · Data flow
            </Heading>
            <Text type="supporting" color="secondary">
              Source → pipe → filter → pipe → … → sink. Each step lights up as its filter reports back.
            </Text>
          </VStack>
          <HStack gap={3} vAlign="center">
            <Switch label="Animate" value={animate} onChange={runner.setAnimate} size="sm" />
            <Button
              label={running ? 'Running…' : 'Run pipeline'}
              variant="primary"
              icon={<Icon icon={PlayIcon} size="sm" />}
              isLoading={running}
              isDisabled={!parsed.frame || shown.length === 0}
              onClick={() => void runner.runPipeline()}
            />
          </HStack>
        </HStack>

        <Stepper
          activeStep={activeStep}
          label="Pipeline stages"
          density="compact"
          horizontalOptions={{ minimumStepWidth: 120, collapsedVariant: 'withLabel' }}>
          <Step
            step={0}
            label="Source"
            description={parsed.frame ? `${parsed.frame.rows.length} × ${parsed.frame.columns.length}` : 'invalid CSV'}
            status={parsed.error ? 'error' : run.phase === 'idle' ? undefined : 'success'}
          />
          {shown.map((stage, i) => {
            const status = run.stages[i] ?? 'pending'
            const snapshot = run.snapshots.find((s) => s.index === i)
            const description =
              status === 'done' && snapshot
                ? `${snapshot.rowsOut} × ${snapshot.columnsOut}`
                : status === 'running'
                  ? 'processing…'
                  : status === 'error'
                    ? 'failed'
                    : status === 'skipped'
                      ? 'skipped'
                      : 'waiting'
            return (
              <Step
                key={stage.id}
                step={i + 1}
                label={getFilter(stage.id).name}
                description={description}
                status={STEP_STATUS[status]}
                endContent={status === 'error' ? <Badge label="Failed" variant="error" /> : undefined}
              />
            )
          })}
          <Step
            step={shown.length + 1}
            label="Sink"
            description={output ? `${output.rows.length} × ${output.columns.length}` : 'waiting'}
            status={run.phase === 'success' ? 'success' : undefined}
          />
        </Stepper>

        {pipelineError && (
          <Banner
            status="error"
            title={
              pipelineError.index === -1
                ? pipelineError.error.message
                : `${getFilter(pipelineError.stageId).name} stopped the pipeline`
            }
            description={[
              pipelineError.index === -1 ? null : `${pipelineError.error.message}.`,
              pipelineError.error.hint ? `Fix: ${pipelineError.error.hint}.` : null,
            ]
              .filter(Boolean)
              .join(' ')}
            endContent={<Badge label={pipelineError.error.code} variant="error" />}
          />
        )}

        {run.phase === 'success' && output && (
          <Banner
            status="success"
            title={`Pipeline finished: ${output.rows.length} rows × ${output.columns.length} columns ready for training`}
            description="The sink received the final frame. Download it as CSV or inspect every stage below."
            endContent={
              <Button
                label="Download CSV"
                size="sm"
                icon={<Icon icon={ArrowDownTrayIcon} size="sm" />}
                onClick={() => downloadCsv(toCsv(output), `${source.label.replace(/\.csv$/i, '')}-preprocessed.csv`)}
              />
            }
          />
        )}
      </VStack>
    </Card>
  )
}
