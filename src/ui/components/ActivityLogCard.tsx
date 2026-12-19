import { VStack, HStack } from '@astryxdesign/core/Layout'
import { Text, Heading } from '@astryxdesign/core/Text'
import { Card } from '@astryxdesign/core/Card'
import { StatusDot } from '@astryxdesign/core/StatusDot'
import { Table, pixel, proportional } from '@astryxdesign/core/Table'
import type { TableColumn } from '@astryxdesign/core/Table'
import { EmptyState } from '@astryxdesign/core/EmptyState'
import { getFilter } from '../../pipeline/registry'
import type { LogEntry } from '../runState'
import type { PipelineRunner } from '../usePipelineRunner'

type LogRow = LogEntry & Record<string, unknown>

const DOT: Record<LogEntry['kind'], 'accent' | 'success' | 'error' | 'warning'> = {
  start: 'accent',
  complete: 'success',
  error: 'error',
  skipped: 'warning',
}

const columns: TableColumn<LogRow>[] = [
  { key: 'atMs', header: 'Time', width: pixel(96), align: 'end', renderCell: (r) => `+${r.atMs.toFixed(1)} ms` },
  {
    key: 'stageId',
    header: 'Filter',
    width: proportional(1, { minWidth: 160 }),
    renderCell: (r) => (
      <HStack gap={2} vAlign="center">
        <StatusDot variant={DOT[r.kind]} label={r.kind} />
        <Text>{getFilter(r.stageId).name}</Text>
      </HStack>
    ),
  },
  { key: 'message', header: 'Event', width: proportional(3) },
]

/** Every event the pipeline emitted, in order: proof of how the filters and pipes interact. */
export function ActivityLogCard({ runner }: { runner: PipelineRunner }) {
  const rows = runner.run.log as LogRow[]
  return (
    <Card padding={4} elevation="low">
      <VStack gap={4}>
        <VStack gap={0}>
          <Heading level={3} accessibilityLevel={2}>
            5 · Pipe activity log
          </Heading>
          <Text type="supporting" color="secondary">
            Events emitted by the pipeline as each filter reads from and writes to its pipes.
          </Text>
        </VStack>
        <Table<LogRow>
          data={rows}
          columns={columns}
          idKey="id"
          density="compact"
          dividers="rows"
          emptyState={<EmptyState title="No events yet" description="Run the pipeline to see its event stream." isCompact />}
        />
      </VStack>
    </Card>
  )
}
