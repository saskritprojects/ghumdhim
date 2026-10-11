import { apiFetch } from './api'

/**
 * Start a Khalti payment for an accepted booking and hand the browser over to
 * Khalti's hosted checkout. Works identically on desktop and mobile.
 */
export async function startKhaltiPayment({ bookingId, token } = {}) {
  const { ok, data, status } = await apiFetch('/api/payments/khalti/initiate', {
    method: 'POST',
    token,
    body: { bookingId },
  })
  if (!ok) {
    const err = new Error(data?.message || 'Could not start Khalti payment')
    err.status = status
    err.data = data
    throw err
  }
  if (!data.paymentUrl) {
    throw new Error('Khalti did not return a payment link')
  }
  window.location.href = data.paymentUrl
  return data
}

export async function checkPaymentAttempt({ attemptId, token }) {
  const { ok, data } = await apiFetch(
    `/api/payments/status?attemptId=${encodeURIComponent(attemptId)}`,
    { token }
  )
  if (!ok) {
    throw new Error(data?.message || 'Could not verify payment')
  }
  return data
}
