const CUSTOMER_TOKEN_KEY = 'customer_token'
const CUSTOMER_TOKEN_EXPIRY_KEY = 'customer_token_expires_at'
const CUSTOMER_TOKEN_TTL = 60 * 60 * 1000
export const CUSTOMER_TOKEN_CHANGED_EVENT = 'customer-token-changed'

let expiryTimer: ReturnType<typeof setTimeout> | undefined

const notifyCustomerTokenChanged = () => {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(CUSTOMER_TOKEN_CHANGED_EVENT))
  }
}

const clearExpiryTimer = () => {
  if (expiryTimer !== undefined) {
    clearTimeout(expiryTimer)
    expiryTimer = undefined
  }
}

const removeCustomerToken = () => {
  clearExpiryTimer()
  localStorage.removeItem(CUSTOMER_TOKEN_KEY)
  localStorage.removeItem(CUSTOMER_TOKEN_EXPIRY_KEY)
  notifyCustomerTokenChanged()
}

const scheduleExpiry = (expiresAt: number) => {
  clearExpiryTimer()
  expiryTimer = setTimeout(() => {
    const storedExpiry = Number(localStorage.getItem(CUSTOMER_TOKEN_EXPIRY_KEY))
    if (storedExpiry !== expiresAt) {
      if (Number.isFinite(storedExpiry)) {
        scheduleExpiry(storedExpiry)
      }
      return
    }

    if (Date.now() < expiresAt) {
      scheduleExpiry(expiresAt)
      return
    }

    removeCustomerToken()
  }, Math.max(0, expiresAt - Date.now()))
}

export const getCustomerToken = (): string | null => {
  const token = localStorage.getItem(CUSTOMER_TOKEN_KEY)
  if (!token) {
    clearExpiryTimer()
    localStorage.removeItem(CUSTOMER_TOKEN_EXPIRY_KEY)
    return null
  }

  const storedExpiry = localStorage.getItem(CUSTOMER_TOKEN_EXPIRY_KEY)
  const expiresAt = storedExpiry ? Number(storedExpiry) : Date.now() + CUSTOMER_TOKEN_TTL
  if (!Number.isFinite(expiresAt) || Date.now() >= expiresAt) {
    removeCustomerToken()
    return null
  }

  if (!storedExpiry) {
    localStorage.setItem(CUSTOMER_TOKEN_EXPIRY_KEY, String(expiresAt))
  }
  scheduleExpiry(expiresAt)
  return token
}

export const saveCustomerToken = (token: string) => {
  const expiresAt = Date.now() + CUSTOMER_TOKEN_TTL
  localStorage.setItem(CUSTOMER_TOKEN_KEY, token)
  localStorage.setItem(CUSTOMER_TOKEN_EXPIRY_KEY, String(expiresAt))
  scheduleExpiry(expiresAt)
  notifyCustomerTokenChanged()
}

export const initializeCustomerTokenExpiry = () => {
  getCustomerToken()
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (event.key === CUSTOMER_TOKEN_KEY || event.key === CUSTOMER_TOKEN_EXPIRY_KEY) {
      getCustomerToken()
      notifyCustomerTokenChanged()
    }
  })
}
