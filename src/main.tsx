import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.tsx'
import './index.css'
import { Analytics } from '@vercel/analytics/react'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
    {/* Counts visits only: everything after the ? (the name) is removed first. */}
    <Analytics beforeSend={(event) => ({ ...event, url: event.url.split('?')[0] })} />
  </React.StrictMode>,
)