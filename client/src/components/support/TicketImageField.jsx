import { useEffect, useMemo, useRef } from 'react'
import { ImagePlus, X } from 'lucide-react'

const MAX_IMAGES = 4

export default function TicketImageField({
  files = [],
  onChange,
  disabled = false,
  label = 'Attach images',
}) {
  const inputRef = useRef(null)
  const previews = useMemo(
    () =>
      files.map((file) => ({
        file,
        url: URL.createObjectURL(file),
      })),
    [files]
  )

  useEffect(() => {
    return () => {
      previews.forEach((item) => URL.revokeObjectURL(item.url))
    }
  }, [previews])

  const addFiles = (list) => {
    const next = [...files]
    for (const file of Array.from(list || [])) {
      if (!file.type?.startsWith('image/')) continue
      if (next.length >= MAX_IMAGES) break
      next.push(file)
    }
    onChange?.(next)
    if (inputRef.current) inputRef.current.value = ''
  }

  const removeAt = (index) => {
    onChange?.(files.filter((_, i) => i !== index))
  }

  return (
    <div className="gd-tkimg">
      <div className="gd-tkimg-head">
        <span className="gd-tkimg-label">{label}</span>
        <span className="gd-tkimg-hint">Optional, up to 4 images</span>
      </div>
      <div className="gd-tkimg-grid">
        {previews.map((item, index) => (
          <figure key={`${item.file.name}-${index}`} className="gd-tkimg-thumb">
            <img src={item.url} alt="" />
            <button
              type="button"
              className="gd-tkimg-remove"
              onClick={() => removeAt(index)}
              disabled={disabled}
              aria-label="Remove image"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </figure>
        ))}
        {files.length < MAX_IMAGES ? (
          <label className={`gd-tkimg-add ${disabled ? 'is-off' : ''}`}>
            <ImagePlus className="h-4 w-4" />
            <span>Add images</span>
            <input
              ref={inputRef}
              type="file"
              accept="image/*"
              multiple
              disabled={disabled}
              onChange={(e) => addFiles(e.target.files)}
            />
          </label>
        ) : null}
      </div>
    </div>
  )
}
