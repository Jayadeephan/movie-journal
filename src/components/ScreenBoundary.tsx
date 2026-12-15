import { Component, type ReactNode } from 'react';

interface Props {
  message: string;
  children: ReactNode;
}

/** Keeps one broken screen (e.g. storage failing mid-query) from blanking the whole app. */
export default class ScreenBoundary extends Component<Props, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <section className="screen empty">
        <p>{this.props.message}</p>
      </section>
    );
  }
}
