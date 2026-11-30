import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { stepAt, TRIP_SECONDS, tripSteps } from './tripSteps.ts';

describe('stepAt', () => {
  it.each([
    [0, 'Plan'],
    [4.1, 'Buy'],
    [30, 'Distribute'],
    [50.3, 'Profit'],
    [TRIP_SECONDS, 'Plan'],
    [TRIP_SECONDS * 3 + 20, 'Price'],
  ])('at %s seconds shows %s', (seconds, name) => {
    expect(tripSteps[stepAt(seconds)]?.name).toBe(name);
  });
});

describe.each(['wide', 'tall'])('trip-map-%s.svg', (name) => {
  const svg = readFileSync(new URL(`./assets/trip-map-${name}.svg`, import.meta.url), 'utf8');

  it('drives the truck for TRIP_SECONDS', () => {
    expect(svg).toContain(`<animateMotion dur="${TRIP_SECONDS}s"`);
  });

  it('is safe to put inline: no scripts, no external files, only its own ids', () => {
    expect(svg).not.toMatch(/<script|<foreignObject|\son\w+=|href="(?!#trip-)|url\((?!#trip-)/i);
    expect(svg).not.toMatch(/\sid="(?!trip-)/);
  });
});
