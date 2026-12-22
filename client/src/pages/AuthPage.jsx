import React, { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { login, signup, getApiErrorMessage } from '../api'

export default function AuthPage({ mode = 'login' }) {
  const isSignup = mode === 'signup'
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const navigate = useNavigate()
  const location = useLocation()

  const nextParam = new URLSearchParams(location.search).get('next')
  const next = nextParam && nextParam.startsWith('/') && !nextParam.startsWith('//') ? nextParam : '/'

  const submit = async (e) => {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    setError('')
    try {
      if (isSignup) await signup(email.trim(), password)
      else await login(email.trim(), password)
      navigate(next, { replace: true })
    } catch (err) {
      setError(
        getApiErrorMessage(
          err,
          isSignup ? 'Could not create the account. Please try again.' : 'Could not sign in. Please try again.',
        ),
      )
      setPassword('')
    } finally {
      setBusy(false)
    }
  }

  const title = isSignup ? 'Start your first trip' : 'Welcome back'
  const lede = isSignup
    ? 'An account keeps trips private to you.'
    : 'Sign in to open your saved trips.'

  return (
    <div className={`auth-page${isSignup ? ' auth-page-signup' : ''}`}>
      <p className="auth-mobile-brand">Safar</p>
      <div className="auth-card">
        <p className="auth-brand">Safar</p>
        <h1>{title}</h1>
        <p className="auth-lede">{lede}</p>

        <form className="auth-form" onSubmit={submit} noValidate>
          <label>
            Email
            <input
              type="email"
              name="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              autoCapitalize="none"
              spellCheck={false}
              required
            />
          </label>

          <label>
            Password
            <span className="auth-password-row">
              <input
                type={showPassword ? 'text' : 'password'}
                name="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete={isSignup ? 'new-password' : 'current-password'}
                minLength={isSignup ? 8 : undefined}
                maxLength={128}
                required
              />
              <button
                type="button"
                className="auth-reveal"
                onClick={() => setShowPassword((v) => !v)}
                aria-pressed={showPassword}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </span>
            {isSignup && <span className="auth-hint">At least 8 characters.</span>}
          </label>

          {error && (
            <p className="notice notice-error" role="alert">
              {error}
            </p>
          )}

          <button type="submit" className="btn-primary" disabled={busy}>
            {busy ? (isSignup ? 'Creating account…' : 'Signing in…') : isSignup ? 'Create account' : 'Sign in'}
          </button>
        </form>

        <p className="auth-switch">
          {isSignup ? (
            <>
              Already have one? <Link to="/login">Sign in</Link>
            </>
          ) : (
            <>
              New here? <Link to="/signup">Create an account</Link>
            </>
          )}
        </p>
      </div>

      <div
        className="auth-photo"
        role="img"
        aria-label="Lisbon rooftops above the Tagus river in daylight"
      >
        <p className="auth-credit">
          Photo: Mariordo (Mario Roberto Durán Ortiz) / CC BY-SA 4.0 / Wikimedia Commons
        </p>
      </div>
    </div>
  )
}
