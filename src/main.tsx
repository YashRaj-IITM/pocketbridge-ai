import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

if (import.meta.env.DEV) {
  import('./dev/onDeviceExperiment')
    .then(({ runOnDeviceExperiment, runFixedFieldExperiment, runQuizExperiment, testEnumSchemaSupport }) => {
      window.__pbRunOnDeviceExperiment = runOnDeviceExperiment
      window.__pbRunFixedFieldExperiment = runFixedFieldExperiment
      window.__pbRunQuizExperiment = runQuizExperiment
      window.__pbTestEnumSchema = testEnumSchemaSupport
      console.log(
        '%c[PocketBridge Dev]%c On-device experiments loaded:\n' +
          '  • Baseline (Array Flashcards): %cawait window.__pbRunOnDeviceExperiment(10)%c\n' +
          '  • Fixed-Field (card1..card5): %cawait window.__pbRunFixedFieldExperiment(10)%c\n' +
          '  • Fixed-Field Quiz (q1..q5): %cawait window.__pbRunQuizExperiment(10)%c\n' +
          '  • Test Enum Schema: %cawait window.__pbTestEnumSchema()%c',
        'color: #0284c7; font-weight: bold;',
        'color: inherit;',
        'color: #10b981; font-weight: bold;',
        'color: inherit;',
        'color: #ec4899; font-weight: bold;',
        'color: inherit;',
        'color: #8b5cf6; font-weight: bold;',
        'color: inherit;',
        'color: #f59e0b; font-weight: bold;',
        'color: inherit;',
      )
    })
    .catch(() => {
      /* dev experiment module omitted */
    })
}

const rootElement = document.getElementById('root')
if (!rootElement) throw new Error('Root element not found')

createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
