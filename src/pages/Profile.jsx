import { useEffect, useState } from 'react'
import { UserRound } from '../components/Icons.jsx'
import { Link } from '../navigation.jsx'
import { accountRequest } from '../services/accountApi.js'
import { trackSalesforceProfile, trackSalesforceContactPointEmail, trackSalesforceContactPointPhone, trackSalesforceContactPointAddress, trackChannelChoices } from '../services/analytics.js'

export const formValues = form => {
  const values = Object.fromEntries(new FormData(form))
  for (const key of ['optInEmail','optInWhatsApp']) {
    if (form.elements[key]) values[key] = form.elements[key].checked
  }
  return values
}

export function Feedback({ error, message }) {
  return <>
    {error && <p className="account-error" role="alert">{error}</p>}
    {message && <p className="account-success" role="status">{message}</p>}
  </>
}

export function PersonalFields({ account = {} }) {
  const [first = '', ...rest] = (account.name ?? '').split(' ')
  return <>
    <div className="commerce-fields">
      <label>First Name<input name="firstName" autoComplete="given-name" maxLength={60} defaultValue={account.firstName ?? first} required /></label>
      <label>Last Name<input name="lastName" autoComplete="family-name" maxLength={60} defaultValue={account.lastName ?? rest.join(' ')} required /></label>
    </div>
    <label>Email<input name="email" type="email" autoComplete="email" maxLength={254} defaultValue={account.email ?? ''} required /></label>
    <label>Phone Number<input name="phone" type="tel" autoComplete="tel" minLength={7} maxLength={24} defaultValue={account.phone ?? ''} required /></label>
  </>
}

export function ChannelPreferences({ account = {}, onChange }) {
  return <fieldset className="commerce-panel"><legend>Communication preferences</legend>
    {[['optInEmail','Receive order updates & exclusive offers via Email'],['optInWhatsApp','Receive order & cart alerts via WhatsApp']].map(([name,label]) =>
      <label className="commerce-checkbox" key={name}><input type="checkbox" name={name} defaultChecked={Boolean(account[name])}
        onChange={event => onChange?.(name,event.target.checked)} /> {label}</label>)}
  </fieldset>
}

export function PasswordFields() {
  return <>
    <label>Password <span>(12 to 128 characters)</span><input name="password" type="password" autoComplete="new-password" minLength={12} maxLength={128} required /></label>
    <label>Confirm Password<input name="confirmPassword" type="password" autoComplete="new-password" minLength={12} maxLength={128} required /></label>
  </>
}

export function useAddresses() {
  const [addresses, setAddresses] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => {
    let active = true
    accountRequest('addresses').then(result => { if (active) setAddresses(result.addresses) })
      .catch(error => { if (active) setError(error.message) })
    return () => { active = false }
  }, [])
  return { addresses, setAddresses, error }
}

const addressFields = [
  ['label', 'Address label', 'off'], ['recipient', 'Recipient name', 'shipping name'],
  ['street', 'Street address', 'shipping street-address'], ['city', 'City', 'shipping address-level2'],
  ['region', 'State or region', 'shipping address-level1'], ['postalCode', 'Postal code', 'shipping postal-code'],
  ['country', 'Country', 'shipping country-name'],
]

export function AddressForm({ address, onSave, onCancel }) {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  async function save(event) {
    event.preventDefault()
    const values = formValues(event.currentTarget)
    setPending(true)
    setError('')
    try {
      const result = await accountRequest('addresses/save', { ...values, id: address?.id })
      trackSalesforceContactPointAddress(result.address)
      onSave(result.address)
    } catch (error) { setError(error.message) }
    finally { setPending(false) }
  }
  return <form className="account-form" onSubmit={save}>
    {addressFields.map(([name, label, autoComplete]) =>
      <label key={name}>{label}<input name={name} autoComplete={autoComplete} maxLength={name === 'street' ? 180 : 80} defaultValue={address?.[name] ?? ''} required /></label>)}
    <Feedback error={error} />
    <div className="commerce-actions">
      <button className="button button-primary" disabled={pending}>Save address</button>
      <button className="button button-secondary" type="button" disabled={pending} onClick={onCancel}>Cancel</button>
    </div>
  </form>
}

export function AddressText({ address }) {
  return <address>{address.recipient}<br />{address.street}<br />
    {address.city}, {address.region} {address.postalCode}<br />{address.country}</address>
}

