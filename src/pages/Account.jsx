import { useEffect, useState } from 'react'
import { Fingerprint } from '../components/Icons.jsx'
import { Link, navigate, useSearchParams } from '../navigation.jsx'
import { accountRequest } from '../services/accountApi.js'
import { passkeysSupported, registerPasskey, authenticateWithPasskey } from '../services/passkeys.js'
import { trackSalesforceAction, trackSalesforceProfile, trackSalesforceContactPointEmail } from '../services/analytics.js'
import { Profile, PersonalFields, PasswordFields, Feedback, formValues } from './Profile.jsx'

export default function Account() {
  const [params] = useSearchParams()
  const mode = params.get('mode')
  const next = params.get('next') === 'checkout' ? '/checkout' : ''
  const [account, setAccount] = useState(null)
  const [ready, setReady] = useState(false)
  const [loadError, setLoadError] = useState('')

  useEffect(() => {
    let active = true
    accountRequest('profile').then(({ account }) => { if (active) setAccount(account) })
      .catch(error => { if (active) setLoadError(error.message) })
      .finally(() => { if (active) setReady(true) })
    return () => { active = false }
  }, [])

  function updateAccount(account) {
    setAccount(account)
    window.dispatchEvent(new CustomEvent('zenkart:account', { detail: account }))
  }

  if (account) return <Profile account={account} setAccount={setAccount} onSignOut={() => {
    updateAccount(null)
    navigate('/account', { replace: true })
    trackSalesforceAction('Customer Logout')
  }} />

  return <main id="main-content" className="shell interior account-page">
    <section className="account-panel">
      <div className="account-mark" aria-hidden="true"><Fingerprint /></div>
      {ready ? <Authentication key={mode} mode={mode} next={next} loadError={loadError} onSuccess={updateAccount} />
        : <p className="account-loading" role="status"><span className="spinner" aria-hidden="true" />Loading account…</p>}
    </section>
  </main>
}

function Authentication({ mode, next, loadError, onSuccess }) {
  const passkeyRegistration = mode === 'passkey'
  const registering = mode === 'register' || passkeyRegistration
  const nextQuery = next ? '&next=checkout' : ''
  const [pending, setPending] = useState(false)
  const [error, setError] = useState(loadError)

  async function authenticate(values, passkey = false) {
    setPending(true)
    setError('')
    try {
      let result
      if (passkey) {
        if (!passkeysSupported()) throw new Error('This browser does not support passkeys.')
        const action = registering ? 'register' : 'login'
        const { options } = await accountRequest(action + '/options', values)
        const credential = await (registering ? registerPasskey(options) : authenticateWithPasskey(options))
        result = await accountRequest(action + '/verify', credential)
        result = await accountRequest('profile').catch(() => result)
      } else {
        if (registering && values.password !== values.confirmPassword) throw new Error('The passwords must match.')
        result = await accountRequest('password/' + (registering ? 'register' : 'login'), values)
      }
      onSuccess(result.account)
      trackSalesforceAction(registering ? 'Customer Registration' : 'Customer Login')
      trackSalesforceProfile(result.account)
      trackSalesforceContactPointEmail(result.account)
      if (next) navigate(next, { replace: true })
    } catch (reason) {
      setError(passkey && (reason.name === 'NotAllowedError' || 'code' in reason)
        ? 'The passkey prompt did not complete. Please try again.' : reason.message)
    } finally { setPending(false) }
  }

  return <>
    <h1>{registering ? 'Create your account' : 'Sign in to ZenKart'}</h1>
    <p>{registering ? 'Save your details for faster checkout and easy access to your orders.' : 'Sign in to view your profile, shopping bag, and orders.'}</p>
    <form className="account-form" onSubmit={event => {
      event.preventDefault()
      authenticate(formValues(event.currentTarget), passkeyRegistration)
    }}>
      {passkeyRegistration ? <>
        <label>Name<input name="name" autoComplete="name" maxLength={80} required /></label>
        <label>Email <span>(optional)</span><input name="email" type="email" autoComplete="email" maxLength={254} /></label>
      </> : <>
        {registering ? <PersonalFields /> : <label>Email<input name="email" type="email" autoComplete="username" maxLength={254} required /></label>}
        {registering ? <PasswordFields /> : <label>Password<input name="password" type="password" autoComplete="current-password" maxLength={128} required /></label>}
      </>}
      <Feedback error={error} />
      <button className="button button-primary" disabled={pending}>{pending ? 'Please wait…' : passkeyRegistration ? 'Create account with a passkey' : registering ? 'Create account' : 'Sign in'}</button>
      {!registering && <button type="button" className="button button-secondary" disabled={pending} onClick={() => authenticate({}, true)}>Sign in with a passkey</button>}
    </form>
    <div className="account-footer">
      <p>{registering ? 'Already registered?' : 'New to ZenKart?'} <Link to={registering ? '/account' + (next ? '?next=checkout' : '') : '/account?mode=register' + nextQuery}>{registering ? 'Sign in' : 'Create an account'}</Link></p>
      {mode === 'register' && <Link to={'/account?mode=passkey' + nextQuery}>Create an account with a passkey</Link>}
      <Link className="quiet-link" to="/explore">Continue browsing</Link>
    </div>
  </>
}
