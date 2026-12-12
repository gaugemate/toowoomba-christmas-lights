// Toowoomba Christmas Lights app: Plan a drive, All lights, Add my lights, and Approvals (#admin, not on the menu).
import { CONFIG } from './config.js';
import { SIZES, planRoutes, shortlist, tourMinutes, hasMusic, MUSIC_VIEW_MIN, radioStation, parseHours, clockText, clockMinutes, nightMinutes, LAST_CALL } from './planner.js';
import * as svc from './services.js';
import { searchGnaf, nearestAddress } from './gnaf.js';
import { openStore, cleanEntry, newSeasonYear, THUMB_MAX, THUMB_SMALL, PHOTO_MAX, offTonight, normLink, linkShort, LINK_TITLE_MAX } from './store.js';

// The owner's name note (Add my lights wizard, and the one-off question for people who added lights before names)
const NAME_NOTE = 'This is a security feature only, and your name will <b>NEVER</b> be displayed publicly.';
const nameFields = (first = '', last = '') => `
  <div class="field"><label for="ownFirst">First name</label><input id="ownFirst" class="big" type="text" maxlength="40" autocomplete="given-name" autocapitalize="words" autocorrect="off" spellcheck="false" value="${esc(first)}"></div>
  <div class="field"><label for="ownLast">Last name</label><input id="ownLast" class="big" type="text" maxlength="40" autocomplete="family-name" autocapitalize="words" autocorrect="off" spellcheck="false" value="${esc(last)}"></div>`;
// Same address? ("8 Tinsel Ct" from the list always matches itself; ignore capitals, spaces and punctuation)
const addrKey = v => String(v || '').toLowerCase().replace(/[^a-z0-9]/g, '');
const sameAddress = (d, place) => addrKey(d.address) === addrKey(place.title)
  && (!d.suburb || !place.suburb || addrKey(d.suburb) === addrKey(place.suburb));
import { Guide, fmtDist, metres, bearingWords, bearingDeg, routeBearingAt, angleBetween } from './guide.js';
import { APP_VERSION } from './version.js';

const L = window.L;
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const ICON = {
  pin: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 12 6a2.5 2.5 0 0 1 0 5.5z"/></svg>',
  locate: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2.5" fill="currentColor"/><path d="M12 1.5v3M12 19.5v3M1.5 12h3M19.5 12h3"/></svg>',
  nav: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M21 3 3 10.5l7.2 2.3L12.5 20z"/></svg>',
  star: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="m12 2.5 2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9z"/></svg>',
  // Line icons for the card headings and buttons (same style as the bottom menu)
  pinLine: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>',
  map: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 4 3 6.5v13L9 17l6 2.5 6-2.5V4l-6 2.5z"/><path d="M9 4v13M15 6.5v13"/></svg>',
  clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
  search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg>',
  route: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="6" cy="19" r="2.5"/><circle cx="18" cy="5" r="2.5"/><path d="M8.5 19H15a3.5 3.5 0 0 0 0-7H9a3.5 3.5 0 0 1 0-7h6.5"/></svg>',
  arrow: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
  printer: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9V3h12v6"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M6 14h12v7H6z"/></svg>',
  moon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/></svg>',
  tick: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>',
  camera: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.5" r="3.6"/></svg>',
  picture: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-9 9"/></svg>',
  link: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/></svg>',
};
// ---------- "Open maps": Google Maps, Apple Maps or Waze, asked the first time and remembered on this phone ----------
const MAPS_KEY = 'tcl.mapsApp';
const MAPS = {
  google: { name: 'Google Maps', url: to => svc.navigateUrl(to),
    icon: '<span class="mi" style="background:#e8f0fe"><svg viewBox="0 0 24 24" width="30" height="30" aria-hidden="true"><path d="M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13a7 7 0 0 0-7-7z" fill="#ea4335"/><circle cx="12" cy="9" r="2.6" fill="#fff"/></svg></span>' },
  apple: { name: 'Apple Maps', url: to => svc.appleMapsUrl(to),
    icon: '<span class="mi" style="background:#eef3f7"><svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="#2f7cf6"/><path d="M16.5 7.5 10.7 10.7 7.5 16.5l5.8-3.2z" fill="#fff"/></svg></span>' },
  waze: { name: 'Waze', url: to => svc.wazeUrl(to),
    icon: '<span class="mi" style="background:#e6f7fc"><svg viewBox="0 0 24 24" width="30" height="30" aria-hidden="true"><path d="M12 4c4.4 0 8 3 8 7s-3.6 7-8 7c-1 0-2-.2-2.9-.5L6 19l.8-3A6.8 6.8 0 0 1 4 11c0-4 3.6-7 8-7z" fill="#33ccff"/><circle cx="9.5" cy="10.5" r="1.1" fill="#16323f"/><circle cx="14.5" cy="10.5" r="1.1" fill="#16323f"/><path d="M9.5 13.3c1.4 1.2 3.6 1.2 5 0" stroke="#16323f" stroke-width="1.3" fill="none" stroke-linecap="round"/></svg></span>' }
};
// Android phones don't have Apple Maps
const mapsChoices = () => Object.keys(MAPS).filter(k => k !== 'apple' || !svc.isAndroid());
function mapsApp() {
  let k = '';
  try { k = localStorage.getItem(MAPS_KEY) || ''; } catch (e) { /* private mode: ask each time */ }
  return mapsChoices().includes(k) ? k : '';
}
const mapsTarget = d => ({ address: d.address || '', suburb: d.suburb || '', lat: d.lat, lng: d.lng });
// The button: a normal link to their map once they've chosen; the first tap asks which map
function mapsButton(d, cls = 'btn go wide', label = `${ICON.nav}Open maps`) {
  const t = mapsTarget(d), k = mapsApp() || 'google';
  return `<a class="${cls} mapsbtn" href="${esc(MAPS[k].url(t))}" target="_blank" rel="noopener" data-maps="${esc(JSON.stringify(t))}">${label}</a>`;
}
const mapsNoteInner = () => (mapsApp() ? `Opens in ${MAPS[mapsApp()].name} · <button type="button" class="mapschange">Change</button>` : '');
const mapsNote = () => `<p class="mapsnote">${mapsNoteInner()}</p>`;
// After choosing: every Open maps button on the screen now goes to that map
function refreshMaps() {
  const k = mapsApp() || 'google';
  $$('a.mapsbtn').forEach(a => { try { a.href = MAPS[k].url(JSON.parse(a.dataset.maps)); } catch (e) { /* leave it */ } });
  $$('.mapsnote').forEach(p => { p.innerHTML = mapsNoteInner(); });
}
function closeMapsChoice() { const o = $('#mapsChoice'); if (o) o.remove(); }
function chooseMaps(onPick) {
  closeMapsChoice();
  const o = document.createElement('div');
  o.id = 'mapsChoice'; o.className = 'mapchoice'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true'); o.setAttribute('aria-label', 'Which map would you like to use?');
  o.innerHTML = `<div class="box"><h2>Which map would you like to use?</h2><p>We'll remember your choice for next time.</p>
    ${mapsChoices().map(k => `<button type="button" class="mapopt" data-app="${k}">${MAPS[k].icon}${MAPS[k].name}<span class="chev" aria-hidden="true">›</span></button>`).join('')}
    <button type="button" class="cancel">Cancel</button></div>`;
  document.body.append(o);
  o.onclick = e => {
    if (e.target === o || e.target.closest('.cancel')) { o.remove(); return; }
    const b = e.target.closest('[data-app]');
    if (!b) return;
    try { localStorage.setItem(MAPS_KEY, b.dataset.app); } catch (x) { /* private mode */ }
    o.remove(); refreshMaps();
    if (onPick) onPick(b.dataset.app);
  };
}
// One listener for every Open maps button and Change link, wherever they are (cards, full view, the drive)
document.addEventListener('click', e => {
  if (e.target.closest('.mapschange')) { e.preventDefault(); chooseMaps(); return; }
  const a = e.target.closest('a.mapsbtn');
  if (!a) return;
  let t; try { t = JSON.parse(a.dataset.maps); } catch (x) { return; }
  const open = () => { if (mapsApp()) window.open(MAPS[mapsApp()].url(t), '_blank', 'noopener'); else chooseMaps(k => { window.open(MAPS[k].url(t), '_blank', 'noopener'); }); };
  // During a guided drive, a maps app only goes to this one stop: say so, and offer to stay
  if (a.closest('.view.drive') && document.querySelector('#guideFrame')) {
    e.preventDefault();
    const name = mapsApp() ? MAPS[mapsApp()].name : 'Another maps app';
    popup(`<h2 style="margin:0">Leave the guided drive?</h2><p style="margin:0">${esc(name)} only goes to this stop. We guide you to <b>every</b> display.</p>`,
      [{ id: 'stay', text: 'Stay in the app', cls: 'go' }, { id: 'leave', text: mapsApp() ? `Use ${esc(name)}` : 'Use a maps app' }],
      id => { if (id === 'leave') open(); }); // opened straight from a tap, so phones allow it
    return;
  }
  if (mapsApp()) return; // already chosen: the link simply opens their map
  e.preventDefault();
  open();
}, true);

// ---------- "Add to your home screen": the app works best from there (guiding the drive, keeping its sign-in) ----------
// A full-screen guide the first time the app is opened in a browser on a phone. "Not now" = not again for 3 days.
const NUDGE_KEY = 'tcl.homeNudge', NUDGE_DAYS = 3;
const HG_ICON = {
  share: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12M7 8l5-5 5 5"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg>',
  plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8.5v7M8.5 12h7"/></svg>',
  arrow: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v15M6 13l6 6 6-6"/></svg>'
};
let installEvent = null; // Android Chrome's own "install" offer, when it makes one
window.addEventListener('beforeinstallprompt', e => {
  e.preventDefault(); installEvent = e;
  if ($('#homeGuide[data-kind="android"]')) showHomeGuide(); // the offer came after the guide opened: swap the steps for one button
});
window.addEventListener('appinstalled', () => { installEvent = null; closeHomeGuide(); });
const onHomeScreen = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const inSocialApp = () => /FBAN|FBAV|FB_IAB|FBIOS|Instagram|Messenger/i.test(navigator.userAgent);
const iPhoneOtherBrowser = () => /CriOS|FxiOS|EdgiOS/i.test(navigator.userAgent); // Chrome, Firefox or Edge on an iPhone: Share is at the top
function closeHomeGuide() { $('#homeGuide')?.remove(); }
function showHomeGuide() {
  const later = () => { try { localStorage.setItem(NUDGE_KEY, String(Date.now())); } catch (e) { /* private mode */ } };
  const iphone = svc.isIPhone();
  const step = (tile, text) => `<li><span class="hgt">${tile}</span><span>${text}</span></li>`;
  const head = '<h2>Add the app to your home screen</h2><p class="hgsub">Works best there. Takes 10 seconds.</p>';
  let kind, body, go = null, arrow = false;
  if (inSocialApp() && iphone) {
    kind = 'social'; body = '<h2>Open in Safari first</h2><p class="hgsub">Facebook can’t run the app properly.</p>'
      + `<ol>${step('⋯', 'Tap <b>⋯</b> at the top right')}${step(HG_ICON.share, 'Tap <b>Open in browser</b>')}</ol>`;
  } else if (inSocialApp()) {
    kind = 'social'; body = '<h2>Open in Chrome first</h2><p class="hgsub">Facebook can’t run the app properly.</p>';
    go = { text: 'Open in Chrome', act: () => { location.href = `intent://${location.host}${location.pathname}#Intent;scheme=https;package=com.android.chrome;end`; } };
  } else if (iphone && iPhoneOtherBrowser()) {
    kind = 'iphone'; body = head + `<ol>${step(HG_ICON.share, 'Tap <b>Share</b> in the address bar')}${step(HG_ICON.plus, 'Tap <b>Add to Home Screen</b>')}${step('Add', 'Tap <b>Add</b>')}</ol>`;
  } else if (iphone) {
    kind = 'iphone'; arrow = true;
    body = head + `<ol>${step('⋯', 'Tap <b>⋯</b> at the bottom, then <b>Share</b>')}${step(HG_ICON.plus, 'Tap <b>Add to Home Screen</b><small>Scroll down if you can’t see it</small>')}${step('Add', 'Tap <b>Add</b>')}</ol>`;
  } else if (installEvent) {
    kind = 'install'; body = head;
    go = { text: 'Install the app', act: () => { const ev = installEvent; installEvent = null; ev.prompt(); } };
  } else {
    kind = 'android'; body = head + `<ol>${step('⋮', 'Tap <b>⋮</b> at the top right')}${step(HG_ICON.plus, 'Tap <b>Add to Home screen</b>')}${step('OK', 'Tap <b>Install</b>')}</ol>`;
  }
  closeHomeGuide();
  const o = document.createElement('div');
  o.id = 'homeGuide'; o.dataset.kind = kind; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true'); o.setAttribute('aria-label', 'Add the app to your home screen');
  o.innerHTML = `<div class="hgcard"><img class="hgicon" src="icons/icon-192.png" alt="">${body}
    ${go ? '<button class="btn go wide" type="button" data-hg="go">' + esc(go.text) + '</button>' : ''}
    <button class="hglater" type="button" data-hg="later">Not now</button></div>${arrow ? `<div class="hgarrow">${HG_ICON.arrow}</div>` : ''}`;
  o.addEventListener('click', e => {
    const b = e.target.closest('[data-hg]'); if (!b) return;
    later(); closeHomeGuide();
    if (b.dataset.hg === 'go' && go) go.act();
  });
  document.body.append(o);
  $('[data-hg]', o).focus({ preventScroll: true });
}
function homeNudge() {
  if (onHomeScreen() || $('#homeGuide') || $('#popup') || $('#arrival') || $('#dpop') || $('#namePrompt') || $('#mapsChoice') || state.plan.drive) return;
  if (state.tab === 'add' && addFormStarted()) return; // not once they've started filling in Add my lights
  if (!svc.isIPhone() && !svc.isAndroid()) return; // computers: nothing to add
  try { if (Date.now() - Number(localStorage.getItem(NUDGE_KEY) || 0) < NUDGE_DAYS * 864e5) return; } catch (e) { /* private mode: ask */ }
  showHomeGuide();
}

// A white card with a round icon and a heading (the spec's content card)
const cardHead = (icon, title, extra = '') => `<div class="card-heading"><span class="card-icon">${icon}</span><h2>${title}</h2>${extra}</div>`;

const FEATURES = {
  music: 'Music', synced: 'Lights to music', animated: 'Moving lights', inflatables: 'Inflatables',
  walkthrough: 'Walk-through', santa: 'Santa visits', charity: 'Charity collection', radio: 'Tune car radio'
};
const WHATS_IN_IT = Object.keys(FEATURES).filter(k => k !== 'radio');
const RADIO_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="9" width="18" height="11" rx="2"/><path d="M7 9 17 4"/><circle cx="8" cy="14.5" r="2"/><path d="M14 13h4M14 16h4"/></svg>';
// Lights on / off: real times only, so drives can tell when a display is on ("Dusk" and "Late" were too vague)
const HOURS_FROM = ['5pm', '5:30pm', '6pm', '6:30pm', '7pm', '7:30pm', '8pm', '8:30pm', '9pm', '9:30pm', '10pm'];
const HOURS_TO = ['8pm', '8:30pm', '9pm', '9:30pm', '10pm', '10:30pm', '11pm', '11:30pm', 'Midnight', '12:30am', '1am', '1:30am', '2am'];
// Older entries: "Dusk" counts as 7:30pm and "Late" as midnight
const tidyHour = h => { const t = String(h || '').trim(); return /^dusk$/i.test(t) ? '7:30pm' : /^(late|midnight)$/i.test(t) ? 'Midnight' : t; };
// It's dark enough for the lights from about here (Toowoomba, December)
const DARK = 19 * 60 + 15;
const MAX_MIN = 300; // longest drive you can ask for (5 hours)
const ROUTE_COLOURS = ['#c62828', '#0b5a9c', '#7b3fa0'];

const state = {
  store: null,
  displays: [],
  tab: 'plan',
  plan: { start: null, suburbs: new Set(), minutes: 120, back: true, fin: 'back', end: savedEnd(), skipSeen: true, step: 'form', routes: null, chosen: 0, lines: [], driveAt: 0 },
  add: { done: false, editing: null },
  adminOpen: new Set(), // displays opened on the Admin page's list (kept open when the list refreshes)
  maps: {}
};

/* ---------- small helpers ---------- */
const pad = n => String(n).padStart(2, '0');
const isoDay = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const litTonight = d => { const t = isoDay(new Date()); return (!d.from || d.from <= t) && (!d.until || d.until >= t); };
// On tonight: within its dates, and not switched off for tonight by the person who added it
const onTonight = d => litTonight(d) && !offTonight(d);
const preSeason = () => state.displays.length > 0 && !state.displays.some(litTonight);
const stars = n => '★'.repeat(n);
const fmtDate = iso => { if (!iso) return ''; const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString('en-AU', { day: 'numeric', month: 'short' }); };
const sizeName = n => (SIZES[n] || SIZES[2]).label;

// Displays this phone has ticked "Seen it" (kept on this phone only, no sign-up)
const SEEN_KEY = 'tcl.seen';
function savedEnd() { try { return JSON.parse(localStorage.getItem('tcl.end') || 'null'); } catch (e) { return null; } }
function saveEnd(p) { try { if (p) localStorage.setItem('tcl.end', JSON.stringify({ title: p.title, line2: p.line2 || '', suburb: p.suburb || '', lat: p.lat, lng: p.lng })); } catch (e) { /* private mode */ } }
const seen = new Set((() => { try { return JSON.parse(localStorage.getItem(SEEN_KEY) || '[]'); } catch (e) { return []; } })());
function setSeen(id, yes) {
  yes ? seen.add(id) : seen.delete(id);
  try { localStorage.setItem(SEEN_KEY, JSON.stringify([...seen])); } catch (e) { /* private mode */ }
}
const seenCount = () => state.displays.filter(d => seen.has(d.id)).length;

function fmtDur(min) {
  min = Math.round(min);
  if (min < 60) return `<span class="big-n">${min}</span><small>min</small>`;
  const h = Math.floor(min / 60), m = min % 60;
  return `<span class="big-n">${h}</span><small>h</small>${m ? ` <span class="big-n">${pad(m)}</span>` : ''}`;
}
const fmtDurText = min => { min = Math.round(min); if (min < 60) return `${min} min`; const h = Math.floor(min / 60), m = min % 60; return m ? `${h} h ${pad(m)}` : `${h} h`; };
// When the drive leaves: now, or the time picked under "Leaving"
function leaveDate() {
  const L = state.plan.leave, now = new Date();
  if (L == null) return now;
  const d = new Date(now); d.setHours(Math.floor(L / 60), L % 60, 0, 0);
  if (d < now) { if (now - d < 6 * 3600000) return now; d.setDate(d.getDate() + 1); } // that time has passed: go now
  return d;
}
const leaveClock = () => { const d = leaveDate(); return d.getHours() * 60 + d.getMinutes(); };
const leaveWords = () => (state.plan.leave == null || leaveDate() - new Date() < 60000 ? 'now' : `at ${clockText(leaveClock())}`);
// Planning in the daytime (6am to 4pm): lights aren't on yet, so drives ignore the hours (and we say so)
const daytime = c => c >= 6 * 60 && c < 16 * 60;
const clock = addMin => new Date(leaveDate().getTime() + addMin * 60000).toLocaleTimeString('en-AU', { hour: 'numeric', minute: '2-digit' }).replace(/\s?([ap])\.?m\.?/i, ' $1m');

function clearToasts() { $$('.toast').forEach(t => t.remove()); }
function toast(msg) {
  clearToasts();
  const t = document.createElement('div');
  t.className = 'toast'; t.textContent = msg; document.body.append(t);
  setTimeout(() => { t.style.opacity = '0'; }, 3200);
  setTimeout(() => t.remove(), 3700);
}

