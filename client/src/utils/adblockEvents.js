export const ADBLOCK_ISSUE_EVENT = 'ghumdhim:adblock-issue'

export function openAdBlockerModal(reason) {
  window.dispatchEvent(
    new CustomEvent(ADBLOCK_ISSUE_EVENT, {
      detail: { reason: reason || 'detected' },
    })
  )
}
