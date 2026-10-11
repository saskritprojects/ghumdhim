const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const PHONE_RE = /^[+\d][\d\s()-]{6,19}$/

export function isValidEmail(email) {
  return EMAIL_RE.test(String(email || '').trim())
}

export function isValidPhone(phone) {
  return PHONE_RE.test(String(phone || '').trim())
}

export function validatePassword(password) {
  if (!password) return 'Password is required'
  if (password.length < 8) return 'Password must be at least 8 characters'
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    return 'Use letters and numbers in your password'
  }
  return null
}

export function validateLogin(form) {
  const errors = {}
  const email = form.email?.trim() || ''
  const password = form.password || ''

  if (!email) errors.email = 'Email is required'
  else if (!isValidEmail(email)) errors.email = 'Enter a valid email address'

  if (!password) errors.password = 'Password is required'

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  }
}

export function validateSignup(form, agreed) {
  const errors = {}
  const name = form.name?.trim() || ''
  const email = form.email?.trim() || ''
  const password = form.password || ''
  const confirmPassword = form.confirmPassword || ''
  const role = form.role || 'tourist'

  if (!name) errors.name = 'Full name is required'
  else if (name.length < 2) errors.name = 'Name must be at least 2 characters'
  else if (name.length > 80) errors.name = 'Name is too long'

  if (!email) errors.email = 'Email is required'
  else if (!isValidEmail(email)) errors.email = 'Enter a valid email address'

  const passwordError = validatePassword(password)
  if (passwordError) errors.password = passwordError

  if (!confirmPassword) errors.confirmPassword = 'Confirm your password'
  else if (password !== confirmPassword) {
    errors.confirmPassword = 'Passwords do not match'
  }

  const allowedRoles = ['tourist', 'hotel', 'guide', 'activity']
  if (!allowedRoles.includes(role)) {
    errors.role = 'Select a valid account type'
  }

  if (!agreed) errors.agreed = 'Please accept Terms & Privacy Policy'

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  }
}

export function validateContact(form) {
  const errors = {}
  if (!form.name?.trim()) errors.name = 'Name is required'
  if (!form.email?.trim()) errors.email = 'Email is required'
  else if (!isValidEmail(form.email)) errors.email = 'Enter a valid email'
  if (!form.subject?.trim()) errors.subject = 'Subject is required'
  if (!form.category) errors.category = 'Select a category'
  if (!form.message?.trim()) errors.message = 'Message is required'
  else if (form.message.trim().length < 10) {
    errors.message = 'Message should be at least 10 characters'
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  }
}
