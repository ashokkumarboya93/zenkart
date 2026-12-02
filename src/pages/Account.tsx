import { browserSupportsWebAuthn, startAuthentication, startRegistration } from '@simplewebauthn/browser'
import type { PublicKeyCredentialCreationOptionsJSON, PublicKeyCredentialRequestOptionsJSON } from '@simplewebauthn/browser'
import { ArrowUpRight, Fingerprint, UserRound } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'

interface Profile {
  name: string
  email: string
}

async function accountRequest<T>(path: string, body?: object): Promise<T> {
  const response = await fetch('/api/account/' + path, body === undefined ? undefined : {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  const result = await response.json().catch(() => null)
  if (!response.ok || !result) throw new Error(result?.error ?? 'Could not reach the account service.')
  return result
}

export default function Account() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const registering = params.get('mode') === 'register'
  const [account, setAccount] = useState<Profile | null>(null)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [ready, setReady] = useState(false)
  const [pending, setPending] = useState<'submit' | 'signOut' | null>(null)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  function loadAccount(profile: Profile | null) {
    setAccount(profile)
    setName(profile?.name ?? '')
    setEmail(profile?.email ?? '')
  }

  useEffect(() => {
    let active = true
    accountRequest<{ account: Profile | null }>('profile')
      .then(({ account }) => { if (active) loadAccount(account) })
      .catch(() => { if (active) setError('Could not load your account. You can try again.') })
      .finally(() => { if (active) setReady(true) })
    return () => { active = false }
  }, [])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setPending('submit')
    setError('')
    setMessage('')
    try {
      if (account) {
        const result = await accountRequest<{ account: Profile }>('profile', { name, email })
        loadAccount(result.account)
        setMessage('Profile saved.')
        return
      }

      if (!browserSupportsWebAuthn()) throw new Error('Open ZenKart in a browser that supports passkeys.')
      if (registering) {
        const { options } = await accountRequest<{ options: PublicKeyCredentialCreationOptionsJSON }>('register/options', { name, email })
        const credential = await startRegistration({ optionsJSON: options })
        const result = await accountRequest<{ account: Profile }>('register/verify', credential)
        loadAccount(result.account)
        setMessage('Your account is ready.')
      } else {
        const { options } = await accountRequest<{ options: PublicKeyCredentialRequestOptionsJSON }>('login/options', {})
        const credential = await startAuthentication({ optionsJSON: options })
        const result = await accountRequest<{ account: Profile }>('login/verify', credential)
        loadAccount(result.account)
      }
    } catch (reason) {
      const canceled = reason instanceof Error && ('code' in reason || reason.name === 'NotAllowedError')
      setError(canceled ? 'The passkey prompt did not complete. Try again with your device or password manager.' : reason instanceof Error ? reason.message : 'Please try again.')
    } finally {
      setPending(null)
    }
  }

  async function signOut() {
    setPending('signOut')
    setError('')
    try {
      await accountRequest('logout', {})
      loadAccount(null)
      navigate('/account', { replace: true })
      setMessage('You’re signed out.')
    } catch {
      setError('Could not sign out. Please try again.')
    } finally {
      setPending(null)
    }
  }

  const title = account ? 'Your account' : registering ? 'Create your account' : 'Sign in to ZenKart'

  return (
    <main id="main-content" className="shell interior account-page">
      <section className="account-panel" aria-labelledby="account-title">
        <div className="account-mark" aria-hidden="true">{account ? <UserRound /> : <Fingerprint />}</div>
        <h1 id="account-title">{title}</h1>
        <p>{account ? 'View and update your personal details.'
          : registering ? 'Save your name and an optional email address with your account. Your device or password manager stores the passkey.'
          : 'Use the passkey you saved when you registered.'}</p>
        {ready ? (
          <form className="account-form" onSubmit={submit}>
            {(account || registering) && (
              <>
                <label htmlFor="account-name">Name<input id="account-name" autoComplete="name" maxLength={80} value={name} onChange={(event) => setName(event.target.value)} required /></label>
                <label htmlFor="account-email">Email <span>(optional)</span><input id="account-email" type="email" autoComplete="email" maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} /></label>
              </>
            )}
            {error && <p className="account-error" role="alert">{error}</p>}
            {message && <p className="account-success" role="status">{message}</p>}
            <button className="button button-primary" type="submit" disabled={pending !== null}>
              {pending === 'submit' ? <><span className="spinner" aria-hidden="true" />Please wait…</>
                : account ? 'Save details' : registering ? 'Create account with a passkey' : 'Sign in with a passkey'}
            </button>
            {account && <button className="button button-secondary" type="button" onClick={signOut} disabled={pending !== null}>
              {pending === 'signOut' ? <><span className="spinner" aria-hidden="true" />Signing out…</> : 'Sign out'}
            </button>}
          </form>
        ) : <p className="account-loading" role="status"><span className="spinner" aria-hidden="true" />Loading account…</p>}
        {!account && ready && (
          <div className="account-footer">
            <p>{registering ? 'Already registered?' : 'New to ZenKart?'} <Link to={registering ? '/account' : '/account?mode=register'} onClick={() => { setError(''); setMessage('') }}>{registering ? 'Sign in' : 'Create an account'}</Link></p>
            <Link className="quiet-link" to="/explore">Continue browsing <ArrowUpRight size={15} aria-hidden="true" /></Link>
          </div>
        )}
      </section>
    </main>
  )
}
