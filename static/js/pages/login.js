/* Sign in and Sign up. See services/auth.js: accounts live in the browser, which is not security. */
(function (IMS) {
  'use strict';

  const { $, $$ } = IMS;

  /* Replaces this page, so that Back does not return to the form. */
  const enter = () => location.replace(IMS.auth.destination());

  document.addEventListener('DOMContentLoaded', function () {
    if (IMS.auth.currentUser()) {
      enter();
      return;
    }

    const form = $('#auth-form');
    const isSignup = form.dataset.mode === 'signup';

    /* Keep the page that was asked for while moving between the two forms. */
    $('#auth-switch').href = IMS.url(isSignup ? 'login' : 'signup', { next: IMS.auth.requestedPage() });

    IMS.forms.onSubmit(form, async function (values) {
      const button = $('[type=submit]', form);
      button.disabled = true;
      try {
        if (isSignup) {
          const user = await IMS.auth.register(values);
          IMS.flash('Welcome, ' + user.name + '. Your account is ready.');
        } else {
          await IMS.auth.login(values);
        }
        enter();
      } catch (error) {
        button.disabled = false;
        throw error;
      }
    });

    /* One button shows or hides every password on the form. */
    $('#toggle-password').addEventListener('click', function (event) {
      const inputs = $$('[data-password]', form);
      const show = inputs[0].type === 'password';
      inputs.forEach((input) => (input.type = show ? 'text' : 'password'));
      event.currentTarget.textContent = show ? 'Hide' : 'Show';
      event.currentTarget.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
    });
  });
})((window.IMS = window.IMS || {}));
