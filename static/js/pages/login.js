/* Sign-in page. See services/auth.js: this is a demonstration, not security. */
(function (IMS) {
  'use strict';

  const { $, html, setHtml } = IMS;

  document.addEventListener('DOMContentLoaded', function () {
    if (IMS.auth.currentUser()) {
      location.replace(IMS.auth.destination());
      return;
    }

    const form = $('#login-form');
    $('#store-name').textContent = IMS.config.storeName;

    IMS.forms.onSubmit(form, async function (values) {
      await IMS.auth.login(values);
      location.href = IMS.auth.destination();
    });

    $('#toggle-password').addEventListener('click', function (event) {
      const show = form.elements.password.type === 'password';
      form.elements.password.type = show ? 'text' : 'password';
      event.currentTarget.textContent = show ? 'Hide' : 'Show';
      event.currentTarget.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
    });

    setHtml(
      $('#demo-accounts'),
      IMS.config.demoAccounts.map(
        (account) => html`<tr>
          <td>${account.name}</td>
          <td><code>${account.username}</code></td>
          <td><code>${account.password}</code></td>
          <td><button type="button" class="link" data-username="${account.username}">Use<span class="visually-hidden"> ${account.name}</span></button></td>
        </tr>`
      )
    );
    IMS.on($('#demo-accounts'), 'click', '[data-username]', function (event, button) {
      const account = IMS.config.demoAccounts.find((item) => item.username === button.dataset.username);
      IMS.forms.clearErrors(form);
      form.elements.username.value = account.username;
      form.elements.password.value = account.password;
      $('[type=submit]', form).focus();
    });
  });
})((window.IMS = window.IMS || {}));
