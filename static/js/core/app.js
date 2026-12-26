/*
 * Page start-up, query-string state and messages carried between pages.
 */
(function (IMS) {
  'use strict';

  const FLASH_KEY = 'ims.flash';

  /* Query-string state, so a filtered list survives reload, back and bookmarking. */
  IMS.query = {
    get: () => Object.fromEntries(new URLSearchParams(location.search)),
    replace(values) {
      const query = new URLSearchParams();
      Object.entries(values).forEach(function ([key, value]) {
        if (value !== undefined && value !== null && value !== '' && value !== false) query.set(key, value);
      });
      const text = query.toString();
      try {
        history.replaceState(null, '', location.pathname + (text ? '?' + text : ''));
      } catch (error) {
        /* Some browsers refuse this for files opened from disk. Filters still work. */
      }
    }
  };

  /* A message shown once on the next page (Django's messages framework does the same). */
  IMS.flash = function (message) {
    sessionStorage.setItem(FLASH_KEY, message);
  };

  function showFlash() {
    const message = sessionStorage.getItem(FLASH_KEY);
    if (!message) return;
    sessionStorage.removeItem(FLASH_KEY);
    IMS.toast(message);
  }

  /* Unexpected failures. Validation errors are handled by the forms themselves. */
  IMS.reportError = function (error) {
    console.error(error);
    if (!(error instanceof IMS.StorageError)) {
      IMS.toast('Something went wrong and the action was not completed. Reload the page and try again.', { error: true });
      return;
    }
    const main = IMS.$('main');
    let alert = IMS.$('#storage-alert');
    if (!alert) {
      alert = document.createElement('div');
      alert.id = 'storage-alert';
      alert.className = 'alert';
      alert.setAttribute('role', 'alert');
      main.prepend(alert);
    }
    IMS.setHtml(
      alert,
      IMS.html`<p><strong>${error.message}</strong></p>
        <p>You can replace the saved data with the demonstration data. Anything recorded in this browser will be lost.</p>
        <button type="button" class="button" id="storage-restore">Restore demo data</button>`
    );
    IMS.$('#storage-restore').addEventListener('click', function () {
      IMS.storage.loadDemoData();
      location.reload();
    });
  };

  window.addEventListener('unhandledrejection', (event) => IMS.reportError(event.reason));

  /*
   * Entry point for page scripts.
   * start() runs once. refresh(), when given, runs after start and again
   * whenever another tab changes the data.
   */
  IMS.page = function ({ start, refresh }) {
    document.addEventListener('DOMContentLoaded', async function () {
      if (!IMS.auth.currentUser()) return;
      try {
        if (start) await start();
        if (refresh) await refresh();
        await IMS.shell.updateCounts();
        showFlash();
      } catch (error) {
        IMS.reportError(error);
      }
    });

    async function update() {
      try {
        if (refresh) await refresh();
        await IMS.shell.updateCounts();
      } catch (error) {
        IMS.reportError(error);
      }
    }

    window.addEventListener('storage', function (event) {
      if (event.key === IMS.auth.key) IMS.auth.guard();
      if (event.key === IMS.storage.key && event.newValue !== null) update();
    });

    /* The browser's Back button may bring back a page exactly as it was left. */
    window.addEventListener('pageshow', function (event) {
      if (!event.persisted) return;
      IMS.auth.guard();
      if (IMS.auth.currentUser()) update();
    });
  };
})((window.IMS = window.IMS || {}));
