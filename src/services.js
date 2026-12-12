// Talks to the free map services. Every call has a fallback, so the app still works (with estimates)
// if a service is slow, down or blocked.
import { CONFIG } from './config.js';
import { estimateMatrix } from './planner.js';

function withTimeout(ms, outer) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms);
  if (outer) outer.addEventListener('abort', () => ctl.abort(), { once: true });
  return { signal: ctl.signal, done: () => clearTimeout(t) };
}

async function getJSON(url, ms = 8000, outer) {
  const { signal, done } = withTimeout(ms, outer);
  try {
    const res = await fetch(url, { signal });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return await res.json();
  } finally { done(); }
}

function placeFromPhoton(f) {
  const p = f.properties || {};
  const [lng, lat] = f.geometry.coordinates;
  const street = [p.housenumber, p.street].filter(Boolean).join(' ');
  const title = (p.name && !p.housenumber ? p.name : street) || p.name || p.locality || p.city || 'Unnamed place';
  const suburb = p.district || p.locality || (p.city !== title ? p.city : '') || '';
  const line2 = [title !== street ? street : '', suburb, p.state === 'Queensland' ? 'QLD' : p.state, p.postcode]
    .filter(Boolean).join(', ');
  const isStreet = p.type === 'street' || p.osm_key === 'highway';
  return { title, line2, suburb, lat, lng, hasNumber: !!p.housenumber, isStreet };
}

// Address search as you type, biased to the town
export async function searchAddress(q, signal) {
  const [w, s, e, n] = CONFIG.searchBox;
  const url = `${CONFIG.photon}/api/?q=${encodeURIComponent(q)}&limit=6&lang=en&lat=${CONFIG.center[0]}&lon=${CONFIG.center[1]}` +
    `&bbox=${w},${s},${e},${n}`;
  const data = await getJSON(url, 6000, signal);
  const seen = new Set();
  return (data.features || []).map(placeFromPhoton).filter(p => {
    const k = p.title + p.line2; if (seen.has(k)) return false; seen.add(k); return true;
  });
}

// Street name for a spot on the map (used for "Use where I am now")
export async function nameOfPlace(lat, lng) {
  try {
    const data = await getJSON(`${CONFIG.photon}/reverse?lat=${lat}&lon=${lng}&lang=en`, 5000);
    if (data.features && data.features.length) return placeFromPhoton(data.features[0]);
  } catch (e) { /* fall through */ }
  return null;
}

const coordList = pts => pts.map(p => `${p.lng.toFixed(5)},${p.lat.toFixed(5)}`).join(';');

// Driving times between every pair of points. Falls back to straight-line estimates.
export async function roadMatrix(points) {
  try {
    const data = await getJSON(`${CONFIG.osrm}/table/v1/driving/${coordList(points)}?annotations=duration,distance`, 12000);
    if (data.code !== 'Ok' || !data.durations) throw new Error(data.code || 'no table');
    const n = points.length;
    if (data.durations.length !== n || data.durations.some(r => r.length !== n)) throw new Error('table size mismatch');
    const est = estimateMatrix(points);
    // Any pair the road service couldn't join (e.g. a point off the road network) uses the estimate
    const fix = (m, e) => m.map((row, i) => row.map((v, j) => (v == null ? e[i][j] : v)));
    return { durations: fix(data.durations, est.durations), distances: fix(data.distances || est.distances, est.distances), estimated: false };
  } catch (e) {
    console.warn('Road times unavailable, using estimates', e);
    return estimateMatrix(points);
  }
}

// The line to draw along the roads, as [lat, lng] pairs. Falls back to straight lines between stops.
export async function roadLine(points) {
  try {
    const data = await getJSON(`${CONFIG.osrm}/route/v1/driving/${coordList(points)}?overview=full&geometries=geojson`, 12000);
    if (data.code !== 'Ok') throw new Error(data.code);
    return { line: data.routes[0].geometry.coordinates.map(([lng, lat]) => [lat, lng]), estimated: false };
  } catch (e) {
    return { line: points.map(p => [p.lat, p.lng]), estimated: true };
  }
}

