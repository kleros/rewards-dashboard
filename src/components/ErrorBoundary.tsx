import { Component, ReactNode } from "react";

import ErrorState from "./ErrorState";

// Catches a page that can't be shown. The usual cause is a tab left open during
// a deploy: the page's file has a new name, and reloading finds it.
export default class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <ErrorState
        title="This page didn't open"
        message="The site may have been updated since you opened it. Reloading usually fixes it."
        action="Reload"
        onRetry={() => window.location.reload()}
      />
    );
  }
}
