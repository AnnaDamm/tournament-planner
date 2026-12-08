import { Component, type ErrorInfo, type ReactNode } from 'react'
import { RecoveryScreen, type RecoveryProps } from './RecoveryScreen'

/** Pages without a tournament pass their own `fallback` instead of the recovery screen. */
type Recovery = (RecoveryProps & { fallback?: undefined }) | { fallback: ReactNode }

type Props = Recovery & {
  /** The boundary recovers when this changes, for example after navigating to another page. */
  resetKey: string
  children: ReactNode
}

type State = { failed: boolean; resetKey: string }

export class CatchingBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props)
    this.state = { failed: false, resetKey: props.resetKey }
  }

  static getDerivedStateFromError(): Partial<State> {
    return { failed: true }
  }

  static getDerivedStateFromProps(props: Props, state: State): State | null {
    return props.resetKey === state.resetKey ? null : { failed: false, resetKey: props.resetKey }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    // Never hide errors: they stay visible in the console for debugging and bug reports.
    console.error('The page crashed:', error, info.componentStack)
  }

  render() {
    if (!this.state.failed) {
      return this.props.children
    }
    if (!('canOpenLibrary' in this.props)) {
      return this.props.fallback
    }
    return (
      <RecoveryScreen canOpenLibrary={this.props.canOpenLibrary} onExport={this.props.onExport} />
    )
  }
}
