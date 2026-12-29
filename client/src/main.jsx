import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { GoogleOAuthProvider } from '@react-oauth/google'
import { AuthProvider } from './context/AuthContext.jsx'
import { AuthPromptProvider } from './context/AuthPromptContext.jsx'
import { LocationProvider } from './context/LocationContext.jsx'
import { ToastProvider } from './context/ToastContext.jsx'
import { ThemeProvider } from './context/ThemeContext.jsx'
import { LanguageProvider } from './context/LanguageContext.jsx'

import ErrorBoundary from './components/ErrorBoundary.jsx'
import CookieConsent from './components/CookieConsent.jsx'
import App from './App.jsx'
import AccountLiveBridge from './components/AccountLiveBridge.jsx'
import NepaliDomBridge from './components/NepaliDomBridge.jsx'
import './index.css'

const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID

function SafeGoogleOAuth({ children }) {
  // If Brave Shields crash Google OAuth bootstrap, still render the app.
  return (
    <ErrorBoundary fallback={children}>
      <GoogleOAuthProvider clientId={googleClientId || 'missing'}>
        {children}
      </GoogleOAuthProvider>
    </ErrorBoundary>
  )
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ErrorBoundary>
      <BrowserRouter>
        <LanguageProvider>
          <ThemeProvider>
            <ToastProvider>
              <AuthProvider>
                <AuthPromptProvider>
                  <LocationProvider>
                    <SafeGoogleOAuth>
                      <AccountLiveBridge />
                      <NepaliDomBridge />
                      <App />
                    </SafeGoogleOAuth>
                    {/* Outside Google provider so the popup still works if OAuth is blocked */}
                    <CookieConsent />
                  </LocationProvider>
                </AuthPromptProvider>
              </AuthProvider>
            </ToastProvider>
          </ThemeProvider>
        </LanguageProvider>
      </BrowserRouter>
    </ErrorBoundary>
  </StrictMode>,
)

