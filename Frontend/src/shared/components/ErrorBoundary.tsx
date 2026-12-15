import { Component, type ErrorInfo, type ReactNode } from 'react';
import {
  IconCheck,
  IconChevronDown,
  IconChevronLeft,
  IconFileText,
  IconRefresh,
  IconTerminal,
} from './ui/Icons';
import './ErrorBoundary.css';

const AUTO_RETRY_SECONDS = 12;
const AUTO_RETRY_KEY = 'aviora-error-autoretry';

interface Props {
  children: ReactNode;
}

interface State {
  error: Error | null;
  secondsLeft: number | null;
  expanded: boolean;
  copied: boolean;
  retrying: boolean;
}

/**
 * Catches render-time exceptions so a single bad record can never blank the
 * whole app. Renders the "system telemetry interrupt" screen (converted from
 * ErrorBoundary.html) with a visible error message, a collapsible stack trace
 * and recovery actions.
 *
 * Rendered above the store/router (see main.tsx), so it uses plain DOM
 * recovery instead of router hooks: retry reloads the page, "return to
 * dashboard" steps back through history.
 *
 * A 12s auto-retry countdown is armed on every crash but fires at most once
 * per session (guarded via sessionStorage) so a persistent error can never
 * trap the browser in a reload loop.
 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = {
    error: null,
    secondsLeft: null,
    expanded: false,
    copied: false,
    retrying: false,
  };

  private timer: number | null = null;
  private secondsLeft = AUTO_RETRY_SECONDS;

  static getDerivedStateFromError(error: Error): Partial<State> {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    // eslint-disable-next-line no-console
    console.error('[ErrorBoundary]', error, info.componentStack);
    this.startCountdown();
  }

  componentWillUnmount(): void {
    this.clearTimer();
  }

  private clearTimer(): void {
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
  }

  private hasAutoRetried(): boolean {
    try {
      return window.sessionStorage.getItem(AUTO_RETRY_KEY) === '1';
    } catch {
      return false;
    }
  }

  private markAutoRetried(): void {
    try {
      window.sessionStorage.setItem(AUTO_RETRY_KEY, '1');
    } catch {
      /* sessionStorage may be unavailable (private mode) */
    }
  }

  private startCountdown(): void {
    this.clearTimer();
    if (this.hasAutoRetried()) return;
    this.secondsLeft = AUTO_RETRY_SECONDS;
    this.setState({ secondsLeft: this.secondsLeft });
    this.timer = window.setInterval(() => {
      this.secondsLeft -= 1;
      if (this.secondsLeft <= 0) {
        this.clearTimer();
        this.markAutoRetried();
        this.reload();
        return;
      }
      this.setState({ secondsLeft: this.secondsLeft });
    }, 1000);
  }

  private reload = (): void => {
    this.clearTimer();
    this.setState({ retrying: true, secondsLeft: null });
    window.setTimeout(() => window.location.reload(), 900);
  };

  private handleRetry = (): void => {
    this.reload();
  };

  private handleBack = (): void => {
    if (window.history.length > 1) {
      window.history.back();
    } else {
      window.location.assign('/');
    }
  };

  private handleToggle = (): void => {
    this.setState((prev) => ({ expanded: !prev.expanded }));
  };

  private handleCopy = (): void => {
    if (!navigator.clipboard) return;
    void navigator.clipboard.writeText(this.errorText()).then(() => {
      this.setState({ copied: true });
      window.setTimeout(() => this.setState({ copied: false }), 2200);
    });
  };

  private errorText(): string {
    const error = this.state.error;
    if (!error) return 'Unknown error';
    return error.stack ?? String(error.message ?? error);
  }

  render(): ReactNode {
    if (!this.state.error) return this.props.children;

    const { error, secondsLeft, expanded, copied, retrying } = this.state;
    const message = String(error?.message ?? error);
    const counting = secondsLeft !== null && secondsLeft > 0;

    const retryLabel = retrying
      ? 'Re-establishing Handshake...'
      : counting
        ? `Reconnect & Retry Dispatch (${secondsLeft}s)`
        : 'Retry Connection';

    return (
      <div className="eb-root" dir="ltr">
        <div className="eb-atmos" aria-hidden="true">
          <span className="eb-atmos__grid" />
          <span className="eb-atmos__glow eb-atmos__glow--error" />
          <span className="eb-atmos__glow eb-atmos__glow--tertiary" />
        </div>

        <div className="eb-deck">
          <header className="eb-top">
            <div className="eb-top__brand">
              <span className="eb-top__name">AVIORA</span>
              <span className="eb-top__sep">/</span>
              <span className="eb-top__sub">DISPATCH CORE</span>
            </div>
            <div className="eb-top__code">
              <span className="eb-top__ping" />
              <span className="eb-top__code-text">SYSTEM CODE 500</span>
            </div>
          </header>

          <main className="eb-main">
            <p className="eb-badge">Incident Interruption</p>

            <h1 className="eb-number">500</h1>

            <h2 className="eb-heading">Something Went Wrong</h2>

            <p className="eb-sub">
              A temporary disruption in the stream.
              <span className="eb-sub__line">
                Signal re-establishing in background telemetry.
              </span>
            </p>

            <p className="eb-errmsg" role="alert">{message}</p>

            <div className="eb-details">
              <button
                type="button"
                className="eb-details__toggle"
                onClick={this.handleToggle}
                aria-expanded={expanded}
              >
                <IconTerminal className="eb-details__icon" />
                <span>{expanded ? 'Collapse Stack' : 'Expand Stack'}</span>
                <IconChevronDown
                  className={`eb-details__chevron${
                    expanded ? ' eb-details__chevron--open' : ''
                  }`}
                />
              </button>

              {expanded && (
                <div className="eb-details__body">
                  <div className="eb-details__bar">
                    <span className="eb-details__bar-label">Stack Trace</span>
                    <button
                      type="button"
                      className={`eb-details__copy${
                        copied ? ' eb-details__copy--done' : ''
                      }`}
                      onClick={this.handleCopy}
                    >
                      {copied ? (
                        <IconCheck className="eb-details__icon" />
                      ) : (
                        <IconFileText className="eb-details__icon" />
                      )}
                      <span>{copied ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>
                  <pre className="eb-details__code">
                    <code>{this.errorText()}</code>
                  </pre>
                </div>
              )}
            </div>

            <div className="eb-actions">
              <button
                type="button"
                className="eb-btn"
                onClick={this.handleRetry}
                disabled={retrying}
              >
                <IconRefresh
                  className={`eb-btn__icon${retrying ? ' eb-btn__icon--spin' : ''}`}
                />
                <span>{retryLabel}</span>
              </button>
              <button type="button" className="eb-link" onClick={this.handleBack}>
                <IconChevronLeft className="eb-link__icon" />
                <span>Return to Dashboard</span>
              </button>
            </div>
          </main>

          <footer className="eb-foot">
            <div>
              <span>STREAM RESILIENCE PROTOCOL v4.1</span>
            </div>
            <div>
              <button
                type="button"
                className="eb-foot__status"
                onClick={this.handleRetry}
              >
                {counting
                  ? `STATUS: RECONNECT IN ${secondsLeft}s`
                  : 'STATUS: AWAITING HANDSHAKE'}
              </button>
            </div>
          </footer>
        </div>
      </div>
    );
  }
}
