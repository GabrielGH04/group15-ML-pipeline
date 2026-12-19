# ML Preprocessing Pipeline

SENG 315 Homework III · Group 15

A web app that prepares a raw CSV data set for machine learning. The data passes through five
preprocessing stages, one after another: it fills in missing values, removes outliers, scales
the numbers, encodes the categories and adds new features. The result is a clean table you can
download and train a model on.

The app is built on the **Pipe-and-Filter architecture**. Each stage is an independent
*filter*, and the stages are connected only by *pipes*, which carry the data from one filter
to the next.

**Live site:** https://gabrielgh04.github.io/group15-ML-pipeline/

**Repository:** https://github.com/GabrielGH04/group15-ML-pipeline

![The data flow after a successful run on the churn sample: every stage done, 20 × 7 in, 19 × 23 out, with the final frame below](docs/screenshot-run.png)

## Architecture

![Component-and-connector view of one run: the React UI asks the registry to build a pipeline, runs it, and draws the page from the stage events and the final result](docs/architecture.png)

*Component-and-connector view of one run.* (1) The UI asks the registry to build a pipeline from
the enabled stages, in the order shown in the UI. (2) The registry creates a `Pipeline`. (3) The
UI calls `run()`. The source writes the parsed frame into pipe p0, each filter reads from its
input pipe and writes a new frame to its output pipe, and the sink drains the last pipe. While
the pipeline runs, its stage events update the page; when it finishes it returns a `RunResult`.
If a filter fails, its output pipe is failed with `UpstreamFailure`, every later stage reports
"skipped", and the sink returns no output.

```
source → pipe 0 → Imputation → pipe 1 → Outlier removal → pipe 2 → Scaling → pipe 3 → Encoding → pipe 4 → Feature extraction → pipe 5 → sink
```

| Part | What it does | Files |
|---|---|---|
| **Data (DataFrame)** | The table that travels through the pipes: column names and types, plus rows. It is frozen, so no filter can change the frame it receives. A filter always returns a new one. | `src/pipeline/DataFrame.ts` |
| **Filter** | The interface every stage implements: `validate()` checks the incoming frame and options, and `process()` returns the transformed frame. A filter knows nothing about the stages before or after it. | `src/pipeline/Filter.ts` |
| **Pipe** | The only connection between two filters. An asynchronous channel that holds **one** frame at a time: `write()` waits until the next filter has read the value (backpressure). It can be closed normally, or *failed* to pass an error downstream. | `src/pipeline/Pipe.ts` |
| **Pipeline** | Connects everything. For n filters it creates n + 1 pipes, starts every filter as its own concurrent task, writes the source frame into the first pipe and drains the last pipe into the sink. It reports each stage's progress as events. | `src/pipeline/Pipeline.ts` |
| **Source and sink** | The source parses CSV text (quoted fields, missing-value markers) into the first frame. The sink turns the last frame back into CSV for download. | `src/pipeline/filters/csv.ts` |
| **Filters** | The five preprocessing stages (below). | `src/pipeline/filters/` |
| **Registry** | The list of available filters. It builds a pipeline from the stages the user turned on, in the order they chose. | `src/pipeline/registry.ts` |
| **User interface** | React and Astryx components with a custom glass theme. It builds and runs the pipeline and draws the page from the pipeline's events. | `src/ui/`, `src/themes/glass/`, `src/App.tsx` |

**Main rule:** filters never call each other. A filter only reads a frame from its input pipe
and writes a new frame to its output pipe. That is why stages can be turned off, reordered or
reconfigured from the UI without changing any code.

### The filters

