type Step = { title: string; text: string };
type Phase = { name: string; steps: readonly [Step, Step, Step, Step] };

// What StockMiles does end to end: one purchase trip, followed to the last sale.
// assets/workflow-poster.svg draws the same steps.
export const workflow: readonly [Phase, Phase, Phase] = [
  {
    name: 'Buy',
    steps: [
      { title: 'Plan the trip', text: 'Markets, budget, suppliers' },
      { title: 'Buy at markets', text: 'Supplier, items, bill' },
      { title: 'Add trip costs', text: 'Travel, stay, transport' },
      { title: 'Know landed cost', text: 'True cost of each item' },
    ],
  },
  {
    name: 'Stock',
    steps: [
      { title: 'Receive and count', text: 'Match goods with bills' },
      { title: 'Price and label', text: 'Your margin, barcode' },
      { title: 'Send to stores', text: 'Dispatch, transit, receive' },
      { title: 'Place on racks', text: 'Floor, rack, shelf' },
    ],
  },
  {
    name: 'Sell',
    steps: [
      { title: 'Bill at the counter', text: 'POS works offline' },
      { title: 'Handle returns', text: 'Stock corrects itself' },
      { title: 'See stock left', text: 'Every store, one count' },
      { title: 'Profit per trip', text: 'What sold, what earned' },
    ],
  },
];