function suburbsWithCounts() {
  const m = new Map();
  for (const d of state.displays) if (d.suburb) m.set(d.suburb, (m.get(d.suburb) || 0) + 1);
  return [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}
function suburbCentres() {
  const m = new Map();
  for (const d of state.displays) {
    const s = m.get(d.suburb) || { lat: 0, lng: 0, n: 0 };
    s.lat += d.lat; s.lng += d.lng; s.n++; m.set(d.suburb, s);
  }
  return [...m.entries()].map(([name, s]) => ({ title: name, line2: `Middle of ${name}`, suburb: name, lat: s.lat / s.n, lng: s.lng / s.n }));
}

// "Rangeville", "Rangeville and Highfields", "those 3 suburbs"
function suburbsLabel(set) {
  const s = [...set];
  return s.length === 1 ? s[0] : s.length === 2 ? s.join(' and ') : `those ${s.length} suburbs`;
}

// A pop-up box over the page. buttons: [{ id, text, cls }]; each closes the pop-up, then runs onButton(id)
function popup(html, buttons, onButton = () => {}) {
  closePopup();
  const o = document.createElement('div');
  o.id = 'popup'; o.className = 'overlay'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true');
  o.innerHTML = `<div class="card arrive popup">${html}<div class="popbtns">${buttons.map(b => `<button class="btn wide ${b.cls || ''}" type="button" data-pop="${b.id}">${b.text}</button>`).join('')}</div></div>`;
  document.body.append(o);
  o.addEventListener('click', e => { const b = e.target.closest('[data-pop]'); if (b) { closePopup(); onButton(b.dataset.pop); } });
  $('[data-pop]', o)?.focus();
}
function closePopup() { const o = $('#popup'); if (o) o.remove(); }

/* ---------- maps ---------- */
// still: a picture of the map (no moving or zooming), so a finger on it scrolls the page.
// twoFinger: on phones, one finger scrolls the page and two fingers move and zoom the map; tapping still works.
const touchScreen = () => window.matchMedia('(pointer: coarse)').matches;
function makeMap(el, { zoom = CONFIG.zoom, center = CONFIG.center, still = false, twoFinger = false, guide = false } = {}) {
  const lock = still ? { dragging: false, touchZoom: false, doubleClickZoom: false, scrollWheelZoom: false, boxZoom: false, keyboard: false }
    : guide ? { dragging: false, touchZoom: 'center', doubleClickZoom: 'center', scrollWheelZoom: 'center', boxZoom: false, keyboard: false }
    : twoFinger && touchScreen() ? { dragging: false } : {};
  const map = L.map(el, { zoomControl: false, attributionControl: true, ...lock }).setView(center, zoom);
  if (!still) L.control.zoom({ position: 'bottomright' }).addTo(map);
  if (twoFinger && touchScreen()) twoFingerHint(map, el);
  const tiles = L.tileLayer(CONFIG.tiles.url + (CONFIG.cartoKey ? `?key=${encodeURIComponent(CONFIG.cartoKey)}` : ''), { attribution: CONFIG.tiles.attribution, subdomains: CONFIG.tiles.subdomains, maxZoom: CONFIG.tiles.maxZoom }).addTo(map);
  // If the street pictures can't load (no signal, or a page that blocks them), say so rather than show a blank map
  let failed = 0, loaded = 0;
  tiles.on('tileload', () => { loaded++; el.querySelector('.tilenote')?.remove(); });
  tiles.on('tileerror', () => {
    if (++failed < 3 || loaded || el.querySelector('.tilenote')) return;
    el.insertAdjacentHTML('beforeend', '<div class="tilenote">The street map can\'t load right now (check your signal). The lights and directions still work.</div>');
  });
  setTimeout(() => map.invalidateSize(), 50);
  return map;
}
// One finger dragging across a two-finger map: say how to move it (briefly), while the page scrolls as normal
function twoFingerHint(map, el) {
  let timer = 0;
  el.addEventListener('touchmove', e => {
    if (e.touches.length !== 1) return;
    let h = el.querySelector('.fingerhint');
    if (!h) { el.insertAdjacentHTML('beforeend', '<div class="fingerhint" aria-hidden="true"><b>Use two fingers to move the map</b><span>One finger scrolls the page. Tap a dot to see a display.</span></div>'); h = el.querySelector('.fingerhint'); }
    h.classList.add('on'); clearTimeout(timer); timer = setTimeout(() => h.classList.remove('on'), 1600);
  }, { passive: true });
}

function pinIcon(cls, size, text = '') {
  return L.divIcon({ className: '', html: `<div class="pin ${cls}" style="width:${size}px;height:${size}px">${text}</div>`, iconSize: [size, size], iconAnchor: [size / 2, size / 2] });
}
const lightIcon = d => (seen.has(d.id) ? pinIcon('light seen', Math.max(22, 12 + d.size * 3), ICON.tick)
  : pinIcon(!offTonight(d) && (litTonight(d) || preSeason()) ? 'light' : 'off', 12 + d.size * 3));

/* ---------- address search box ---------- */
// "12 Ruthven St" → "12"; "3/45 Bob St" → "3/45"; "12a Bob St" → "12a"
const leadingNumber = q => (String(q || '').match(/^\s*(\d+[a-z]?(?:\s*\/\s*\d+[a-z]?)?)\s+\S/i) || [])[1]?.replace(/\s+/g, '') || '';
const withoutNumber = q => String(q || '').replace(/^\s*\d+[a-z]?(?:\s*\/\s*\d+[a-z]?)?\s+/i, '');

function addressBox(host, { placeholder, onPick, onClear }) {
  host.innerHTML = `<div class="search">${ICON.search}<input type="search" enterkeyhint="search" autocomplete="off" placeholder="${esc(placeholder)}" aria-label="${esc(placeholder)}">
    <button class="clear" type="button" aria-label="Clear" hidden>×</button></div><ul class="results" role="listbox"></ul>`;
  const input = $('input', host), list = $('.results', host), clear = $('.clear', host);
  let timer = 0, ctl = null, results = [];
  const show = (items, offline) => {
    // The map knows few house numbers: keep the one that was typed, e.g. "12 Ruthven" → "12 Ruthven Street"
    const num = leadingNumber(input.value);
    results = items.map(p => (num && !p.hasNumber && (p.isStreet || /street|st\b|road|rd\b|avenue|ave\b|drive|dr\b|court|ct\b|crescent|cres|place|pl\b|close|parade|terrace|way|lane|circuit|boulevard|grove|highway|esplanade/i.test(p.title)))
      ? { ...p, title: `${num} ${p.title}`, hasNumber: true, typedNumber: true } : p);
    list.innerHTML = results.length
      ? results.map((p, i) => `<li><button type="button" data-i="${i}"><b>${esc(p.title)}</b><small>${esc(p.line2)}</small></button></li>`).join('')
      : `<li class="none">${offline ? "Address search isn't working right now. Try a suburb name." : 'No matches yet. Keep typing the street name.'}</li>`;
  };
  const search = async q => {
    if (ctl) ctl.abort();
    ctl = new AbortController();
    const local = suburbCentres().filter(s => s.title.toLowerCase().includes(q.toLowerCase()));
    const signal = ctl.signal;
    // 1. Australia's official address list (G-NAF): exact house positions across the Toowoomba region
    let official = [];
    try { official = await searchGnaf(q); } catch (e) { official = []; }
    if (signal.aborted || input.value.trim() !== q) return;
    if (official.some(p => p.exact)) return show(official);
    if (official.length) show(official); // show these straight away; the map search may add more below
    // 2. The map search, for parks, landmarks and anything the address list doesn't have
    try {
      let found = await svc.searchAddress(q, signal);
      if (!found.length && leadingNumber(q)) found = await svc.searchAddress(withoutNumber(q), signal);
      if (input.value.trim() !== q) return;
      const seen = new Set(official.map(p => (p.title + '|' + p.suburb).toLowerCase()));
      const extra = found.filter(p => !seen.has((p.title + '|' + p.suburb).toLowerCase()));
      const all = [...official, ...extra].slice(0, 6);
      show(all.length ? all : local);
    } catch (e) {
      if (e.name !== 'AbortError' && input.value.trim() === q) show(official.length ? official : local, !official.length);
    }
  };
  input.addEventListener('input', () => {
    const q = input.value.trim();
    clear.hidden = !q;
    clearTimeout(timer);
    if (ctl) ctl.abort();
    if (q.length < 3) { list.innerHTML = ''; return; }
    // Show straight away that it's looking, so nobody thinks they need to press Enter
    if (!list.querySelector('button')) list.innerHTML = '<li class="none searching">Searching…</li>';
    timer = setTimeout(() => search(q), 200);
  });
  // Enter / Search on the keyboard: search now instead of waiting
  input.addEventListener('keydown', e => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const q = input.value.trim();
    if (q.length >= 2) { clearTimeout(timer); search(q); }
  });
  // Bring the box near the top when typing starts, so the suggestions aren't hidden behind the phone's keyboard
  input.addEventListener('focus', () => {
    setTimeout(() => {
      const sc = $('#scroller'), top = input.getBoundingClientRect().top;
      if (top > 110) sc.scrollTo({ top: sc.scrollTop + top - 90, behavior: 'smooth' });
    }, 300);
  });
  list.addEventListener('click', e => {
    const b = e.target.closest('button[data-i]'); if (!b) return;
    const p = results[+b.dataset.i];
    list.innerHTML = ''; input.value = '';
    onPick(p);
  });
  clear.addEventListener('click', () => { input.value = ''; list.innerHTML = ''; clear.hidden = true; input.focus(); onClear && onClear(); });
  return { focus: () => input.focus() };
}

function pickedHTML(p, change = 'Change') {
  return `<div class="picked">${ICON.pin}<div><b>${esc(p.title)}</b><small>${esc(p.line2 || '')}</small></div><button type="button" data-act="change">${change}</button></div>`;
}

// Where the drive finishes: back at the start, anywhere (no last leg), or a place they type (e.g. home).
// The place is remembered on this phone for next time.
const finishAt = () => { const P = state.plan; return P.back ? P.start : P.fin === 'place' ? P.end : null; };
const isFinishPlace = () => state.plan.fin === 'place' && !!state.plan.end;
// The ☾ Night / ☀︎ Day button (drive screen): see src/theme.js
const nightBtn = () => (window.tclTheme ? `<button class="nightbtn" type="button" id="nightBtn">${window.tclTheme.isNight() ? '☀︎ Day' : '☾ Night'}</button>` : '');
document.addEventListener('click', e => {
  const b = e.target.closest('#nightBtn'); if (!b || !window.tclTheme) return;
  window.tclTheme.toggle(); b.textContent = window.tclTheme.isNight() ? '☀︎ Day' : '☾ Night';
});
/* =================================================================== PLAN A DRIVE */
// The displays in the suburbs picked (all of them for "Anywhere near me"), and whether one is left out as already seen
const planArea = () => (state.plan.suburbs.size ? state.displays.filter(d => state.plan.suburbs.has(d.suburb)) : state.displays);
const notSeen = d => !state.plan.skipSeen || !seen.has(d.id);
const ALL_SEEN = "You've seen all of these. Untick “I've already seen” above to go again.";
function renderPlan() {
  const v = $('#view-plan'), P = state.plan;
  v.className = 'view';
  if (P.step === 'results') return renderResults(v);
  if (P.step === 'route') return renderRoute(v);
  if (P.step === 'drive') return renderDrive(v);
  if (P.step === 'drive-done') return endDriveDone();

  const subs = suburbsWithCounts();
  v.innerHTML = `
    <div class="page-heading withswitch"><h1>Plan A Lights Drive</h1>${nightBtn()}</div>
    <div class="card">
      ${cardHead(ICON.pinLine, 'Where are you starting?')}
      <div id="startBox"></div>
      <button class="btn primary wide" id="useHere" type="button">${ICON.locate}Use where I am now</button>
    </div>
    <div class="card">
      ${cardHead(ICON.map, 'Which suburbs?')}
      <div class="chips more twocol" id="subChips">
        <button class="chip" type="button" data-sub="" aria-pressed="${P.suburbs.size === 0}">Anywhere near me</button>
        ${subs.map(([s, n], i) => `<button class="chip${i >= 8 ? ' extra' : ''}" type="button" data-sub="${esc(s)}" aria-pressed="${P.suburbs.has(s)}">${esc(s)} <small>${n}</small></button>`).join('')}
      </div>
      ${subs.length > 8 ? '<button class="linkbtn" type="button" id="moreSubs">Show all suburbs</button>' : ''}
      <div id="seenSkip"></div>
    </div>
    <div class="card">
      ${cardHead(ICON.clock, 'How long have you got?')}
      <div class="timepick">
        <button class="step" type="button" id="less" aria-label="Less time">−</button>
        <div class="bigtime" id="bigTime" aria-live="polite"></div>
        <button class="step" type="button" id="more" aria-label="More time">+</button>
      </div>
      <div class="field leaving"><label for="leaveAt">Leaving</label><select id="leaveAt">${leaveOptions()}</select></div>
      <p class="endtime" id="endTime"></p>
      <div class="allhint" id="allHint" role="status" hidden></div>
      <div class="finlabel" id="finLabel">Finish</div>
      <div class="seg" role="group" aria-labelledby="finLabel">
        <button type="button" data-fin="back" aria-pressed="${P.fin === 'back'}">Back here</button>
        <button type="button" data-fin="any" aria-pressed="${P.fin === 'any'}">Anywhere</button>
        <button type="button" data-fin="place" aria-pressed="${P.fin === 'place'}">Somewhere else</button>
      </div>
      <div id="endBox" class="endbox"${P.fin === 'place' ? '' : ' hidden'}></div>
    </div>
    <button class="btn go wide" id="findBtn" type="button">${ICON.route}Plan my drive${ICON.arrow}</button>
    <p class="status" id="planStatus" role="status"></p>
    ${preSeason() ? '<p class="note">The lights season hasn\'t started yet, so drives use every display on the list.</p>' : ''}`;

  let drawHint = () => {}; // filled in below, once the time box exists
  const startBox = $('#startBox', v);
  const drawStart = () => {
    drawHint();
    if (P.start) {
      startBox.innerHTML = pickedHTML(P.start);
      $('[data-act=change]', startBox).onclick = () => { P.start = null; drawStart(); };
    } else {
      const box = addressBox(startBox, { placeholder: 'Type a street, park or suburb', onPick: p => { P.start = p; drawStart(); } });
      return box;
    }
  };
  drawStart();

  $('#useHere', v).onclick = () => useMyLocation($('#useHere', v), $('#planStatus', v), p => { P.start = p; drawStart(); });

  $('#subChips', v).onclick = e => {
    const b = e.target.closest('[data-sub]'); if (!b) return;
    const s = b.dataset.sub;
    if (!s) P.suburbs.clear(); else if (P.suburbs.has(s)) P.suburbs.delete(s); else P.suburbs.add(s);
    $$('[data-sub]', v).forEach(c => c.setAttribute('aria-pressed', c.dataset.sub ? P.suburbs.has(c.dataset.sub) : P.suburbs.size === 0));
    drawSeenSkip(); drawHint();
  };
  // "Skip the 4 I've already seen": only when some displays in the area have been ticked "Seen it"
  const drawSeenSkip = () => {
    const box = $('#seenSkip', v), n = planArea().filter(d => seen.has(d.id)).length;
    box.innerHTML = n ? `<label class="check seenskip"><input type="checkbox" id="skipSeen" ${P.skipSeen ? 'checked' : ''}><span>Skip the ${n === 1 ? 'one' : n} I've already seen</span></label>` : '';
    const c = $('#skipSeen', box); if (c) c.onchange = () => { P.skipSeen = c.checked; drawHint(); };
  };
  drawSeenSkip();
  const more = $('#moreSubs', v);
  // An odd number of suburbs showing: centre the last one under the two columns
  const centreLast = () => {
    const c = $('#subChips', v), shown = $$('[data-sub]:not([data-sub=""])', c).filter(b => getComputedStyle(b).display !== 'none');
    $$('.lone', c).forEach(b => b.classList.remove('lone'));
    if (shown.length % 2) shown[shown.length - 1].classList.add('lone');
  };
  centreLast();
  if (more) more.onclick = () => { const c = $('#subChips', v); c.classList.toggle('open'); more.textContent = c.classList.contains('open') ? 'Show fewer' : 'Show all suburbs'; centreLast(); };

  const drawTime = () => {
    const h = Math.floor(P.minutes / 60), m = P.minutes % 60;
    $('#bigTime', v).innerHTML = (h ? `<span class="big">${h}</span><span class="u">h</span>` : '') + (m || !h ? `<span class="big">${h ? pad(m) : m}</span><span class="u">min</span>` : '');
    $('#endTime', v).innerHTML = `${P.back ? 'Back where you started' : isFinishPlace() ? `At ${esc(P.end.title)}` : 'Finished'} by about <b>${clock(P.minutes)}</b> if you leave ${leaveWords()}`;
    $('#less', v).disabled = P.minutes <= 30; $('#more', v).disabled = P.minutes >= MAX_MIN;
    drawHint();
  };
  // With suburbs picked: how long it would take to see every display in them
  drawHint = () => {
    const box = $('#allHint', v);
    if (!P.suburbs.size) { box.hidden = true; return; }
    const lit = (preSeason() ? state.displays.filter(d => !offTonight(d)) : state.displays.filter(onTonight)).filter(d => P.suburbs.has(d.suburb));
    const pool = lit.filter(notSeen);
    if (!pool.length) { box.hidden = false; box.innerHTML = lit.length ? ALL_SEEN : 'No displays are on tonight in the suburbs you picked.'; return; }
    const t = tourMinutes({ start: P.start, displays: pool, returnToStart: P.back, end: isFinishPlace() ? P.end : null, slow: CONFIG.slowDriving });
    const need = Math.ceil(t.minutes / 15) * 15;
    const music = pool.filter(hasMusic).length;
    const where = suburbsLabel(P.suburbs);
    const what = (pool.length === 1 ? 'the 1 display' : `all ${pool.length} displays`) + (pool.length < lit.length ? " you haven't seen" : '');
    box.hidden = false;
    box.innerHTML = `To see ${what} in ${esc(where)} takes about <b>${fmtDurText(need)}</b>` +
      `${P.start ? (P.back ? ', there and back' : isFinishPlace() ? ', finishing at ' + esc(P.end.title) : ' from your start') : ''}.` +
      (music ? ` That allows ${MUSIC_VIEW_MIN} minutes at ${music === 1 ? 'the display' : `each of the ${music} displays`} with music or lights to music.` : '') +
      (need === P.minutes ? '' : need <= MAX_MIN ? ` <button class="linkbtn" type="button" id="useAll">Set ${fmtDurText(need)}</button>`
        : ` That's more than ${MAX_MIN / 60} hours, so your drive will pick the best ones.`);
    const use = $('#useAll', box);
    if (use) use.onclick = () => { P.minutes = need; drawTime(); };
  };
  $('#less', v).onclick = () => { P.minutes = Math.max(30, P.minutes - 15); drawTime(); };
  $('#more', v).onclick = () => { P.minutes = Math.min(MAX_MIN, P.minutes + 15); drawTime(); };
  // Finish: back here / anywhere / somewhere else (type the address, e.g. home)
  const endBox = $('#endBox', v);
  const drawEnd = () => {
    if (P.end) {
      endBox.innerHTML = pickedHTML(P.end);
      $('[data-act=change]', endBox).onclick = () => { P.end = null; drawEnd(); drawTime(); };
    } else addressBox(endBox, { placeholder: 'Where will you finish? e.g. your home', onPick: p => { P.end = p; saveEnd(p); drawEnd(); drawTime(); $('#planStatus', v).textContent = ''; } });
  };
  if (P.fin === 'place') drawEnd();
  $$('[data-fin]', v).forEach(b => b.onclick = () => {
    P.fin = b.dataset.fin; P.back = P.fin === 'back';
    $$('[data-fin]', v).forEach(x => x.setAttribute('aria-pressed', x === b));
    endBox.hidden = P.fin !== 'place';
    if (P.fin === 'place') { drawEnd(); if (!P.end) $('input', endBox)?.focus(); }
    drawTime();
  });
  drawTime();

  $('#leaveAt', v).onchange = e => { P.leave = e.target.value === '' ? null : +e.target.value; drawTime(); };
  $('#findBtn', v).onclick = findDrives;
}

// "Now", then every half hour from the next one until 11:30pm (from 4pm when it's still daytime)
function leaveOptions() {
  const P = state.plan, now = new Date(), c = now.getHours() * 60 + now.getMinutes();
  if (P.leave != null && leaveDate() - now < 60000) P.leave = null; // a time that has come and gone
  const opts = [];
  for (let m = Math.max(Math.ceil((c + 1) / 30) * 30, 16 * 60); m <= 23 * 60 + 30; m += 30) opts.push(m);
  if (P.leave != null && !opts.includes(P.leave)) opts.push(P.leave);
  return `<option value="" ${P.leave == null ? 'selected' : ''}>Now</option>` + opts.sort((a, b) => a - b)
    .map(m => `<option value="${m}" ${P.leave === m ? 'selected' : ''}>${clockText(m)}</option>`).join('');
}

// ---------- Before you go: anything about tonight's lights worth knowing before you set off ----------
function beforeYouGo(r, { stops = true } = {}) {
  const P = state.plan, lc = leaveClock(), out = [];
  const n = (k, one, many) => (k === 1 ? one : many.replace('#', k));
  if (daytime(lc)) out.push(`It's only ${clockText(lc)}, so the lights won't be on yet and these times don't allow for when each display is on. <button class="linkbtn" type="button" data-later>Plan for 7:30pm tonight</button>`);
  else if (nightMinutes(lc) < DARK) out.push(`It's still light at ${clockText(lc)}. Christmas lights look best once it's dark, from about ${clockText(DARK)}. <button class="linkbtn" type="button" data-later>Plan for 7:30pm instead</button>`);
  if (P.hoursUsed && stops) {
    for (const s of r.stops) {
      if (!s.hours) continue;
      const reach = s.arriveMin + s.waitMin, a = esc(s.display.address);
      if (s.waitMin >= 1) out.push(`You'll get to <b>${a}</b> a little early. Its lights come on at ${clockText(s.hours.on)}, so we've allowed ${Math.round(s.waitMin)} min to wait.`);
      else if (s.hours.close - reach < 30) out.push(`<b>${a}</b> switches off at ${clockText(s.hours.off)} and you'll get there at about ${clock(reach).replace(' ', '')}, ${s === r.stops[0] ? "so it's your first stop" : "so don't stay too long at the stops before it"}.`);
    }
  }
  const off = P.leftOut?.off.length || 0, closed = P.leftOut?.closed.length || 0;
  if (off) out.push(`${n(off, '1 display has', '# displays have')} been switched off tonight by ${n(off, 'its owner', 'their owners')} (bad weather, or a problem with the lights), so we've left ${n(off, 'it', 'them')} out.`);
  if (closed) out.push(`${n(closed, '1 display has', '# displays have')} already switched off for the night, so we've left ${n(closed, 'it', 'them')} out.`);
  const seenOut = P.leftOut?.seen || 0;
  if (seenOut) out.push(`We've left out the ${n(seenOut, 'one', '#')} you've already seen.`);
  if (!out.length) return '';
  return `<div class="card byg"><h2>Before you go</h2><ul>${out.map(x => `<li>${x}</li>`).join('')}</ul></div>`;
}
function wireBeforeYouGo(v) {
  $$('[data-later]', v).forEach(b => b.onclick = () => { const P = state.plan; P.leave = 19 * 60 + 30; P.step = 'form'; renderPlan(); scrollTop(); findDrives(); });
}

function useMyLocation(btn, status, done) {
  if (!navigator.geolocation) { status.className = 'status err'; status.textContent = "This phone can't share its location here. Type an address instead."; return; }
  btn.disabled = true; status.className = 'status'; status.textContent = 'Finding where you are…';
  navigator.geolocation.getCurrentPosition(async pos => {
    const { latitude: lat, longitude: lng } = pos.coords;
    // Name the spot by the nearest street address from the official list ("84 Hume Street"); the map
    // service's name (often a nearby business) is only the fallback outside the region or away from houses
    let near = null;
    try { near = await nearestAddress(lat, lng); } catch (e) { near = null; }
    let place;
    if (near && near.metres <= 60) place = { title: near.title, line2: near.line2, suburb: near.suburb };
    else if (near && near.metres <= 250) place = { title: `Near ${near.title}`, line2: near.line2, suburb: near.suburb };
    else {
      const named = await svc.nameOfPlace(lat, lng);
      place = { title: named ? named.title : 'Where you are now', line2: named ? named.line2 : 'Your current location', suburb: named?.suburb || '' };
    }
    btn.disabled = false; status.textContent = '';
    done({ ...place, lat, lng }); // the drive still starts from the phone's actual position
  }, () => {
    btn.disabled = false; status.className = 'status err';
    status.textContent = "Couldn't get your location. Check location is allowed for this app, or type an address.";
  }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 });
}