| # | Filter | What it does | Options | Fails with |
|---|---|---|---|---|
| 1 | **Imputation** | Fills missing numbers with the column's mean or median, and missing categories with the most frequent value. Drops rows whose target (label) is missing. | Mean / median | `EMPTY_COLUMN` if a column has no values at all |
| 2 | **Outlier removal** | Removes rows with a number outside Q1 − k·IQR … Q3 + k·IQR. Missing values and the target are ignored. | k (default 1.5) | `BAD_OPTION` if k ≤ 0 |
| 3 | **Scaling** | Rescales every numeric feature, either min-max into [0, 1] or z-score (mean 0, standard deviation 1). A constant column becomes 0. | Min-max / z-score | `MISSING_VALUES` if a value is still missing |
| 4 | **Encoding** | Turns categories into numbers: one-hot (`plan=basic`, `plan=premium`, …) or integer labels. | One-hot / label, max categories (20) | `TOO_MANY_CATEGORIES`, `MISSING_VALUES` |
| 5 | **Feature extraction** | Adds squared features (`age^2`) and, optionally, pairwise products (`age*tenure_months`). Then removes features whose variance is at or below the threshold. | Squared, interactions, variance threshold | `NOT_NUMERIC` if a text column reaches it |

The **target column** (the label a model will learn to predict) is never changed by any filter.

## How one run works

1. The user picks a sample or uploads a CSV. The **source** parses it into a `DataFrame`. If
   the file is broken, for example a row with too few fields, parsing stops with an error such
   as `CSV_RAGGED` and the Run button stays disabled.
2. **Run pipeline** asks the registry to build a `Pipeline` from the enabled stages, in their
   current order, and calls `run(source)`.
3. The pipeline creates the pipes and starts every filter at the same time. Each filter waits
   on its input pipe. The source frame goes into pipe 0, so filter 1 starts, then writes into
   pipe 1, which wakes filter 2, and so on.
4. Inside each filter, `validate()` runs first, then `process()`. The new frame is written to
   the output pipe, and a `stage-complete` event reports rows and columns in and out, plus the
   time taken.
5. The **sink** reads the last pipe. Its frame becomes the result, ready to download as CSV.
6. If a filter throws, it **fails its output pipe**. The next filter's read then fails, so it
   reports `stage-skipped` and passes the failure on, and so does every later stage. The UI
   shows which stage failed, the error code and a hint on how to fix it.

### Example: the churn sample

The synthetic churn data has 20 customers and 7 columns, with 6 missing values, two text
columns (`plan`, `region`) and one extreme monthly charge (950). With the default settings:

| Stage | Rows | Columns | What happened |
|---|---|---|---|
| Source | 20 | 7 | CSV parsed; `NA` values are read as missing |
| Imputation | 20 → 20 | 7 → 7 | The 6 missing values are filled in |
| Outlier removal | 20 → 19 | 7 → 7 | The customer with a 950 monthly charge is removed |
| Scaling | 19 → 19 | 7 → 7 | `age`, `tenure_months`, `monthly_charge`, `support_calls` rescaled to [0, 1] |
| Encoding | 19 → 19 | 7 → 12 | `plan` → 3 one-hot columns, `region` → 4 one-hot columns |
| Feature extraction | 19 → 19 | 12 → 23 | One squared column added for each of the 11 features |
| Sink | 19 | 23 | Ready for training; downloadable as CSV |

**The same data with Imputation turned off:** outlier removal still runs (it ignores missing
values), but Scaling stops with

> `MISSING_VALUES` · Scaling cannot handle missing values: column "age" has 2 missing.
> Fix: Enable the Imputation stage and place it before Scaling.

Encoding and Feature extraction are then shown as **skipped**.

## Using the site

![Data source card with the churn sample selected, next to the filter settings](docs/screenshot-config.png)

1. **Data source:** choose *Iris flowers*, *Customer churn (synthetic)* or *Malformed CSV
   (error demo)*, or upload your own CSV (up to 1 MB; empty cells, `NA`, `N/A`, `NaN`, `null`
   and `?` count as missing). Then pick the target column. The card shows the number of rows,
   columns and missing values.
2. **Filters:** every stage has a switch to turn it on or off, arrows to move it up or down,
   and its own options. **Reset** restores the default pipeline.
