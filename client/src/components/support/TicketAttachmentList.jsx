import { resolveMediaUrl } from '../../utils/mediaUrl'

function attachmentUrl(item) {
  if (!item) return ''
  if (typeof item === 'string') return item
  return item.url || item.src || ''
}

export default function TicketAttachmentList({ items = [] }) {
  const urls = (Array.isArray(items) ? items : [])
    .map(attachmentUrl)
    .filter(Boolean)
  if (!urls.length) return null

  return (
    <div className="gd-tkimg-view">
      {urls.map((url) => {
        const src = resolveMediaUrl(url)
        return (
          <a
            key={url}
            href={src}
            target="_blank"
            rel="noreferrer"
            className="gd-tkimg-view-item"
          >
            <img src={src} alt="Attachment" />
          </a>
        )
      })}
    </div>
  )
}
