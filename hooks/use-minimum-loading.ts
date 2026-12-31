import { useEffect, useRef, useState } from "react";

export function remainingMinimumLoadingMs(startedAt: number | null, now: number, minimumMs: number) {
  if (startedAt === null) return 0;
  return Math.max(0, minimumMs - Math.max(0, now - startedAt));
}

export function useMinimumLoading(isLoading: boolean, minimumMs = 300) {
  const startedAt = useRef<number | null>(isLoading ? Date.now() : null);
  const [showLoading, setShowLoading] = useState(isLoading);

  useEffect(() => {
    if (isLoading) {
      if (startedAt.current === null) startedAt.current = Date.now();
      setShowLoading(true);
      return;
    }

    const delay = remainingMinimumLoadingMs(startedAt.current, Date.now(), minimumMs);
    if (delay === 0) {
      startedAt.current = null;
      setShowLoading(false);
      return;
    }

    const timer = setTimeout(() => {
      startedAt.current = null;
      setShowLoading(false);
    }, delay);
    return () => clearTimeout(timer);
  }, [isLoading, minimumMs]);

  return showLoading;
}