// ---------- Street names spelt the official way ----------
// The road service's map sometimes has a street name a letter or two out ("Greenwittle Street" for Greenwattle
// Street). The official list of Toowoomba region street names (G-NAF, built by tools/build-addresses.py) is
// fetched once at the start of a drive; directions never wait for it. Until it's here, names are left as they are.
let streetList = null, streetsAsked = null;
const fixedNames = new Map();
export function loadStreets() {
  if (!streetsAsked) {
    streetsAsked = fetch('data/addresses/streets.json').then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(names => {
        const exact = new Set(), bySuffix = new Map();
        for (const n of names) {
          const lower = n.toLowerCase(), cut = lower.lastIndexOf(' ');
          exact.add(lower);
          if (cut < 1) continue;
          const suffix = lower.slice(cut + 1);
          if (!bySuffix.has(suffix)) bySuffix.set(suffix, []);
          bySuffix.get(suffix).push([lower.slice(0, cut), n]);
        }
        streetList = { exact, bySuffix };
      })
      .catch(e => { streetsAsked = null; console.warn('No street list', e); });
  }
  return streetsAsked;
}
function editDistance(a, b, most) {
  if (Math.abs(a.length - b.length) > most) return most + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let low = i;
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (cur[j] < low) low = cur[j];
    }
    if (low > most) return most + 1;
    prev = cur;
  }
  return prev[b.length];
}
// "Greenwittle Street" → "Greenwattle Street". Only the same kind of road (Street, Road…), only a letter or two out
// (one for names of 5 to 8 letters, two from 9; short names are never changed), and only when exactly one
// official street is that close. Anything else is left exactly as it was.
export function fixStreetName(name) {
  if (!streetList || !name) return name;
  const lower = name.toLowerCase().trim();
  if (streetList.exact.has(lower)) return name;
  if (fixedNames.has(lower)) return fixedNames.get(lower) || name;
  let found = null;
  const cut = lower.lastIndexOf(' ');
  if (cut > 0) {
    const base = lower.slice(0, cut), most = base.length >= 9 ? 2 : base.length >= 5 ? 1 : 0;
    let bestD = most + 1, ties = 0;
    if (most) for (const [b, real] of streetList.bySuffix.get(lower.slice(cut + 1)) || []) {
      const d = editDistance(base, b, most);
      if (d < bestD) { bestD = d; found = real; ties = 1; } else if (d === bestD) ties++;
    }
    if (ties !== 1) found = null;
  }
  fixedNames.set(lower, found);
  return found || name;
}

// Opening the phone's own maps app for turn-by-turn directions
// Turn-by-turn steps from where you are to one display. Returns null if the road service doesn't answer.
export async function roadSteps(from, to) {
  try {
    const data = await getJSON(`${CONFIG.osrm}/route/v1/driving/${coordList([from, to])}?overview=full&geometries=geojson&steps=true`, 10000);
    if (data.code !== 'Ok' || !data.routes.length) throw new Error(data.code);
    const r = data.routes[0];
    // The street list is fetched alongside; if it's still on its way, give it a moment (never more than 1.5 s)
    if (!streetList) await Promise.race([loadStreets(), new Promise(ok => setTimeout(ok, 1500))]);
    const steps = r.legs[0].steps.map(s => ({
      type: s.maneuver.type, modifier: s.maneuver.modifier, exit: s.maneuver.exit, name: fixStreetName(s.name || ''),
      location: [s.maneuver.location[1], s.maneuver.location[0]]
    }));
    if (steps.length < 2) throw new Error('no turns'); // never seen, but the guide needs at least a start and an end
    return { steps, line: r.geometry.coordinates.map(([lng, lat]) => [lat, lng]), metres: r.distance, seconds: r.duration };
  } catch (e) {
    console.warn('No turn-by-turn steps', e);
    return null;
  }
}

// A real street address (with a house number) is what Google shows on arrival, so use it when there is one;
// otherwise the exact map position
const destText = to => (/^\d+[a-z]?\s/i.test(to.address || '') ? `${to.address}, ${to.suburb ? to.suburb + ' ' : ''}QLD` : `${to.lat},${to.lng}`);

// dir_action=navigate starts the spoken turn-by-turn straight away instead of showing a route preview first
export function navigateUrl(to) {
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destText(to))}&travelmode=driving&dir_action=navigate`;
}

// iPhones without the Google Maps app get Apple Maps, which also talks you there turn by turn
export function appleMapsUrl(to) {
  return `https://maps.apple.com/?daddr=${to.lat},${to.lng}&dirflg=d`;
}
// Waze: drive to the map position
export function wazeUrl(to) {
  return `https://waze.com/ul?ll=${to.lat},${to.lng}&navigate=yes`;
}
export const isAndroid = () => /Android/i.test(navigator.userAgent);
export const isIPhone = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

// Google Maps takes only a few stops per link on a phone, so long drives are split into legs of 4 stops
// end: where the drive finishes (the start itself, a place they chose, or nothing for "anywhere")
export function googleLegs(start, stops, end) {
  const pts = stops.map(s => s.display);
  const legs = [];
  let from = start, i = 0;
  while (i < pts.length) {
    const chunk = pts.slice(i, i + 4);
    const dest = chunk[chunk.length - 1];
    const via = chunk.slice(0, -1).map(p => `${p.lat},${p.lng}`).join('|');
    legs.push({
      label: chunk.length === 1 ? `Stop ${i + 1}` : `Stops ${i + 1}–${i + chunk.length}`,
      url: `https://www.google.com/maps/dir/?api=1&origin=${from.lat},${from.lng}&destination=${dest.lat},${dest.lng}` +
        (via ? `&waypoints=${encodeURIComponent(via)}` : '') + '&travelmode=driving'
    });
    from = dest; i += 4;
  }
  if (end && pts.length) {
    legs.push({ label: end === start ? 'Back to start' : 'To the finish', url: `https://www.google.com/maps/dir/?api=1&origin=${from.lat},${from.lng}&destination=${end.lat},${end.lng}&travelmode=driving` });
  }
  return legs;
}
