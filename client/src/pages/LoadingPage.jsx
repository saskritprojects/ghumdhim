import { RotateCw } from 'lucide-react'
import PropTypes from 'prop-types'
import logo from '../assets/ghumdhimlogo.png'

export default function LoadingPage({ message = 'Loading…' }) {
  return (
    <div className="min-h-screen bg-surface flex items-center justify-center px-4 py-gd-10">
      <div className="w-full max-w-lg rounded-gd-2xl border border-line bg-white/70 p-gd-6 text-center shadow-gd-card backdrop-blur-[2px]">
        <div className="flex items-center justify-center gap-3">
          <img
            src={logo}
            alt="GhumDhim"
            className="h-10 w-10 rounded-full object-cover"
          />
          <div className="text-left">
            <p className="gd-caption font-semibold uppercase tracking-[0.12em] text-brand">
              GhumDhim
            </p>
            <p className="gd-h4 text-ink">Please wait</p>
          </div>
        </div>

        <div className="mt-gd-4 flex items-center justify-center gap-3">
          <RotateCw className="h-5 w-5 animate-spin text-brand" />
          <p className="gd-body-sm text-muted">{message}</p>
        </div>

        <p className="gd-caption mt-gd-3 text-muted">
          If it takes too long, try refreshing the page.
        </p>
      </div>
    </div>
  )
}

LoadingPage.propTypes = {
  message: PropTypes.string,
}

