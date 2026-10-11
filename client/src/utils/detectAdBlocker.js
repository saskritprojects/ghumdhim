/**
 * Ad / tracker blocker detection tuned for Brave Shields + extensions.
 *
 * Important: do NOT use JS URLs as Image() sources — they always error,
 * even with no blocker. Prefer script onload/onerror.
 */

export async function detectAdBlocker() {
  const [baitEl, baitScript, fontsBlocked, brave] = await Promise.all([
    Promise.resolve(checkBaitElement()),
    checkBaitScript(),
    detectFontsBlocked(),
    isBraveBrowser(),
  ])

  // Brave: script OR fonts blocked is enough (Shields are the usual cause).
  if (brave && (baitScript || fontsBlocked)) return true

  // Extensions: DOM bait and/or ad script blocked.
  return baitEl || baitScript
}

export function isGoogleAuthUnavailable() {
  return !(window.google?.accounts?.oauth2 || window.google?.accounts?.id)
}

export async function detectGoogleAuthBlocked() {
  if (!isGoogleAuthUnavailable()) return false

  await wait(1200)
  if (!isGoogleAuthUnavailable()) return false

  const existing = document.querySelector(
    'script[src*="accounts.google.com/gsi/client"]'
  )
  if (existing) return true

  return loadScriptBlocked('https://accounts.google.com/gsi/client', 3500)
}

export async function detectFontsBlocked() {
  return loadStylesheetBlocked(
    `https://fonts.googleapis.com/css2?family=Roboto:wght@400&display=swap&t=${Date.now()}`,
    2500
  )
}

export async function detectBlockingIssue() {
  const [adBlocked, googleBlocked, fontsBlocked, isBrave] = await Promise.all([
    detectAdBlocker(),
    detectGoogleAuthBlocked(),
    detectFontsBlocked(),
    isBraveBrowser(),
  ])

  return {
    blocked: adBlocked || googleBlocked || fontsBlocked,
    adBlocked,
    googleBlocked,
    fontsBlocked,
    isBrave,
  }
}

export async function isBraveBrowser() {
  try {
    if (navigator.brave?.isBrave) {
      return Boolean(await navigator.brave.isBrave())
    }
  } catch {
    /* ignore */
  }
  return /Brave/i.test(navigator.userAgent || '') || Boolean(navigator.brave)
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function checkBaitElement() {
  try {
    const bait = document.createElement('div')
    bait.className =
      'adsbox ad-banner adsbygoogle adsbygoogle-noablate ad-placement doubleclick pub_300x250 pub_300x250m textads banner-ads'
    bait.id = `ad-banner-bait-${Date.now()}`
    bait.setAttribute('aria-hidden', 'true')
    bait.innerHTML = '&nbsp;'
    bait.style.cssText =
      'width:1px!important;height:1px!important;position:absolute!important;left:-10000px!important;top:-1000px!important;pointer-events:none!important;'

    document.body.appendChild(bait)
    const style = window.getComputedStyle(bait)
    const blocked =
      !document.body.contains(bait) ||
      bait.offsetHeight === 0 ||
      bait.clientHeight === 0 ||
      style.display === 'none' ||
      style.visibility === 'hidden' ||
      style.opacity === '0'

    bait.remove()
    return blocked
  } catch {
    return false
  }
}

function checkBaitScript() {
  return loadScriptBlocked(
    `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?t=${Date.now()}`,
    2500
  )
}

function loadScriptBlocked(src, timeoutMs) {
  return new Promise((resolve) => {
    const script = document.createElement('script')
    script.async = true
    script.src = src
    let settled = false
    const done = (blocked) => {
      if (settled) return
      settled = true
      script.onload = null
      script.onerror = null
      script.remove()
      resolve(blocked)
    }
    script.onload = () => done(false)
    script.onerror = () => done(true)
    document.head.appendChild(script)
    setTimeout(() => done(true), timeoutMs)
  })
}

function loadStylesheetBlocked(href, timeoutMs) {
  return new Promise((resolve) => {
    const link = document.createElement('link')
    link.rel = 'stylesheet'
    link.href = href
    let settled = false
    const done = (blocked) => {
      if (settled) return
      settled = true
      link.onload = null
      link.onerror = null
      link.remove()
      resolve(blocked)
    }
    link.onload = () => done(false)
    link.onerror = () => done(true)
    document.head.appendChild(link)
    setTimeout(() => done(true), timeoutMs)
  })
}
