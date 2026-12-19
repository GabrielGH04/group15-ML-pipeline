import { useMemo, useState } from 'react'
import { VStack, HStack } from '@astryxdesign/core/Layout'
import { Text, Heading } from '@astryxdesign/core/Text'
import { Card } from '@astryxdesign/core/Card'
import { EmptyState } from '@astryxdesign/core/EmptyState'
import { TabList, Tab } from '@astryxdesign/core/TabList'
import { Table, pixel, proportional } from '@astryxdesign/core/Table'
import type { TableColumn } from '@astryxdesign/core/Table'
import { MetadataList, MetadataListItem } from '@astryxdesign/core/MetadataList'
import type { DataFrame } from '../../pipeline/DataFrame'
import { formatCell, frameToRows, missingCount, type TableRow } from '../format'
import type { PipelineRunner } from '../usePipelineRunner'

const PREVIEW_ROWS = 40

function FrameTable({ frame, target }: { frame: DataFrame; target: string | null }) {
  const { rows, truncated } = frameToRows(frame, PREVIEW_ROWS)
  const columns: TableColumn<TableRow>[] = [
    { key: '__row', header: '#', width: pixel(48), align: 'end' },
    ...frame.columns.map((column) => ({
      key: column.name,
      header: column.name === target ? `${column.name} (target)` : column.name,
      width: proportional(1, { minWidth: 136 }),
      align: column.type === 'number' ? ('end' as const) : ('start' as const),
      renderCell: (row: TableRow) => formatCell(row[column.name]),
    })),
  ]
  return (
    <VStack gap={2}>
      <Table<TableRow> data={rows} columns={columns} idKey="__row" density="compact" dividers="rows" isStriped hasHover />
      {truncated && (
        <Text type="supporting" color="secondary">
          Showing the first {PREVIEW_ROWS} of {frame.rows.length} rows.
        </Text>
      )}
    </VStack>
  )
}

/** What each pipe carried: the source frame, then the frame written by every filter. */
export function StageOutputCard({ runner }: { runner: PipelineRunner }) {
  const { parsed, run, source } = runner
  const [chosen, setChosen] = useState<string | null>(null)

  const tabs = useMemo(
    () => [
      ...(parsed.frame ? [{ value: 'source', label: 'Source', frame: parsed.frame, snapshot: undefined }] : []),
      ...run.snapshots.map((s) => ({ value: `stage-${s.index}`, label: `${s.index + 1}. ${s.stageName}`, frame: s.output, snapshot: s })),
    ],
    [parsed.frame, run.snapshots],
  )

  // Follow the newest stage while a run streams in, unless the user picked a tab that still exists.
  const selected = tabs.find((t) => t.value === chosen) ?? tabs[tabs.length - 1]

  return (
    <Card padding={4} elevation="low">
      <VStack gap={4}>
        <VStack gap={0}>
          <Heading level={3} accessibilityLevel={2}>
            4 · What each pipe carried
          </Heading>
          <Text type="supporting" color="secondary">
            Pick a stage to see the frame it wrote to its output pipe.
          </Text>
        </VStack>

        {!selected ? (
          <EmptyState title="No data yet" description="Choose a valid data source to preview it here." isCompact />
        ) : (
          <VStack gap={4}>
            <TabList value={selected.value} onChange={setChosen} hasDivider>
              {tabs.map((t) => (
                <Tab key={t.value} value={t.value} label={t.label} />
              ))}
            </TabList>
            <HStack gap={6} wrap="wrap">
              <MetadataList orientation="horizontal" columns="multi">
                {selected.snapshot ? (
                  <>
                    <MetadataListItem label="Rows in → out">
                      {selected.snapshot.rowsIn} → {selected.snapshot.rowsOut}
                    </MetadataListItem>
                    <MetadataListItem label="Columns in → out">
                      {selected.snapshot.columnsIn} → {selected.snapshot.columnsOut}
                    </MetadataListItem>
                    <MetadataListItem label="Filter time">{selected.snapshot.durationMs.toFixed(2)} ms</MetadataListItem>
                  </>
                ) : (
                  <>
                    <MetadataListItem label="Rows">{selected.frame.rows.length}</MetadataListItem>
                    <MetadataListItem label="Columns">{selected.frame.columns.length}</MetadataListItem>
                  </>
                )}
                <MetadataListItem label="Missing values">{missingCount(selected.frame)}</MetadataListItem>
              </MetadataList>
            </HStack>
            <FrameTable frame={selected.frame} target={source.target} />
          </VStack>
        )}
      </VStack>
    </Card>
  )
}
