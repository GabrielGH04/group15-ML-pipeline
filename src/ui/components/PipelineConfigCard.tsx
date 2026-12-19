import { VStack, HStack } from '@astryxdesign/core/Layout'
import { Text, Heading } from '@astryxdesign/core/Text'
import { Card } from '@astryxdesign/core/Card'
import { Badge } from '@astryxdesign/core/Badge'
import { Button } from '@astryxdesign/core/Button'
import { IconButton } from '@astryxdesign/core/IconButton'
import { Icon } from '@astryxdesign/core/Icon'
import { Switch } from '@astryxdesign/core/Switch'
import { NumberInput } from '@astryxdesign/core/NumberInput'
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl'
import { ArrowDownIcon, ArrowPathIcon, ArrowUpIcon } from '@heroicons/react/24/outline'
import { getFilter, type StageSetting } from '../../pipeline/registry'
import type { PipelineRunner } from '../usePipelineRunner'

type SetOption = (key: string, value: unknown) => void

function Segmented({
  label,
  value,
  onChange,
  items,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  items: [string, string][]
}) {
  return (
    <VStack gap={1}>
      <Text type="label">{label}</Text>
      <SegmentedControl label={label} value={value} onChange={onChange} size="md">
        {items.map(([v, l]) => (
          <SegmentedControlItem key={v} value={v} label={l} />
        ))}
      </SegmentedControl>
    </VStack>
  )
}

/** The option controls for one filter, chosen by its id. */
function StageOptions({ stage, set }: { stage: StageSetting; set: SetOption }) {
  const o = stage.options as Record<string, never>
  switch (stage.id) {
    case 'impute':
      return (
        <Segmented
          label="Numbers filled with"
          value={o.numericStrategy}
          onChange={(v) => set('numericStrategy', v)}
          items={[['mean', 'Mean'], ['median', 'Median']]}
        />
      )
    case 'outliers':
      return (
        <NumberInput
          label="IQR multiplier (k)"
          value={o.k}
          onChange={(v) => set('k', v)}
          min={0.5}
          max={10}
          step={0.5}
          size="md"
          width={180}
          hasNumberSteppers
        />
      )
    case 'scale':
      return (
        <Segmented
          label="Method"
          value={o.method}
          onChange={(v) => set('method', v)}
          items={[['minmax', 'Min-max [0, 1]'], ['zscore', 'Z-score']]}
        />
      )
    case 'encode':
      return (
        <HStack gap={4} wrap="wrap" vAlign="end">
          <Segmented
            label="Method"
            value={o.method}
            onChange={(v) => set('method', v)}
            items={[['onehot', 'One-hot'], ['label', 'Label']]}
          />
          <NumberInput
            label="Max one-hot categories"
            value={o.maxCategories}
            onChange={(v) => set('maxCategories', v)}
            min={1}
            max={100}
            isIntegerOnly
            size="md"
            width={180}
          />
        </HStack>
      )
    case 'features':
      return (
        <HStack gap={4} wrap="wrap" vAlign="center">
          <Switch label="Squared features" value={o.polynomial} onChange={(v) => set('polynomial', v)} size="sm" />
          <Switch label="Interactions (a·b)" value={o.interactions} onChange={(v) => set('interactions', v)} size="sm" />
          <NumberInput
            label="Variance threshold"
            value={o.varianceThreshold}
            onChange={(v) => set('varianceThreshold', v)}
            min={0}
            step={0.01}
            size="md"
            width={180}
          />
        </HStack>
      )
    default:
      return null
  }
}

function StageCard({
  stage,
  index,
  count,
  runner,
}: {
  stage: StageSetting
  index: number
  count: number
  runner: PipelineRunner
}) {
  const filter = getFilter(stage.id)
  return (
    <Card padding={3} variant={stage.enabled ? 'default' : 'muted'}>
      <VStack gap={3}>
        <HStack hAlign="between" vAlign="center" gap={3}>
          <HStack gap={3} vAlign="center">
            <Badge label={String(index + 1)} variant={stage.enabled ? 'purple' : 'neutral'} />
            <VStack gap={0}>
              <Heading level={5} accessibilityLevel={3} color={stage.enabled ? 'primary' : 'disabled'}>
                {filter.name}
              </Heading>
              <Text type="supporting" color={stage.enabled ? 'secondary' : 'disabled'}>
                {filter.description}
              </Text>
            </VStack>
          </HStack>
          <HStack gap={1} vAlign="center">
            <IconButton
              label={`Move ${filter.name} up`}
              icon={<Icon icon={ArrowUpIcon} size="sm" />}
              variant="ghost"
              size="sm"
              isDisabled={index === 0}
              onClick={() => runner.moveStage(index, -1)}
            />
            <IconButton
              label={`Move ${filter.name} down`}
              icon={<Icon icon={ArrowDownIcon} size="sm" />}
              variant="ghost"
              size="sm"
              isDisabled={index === count - 1}
              onClick={() => runner.moveStage(index, 1)}
            />
            <Switch
              label={`Enable ${filter.name}`}
              isLabelHidden
              value={stage.enabled}
              onChange={(enabled) => runner.toggleStage(stage.id, enabled)}
            />
          </HStack>
        </HStack>
        {stage.enabled && <StageOptions stage={stage} set={(key, value) => runner.setStageOption(stage.id, key, value)} />}
      </VStack>
    </Card>
  )
}

/** The filter chain: enable, reorder and configure every stage. */
export function PipelineConfigCard({ runner }: { runner: PipelineRunner }) {
  return (
    <Card padding={4} elevation="low">
      <VStack gap={4}>
        <HStack hAlign="between" vAlign="center">
          <Heading level={3} accessibilityLevel={2}>
            2 · Filters
          </Heading>
          <Button
            label="Reset"
            variant="ghost"
            size="sm"
            icon={<Icon icon={ArrowPathIcon} size="sm" />}
            onClick={runner.resetStages}
          />
        </HStack>
        <Text type="supporting" color="secondary">
          Each filter is independent: it reads one frame from its input pipe and writes a new frame to its output
          pipe. Turn filters off or reorder them to change the pipeline.
        </Text>
        <VStack gap={2}>
          {runner.stages.map((stage, index) => (
            <StageCard key={stage.id} stage={stage} index={index} count={runner.stages.length} runner={runner} />
          ))}
        </VStack>
      </VStack>
    </Card>
  )
}
