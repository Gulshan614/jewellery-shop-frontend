import { Component, type ReactNode } from 'react'

/** Offers a way back when a page crashes or its code cannot be downloaded, instead of a blank screen. */
export class PageBoundary extends Component<{ children: ReactNode; /** A new value clears the error. */ resetKey?: string }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidUpdate(prev: { resetKey?: string }) {
    if (this.state.failed && prev.resetKey !== this.props.resetKey) this.setState({ failed: false })
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div className="panel mx-auto mt-12 max-w-lg px-6 py-10 text-center" role="alert">
        <h1 className="text-2xl text-brand">This page could not be opened</h1>
        <p className="mt-2 text-sm text-ink-soft">The connection may have dropped, or the app was updated while it was open. Anything already saved is safe.</p>
        <button type="button" className="btn btn-primary mt-6" onClick={() => window.location.reload()}>
          Reload the page
        </button>
      </div>
    )
  }
}
