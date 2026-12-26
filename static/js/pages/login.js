/* Sign in and Sign up. See services/auth.js: accounts live in the browser, which is not security. */
(function (IMS) {
  'use strict';

  const { $, $$, html } = IMS;
  const HANDOVER_KEY = 'ims.handover';

  /* Replaces this page, so that Back does not return to the form. */
  const enter = () => location.replace(IMS.auth.destination());

  /*
   * What one form tells the other: { email, created }. The email is then typed only
   * once, and Sign in can say that the account was created. Never the password.
   */
  function handOver(details) {
    try {
      sessionStorage.setItem(HANDOVER_KEY, JSON.stringify(details));
    } catch (error) {
      /* Without storage the other form simply starts empty. */
    }
  }

  function takeOver() {
    try {
      const details = JSON.parse(sessionStorage.getItem(HANDOVER_KEY));
      sessionStorage.removeItem(HANDOVER_KEY);
      return details || {};
    } catch (error) {
      return {};
    }
  }

  document.addEventListener('DOMContentLoaded', function () {
    if (IMS.auth.currentUser()) {
      enter();
      return;
    }

    const form = $('#auth-form');
    const isSignup = form.dataset.mode === 'signup';

    const email = form.elements[isSignup ? 'email' : 'username'];

    /* Keep the page that was asked for while moving between the two forms. */
    const otherForm = IMS.url(isSignup ? 'login' : 'signup', { next: IMS.auth.requestedPage() });
    $('#auth-switch').href = otherForm;
    $('.auth-box').addEventListener('click', function (event) {
      if (event.target.closest('a')) handOver({ email: email.value.trim() });
    });

    const received = takeOver();
    if (received.email) {
      email.value = received.email;
      form.elements[isSignup ? 'name' : 'password'].focus();
    }
    if (received.created) {
      IMS.setHtml($('[data-form-alert]', form), html`
        <p class="alert alert-success" role="status">Your account is ready. Enter your password to sign in.</p>`);
    }

    function offerSignup(address) {
      IMS.setHtml($('[data-form-alert]', form), html`
        <div class="alert" role="alert">
          <p>There is no account for <strong>${address}</strong> in this browser yet. Create it once, then you can sign in with it here.</p>
          <a class="button" href="${otherForm}">Create this account</a>
        </div>`);
    }

    IMS.forms.onSubmit(form, async function (values) {
      if (!isSignup && email.value.trim() && !IMS.auth.hasAccount(email.value)) {
        offerSignup(email.value.trim());
        return;
      }
      const button = $('[type=submit]', form);
      button.disabled = true;
      try {
        if (isSignup) {
          await IMS.auth.register(values);
          handOver({ email: email.value.trim(), created: true });
          location.replace(otherForm);
        } else {
          await IMS.auth.login(values);
          enter();
        }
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
