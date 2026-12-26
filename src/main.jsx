import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './fonts/font.css'
import './variables.css'
import './index.css'
import App from './App.jsx'
import { loadSettings } from './storage.js'

// Before the first paint, so a dark screen does not start white.
document.documentElement.dataset.theme = loadSettings().theme

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
