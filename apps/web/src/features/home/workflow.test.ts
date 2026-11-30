import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { workflow } from './workflow.ts';

it('workflow-poster.svg draws every step', () => {
  const svg = readFileSync(new URL('./assets/workflow-poster.svg', import.meta.url), 'utf8');
  const missing = workflow
    .flatMap(({ steps }) => steps)
    .filter(({ title }) => !svg.includes(`>${title}<`));
  expect(missing).toEqual([]);
});
