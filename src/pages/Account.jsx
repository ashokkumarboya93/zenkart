import { useState } from 'react'
import { Fingerprint } from '../components/Icons.jsx'
import { Link, navigate, useLocation, useSearchParams } from '../navigation.jsx'
import { accountRequest } from '../services/accountApi.js'
import { accountDestination, authPath } from '../services/session.js'
import { passkeysSupported, registerPasskey, authenticateWithPasskey } from '../services/passkeys.js'
import { trackEvent, trackSalesforceAction, trackSalesforceProfile, trackSalesforceContactPointEmail, trackSalesforceContactPointPhone, trackChannelChoices } from '../services/analytics.js'
import { Profile, ChannelPreferences, PersonalFields, PasswordFields, Feedback, formValues } from './Profile.jsx'

export default function Account({ session }) {
  const { pathname } = useLocation()
  const [params] = useSearchParams()
  const legacyMode = pathname === '/account' ? params.get('mode') : ''
  const registering = pathname === '/register' || ['register', 'passkey'].includes(legacyMode)
  const passkeyRegistration = registering && (params.get('method') === 'passkey' || legacyMode === 'passkey')
  const mode = passkeyRegistration ? 'passkey' : registering ? 'register' : 'login'
  const next = accountDestination(params.get('next'))
  const { account, setAccount, ready, error } = session

  if (account) return <Profile account={account} setAccount={setAccount} onSignOut={() => {
    setAccount(null)
    navigate('/login', { replace: true })
    trackSalesforceAction('Customer Logout')
  }} />

  return <main id="main-content" className="shell interior account-page">
    <section className="account-panel">
      <div className="account-mark" aria-hidden="true"><Fingerprint /></div>
      {ready ? <Authentication key={mode} mode={mode} next={next} loadError={error} onSuccess={setAccount} />
        : <p className="account-loading" role="status"><span className="spinner" aria-hidden="true" />Loading account…</p>}
    </section>
  </main>
}

function Authentication({ mode, next, loadError, onSuccess }) {
  const passkeyRegistration = mode === 'passkey'
  const registering = mode === 'register' || passkeyRegistration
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
        result = await accountRequest(action + '/verify', registering ? {...credential,optInEmail:values.optInEmail,optInWhatsApp:values.optInWhatsApp} : credential)
        result = await accountRequest('profile').catch(() => result)
      } else {
        if (registering && values.password !== values.confirmPassword) throw new Error('The passwords must match.')
        result = await accountRequest('password/' + (registering ? 'register' : 'login'), values)
      }
      onSuccess(result.account)
      trackEvent(registering ? 'sign_up' : 'login', { method: passkey ? 'passkey' : 'email' })
      const context = {pageType: 'account', pageUrl: document.documentElement.dataset.sfPageUrl}
      async function emitAccountEvents() {
        await trackSalesforceProfile(result.account)
        await trackSalesforceContactPointEmail(result.account)
        if (registering) {
          await trackSalesforceContactPointPhone(result.account)
          await trackChannelChoices(values)
        }
        await trackSalesforceAction(registering ? 'Customer Registration' : 'Customer Login', context)
      }
      // A blocked Beacon must not hold the completed authentication flow open.
      let timer
      try {
        await Promise.race([emitAccountEvents(), new Promise(resolve => { timer = setTimeout(resolve, 1200) })])
      } finally { clearTimeout(timer) }
      navigate(next || '/account', { replace: true })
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
      {registering && <ChannelPreferences />}
      <Feedback error={error} />
      <button className="button button-primary" disabled={pending}>{pending ? 'Please wait…' : passkeyRegistration ? 'Create account with a passkey' : registering ? 'Create account' : 'Sign in'}</button>
      {!registering && <button type="button" className="button button-secondary" disabled={pending} onClick={() => authenticate({}, true)}>Sign in with a passkey</button>}
    </form>
    <div className="account-footer">
      <p>{registering ? 'Already registered?' : 'New to ZenKart?'} <Link to={authPath(registering ? '/login' : '/register', next)}>{registering ? 'Sign in' : 'Create an account'}</Link></p>
      {mode === 'register' && <Link to={authPath('/register?method=passkey', next)}>Create an account with a passkey</Link>}
      <Link className="quiet-link" to="/explore">Continue browsing</Link>
    </div>
  </>
}
