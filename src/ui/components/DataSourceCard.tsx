import { useState } from 'react'
import { VStack, HStack } from '@astryxdesign/core/Layout'
import { Text, Heading } from '@astryxdesign/core/Text'
import { Card } from '@astryxdesign/core/Card'
import { Grid } from '@astryxdesign/core/Grid'
import { Badge } from '@astryxdesign/core/Badge'
import { Banner } from '@astryxdesign/core/Banner'
import { FileInput } from '@astryxdesign/core/FileInput'
import { Selector } from '@astryxdesign/core/Selector'
import { SelectableCard } from '@astryxdesign/core/SelectableCard'
import { MetadataList, MetadataListItem } from '@astryxdesign/core/MetadataList'
import { DATASETS } from '../../data/datasets'
import { missingCount } from '../format'
import type { PipelineRunner } from '../usePipelineRunner'

const MAX_UPLOAD_BYTES = 1_000_000

/** Source stage: choose a bundled dataset or upload a CSV, and pick the target column. */
export function DataSourceCard({ runner }: { runner: PipelineRunner }) {
  const { source, parsed, selectDataset, uploadCsv, setTarget } = runner
  const [file, setFile] = useState<File | null>(null)

  const onFile = (files: File | File[] | null) => {
    const picked = Array.isArray(files) ? files[0] ?? null : files
    setFile(picked)
    if (picked) void uploadCsv(picked)
  }

  const columns = parsed.frame?.columns.map((c) => c.name) ?? []

  return (
    <Card padding={4} elevation="low">
      <VStack gap={4}>
        <HStack hAlign="between" vAlign="center">
          <Heading level={3} accessibilityLevel={2}>
            1 · Data source
          </Heading>
          <Badge label="Source" variant="blue" />
        </HStack>
        <Text type="supporting" color="secondary">
          The source reads CSV text and writes the first frame into the pipeline&apos;s first pipe.
        </Text>

        <Grid columns={{ minWidth: 180, max: 3, repeat: 'fit' }} gap={3}>
          {DATASETS.map((dataset) => (
            <SelectableCard
              key={dataset.id}
              label={dataset.name}
              isSelected={source.datasetId === dataset.id}
              onChange={() => {
                setFile(null)
                selectDataset(dataset.id)
              }}
              padding={3}
              variant="transparent">
              <VStack gap={1} hAlign="start">
                <Heading level={5} accessibilityLevel={3}>
                  {dataset.name}
                </Heading>
                <Text type="supporting" color="secondary">
                  {dataset.description}
                </Text>
                {dataset.broken && <Badge label="Error demo" variant="error" />}
              </VStack>
            </SelectableCard>
          ))}
        </Grid>

        <FileInput
          label="Or upload your own CSV"
          description="First row is the header. Empty cells, NA and ? count as missing values."
          value={file}
          onChange={onFile}
          accept=".csv,text/csv"
          maxSize={MAX_UPLOAD_BYTES}
          mode="dropzone"
        />

        {parsed.error ? (
          <Banner
            status="error"
            title={`The source rejected “${source.label}”`}
            description={[parsed.error.message, parsed.error.hint].filter(Boolean).join('. ')}
            endContent={<Badge label={parsed.error.code} variant="error" />}
          />
        ) : (
          <VStack gap={3}>
            <Selector
              label="Target (label) column"
              description="Filters never transform this column."
              options={columns}
              value={source.target ?? undefined}
              onChange={setTarget}
            />
            <MetadataList orientation="horizontal" columns="multi">
              <MetadataListItem label="Source">{source.label}</MetadataListItem>
              <MetadataListItem label="Rows">{parsed.frame.rows.length}</MetadataListItem>
              <MetadataListItem label="Columns">{parsed.frame.columns.length}</MetadataListItem>
              <MetadataListItem label="Missing values">{missingCount(parsed.frame)}</MetadataListItem>
            </MetadataList>
          </VStack>
        )}
      </VStack>
    </Card>
  )
}
