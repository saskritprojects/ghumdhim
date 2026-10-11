import { useEffect, useState } from 'react'
import { resolveAvatarUrl, initialsAvatar } from '../../utils/avatar'

export default function AvatarImage({
  src,
  name = 'User',
  alt,
  className = 'h-8 w-8 rounded-full object-cover',
}) {
  const [imgSrc, setImgSrc] = useState(() => resolveAvatarUrl(src, name))

  useEffect(() => {
    setImgSrc(resolveAvatarUrl(src, name))
  }, [src, name])

  return (
    <img
      src={imgSrc}
      alt={alt || name}
      className={className}
      referrerPolicy="no-referrer"
      crossOrigin="anonymous"
      onError={() => {
        if (imgSrc !== initialsAvatar(name)) {
          setImgSrc(initialsAvatar(name))
        }
      }}
    />
  )
}
