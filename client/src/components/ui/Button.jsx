import { Link } from 'react-router-dom'

const variants = {
  primary: 'gd-btn-primary',
  secondary: 'gd-btn-secondary',
  ghost: 'gd-btn-ghost',
  outline: 'gd-btn-outline',
}

const sizes = {
  sm: 'gd-btn-sm',
  md: '',
  lg: 'gd-btn-lg',
}

export default function Button({
  as = 'button',
  to,
  href,
  type = 'button',
  variant = 'primary',
  size = 'md',
  className = '',
  children,
  ...props
}) {
  const classes = ['gd-btn', variants[variant], sizes[size], className]
    .filter(Boolean)
    .join(' ')

  if (to) {
    return (
      <Link to={to} className={classes} {...props}>
        {children}
      </Link>
    )
  }

  if (href || as === 'a') {
    return (
      <a href={href} className={classes} {...props}>
        {children}
      </a>
    )
  }

  return (
    <button type={type} className={classes} {...props}>
      {children}
    </button>
  )
}
