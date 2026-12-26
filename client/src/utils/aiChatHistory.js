export function aiChatHistory(messages = []) {
  return (Array.isArray(messages) ? messages : [])
    .filter(
      (item) =>
        item &&
        item.id !== 'welcome' &&
        String(item.text || '').trim() &&
        (item.role === 'user' || item.role === 'assistant')
    )
    .slice(-16)
    .map((item) => ({
      role: item.role,
      text: String(item.text).trim().slice(0, 4000),
    }))
}
