/*
 * DEMONSTRATION SIGN-IN. THIS IS NOT SECURITY.
 *
 * The check runs in the visitor's browser against accounts listed in config.js.
 * Anyone can read those accounts, edit the stored session or open the data in
 * the browser's developer tools. Real authentication has to happen on a server;
 * see docs/DJANGO_INTEGRATION.md for replacing this file with Django's own login.
 */
(function (IMS) {
  'use strict';

  const KEY = 'ims.session';
  const HOURS = 8;

  /* Kept in localStorage so that every tab shares it, as a session cookie would be. */
  function currentUser() {
    try {
      const session = JSON.parse(localStorage.getItem(KEY));
      return session && (session.expires === null || session.expires > Date.now()) ? session : null;
    } catch (error) {
      return null;
    }
  }

  /* Only addresses of this application's own pages are accepted, never another site. */
  function safeNext(next) {
    const page = String(next || '').split('?')[0];
    const pages = Object.values(IMS.config.routes).filter((route) => route !== IMS.config.routes.login);
    return pages.some((route) => route === page || route.replace('.html', '') === page) ? next : null;
  }

  IMS.auth = {
    key: KEY,
    currentUser: currentUser,

    async login({ username, password, remember }) {
      const fields = {};
      const name = String(username || '').trim().toLowerCase();
      if (!name) fields.username = 'Enter your username.';
      if (!password) fields.password = 'Enter your password.';
      if (Object.keys(fields).length) throw new IMS.ValidationError(fields);

      const account = IMS.config.demoAccounts.find((item) => item.username === name && item.password === password);
      if (!account) {
        throw new IMS.ValidationError({ non_field_errors: 'The username or password is not correct.' });
      }
      const session = {
        username: account.username,
        name: account.name,
        expires: remember ? null : Date.now() + HOURS * 3600000
      };
      localStorage.setItem(KEY, JSON.stringify(session));
      return session;
    },

    logout() {
      localStorage.removeItem(KEY);
      location.href = IMS.url('login');
    },

    /* Sends signed-out visitors to the sign-in page and back again afterwards. */
    guard() {
      if (currentUser()) return;
      const page = location.pathname.split('/').pop();
      location.replace(IMS.url('login', { next: page + location.search }));
    },

    destination: () => safeNext(IMS.query.get().next) || IMS.url('dashboard')
  };

  /* Pages marked <html data-auth="required"> run this before anything is drawn. */
  if (document.documentElement.dataset.auth === 'required') IMS.auth.guard();
})((window.IMS = window.IMS || {}));
