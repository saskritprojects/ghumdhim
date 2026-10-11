/**
 * Escape first, then apply a small Markdown subset so Gemini replies
 * (bold / italic / lists / links) render instead of showing **asterisks**.
 */
export function markdownToSafeHtml(raw) {
  const text = String(raw || '').replace(/\r\n/g, '\n')
  const escaped = text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')

  const lines = escaped.split('\n')
  const out = []
  let listType = null

  const closeList = () => {
    if (listType) {
      out.push(listType === 'ol' ? '</ol>' : '</ul>')
      listType = null
    }
  }

  const inline = (line) => {
    let html = line
    html = html.replace(
      /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g,
      '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>'
    )
    html = html.replace(/`([^`]+)`/g, '<code>$1</code>')
    html = html.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    html = html.replace(/__(.+?)__/g, '<strong>$1</strong>')
    html = html.replace(/(^|[^*])\*([^*\n]+)\*(?!\*)/g, '$1<em>$2</em>')
    html = html.replace(/(^|[^_])_([^_\n]+)_(?!_)/g, '$1<em>$2</em>')
    return html
  }

  for (const line of lines) {
    const heading = line.match(/^(#{1,3})\s+(.+)$/)
    if (heading) {
      closeList()
      const level = Math.min(heading[1].length + 2, 4)
      out.push(`<h${level}>${inline(heading[2])}</h${level}>`)
      continue
    }

    const ul = line.match(/^[-*]\s+(.+)$/)
    if (ul) {
      if (listType !== 'ul') {
        closeList()
        out.push('<ul>')
        listType = 'ul'
      }
      out.push(`<li>${inline(ul[1])}</li>`)
      continue
    }

    const ol = line.match(/^(\d+)\.\s+(.+)$/)
    if (ol) {
      if (listType !== 'ol') {
        closeList()
        out.push('<ol>')
        listType = 'ol'
      }
      out.push(`<li>${inline(ol[2])}</li>`)
      continue
    }

    closeList()
    if (!line.trim()) {
      out.push('<br />')
      continue
    }
    out.push(`<p>${inline(line)}</p>`)
  }

  closeList()
  return out.join('')
}

export function MarkdownMessage({ text, className = '' }) {
  if (!text) return null
  return (
    <div
      className={`gd-md ${className}`.trim()}
      dangerouslySetInnerHTML={{ __html: markdownToSafeHtml(text) }}
    />
  )
}

/** Plain-text fallback for copy buttons — strips common markdown markers. */
export function stripMarkdown(text) {
  return String(text || '')
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/__(.+?)__/g, '$1')
    .replace(/(^|[^*])\*([^*\n]+)\*/g, '$1$2')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '$1 ($2)')
}
