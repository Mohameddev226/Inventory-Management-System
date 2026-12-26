/*
 * ACCOUNTS KEPT IN THE BROWSER. THIS IS NOT SECURITY.
 *
 * Signing in and signing up both happen in the visitor's browser. Accounts are
 * kept in localStorage, so they exist on one device only, and anyone using that
 * browser can change them or the session with the developer tools. Passwords are
 * stored as salted hashes, so that a password typed here is not left readable,
 * but only a server can really protect an account. See docs/DJANGO_INTEGRATION.md
 * for replacing this file with Django's own accounts.
 */
(function (IMS) {
  'use strict';

  const SESSION_KEY = 'ims.session';
  const ACCOUNTS_KEY = 'ims.accounts';
  const HOURS = 8;
  const ITERATIONS = 310000;
  const MIN_PASSWORD = 8;

  /* ---- Storage ---- */

  function readJson(key) {
    try {
      return JSON.parse(localStorage.getItem(key));
    } catch (error) {
      return null;
    }
  }

  function writeJson(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (error) {
      throw new IMS.ValidationError({
        non_field_errors: 'This browser is blocking storage for this site, so you cannot be signed in.'
      });
    }
  }

  /* Accounts created with Sign up. */
  const registered = () => readJson(ACCOUNTS_KEY) || [];
  const tidyEmail = (email) => String(email || '').trim().toLowerCase();
  const findAccount = (email) => registered().find((account) => account.username === tidyEmail(email));

  /* ---- Passwords ---- */

  const toHex = (bytes) => Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  const fromHex = (text) => Uint8Array.from(text.match(/../g), (pair) => parseInt(pair, 16));

  async function hashPassword(password, salt, iterations) {
    if (!window.crypto || !crypto.subtle) {
      throw new IMS.ValidationError({
        non_field_errors: 'Accounts need a secure address. Open this site with https.'
      });
    }
    const text = new TextEncoder().encode(password.normalize('NFKC'));
    const key = await crypto.subtle.importKey('raw', text, 'PBKDF2', false, ['deriveBits']);
    const settings = { name: 'PBKDF2', hash: 'SHA-256', salt: fromHex(salt), iterations: iterations };
    return toHex(new Uint8Array(await crypto.subtle.deriveBits(settings, key, 256)));
  }

  /* ---- Session ---- */

  /*
   * Kept in localStorage so that every tab shares it, as a session cookie would be.
   * A session counts only while its account exists.
   */
  function currentUser() {
    const session = readJson(SESSION_KEY);
    if (!session || (session.expires !== null && session.expires < Date.now())) return null;
    return findAccount(session.username) ? session : null;
  }

  function startSession(account, remember) {
    const session = {
      username: account.username,
      name: account.name,
      expires: remember ? null : Date.now() + HOURS * 3600000
    };
    writeJson(SESSION_KEY, session);
    return session;
  }

  /* Only addresses of this application's own pages are accepted, never another site. */
  function safeNext(next) {
    const { login, signup, ...pages } = IMS.config.routes;
    const page = String(next || '').split('?')[0];
    return Object.values(pages).some((route) => route === page || route.replace('.html', '') === page) ? next : null;
  }

  IMS.auth = {
    key: SESSION_KEY,
    currentUser: currentUser,

    /*
     * Saying whether an email has an account is only reasonable while accounts
     * live in the visitor's own browser. A server must not reveal it.
     */
    hasAccount: (email) => Boolean(findAccount(email)),

    /* username: the email address the account was created with. */
    async login({ username, password, remember }) {
      const fields = {};
      const account = findAccount(username);
      if (!tidyEmail(username)) fields.username = 'Enter your email.';
      else if (!account) fields.username = 'There is no account with this email in this browser yet.';
      if (!password) fields.password = 'Enter your password.';
      if (Object.keys(fields).length) throw new IMS.ValidationError(fields);

      if ((await hashPassword(password, account.salt, account.iterations)) !== account.hash) {
        throw new IMS.ValidationError({ password: 'The password is not correct.' });
      }
      return startSession(account, remember);
    },

    /* Creates an account. Signing in is a separate step. The email address becomes the username. */
    async register({ name, email, password, password_confirm }) {
      const fields = {};
      const fullName = String(name || '').trim().replace(/\s+/g, ' ');
      const username = tidyEmail(email);

      if (!fullName) fields.name = 'Enter your full name.';
      else if (fullName.length > 60) fields.name = 'Use 60 characters or fewer.';

      if (!username) fields.email = 'Enter your email address.';
      else if (username.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(username)) {
        fields.email = 'Enter an email address like name@example.com.';
      } else if (findAccount(username)) {
        fields.email = 'This email already has an account. Sign in instead.';
      }

      if (!password) fields.password = 'Enter a password.';
      else if (password.length < MIN_PASSWORD) fields.password = 'Use at least ' + MIN_PASSWORD + ' characters.';
      else if (password.toLowerCase() === username) fields.password = 'Do not use your email as the password.';

      if (!password_confirm) fields.password_confirm = 'Enter the password again.';
      else if (password && password !== password_confirm) fields.password_confirm = 'The passwords do not match.';

      if (Object.keys(fields).length) throw new IMS.ValidationError(fields);

      const salt = toHex(crypto.getRandomValues(new Uint8Array(16)));
      const account = {
        username: username,
        name: fullName,
        salt: salt,
        iterations: ITERATIONS,
        hash: await hashPassword(password, salt, ITERATIONS),
        created_at: new Date().toISOString()
      };
      writeJson(ACCOUNTS_KEY, registered().concat(account));
    },

    /* Names to show for the usernames stored on stock movements. */
    names: () => new Map(registered().map((account) => [account.username, account.name])),

    logout() {
      localStorage.removeItem(SESSION_KEY);
      location.href = IMS.url('login');
    },

    /* Sends signed-out visitors to the sign-in page and back again afterwards. */
    guard() {
      if (currentUser()) return;
      const page = location.pathname.split('/').pop();
      location.replace(IMS.url('login', { next: page + location.search }));
    },

    /* The page asked for before signing in, or null. */
    requestedPage: () => safeNext(IMS.query.get().next),

    destination: () => IMS.auth.requestedPage() || IMS.url('dashboard')
  };

  /* Pages marked <html data-auth="required"> run this before anything is drawn. */
  if (document.documentElement.dataset.auth === 'required') IMS.auth.guard();
})((window.IMS = window.IMS || {}));
