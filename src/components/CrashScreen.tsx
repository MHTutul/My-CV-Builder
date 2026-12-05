import { Component, type ErrorInfo, type ReactNode } from 'react';

/**
 * If a screen breaks, show what happened and what to do instead of a blank page. Saved work is
 * not affected: CVs are written to storage as they are edited.
 */
export class CrashScreen extends Component<
  { children: ReactNode },
  { error: Error | null; copied: boolean }
> {
  state = { error: null as Error | null, copied: false };

  static getDerivedStateFromError(error: Error) {
    return { error, copied: false };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('CV Builder stopped on this screen:', error, info.componentStack);
  }

  render() {
    const { error, copied } = this.state;
    if (!error) return this.props.children;
    const details = `${error.name}: ${error.message}\n${(error.stack || '').split('\n').slice(1, 6).join('\n')}`;
    return (
      <div className="startup-screen access-screen" role="alert">
        <div className="panel-card">
          <h1>Something went wrong on this screen</h1>
          <p>
            Your CVs are safe: everything you typed before this happened is already saved on this computer.
            Press <b>Reload</b> to continue where you were.
          </p>
          <p className="mini-help">
            If it happens again, note what you clicked just before, press <b>Copy error details</b> and send
            both to the person who gave you CV Builder.
          </p>
          <div className="tool-button-row">
            <button className="button button-primary" onClick={() => window.location.reload()}>
              Reload
            </button>
            <button
              className="button button-light"
              onClick={() =>
                void navigator.clipboard
                  ?.writeText(details)
                  .then(() => this.setState({ copied: true }))
                  .catch(() => undefined)
              }
            >
              {copied ? 'Copied' : 'Copy error details'}
            </button>
          </div>
        </div>
      </div>
    );
  }
}
