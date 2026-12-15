export async function accountRequest(path, body) {
  const response = await fetch('/api/account/' + path, body === undefined ? undefined : {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  })
  const result = await response.json().catch(() => null)
  if (!response.ok || !result) {
    const error = new Error(result?.error ?? 'Could not reach the account service.')
    error.status = response.status
    throw error
  }
  return result
}
