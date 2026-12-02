// The Worker verifies every response. In the browser we only open the passkey prompt
// and convert between WebAuthn's binary fields and the JSON used by the account API.
export const passkeysSupported = () => Boolean(window.PublicKeyCredential && navigator.credentials)

function fromBase64Url(value) {
  const bytes = atob(value.replaceAll('-', '+').replaceAll('_', '/'))
  return Uint8Array.from(bytes, (byte) => byte.charCodeAt(0))
}

function toBase64Url(value) {
  if (value === null) return null
  const bytes = new Uint8Array(value)
  return btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join(''))
    .replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')
}

function decodeCredentials(credentials = []) {
  return credentials.map(({ id, ...descriptor }) => ({ ...descriptor, id: fromBase64Url(id) }))
}

function credentialJSON(credential, registration) {
  if (credential.toJSON) return credential.toJSON()

  const { response } = credential
  return {
    id: credential.id,
    rawId: toBase64Url(credential.rawId),
    type: credential.type,
    authenticatorAttachment: credential.authenticatorAttachment,
    clientExtensionResults: credential.getClientExtensionResults(),
    response: {
      clientDataJSON: toBase64Url(response.clientDataJSON),
      ...(registration
        ? { attestationObject: toBase64Url(response.attestationObject), transports: response.getTransports?.() }
        : {
            authenticatorData: toBase64Url(response.authenticatorData),
            signature: toBase64Url(response.signature),
            userHandle: toBase64Url(response.userHandle),
          }),
    },
  }
}

export async function registerPasskey(options) {
  const publicKey = PublicKeyCredential.parseCreationOptionsFromJSON?.(options) ?? {
    ...options,
    challenge: fromBase64Url(options.challenge),
    user: { ...options.user, id: fromBase64Url(options.user.id) },
    excludeCredentials: decodeCredentials(options.excludeCredentials),
  }
  const credential = await navigator.credentials.create({ publicKey })
  if (!credential) throw new DOMException('The passkey prompt closed.', 'NotAllowedError')
  return credentialJSON(credential, true)
}

export async function authenticateWithPasskey(options) {
  const publicKey = PublicKeyCredential.parseRequestOptionsFromJSON?.(options) ?? {
    ...options,
    challenge: fromBase64Url(options.challenge),
    allowCredentials: decodeCredentials(options.allowCredentials),
  }
  const credential = await navigator.credentials.get({ publicKey })
  if (!credential) throw new DOMException('The passkey prompt closed.', 'NotAllowedError')
  return credentialJSON(credential, false)
}
