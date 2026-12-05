import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './fonts.css'
import './index.css'
import App from './App'
import { loadStudy } from './data'

const study = loadStudy()
document.getElementById('static')?.remove()
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App study={study} />
  </StrictMode>,
)