3. **Data flow:** **Run pipeline** starts the run. The stepper lights up stage by stage, with
   the frame size after each one. With **Animate** on, each stage pauses briefly so you can
   watch the data move. When the run ends, a green banner offers **Download CSV**; if it fails,
   a red banner shows the error code and the fix.
4. **What each pipe carried:** one tab per stage, showing the frame that stage wrote (first 40
   rows), rows and columns in → out, the filter's run time and the number of missing values.
5. **Pipe activity log:** every event the pipeline emitted, with a timestamp.

**To see the error handling:**

- Select *Malformed CSV*: the source rejects it with `CSV_RAGGED` · *Line 4 has 2 fields but
  the header has 3*.
- Select *Customer churn* and turn off *Imputation*: Scaling fails with `MISSING_VALUES` and the
  later stages are skipped.
- Set *Encoding → Max one-hot categories* to 2 on the churn data: Encoding fails with
  `TOO_MANY_CATEGORIES` and suggests label encoding.

  ![Encoding marked Failed with the TOO_MANY_CATEGORIES banner and its fix; Feature extraction skipped](docs/screenshot-error.png)
- Move *Feature extraction* above *Encoding*: it fails with `NOT_NUMERIC`, because the text
  columns have not been encoded yet.

## Key code

A filter is a plain object that implements one interface (`src/pipeline/Filter.ts`):

```ts
export interface Filter<O extends object = object> {
  readonly id: string
  readonly name: string
  readonly description: string
  readonly defaults: O
  validate(frame: DataFrame, options: O, context: FilterContext): void
  process(frame: DataFrame, options: O, context: FilterContext): DataFrame
}
```

A pipe's `write()` only resolves when the next filter has taken the value, so a fast filter
cannot run ahead of a slow one (`src/pipeline/Pipe.ts`):

```ts
write(value: T): Promise<void> {
  if (this.closed) return Promise.reject(new PipelineError('PIPE_CLOSED', 'Cannot write to a closed pipe'))
  return new Promise<void>((delivered) => {
    if (this.reader) {
      const reader = this.reader
      this.reader = null
      this.count++
      reader.resolve({ done: false, value })
      delivered()
    } else {
      this.buffer = { value, delivered }
    }
  })
}
```

The pipeline connects n filters with n + 1 pipes and runs them all at once
(`src/pipeline/Pipeline.ts`, shortened):

```ts
const pipes = Array.from({ length: this.stages.length + 1 }, () => new Pipe<DataFrame>())
const filterTasks = this.stages.map((stage, index) =>
  this.runFilter(stage, index, pipes[index], pipes[index + 1], context, delayMs, hooks),
)
await pipes[0].write(source)   // source → first pipe
pipes[0].close()
await Promise.all(filterTasks) // every filter runs concurrently
```

## Error handling

Every expected problem is a `PipelineError` with a **code**, a **message** and, where it helps,
a **hint** that the UI shows as "Fix: …". An unexpected crash inside a filter is wrapped as
`FILTER_CRASH`, so the app never shows a blank page.

| Code | Where | Meaning |
|---|---|---|
| `CSV_EMPTY`, `CSV_NO_ROWS` | Source | The file is empty, or has a header but no data rows |
| `CSV_HEADER`, `DUPLICATE_COLUMN` | Source | A header column has no name, or two columns share a name |
| `CSV_QUOTE` | Source | A quoted field is never closed |
| `CSV_RAGGED` | Source | A line has a different number of fields than the header |
| `MISSING_VALUES` | Scaling, Encoding, Feature extraction | Missing values reached a stage that cannot handle them |
| `EMPTY_COLUMN` | Imputation | A column has no values to compute a fill value from |
| `TOO_MANY_CATEGORIES` | Encoding | One-hot would create more columns than the limit |
| `NOT_NUMERIC` | Feature extraction | A text column reached a numeric-only stage |
| `BAD_OPTION` | Any filter | An option is outside its allowed values |
| `EMPTY_PIPELINE` | Pipeline | Every stage is turned off |
| `PIPE_CLOSED` | Pipe | Something tried to write to a pipe after it was closed |
| `FILTER_CRASH` | Any filter | An unexpected error, wrapped with the stage name |

