import { Star } from 'lucide-react'
import ReviewAuthor from './ReviewAuthor'
import './reviews.css'

export function ReviewStars({ rating = 0 }) {
  const filled = Math.round(Math.min(5, Math.max(0, Number(rating) || 0)))
  return (
    <span className="gd-trev-stars" aria-hidden="true">
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          className={`gd-trev-star${n <= filled ? ' is-on' : ''}`}
        />
      ))}
    </span>
  )
}

export function ReviewCard({ review, linkToProfile = false }) {
  const score = Number(review?.rating || 0)
  const text = review?.comment || review?.text || ''

  return (
    <li className="gd-trev-card">
      <div className="gd-trev-card-top">
        <ReviewAuthor review={review} linkToProfile={linkToProfile} />
        <div className="gd-trev-score-wrap">
          <ReviewStars rating={score} />
          <span className="gd-trev-badge" aria-label={`Rated ${score.toFixed(1)} out of 5`}>
            {score.toFixed(1)}
          </span>
        </div>
      </div>
      {text ? <p className="gd-trev-comment">{text}</p> : null}
    </li>
  )
}

export function ReviewForm({
  title = 'Write a review',
  rating,
  onRatingChange,
  comment,
  onCommentChange,
  onSubmit,
  submitting = false,
  placeholder = 'Share your experience…',
  required = false,
  rows = 3,
}) {
  const current = Number(rating) || 5
  return (
    <form onSubmit={onSubmit} className="gd-trev-form">
      <h3 className="gd-trev-form-title">{title}</h3>
      <div className="gd-trev-form-label">
        <span>Rating</span>
        <div className="gd-trev-star-picker" role="radiogroup" aria-label="Rating">
          {[1, 2, 3, 4, 5].map((n) => {
            const active = n <= current
            return (
              <button
                key={n}
                type="button"
                role="radio"
                aria-checked={current === n}
                onClick={() => onRatingChange(String(n))}
                className={`gd-trev-star-btn${active ? ' is-on' : ''}`}
              >
                <Star className={`gd-trev-star${active ? ' is-on' : ''}`} />
                {n}
              </button>
            )
          })}
        </div>
      </div>
      <label className="gd-trev-form-label">
        <span>Comment</span>
        <textarea
          rows={rows}
          required={required}
          value={comment}
          onChange={(e) => onCommentChange(e.target.value)}
          placeholder={placeholder}
          className="gd-trev-textarea"
        />
      </label>
      <div className="gd-trev-form-actions">
        <button
          type="submit"
          className="gd-trev-submit"
          disabled={submitting}
        >
          {submitting ? 'Submitting…' : 'Submit review'}
        </button>
      </div>
    </form>
  )
}
