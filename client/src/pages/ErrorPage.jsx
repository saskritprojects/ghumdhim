import { AlertTriangle, RotateCcw } from 'lucide-react'
import logo from '../assets/ghumdhimlogo.png'
import Button from '../components/ui/Button'
import PropTypes from 'prop-types'

export default function ErrorPage({ title = 'Something went wrong' }) {
  return (
    <div className="min-h-screen bg-surface flex items-center justify-center px-4 py-gd-10">
      <div className="w-full max-w-xl rounded-gd-2xl border border-line bg-white/80 p-gd-6 text-center shadow-gd-card backdrop-blur-[2px]">
        <div className="flex items-center justify-center gap-3">
          <img
            src={logo}
            alt="GhumDhim"
            className="h-10 w-10 rounded-full object-cover"
          />
          <p className="gd-caption font-semibold uppercase tracking-[0.12em] text-brand">
            GhumDhim
          </p>
        </div>

        <div className="mt-gd-5 flex items-center justify-center gap-3">
          <AlertTriangle className="h-8 w-8 text-brand" />
          <h1 className="gd-h2 text-ink">{title}</h1>
        </div>

        <p className="gd-body-sm mt-gd-2 text-muted">
          {title === 'Page not found'
            ? 'That URL does not match any page in GhumDhim. Check the link or head back home.'
            : 'The page could not load correctly. This can happen if a blocker prevents some third-party scripts.'}
        </p>

        <div className="mt-gd-5 flex flex-col gap-2">
          <Button
            type="button"
            variant="primary"
            onClick={() => window.location.reload()}
            className="h-11"
          >
            <RotateCcw className="mr-2 h-4 w-4" />
            Refresh page
          </Button>

          <Button to="/" variant="outline" className="h-11">
            Go to Home
          </Button>
        </div>
      </div>
    </div>
  )
}

ErrorPage.propTypes = {
  title: PropTypes.string,
}