async function findDrives() {
  const P = state.plan, v = $('#view-plan'), status = $('#planStatus', v), btn = $('#findBtn', v);
  if (!P.start) { status.className = 'status err'; status.textContent = 'Choose where you are starting first.'; $('#startBox input', v)?.focus(); return; }
  if (P.fin === 'place' && !P.end) { status.className = 'status err'; status.textContent = 'Choose where you will finish, or tap Back here or Anywhere.'; $('#endBox input', v)?.focus(); return; }
  if (!state.displays.length) { status.className = 'status err'; status.innerHTML = 'No displays are on the map yet. Got lights? <a href="#add">Be the first to add yours</a>.'; return; }
  // Fresh details first if ours are a few minutes old (someone may have switched their lights off since)
  if (Date.now() - (state.loadedAt || 0) > 3 * 60000) { status.className = 'status'; status.textContent = 'Checking which lights are on…'; await loadDisplays(); }
  const area = planArea();
  const lc = leaveClock(), useHours = !daytime(lc);
  // Left out, so we can say why: switched off tonight, or already off for the night by the time you leave
  const closed = d => { const h = parseHours(d.hours); return useHours && h && h.off - nightMinutes(lc) < LAST_CALL; };
  P.leftOut = { off: area.filter(d => litTonight(d) && offTonight(d)), closed: area.filter(d => onTonight(d) && closed(d)) };
  const lit = (preSeason() ? area.filter(d => !offTonight(d)) : area.filter(onTonight)).filter(d => !closed(d));
  const pool = lit.filter(notSeen);
  const endPt = isFinishPlace() && !P.back ? P.end : null;
  P.leftOut.seen = pool.length < lit.length ? shortlist(P.start, lit, P.minutes, 70, endPt).filter(d => seen.has(d.id)).length : 0; // only ones close enough to have been in the drive
  const list = shortlist(P.start, pool, P.minutes, 70, endPt);
  if (!list.length) {
    status.className = 'status err';
    if (!pool.length && lit.length) { status.textContent = ALL_SEEN; return; }
    if (!pool.length && (P.leftOut.off.length || P.leftOut.closed.length)) { status.textContent = 'All the displays there are switched off for tonight. Try other suburbs.'; return; }
    status.textContent = P.suburbs.size ? 'No displays in those suburbs fit that time. Add more time or pick other suburbs.' : 'No displays are close enough for that time. Try adding more time.';
    return;
  }
  btn.disabled = true; status.className = 'status'; status.textContent = 'Working out the best drives…';
  const matrix = await svc.roadMatrix([P.start, ...list, ...(endPt ? [endPt] : [])]);
  const routes = planRoutes({ displays: list, matrix, budgetMin: P.minutes, returnToStart: P.back, endAtLast: !!endPt, slow: CONFIG.slowDriving, leaveClock: useHours ? lc : null });
  P.hoursUsed = useHours;
  btn.disabled = false; status.textContent = '';
  if (!routes.length) {
    status.className = 'status err';
    const firstOn = Math.min(...list.map(d => parseHours(d.hours)?.on ?? Infinity));
    if (useHours && firstOn < Infinity && nightMinutes(lc) + P.minutes < firstOn + 10) {
      status.innerHTML = `The lights there don't come on until ${clockText(firstOn)}. <button class="linkbtn" type="button" data-later>Plan for 7:30pm tonight</button>`;
      wireBeforeYouGo(v);
    } else status.textContent = 'Nothing fits in that time. Try a little longer.';
    return;
  }
  P.routes = routes; P.chosen = 0; P.lines = []; P.step = 'results'; P.pool = pool; P.allMin = null;
  renderPlan(); scrollTop();
  // Road lines arrive a moment later and are drawn when ready
  routes.forEach((r, i) => {
    const pts = [P.start, ...r.stops.map(s => s.display), ...(finishAt() ? [finishAt()] : [])];
    svc.roadLine(pts).then(res => { P.lines[i] = res.line; drawLines(); drawMinis(); });
  });
}

function routePoints(r) { return [state.plan.start, ...r.stops.map(s => s.display)]; }

function drawLines() {
  const P = state.plan, map = state.maps.plan;
  if (!map || !P.routes) return;
  if (state.maps.planLayer) state.maps.planLayer.remove();
  const g = L.layerGroup().addTo(map);
  state.maps.planLayer = g;
  const show = P.step === 'route' ? [P.chosen] : P.routes.map((_, i) => i).sort((a, b) => (a === P.chosen) - (b === P.chosen));
  for (const i of show) {
    const r = P.routes[i];
    const line = P.lines[i] || [...routePoints(r), ...(finishAt() ? [finishAt()] : [])].map(p => [p.lat, p.lng]);
    const on = i === P.chosen;
    L.polyline(line, { color: '#111', weight: on ? 9 : 6, opacity: on ? 0.55 : 0.25 }).addTo(g);
    L.polyline(line, { color: ROUTE_COLOURS[i], weight: on ? 6 : 4, opacity: on ? 1 : 0.6, dashArray: P.lines[i] ? null : '8 8' }).addTo(g);
    if (P.step === 'route' || on) r.stops.forEach((s, k) => L.marker([s.display.lat, s.display.lng], { icon: pinIcon('stop', 26, k + 1), zIndexOffset: 500 }).addTo(g));
  }
  L.marker([P.start.lat, P.start.lng], { icon: pinIcon('start', 34, 'Start'), zIndexOffset: 1000 }).addTo(g);
  if (isFinishPlace() && !P.back) L.marker([P.end.lat, P.end.lng], { icon: pinIcon('start', 34, 'Finish'), zIndexOffset: 1000 }).addTo(g);
}

// Displays within ~10 m of each other (e.g. two houses both left at the middle of their street)
// would hide each other; give each its own spot in a small ring around the shared point
function spreadPositions(list) {
  const groups = new Map(), out = new Map();
  for (const d of list) {
    const k = `${d.lat.toFixed(4)},${d.lng.toFixed(4)}`;
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(d);
  }
  for (const g of groups.values()) {
    if (g.length === 1) { out.set(g[0].id, [g[0].lat, g[0].lng]); continue; }
    const r = 0.00009 + 0.00002 * g.length; // about 10–20 m
    g.forEach((d, i) => {
      const a = (2 * Math.PI * i) / g.length - Math.PI / 2;
      out.set(d.id, [d.lat + r * Math.sin(a), d.lng + (r * Math.cos(a)) / Math.cos((d.lat * Math.PI) / 180)]);
    });
  }
  return out;
}
const nearSameSpot = (a, b) => metres([a.lat, a.lng], [b.lat, b.lng]) < 12;

// Fit the map to these points, never zooming in closer than maxZoom (so one dot doesn't fill the screen)
function fitTo(map, pts, maxZoom = 18) {
  if (!pts.length) return;
  const b = L.latLngBounds(pts.map(p => [p.lat, p.lng])).pad(0.12);
  map.fitBounds(b, { animate: false, maxZoom });
  // The phone may still be laying out the page (fonts, images, the menu), so the map's size can change just
  // after it's made: check its size and fit again, so every stop is in view (unless someone has moved it since)
  let z = map.getZoom(), c = map.getCenter();
  for (const ms of [150, 600]) setTimeout(() => {
    if (!map._container || !map._container.isConnected) return;
    if (map.getZoom() !== z || !map.getCenter().equals(c, 1e-6)) return;
    map.invalidateSize({ animate: false });
    map.fitBounds(b, { animate: false, maxZoom });
    z = map.getZoom(); c = map.getCenter();
  }, ms);
}
const TOWN_ZOOM = 12;   // all of Toowoomba on a phone screen
const SUBURB_ZOOM = 14; // one suburb

// "6 of the 11 displays in Rangeville and Highfields. The other 5 need about another 1 h 30."
function coverageLine(r) {
  const P = state.plan, pool = P.pool || [];
  if (!pool.length) return '';
  const where = P.suburbs.size ? `in ${esc(suburbsLabel(P.suburbs))}` : 'around Toowoomba';
  if (r.count >= pool.length) return `<p class="cover all">${pool.length === 1 ? 'The 1 display' : `All ${pool.length} displays`} ${where}.</p>`;
  const missing = pool.length - r.count;
  let extra = '';
  if (P.suburbs.size) {
    P.allMin ??= tourMinutes({ start: P.start, displays: pool, returnToStart: P.back, end: isFinishPlace() ? P.end : null, slow: CONFIG.slowDriving }).minutes;
    const more = Math.max(15, Math.ceil((P.allMin - r.totalMin) / 15) * 15);
    extra = ` The other ${missing} need about another <b>${fmtDurText(more)}</b>.`;
  }
  return `<p class="cover"><b>${r.count} of the ${pool.length}</b> displays ${where}.${extra}</p>`;
}

function renderResults(v) {
  const P = state.plan;
  const est = P.routes.some(r => r.estimated);
  const many = P.routes.length > 1;
  state.maps.plan = null; // no big map here: each drive has its own small picture
  v.innerHTML = `
    <button class="back" type="button" id="backForm">‹ Change start or time</button>
    <h1>${many ? 'Pick your drive' : 'Your drive'}</h1>
    <p class="note">From ${esc(P.start.title)} · ${fmtDurText(P.minutes)} · ${P.back ? 'back to the start' : isFinishPlace() ? 'finish at ' + esc(P.end.title) : 'finish anywhere'}</p>
    <div class="card nextstep"><span aria-hidden="true">👇</span><p>${many
      ? `We've planned ${P.routes.length} drives for you. Tap <b>Choose this drive</b> on the one you like. You'll see the stops and the map next.`
      : `Here's the drive we've planned for you. Tap <b>Choose this drive</b> to see the stops and the map.`}</p></div>
    ${beforeYouGo(P.routes[P.chosen], { stops: false })}
    ${est ? '<p class="estimate">Driving times are estimates right now (the road map service didn\'t answer). The route still works.</p>' : ''}
    ${P.routes.map((r, i) => `
      <div class="card option c${i + 1}" data-i="${i}">
        <div><div class="label">Drive ${i + 1}${i === 0 && many ? ' <span class="tag gold ourpick">Our pick</span>' : ''}</div><h2>${esc(r.title)}</h2><p class="sub">${esc(r.blurb)} · ${[...new Set(r.stops.map(s => s.display.suburb))].slice(0, 3).map(esc).join(', ')}</p></div>
        <div class="minimap" id="mini${i}" aria-hidden="true"></div>
        <div class="figs">
          <div class="fig"><div class="v">${r.count}</div><div class="s">Displays</div></div>
          <div class="fig"><div class="v">${fmtDur(r.totalMin)}</div><div class="s">All up</div></div>
          <div class="fig"><div class="v">${r.km < 10 ? r.km.toFixed(1) : Math.round(r.km)}<small>km</small></div><div class="s">Driving</div></div>
        </div>
        <p class="sub">${fmtDurText(r.driveMin)} driving, ${fmtDurText(r.viewMin)} looking at lights</p>
        ${coverageLine(r)}
        <button class="btn primary wide" type="button" data-choose="${i}">Choose this drive</button>
      </div>`).join('')}`;
  $('#backForm', v).onclick = () => { P.step = 'form'; renderPlan(); };
  wireBeforeYouGo(v);
  state.maps.mini = P.routes.map((r, i) => {
    const m = makeMap($(`#mini${i}`, v), { still: true });
    m.attributionControl.setPrefix(false);
    return m;
  });
  drawMinis();
  // Tapping anywhere on a drive's card chooses it (as well as its button)
  $$('.option', v).forEach(c => c.addEventListener('click', () => { P.chosen = +c.dataset.i; P.step = 'route'; renderPlan(); scrollTop(); }));
}

// Each drive's small picture: its route and stops (the road lines arrive a moment later)
function drawMinis() {
  const P = state.plan;
  (state.maps.mini || []).forEach((m, i) => {
    const r = P.routes[i]; if (!r || !m._container?.isConnected) return;
    if (m._route) m._route.remove();
    const g = m._route = L.layerGroup().addTo(m);
    const pts = [...routePoints(r), ...(finishAt() ? [finishAt()] : [])].map(p => [p.lat, p.lng]);
    const line = P.lines[i] || pts;
    L.polyline(line, { color: '#111', weight: 7, opacity: 0.45 }).addTo(g);
    L.polyline(line, { color: ROUTE_COLOURS[i], weight: 4.5, dashArray: P.lines[i] ? null : '6 6' }).addTo(g);
    r.stops.forEach(s => L.circleMarker([s.display.lat, s.display.lng], { radius: 5, color: '#fff', weight: 2, fillColor: '#c62828', fillOpacity: 1 }).addTo(g));
    L.circleMarker([P.start.lat, P.start.lng], { radius: 6, color: '#fff', weight: 2, fillColor: '#145B35', fillOpacity: 1 }).addTo(g);
    if (isFinishPlace() && !P.back) L.circleMarker([P.end.lat, P.end.lng], { radius: 6, color: '#fff', weight: 2, fillColor: '#145B35', fillOpacity: 1 }).addTo(g);
    if (!m._fitted) { fitTo(m, pts.map(([lat, lng]) => ({ lat, lng }))); m._fitted = true; }
  });
}

function renderRoute(v) {
  const P = state.plan, r = P.routes[P.chosen];
  const legs = svc.googleLegs(P.start, r.stops, finishAt());
  v.innerHTML = `
    <button class="back" type="button" id="backRes">‹ Other drives</button>
    <h1>${esc(r.title)}</h1>
    <div class="figs">
      <div class="fig"><div class="v">${r.count}</div><div class="s">Displays</div></div>
      <div class="fig"><div class="v">${fmtDur(r.totalMin)}</div><div class="s">All up</div></div>
      <div class="fig"><div class="v">${clock(r.totalMin).replace(/ ([ap]m)$/, '<small>$1</small>')}</div><div class="s">${P.back ? 'Back by' : 'Done by'}</div></div>
    </div>
    ${beforeYouGo(r)}
    <button class="btn go wide" type="button" id="startDrive">${ICON.nav}Start the drive</button>
    <p class="note">The app talks you through each turn and tells you when you've arrived. Your phone will ask to share your location: tap Allow.</p>
    <div class="mapwrap"><div class="map" id="planMap"></div>
      <button class="btn openmap" type="button" id="openMap">⤢ Tap to open the full map</button></div>
    <ol class="stops">
      <li class="stopr"><span class="num" style="background:var(--pine)">S</span><div><b>${esc(P.start.title)}</b><small>Leave ${leaveWords()}</small></div><span class="t">${clock(0)}</span></li>
      ${r.stops.map((s, k) => `<li class="stopr"><span class="num">${k + 1}</span>
        <div><b>${esc(s.display.address)}</b><small>${esc(s.display.suburb)} · ${sizeName(s.display.size)}${s.display.viewing === 'walk' ? ' · park and walk' : ''}${s.hours ? ` · on ${clockText(s.hours.on)} to ${clockText(s.hours.off)}` : ''}</small></div>
        <span class="t">${clock(s.arriveMin)}</span></li>`).join('')}
      ${finishAt() ? `<li class="stopr"><span class="num" style="background:var(--pine)">${P.back ? 'S' : 'F'}</span><div><b>${P.back ? 'Back to the start' : esc(P.end.title)}</b><small>${fmtDurText(r.backMin)} drive</small></div><span class="t">${clock(r.totalMin)}</span></li>` : ''}
    </ol>
    <p class="note">Times assume you leave ${leaveWords()} and allow for driving slowly past the lights.</p>
    <div class="card">
      <h2>Prefer Google Maps for the whole way?</h2>
      <p class="note">Google only takes a few stops at a time on a phone, so the drive is split into parts. Open each part in turn.</p>
      <div class="legs">${legs.map(l => `<a class="btn" href="${l.url}" target="_blank" rel="noopener">${esc(l.label)}</a>`).join('')}</div>
    </div>`;
  $('#backRes', v).onclick = () => { P.step = 'results'; renderPlan(); };
  wireBeforeYouGo(v);
  $('#startDrive', v).onclick = startDrive;
  const map = state.maps.plan = makeMap($('#planMap', v), { still: true });
  fitTo(map, routePoints(r));
  drawLines();
  $('#openMap', v).onclick = openFullMap;
  $('#planMap', v).addEventListener('click', openFullMap);
}

// The whole drive on a full-screen map you can move and zoom, with a big Close button
function openFullMap() {
  const P = state.plan, r = P.routes[P.chosen];
  closeFullMap();
  const o = document.createElement('div');
  o.id = 'fullMap'; o.className = 'fullmap'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true');
  o.innerHTML = `<div class="fullmap-head"><b>${esc(r.title)}</b><button class="btn" type="button" id="closeMap">Close ✕</button></div><div class="fullmap-map" id="fullMapMap"></div>`;
  document.body.append(o);
  $('#closeMap', o).onclick = closeFullMap;
  const map = makeMap($('#fullMapMap', o));
  const pts = [...routePoints(r), ...(finishAt() ? [finishAt()] : [])];
  const line = P.lines[P.chosen] || pts.map(p => [p.lat, p.lng]);
  L.polyline(line, { color: '#111', weight: 9, opacity: 0.55 }).addTo(map);
  L.polyline(line, { color: ROUTE_COLOURS[P.chosen], weight: 6, dashArray: P.lines[P.chosen] ? null : '8 8' }).addTo(map);
  r.stops.forEach((s, k) => L.marker([s.display.lat, s.display.lng], { icon: pinIcon('stop', 30, k + 1), zIndexOffset: 500 }).addTo(map));
  L.marker([P.start.lat, P.start.lng], { icon: pinIcon('start', 36, 'Start'), zIndexOffset: 1000 }).addTo(map);
  if (isFinishPlace() && !P.back) L.marker([P.end.lat, P.end.lng], { icon: pinIcon('start', 36, 'Finish'), zIndexOffset: 1000 }).addTo(map);
  fitTo(map, pts);
}
function closeFullMap() { const o = $('#fullMap'); if (o) o.remove(); }

// People who added their lights before owner names existed: asked once, when the app opens on the phone that added them
async function askOwnerName() {
  const S = await state.storeReady;
  if (!S.ownerNameNeeded || $('#namePrompt')) return;
  const need = await S.ownerNameNeeded();
  if (!need.length || $('#namePrompt') || state.plan.drive) return;
  const o = document.createElement('div');
  o.id = 'namePrompt'; o.className = 'nameprompt'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true');
  o.innerHTML = `<form class="card" novalidate>
      <h2>Keeping your display safe</h2>
      <p style="margin:0">We've added a security feature. Please enter your first and last name so only you can change your display${need.length > 1 ? 's' : ''} (${need.map(d => esc(d.address)).join(', ')}), from any phone.</p>
      ${nameFields()}
      <p class="note" style="margin:0">${NAME_NOTE}</p>
      <p class="status err" role="status"></p>
      <button class="btn go wide" type="submit">Save and continue</button>
    </form>`;
  document.body.append(o);
  $$('input', o).forEach(i => { i.oninput = () => { $('.status', o).textContent = ''; }; });
  $('form', o).onsubmit = async e => {
    e.preventDefault();
    const first = $('#ownFirst', o).value.trim(), last = $('#ownLast', o).value.trim(), msg = $('.status', o), btn = $('button[type=submit]', o);
    if (!first || !last) { msg.textContent = !first ? 'Please type your first name.' : 'Please type your last name.'; return; }
    btn.disabled = true; btn.textContent = 'Saving…'; msg.textContent = '';
    try { await S.setOwnerName(need.map(d => d.id), { first, last }); o.remove(); toast(`Thanks, ${first}. Your display is now protected.`); }
    catch (ex) { console.warn(ex); btn.disabled = false; btn.textContent = 'Save and continue'; msg.textContent = "Couldn't save just now. Check you have signal and try again."; }
  };
}
// The pop-up card of one display (All lights page)
function closeDisplayPop() { const o = $('#dpop'); if (o) o.remove(); }
document.addEventListener('keydown', e => { if (e.key === 'Escape') { if ($('#mapsChoice')) closeMapsChoice(); else closeDisplayPop(); } });

/* ---------- the drive: the app guides you turn by turn ---------- */
const ARROWS = {
  straight: '<path d="M12 21V4M5 10.5 12 3.5l7 7"/>',
  right: '<path d="M7 21v-8a4 4 0 0 1 4-4h9M15 4l5 5-5 5"/>',
  'slight-right': '<path d="M8 21v-6.5a4 4 0 0 1 1.2-2.8L17 4M11 4h6v6"/>',
  'sharp-right': '<path d="M7 3v9a5 5 0 0 0 8.5 3.5L19 12M13 12h6v6"/>',
  uturn: '<path d="M8 21V9a5 5 0 0 1 10 0v4M14.5 10l3.5 4 3.5-4"/>',
  roundabout: '<circle cx="12" cy="9" r="4.5"/><path d="M12 21v-7.5M16.5 9H21M18.5 6.5 21 9l-2.5 2.5"/>',
  arrive: '<path d="M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13a7 7 0 0 0-7-7z"/><circle cx="12" cy="9" r="2.5" fill="currentColor"/>'
};
function arrowSVG(kind) {
  const mirror = kind.endsWith('left') && kind !== 'left' ? kind.replace('left', 'right') : kind === 'left' ? 'right' : null;
  const body = ARROWS[mirror || kind] || ARROWS.straight;
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"${mirror ? ' style="transform:scaleX(-1)"' : ''}>${body}</svg>`;
}

function speak(text) {
  const D = state.plan.drive;
  if (!D || !D.voice || !('speechSynthesis' in window)) return;
  try {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    const voices = speechSynthesis.getVoices();
    u.voice = voices.find(v => v.lang === 'en-AU') || voices.find(v => /^en-(GB|NZ)/.test(v.lang)) || null;
    u.lang = 'en-AU'; u.rate = 1;
    speechSynthesis.speak(u);
  } catch (e) { /* no voice on this phone */ }
}

