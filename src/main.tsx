import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@astryxdesign/core/reset.css'
import '@astryxdesign/core/astryx.css'
import './themes/glass/glass.css'
import { Theme } from '@astryxdesign/core/theme'
import { glassTheme } from './themes/glass/glass'
import App from './App.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Theme theme={glassTheme}>
      <App />
    </Theme>
  </StrictMode>,
)
