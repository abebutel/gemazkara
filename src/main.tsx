import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.tsx'
import './index.css'
import { App as NativeApp } from '@capacitor/app'
import { Capacitor } from '@capacitor/core'
import { Analytics } from '@vercel/analytics/react'

const isNativeApp = Capacitor.isNativePlatform()

if (isNativeApp) {
  // The phone's back button: one step back, and out of the app from the first screen.
  NativeApp.addListener('backButton', ({ canGoBack }) => {
    if (canGoBack) window.history.back()
    else NativeApp.minimizeApp()
  })
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
    {/* Counts visits only: everything after the ? (the name) is removed first. */}
    {!isNativeApp && <Analytics beforeSend={(event) => ({ ...event, url: event.url.split('?')[0] })} />}
  </React.StrictMode>,
)