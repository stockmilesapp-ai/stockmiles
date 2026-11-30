import { useEffect, useRef } from 'react';
import tallMap from '@/features/home/assets/trip-map-tall.svg?raw';
import wideMap from '@/features/home/assets/trip-map-wide.svg?raw';
import { stepAt, tripSteps } from '@/features/home/tripSteps.ts';
import { useMediaQuery } from '@/shared/hooks/useMediaQuery.ts';

type TripMapProps = {
  onStepChange: (step: number) => void;
  className?: string;
};

// The animated purchase trip map. It is inline (not <img>) so the page can read
// the map's own clock and show the message that belongs to the truck's position.
export function TripMap({ onStepChange, className = '' }: TripMapProps) {
  const container = useRef<HTMLDivElement>(null);
  const isWide = useMediaQuery('(min-width: 64rem)'); // Tailwind's lg
  const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
  const map = isWide ? wideMap : tallMap;

  useEffect(() => {
    if (reducedMotion) {
      onStepChange(tripSteps.length - 1); // the map stands still, so the message does too
      return;
    }
    const timer = setInterval(() => {
      const svg = container.current?.querySelector('svg');
      if (svg) onStepChange(stepAt(svg.getCurrentTime()));
    }, 200);
    return () => clearInterval(timer);
  }, [onStepChange, reducedMotion]);

  return (
    <div
      ref={container}
      role="img"
      aria-label="Map of a purchase trip: from Anantapur by road to the wholesale markets of Tiruppur, Mumbai, Surat, Ludhiana and Delhi and back, with flights to the same markets, Bangladesh and China"
      className={`pointer-events-none select-none [&>svg]:block [&>svg]:h-auto [&>svg]:w-full lg:[&>svg]:h-full ${className}`}
      // biome-ignore lint/security/noDangerouslySetInnerHtml: our own file from the repo, never user input
      dangerouslySetInnerHTML={{ __html: map }}
    />
  );
}