const driveTarget = () => {
  const P = state.plan, r = P.routes[P.chosen], k = P.driveAt;
  if (k < r.stops.length) return { kind: 'stop', d: r.stops[k].display };
  const f = finishAt();
  if (k === r.stops.length && f) return { kind: 'home', d: { ...f, address: f.title, suburb: f.line2 } };
  return null;
};

function startDrive() {
  const P = state.plan;
  P.driveAt = 0; P.step = 'drive';
  svc.loadStreets(); // the official street names, to put right any the road service has misspelt
  P.drive = { voice: true, pos: null, acc: 99, guide: null, loading: false, arrived: false, manual: false, lastReroute: 0, watch: null, fixes: 0, skipped: 0 };
  headToNext("Let's go! I'll talk you through each turn. ", false);
  keepAwake(true);
  if (!navigator.geolocation) P.drive.manual = true;
  else {
    P.drive.watch = navigator.geolocation.watchPosition(onFix, err => {
      if (err.code === 1) { P.drive.manual = true; P.drive.denied = true; if (P.step === 'drive') renderPlan(); }
    }, { enableHighAccuracy: true, maximumAge: 2000, timeout: 30000 });
  }
  renderPlan(); scrollTop();
}

function endDrive() {
  const P = state.plan, D = P.drive;
  if (D && D.watch != null) navigator.geolocation.clearWatch(D.watch);
  try { speechSynthesis.cancel(); } catch (e) { /* none */ }
  closeArrival(); keepAwake(false);
  P.drive = null; P.step = 'route'; renderPlan();
}

function onFix(p) {
  const D = state.plan.drive; if (!D) return;
  D.pos = [p.coords.latitude, p.coords.longitude]; D.acc = p.coords.accuracy || 20; D.fixes++;
  headingFrom(p);
  if (!D.guide && !D.loading && !D.noRoute) loadLeg();
  else updateGuide();
}

async function loadLeg(reroute = false) {
  const D = state.plan.drive, t = driveTarget();
  if (!D || !t || !D.pos) return;
  const at = state.plan.driveAt;
  if (D.loading && D.loadingAt === at && !reroute) return; // already asking for this leg (only say the first turn once)
  D.loading = true; D.loadingAt = at;
  if (!reroute) setInstr('straight', '', '', 'Getting directions…');
  const res = await svc.roadSteps({ lat: D.pos[0], lng: D.pos[1] }, t.d);
  // The drive moved on meanwhile (by stop number: the way back to the start is a new object every time it's asked for)
  if (state.plan.drive !== D || state.plan.driveAt !== at) return;
  D.loading = false;
  if (res) { D.guide = new Guide({ steps: res.steps, line: res.line, dest: [t.d.lat, t.d.lng] }); D.line = res.line; D.noRoute = false; }
  else { D.guide = null; D.line = null; D.noRoute = true; }
  D.uturn = false; D.uturnChecked = false;
  drawGuideMap(true);
  updateGuide();
}

function setInstr(arrow, n, u, text, soon = false) {
  const box = $('#instr'); if (!box) return;
  box.classList.toggle('soon', soon);
  $('#arrow', box).innerHTML = arrowSVG(arrow);
  $('#dist', box).innerHTML = n ? `${n}<small>${u}</small>` : '';
  $('#what', box).textContent = text;
}

function updateGuide() {
  const P = state.plan, D = P.drive, t = driveTarget();
  if (!D || !t || !D.pos) return;
  if (D.loading && !D.guide) return; // still checking the next stop, or getting directions
  let toDest;
  if (D.guide) {
    checkUturn();
    const g = D.guide.update(D.pos, D.acc, D.uturn);
    toDest = g.toDest;
    if (g.offRoute && Date.now() - D.lastReroute > 15000) {
      D.lastReroute = Date.now(); speak('Finding a new way'); loadLeg(true); return;
    }
    if (!D.arrived && D.uturn) {
      setInstr('uturn', '', '', 'Turn around when it’s safe', true);
    } else if (!D.arrived) {
      const d = fmtDist(g.toTurn);
      setInstr(g.arrow, g.step.type === 'arrive' ? fmtDist(g.toDest).n : d.n, g.step.type === 'arrive' ? fmtDist(g.toDest).u : d.u,
        g.step.type === 'arrive' ? (t.kind === 'home' ? (state.plan.back ? 'The start is ahead' : 'Your finish is ahead') : `Stop ${P.driveAt + 1} is ahead${g.step.name ? ' on ' + g.step.name : ''}`) : g.text, g.toTurn < 120);
      if (g.speak) speak(g.speak);
    }
    if (g.arrivedNow) return onArrive();
  } else {
    // No turn list from the road service: point the way, and still notice arrival
    toDest = metres(D.pos, [t.d.lat, t.d.lng]);
    if (!D.arrived) {
      const d = fmtDist(toDest);
      setInstr('straight', d.n, d.u, `Head ${bearingWords(D.pos, [t.d.lat, t.d.lng])}. Tap Open maps below for turn-by-turn.`);
      if (toDest <= 50) return onArrive();
    }
  }
  const away = $('#destAway'); if (away) { const d = fmtDist(toDest); away.textContent = `${d.n} ${d.u} away`; }
  drawGuideMap(false);
  // Drove off without tapping Next stop: move on by itself
  if (D.arrived && toDest > 150 && t.kind === 'stop') advance();
}

function drawGuideMap(newLeg) {
  const D = state.plan.drive, map = state.maps.guide, t = driveTarget();
  if (!D || !map || !t) return;
  if (newLeg || !D.layer) {
    if (D.layer) D.layer.remove();
    D.layer = L.layerGroup().addTo(map);
    if (D.line) {
      L.polyline(D.line, { color: '#111', weight: 10, opacity: 0.5 }).addTo(D.layer);
      L.polyline(D.line, { color: ROUTE_COLOURS[0], weight: 7 }).addTo(D.layer);
    }
    L.marker([t.d.lat, t.d.lng], { icon: pinIcon(t.kind === 'home' ? 'start' : 'stop', 34, t.kind === 'home' ? (state.plan.back ? 'S' : 'F') : state.plan.driveAt + 1) }).addTo(D.layer);
    D.me = null;
  }
  if (D.pos) {
    map.setView(D.pos, Math.max(map.getZoom(), 16), { animate: !newLeg });
  }
  if (newLeg && D.hd == null && D.line && D.line.length > 1) { // before we're moving: face along the road ahead
    const ahead = D.line.find(p => metres(D.line[0], p) > 25) || D.line[D.line.length - 1];
    D.hd = bearingDeg(D.line[0], ahead);
  }
  turnGuideMap();
}

// ---------- The drive map turns with the car ("heading up"), like a sat-nav ----------
// The map sits in a frame that doesn't move. Inside it is a bigger, square map, turned so the way you're
// driving points up; the car arrow is a little below the middle of the frame, so there's more road ahead to see.
// The controls (zoom, credits) live on the frame, so they never turn.
const CAR_Y = 0.70;
function sizeGuideMap() {
  const frame = $('#guideFrame'), el = $('#guideMap'), map = state.maps.guide;
  if (!frame || !el || !map) return;
  const w = frame.clientWidth, h = frame.clientHeight, cx = w / 2, cy = h * CAR_Y;
  const r = Math.ceil(Math.max(Math.hypot(cx, cy), Math.hypot(cx, h - cy))) + 6; // reaches every corner, whichever way it turns
  Object.assign(el.style, { width: 2 * r + 'px', height: 2 * r + 'px', left: cx - r + 'px', top: cy - r + 'px' });
  for (const c of el.querySelectorAll('.leaflet-control-container .leaflet-bottom, .leaflet-control-container .leaflet-top')) frame.append(c);
  map.invalidateSize({ pan: false });
  const D = state.plan.drive; if (D && D.pos) map.setView(D.pos, map.getZoom(), { animate: false });
}
// The new directions start behind the car (the next stop is back the way it came): say to turn around first.
// Only once we know which way the car is really pointing (from driving, not guessed), and only near the start
// of the route; the normal directions carry on once the car faces along the route.
function checkUturn() {
  const D = state.plan.drive;
  if (!D || !D.line || !D.pos || D.hd == null || !D.hdReal) return;
  const along = routeBearingAt(D.line, D.pos);
  if (along == null) return;
  if (D.uturn) {
    if (angleBetween(D.hd, along) < 60) { // turned around: on with the directions, starting with the next turn again
      D.uturn = false;
      if (D.guide) D.guide.said.delete(D.guide.next + 'far');
    }
    return;
  }
  if (D.uturnChecked) return;
  D.uturnChecked = true;
  if (metres(D.pos, D.line[0]) > 80) return;
  if (angleBetween(D.hd, along) > 120) { D.uturn = true; speak('Turn around when it’s safe'); }
}
// Which way the car is heading, from the phone's GPS (or from where it's moved, if the phone doesn't say)
function headingFrom(p) {
  const D = state.plan.drive; if (!D) return;
  const here = [p.coords.latitude, p.coords.longitude], gps = p.coords.heading, speed = p.coords.speed;
  if (gps != null && !Number.isNaN(gps) && speed != null && speed > 1.5) { D.hd = gps; D.hdFrom = here; D.hdReal = true; return; }
  if (!D.hdFrom) { D.hdFrom = here; return; }
  if (metres(D.hdFrom, here) >= 12) { D.hd = bearingDeg(D.hdFrom, here); D.hdFrom = here; D.hdReal = true; }
}
function turnGuideMap(now = false) {
  const D = state.plan.drive, el = $('#guideMap'), frame = $('#guideFrame');
  if (!D || !el || !frame || D.hd == null) return;
  // keep turning the short way round (e.g. 350° to 10° turns 20°, not 340°)
  const prev = D.turned ?? D.hd;
  let next = prev + ((((D.hd - prev) % 360) + 540) % 360 - 180);
  if (Math.abs(next - prev) < 2 && D.turned != null) next = prev; // ignore tiny wobbles
  D.turned = next;
  frame.classList.toggle('instant', now);
  el.style.transform = `rotate(${-next}deg)`;
  el.style.setProperty('--hd', `${next}deg`); // stop numbers stay the right way up
  frame.style.setProperty('--hd', `${-next}deg`); // the N on the compass points north
}
window.addEventListener('resize', () => { if (state.plan.drive && $('#guideFrame')) setTimeout(sizeGuideMap, 200); });

function onArrive() {
  const P = state.plan, D = P.drive, t = driveTarget(), r = P.routes[P.chosen];
  D.arrived = true;
  try { navigator.vibrate && navigator.vibrate([200, 100, 200]); } catch (e) { /* none */ }
  if (t.kind === 'home') {
    speak(`${P.back ? "You're back at the start" : "You're at your finish"}. That's the lot. Merry Christmas!`);
    return showArrival(`<div class="label">All done</div><h1>You're back!</h1><p style="margin:0">You saw ${sawText()}. Merry Christmas!</p>
      <button class="btn go wide" type="button" id="arrNext">Finish</button>`, () => { P.driveAt++; endDrive(); });
  }
  const d = t.d, k = P.driveAt, last = k === r.stops.length - 1;
  setSeen(d.id, true); // you've been there, so it's ticked off on the All lights map
  const radio = (d.features || []).includes('radio'), station = radio ? radioStation(d.notes) : '';
  speak(`You've arrived at stop ${k + 1}, ${d.address}.${station ? ` Tune your radio to ${station.replace(/\bFM\b/, 'F M').replace(/\bAM\b/, 'A M')}.` : radio ? ' Tune your car radio.' : ''} Enjoy the lights!`);
  const nextLabel = last ? (P.back ? 'Head back to the start ›' : finishAt() ? 'Head to the finish ›' : 'Finish') : `Next stop ›`;
  showArrival(`
    <div class="label">You're here · Stop ${k + 1} of ${r.stops.length}</div>
    <h1 class="where">${esc(d.address)}</h1>
    <div class="muted" style="font-weight:700;font-size:1.1rem">${esc(d.suburb)}</div>
    ${radio ? `<div class="radiobanner" role="note">${RADIO_ICON}<div>${station ? `<span>Tune to</span><b>${esc(station)}</b>` : `<b>Tune your car radio</b><span>The station's in the notes below</span>`}</div></div>` : ''}
    <div class="sz">${dispTags(d)}</div>
    ${d.notes ? `<p style="margin:0;font-size:1.1rem">${esc(d.notes)}</p>` : ''}
    <button class="btn go wide" type="button" id="arrNext">${nextLabel}</button>
    <button class="btn wide" type="button" id="arrStay">Stay a bit longer</button>
    <p class="note" style="text-align:center">${last ? '' : "When you drive off, we'll move on to the next stop by ourselves."}</p>`,
    () => (last && !finishAt() ? (P.driveAt++, endDriveDone()) : advance()));
}

function dispTags(d) {
  return [`<span class="tag gold">${stars(d.size)} ${sizeName(d.size)}</span>`,
    d.viewing === 'walk' ? '<span class="tag">Park and walk</span>' : '<span class="tag">Drive past</span>',
    ...(d.features || []).map(f => `<span class="tag">${esc(FEATURES[f] || f)}</span>`)].join('');
}

function showArrival(html, onNext) {
  closeArrival();
  const o = document.createElement('div');
  o.id = 'arrival'; o.className = 'overlay'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true');
  o.innerHTML = `<div class="card arrive">${html}</div>`;
  document.body.append(o);
  $('#arrNext', o).onclick = () => { closeArrival(); onNext(); };
  const stay = $('#arrStay', o); if (stay) stay.onclick = closeArrival;
}
function closeArrival() { const o = $('#arrival'); if (o) o.remove(); }

function advance() {
  const P = state.plan, D = P.drive; if (!D) return;
  closeArrival();
  P.driveAt++;
  Object.assign(D, { guide: null, line: null, arrived: false, noRoute: false, loading: false });
  headToNext('');
}

// Before heading to a stop, check it's still worth going: switched off tonight by its owner, or off by the
// time we'd get there? Then skip it, say why, and go to the next one.
async function headToNext(say, render = true) {
  const P = state.plan, D = P.drive; if (!D) return;
  D.loading = false;
  // Stops that will be dark by the time we get there are skipped straight away (worked out on the phone, no waiting)
  for (;;) {
    const t = driveTarget();
    if (!t || t.kind === 'home') break;
    const prev = P.driveAt > 0 ? P.routes[P.chosen].stops[P.driveAt - 1].display : P.start;
    const why = closedBy(t.d, D.pos || [prev.lat, prev.lng]);
    if (!why) break;
    say += why + ' '; D.skipped++; P.driveAt++; toast(why);
  }
  const t = driveTarget();
  if (!t) { speak(say); return endDriveDone(); }
  let extra = '';
  if (t.kind === 'stop') {
    const h = parseHours(t.d.hours), now = new Date(), c = nightMinutes(now.getHours() * 60 + now.getMinutes());
    if (h && !daytime(now.getHours() * 60) && c < h.on - 2) extra = ` Its lights come on at ${clockText(h.on)}.`;
  }
  speak(say + (t.kind === 'home' ? (P.back ? 'Heading back to the start.' : `Heading to your finish, ${t.d.title}.`) : `Heading to stop ${P.driveAt + 1}, ${t.d.address}.${extra}`));
  if (P.step === 'drive') renderPlan();
  if (render) scrollTop();
  if (D.pos) loadLeg(); // directions straight away
  if (t.kind !== 'stop') return;
  // Meanwhile, check with the database that it's still on (switched off tonight, or taken off the map).
  // If not, skip it and say why; if there's no signal, carry on with what we know.
  const at = P.driveAt, why = await stillOn(t.d);
  if (!why || state.plan.drive !== D || P.driveAt !== at || D.arrived) return;
  D.skipped++; P.driveAt++; toast(why);
  Object.assign(D, { guide: null, line: null, arrived: false, noRoute: false, loading: false });
  headToNext(why + ' ');
}

// Off by the time we'd get there (from its hours and a rough drive time)
function closedBy(d, from) {
  const h = parseHours(d.hours), now = new Date(), c = now.getHours() * 60 + now.getMinutes();
  if (!h || daytime(c)) return '';
  const eta = (metres(from, [d.lat, d.lng]) * 1.4 / 1000 / 32) * 60 * CONFIG.slowDriving + 1; // minutes, roughly
  return nightMinutes(c) + eta > h.off - LAST_CALL ? `${d.address} switches its lights off at ${clockText(h.off)}, so we'll skip it.` : '';
}

// Still on tonight, according to the database? ('' = yes, or we couldn't check)
async function stillOn(d) {
  const S = state.store;
  let fresh;
  try { fresh = S && S.getDisplay ? await Promise.race([S.getDisplay(d.id), new Promise(r => setTimeout(() => r(undefined), 8000))]) : undefined; }
  catch (e) { fresh = undefined; } // no signal: go on what we know
  if (fresh === null) return `${d.address} isn't on the map any more, so we'll skip it.`;
  if (fresh && offTonight(fresh)) return `${d.address} has switched its lights off tonight, so we'll skip it.`;
  if (fresh && parseHours(fresh.hours)?.off !== parseHours(d.hours)?.off) { const why = closedBy(fresh, state.plan.drive?.pos || [d.lat, d.lng]); if (why) return why; }
  return '';
}

const sawText = () => { const P = state.plan, k = P.routes[P.chosen].count - (P.drive?.skipped || 0); return k === 1 ? '1 display' : `${k} displays`; };
function endDriveDone() {
  const P = state.plan, saw = sawText();
  if (P.drive && P.drive.watch != null) navigator.geolocation.clearWatch(P.drive.watch);
  keepAwake(false); closeArrival();
  P.drive = null; P.step = 'drive-done';
  const v = $('#view-plan');
  v.className = 'view';
  v.innerHTML = `<div class="card"><h1>That's the lot!</h1><p style="margin:0">You saw ${saw}. Merry Christmas!</p>
    <button class="btn go wide" type="button" id="again">Plan another drive</button></div>`;
  $('#again', v).onclick = () => { P.step = 'form'; renderPlan(); };
}

function renderDrive(v) {
  const P = state.plan, D = P.drive, r = P.routes[P.chosen], k = P.driveAt, t = driveTarget();
  if (!D || !t) return endDriveDone();
  if (D.manual) return renderDriveManual(v);
  v.className = 'view drive';
  const title = t.kind === 'home' ? (P.back ? 'Back to the start' : 'To the finish') : `Stop ${k + 1} of ${r.stops.length}`;
  v.innerHTML = `
    <div class="card-head"><span class="of">${title}</span>${nightBtn()}<button class="linkbtn" style="color:#fff" type="button" id="endDrive">End drive</button></div>
    <div class="dots">${r.stops.map((_, i) => `<i class="${i < k ? 'done' : i === k ? 'now' : ''}"></i>`).join('')}</div>
    <div class="instr" id="instr" aria-live="polite"><div class="arrowbox" id="arrow">${arrowSVG('straight')}</div>
      <div class="instr-txt"><div class="dist" id="dist"></div><div class="what" id="what">${D.pos ? 'Getting directions…' : 'Finding where you are…'}</div></div></div>
    <div class="map guide headup leaflet-container" id="guideFrame">
      <div class="guiderot" id="guideMap"></div>
      <svg class="guidecar" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="18" fill="#fff"/><path d="M20 7 30 31 20 25 10 31z" fill="#1a73e8"/></svg>
      <div class="guidecompass" aria-hidden="true"><svg viewBox="0 0 40 40"><path d="M20 3 25 15H15z" fill="#c62828"/><text x="20" y="30" text-anchor="middle" font-size="14" font-weight="800" fill="#c62828" font-family="Inter,system-ui,sans-serif">N</text></svg></div>
    </div>
    <div class="card destcard">
      <div class="label">${t.kind === 'home' && P.back ? 'Heading back to' : 'Heading to'}</div>
      <b class="dest-name">${esc(t.d.address)}</b>
      <small>${esc(t.kind === 'home' ? '' : t.d.suburb + ' · ')}<span id="destAway"></span></small>
    </div>
    <div class="row2">
      <button class="btn" type="button" id="skipStop">${t.kind === 'home' ? 'Finish here' : 'Skip this stop'}</button>
      ${mapsButton(t.d, 'btn', 'Open maps')}
    </div>
    ${mapsNote()}
    <button class="btn wide" type="button" id="voiceBtn" aria-pressed="${D.voice}">${D.voice ? '🔊 Voice is on' : '🔇 Voice is off'}</button>`;
  $('#endDrive', v).onclick = endDrive;
  $('#skipStop', v).onclick = () => (t.kind === 'home' ? endDriveDone() : advance());
  $('#voiceBtn', v).onclick = e => { D.voice = !D.voice; if (!D.voice) try { speechSynthesis.cancel(); } catch (x) { /* none */ } renderDrive(v); };
  // The map turns with the car: it can't be dragged, and pinching zooms around the car
  state.maps.guide = makeMap($('#guideMap', v), { center: D.pos || [t.d.lat, t.d.lng], zoom: 16, guide: true });
  sizeGuideMap(); turnGuideMap(true);
  D.layer = null;
  drawGuideMap(true);
  if (D.pos && !D.guide && !D.loading) loadLeg(); else updateGuide();
}

