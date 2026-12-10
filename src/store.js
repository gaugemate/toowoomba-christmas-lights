// Where the displays are kept.
// Demo (no Firebase settings in config.js): the sample displays, with new entries and approvals kept on this phone.
// Live: Firebase Firestore. Anyone can add a display (it waits as "pending"); only admins can approve it.
// The database rules in firestore.rules enforce the same, so the app can't be got around.
import { CONFIG } from './config.js';
import { SAMPLE_DISPLAYS } from './sample-displays.js';

const LS = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private mode */ } }
};

export const FIELDS = ['address', 'suburb', 'lat', 'lng', 'size', 'features', 'viewing', 'from', 'until', 'hours', 'notes', 'thumb', 'link', 'linkTitle'];

// A photo's small preview (kept in the display) and the full photo (kept separately): JPEG pictures only
export const THUMB_MAX = 12000, PHOTO_MAX = 350000;
// Photo previews are now small (48 x 36): they come with the map's list, so they're kept light. Bigger, older ones get tidied.
export const THUMB_SMALL = 3000;
const isJpeg = (v, max) => typeof v === 'string' && v.length <= max && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(v);

// Tonight, as a date: the night runs until 6am, so a display switched off at 9pm stays off until the next evening
export function nightKey(now = new Date()) {
  const d = new Date(now.getTime() - 6 * 3600 * 1000);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
// Switched off for tonight by the person who added it (bad weather, a problem with the lights)
export const offTonight = (d, now) => !!d && d.offDate === nightKey(now);

// The season a "Start a new year" begins: from July it's next year's, before July it's this year's
export const newSeasonYear = (now = new Date()) => (now.getMonth() >= 6 ? now.getFullYear() + 1 : now.getFullYear());

// A web address someone typed ("facebook.com/mypage", "www.x.com.au", "https://..."): the full https address,
// or '' if it isn't a proper web address. Only http/https, so a link can never run code.
export const LINK_MAX = 200, LINK_TITLE_MAX = 40;
export function normLink(v) {
  let t = String(v || '').trim();
  if (!t) return '';
  if (!/^https?:\/\//i.test(t)) { if (/^[a-z][a-z0-9+.-]*:/i.test(t) && !/^[^:]+:\d/.test(t)) return ''; t = 'https://' + t; }
  try {
    const u = new URL(t);
    if (!/^https?:$/.test(u.protocol) || !/^[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(u.hostname) || u.username || u.password) return '';
    const href = u.href;
    return href.length <= LINK_MAX && /^https?:\/\/[^\s<>"]+$/.test(href) ? href : '';
  } catch (e) { return ''; }
}
// How a link is shown under its button: "facebook.com/tinselcourtlights"
export function linkShort(href) {
  try { const u = new URL(href); return (u.hostname.replace(/^www\./, '') + u.pathname.replace(/\/$/, '') + u.search).slice(0, 60); } catch (e) { return ''; }
}

// The owner's name (security only, never shown publicly): matched ignoring capitals, extra spaces and curly apostrophes
export const normName = v => String(v || '').replace(/[\u2018\u2019`]/g, "'").trim().toLowerCase().replace(/\s+/g, ' ').slice(0, 81);
const tidyName = v => String(v || '').replace(/[\u2018\u2019`]/g, "'").trim().replace(/\s+/g, ' ').slice(0, 40);
export const ownerDoc = o => ({ name: normName(tidyName(o.first) + ' ' + tidyName(o.last)), first: tidyName(o.first), last: tidyName(o.last) });

export function cleanEntry(d) {
  const s = (v, max) => String(v || '').trim().slice(0, max);
  return {
    address: s(d.address, 120), suburb: s(d.suburb, 60),
    lat: Math.round(Number(d.lat) * 1e5) / 1e5, lng: Math.round(Number(d.lng) * 1e5) / 1e5,
    size: Math.min(4, Math.max(1, Math.round(Number(d.size) || 2))),
    features: (d.features || []).slice(0, 10).map(f => s(f, 20)),
    viewing: d.viewing === 'walk' ? 'walk' : 'drive',
    from: s(d.from, 10), until: s(d.until, 10), hours: s(d.hours, 30), notes: s(d.notes, 200),
    thumb: isJpeg(d.thumb, THUMB_MAX) ? d.thumb : '',
    link: normLink(d.link), linkTitle: normLink(d.link) ? s(d.linkTitle, LINK_TITLE_MAX) : ''
  };
}

function demoStore() {
  const extra = () => LS.get('lm.demo.entries', []);
  const save = list => LS.set('lm.demo.entries', list);
  const removed = () => new Set(LS.get('lm.demo.removed', []));
  const photos = () => LS.get('lm.demo.photos', {});
  const setPhoto = (id, image) => { const all = photos(); if (image) all[id] = image; else delete all[id]; LS.set('lm.demo.photos', all); };
  const owners = () => LS.get('lm.demo.owners', {});
  const setOwner = (id, o) => { const all = owners(); if (o) all[id] = o; else delete all[id]; LS.set('lm.demo.owners', all); };
  const claims = () => new Set(LS.get('lm.demo.claims', []));
  return {
    mode: 'demo',
    async getPhoto(id) { return photos()[id] || null; },
    async getDisplay(id) { return [...SAMPLE_DISPLAYS, ...extra()].find(d => d.id === id && d.status === 'approved' && !removed().has(id)) || null; },
    async getOwn(id) { return extra().find(d => d.id === id) || null; },
    async setOffTonight(id, off) { save(extra().map(d => (d.id === id ? { ...d, offDate: off ? nightKey() : '' } : d))); },
    async setPhoto(id, image) { setPhoto(id, isJpeg(image, PHOTO_MAX) ? image : null); },
    async removePhoto(id) {
      setPhoto(id, null);
      save(extra().map(d => (d.id === id ? { ...d, thumb: '' } : d)));
    },
    // Copy every display into an archive on this phone, then clear the map
    async startNewYear(year, onProgress = () => {}) {
      const all = [...SAMPLE_DISPLAYS.filter(d => !removed().has(d.id)), ...extra()];
      const arch = LS.get('lm.demo.archive', {}); arch[year - 1] = all; LS.set('lm.demo.archive', arch);
      LS.set('lm.demo.removed', SAMPLE_DISPLAYS.map(d => d.id)); save([]); LS.set('lm.demo.photos', {});
      onProgress(all.length, all.length);
      return { archived: all.length };
    },
    async listApproved() {
      const gone = removed();
      return SAMPLE_DISPLAYS.filter(d => !gone.has(d.id)).concat(extra().filter(d => d.status === 'approved'));
    },
    async submit(entry, photo, owner) {
      const list = extra(), id = 'u' + Date.now().toString(36);
      list.push({ ...cleanEntry(entry), id, status: 'pending', createdAt: Date.now(), mine: true });
      save(list);
      if (photo) setPhoto(id, photo);
      if (owner) setOwner(id, ownerDoc(owner));
      return id;
    },
    // Found on this phone by its address and the owner's name: true if the name matches (or it had none yet)
    async claim(id, owner) {
      const o = owners()[id], me = ownerDoc(owner);
      if (o && o.name !== me.name) return false;
      if (!o) setOwner(id, me);
      LS.set('lm.demo.claims', [...claims(), id]);
      return true;
    },
    async ownerNameNeeded() { const o = owners(); return extra().filter(d => d.mine && !o[d.id]); },
    async setThumbs(list) { const m = new Map(list.map(x => [x.id, x.thumb])); save(extra().map(d => (m.has(d.id) ? { ...d, thumb: m.get(d.id) } : d))); },
    async setOwnerName(ids, owner) { ids.forEach(id => setOwner(id, ownerDoc(owner))); },
    async ownerNames() { const o = owners(), out = {}; for (const k in o) out[k] = `${o[k].first} ${o[k].last}`; return out; },
    async isAdmin() { return true; },
    async signIn() { return true; },
    async listPending() { return extra().filter(d => d.status === 'pending'); },
    watchPending(onList) { onList(extra().filter(d => d.status === 'pending')); return () => {}; },
    async approve(id) { save(extra().map(d => (d.id === id ? { ...d, status: 'approved' } : d))); },
    async unapprove(id) { save(extra().map(d => (d.id === id ? { ...d, status: 'pending' } : d))); },
    async myDisplays() { const c = claims(); return extra().filter(d => d.mine || c.has(d.id)).map(d => ({ ...d, canRemove: !!d.mine })); },
    async update(id, entry, status) {
      const c = cleanEntry(entry); for (const k of ['thumb', 'link', 'linkTitle']) if (!(k in entry)) delete c[k];
      save(extra().map(d => (d.id === id ? { ...d, ...c, status, updatedAt: Date.now() } : d)));
    },
    async reject(id) { save(extra().filter(d => d.id !== id)); setPhoto(id, null); setOwner(id, null); },
    async remove(id) {
      setPhoto(id, null); setOwner(id, null);
      if (id.startsWith('s')) { const g = removed(); g.add(id); LS.set('lm.demo.removed', [...g]); }
      else save(extra().filter(d => d.id !== id));
    }
  };
}

async function liveStore(cfg) {
  const v = '11.10.0', base = `https://www.gstatic.com/firebasejs/${v}`;
  const [{ initializeApp }, fs, au] = await Promise.all([
    import(`${base}/firebase-app.js`), import(`${base}/firebase-firestore.js`), import(`${base}/firebase-auth.js`)
  ]);
  const app = initializeApp(cfg);
  const db = fs.getFirestore(app);
  const auth = au.getAuth(app);
  // Testing only: point at Google's local test database instead of the real one (never set in the live app)
  if (cfg.emulators) {
    fs.connectFirestoreEmulator(db, ...cfg.emulators.firestore);
    au.connectAuthEmulator(auth, cfg.emulators.auth, { disableWarnings: true });
  }
  const col = fs.collection(db, 'displays');
  const rows = snap => snap.docs.map(d => ({ id: d.id, ...d.data() }));
  // Coming back from Google's sign-in page (used when a pop-up isn't allowed): collect that sign-in first.
  // Only when we sent them there, and never wait more than a few seconds.
  const REDIRECT = 'tcl.signinRedirect';
  let wentToGoogle = false;
  try { wentToGoogle = !!sessionStorage.getItem(REDIRECT); sessionStorage.removeItem(REDIRECT); } catch (e) { /* private mode */ }
  const redirectDone = wentToGoogle
    ? Promise.race([au.getRedirectResult(auth).catch(e => console.warn('Sign-in on return', e.code || e)), new Promise(r => setTimeout(r, 6000))])
    : Promise.resolve();
  // Wait until the saved sign-in has fully loaded (Google's own "ready" signal), so nobody is checked too early
  const authReady = redirectDone.then(() => (auth.authStateReady ? auth.authStateReady() : new Promise(r => au.onAuthStateChanged(auth, () => r(), () => r()))))
    .catch(() => {});
  const userListeners = new Set();
  let adminCheck = null;
  // Whoever is signed in on this phone; if nobody, a private anonymous ID (needs Anonymous sign-in on in Firebase)
  const phoneId = async () => {
    await authReady;
    if (auth.currentUser) return auth.currentUser;
    try { return (await au.signInAnonymously(auth)).user; } catch (e) { console.warn('No anonymous sign-in', e.code || e); return null; }
  };
  au.onAuthStateChanged(auth, () => { adminCheck = null; userListeners.forEach(f => { try { f(); } catch (e) { console.error(e); } }); });

  return {
    mode: 'live',
    // Tell the app when someone signs in or out (including a sign-in that finishes loading late)
    onUserChange(f) { userListeners.add(f); return () => userListeners.delete(f); },
    async listApproved() {
      try {
        const list = rows(await fs.getDocs(fs.query(col, fs.where('status', '==', 'approved'))));
        LS.set('lm.cache.approved', list);
        return list;
      } catch (e) {
        const cached = LS.get('lm.cache.approved', null); // no signal: use the last list this phone saw
        if (cached) return cached;
        throw e;
      }
    },
    async submit(entry, photo, owner) {
      const data = { ...cleanEntry(entry), status: 'pending', createdAt: fs.serverTimestamp() };
      const u = await phoneId();
      if (u) data.ownerUid = u.uid; else data.thumb = ''; // a photo needs this phone's ID, so it can be checked first
      for (const k of ['thumb', 'link', 'linkTitle']) if (!data[k]) delete data[k];
      let ref = null;
      // The display and the owner's name go in together
      if (u && owner) {
        try {
          const r = fs.doc(col), b = fs.writeBatch(db);
          b.set(r, data); b.set(fs.doc(db, 'owners', r.id), { ...ownerDoc(owner), updatedAt: fs.serverTimestamp() });
          await b.commit(); ref = r;
        } catch (e) { if (e.code !== 'permission-denied') throw e; } // older database rules: send it without the name
      }
      if (!ref) try { ref = await fs.addDoc(col, data); }
      catch (e) {
        // Older database rules don't know about photos or ownerUid yet: send it without them, so nobody is ever turned away
        if (e.code !== 'permission-denied' || (!data.ownerUid && !data.thumb && !data.link)) throw e;
        delete data.thumb; delete data.link; delete data.linkTitle; photo = null;
        try { ref = await fs.addDoc(col, data); }
        catch (e2) { if (!data.ownerUid || e2.code !== 'permission-denied') throw e2; delete data.ownerUid; ref = await fs.addDoc(col, data); }
      }
      if (photo && data.thumb && data.ownerUid) {
        try { await this.setPhoto(ref.id, photo, data.ownerUid); }
        catch (e) { console.warn('The photo could not be saved', e.code || e); } // the display itself is in
      }
      return ref.id;
    },
    // The latest details of one display (null if it's no longer on the map; undefined if we couldn't check)
    async getDisplay(id) {
      try { const s = await fs.getDoc(fs.doc(db, 'displays', id)); return s.exists() && s.data().status === 'approved' ? { id, ...s.data() } : null; }
      catch (e) { return e.code === 'permission-denied' ? null : undefined; }
    },
    // The person who added a display (or an admin) switches its lights off for tonight, or back on
    async setOffTonight(id, off) { await fs.updateDoc(fs.doc(db, 'displays', id), { offDate: off ? nightKey() : '' }); },
    async getPhoto(id) {
      try { const s = await fs.getDoc(fs.doc(db, 'photos', id)); return s.exists() ? s.data().image : null; }
      catch (e) { return null; }
    },
    // Put up (or replace) the full photo; no photo deletes it
    async setPhoto(id, image, ownerUid) {
      const ref = fs.doc(db, 'photos', id);
      if (!isJpeg(image, PHOTO_MAX)) { await fs.deleteDoc(ref); return; }
      const u = await phoneId();
      await fs.setDoc(ref, { image, ownerUid: ownerUid || (u ? u.uid : ''), updatedAt: fs.serverTimestamp() });
    },
    // Admin: take a display's photo off, keeping the display
    async removePhoto(id) {
      await fs.updateDoc(fs.doc(db, 'displays', id), { thumb: '' });
      await fs.deleteDoc(fs.doc(db, 'photos', id));
    },
    // Admin: copy every display (on the map and waiting) into archive/<last year>, then clear them all.
    // Nothing is deleted unless the copy worked first.
    async startNewYear(year, onProgress = () => {}) {
      const all = (await fs.getDocs(col)).docs;
      const arch = String(year - 1), total = all.length;
      const chunks = (list, n) => Array.from({ length: Math.ceil(list.length / n) }, (_, i) => list.slice(i * n, i * n + n));
      for (const part of chunks(all, 200)) {
        const b = fs.writeBatch(db);
        part.forEach(d => b.set(fs.doc(db, 'archive', arch, 'displays', d.id), { ...d.data(), archivedAt: fs.serverTimestamp() }));
        await b.commit();
      }
      await fs.setDoc(fs.doc(db, 'archive', arch), { season: arch, displays: total, clearedAt: fs.serverTimestamp(), newSeason: String(year) }, { merge: true });
      let done = 0;
      for (const part of chunks(all, 150)) {
        const b = fs.writeBatch(db);
        part.forEach(d => { b.delete(d.ref); b.delete(fs.doc(db, 'photos', d.id)); b.delete(fs.doc(db, 'owners', d.id)); });
        await b.commit();
        done += part.length; onProgress(done, total);
      }
      try { // owners' "found it on another phone" records
        for (const part of chunks((await fs.getDocs(fs.collection(db, 'claims'))).docs, 400)) {
          const b = fs.writeBatch(db); part.forEach(d => b.delete(d.ref)); await b.commit();
        }
      } catch (e) { console.warn('claims not cleared', e.code || e); }
      LS.set('lm.cache.approved', []);
      return { archived: total };
    },
    // This phone's displays: the ones it added (which it can remove), and ones it found by address and name.
    // Throws if the database can't be reached, so the page can say so instead of showing an empty form.
    async myDisplays() {
      await authReady;
      const u = auth.currentUser;
      if (!u) return [];
      const snap = await fs.getDocs(fs.query(col, fs.where('ownerUid', '==', u.uid)));
      // No signal: the database answers from this phone's memory, which may simply be empty. That's "couldn't check", not "none".
      if (snap.metadata.fromCache && snap.empty) throw new Error("Can't reach the database right now");
      const own = rows(snap);
      const found = [];
      try {
        const cs = rows(await fs.getDocs(fs.query(fs.collection(db, 'claims'), fs.where('uid', '==', u.uid))));
        for (const c of cs) {
          if (own.some(d => d.id === c.displayId) || found.some(d => d.id === c.displayId)) continue;
          try { const s = await fs.getDoc(fs.doc(db, 'displays', c.displayId)); if (s.exists()) found.push({ id: s.id, ...s.data() }); }
          catch (e) { if (e.code !== 'permission-denied') throw e; } // the name was changed since: no longer theirs
        }
      } catch (e) { if (e.code !== 'permission-denied') throw e; } // older database rules
      return [...own.map(d => ({ ...d, canRemove: true })), ...found.map(d => ({ ...d, canRemove: false }))];
    },
    // "This display is mine": true if the name matches the owner's (or it had no name yet, and theirs is saved)
    async claim(id, owner) {
      const u = await phoneId();
      if (!u) throw new Error('No sign-in on this phone');
      const me = ownerDoc(owner), cref = fs.doc(db, 'claims', u.uid + '_' + id);
      const c = { uid: u.uid, displayId: id, name: me.name, at: fs.serverTimestamp() };
      try { await fs.setDoc(cref, c); return true; } catch (e) { if (e.code !== 'permission-denied') throw e; }
      try {
        const b = fs.writeBatch(db);
        b.set(cref, c); b.set(fs.doc(db, 'owners', id), { ...me, updatedAt: fs.serverTimestamp() });
        await b.commit(); return true;
      } catch (e) { if (e.code !== 'permission-denied') throw e; return false; }
    },
    // Displays this phone added that have no owner's name yet (asked once). Never signs anyone in.
    async ownerNameNeeded() {
      await authReady;
      const u = auth.currentUser;
      if (!u) return [];
      try {
        const own = rows(await fs.getDocs(fs.query(col, fs.where('ownerUid', '==', u.uid))));
        const need = [];
        for (const d of own) if (!(await fs.getDoc(fs.doc(db, 'owners', d.id))).exists()) need.push(d);
        return need;
      } catch (e) { return []; } // no signal, or older database rules: don't ask now
    },
    async setOwnerName(ids, owner) {
      const b = fs.writeBatch(db), me = ownerDoc(owner);
      ids.forEach(id => b.set(fs.doc(db, 'owners', id), { ...me, updatedAt: fs.serverTimestamp() }));
      await b.commit();
    },
    // Admin: put smaller photo previews in (the "Tidy up photos" button)
    async setThumbs(list, onProgress = () => {}) {
      let done = 0;
      for (let i = 0; i < list.length; i += 300) {
        const b = fs.writeBatch(db);
        list.slice(i, i + 300).forEach(x => b.update(fs.doc(db, 'displays', x.id), { thumb: x.thumb }));
        await b.commit(); done += Math.min(300, list.length - i); onProgress(done, list.length);
      }
      LS.set('lm.cache.approved', []);
    },
    // Admin: each display's owner's name
    async ownerNames() {
      try { const out = {}; (await fs.getDocs(fs.collection(db, 'owners'))).docs.forEach(d => { out[d.id] = `${d.data().first} ${d.data().last}`; }); return out; }
      catch (e) { return {}; }
    },
    // The owner's (or an admin's) own display, fresh from the database: null if it's gone
    async getOwn(id) {
      await authReady;
      const s = await fs.getDocFromServer(fs.doc(db, 'displays', id));
      return s.exists() ? { id: s.id, ...s.data() } : null;
    },
    async update(id, entry, status) {
      const data = { ...cleanEntry(entry), status, updatedAt: fs.serverTimestamp() };
      for (const k of ['thumb', 'link', 'linkTitle']) if (!(k in entry)) delete data[k]; // leave the photo and link as they were
      await fs.updateDoc(fs.doc(db, 'displays', id), data);
    },
    isAdmin() {
      // Remembered for this signed-in person, so the check happens once rather than on every screen
      adminCheck ??= (async () => {
        await authReady;
        const u = auth.currentUser;
        if (!u || u.isAnonymous) return false;
        try { return (await fs.getDoc(fs.doc(db, 'admins', u.uid))).exists(); } catch (e) { console.warn('admin check failed', e.code || e.message); adminCheck = null; return false; }
      })();
      return adminCheck;
    },
    async signIn() {
      const provider = new au.GoogleAuthProvider();
      try { await au.signInWithPopup(auth, provider); }
      catch (e) {
        try { sessionStorage.setItem(REDIRECT, '1'); } catch (x) { /* private mode */ }
        await au.signInWithRedirect(auth, provider);
      }
      adminCheck = null;
      return this.isAdmin();
    },
    async whoAmI() { await authReady; const u = auth.currentUser; return u && !u.isAnonymous ? { uid: u.uid, email: u.email } : null; },
    async listPending() { await authReady; return rows(await fs.getDocs(fs.query(col, fs.where('status', '==', 'pending')))); },
    // Calls onList with the waiting displays now and again whenever one is added or changes; returns "stop"
    watchPending(onList, onError) {
      let stop = () => {}, stopped = false;
      authReady.then(() => {
        if (stopped) return;
        stop = fs.onSnapshot(fs.query(col, fs.where('status', '==', 'pending')), snap => onList(rows(snap)), onError);
      });
      return () => { stopped = true; stop(); };
    },
    async approve(id) { await fs.updateDoc(fs.doc(db, 'displays', id), { status: 'approved', approvedAt: fs.serverTimestamp() }); },
    async unapprove(id) { await fs.updateDoc(fs.doc(db, 'displays', id), { status: 'pending' }); },
    async signOut() { await au.signOut(auth); adminCheck = null; },
    // What the database says to this phone, step by step, for tracking down problems
    async diagnose() {
      const out = [];
      const step = async (label, f) => { try { out.push([label, await f()]); } catch (e) { out.push([label, 'ERROR ' + (e.code || '') + ' ' + (e.message || e)]); } };
      await authReady;
      const u = auth.currentUser;
      out.push(['Database project', cfg.projectId]);
      out.push(['Signed in as', u ? `${u.email || '(no email)'} · ${u.isAnonymous ? 'anonymous phone ID' : 'Google'} · ID ${u.uid}` : 'nobody']);
      await step('Admin entry for this ID', async () => (u ? ((await fs.getDoc(fs.doc(db, 'admins', u.uid))).exists() ? 'yes' : 'NO') : 'not signed in'));
      await step('Waiting (status = pending)', async () => {
        const r = rows(await fs.getDocs(fs.query(col, fs.where('status', '==', 'pending'))));
        return `${r.length}${r.length ? ': ' + r.map(d => d.address).join('; ') : ''}`;
      });
      await step('On the map (status = approved)', async () => (await fs.getDocs(fs.query(col, fs.where('status', '==', 'approved')))).size);
      await step('Every display (admins only)', async () => {
        const r = rows(await fs.getDocs(col));
        return `${r.length}${r.length ? ': ' + r.map(d => `${d.address} [${d.status}]${d.ownerUid ? ' owner ' + String(d.ownerUid).slice(0, 6) : ''}`).join('; ') : ''}`;
      });
      await step('Added from this phone', async () => {
        if (!u) return 'not signed in';
        const r = rows(await fs.getDocs(fs.query(col, fs.where('ownerUid', '==', u.uid))));
        return `${r.length}${r.length ? ': ' + r.map(d => `${d.address} [${d.status}]`).join('; ') : ''}`;
      });
      return out;
    },
    // Removing a display takes its photo with it (the photo first, while this phone can still prove it's theirs)
    async reject(id) { await this.remove(id); },
    async remove(id) {
      await fs.deleteDoc(fs.doc(db, 'photos', id)).catch(() => {});
      await fs.deleteDoc(fs.doc(db, 'owners', id)).catch(() => {}); // the owner's name goes with it
      await fs.deleteDoc(fs.doc(db, 'displays', id));
    }
  };
}

// Live, but the database couldn't be reached (no signal, or it's down): show the last list this phone saw,
// never the made-up sample displays
function offlineStore() {
  const fail = async () => { throw new Error("Can't reach the database right now"); };
  return {
    mode: 'offline',
    async listApproved() { return LS.get('lm.cache.approved', []); },
    myDisplays: fail, claim: fail, async ownerNameNeeded() { return []; }, setOwnerName: fail, async ownerNames() { return {}; },
    update: fail, getPhoto: async () => null, getDisplay: async () => undefined, setOffTonight: fail, setPhoto: fail, removePhoto: fail, startNewYear: fail,
    submit: fail, signIn: fail, listPending: fail, approve: fail, reject: fail, remove: fail,
    async isAdmin() { return false; },
    async whoAmI() { return null; }
  };
}

export async function openStore() {
  if (CONFIG.firebase) {
    try { return await liveStore(CONFIG.firebase); }
    catch (e) { console.error('Could not reach Firebase', e); return offlineStore(); }
  }
  return demoStore();
}
