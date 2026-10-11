/** Single source for public contact details shown across the site. */
export const BRAND_CONTACT = {
  email: 'tajabazzar@gmail.com',
  phoneDisplay: '+977-9800000000',
  phoneTel: '+9779800000000',
  whatsappDigits: '9779800000000',
  addressLine: 'Kathmandu, Nepal',
  companyName: 'GhumDhim',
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
