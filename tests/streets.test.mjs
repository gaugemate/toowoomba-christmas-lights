import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { routeBearingAt, angleBetween, Guide } from '../src/guide.js';

const names = JSON.parse(readFileSync(new URL('../data/addresses/streets.json', import.meta.url)));
globalThis.fetch = async () => ({ ok: true, json: async () => names });
const { loadStreets, fixStreetName } = await import('../src/services.js');

test('street names: misspelt ones put right, everything else left alone', async () => {
  assert.equal(fixStreetName('Greenwittle Street'), 'Greenwittle Street'); // list not here yet: unchanged
  await loadStreets();
  assert.equal(fixStreetName('Greenwittle Street'), 'Greenwattle Street');
  assert.equal(fixStreetName('Greenwattle Street'), 'Greenwattle Street');
  assert.equal(fixStreetName('Heries Street'), 'Herries Street');
  assert.equal(fixStreetName('New England Highway'), 'New England Highway');
  assert.equal(fixStreetName('Bel Street'), 'Bel Street'); // short names never changed
  assert.equal(fixStreetName('Some Made Up Road'), 'Some Made Up Road');
  assert.equal(fixStreetName('Greenwittle Road'), 'Greenwittle Road'); // a different kind of road
  assert.equal(fixStreetName(''), '');
});

test('which way the route runs, and turning around', () => {
  const line = [[-27.56, 151.95], [-27.559, 151.95], [-27.558, 151.95]]; // heading north
  assert.ok(angleBetween(routeBearingAt(line, [-27.5601, 151.95]), 0) < 1);
  assert.equal(angleBetween(350, 10), 20);
  assert.equal(angleBetween(180, 0), 180);
  const g = new Guide({ steps: [{ type: 'depart', location: line[0] }, { type: 'turn', modifier: 'left', name: 'Bob Street', location: line[2] }, { type: 'arrive', location: [-27.558, 151.949] }], line, dest: [-27.558, 151.949] });
  assert.equal(g.update(line[0], 10, true).speak, null); // quiet while turning around
  assert.match(g.update(line[0], 10).speak, /turn left onto Bob Street/); // still said afterwards
});
