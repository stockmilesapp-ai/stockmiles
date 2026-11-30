// The retail lifecycle, told along the truck's route on the map.
// `from` is the second of the map animation at which the step starts.
export const tripSteps = [
  {
    name: 'Plan',
    from: 0,
    title: 'Plan the trip, by road or air',
    text: 'Markets, budget and suppliers before you leave.',
  },
  {
    name: 'Buy',
    from: 4.1,
    title: 'Buy at every market',
    text: 'Each supplier, item and price, on your phone.',
  },
  {
    name: 'Cost',
    from: 12.2,
    title: 'Know the real cost',
    text: 'Travel and transport shared across every item.',
  },
  {
    name: 'Price',
    from: 19.6,
    title: 'Set your margin',
    text: 'Selling prices from the true landed cost.',
  },
  {
    name: 'Distribute',
    from: 27.4,
    title: 'Send stock to every store',
    text: 'Split goods between stores and warehouses.',
  },
  {
    name: 'Stock',
    from: 32.9,
    title: 'Always know your stock',
    text: 'By store, rack and shelf, up to date.',
  },
  {
    name: 'Bill',
    from: 38.4,
    title: 'Bill at the counter',
    text: 'A fast POS that works without internet.',
  },
  {
    name: 'Profit',
    from: 44.4,
    title: 'See the profit of every trip',
    text: 'From the wholesale market to the final bill.',
  },
] as const;

// One round of the truck, in seconds. Same as the `dur` inside assets/trip-map-*.svg.
export const TRIP_SECONDS = 50.4;

export function stepAt(seconds: number): number {
  const time = seconds % TRIP_SECONDS;
  return tripSteps.findLastIndex((step) => step.from <= time);
}
