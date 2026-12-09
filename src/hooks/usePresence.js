import { useEffect, useState } from "react";

export function usePresence(isOpen, exitDuration = 160) {
  const [isPresent, setIsPresent] = useState(isOpen);

  useEffect(() => {
    if (isOpen === isPresent) return undefined;

    if (isOpen) {
      const frame = window.requestAnimationFrame(() => setIsPresent(true));
      return () => window.cancelAnimationFrame(frame);
    }

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const timer = window.setTimeout(
      () => setIsPresent(false),
      reducedMotion ? 0 : exitDuration,
    );
    return () => window.clearTimeout(timer);
  }, [isOpen, isPresent, exitDuration]);

  return isPresent;
}
