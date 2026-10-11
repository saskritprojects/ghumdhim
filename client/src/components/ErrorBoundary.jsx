import { Component } from 'react'
import ErrorPage from '../pages/ErrorPage'
import PropTypes from 'prop-types'

/**
 * Prevents a Google / third-party script failure from blanking the whole app.
 */
export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false, message: '' }
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      message: error?.message || 'Something went wrong',
    }
  }

  componentDidCatch(error) {
    console.error('App error boundary:', error)
  }

  render() {
    if (this.state.hasError) {
      return (
        this.props.fallback || <ErrorPage />
      )
    }

    return this.props.children
  }
}

ErrorBoundary.propTypes = {
  fallback: PropTypes.node,
  children: PropTypes.node,
}
