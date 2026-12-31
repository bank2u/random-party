/* First on every page of the real party. 70 phones open it in the same minutes, and now and then one file does not arrive.
   The page would stay white or broken, so it is fetched again: after 1 second, then 2, 4, 8 and 16. */
(function () {
  'use strict';
  const KEY = 'lucky-again';
  const tries = (n) => {
    try {
      if (n != null) sessionStorage.setItem(KEY, n);
      return +sessionStorage.getItem(KEY) || 0;
    } catch (e) {
      return n == null ? 4 : n; // a window that keeps nothing cannot count: every 16 seconds
    }
  };
  let broken = false;
  addEventListener(
    'error',
    (e) => {
      if (broken || !(e.target instanceof HTMLScriptElement || e.target instanceof HTMLLinkElement)) return;
      broken = true;
      const n = tries();
      if (n > 4) return;
      tries(n + 1);
      setTimeout(() => location.reload(), 1000 * 2 ** n);
    },
    true, // a file that failed tells only those who listen on the way down
  );
  addEventListener('load', () => broken || tries(0));
})();