// When the phone won't share its location: one stop at a time, with the phone's maps app doing the directions
function renderDriveManual(v) {
  const P = state.plan, r = P.routes[P.chosen], k = P.driveAt, t = driveTarget(), d = t.d;
  v.className = 'view drive';
  v.innerHTML = `
    <div class="card-head"><span class="of">${t.kind === 'home' ? (P.back ? 'Back to the start' : 'To the finish') : `Stop ${k + 1} of ${r.stops.length}`}</span>${nightBtn()}<button class="linkbtn" style="color:#fff" type="button" id="endDrive">End drive</button></div>
    <div class="dots">${r.stops.map((_, i) => `<i class="${i < k ? 'done' : i === k ? 'now' : ''}"></i>`).join('')}</div>
    ${P.drive.denied ? '<p class="estimate">Location is turned off for this app, so it can\'t guide you or tell when you\'ve arrived. Your maps app will do the directions; come back and tap Next stop at each one.</p>' : ''}
    <div class="card"><p class="where">${esc(d.address)}</p>
      ${t.kind === 'stop' ? `<div class="muted" style="font-weight:700;font-size:1.15rem">${esc(d.suburb)}</div><div class="sz">${dispTags(d)}</div>${d.notes ? `<p style="margin:0;font-size:1.1rem">${esc(d.notes)}</p>` : ''}` : ''}</div>
    ${mapsButton(d)}
    ${mapsNote()}
    <div class="row2"><button class="btn" type="button" id="prevStop" ${k === 0 ? 'disabled' : ''}>‹ Back</button>
      <button class="btn" type="button" id="nextStop" style="font-weight:800">${t.kind === 'home' ? 'Finish' : 'Next stop ›'}</button></div>`;
  $('#endDrive', v).onclick = endDrive;
  $('#prevStop', v).onclick = () => { P.driveAt = Math.max(0, k - 1); renderDriveManual(v); };
  $('#nextStop', v).onclick = () => { P.driveAt++; driveTarget() ? renderDriveManual(v) : endDriveDone(); };
}

let wakeLock = null;
async function keepAwake(on) {
  try {
    if (on && 'wakeLock' in navigator) wakeLock = await navigator.wakeLock.request('screen');
    else if (!on && wakeLock) { await wakeLock.release(); wakeLock = null; }
  } catch (e) { /* not supported or refused: fine */ }
}
// The phone drops the keep-awake when you switch apps; take it back when you return mid-drive
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && state.plan.drive) keepAwake(true); });

/* =================================================================== ALL LIGHTS */
// What the dots mean, with tonight's numbers. Before any display has started for the season, every dot is red
// (so people can see what's coming), and the key says so instead.
function mapKey() {
  const all = state.displays; if (!all.length) return '';
  if (preSeason()) {
    const first = all.map(d => d.from).filter(Boolean).sort()[0];
    return `<div class="mapkey"><div class="kbox"><span class="kdot on"></span><span class="ktext"><span>${all.length}</span><span>${all.length === 1 ? 'display' : 'displays'}${first ? ` · from ${esc(longDate(first))}` : ''}</span></span></div></div>`;
  }
  const on = all.filter(d => onTonight(d)).length, off = all.length - on;
  return `<div class="mapkey" role="note" aria-label="${on} displays on tonight, ${off} off tonight">
    <div class="kbox"><span class="kdot on"></span><span class="ktext"><span>${on}</span><span>On Tonight</span></span></div>
    <div class="kbox"><span class="kdot off"></span><span class="ktext"><span>${off}</span><span>Off Tonight</span></span></div></div>`;
}
// "2026-12-01" -> "1 December"
const longDate = iso => { const [y, m, d] = String(iso).split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString('en-AU', { day: 'numeric', month: 'long' }); };
// Why a display is off tonight, in the owner's own terms ('' if it's on)
function whyOff(d) {
  if (offTonight(d)) return 'Switched off tonight by the owner (bad weather, or a problem with the lights).';
  if (preSeason() || litTonight(d)) return '';
  const t = isoDay(new Date());
  if (d.from && d.from > t) return `Lights on from ${longDate(d.from)}.`;
  if (d.until && d.until < t) return 'Finished for this year.';
  return '';
}

function renderMapTab() {
  const v = $('#view-map');
  if (state.near) return renderNearMe(v);
  const subs = suburbsWithCounts();
  const filter = state.mapFilter || '';
  const shown = state.displays.filter(d => !filter || d.suburb === filter);
  v.innerHTML = `
    <h1>All the lights</h1>
    ${mapKey()}
    ${state.displays.length ? `<button class="btn wide" type="button" id="nearBtn">${ICON.locate}Near me now</button>` : ''}
    <div class="mapwrap"><div class="map tall" id="allMap"></div>
      ${state.displays.length ? '<button class="btn fullbtn" type="button" id="fullView">⤢ See full view</button>' : ''}</div>
    ${state.displays.length > 1 ? `<div class="morehint" aria-hidden="true">More below<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg></div>` : ''}
    <div id="sheet"></div>
    ${state.displays.length ? '' : `<div class="card"><h2>The ${new Date().getFullYear()} lights are coming!</h2>
      <p class="note" style="margin:0">No displays on the map yet. Got lights up? Add them so everyone can find you.</p>
      <a class="btn go wide" href="#add">Add my lights</a></div>`}
    <select id="subFilter" aria-label="Show suburb">
      <option value="">Every suburb (${state.displays.length})</option>
      ${subs.map(([s, n]) => `<option value="${esc(s)}" ${s === filter ? 'selected' : ''}>${esc(s)} (${n})</option>`).join('')}
    </select>
    <ul class="blist" id="dispList">${listHTML(shown)}</ul>
    ${state.displays.length ? `<div class="card printcard"><h2>Prefer paper?</h2>
      <p class="note" style="margin:0">Get every display as a neat list, sorted by suburb, to print or email to yourself.</p>
      <button class="btn go wide" type="button" id="printList">${ICON.printer}Print or save the list</button></div>` : ''}`;
  const pl = $('#printList', v);
  if (pl) pl.onclick = () => printList(pl);
  const map = state.maps.all = makeMap($('#allMap', v), { twoFinger: true });
  const markers = new Map();
  const spots = spreadPositions(shown);
  for (const d of shown) {
    const m = L.marker(spots.get(d.id) || [d.lat, d.lng], { icon: lightIcon(d), keyboard: false }).addTo(map);
    m.on('click', () => showSheet(d, true));
    markers.set(d.id, m);
  }
  // Every suburb: at least a whole-of-Toowoomba view, so new visitors see there's more than one street.
  // One suburb picked: suburb level. (Tapping a display in the list still zooms right in on it.)
  if (shown.length) fitTo(map, shown, filter ? SUBURB_ZOOM : TOWN_ZOOM);
  else map.setView(CONFIG.center, TOWN_ZOOM);
  $('#subFilter', v).onchange = e => { state.mapFilter = e.target.value; renderMapTab(); };
  const fv = $('#fullView', v);
  if (fv) fv.onclick = openAllFull;
  const nb = $('#nearBtn', v);
  if (nb) nb.onclick = () => { state.near = { hideSeen: false }; renderMapTab(); scrollTop(); };
  $('#dispList', v).onclick = e => {
    const b = e.target.closest('[data-id]'); if (!b) return;
    const d = state.displays.find(x => x.id === b.dataset.id);
    map.setView([d.lat, d.lng], 16); showSheet(d); // pops up over the list, so the page doesn't move
  };
  // Came from "Near me now": open that display
  if (state.mapFocus) {
    const d = state.displays.find(x => x.id === state.mapFocus); state.mapFocus = null;
    if (d) { map.setView([d.lat, d.lng], 16); showSheet(d); }
  }
  // A display's card. On the All lights page it pops up from the bottom of the screen, always in the same
  // place, over the list (which stays where it was). In "See full view" it sits at the bottom of the map.
  function showSheet(d, bringIntoView = false, host = null, onSeen = null) {
    const pop = !host;
    const seenBtn = () => (pop ? `${ICON.tick}Seen it` : seen.has(d.id) ? `${ICON.tick}Seen it` : `${ICON.tick}Tick it off: I've seen it`);
    let s = host;
    if (pop) {
      closeDisplayPop();
      s = document.createElement('div');
      s.id = 'dpop'; s.className = 'dpop'; s.setAttribute('role', 'dialog'); s.setAttribute('aria-modal', 'true'); s.setAttribute('aria-label', d.address);
      s.innerHTML = `<div class="dpop-panel">
        <div class="dpop-top"><span class="dpop-grab" aria-hidden="true"></span><button class="btn dpop-close" type="button">Close <span aria-hidden="true">✕</span></button></div>
        <div class="dpop-body">
          ${d.thumb ? `<img class="dphoto blurry" id="sheetPic" src="${esc(d.thumb)}" alt="Photo of the lights at ${esc(d.address)}">` : ''}
          <div><b style="font-size:1.3rem;display:block;line-height:1.25">${esc(d.address)}</b><span class="muted" style="font-weight:600">${esc(d.suburb)}</span></div>
          <div class="sz" style="display:flex;gap:8px;flex-wrap:wrap"><span class="tag gold">${stars(d.size)} ${sizeName(d.size)}</span>
            ${d.viewing === 'walk' ? '<span class="tag">Park and walk</span>' : ''}${(d.features || []).map(f => `<span class="tag">${esc(FEATURES[f] || f)}</span>`).join('')}</div>
          ${whyOff(d) ? `<p class="offline-why"><span class="kdot off"></span><span><b>Off tonight.</b> ${esc(whyOff(d))}</span></p>` : ''}
          ${d.hours ? `<p class="note" style="margin:0">Lights on ${esc(d.hours)}</p>` : ''}
          ${linkButton(d)}
          ${d.notes ? `<p class="dnotes">${esc(d.notes)}</p>` : ''}
        </div>
        <div class="dpop-foot">${mapsButton(d, 'btn go')}
          <button class="btn seenbtn" type="button" id="seenBtn" aria-pressed="${seen.has(d.id)}">${seenBtn()}</button>${mapsNote()}</div>
      </div>`;
      document.body.append(s);
      $('.dpop-close', s).onclick = closeDisplayPop;
      s.onclick = e => { if (e.target === s) closeDisplayPop(); }; // tapped the dimmed list around it
      $('.dpop-close', s).focus({ preventScroll: true });
    } else s.innerHTML = `<div class="card sheet${d.thumb ? ' haspic' : ''}">
      ${d.thumb ? `<img class="dphoto blurry" id="sheetPic" src="${esc(d.thumb)}" alt="Photo of the lights at ${esc(d.address)}">` : ''}
      <button class="x" type="button" aria-label="Close">×</button>
      <div><b style="font-size:1.25rem;display:block;padding-right:50px">${esc(d.address)}</b><span class="muted" style="font-weight:600">${esc(d.suburb)}</span></div>
      <div class="sz" style="display:flex;gap:8px;flex-wrap:wrap"><span class="tag gold">${stars(d.size)} ${sizeName(d.size)}</span>
        ${d.viewing === 'walk' ? '<span class="tag">Park and walk</span>' : ''}${(d.features || []).map(f => `<span class="tag">${esc(FEATURES[f] || f)}</span>`).join('')}</div>
      ${linkButton(d)}
      ${d.notes ? `<p style="margin:0">${esc(d.notes)}</p>` : ''}
      ${whyOff(d) ? `<p class="offline-why"><span class="kdot off"></span><span><b>Off tonight.</b> ${esc(whyOff(d))}</span></p>` : ''}
      ${d.hours ? `<p class="note">Lights on ${esc(d.hours)}</p>` : ''}
      ${mapsButton(d)}${mapsNote()}
      <button class="btn wide seenbtn" type="button" id="seenBtn" aria-pressed="${seen.has(d.id)}">${seenBtn()}</button></div>`;
    if (!pop) $('.x', s).onclick = () => { s.innerHTML = ''; };
    $('#seenBtn', s).onclick = e => {
      const yes = !seen.has(d.id); setSeen(d.id, yes);
      e.currentTarget.setAttribute('aria-pressed', yes); e.currentTarget.innerHTML = seenBtn();
      const m = markers.get(d.id); if (m) m.setIcon(lightIcon(d));
      $('#dispList', v).innerHTML = listHTML(shown);
      if (onSeen) onSeen(d);
      if (yes) toast(`Ticked: ${seenCount()} of ${state.displays.length} seen`);
    };
    // The small preview shows at once; the full photo replaces it when it arrives
    if (d.thumb && state.store) state.store.getPhoto(d.id).then(img => sharpen($('#sheetPic', s), img));
  }

  // "See full view": the map on the whole screen (one finger moves it); tap a dot for its card; Close goes back
  function openAllFull() {
    closeFullMap();
    const o = document.createElement('div');
    o.id = 'fullMap'; o.className = 'fullmap'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true');
    o.innerHTML = `<div class="fullmap-head"><b>All the lights</b><button class="btn" type="button" id="closeMap">Close ✕</button></div>
      <div class="fullmap-map" id="fullMapMap"></div>
      <div class="fulltip" id="fullTip">Tap a dot to see the display. <b>Close</b> to go back to the list.</div>
      <div class="fullsheet" id="fullSheet"></div>`;
    document.body.append(o);
    $('#closeMap', o).onclick = closeFullMap;
    const fm = makeMap($('#fullMapMap', o));
    const fmarkers = new Map();
    for (const d of shown) {
      const m = L.marker(spots.get(d.id) || [d.lat, d.lng], { icon: lightIcon(d), keyboard: false }).addTo(fm);
      m.on('click', () => {
        $('#fullTip', o)?.remove();
        showSheet(d, false, $('#fullSheet', o), x => { const k = fmarkers.get(x.id); if (k) k.setIcon(lightIcon(x)); });
      });
      fmarkers.set(d.id, m);
    }
    if (shown.length) fitTo(fm, shown, filter ? SUBURB_ZOOM : 13);
    else fm.setView(CONFIG.center, TOWN_ZOOM);
    setTimeout(() => $('#fullTip', o)?.classList.add('gone'), 4500);
  }
}

