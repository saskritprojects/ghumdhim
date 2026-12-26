import { useRef, useState } from 'react'
import { ImagePlus, Link2, Trash2, Upload } from 'lucide-react'
import { uploadImageFile } from '../../utils/uploadImage'
import { resolveMediaUrl } from '../../utils/mediaUrl'

function resolveSrc(value) {
  return resolveMediaUrl(value)
}

/** Single image: paste a URL or upload a file. */
export function OpsImageField({
  value = '',
  onChange,
  token,
  label = 'Image',
  disabled = false,
}) {
  const fileRef = useRef(null)
  const [mode, setMode] = useState('url')
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')
  const [broken, setBroken] = useState(false)

  const handleFile = async (file) => {
    if (!file) return
    if (!file.type.startsWith('image/')) {
      setError('Please choose a valid image file')
      return
    }
    setError('')
    setUploading(true)
    try {
      const uploaded = await uploadImageFile(file, token)
      setBroken(false)
      onChange?.(uploaded.url)
    } catch (err) {
      setError(err.message || 'Could not upload image')
    } finally {
      setUploading(false)
    }
  }

  const src = resolveSrc(value)

  return (
    <div className="gd-ops-img">
      <div className="gd-ops-img-modes">
        <button
          type="button"
          disabled={disabled}
          className={mode === 'url' ? 'is-on' : ''}
          onClick={() => setMode('url')}
        >
          <Link2 className="h-3.5 w-3.5" />
          URL
        </button>
        <button
          type="button"
          disabled={disabled}
          className={mode === 'upload' ? 'is-on' : ''}
          onClick={() => setMode('upload')}
        >
          <Upload className="h-3.5 w-3.5" />
          Upload
        </button>
      </div>

      <div className="gd-ops-img-body">
        {src && !broken ? (
          <img
            src={src}
            alt={label}
            className="gd-ops-img-thumb"
            onError={() => setBroken(true)}
          />
        ) : (
          <span className="gd-ops-img-thumb is-empty">No image</span>
        )}

        <div className="gd-ops-img-controls">
          {mode === 'url' ? (
            <input
              type="url"
              value={value}
              disabled={disabled}
              placeholder="https://example.com/photo.jpg"
              onChange={(e) => {
                setBroken(false)
                setError('')
                onChange?.(e.target.value)
              }}
            />
          ) : (
            <>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  handleFile(e.target.files?.[0])
                  e.target.value = ''
                }}
              />
              <button
                type="button"
                className="gd-ops-btn is-ghost"
                disabled={disabled || uploading}
                onClick={() => fileRef.current?.click()}
              >
                <ImagePlus className="h-4 w-4" />
                {uploading ? 'Uploading…' : 'Choose file'}
              </button>
            </>
          )}

          {value ? (
            <button
              type="button"
              className="gd-ops-img-remove"
              disabled={disabled}
              onClick={() => {
                setBroken(false)
                onChange?.('')
              }}
            >
              <Trash2 className="h-3.5 w-3.5" />
              Remove
            </button>
          ) : null}
        </div>
      </div>

      {error ? <p className="gd-ops-img-error">{error}</p> : null}
    </div>
  )
}

/** Multiple images: list of URLs with per-item remove plus upload/add. */
export function OpsImageListField({
  values = [],
  onChange,
  token,
  disabled = false,
}) {
  const fileRef = useRef(null)
  const [urlDraft, setUrlDraft] = useState('')
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')

  const add = (url) => {
    const clean = String(url || '').trim()
    if (!clean) return
    if (values.includes(clean)) return
    onChange?.([...values, clean])
  }

  const handleFiles = async (files) => {
    const list = Array.from(files || [])
    if (!list.length) return
    setError('')
    setUploading(true)
    try {
      const uploaded = []
      for (const file of list) {
        if (!file.type.startsWith('image/')) continue
        const res = await uploadImageFile(file, token)
        uploaded.push(res.url)
      }
      if (uploaded.length) {
        const merged = [...values]
        uploaded.forEach((u) => {
          if (!merged.includes(u)) merged.push(u)
        })
        onChange?.(merged)
      }
    } catch (err) {
      setError(err.message || 'Could not upload image')
    } finally {
      setUploading(false)
    }
  }

  return (
    <div className="gd-ops-img">
      <div className="gd-ops-img-add">
        <input
          type="url"
          value={urlDraft}
          disabled={disabled}
          placeholder="Paste image URL"
          onChange={(e) => setUrlDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              add(urlDraft)
              setUrlDraft('')
            }
          }}
        />
        <button
          type="button"
          className="gd-ops-btn is-ghost"
          disabled={disabled || !urlDraft.trim()}
          onClick={() => {
            add(urlDraft)
            setUrlDraft('')
          }}
        >
          Add URL
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(e) => {
            handleFiles(e.target.files)
            e.target.value = ''
          }}
        />
        <button
          type="button"
          className="gd-ops-btn"
          disabled={disabled || uploading}
          onClick={() => fileRef.current?.click()}
        >
          <Upload className="h-4 w-4" />
          {uploading ? 'Uploading…' : 'Upload files'}
        </button>
      </div>

      {values.length ? (
        <div className="gd-ops-img-grid">
          {values.map((url) => (
            <figure key={url} className="gd-ops-img-tile">
              <img src={resolveSrc(url)} alt="" />
              <button
                type="button"
                disabled={disabled}
                onClick={() => onChange?.(values.filter((v) => v !== url))}
                aria-label="Remove image"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </figure>
          ))}
        </div>
      ) : (
        <p className="gd-ops-img-hint">No images yet.</p>
      )}

      {error ? <p className="gd-ops-img-error">{error}</p> : null}
    </div>
  )
}
