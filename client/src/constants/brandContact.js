/** Single source for public contact details shown across the site. */
export const BRAND_CONTACT = {
  email: 'hello@ghumdhim.com',
  phoneDisplay: '021-012345',
  phoneTel: '021012345',
  whatsappDigits: '',
  addressLine: 'Kathmandu, Nepal',
  companyName: 'GhumDhim',
  facebookUrl: 'https://www.facebook.com/ghumdhim',
  instagramUrl: 'https://www.instagram.com/ghumdhim',
}

export function hasBrandPhone() {
  return Boolean(String(BRAND_CONTACT.phoneDisplay || '').trim())
}

export function brandMailto() {
  return `mailto:${BRAND_CONTACT.email}`
}

export function brandTel() {
  return `tel:${BRAND_CONTACT.phoneTel}`
}

export function brandWhatsAppUrl() {
  return `https://wa.me/${BRAND_CONTACT.whatsappDigits}`
}
