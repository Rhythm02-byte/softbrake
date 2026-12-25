"use client";

import { useEffect, useRef } from "react";

/**
 * A line that grows with the sound, so the rider can see the app hears them.
 * `getLevel` returns the loudness from 0 to 1; pass a stable function.
 */
export function LevelLine({ getLevel }: { getLevel: () => number }) {
  const line = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let frame = 0;
    let shown = 0;
    const draw = () => {
      // Speech averages well below 1, so the square root makes normal talking visible.
      const level = Math.sqrt(Math.min(1, Math.max(0, getLevel() || 0)));
      // Up quickly, down slowly: it follows words without flickering.
      shown += (level - shown) * (level > shown ? 0.5 : 0.12);
      if (line.current) line.current.style.transform = `scaleX(${0.03 + 0.97 * shown})`;
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [getLevel]);

  // Decoration for the words above it, so it is hidden from screen readers and with reduced motion.
  return (
    <div aria-hidden className="h-1 w-full bg-line motion-reduce:hidden">
      <div ref={line} className="h-full origin-left scale-x-[0.03] bg-accent" />
    </div>
  );
}
