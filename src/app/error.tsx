"use client";

import React, { useEffect } from "react";
import { logger } from "@/core/domain/result";

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    logger.error("AppError", error.message, error.digest);
  }, [error]);

  return (
    <div className="h-dvh w-full flex flex-col items-center justify-center p-6 text-center bg-[#F4F2EE] text-[#1A1918] gap-3">
      <div className="text-xs font-semibold uppercase tracking-[0.18em]">
        Something went wrong
      </div>
      <p className="text-xs text-[#6B665E] max-w-sm">
        Your local wardrobe data is safely preserved. Try reloading the view.
      </p>
      <button
        type="button"
        onClick={reset}
        className="px-4 py-2 rounded-full bg-[#1A1918] text-[#F4F2EE] text-xs font-medium"
      >
        Try Again
      </button>
    </div>
  );
}
