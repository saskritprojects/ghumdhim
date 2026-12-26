import { useId, useRef, useState } from 'react'
import Cropper from 'react-easy-crop'
import { ImagePlus, Link2, Upload, X } from 'lucide-react'
import Button from './Button'
import { resolveAvatarUrl } from '../../utils/avatar'
import { uploadImageFile } from '../../utils/uploadImage'

const IMAGE_URL_RE = /^https?:\/\/.+/i
const UPLOAD_PATH_RE = /^\/uploads\/.+/i
const DATA_URI_RE = /^data:image\//i

export function validateImageValue(value) {
  const trimmed = String(value || '').trim()
  if (!trimmed) return null
  if (
    IMAGE_URL_RE.test(trimmed) ||
    UPLOAD_PATH_RE.test(trimmed) ||
    DATA_URI_RE.test(trimmed)
  ) {
    return null
  }
  return 'Enter a valid image URL or upload a photo (JPG, PNG, GIF, WebP, etc.)'
}

export default function ImageInput({
  label = 'Image',
  value = '',
  onChange,
  mode: controlledMode,
  onModeChange,
  cropEnabled = false,
  cropAspect = 1,
  hint,
  previewClassName = 'h-24 w-24 rounded-gd-lg border border-line object-cover',
  accept = 'image/*',
  token,
  disabled = false,
}) {
  const inputId = useId()
  const fileRef = useRef(null)
  const [uncontrolledMode, setUncontrolledMode] = useState('upload')
  const [uploading, setUploading] = useState(false)
  const [localError, setLocalError] = useState('')
  const [previewBroken, setPreviewBroken] = useState(false)

  const mode = controlledMode ?? uncontrolledMode
  const setMode = onModeChange ?? setUncontrolledMode

  const [cropOpen, setCropOpen] = useState(false)
  const [sourceForCrop, setSourceForCrop] = useState('')
  const [originalFile, setOriginalFile] = useState(null)
  const [crop, setCrop] = useState({ x: 0, y: 0 })
  const [zoom, setZoom] = useState(1)
  const [croppedAreaPixels, setCroppedAreaPixels] = useState(null)
  const [cropping, setCropping] = useState(false)

  const createImage = (url) =>
    new Promise((resolve, reject) => {
      const img = new Image()
      img.addEventListener('load', () => resolve(img))
      img.addEventListener('error', (e) => reject(e))
      img.setAttribute('crossOrigin', 'anonymous') // helps canvas export
      img.src = url
    })

  const getCroppedBlob = async (imageSrc, areaPixels) => {
    const image = await createImage(imageSrc)
    const canvas = document.createElement('canvas')
    canvas.width = areaPixels.width
    canvas.height = areaPixels.height

    const ctx = canvas.getContext('2d')
    if (!ctx) return null

    ctx.drawImage(
      image,
      areaPixels.x,
      areaPixels.y,
      areaPixels.width,
      areaPixels.height,
      0,
      0,
      areaPixels.width,
      areaPixels.height
    )

    const mimeType = originalFile?.type || 'image/jpeg'
    return await new Promise((resolve) => canvas.toBlob(resolve, mimeType, 0.95))
  }

  const closeCrop = () => {
    if (sourceForCrop?.startsWith('blob:')) {
      URL.revokeObjectURL(sourceForCrop)
    }
    setCropOpen(false)
    setSourceForCrop('')
    setOriginalFile(null)
    setCrop({ x: 0, y: 0 })
    setZoom(1)
    setCroppedAreaPixels(null)
    setCropping(false)
  }

  const hasPreview = Boolean(String(value || '').trim()) && !previewBroken
  const previewSrc = hasPreview ? resolveAvatarUrl(value, label) : ''

  const handleFile = async (file) => {
    if (!file) return
    if (!file.type.startsWith('image/')) {
      setLocalError('Please choose a valid image file')
      return
    }

    setLocalError('')
    setUploading(true)
    try {
      // If enabled, crop first (avatar-style). Then upload/use the cropped image.
      if (cropEnabled) {
        const objectUrl = URL.createObjectURL(file)
        setOriginalFile(file)
        setSourceForCrop(objectUrl)
        setCropOpen(true)
        setUploading(false)
        return
      }

      if (token) {
        const uploaded = await uploadImageFile(file, token)
        onChange?.(uploaded.url)
        setPreviewBroken(false)
        return
      }

      const reader = new FileReader()
      reader.onload = () => {
        onChange?.(reader.result)
        setPreviewBroken(false)
      }
      reader.onerror = () => {
        setLocalError('Could not read the selected image')
      }
      reader.readAsDataURL(file)
    } catch (err) {
      setLocalError(err.message || 'Could not upload image')
    } finally {
      setUploading(false)
    }
  }

  return (
    <>
      <div className="space-y-3">
      <div className="flex items-start gap-4">
        {hasPreview ? (
          <img
            src={previewSrc}
            alt={label}
            className={previewClassName}
            referrerPolicy="no-referrer"
            crossOrigin="anonymous"
            onError={() => setPreviewBroken(true)}
          />
        ) : (
          <div
            className={`${previewClassName} gd-img-empty`}
            aria-hidden="true"
          />
        )}

        <div className="min-w-0 flex-1 space-y-3">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={disabled}
              onClick={() => setMode('upload')}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[12px] font-semibold transition ${
                mode === 'upload'
                  ? 'border-brand bg-brand-soft text-brand-dark'
                  : 'border-line text-muted hover:border-brand/40'
              }`}
            >
              <Upload className="h-3.5 w-3.5" />
              Upload photo
            </button>
            <button
              type="button"
              disabled={disabled}
              onClick={() => setMode('url')}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[12px] font-semibold transition ${
                mode === 'url'
                  ? 'border-brand bg-brand-soft text-brand-dark'
                  : 'border-line text-muted hover:border-brand/40'
              }`}
            >
              <Link2 className="h-3.5 w-3.5" />
              Image URL
            </button>
          </div>

          {mode === 'upload' ? (
            <div className="space-y-2">
              <input
                id={inputId}
                ref={fileRef}
                type="file"
                accept={accept}
                disabled={disabled || uploading}
                className="hidden"
                onChange={(e) => {
                  handleFile(e.target.files?.[0])
                  e.target.value = ''
                }}
              />
              <Button
                type="button"
                variant="outline"
                disabled={disabled || uploading}
                className="h-10"
                onClick={() => fileRef.current?.click()}
              >
                <ImagePlus className="h-4 w-4" />
                {uploading ? 'Uploading…' : 'Choose image file'}
              </Button>
              <p className="gd-caption text-muted">Upload an image file (any common formats are supported).</p>
            </div>
          ) : (
            <label className="flex flex-col gap-1.5">
              <span className="gd-label text-ink">Paste image link</span>
              <input
                type="url"
                value={value}
                disabled={disabled}
                placeholder="https://example.com/photo.jpg"
                onChange={(e) => {
                  setLocalError('')
                  setPreviewBroken(false)
                  onChange?.(e.target.value)
                }}
                className="h-10 w-full rounded-gd-lg border border-line px-3 outline-none focus:border-brand"
              />
            </label>
          )}

          {value ? (
            <button
              type="button"
              disabled={disabled}
              onClick={() => {
                setLocalError('')
                setPreviewBroken(false)
                onChange?.('')
              }}
              className="inline-flex items-center gap-1 text-[12px] font-semibold text-brand hover:text-brand-dark"
            >
              <X className="h-3.5 w-3.5" />
              Remove image
            </button>
          ) : null}
        </div>
      </div>

      {hint ? <p className="gd-caption text-muted">{hint}</p> : null}
      {localError ? (
        <p className="text-[12px] font-medium text-red-500">{localError}</p>
      ) : null}
      {validateImageValue(value) ? (
        <p className="text-[12px] font-medium text-red-500">
          {validateImageValue(value)}
        </p>
      ) : null}
    </div>

    {cropOpen ? (
      <div className="fixed inset-0 z-[200] flex items-center justify-center bg-ink/40 p-4">
        <div className="w-full max-w-3xl rounded-gd-2xl border border-line bg-panel p-gd-4 shadow-gd-card">
          <div className="flex items-center justify-between gap-3 border-b border-line pb-gd-3">
            <div>
              <p className="gd-caption font-semibold uppercase tracking-[0.12em] text-brand">
                Crop image
              </p>
              <p className="gd-body-sm mt-1 text-muted">
                Drag and zoom, then click “Crop”.
              </p>
            </div>
            <button
              type="button"
              className="rounded-gd-md p-2 text-muted transition hover:bg-surface hover:text-brand"
              onClick={closeCrop}
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="mt-gd-4">
            <div className="relative h-[360px] w-full overflow-hidden rounded-gd-xl bg-surface">
              <Cropper
                image={sourceForCrop}
                crop={crop}
                zoom={zoom}
                aspect={cropAspect}
                onCropChange={setCrop}
                onZoomChange={setZoom}
                onCropComplete={(_, areaPixels) => setCroppedAreaPixels(areaPixels)}
              />
            </div>

            <div className="mt-gd-4 flex items-center gap-4">
              <p className="gd-caption text-muted">Zoom</p>
              <input
                type="range"
                min={1}
                max={3}
                step={0.1}
                value={zoom}
                onChange={(e) => setZoom(Number(e.target.value))}
                className="w-full"
              />
            </div>
          </div>

          <div className="mt-gd-4 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-gd-3">
            <Button type="button" variant="outline" onClick={closeCrop}>
              Cancel
            </Button>
            <Button
              type="button"
              disabled={cropping || !croppedAreaPixels}
              onClick={async () => {
                if (!croppedAreaPixels) return
                try {
                  setCropping(true)
                  const croppedBlob = await getCroppedBlob(
                    sourceForCrop,
                    croppedAreaPixels
                  )
                  if (!croppedBlob) throw new Error('Could not crop image')

                  if (token) {
                    const fileName =
                      originalFile?.name?.replace(/\.[^/.]+$/, '') || 'avatar'
                    const ext =
                      croppedBlob.type?.split('/')[1] || 'jpg'
                    const croppedFile = new File(
                      [croppedBlob],
                      `${fileName}-cropped.${ext}`,
                      { type: croppedBlob.type }
                    )
                    const uploaded = await uploadImageFile(croppedFile, token)
                    onChange?.(uploaded.url)
                    setPreviewBroken(false)
                  } else {
                    const dataUrl = await new Promise((resolve) => {
                      const reader = new FileReader()
                      reader.onload = () => resolve(reader.result)
                      reader.readAsDataURL(croppedBlob)
                    })
                    onChange?.(dataUrl)
                    setPreviewBroken(false)
                  }
                  closeCrop()
                } catch (err) {
                  setLocalError(err.message || 'Could not crop image')
                  setCropping(false)
                }
              }}
            >
              {cropping ? 'Cropping…' : 'Crop'}
            </Button>
          </div>
        </div>
      </div>
    ) : null}
    </>
  )
}