## Running it locally

Requires Node.js 20.19+ or 22.12+ (the deploy workflow uses Node 22).

```bash
npm install
npm run dev        # http://localhost:5173
```

Other commands:

```bash
npm run build      # type-check and build the production site into dist/
npm run preview    # serve the built site locally
```

## Tests

The code was written test-first (RED → GREEN → refactor), with [Vitest](https://vitest.dev).

```bash
npm test               # 96 tests in 12 files
npm run test:coverage  # coverage report; the run fails below 80%
```

| Test files | What they cover |
|---|---|
| `tests/pipeline/DataFrame.test.ts`, `Pipe.test.ts`, `Pipeline.test.ts` | Immutability and shape checks, backpressure, close and fail, n + 1 pipes, event order, skipped stages after a failure |
| `tests/pipeline/filters/*.test.ts` | The CSV source and sink and each of the five filters: normal cases, edge cases (constant columns, ties, empty columns) and their error codes |
| `tests/e2e/pipeline.e2e.test.ts` | Full runs on the sample data sets, including the failing churn run and the malformed CSV |
| `tests/ui/*.test.ts` | The run-state reducer that turns pipeline events into what the page shows, and the table formatting |

Current coverage: 99.75% statements, 97.79% branches, 100% functions, 100% lines. The full
RED/GREEN record is in [docs/tdd-evidence.md](docs/tdd-evidence.md).

## Deployment

[`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) runs on every push to `main`:
it installs the dependencies, runs the tests with coverage, builds the site and publishes
`dist/` to GitHub Pages. In the repository settings, **Pages → Source** must be set to
**GitHub Actions**.

## Project structure

```
index.html                 page shell
src/
  main.tsx                 loads the Astryx styles and the glass theme, mounts the app
  App.tsx                  page layout: the five cards
  pipeline/
    DataFrame.ts           the immutable table and its helpers
    Filter.ts              the Filter interface
    Pipe.ts                capacity-one async channel
    Pipeline.ts            connects filters with pipes and runs them
    errors.ts              PipelineError and error wrapping
    registry.ts            available filters; builds a pipeline from the UI's settings
    filters/
      csv.ts               source (parseCsv) and sink (toCsv)
      stats.ts             shared helpers: mean, median, quantile, variance, checks
      impute.ts  outliers.ts  scale.ts  encode.ts  features.ts
  data/datasets.ts         the three sample data sets
  ui/
    usePipelineRunner.ts   React hook: source, stages, running and results
    runState.ts            pure reducer from pipeline events to page state
    format.ts              cell and table formatting
    components/            DataSourceCard, PipelineConfigCard, FlowCard,
                           StageOutputCard, ActivityLogCard
  themes/glass/            the glass theme (glassTheme.ts and its built files)
tests/                     Vitest tests (pipeline, filters, e2e, ui)
docs/                      architecture diagram (C&C view), screenshots, TDD evidence
.github/workflows/         GitHub Pages deployment
```

## Data

- **Iris flowers:** the first 10 rows of each species from Fisher's Iris data set (UCI Machine
  Learning Repository). 30 rows, 4 measurements and the species label.
- **Customer churn:** a small synthetic sample made up for this project, so that every stage
  has something to do.
- **Malformed CSV:** broken on purpose (line 4 is missing a field), for the error-handling demo.

## Team

| Member | GitHub | Part |
|---|---|---|
| Member A | [@YousefGH](https://github.com/YousefGH) | Project setup, pipeline core (DataFrame, Filter, Pipe, Pipeline), user interface and glass theme |
| Member B | [@alinjb23](https://github.com/alinjb23) | CSV source and sink, Imputation and Outlier removal filters, sample data sets |
| Member C | [@Maldini-3-Goat](https://github.com/Maldini-3-Goat) | Scaling, Encoding and Feature extraction filters, registry, end-to-end tests |
