/* Runs before the page draws, so the saved theme and language apply without a flash.
   Classic script on purpose (the CSP allows only same-origin scripts, no inline ones). */
(function () {
  try {
    var s = JSON.parse(localStorage.getItem('settings.v1') || '{}');
    var root = document.documentElement;
    if (s.theme === 'light' || s.theme === 'dark') root.setAttribute('data-theme', s.theme);
    // The guide is English only, so it takes the theme but not the language.
    var langOff = document.currentScript && document.currentScript.getAttribute('data-lang') === 'off';
    if (s.lang === 'ar' && !langOff) {
      root.lang = 'ar';
      root.dir = 'rtl';
    }
  } catch (e) {
    /* No storage: defaults apply. */
  }
})();
