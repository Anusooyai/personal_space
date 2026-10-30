// src/main.jsx
// Entry point – wraps the app in ThemeProvider, PinProvider and Router

import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import { ThemeProvider } from './context/ThemeContext'
import { PinProvider } from './context/PinContext'
import './index.css'

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      {/* ThemeProvider reads saved settings and applies data-theme + data-mode to <html> */}
      <ThemeProvider>
        <PinProvider>
          <App />
        </PinProvider>
      </ThemeProvider>
    </BrowserRouter>
  </React.StrictMode>
)