// ---------- The printable list (PDF): print it, email it to yourself, or save it ----------
async function printList(btn) {
  const before = btn.innerHTML;
  btn.disabled = true; btn.textContent = 'Making your list…';
  let blob;
  try { blob = await (await import('./printlist.js')).makeListPdf(state.displays, FEATURES); }
  catch (e) { console.error(e); toast("Couldn't make the list just now. Check you have signal and try again."); }
  btn.disabled = false; btn.innerHTML = before;
  if (!blob) return;
  const name = 'Toowoomba-Christmas-Lights-list.pdf';
  const file = new File([blob], name, { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  let canShare = false;
  try { canShare = !!(navigator.canShare && navigator.canShare({ files: [file] })); } catch (e) { canShare = false; }
  const save = () => { const a = document.createElement('a'); a.href = url; a.download = name; document.body.append(a); a.click(); a.remove(); };
  const share = async () => { try { await navigator.share({ files: [file], title: 'Toowoomba Christmas Lights: the list' }); } catch (e) { if (e.name !== 'AbortError') save(); } };
  const n = state.displays.length;
  popup(`<h2>Your list is ready</h2>
    <p style="margin:0">${n === 1 ? 'The <b>1 display</b>' : `All <b>${n} displays</b>`}, sorted by suburb.</p>
    ${canShare ? `<p class="note" style="margin:0"><b>Print it</b> and <b>Email it</b> open your phone's share menu. Tap <b>Print</b> there, or <b>Mail</b> to send it to yourself.</p>` : ''}`,
    [{ id: 'print', text: `${ICON.printer}Print it`, cls: 'go' }, { id: 'email', text: 'Email it to myself', cls: 'primary' },
      { id: 'save', text: 'Save it to my phone' }, { id: 'close', text: 'Close' }],
    id => {
      if (id === 'close') return;
      if (canShare && id !== 'save') return share();
      if (id === 'print') { if (!window.open(url, '_blank')) save(); return; }
      save();
      if (id === 'email') toast('Saved. Attach it to an email to yourself.');
    });
  setTimeout(() => URL.revokeObjectURL(url), 10 * 60000);
}

// ---------- Near me now: the displays closest to where you are, nearest first ----------
function renderNearMe(v) {
  const N = state.near;
  v.innerHTML = `<button class="back" type="button" id="nearBack">‹ Back to the map</button>
    <h1>Near me now</h1><p class="note" id="nearNote">Finding where you are…</p><div id="nearOut"></div>`;
  $('#nearBack', v).onclick = () => { state.near = null; renderMapTab(); scrollTop(); };
  const draw = () => {
    if (state.near !== N || state.tab !== 'map') return;
    let list = state.displays.map(d => ({ d, m: metres(N.me, [d.lat, d.lng]) * 1.3 })).sort((a, b) => a.m - b.m); // roughly, along the roads
    const far = list.length && list[0].m > 60000;
    if (N.hideSeen) list = list.filter(x => !seen.has(x.d.id));
    list = list.slice(0, 20);
    $('#nearNote', v).textContent = far ? "You're a long way from Toowoomba, but here are the closest." : 'Closest first, from where you are now. Tap one to see it on the map.';
    const pics = list.some(x => x.d.thumb);
    $('#nearOut', v).innerHTML = `
      <div class="seg" role="group" aria-label="Which displays" style="margin-bottom:12px">
        <button type="button" data-near="all" aria-pressed="${!N.hideSeen}">Closest</button>
        <button type="button" data-near="hide" aria-pressed="${!!N.hideSeen}">Hide ones I've seen</button></div>
      <ul class="list" id="nearList">${list.map(({ d, m }) => { const f = fmtDist(m);
        return `<li><button class="lrow${pics ? ' withpic' : ''}" type="button" data-id="${esc(d.id)}">${pics ? thumbHTML(d) : ''}
          <span><b>${esc(d.address)}</b><small><span class="dist">${f.n} ${f.u}</span> · about ${driveMins(m)} min drive · ${esc(d.suburb)}${offTonight(d) ? ' · <b>off tonight</b>' : ''}</small></span>
          ${seen.has(d.id) ? `<span class="seentick" aria-label="Seen">${ICON.tick}</span>` : `<span class="stars">${stars(d.size)}</span>`}</button></li>`; }).join('')
        || `<li class="group">${N.hideSeen ? "You've seen them all. Nice work!" : 'No displays yet'}</li>`}</ul>
      <button class="btn wide" type="button" id="nearAgain" style="margin-top:12px">${ICON.locate}Update for where I am now</button>`;
    $$('[data-near]', v).forEach(b => b.onclick = () => { N.hideSeen = b.dataset.near === 'hide'; draw(); });
    $('#nearList', v).onclick = e => {
      const b = e.target.closest('[data-id]'); if (!b) return;
      state.near = null; state.mapFocus = b.dataset.id; renderMapTab(); scrollTop();
    };
    $('#nearAgain', v).onclick = () => { renderNearMe(v); };
  };
  if (!navigator.geolocation) { $('#nearNote', v).textContent = "This phone can't share where you are."; return; }
  navigator.geolocation.getCurrentPosition(p => { N.me = [p.coords.latitude, p.coords.longitude]; draw(); }, () => {
    if (state.near !== N) return;
    $('#nearNote', v).textContent = "We couldn't find where you are. Check Location is turned on for your browser (on iPhone: Settings, Privacy & Security, Location Services, Safari Websites), then try again.";
    $('#nearOut', v).innerHTML = `<button class="btn primary wide" type="button" id="nearRetry">${ICON.locate}Try again</button>`;
    $('#nearRetry', v).onclick = () => renderNearMe(v);
  }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 });
}

// Rough minutes by car: slow in town streets, quicker on the open road
const driveMins = m => Math.max(1, Math.round(m <= 3000 ? m / 400 : 7.5 + (m - 3000) / 1000));

const thumbHTML = d => (d.thumb ? `<img class="lthumb" src="${esc(d.thumb)}" alt="">` : `<span class="lthumb none">${ICON.picture}</span>`);

// One suburb's displays with each street's together: the street with the biggest display first,
// then down each street in house-number order ("4 Sprott St, 12 Sprott St, 30 Sprott St, then the next street")
const ROAD_WORDS = { st: 'street', rd: 'road', ct: 'court', crt: 'court', cr: 'crescent', cres: 'crescent', ave: 'avenue', av: 'avenue',
  dr: 'drive', pl: 'place', cl: 'close', tce: 'terrace', pde: 'parade', cct: 'circuit', ln: 'lane', hwy: 'highway', gr: 'grove', gve: 'grove' };
function streetOf(address) {
  const m = String(address || '').trim().match(/^(?:(?:unit|u|lot|shop)\s*)?([0-9]+[a-z]?(?:\s*[\/-]\s*[0-9]+[a-z]?)*)\s+(.+)$/i);
  const rest = (m ? m[2] : String(address || '')).toLowerCase().replace(/[.,]/g, ' ').split(/\s+/).filter(Boolean).map(w => ROAD_WORDS[w] || w).join(' ');
  const nums = m ? m[1].split(/[\/-]/).map(x => parseInt(x, 10)) : [];
  return { street: rest, num: nums.length ? nums[nums.length > 1 && /\//.test(m[1]) ? 1 : 0] : Infinity };
}
function byStreet(list) {
  const streets = new Map();
  for (const d of list) { const k = streetOf(d.address).street; if (!streets.has(k)) streets.set(k, []); streets.get(k).push(d); }
  const best = ds => Math.max(...ds.map(d => d.size || 0));
  return [...streets.entries()]
    .sort(([ka, a], [kb, b]) => best(b) - best(a) || b.length - a.length || ka.localeCompare(kb))
    .flatMap(([, ds]) => ds.sort((a, b) => streetOf(a.address).num - streetOf(b.address).num || b.size - a.size));
}
function listHTML(list) {
  if (!list.length) return '<li class="bhead"><h3>No displays yet</h3></li>';
  const by = new Map(); // no photos in this list: the photo shows on the display's card
  for (const d of list) { if (!by.has(d.suburb)) by.set(d.suburb, []); by.get(d.suburb).push(d); }
  return [...by.keys()].sort().map(s => `<li class="bhead"><h3>${esc(s)}</h3><span>${by.get(s).length} display${by.get(s).length > 1 ? 's' : ''}</span></li>` + byStreet(by.get(s)).map(d => {
    const st = listStatus(d);
    return `<li><button class="brow" type="button" data-id="${esc(d.id)}"><span class="kdot ${st.on ? 'on' : 'off'}" aria-hidden="true"></span><span><b>${esc(d.address)}</b><small>${esc(st.text)} · ${sizeName(d.size)}</small></span>${seen.has(d.id) ? `<span class="seentick" aria-label="Seen">${ICON.tick}</span>` : `<span class="stars">${stars(d.size)}</span>`}</button></li>`;
  }).join('')).join('');
}
// The red or grey dot (same as the map) and a few words for one display in the All lights list
function listStatus(d) {
  const t = isoDay(new Date());
  if (offTonight(d)) return { on: false, text: 'Off tonight' };
  if (litTonight(d)) return { on: true, text: 'On tonight' };
  if (d.from && d.from > t) return { on: preSeason(), text: `Starts ${fmtDate(d.from)}` };
  return { on: false, text: 'Finished for this year' };
}

/* =================================================================== ADD MY LIGHTS */
// ---------- The display form: adding a display, editing your own, or an admin editing any ----------
// mode: 'new' | 'edit' (the person who added it) | 'admin'
// Once a display is approved, its owner's changes go straight onto the map, except a change of address
// (a different address or suburb, or the dot moved more than about 50 m), which goes back for a check.
const PIN_NUDGE = 0.0005; // about 50 m: moving the dot onto the right house isn't a new address (matches firestore.rules)
const sameText = (a, b) => String(a || '').trim().replace(/\s+/g, ' ').toLowerCase() === String(b || '').trim().replace(/\s+/g, ' ').toLowerCase();
const addressChanged = (before, after) => !sameText(before.address, after.address) || !sameText(before.suburb, after.suburb)
  || Math.abs(after.lat - before.lat) >= PIN_NUDGE || Math.abs(after.lng - before.lng) >= PIN_NUDGE;

// The owner's website or Facebook page, as a button on their display's card (opens in a new tab)
function linkButton(d) {
  const href = normLink(d.link);
  if (!href) return '';
  return `<div class="dlink"><a class="btn wide linkout" href="${esc(href)}" target="_blank" rel="noopener nofollow ugc">${ICON.link}<span>${esc(d.linkTitle || 'Visit our website')}</span></a>
    <small>Opens ${esc(linkShort(href))}</small></div>`;
}

// A smaller preview (48 x 36) from an older, bigger one: for the "Tidy up photos" button
async function smallThumb(src) {
  const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
  const c = document.createElement('canvas'); c.width = 48; c.height = 36;
  c.getContext('2d').drawImage(img, 0, 0, 48, 36);
  let q = 0.6, out = '';
  do { out = c.toDataURL('image/jpeg', q); q -= 0.1; } while (out.length > THUMB_SMALL && q > 0.2);
  return out.startsWith('data:image/jpeg') && out.length < src.length ? out : null;
}
// A big photo spot shows the small preview blurred, then the sharp photo once it has loaded
function sharpen(img, full) {
  if (!img || !full) return;
  const pre = new Image();
  pre.onload = () => { img.src = full; img.classList.remove('blurry'); };
  pre.src = full;
}

// A photo from the camera or library, made small enough to send: the full photo (up to about 1000 pixels
// across, under 350 KB) and a small preview for lists (128 × 96). Done on the phone, so nothing big is uploaded.
async function photoFromFile(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const W = img.naturalWidth, H = img.naturalHeight;
    if (!W || !H) throw new Error('empty picture');
    const draw = (w, h, sx, sy, sw, sh, q) => {
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      c.getContext('2d').drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
      return c.toDataURL('image/jpeg', q);
    };
    let side = 1024, q = 0.72, image = '';
    for (let k = 0; k < 10; k++) {
      const s = Math.min(1, side / Math.max(W, H));
      image = draw(Math.round(W * s), Math.round(H * s), 0, 0, W, H, q);
      if (image.length <= PHOTO_MAX) break;
      q -= 0.08; if (q < 0.45) { side = Math.round(side * 0.8); q = 0.65; }
    }
    const r = Math.min(W / 4, H / 3); // the middle of the photo, 4:3
    let thumb = '', tq = 0.6;
    do { thumb = draw(48, 36, (W - r * 4) / 2, (H - r * 3) / 2, r * 4, r * 3, tq); tq -= 0.1; } while (thumb.length > THUMB_SMALL && tq > 0.2);
    if (!image.startsWith('data:image/jpeg') || image.length > PHOTO_MAX || thumb.length > THUMB_MAX) throw new Error('could not shrink');
    return { image, thumb };
  } finally { URL.revokeObjectURL(url); }
}

function displayForm(v, { mode = 'new', initial = null, onSaved, onCancel }) {
  const d = initial || {};
  const F = {
    place: initial ? { title: d.address, line2: d.suburb || '', suburb: d.suburb || '', lat: d.lat, lng: d.lng, hasNumber: true } : null,
    size: d.size || 0, features: new Set(d.features || []), viewing: d.viewing || 'drive',
    photo: undefined // undefined = unchanged, null = taken off, { image, thumb } = a new one
  };
  const [hOn, hOff] = String(d.hours || '7pm – 10pm').split(/\s*–\s*/).map(tidyHour);
  const heading = mode === 'new' ? 'Add your Christmas lights' : mode === 'admin' ? 'Edit this display' : 'Edit your display';
  const wiz = mode === 'new';
  v.innerHTML = `
    ${mode !== 'new' ? '<button class="back" type="button" id="formBack">‹ Back</button>' : ''}
    ${wiz ? '<div class="wizhead" id="wizHead"></div>' : `<h1>${heading}</h1>`}
    ${wiz ? '' : `<p class="note">${mode === 'edit' && d.status === 'approved' ? 'Your changes show straight away. Changing the address means a quick re-check first.'
      : 'Make your changes, then tap Save changes.'}</p>`}
    <form id="addForm" novalidate${wiz ? ' class="wiz" data-step="1"' : ''}>
      <div class="view">
        ${wiz ? `<div class="card w1">
          <h2>What's your name?</h2>
          ${nameFields()}
          <p class="note" style="margin:0">${NAME_NOTE}</p>
          <p class="status err" id="wizErr1" role="status"></p>
        </div>
        <button class="btn go wide w1" type="button" id="wizNext1">Next ›</button>` : ''}
        <div class="card${wiz ? ' w2' : ''}">
          <h2>${mode === 'admin' ? 'Address' : 'Your address'}</h2>
          <div id="addrBox"></div>
          <div id="pinWrap" hidden>
            <div class="map small" id="pinMap"></div>
            <p class="note" id="pinNote" style="margin-top:8px">Is the dot on the house? If not, drag it there.</p>
          </div>
          <div class="field" id="subField" hidden><label for="suburb">Suburb</label><input type="text" id="suburb" maxlength="60" autocomplete="address-level2"></div>
          ${wiz ? '<p class="status err" id="wizErr2" role="status"></p>' : ''}
        </div>
        ${wiz ? `<div class="w2" id="wizFound"></div>
        <button class="btn go wide w2" type="button" id="wizNext2">Next ›</button>
        <button class="btn wide w2" type="button" id="wizBack2">‹ Back</button>
        <div class="card wizpicked" id="wizPicked"></div>` : ''}
        <div class="card">
          <h2>How big is the display?</h2>
          <div class="picker" role="radiogroup" aria-label="Display size">
            ${[1, 2, 3, 4].map(n => `<button type="button" class="pick" role="radio" data-size="${n}" aria-checked="${F.size === n}"><span><b>${SIZES[n].label}</b><small>${SIZES[n].hint}</small></span><span class="stars">${stars(n)}</span></button>`).join('')}
          </div>
        </div>
        <div class="card">
          <h2>What's in it? <span class="muted" style="font-weight:600;font-size:1rem">(tick any)</span></h2>
          <div class="chips" id="featChips">${WHATS_IN_IT.map(k => `<button type="button" class="chip" data-f="${k}" aria-pressed="${F.features.has(k)}">${FEATURES[k]}</button>`).join('')}</div>
          <h2>How do people see it?</h2>
          <div class="seg" role="group" aria-label="How to see it">
            <button type="button" data-view="drive" aria-pressed="${F.viewing === 'drive'}">Drive past</button>
            <button type="button" data-view="walk" aria-pressed="${F.viewing === 'walk'}">Park and walk</button>
          </div>
          <button type="button" class="chip radiochip" id="radioChip" aria-pressed="${F.features.has('radio')}">${RADIO_ICON}Tune your car radio</button>
        </div>
        <div class="card">
          <h2>When is it on?</h2>
          <div class="row2 dates">
            <div class="field"><label for="from">From</label><input type="date" id="from" value="${esc(d.from ?? CONFIG.season.from)}"></div>
            <div class="field"><label for="until">Until</label><input type="date" id="until" value="${esc(d.until ?? CONFIG.season.until)}"></div>
          </div>
          <div class="row2">
            <div class="field"><label for="hFrom">Lights on</label><select id="hFrom">${[...new Set([...HOURS_FROM, hOn].filter(h => clockMinutes(h) != null))].sort((a, b) => clockMinutes(a) - clockMinutes(b)).map(h => `<option ${h === hOn ? 'selected' : ''}>${esc(h)}</option>`).join('')}</select></div>
            <div class="field"><label for="hTo">Lights off</label><select id="hTo">${[...new Set([...HOURS_TO, hOff || '10pm'].filter(h => clockMinutes(h) != null))].sort((a, b) => nightMinutes(clockMinutes(a)) - nightMinutes(clockMinutes(b))).map(h => `<option ${h === (hOff || '10pm') ? 'selected' : ''}>${esc(h)}</option>`).join('')}</select></div>
          </div>
        </div>
        <div class="card" id="photoCard">
          ${cardHead(ICON.camera, 'Add a photo <span class="muted" style="font-weight:600;font-size:1rem">(optional)</span>')}
          <div id="photoBox"></div>
          <input type="file" accept="image/*" capture="environment" id="photoCam" hidden>
          <input type="file" accept="image/*" id="photoPick" hidden>
        </div>
        <div class="card" id="linkCard">
          ${cardHead(ICON.link, 'Website or Facebook page <span class="muted" style="font-weight:600;font-size:1rem">(optional)</span>')}
          <p class="note" style="margin:0">Got a page about your display, a fundraiser or a Facebook page? Add it and people can tap through to it.</p>
          <div class="field"><label for="linkUrl">Web address</label>
            <input id="linkUrl" type="text" inputmode="url" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" maxlength="200" placeholder="e.g. facebook.com/yourpage" value="${esc(d.link || '')}"></div>
          <div class="field"><label for="linkTitle">Button wording</label>
            <input id="linkTitle" type="text" autocomplete="off" maxlength="${LINK_TITLE_MAX}" placeholder="Visit our website" value="${esc(d.linkTitle || '')}"></div>
          <p class="note" style="margin:0">We check every link before it shows.</p>
        </div>
        <div class="card">
          <div class="field"><label for="notes">Anything people should know? <span class="muted" style="font-weight:600">(optional)</span></label>
            <textarea id="notes" maxlength="200" placeholder="e.g. tune to 87.6 FM for the music, Santa visits Saturdays">${esc(d.notes || '')}</textarea></div>
          ${mode === 'new' ? `<label class="check"><input type="checkbox" id="consent"><span>This is my home (or I have the owner's OK), and I'm happy for the address to show on the public map.</span></label>` : ''}
        </div>
        <button class="btn go wide" type="submit" id="addBtn">${mode === 'new' ? 'Add my lights' : 'Save changes'}</button>
        ${mode !== 'new' ? '<button class="btn wide" type="button" id="formCancel">Cancel</button>' : ''}
        <p class="status" id="addStatus" role="status"></p>
      </div>
    </form>`;
  for (const id of ['#formBack', '#formCancel']) { const b = $(id, v); if (b) b.onclick = () => onCancel && onCancel(); }

  let pinMap = null, pin = null, onAddrChange = () => {};
  const box = $('#addrBox', v);
  const drawAddr = () => {
    if (F.place) {
      box.innerHTML = pickedHTML(F.place);
      $('[data-act=change]', box).onclick = () => { F.place = null; $('#pinWrap', v).hidden = true; $('#subField', v).hidden = true; drawAddr(); onAddrChange(); };
      $('#pinWrap', v).hidden = false; $('#subField', v).hidden = false;
      $('#suburb', v).value = F.place.suburb || '';
      const note = $('#pinNote', v);
      if (F.place.typedNumber) {
        note.className = 'pinwarn';
        note.innerHTML = '<b>The map only knows where the street is, not your house.</b> Drag the red dot onto your house, so people stop in the right spot.';
      } else { note.className = 'note'; note.textContent = 'Is the dot on the house? If not, drag it there.'; }
      if (!pinMap) {
        pinMap = makeMap($('#pinMap', v), { center: [F.place.lat, F.place.lng], zoom: 18 });
        pin = L.marker([F.place.lat, F.place.lng], { draggable: true, icon: pinIcon('home', 30) }).addTo(pinMap);
        pin.on('dragend', () => {
          const ll = pin.getLatLng(); F.place.lat = ll.lat; F.place.lng = ll.lng;
          if (F.place.typedNumber) { F.place.typedNumber = false; note.className = 'note'; note.textContent = 'Thanks! Drag it again if it needs a nudge.'; }
        });
      } else { pinMap.setView([F.place.lat, F.place.lng], 18); pin.setLatLng([F.place.lat, F.place.lng]); setTimeout(() => pinMap.invalidateSize(), 50); }
    } else {
      addressBox(box, { placeholder: 'House number and street, e.g. 12 Ruthven St', onPick: p => {
        if (!p.hasNumber) {
          // A street with no number: ask again, with the number in front
          drawAddr();
          const s = $('#addStatus', v); s.className = 'status err';
          s.textContent = `Please type the house number first, e.g. "12 ${p.title}".`;
          toast(`Type the house number first, e.g. 12 ${p.title}`);
          const inp = $('#addrBox input', v); inp.value = ` ${p.title}`; inp.focus(); inp.setSelectionRange(0, 0);
          return;
        }
        $('#addStatus', v).textContent = '';
        F.place = { ...p };
        drawAddr();
        if (p.typedNumber) toast('Now drag the dot onto the house');
        // The keyboard closes and the small map appears, which can leave the page halfway down:
        // bring the address card back to the top once things settle
        if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
        setTimeout(() => {
          const sc = $('#scroller'), card = box.closest('.card');
          if (card) sc.scrollTo({ top: Math.max(0, sc.scrollTop + card.getBoundingClientRect().top - sc.getBoundingClientRect().top - 8), behavior: 'smooth' });
        }, 350);
      } });
    }
  };
  drawAddr();

  // ---- The photo
  const photoBox = $('#photoBox', v);
  let fullPhoto = null; // the existing full photo, once loaded (editing)
  const drawPhoto = () => {
    const src = F.photo ? F.photo.image : F.photo === null ? null : (fullPhoto || d.thumb || null);
    photoBox.innerHTML = src
      ? `<img class="dphoto${src === d.thumb && !fullPhoto ? ' blurry' : ''}" id="photoPrev" src="${esc(src)}" alt="Your photo">
         <p class="note" style="margin:0">${F.photo ? (mode === 'admin' ? 'This photo will show once you save.' : "Looks great! We'll check it before it shows on the map.") : 'This is the photo people see.'}</p>
         <div class="row2"><button class="btn" type="button" data-ph="cam">${ICON.camera}Retake</button><button class="btn danger" type="button" data-ph="remove">Remove</button></div>
         <button class="linkbtn" type="button" data-ph="pick">Choose a different photo</button>`
      : `<p class="note" style="margin:0">A night-time photo with the lights on helps people choose where to go.</p>
         <button class="btn go wide" type="button" data-ph="cam">${ICON.camera}Take a photo</button>
         <button class="btn wide" type="button" data-ph="pick">${ICON.picture}Choose from my photos</button>
         <p class="note" style="margin:0">Please keep people's faces and car number plates out of the photo. We check every photo before it shows.</p>`;
  };
  drawPhoto();
  if (d.thumb && d.id && state.store) state.store.getPhoto(d.id).then(img => { if (img && F.photo === undefined) { fullPhoto = img; drawPhoto(); } });
  photoBox.onclick = e => {
    const b = e.target.closest('[data-ph]'); if (!b) return;
    if (b.dataset.ph === 'remove') { F.photo = null; drawPhoto(); return; }
    const inp = $(b.dataset.ph === 'cam' ? '#photoCam' : '#photoPick', v); inp.value = ''; inp.click();
  };
  for (const id of ['#photoCam', '#photoPick']) $(id, v).onchange = async e => {
    const file = e.target.files && e.target.files[0]; if (!file) return;
    photoBox.innerHTML = '<p class="note" style="margin:0">Getting your photo ready…</p>';
    try { F.photo = await photoFromFile(file); }
    catch (ex) { console.warn(ex); toast("That photo couldn't be used. Try another, or take a new one."); }
    drawPhoto();
    $('#photoCard', v).scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  $$('[data-size]', v).forEach(b => b.onclick = () => { F.size = +b.dataset.size; $$('[data-size]', v).forEach(x => x.setAttribute('aria-checked', x === b)); });
  $('#featChips', v).onclick = e => { const b = e.target.closest('[data-f]'); if (!b) return; const f = b.dataset.f; F.features.has(f) ? F.features.delete(f) : F.features.add(f); b.setAttribute('aria-pressed', F.features.has(f)); };
  $$('[data-view]', v).forEach(b => b.onclick = () => { F.viewing = b.dataset.view; $$('[data-view]', v).forEach(x => x.setAttribute('aria-pressed', x === b)); });
  const notes = $('#notes', v), notesLabel = $('label[for="notes"]', v), plainLabel = notesLabel.innerHTML, plainHint = notes.placeholder;
  const showRadio = () => {
    const on = F.features.has('radio');
    $('#radioChip', v).setAttribute('aria-pressed', on);
    notesLabel.innerHTML = on ? 'Which radio station? <span class="muted" style="font-weight:600">(and anything else people should know)</span>' : plainLabel;
    notes.placeholder = on ? 'e.g. Tune to 87.6 FM. Santa visits Saturdays.' : plainHint;
  };
  $('#radioChip', v).onclick = () => {
    F.features.has('radio') ? F.features.delete('radio') : F.features.add('radio');
    showRadio();
    if (F.features.has('radio') && !notes.value) notes.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };
  showRadio();

  // ---- The wizard: 1 your name, 2 your address (or "welcome back" if it's already on the map), 3 the rest
  const form = $('#addForm', v);
  const owner = () => ({ first: ($('#ownFirst', v)?.value || '').trim(), last: ($('#ownLast', v)?.value || '').trim() });
  const goStep = n => {
    form.dataset.step = n;
    const first = esc(owner().first);
    $('#wizHead', v).innerHTML = `<div class="wizdots">${[1, 2, 3].map(i => `<i class="${i < n ? 'done' : i === n ? 'now' : ''}"></i>`).join('')}</div>
      <div class="wizstep">Step ${n} of 3</div>
      <h1>${n === 1 ? "Let's add your lights" : n === 2 ? `Hi ${first}! Where are your lights?` : 'Tell us about your display'}</h1>
      <p class="note on-page">${n === 1 ? "It's free. Your display shows on the map once it's been checked." : n === 2 ? 'Start typing your address and pick it from the list.' : `Nearly done, ${first}.`}</p>`;
    if (n === 3) $('#wizPicked', v).innerHTML = `<div class="wizaddr">${ICON.pin}<div><b>${esc(F.place.title)}</b><small>${esc($('#suburb', v).value.trim() || F.place.suburb || '')}</small></div>
      <button class="linkbtn" type="button" id="wizChange">Change</button></div>`;
    if (n === 3) $('#wizChange', v).onclick = () => goStep(2);
    if (n === 2 && pinMap) setTimeout(() => pinMap.invalidateSize(), 60);
    scrollTop();
  };
  if (wiz) {
    goStep(1);
    const found = $('#wizFound', v), next2 = $('#wizNext2', v);
    onAddrChange = () => { found.innerHTML = ''; next2.hidden = false; $('#wizErr2', v).textContent = ''; };
    $('#wizNext1', v).onclick = () => {
      const o = owner();
      if (!o.first || !o.last) { $('#wizErr1', v).textContent = !o.first ? 'Please type your first name.' : 'Please type your last name.'; ($('#' + (!o.first ? 'ownFirst' : 'ownLast'), v)).focus(); return; }
      $('#wizErr1', v).textContent = ''; onAddrChange(); goStep(2);
    };
    ['#ownFirst', '#ownLast'].forEach(q => { $(q, v).oninput = () => { $('#wizErr1', v).textContent = ''; }; });
    $('#wizBack2', v).onclick = () => goStep(1);
    next2.onclick = async () => {
      if (!F.place) { $('#wizErr2', v).textContent = 'Type your address and pick it from the list.'; box.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
      const twin = state.displays.find(o => sameAddress(o, F.place));
      if (!twin) { goStep(3); return; }
      // Already on the map: is it theirs?
      next2.disabled = true; next2.textContent = 'Checking…';
      let mine;
      try { mine = await (await state.storeReady).claim(twin.id, owner()); }
      catch (ex) { console.warn(ex); $('#wizErr2', v).textContent = "Couldn't check just now. Check you have signal and try again."; }
      next2.disabled = false; next2.textContent = 'Next ›';
      if (mine === undefined) return;
      next2.hidden = true;
      found.innerHTML = mine
        ? `<div class="card welcome"><h2>Welcome back, ${esc(owner().first)}!</h2>
            <p style="margin:0">${esc(twin.address)} is already on the map, and it's yours.</p>
            <button class="btn go wide" type="button" id="showMine">Show my display</button></div>`
        : `<div class="card"><h2>${esc(twin.address)} is already on the map</h2>
            <p style="margin:0">It was added under a different name, so we can't open it here.</p>
            <p class="note" style="margin:0">Check the spelling of your first and last name, or message us on Facebook.</p>
            <button class="btn wide" type="button" id="fixName">‹ Change my name</button></div>`;
      if (mine) $('#showMine', v).onclick = () => { state.add.done = false; renderAdd(); scrollTop(); };
      else $('#fixName', v).onclick = () => goStep(1);
      found.scrollIntoView({ behavior: 'smooth', block: 'center' });
    };
  }

  $('#addForm', v).onsubmit = async e => {
    e.preventDefault();
    if (wiz && form.dataset.step !== '3') { // the keyboard's Go button on steps 1 and 2 means Next
      if (form.dataset.step === '1') $('#wizNext1', v).click(); else if (!$('#wizNext2', v).hidden) $('#wizNext2', v).click();
      return;
    }
    const status = $('#addStatus', v);
    const err = (msg, el) => { status.className = 'status err'; status.textContent = msg; if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' }); };
    if (!F.place) return err('Type the address and pick it from the list.', box);
    if (!F.size) return err('Choose how big the display is.', $('.picker', v));
    if (mode === 'new' && !$('#consent', v).checked) {
      status.textContent = '';
      return popup(`<h2>Is this your home?</h2>
        <p style="margin:0">We can only show an address on the public map if it's your home, or you have the owner's OK.</p>
        <p style="margin:0;font-weight:700">${esc(F.place.title)}${F.place.suburb ? ', ' + esc(F.place.suburb) : ''}</p>`,
        [{ id: 'yes', text: "Yes, it's my home. Add my lights", cls: 'go' }, { id: 'no', text: 'Go back' }],
        id => { if (id === 'yes') { $('#consent', v).checked = true; $('#addForm', v).requestSubmit(); } });
    }
    const from = $('#from', v).value, until = $('#until', v).value;
    if (from && until && until < from) return err('The "Until" date is before the "From" date.', $('#until', v));
    if (nightMinutes(clockMinutes($('#hTo', v).value)) <= nightMinutes(clockMinutes($('#hFrom', v).value))) return err('"Lights off" needs to be after "Lights on".', $('#hTo', v));
    const linkIn = $('#linkUrl', v).value.trim(), link = normLink(linkIn);
    if (linkIn && !link) return err("That web address doesn't look right. Copy it from your browser, e.g. facebook.com/yourpage", $('#linkUrl', v));
    const btn = $('#addBtn', v); btn.disabled = true; status.className = 'status'; status.textContent = mode === 'new' ? 'Sending…' : 'Saving…';
    const entry = {
      address: F.place.title, suburb: $('#suburb', v).value.trim() || F.place.suburb, lat: F.place.lat, lng: F.place.lng,
      size: F.size, features: [...F.features], viewing: F.viewing, from, until,
      hours: `${$('#hFrom', v).value} – ${$('#hTo', v).value}`, notes: $('#notes', v).value
    };
    const photoChanged = F.photo !== undefined;
    if (photoChanged) entry.thumb = F.photo ? F.photo.thumb : '';
    // The link: only sent when it's new or changed, so older displays aren't touched
    const linkTitle = link ? $('#linkTitle', v).value.trim().slice(0, LINK_TITLE_MAX) : '';
    const linkChanged = link !== normLink(d.link) || linkTitle !== (normLink(d.link) ? String(d.linkTitle || '').trim() : '');
    if (mode === 'new' || linkChanged) { entry.link = link; entry.linkTitle = linkTitle; }
    try {
      const S = await state.storeReady;
      if (mode === 'new') {
        if (F.photo) status.textContent = 'Sending your display and photo…';
        await S.submit(entry, F.photo ? F.photo.image : null, owner()); clearToasts(); onSaved && onSaved({}); return;
      }
      // Go by the display as it is in the database now, not as it was when this page opened: it may have been
      // approved since (otherwise the owner's save would send it straight back to Approvals)
      let cur = null;
      if (S.getOwn) try { cur = await S.getOwn(d.id); } catch (ex) { console.warn('Latest copy', ex.code || ex); }
      const base = cur || d, before = cleanEntry(base), after = cleanEntry(entry);
      // Capitals or extra spaces (e.g. a phone filling in the suburb) aren't a new address: keep the saved spelling
      if (sameText(before.address, after.address)) entry.address = base.address;
      if (sameText(before.suburb, after.suburb)) entry.suburb = base.suburb;
      const moved = addressChanged(before, after);
      let oldRules = false;
      let newStatus = mode === 'admin' ? base.status : (base.status === 'approved' && !moved ? 'approved' : 'pending');
      try { await S.update(d.id, entry, newStatus); }
      catch (ex) {
        // Older database rules: a new photo, notes or link still needs a check. Send it that way rather than fail.
        if (ex.code !== 'permission-denied' || mode === 'admin' || newStatus !== 'approved') throw ex;
        newStatus = 'pending'; oldRules = true; await S.update(d.id, entry, newStatus);
      }
      let photoErr = false;
      if (photoChanged) {
        try { await S.setPhoto(d.id, F.photo ? F.photo.image : null, base.ownerUid); }
        catch (ex) { console.warn(ex); photoErr = true; }
      }
      clearToasts();
      onSaved && onSaved({ backToCheck: base.status === 'approved' && newStatus === 'pending', moved: !oldRules });
      if (photoErr) toast("Saved, but the photo didn't go through. Edit it and try the photo again.");
    } catch (ex) {
      console.error(ex); btn.disabled = false;
      err(mode === 'new' ? "Couldn't send just now. Check you have signal and try again." : "Couldn't save just now. Check you have signal and try again.");
    }
  };
}

// ---------- Add my lights: the form, or "your display" once this phone has added one ----------
function displaySummary(d) {
  const bits = [`${stars(d.size)} ${sizeName(d.size)}`, d.viewing === 'walk' ? 'Park and walk' : 'Drive past', d.hours].filter(Boolean);
  const feats = (d.features || []).map(f => FEATURES[f] || f);
  return `<p class="meta" style="margin:0">${bits.map(b => `<span style="white-space:nowrap">${esc(b)}</span>`).join(' · ')}${feats.length ? '<br>' + feats.map(esc).join(', ') : ''}${d.notes ? '<br>“' + esc(d.notes) + '”' : ''}${normLink(d.link) ? `<br>Link: “${esc(d.linkTitle || 'Visit our website')}” → ${esc(linkShort(normLink(d.link)))}` : ''}</p>`;
}

async function renderAdd() {
  const v = $('#view-add'), A = state.add;
  if (A.editing) {
    return displayForm(v, {
      mode: 'edit', initial: A.editing,
      onCancel: () => { A.editing = null; renderAdd(); scrollTop(); },
      onSaved: async r => {
        A.editing = null; await loadDisplays(); renderAdd(); scrollTop();
        popup(r.backToCheck
          ? `<h2>Changes saved</h2><p style="margin:0">${r.moved ? 'You changed the address, so your' : 'Your'} display will be back on the map once it's been checked.</p>`
          : `<h2>Changes saved</h2><p style="margin:0">Your display has been updated. Thanks for lighting up Toowoomba!</p>`,
          [{ id: 'ok', text: 'OK', cls: 'go' }]);
      }
    });
  }
  if (!v.querySelector('form, .mine')) v.innerHTML = '<h1>Add your Christmas lights</h1><p class="note on-page">Loading…</p>';
  let mine = [];
  try { const S = await state.storeReady; mine = S.myDisplays ? await S.myDisplays() : []; }
  catch (e) {
    // No signal (or the database is down): don't show an empty form, or people think their display has gone
    if (state.tab !== 'add' || A.editing) return;
    v.innerHTML = `<h1>Add your Christmas lights</h1><div class="card"><p style="margin:0"><b>Couldn't check for your display just now.</b> Check you have signal, then try again.</p>
      <button class="btn go wide" type="button" id="addRetry">Try again</button></div>`;
    $('#addRetry', v).onclick = () => { v.innerHTML = ''; renderAdd(); };
    return;
  }
  setAddLabel(mine.length > 0);
  if (state.tab !== 'add' || A.editing) return;

  if (mine.length) {
    v.innerHTML = mine.map(d => `
      <div class="card mine" data-id="${esc(d.id)}">
        ${d.status === 'approved'
          ? `<h1>Your address has been added to the map</h1>`
          : `<h1>You've been added to the list!</h1><p style="margin:0">Please wait while an admin approves your display. It will show on the map once it's been checked.</p>`}
        <div class="myaddr">${ICON.pin}<div><b>${esc(d.address)}</b><small>${esc(d.suburb || '')}</small></div>
          <span class="tag ${d.status === 'approved' ? 'gold' : ''}">${d.status === 'approved' ? 'On the map' : 'Waiting for a check'}</span></div>
        ${d.thumb ? `<img class="minipic blurry" data-mypic="${esc(d.id)}" src="${esc(d.thumb)}" alt="Your photo">` : ''}
        ${displaySummary(d)}
        ${d.status === 'approved' ? (offTonight(d)
          ? `<div class="offbox on"><p style="margin:0"><b>Your lights are switched off tonight.</b> Drives skip your house until tomorrow, when it turns itself back on.</p>
             <button class="btn primary wide" type="button" data-mine="lightson">My lights are back on</button></div>`
          : `<div class="offbox"><button class="btn wide" type="button" data-mine="lightsoff">${ICON.moon}Lights off tonight</button>
             <p class="note" style="margin:0">Bad weather, or a problem with the lights? Tap this and drives will skip your house tonight. It turns itself back on tomorrow.</p></div>`) : ''}
        ${d.canRemove === false
          ? `<button class="btn wide" type="button" data-mine="edit">Edit</button><p class="note" style="margin:0">To remove your display, use the phone you first added it from, or message us.</p>`
          : `<div class="row2"><button class="btn" type="button" data-mine="edit">Edit</button><button class="btn danger" type="button" data-mine="remove">Remove</button></div>`}
        ${d.status === 'approved' ? '<a class="linkbtn" href="#map">See it on the map</a>' : ''}
      </div>`).join('') + '<p class="note on-page" style="text-align:center">Merry Christmas from Toowoomba Christmas Lights!</p>';
    $$('[data-mypic]', v).forEach(img => state.store?.getPhoto(img.dataset.mypic).then(full => sharpen(img, full)));
    $$('.mine', v).forEach(c => c.onclick = e => {
      const b = e.target.closest('[data-mine]'); if (!b) return;
      const d = mine.find(x => x.id === c.dataset.id);
      if (b.dataset.mine === 'edit') { A.editing = d; renderAdd(); scrollTop(); return; }
      if (b.dataset.mine === 'lightsoff' || b.dataset.mine === 'lightson') {
        const off = b.dataset.mine === 'lightsoff'; b.disabled = true;
        state.store.setOffTonight(d.id, off).then(async () => {
          await loadDisplays(); renderAdd();
          toast(off ? 'Done. Drives will skip your house tonight.' : "Great, you're back on for tonight.");
        }, () => { b.disabled = false; toast("That didn't work. Check you have signal and try again."); });
        return;
      }
      popup(`<h2>Remove your display?</h2><p style="margin:0">${esc(d.address)} will come off the map. You can add it again later.</p>`,
        [{ id: 'yes', text: 'Yes, remove it', cls: 'danger' }, { id: 'no', text: 'Keep it' }],
        async id => {
          if (id !== 'yes') return;
          try { await state.store.remove(d.id); await loadDisplays(); A.done = false; renderAdd(); toast('Your display has been removed'); }
          catch (ex) { toast("That didn't work. Check you have signal and try again."); }
        });
    });
    return;
  }

  if (A.done) {
    // Sent, but this phone can't look it up (e.g. no signal): the plain thank-you
    v.innerHTML = `
      <div class="card"><h1>You've been added to the list!</h1>
        <p style="margin:0">Please wait while an admin approves your display. It will show on the map once it's been checked. Merry Christmas!</p>
        ${state.store && state.store.mode === 'demo' ? '<p class="demo-note">Demo: your entry is waiting in Approvals on this phone only.</p>' : ''}
      </div>`;
    return;
  }
  displayForm(v, {
    mode: 'new',
    onSaved: () => {
      A.done = true; setAddLabel(true); renderAdd(); scrollTop();
      popup(`<h2>Your address has been added to the map</h2>
        <p style="margin:0">It will show for everyone once it's been checked. Thanks for lighting up Toowoomba!</p>`,
        [{ id: 'ok', text: 'OK', cls: 'go' }]);
    }
  });
}

/* =================================================================== APPROVALS (#admin) */
// Approvals: shows the last waiting list this (admin's) phone saw straight away, greyed out with "Updating…",
// then the fresh one. It doesn't wait for the map's list of displays, and asks "am I an admin?", "what's
// waiting?" and "whose are they?" all at once.
const ADMIN_CACHE = 'tcl.adminCache';
function adminCache() { try { return localStorage.getItem(ADMIN_FLAG) ? JSON.parse(localStorage.getItem(ADMIN_CACHE) || 'null') : null; } catch (e) { return null; } }
function saveAdminCache(pending, names) { try { localStorage.setItem(ADMIN_CACHE, JSON.stringify({ pending, names, at: Date.now() })); } catch (e) { /* full or private: fine */ } }
function clearAdminCache() { try { localStorage.removeItem(ADMIN_CACHE); } catch (e) { /* private mode */ } }
// Stands in for the database code while the remembered list is shown (nothing can be tapped then)
const STALE_STORE = { mode: 'live', update: 1, unapprove: 1, signOut: 1, diagnose: 1, startNewYear: 1, getPhoto: async () => null };

async function renderAdmin() {
  const v = $('#view-admin');
  if (!v.querySelector('.card')) {
    const c = adminCache();
    if (c && Array.isArray(c.pending)) paintAdmin(STALE_STORE, { list: c.pending }, c.names || {}, true);
    else v.innerHTML = '<h1>Approvals</h1><p class="note on-page">Loading…</p>';
  }
  const S = await state.storeOpen;
  if (S.mode === 'offline') {
    v.innerHTML = `<h1>Approvals</h1><div class="card"><p style="margin:0">Can't reach the database right now. Check your phone has signal, then close and reopen the app.</p></div>`;
    return;
  }
  // Ask "am I an admin?" and "what's waiting?" at the same time (the live list, once it's running, is used instead)
  const pendingP = state.pendingLive ? Promise.resolve({ list: state.pendingLive })
    : S.listPending().then(list => ({ list }), err => ({ err }));
  const namesP = S.ownerNames ? S.ownerNames() : Promise.resolve({});
  const admin = await S.isAdmin();
  if (state.tab !== 'admin') return;
  if (!admin) {
    const me = S.whoAmI ? await S.whoAmI() : null;
    v.innerHTML = `<h1>Approvals</h1>
      <div class="card"><p style="margin:0">Only the group's admins can approve displays.</p>
        ${me ? `<p class="note">You're signed in as ${esc(me.email)}, but you're not an admin yet. Your user ID is <b>${esc(me.uid)}</b>.</p>` : ''}
        <button class="btn primary wide" type="button" id="signIn">Sign in with Google</button></div>`;
    $('#signIn', v).onclick = async () => {
      const btn = $('#signIn', v); btn.disabled = true; btn.textContent = 'Signing in…';
      try { await S.signIn(); await refreshAdminTab(); renderAdmin(); }
      catch (e) {
        console.error(e); btn.disabled = false; btn.textContent = 'Sign in with Google';
        const m = document.createElement('p'); m.className = 'status err';
        m.textContent = `Sign-in didn't work (${e.code || e.message || 'unknown error'}). Try again, or tell Claude this message.`;
        btn.after(m);
      }
    };
    return;
  }
  setAdminTab(true);
  const [got, names] = await Promise.all([pendingP, namesP]);
  if (state.tab !== 'admin' || state.adminEditing) return;
  paintAdmin(S, got, names, false);
  if (!got.err && got.list) saveAdminCache(got.list, names);
}

function paintAdmin(S, got, names, stale) {
  const v = $('#view-admin');
  const ownerLine = d => `Owner: ${names[d.id] ? esc(names[d.id]) : 'no name yet'}`;
  const loadErr = got.err || state.pendingError;
  const pending = got.list || state.pendingLive || [];
  const link = location.origin + location.pathname + '#add';
  const joined = d => { const c = d.createdAt, t = c?.toDate ? c.toDate() : typeof c === 'number' ? new Date(c) : c?.seconds ? new Date(c.seconds * 1000) : null;
    return t ? 'Added ' + t.toLocaleDateString('en-AU', { day: 'numeric', month: 'short' }) : ''; };
  const live = state.displays.slice().sort((a, b) => (b.createdAt?.seconds ?? b.createdAt ?? 0) - (a.createdAt?.seconds ?? a.createdAt ?? 0));
  v.innerHTML = `
    <div class="adminhead"><h1>Approvals</h1><button class="btn" type="button" id="refreshAdmin">↻ Refresh</button></div>
    <p class="note on-page">New displays appear here by themselves as people add them.</p>
    ${loadErr ? `<div class="card"><p class="status err" style="margin:0">Couldn't load the waiting list (${esc(loadErr.code || loadErr.message || 'unknown error')}). Tap Refresh. If it keeps happening, sign out at the bottom of this page and sign in again.</p></div>` : ''}
    ${S.mode === 'demo' ? '<p class="demo-note">Demo mode: entries and approvals are kept on this phone only. Once the database is connected, everyone\'s entries land here.</p>' : ''}
    <h2 class="on-page" style="color:#fff">Waiting for a check (${pending.length})</h2>
    ${pending.length ? pending.map(d => `
      <div class="card pending" data-id="${esc(d.id)}">
        <div><b style="font-size:1.2rem">${esc(d.address)}</b><div class="muted" style="font-weight:600">${esc(d.suburb)}${joined(d) ? ' · ' + joined(d) : ''}</div>
          <div class="ownername">${ownerLine(d)}</div></div>
        <p class="meta">${stars(d.size)} ${sizeName(d.size)} · ${d.viewing === 'walk' ? 'Park and walk' : 'Drive past'} · ${esc(d.hours)}<br>${esc(fmtDate(d.from))} to ${esc(fmtDate(d.until))}${(d.features || []).length ? '<br>' + d.features.map(f => esc(FEATURES[f] || f)).join(', ') : ''}${d.notes ? '<br>“' + esc(d.notes) + '”' : ''}</p>
        ${(() => { const twin = [...state.displays, ...pending].find(o => o.id !== d.id && nearSameSpot(o, d));
          return twin ? `<p class="pinwarn"><b>Same map spot as ${esc(twin.address)}.</b> The dot was probably left at the middle of the street. Tap Edit and drag it onto the right house before approving.</p>` : ''; })()}
        ${normLink(d.link) ? `<p class="pinwarn"><b>Link to check:</b> “${esc(d.linkTitle || 'Visit our website')}” → <a href="${esc(normLink(d.link))}" target="_blank" rel="noopener nofollow">${esc(linkShort(normLink(d.link)))}</a><br><span style="font-size:.9rem">Tap it to open it and check it's suitable before approving. To take it off, tap Edit and clear the web address.</span></p>` : ''}
        ${d.thumb ? `<div class="adminpic"><span class="tag gold">Photo to check</span><img class="dphoto blurry" data-photo="${esc(d.id)}" src="${esc(d.thumb)}" alt="Photo of ${esc(d.address)}"></div>
          <button class="btn wide" type="button" data-act="nophoto">Remove the photo (keep the display)</button>` : ''}
        <a class="linkbtn" href="https://www.google.com/maps/search/?api=1&query=${d.lat},${d.lng}" target="_blank" rel="noopener">Check the spot on Google Maps</a>
        <button class="btn" type="button" data-act="edit">Edit</button>
        <div class="row2"><button class="btn danger" type="button" data-act="reject">Reject</button><button class="btn go" type="button" data-act="approve" style="min-height:52px;font-size:1.05rem">Approve</button></div>
      </div>`).join('') : '<p class="note">Nothing waiting. New entries from the Add my lights page show up here.</p>'}
    <h2 class="on-page" style="color:#fff">On the map (${live.length})</h2>
    <p class="note on-page">Newest first. <b>Edit</b> changes the details; <b>Undo</b> moves a display back to “Waiting for a check”; <b>Remove</b> deletes it.</p>
    <ul class="list" id="liveList">${live.map(d => { const open = state.adminOpen.has(d.id); return `<li class="adminrow${open ? ' open' : ''}" data-row="${esc(d.id)}">
      <button class="rowhead" type="button" data-toggle="${esc(d.id)}" aria-expanded="${open}" aria-controls="opts-${esc(d.id)}">
        <span><b>${esc(d.address)}</b><small>${esc(d.suburb)}${joined(d) ? ' · ' + joined(d) : ''}</small></span>
        <svg class="chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>
      </button>
      <div class="rowopts" id="opts-${esc(d.id)}"${open ? '' : ' hidden'}>
      <small class="rowmeta">${ownerLine(d)}<br>${sizeName(d.size)} · ${d.viewing === 'walk' ? 'Park and walk' : 'Drive past'}${d.hours ? ' · ' + esc(d.hours) : ''}${offTonight(d) ? ' · <b>switched off tonight</b>' : ''}</small>
      ${d.thumb ? `<img class="minipic" src="${esc(d.thumb)}" alt=""><button class="linkbtn" type="button" data-nophoto="${esc(d.id)}">Remove the photo</button>` : ''}
      <span class="adminbtns">${S.update && !String(d.id).startsWith('s') ? `<button class="btn" type="button" data-edit="${esc(d.id)}">Edit</button>` : ''}${S.unapprove && !String(d.id).startsWith('s') ? `<button class="btn" type="button" data-undo="${esc(d.id)}">Undo</button>` : ''}<button class="btn danger" type="button" data-remove="${esc(d.id)}">Remove</button></span></div></li>`; }).join('') || '<li class="group">No displays on the map yet</li>'}</ul>
    ${(() => { const big = [...state.displays, ...pending].filter(x => x.thumb && x.thumb.length > THUMB_SMALL && !String(x.id).startsWith('s'));
      return big.length ? `<div class="card" style="margin-top:14px" id="tidyCard"><h2>Tidy up photos</h2>
        <p class="note" style="margin:0">${big.length} display${big.length > 1 ? 's have' : ' has'} an older, bigger photo preview. Tidying them makes the app open faster for everyone. The photos themselves don't change.</p>
        <button class="btn go wide" type="button" id="tidyPhotos">Tidy up photos (${big.length})</button></div>` : ''; })()}
    <div class="card" style="margin-top:14px"><h2>Link for the Facebook post</h2><p class="note">People tap this to add their display.</p>
      <input type="text" readonly value="${esc(link)}" id="addLink"><button class="btn wide" type="button" id="copyLink">Copy link</button></div>
    ${S.signOut ? '<button class="linkbtn on-page" type="button" id="signOut" style="color:#fff">Sign out of admin on this phone</button>' : ''}
    ${S.diagnose ? '<button class="btn wide" type="button" id="diagnose">Check the database</button><div id="diagOut"></div>' : ''}
    ${S.startNewYear ? `<div class="card newseason"><h2>New season</h2>
      <p class="note" style="margin:0">When Christmas is over, clear the map so addresses don't stay online all year. A copy of every display is kept in the database's archive first. People add their lights again next season.</p>
      <button class="btn wide redbtn" type="button" id="newYear">Start a new year (${newSeasonYear()})</button></div>` : ''}`;
  v.classList.toggle('stale', stale);
  if (stale) {
    $('.adminhead', v)?.insertAdjacentHTML('afterend', '<p class="updating on-page" role="status"><span class="spinner" aria-hidden="true"></span>Updating…</p>');
    return;
  }
  // Full-size photos on the waiting cards, as they arrive
  // (a brand-new display can arrive a moment before its photo has finished sending, so try again for a few seconds)
  $$('[data-photo]', v).forEach(img => {
    const get = tries => S.getPhoto(img.dataset.photo).then(src => {
      if (src) sharpen(img, src); else if (tries > 0 && img.isConnected) setTimeout(() => get(tries - 1), 2000);
    });
    get(5);
  });
  const ny = $('#newYear', v);
  if (ny) ny.onclick = () => newYearSteps(S, pending.length);
  const tp = $('#tidyPhotos', v);
  if (tp) tp.onclick = async () => {
    tp.disabled = true; tp.innerHTML = '<span class="spinner" aria-hidden="true"></span>Tidying…';
    const big = [...state.displays, ...pending].filter(x => x.thumb && x.thumb.length > THUMB_SMALL && !String(x.id).startsWith('s'));
    const list = [];
    for (const x of big) { try { const t = await smallThumb(x.thumb); if (t) list.push({ id: x.id, thumb: t }); } catch (e) { /* skip that one */ } }
    try {
      await S.setThumbs(list, (n, all) => { tp.innerHTML = `<span class="spinner" aria-hidden="true"></span>Tidying… ${n} of ${all}`; });
      state.pendingLive = null; await loadDisplays(); await renderAdmin(); toast(`Done: ${list.length} photo preview${list.length === 1 ? '' : 's'} tidied`);
    } catch (e) { console.error(e); tp.disabled = false; tp.textContent = 'Tidy up photos'; toast("That didn't work. Check your signal and try again."); }
  };
  $('#copyLink', v).onclick = async () => { try { await navigator.clipboard.writeText(link); toast('Link copied'); } catch (e) { $('#addLink', v).select(); toast('Select the link and copy it'); } };
  $('#refreshAdmin', v).onclick = async () => {
    // A spinning wheel while it fetches the latest displays (and checks for a newer version of the app);
    // it stays for at least a moment so it's easy to see, and goes when the page is redrawn
    const b = $('#refreshAdmin', v); b.disabled = true; b.innerHTML = '<span class="spinner" aria-hidden="true"></span>Refreshing…';
    const atLeast = new Promise(r => setTimeout(r, 700));
    stopPendingWatch(); state.pendingError = null;
    await Promise.all([loadDisplays(), checkForUpdate(), atLeast]);
    startPendingWatch();
    await renderAdmin();
  };
  const adminEdit = d => {
    state.adminEditing = true;
    displayForm(v, {
      mode: 'admin', initial: d,
      onCancel: () => { state.adminEditing = false; renderAdmin(); scrollTop(); },
      onSaved: async () => { state.adminEditing = false; await loadDisplays(); renderAdmin(); scrollTop(); toast('Changes saved'); }
    });
    scrollTop();
  };
  $$('.pending', v).forEach(c => c.onclick = async e => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    if (b.dataset.act === 'edit') return adminEdit(pending.find(x => x.id === c.dataset.id));
    b.disabled = true;
    try {
      if (b.dataset.act === 'nophoto') { await S.removePhoto(c.dataset.id); toast('Photo removed'); state.pendingLive = null; }
      else if (b.dataset.act === 'approve') { await S.approve(c.dataset.id); toast('Approved: it\'s on the map'); }
      else { await S.reject(c.dataset.id); toast('Rejected and removed'); }
      await loadDisplays(); renderAdmin();
    } catch (ex) { b.disabled = false; toast("That didn't work. Try again."); }
  });
  let armed = null;
  $('#liveList', v).onclick = async e => {
    const tg = e.target.closest('[data-toggle]');
    if (tg) {
      const id = tg.dataset.toggle, row = tg.closest('.adminrow'), open = !state.adminOpen.has(id);
      open ? state.adminOpen.add(id) : state.adminOpen.delete(id);
      row.classList.toggle('open', open); tg.setAttribute('aria-expanded', open); $('.rowopts', row).hidden = !open;
      return;
    }
    const ed = e.target.closest('[data-edit]');
    if (ed) return adminEdit(live.find(x => x.id === ed.dataset.edit));
    const np = e.target.closest('[data-nophoto]');
    if (np) {
      np.disabled = true;
      try { await S.removePhoto(np.dataset.nophoto); await loadDisplays(); renderAdmin(); toast('Photo removed'); }
      catch (ex) { np.disabled = false; toast("That didn't work. Try again."); }
      return;
    }
    const u = e.target.closest('[data-undo]');
    if (u) {
      u.disabled = true;
      try { await S.unapprove(u.dataset.undo); await loadDisplays(); renderAdmin(); toast('Moved back to waiting'); }
      catch (ex) { u.disabled = false; toast("That didn't work. Try again."); }
      return;
    }
    const b = e.target.closest('[data-remove]'); if (!b) return;
    if (armed !== b) { armed = b; b.textContent = 'Tap again'; return; } // two taps, like GaugeMate's Leave
    await S.remove(b.dataset.remove); await loadDisplays(); renderAdmin(); toast('Removed from the map');
  };
  const dg = $('#diagnose', v);
  if (dg) dg.onclick = async () => {
    dg.disabled = true; dg.textContent = 'Checking…';
    const lines = await S.diagnose();
    let ver = '?'; try { ver = (await caches.keys()).filter(k => k.startsWith('tcl-app-')).join(', ') || 'none'; } catch (e) { /* no caches */ }
    lines.unshift(['App version', ver]);
    const nav = $('nav.tabs').getBoundingClientRect(), safe = getComputedStyle($('nav.tabs')).paddingBottom;
    lines.splice(1, 0, ['Screen', `screen ${screen.width}×${screen.height} · window ${innerWidth}×${innerHeight} · page ${document.documentElement.clientHeight} · app ${appHeight()} · menu ends ${Math.round(nav.bottom)} (padding ${safe}) · home screen ${navigator.standalone === true ? 'yes' : 'no'}`]);
    $('#diagOut', v).innerHTML = `<div class="card"><h2>What the database says</h2>
      <ul class="diag">${lines.map(([k, val]) => `<li><b>${esc(k)}</b><span>${esc(String(val))}</span></li>`).join('')}</ul>
      <p class="note">Take a screenshot of this and send it to Claude.</p></div>`;
    dg.disabled = false; dg.textContent = 'Check the database again';
    $('#diagOut', v).scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  const so = $('#signOut', v);
  if (so) so.onclick = async () => { await S.signOut(); clearAdminCache(); setAdminTab(false); location.hash = 'plan'; toast('Signed out'); };
}

// ---------- Start a new year: several checks, then copy everything to the archive and clear the map ----------
function newYearSteps(S, waiting) {
  const year = newSeasonYear(), onMap = state.displays.length;
  const link = location.origin + location.pathname + '#add';
  const failed = ex => {
    console.error(ex);
    popup(`<h2>That didn't finish</h2><p style="margin:0">Nothing has been lost: every display is either still on the map or already saved in the archive.</p>
      <p style="margin:0">Check your signal, then press <b>Start a new year</b> again.</p>`, [{ id: 'ok', text: 'OK', cls: 'go' }]);
    loadDisplays().then(() => { if (state.tab === 'admin') renderAdmin(); });
  };
  const run = async () => {
    popup(`<h2>Clearing the map…</h2><div class="progress"><i id="nyBar" style="width:3%"></i></div>
      <p class="note" id="nyText" style="margin:0">Saving a copy first. Keep the app open.</p>`, []);
    try {
      const r = await S.startNewYear(year, (done, total) => {
        const bar = $('#nyBar'), t = $('#nyText');
        if (bar) bar.style.width = Math.max(3, Math.round(done / Math.max(total, 1) * 100)) + '%';
        if (t) t.textContent = `${done} of ${total} removed. Keep the app open.`;
      });
      state.displays = []; state.pendingLive = null; setAdminBadge(0);
      await loadDisplays();
      if (state.tab === 'admin') renderAdmin();
      popup(`<h2>Done! The map is clear for ${year}.</h2>
        <p style="margin:0">A copy of ${r.archived === 1 ? 'the 1 display' : `all ${r.archived} displays`} is saved in the archive (${year - 1}).</p>
        <p style="margin:0"><b>Next:</b> post the "Add your lights" link on Facebook when you're ready for people to add their displays again.</p>`,
        [{ id: 'copy', text: 'Copy the Add my lights link', cls: 'go' }, { id: 'ok', text: 'OK' }],
        async id => { if (id === 'copy') { try { await navigator.clipboard.writeText(link); toast('Link copied'); } catch (e) { toast(link); } } });
    } catch (ex) { failed(ex); }
  };
  const confirmYear = (wrong = false) => {
    popup(`<h2>Are you sure?</h2><p style="margin:0">This <b>can't be undone</b>. ${onMap + waiting === 1 ? 'The 1 address comes' : `All ${onMap + waiting} addresses come`} off the map and out of the waiting list.</p>
      ${wrong ? `<p class="status err" style="margin:0">That wasn't ${year}, so nothing was cleared.</p>` : ''}
      <div class="field"><label for="nyYear">Type <b>${year}</b> to confirm</label><input id="nyYear" type="text" inputmode="numeric" autocomplete="off" maxlength="4"></div>`,
      [{ id: 'go', text: `Clear the map for ${year}`, cls: 'redbtn' }, { id: 'no', text: 'Cancel' }],
      id => { if (id !== 'go') return; if (inp.value.trim() === String(year)) run(); else confirmYear(true); });
    const inp = $('#nyYear'); setTimeout(() => inp && inp.focus(), 50);
  };
  popup(`<h2>Start a new year (${year})?</h2>
    <p style="margin:0">This takes <b>every display</b> off the map: <b>${onMap}</b> on the map and <b>${waiting}</b> waiting for a check.</p>
    <p style="margin:0">Anyone who opens the app will see an <b>empty map</b> until people add their lights again.</p>
    <p class="note" style="margin:0">A copy of every display is saved in the database's archive first, just in case.</p>`,
    [{ id: 'keep', text: 'Keep everything', cls: 'primary' }, { id: 'go', text: 'Yes, go on', cls: 'danger' }],
    id => { if (id === 'go') confirmYear(); });
}

/* =================================================================== shell */
function scrollTop() { $('#scroller').scrollTo({ top: 0 }); }

// Big numbers shrink to fit their box, never wrap or spill (same rule as GaugeMate)
function fitNumbers(root = document) {
  for (const el of $$('.fig .v, .bigtime, .mapkey .kbox', root)) {
    el.style.fontSize = '';
    let size = parseFloat(getComputedStyle(el).fontSize), guard = 0;
    // The key boxes centre their contents, so measure the contents themselves (dot + gap + words) against the room inside
    const tooWide = el.classList.contains('kbox')
      ? () => { const t = el.querySelector('.ktext'), cs = getComputedStyle(el); return t.scrollWidth + 30 > el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight); }
      : () => el.scrollWidth > el.clientWidth + 1;
    while (tooWide() && size > 11 && guard++ < 40) { size -= 0.5; el.style.fontSize = size + 'px'; }
  }
}
new MutationObserver(() => requestAnimationFrame(() => fitNumbers())).observe(document.querySelector('main'), { childList: true, subtree: true });

function show(tab, { keepScroll = false } = {}) {
  closePopup(); closeFullMap(); closeDisplayPop(); closeMapsChoice();
  if (tab !== 'admin') state.adminEditing = false;
  if (tab !== 'map') state.near = null;
  if (!['plan', 'map', 'add', 'admin'].includes(tab)) tab = 'plan';
  state.tab = tab;
  for (const t of ['plan', 'map', 'add', 'admin']) $(`#view-${t}`).hidden = t !== tab;
  $$('nav.tabs [data-tab]').forEach(b => b.setAttribute('aria-selected', b.dataset.tab === tab));
  if (tab === 'plan') renderPlan();
  if (tab === 'map') renderMapTab();
  if (tab === 'add') renderAdd();
  if (tab === 'admin') renderAdmin();
  if (!keepScroll) scrollTop();
}

// Show the Admin menu button on phones signed in as an admin
async function refreshAdminTab() {
  if (!state.store || state.store.mode === 'offline') return; // keep what we had until we can check
  let yes = false;
  try { yes = await state.store.isAdmin(); } catch (e) { yes = false; }
  setAdminTab(yes);
}

async function loadDisplays() {
  try { state.displays = await state.store.listApproved(); state.loadedAt = Date.now(); }
  catch (e) { console.error(e); state.displays = []; toast("Couldn't load the displays. Check your signal."); }
}

// Size the app to the visible window (in a browser its toolbars come and go). As an iPhone home-screen app,
// use the page's own height: iOS can report the window shorter than that. (Sizing to the full screen was
// tried and cut the menu off: the iPhone doesn't show the page in the bottom strip.)
function appHeight() {
  let h = window.innerHeight;
  if (navigator.standalone === true) h = Math.max(h, document.documentElement.clientHeight);
  return h;
}
function sizeApp() { document.documentElement.style.setProperty('--app-h', appHeight() + 'px'); }

// The last list of displays this phone saw (saved by the database code), so the app can open at once
function cachedDisplays() {
  if (!CONFIG.firebase) return null;
  try { return JSON.parse(localStorage.getItem('lm.cache.approved') || 'null'); } catch (e) { return null; }
}
const ADMIN_FLAG = 'lm.wasAdmin';
function setAdminBadge(n) {
  const tab = $('#adminTab');
  let b = tab.querySelector('.badge');
  if (!n) { if (b) b.remove(); return; }
  if (!b) { b = document.createElement('span'); b.className = 'badge'; tab.append(b); }
  b.textContent = n > 99 ? '99+' : String(n);
  b.setAttribute('aria-label', `${n} waiting for a check`);
}
function startPendingWatch() {
  if (state.pendingStop || !state.store || !state.store.watchPending) return;
  state.pendingStop = state.store.watchPending(list => {
    const before = state.pendingLive ? state.pendingLive.map(d => d.id + d.status).join() : null;
    state.pendingLive = list; state.pendingError = null;
    setAdminBadge(list.length);
    // Show new ones straight away, unless an edit form is open on the Admin page
    if (state.tab === 'admin' && !state.adminEditing && before !== list.map(d => d.id + d.status).join()) renderAdmin();
  }, err => {
    console.error(err); state.pendingError = err; state.pendingLive = null;
    if (state.tab === 'admin' && !state.adminEditing) renderAdmin();
  });
}
function stopPendingWatch() {
  if (state.pendingStop) { state.pendingStop(); state.pendingStop = null; }
  state.pendingLive = null; setAdminBadge(0);
}

// The menu says "Edit my lights" once this phone (its sign-in) has added or claimed a display
const MINE_FLAG = 'tcl.hasMine';
function setAddLabel(has) {
  const l = $('#addTabLabel'); if (l) l.textContent = has ? 'Edit my lights' : 'Add my lights';
  try { has ? localStorage.setItem(MINE_FLAG, '1') : localStorage.removeItem(MINE_FLAG); } catch (e) { /* private mode */ }
}
async function refreshAddLabel() {
  try { const S = await state.storeReady; if (S.myDisplays) setAddLabel((await S.myDisplays()).length > 0); }
  catch (e) { /* no signal: keep what it said last time */ }
}

function setAdminTab(yes) {
  $('#adminTab').hidden = !yes;
  $('nav.tabs').classList.toggle('four', yes);
  if (yes && state.store && state.store.mode !== 'offline') startPendingWatch();
  if (!yes) stopPendingWatch();
  try { yes ? localStorage.setItem(ADMIN_FLAG, '1') : localStorage.removeItem(ADMIN_FLAG); } catch (e) { /* private mode */ }
}

async function start() {
  sizeApp(); window.addEventListener('resize', sizeApp); window.addEventListener('orientationchange', () => setTimeout(sizeApp, 300));
  setTimeout(sizeApp, 500); setTimeout(sizeApp, 2000); // iOS can settle its sizes a moment after opening
  $('#areaChip').innerHTML = `${ICON.pin}${esc(CONFIG.area)}`;
  const cached = cachedDisplays();
  if (cached) state.displays = cached;
  try { if (localStorage.getItem(ADMIN_FLAG)) setAdminTab(true); } catch (e) { /* private mode */ }
  try { if (localStorage.getItem(MINE_FLAG)) setAddLabel(true); } catch (e) { /* private mode */ }
  // The database code is big; load it in the background instead of making everyone wait for it
  state.storeOpen = openStore().then(s => { state.store = s; return s; });
  state.storeReady = state.storeOpen.then(async s => {
    // If the sign-in changes (or finishes loading late), recheck the Admin button and page
    let lastUser = null;
    if (s.onUserChange) s.onUserChange(async () => {
      const me = s.whoAmI ? await s.whoAmI() : null, key = me ? me.uid : '';
      if (key === lastUser) return;
      lastUser = key;
      await refreshAdminTab();
      refreshAddLabel();
      if (state.tab === 'admin' && !state.adminEditing) renderAdmin();
    });
    await loadDisplays();
    if (state.tab === 'admin' && !state.adminEditing && $('#view-admin .card')) renderAdmin(); // the 'On the map' list, now it's here
    askOwnerName().catch(e => console.warn('name question', e));
    // Bring the screen up to date, unless someone is in the middle of filling something in
    const P = state.plan;
    if (state.tab === 'map' || (state.tab === 'plan' && P.step === 'form')) show(state.tab, { keepScroll: true });
    refreshAdminTab();
    return s;
  });
  if (!cached) await state.storeReady; // first ever visit: nothing saved yet, so wait for the real list
  $$('nav.tabs [data-tab]').forEach(b => b.onclick = () => {
    if (b.dataset.tab === 'plan' && state.tab === 'plan' && state.plan.step !== 'drive') { state.plan.step = 'form'; }
    if (location.hash === '#' + b.dataset.tab) show(b.dataset.tab); else location.hash = b.dataset.tab;
  });
  window.addEventListener('hashchange', () => show(location.hash.slice(1)));
  show(location.hash.slice(1) || 'plan');
  let taps = 0, tapTimer = 0;
  $('.brand .mark').addEventListener('click', () => {
    taps++; clearTimeout(tapTimer); tapTimer = setTimeout(() => { taps = 0; }, 1500);
    if (taps >= 5) { taps = 0; if (location.hash === '#admin') show('admin'); else location.hash = 'admin'; }
  });
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    try { state.swReg = await navigator.serviceWorker.register('sw.js'); } catch (e) { /* preview pages can't use one */ }
  }
  startUpdateChecks();
  setTimeout(homeNudge, 700); // straight away, once the app is on screen behind it
}

/* ---------- Updates: phones keep home-screen apps paused in the background, so they'd keep running an old
   version. Check for a new one whenever the app is opened again (and every 30 minutes), and switch to it by
   itself as soon as it's safe: never during a drive, a form, a popup, or while looking at a planned drive. */
// The version actually running (from the files this page loaded), so a slow start that fell back to the
// phone's saved copy is still noticed and updated
const runningVersion = APP_VERSION;
let newVersion = null;
async function latestVersion() {
  try {
    const r = await fetch(`sw.js?check=${Date.now()}`, { cache: 'no-store' });
    if (!r.ok) return null;
    return ((await r.text()).match(/const VERSION = '([^']+)'/) || [])[1] || null;
  } catch (e) { return null; } // no signal: try again later
}
// Has anything been entered on the Add my lights form yet?
function addFormStarted() {
  const f = $('#view-add #addForm'); if (!f) return false;
  return !!($('.picked', f) || $('#notes', f)?.value || $('#linkUrl', f)?.value || $('#ownFirst', f)?.value || $('#ownLast', f)?.value
    || $$('[aria-checked="true"], [aria-pressed="true"]', f).some(b => !b.matches('[data-view="drive"]')));
}
function safeToUpdate() {
  const P = state.plan;
  if (P.drive || ['results', 'route', 'drive'].includes(P.step)) return false;
  if ($('#popup') || $('#arrival') || $('#dpop') || $('#namePrompt') || $('#mapsChoice') || $('#homeGuide')) return false;
  if (state.adminEditing || state.add.editing) return false;
  if (state.tab === 'add' && addFormStarted()) return false; // filling in Add my lights: only if nothing's been entered yet
  return true;
}
const session = {
  get(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } },
  set(k, v) { try { sessionStorage.setItem(k, v); } catch (e) { /* private mode */ } }
};
function applyUpdate() {
  if (!newVersion || !safeToUpdate()) return;
  if (session.get('tcl.updatedTo') === newVersion) return; // already reloaded for this one
  session.set('tcl.updatedTo', newVersion);
  const P = state.plan; // keep what they'd chosen on the Plan page
  session.set('tcl.resume', JSON.stringify({ start: P.start, suburbs: [...P.suburbs], minutes: P.minutes, back: P.back, fin: P.fin, end: P.end, leave: P.leave }));
  location.reload();
}
async function checkForUpdate() {
  const v = await latestVersion();
  if (!v) return;
  if (v !== runningVersion) {
    newVersion = v;
    try { if (state.swReg) state.swReg.update(); } catch (e) { /* fine */ }
    applyUpdate();
  }
}
function startUpdateChecks() {
  // Coming back after an update: put the Plan page back how it was
  try {
    const saved = JSON.parse(session.get('tcl.resume') || 'null');
    session.set('tcl.resume', '');
    if (saved && state.plan.step === 'form') {
      const P = state.plan;
      Object.assign(P, { start: saved.start, minutes: saved.minutes || P.minutes, back: saved.back !== false, leave: saved.leave ?? null });
      P.fin = saved.fin || (P.back ? 'back' : 'any'); P.end = saved.end || P.end;
      P.suburbs = new Set(saved.suburbs || []);
      if (state.tab === 'plan') renderPlan();
    }
  } catch (e) { /* nothing saved */ }
  checkForUpdate();
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') checkForUpdate(); });
  // Back in the app on Add my lights: show the display as it is now (e.g. "added to the map" once it's approved)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && state.tab === 'add' && !state.add.editing && !$('#view-add #addForm')) renderAdd();
  });
  setInterval(checkForUpdate, 30 * 60000);
  setInterval(applyUpdate, 5000); // waiting for a safe moment (e.g. the end of a drive)
}
start();
