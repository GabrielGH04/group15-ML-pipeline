import { VStack, HStack, Layout, LayoutContent } from '@astryxdesign/core/Layout'
import { Text, Heading } from '@astryxdesign/core/Text'
import { Grid } from '@astryxdesign/core/Grid'
import { Badge } from '@astryxdesign/core/Badge'
import { DataSourceCard } from './ui/components/DataSourceCard'
import { PipelineConfigCard } from './ui/components/PipelineConfigCard'
import { FlowCard } from './ui/components/FlowCard'
import { StageOutputCard } from './ui/components/StageOutputCard'
import { ActivityLogCard } from './ui/components/ActivityLogCard'
import { usePipelineRunner } from './ui/usePipelineRunner'

/**
 * ML preprocessing pipeline: a Pipe-and-Filter demo.
 * Page frame from the Astryx `dashboard` template (Layout → LayoutContent → VStack/Grid).
 */
export default function App() {
  const runner = usePipelineRunner()

  return (
    <Layout
      height="fill"
      content={
        <LayoutContent role="main" padding={6}>
          <VStack gap={6}>
            <HStack hAlign="between" vAlign="center" gap={4} wrap="wrap">
              <VStack gap={1}>
                <Heading level={1}>ML Preprocessing Pipeline</Heading>
                <Text color="secondary">
                  SENG 315 · Homework III · Group 15: data flows source → imputation → outlier removal → scaling →
                  encoding → feature extraction → sink.
                </Text>
              </VStack>
              <Badge label="Pipe-and-Filter architecture" variant="purple" />
            </HStack>

            <Grid columns={{ minWidth: 360, max: 2, repeat: 'fit' }} gap={4} align="start">
              <DataSourceCard runner={runner} />
              <PipelineConfigCard runner={runner} />
            </Grid>

            <FlowCard runner={runner} />
            <StageOutputCard runner={runner} />
            <ActivityLogCard runner={runner} />
          </VStack>
        </LayoutContent>
      }
    />
  )
}
