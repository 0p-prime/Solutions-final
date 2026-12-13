"use client";

import { Component, type ErrorInfo, type ReactNode } from "react";

interface Props {
  children: ReactNode;
  /** Called once if anything in the 3D tree throws (shader, GLB, WebGL init). */
  onError: () => void;
}

/** Error boundary around all 3D: on failure the page falls back to the Static tier. */
export class SceneBoundary extends Component<Props, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(
      "[intro] 3D scene failed, falling back to the static hero",
      error,
      info.componentStack,
    );
    this.props.onError();
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}
