// Run with: npm test   (needs Node 20 or newer; nothing to install)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planRoutes, estimateMatrix, shortlist, viewMinutes, haversineKm, tourMinutes, MUSIC_VIEW_MIN, radioStation } from '../src/planner.js';
import { SAMPLE_DISPLAYS } from '../src/sample-displays.js';

const START = { lat: -27.5606, lng: 151.9539 }; // Toowoomba city centre

function plan(budgetMin, displays = SAMPLE_DISPLAYS, returnToStart = true) {
  const list = shortlist(START, displays, budgetMin);
  const matrix = estimateMatrix([START, ...list]);
  return { list, matrix, routes: planRoutes({ displays: list, matrix, budgetMin, returnToStart }) };
}

// Total time worked out from scratch, to check the planner's own sums
function recount(route, matrix, returnToStart) {
  const D = matrix.durations.map(r => r.map(s => (s * route.slow) / 60));
  let t = 0, prev = 0;
  for (const s of route.stops) { t += D[prev][s.index + 1] + viewMinutes(s.display); prev = s.index + 1; }
  if (returnToStart) t += D[prev][0];
  return t;
}

test('distances are sensible', () => {
  assert.equal(haversineKm(START, START), 0);
  const highfields = { lat: -27.46, lng: 151.952 };
  const km = haversineKm(START, highfields);
  assert.ok(km > 10 && km < 12, `city to Highfields was ${km} km`);
});

test('every drive fits in the time given', () => {
  for (const budget of [20, 45, 60, 90, 120]) {
    const { routes, matrix } = plan(budget);
    assert.ok(routes.length >= 1, `no drives for ${budget} min`);
    for (const r of routes) {
      assert.ok(r.totalMin <= budget + 1e-6, `${r.title} took ${r.totalMin} of ${budget} min`);
      assert.ok(Math.abs(recount(r, matrix, true) - r.totalMin) < 1e-6, `${r.title} sums don't add up`);
    }
  }
});

test('no display is visited twice in one drive', () => {
  for (const r of plan(90).routes) {
    const ids = r.stops.map(s => s.display.id);
    assert.equal(new Set(ids).size, ids.length);
  }
});

test('more time means at least as many displays', () => {
  const most = b => plan(b).routes.find(r => r.key === 'most')?.count ?? 0;
  assert.ok(most(90) >= most(45));
  assert.ok(most(45) >= most(20));
});

test('"Biggest and best" favours big displays', () => {
  const { routes } = plan(60);
  const most = routes.find(r => r.key === 'most');
  const best = routes.find(r => r.key === 'best');
  if (!most || !best) return; // too alike to show both: nothing to compare
  const avg = r => r.stops.reduce((a, s) => a + s.display.size, 0) / r.count;
  assert.ok(avg(best) >= avg(most), `best avg ${avg(best)} < most avg ${avg(most)}`);
});

test('drives offered are genuinely different from each other', () => {
  const { routes } = plan(90);
  for (let i = 0; i < routes.length; i++) for (let j = i + 1; j < routes.length; j++) {
    const a = new Set(routes[i].order), b = routes[j].order;
    const common = b.filter(x => a.has(x)).length;
    assert.ok(common / Math.min(a.size, b.length) < 0.75, `${routes[i].title} and ${routes[j].title} overlap too much`);
  }
});

test('one-way drives skip the trip home', () => {
  const { routes } = plan(60, SAMPLE_DISPLAYS, false);
  for (const r of routes) assert.equal(r.backMin, 0);
});

test('the same request always gives the same drives', () => {
  const a = plan(60).routes.map(r => r.order.join());
  const b = plan(60).routes.map(r => r.order.join());
  assert.deepEqual(a, b);
});

test('handles no displays, and too little time', () => {
  assert.deepEqual(planRoutes({ displays: [], matrix: { durations: [[0]], distances: [[0]] }, budgetMin: 60 }), []);
  assert.deepEqual(plan(1).routes, []);
});

