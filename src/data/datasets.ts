import { PipelineError } from '../pipeline/errors'

export interface Dataset {
  id: string
  name: string
  description: string
  /** The label column: filters never transform it. */
  target: string
  csv: string
  /** True for the sample that is malformed on purpose, to demonstrate error handling. */
  broken?: boolean
}

// First 10 rows of each species from Fisher's Iris data set (UCI Machine Learning Repository).
const IRIS = `sepal_length,sepal_width,petal_length,petal_width,species
5.1,3.5,1.4,0.2,setosa
4.9,3.0,1.4,0.2,setosa
4.7,3.2,1.3,0.2,setosa
4.6,3.1,1.5,0.2,setosa
5.0,3.6,1.4,0.2,setosa
5.4,3.9,1.7,0.4,setosa
4.6,3.4,1.4,0.3,setosa
5.0,3.4,1.5,0.2,setosa
4.4,2.9,1.4,0.2,setosa
4.9,3.1,1.5,0.1,setosa
7.0,3.2,4.7,1.4,versicolor
6.4,3.2,4.5,1.5,versicolor
6.9,3.1,4.9,1.5,versicolor
5.5,2.3,4.0,1.3,versicolor
6.5,2.8,4.6,1.5,versicolor
5.7,2.8,4.5,1.3,versicolor
6.3,3.3,4.7,1.6,versicolor
4.9,2.4,3.3,1.0,versicolor
6.6,2.9,4.6,1.3,versicolor
5.2,2.7,3.9,1.4,versicolor
6.3,3.3,6.0,2.5,virginica
5.8,2.7,5.1,1.9,virginica
7.1,3.0,5.9,2.1,virginica
6.3,2.9,5.6,1.8,virginica
6.5,3.0,5.8,2.2,virginica
7.6,3.0,6.6,2.1,virginica
4.9,2.5,4.5,1.7,virginica
7.3,2.9,6.3,1.8,virginica
6.7,2.5,5.8,1.8,virginica
7.2,3.6,6.1,2.5,virginica
`

// Synthetic sample made up for this demo: missing values (NA), two categorical
// columns, and one extreme monthly charge so every stage has work to do.
const CHURN = `age,tenure_months,monthly_charge,plan,region,support_calls,churned
34,12,49.9,basic,north,1,no
45,40,89.5,premium,south,0,no
NA,3,29.9,basic,east,4,yes
52,60,99.0,premium,west,2,no
23,1,29.9,basic,north,5,yes
38,24,59.9,standard,south,1,no
41,NA,59.9,standard,east,3,yes
29,8,49.9,NA,west,2,no
60,72,950.0,premium,north,0,no
31,5,29.9,basic,south,6,yes
47,36,89.5,premium,east,1,no
35,18,59.9,standard,west,NA,no
27,2,49.9,basic,north,4,yes
55,48,99.0,premium,south,0,no
NA,10,59.9,standard,east,2,no
33,6,29.9,basic,west,5,yes
44,30,89.5,premium,north,1,no
39,14,59.9,NA,south,3,yes
50,54,99.0,premium,east,0,no
26,4,29.9,basic,west,7,yes
`

// Line 4 is missing a field on purpose.
const MALFORMED = `temperature,humidity,city
21.5,40,Ankara
19.0,55,Izmir
23.1,Istanbul
18.4,62,Bursa
`

export const DATASETS: readonly Dataset[] = [
  {
    id: 'iris',
    name: 'Iris flowers',
    description: '30 real rows from Fisher\u2019s Iris data: 4 numeric measurements, species label.',
    target: 'species',
    csv: IRIS,
  },
  {
    id: 'churn',
    name: 'Customer churn (synthetic)',
    description: '20 made-up customers with missing values, plan / region categories and one outlier.',
    target: 'churned',
    csv: CHURN,
  },
  {
    id: 'malformed',
    name: 'Malformed CSV (error demo)',
    description: 'A file with a missing field on line 4, to show how the source rejects bad input.',
    target: 'city',
    csv: MALFORMED,
    broken: true,
  },
]

export function getDataset(id: string): Dataset {
  const dataset = DATASETS.find((d) => d.id === id)
  if (!dataset) throw new PipelineError('UNKNOWN_DATASET', `Unknown dataset "${id}"`)
  return dataset
}
