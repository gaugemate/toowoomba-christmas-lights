// Night screen: dark colours so the phone isn't glaring in the car at night.
// Follows the phone's own Dark Mode setting; the ☾ Night / ☀︎ Day button on the drive screen overrides it
// (kept on this phone). Runs before the page is drawn, so there's no bright flash when the app opens.
(function () {
  var pref = null, mq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  try { pref = localStorage.getItem('tcl.theme'); } catch (e) { /* private mode */ }
  function apply() {
    var night = pref === 'night' || (pref !== 'day' && !!(mq && mq.matches));
    document.documentElement.classList.toggle('night', night);
    var m = document.querySelector('meta[name="theme-color"]');
    if (m) m.setAttribute('content', night ? '#08120d' : '#145B35');
  }
  window.tclTheme = {
    isNight: function () { return document.documentElement.classList.contains('night'); },
    toggle: function () {
      var want = !this.isNight(), phone = !!(mq && mq.matches);
      pref = want === phone ? null : (want ? 'night' : 'day'); // back to the phone's setting when they match
      try { if (pref) localStorage.setItem('tcl.theme', pref); else localStorage.removeItem('tcl.theme'); } catch (e) { /* private mode */ }
      apply();
    }
  };
  apply();
  if (mq && mq.addEventListener) mq.addEventListener('change', apply);
  else if (mq && mq.addListener) mq.addListener(apply);
})();
