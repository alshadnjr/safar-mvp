import React from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import App from './App'
import AuthPage from './pages/AuthPage'
import '@fontsource-variable/ibm-plex-sans'
import './styles.css'

const TripItinerary = React.lazy(() => import('./trip/TripItinerary'))

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<AuthPage mode="login" />} />
        <Route path="/signup" element={<AuthPage mode="signup" />} />
        <Route
          path="/trips/:id"
          element={
            <React.Suspense fallback={null}>
              <TripItinerary />
            </React.Suspense>
          }
        />
        <Route path="*" element={<App />} />
      </Routes>
    </BrowserRouter>
  </React.StrictMode>
)
