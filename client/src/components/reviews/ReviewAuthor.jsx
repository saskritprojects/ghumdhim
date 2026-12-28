import { Link } from 'react-router-dom'
import AvatarImage from '../ui/AvatarImage'
import './reviews.css'

export function reviewTouristOf(review) {
  if (review?.tourist && typeof review.tourist === 'object') {
    return review.tourist
  }
  if (review?.user && typeof review.user === 'object') {
    return review.user
  }
  return null
}

export function reviewerNameOf(review) {
  const tourist = reviewTouristOf(review)
  return (
    tourist?.name ||
    review?.userName ||
    review?.authorName ||
    'Traveler'
  )
}

export function reviewerIdOf(review) {
  const tourist = reviewTouristOf(review)
  const raw =
    tourist?._id ||
    tourist?.id ||
    (typeof review?.tourist === 'string' ? review.tourist : '') ||
    (typeof review?.user === 'string' ? review.user : '')
  return raw ? String(raw) : ''
}

export default function ReviewAuthor({
  review,
  linkToProfile = false,
  showDate = true,
  size = 'md',
}) {
  const tourist = reviewTouristOf(review)
  const name = reviewerNameOf(review)
  const touristId = reviewerIdOf(review)
  const avatar = tourist?.avatar || review?.userAvatar || ''
  const dateText =
    showDate && review?.createdAt
      ? new Date(review.createdAt).toLocaleDateString()
      : ''

  const body = (
    <>
      <AvatarImage
        src={avatar}
        name={name}
        className={`gd-trev-avatar${size === 'sm' ? ' is-sm' : ''}`}
      />
      <span className="gd-trev-meta">
        <span className="gd-trev-name">{name}</span>
        {dateText ? <span className="gd-trev-date">{dateText}</span> : null}
      </span>
    </>
  )

  if (linkToProfile && touristId) {
    return (
      <Link
        to={`/travellers/${encodeURIComponent(touristId)}`}
        className="gd-trev-who is-link"
        title={`View ${name}'s profile`}
        onClick={(e) => e.stopPropagation()}
      >
        {body}
      </Link>
    )
  }

  return <div className="gd-trev-who">{body}</div>
}
