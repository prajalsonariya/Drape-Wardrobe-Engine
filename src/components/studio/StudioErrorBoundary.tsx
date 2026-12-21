"use client";

import React from "react";
import { logger } from "@/core/domain/result";

interface Props {
  children: React.ReactNode;
  fallbackTitle?: string;
}

interface State {
  hasError: boolean;
  message: string;
}

/**
 * Lightweight React Error Boundary wrapping the Studio & WebGL2 stage.
 * Prevents unexpected runtime or GPU errors from white-screening the app.
 */
export class StudioErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, message: "" };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || "Unexpected rendering error",
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    logger.error("StudioErrorBoundary", error.message, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex-1 min-h-[200px] w-full flex flex-col items-center justify-center p-6 text-center bg-[#F4F2EE] text-[#1A1918] gap-3">
          <div className="text-xs font-semibold uppercase tracking-[0.14em]">
            {this.props.fallbackTitle ?? "Display Interrupted"}
          </div>
          <p className="text-xs text-[#6B665E] max-w-xs">
            {this.state.message}
          </p>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false, message: "" })}
            className="px-4 py-2 rounded-full bg-[#1A1918] text-[#F4F2EE] text-xs font-medium"
          >
            Reload View
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