test('walk-through displays get extra time', () => {
  assert.equal(viewMinutes({ size: 2, viewing: 'walk' }), viewMinutes({ size: 2, viewing: 'drive' }) + 5);
});

test('shortlist leaves out displays too far to reach', () => {
  const list = shortlist(START, SAMPLE_DISPLAYS, 15);
  assert.ok(!list.some(d => d.suburb === 'Highfields' || d.suburb === 'Westbrook'));
  assert.ok(list.length > 0);
});

test('displays with lights to music get 15 minutes', () => {
  assert.equal(MUSIC_VIEW_MIN, 15);
  assert.equal(viewMinutes({ size: 1, features: ['music'] }), 15);
  assert.equal(viewMinutes({ size: 4, features: ['music'], viewing: 'walk' }), 15);
  assert.equal(viewMinutes({ size: 1, features: ['synced'] }), 15, 'lights to music');
  assert.ok(viewMinutes({ size: 1, features: ['radio'] }) < 15, 'radio alone is not a music stop');
  assert.ok(viewMinutes({ size: 1, features: [] }) < 15);
});

test('time to see every display in a suburb', () => {
  const range = SAMPLE_DISPLAYS.filter(d => d.suburb === 'Rangeville');
  const view = range.reduce((a, d) => a + viewMinutes(d), 0);
  const noStart = tourMinutes({ displays: range });
  assert.ok(noStart.minutes > view && noStart.minutes < view + 30, `Rangeville took ${noStart.minutes} min`);
  const fromCity = tourMinutes({ start: START, displays: range, returnToStart: true });
  const oneWay = tourMinutes({ start: START, displays: range, returnToStart: false });
  assert.ok(fromCity.minutes > oneWay.minutes && oneWay.minutes > noStart.minutes - 1e-6);
  assert.equal(tourMinutes({ displays: [] }).minutes, 0);
  // A planned drive given that much time should fit them all in
  const matrix = estimateMatrix([START, ...range]);
  const most = planRoutes({ displays: range, matrix, budgetMin: Math.ceil(fromCity.minutes) + 1, returnToStart: true })[0];
  assert.equal(most.count, range.length);
});

test('reads the radio station from the notes', () => {
  assert.equal(radioStation('Tune to 87.6 FM for the music'), '87.6 FM');
  assert.equal(radioStation('tune to 88fm'), '88 FM');
  assert.equal(radioStation('Radio 99.1 - Santa Saturdays'), '99.1 FM');
  assert.equal(radioStation('104.5 MHz'), '104.5 FM');
  assert.equal(radioStation('1026 AM'), '1026 AM');
  assert.equal(radioStation('Santa visits at 7.30'), '');
  assert.equal(radioStation(''), '');
});

test('finishing somewhere else: the last drive goes there, and it all still fits', () => {
  const HOME = { lat: -27.46, lng: 151.952 }; // Highfields, well north of the start
  const budgetMin = 120;
  const list = shortlist(START, SAMPLE_DISPLAYS, budgetMin, 70, HOME);
  const matrix = estimateMatrix([START, ...list, HOME]);
  const routes = planRoutes({ displays: list, matrix, budgetMin, returnToStart: false, endAtLast: true });
  assert.ok(routes.length > 0);
  const D = matrix.durations.map(r => r.map(s => (s * routes[0].slow) / 60));
  for (const r of routes) {
    assert.ok(r.totalMin <= budgetMin + 0.01, `${r.title} took ${r.totalMin}`);
    const last = r.stops[r.stops.length - 1].index + 1;
    assert.ok(Math.abs(r.backMin - D[last][list.length + 1]) < 1e-9, 'last leg is to the finish place');
  }
  const t = tourMinutes({ start: START, displays: list.slice(0, 5), returnToStart: false, end: HOME });
  const oneWay = tourMinutes({ start: START, displays: list.slice(0, 5), returnToStart: false });
  assert.ok(t.minutes > oneWay.minutes, 'the drive to the finish is counted');
});