function AddressBook() {
  const { addresses, setAddresses, error } = useAddresses()
  const [editing, setEditing] = useState(null)
  const [removing, setRemoving] = useState(false)
  const [removeError, setRemoveError] = useState('')
  async function remove(id) {
    setRemoving(true)
    setRemoveError('')
    try {
      await accountRequest('addresses/delete', { id })
      setAddresses(current => current.filter(address => address.id !== id))
    } catch (error) { setRemoveError(error.message) }
    finally { setRemoving(false) }
  }
  return <section className="commerce-panel">
    <h2>Saved delivery addresses</h2>
    <Feedback error={removeError || error} />
    {!addresses && !error && <p role="status">Loading addresses…</p>}
    {addresses?.length === 0 && <p>No saved addresses yet.</p>}
    {addresses?.map(address => <div className="commerce-address" key={address.id}>
      <h3>{address.label}</h3>
      <AddressText address={address} />
      <div className="commerce-actions">
        <button type="button" className="button button-secondary" disabled={removing || Boolean(editing)} onClick={() => setEditing(address)}>Edit</button>
        <button type="button" className="button button-secondary" disabled={removing || Boolean(editing)} onClick={() => remove(address.id)}>Delete</button>
      </div>
    </div>)}
    {editing && <AddressForm key={editing.id ?? 'new'} address={editing} onCancel={() => setEditing(null)} onSave={address => {
      setAddresses(current => editing.id ? current.map(item => item.id === address.id ? address : item) : [...current, address])
      setEditing(null)
    }} />}
    {addresses && !editing && <button type="button" className="button button-secondary" disabled={removing} onClick={() => setEditing({})}>Add delivery address</button>}
  </section>
}

export function Profile({ account, setAccount, onSignOut }) {
  const [passwordOpen, setPasswordOpen] = useState(false)
  const [feedback, setFeedback] = useState({})
  const [pending, setPending] = useState('')
  async function update(path, event) {
    event.preventDefault()
    const form = event.currentTarget
    const values = formValues(form)
    setPending(path)
    setFeedback({})
    try {
      if (path === 'logout') {
        await accountRequest('logout', {})
        onSignOut()
        return
      }
      if (path === 'password/change' && values.password !== values.confirmPassword) throw new Error('The passwords must match.')
      const result = await accountRequest(path, values)
      setAccount(result.account)
      if (form.elements.currentPassword) form.elements.currentPassword.value = ''
      if (path === 'details') {
        await trackSalesforceProfile(result.account)
        await trackSalesforceContactPointEmail(result.account)
        await trackSalesforceContactPointPhone(result.account)
        await trackChannelChoices(result.account, account)
      } else setPasswordOpen(false)
      setFeedback({ path, message: path === 'details' ? 'Profile saved.' : 'Password saved.' })
    } catch (error) { setFeedback({ path, error: error.message }) }
    finally { setPending('') }
  }

  return <main id="main-content" className="shell interior commerce-page">
    <div className="commerce-heading">
      <div><div className="account-mark" aria-hidden="true"><UserRound /></div><h1>My Profile</h1><p>{account.name}</p></div>
      <Link className="button button-secondary" to="/orders">My Orders</Link>
    </div>
    <div className="commerce-grid">
      <div className="commerce-stack">
        <section className="commerce-panel">
          <h2>Personal information</h2>
          <form className="account-form" onSubmit={event => update('details', event)}>
            <PersonalFields account={account} />
            {account.passwordEnabled && <label>Current password <span>(only to change your email)</span><input name="currentPassword" type="password" autoComplete="current-password" maxLength={128} /></label>}
            <ChannelPreferences account={account} />
            {feedback.path === 'details' && <Feedback {...feedback} />}
            <button className="button button-primary" disabled={Boolean(pending)}>Save profile</button>
          </form>
        </section>
        <section className="commerce-panel">
          <h2>Account settings</h2>
          <div className="commerce-actions">
            <button type="button" className="button button-secondary" disabled={Boolean(pending)} onClick={() => setPasswordOpen(open => !open)}>{passwordOpen ? 'Close password settings' : account.passwordEnabled ? 'Change password' : 'Set up a password'}</button>
            <form onSubmit={event => update('logout', event)}><button className="button button-secondary" disabled={Boolean(pending)}>Sign out</button></form>
          </div>
          {passwordOpen && <form className="account-form" onSubmit={event => update('password/change', event)}>
            {account.passwordEnabled && <label>Current password<input name="currentPassword" type="password" autoComplete="current-password" maxLength={128} required /></label>}
            <PasswordFields />
            <button className="button button-primary" disabled={Boolean(pending)}>Save password</button>
          </form>}
          {feedback.path && feedback.path !== 'details' && <Feedback {...feedback} />}
        </section>
      </div>
      <AddressBook />
    </div>
  </main>
}
