/* Dialogs, drop-down menus and notifications. */
(function (IMS) {
  'use strict';

  const { html, setHtml, $, $$ } = IMS;

  /* ---- Dialogs ---- */

  function openDialog({ title, body, footer, wide }) {
    const dialog = document.createElement('dialog');
    dialog.className = wide ? 'dialog dialog-wide' : 'dialog';
    dialog.setAttribute('aria-labelledby', 'dialog-title');
    setHtml(
      dialog,
      html`<form method="dialog" novalidate>
        <header class="dialog-head">
          <h2 id="dialog-title">${title}</h2>
          <button type="button" class="icon-button" data-close aria-label="Close">${IMS.icon('close')}</button>
        </header>
        <div class="dialog-body">${body}</div>
        <footer class="dialog-foot">${footer}</footer>
      </form>`
    );
    dialog.addEventListener('close', () => dialog.remove());
    IMS.on(dialog, 'click', '[data-close]', () => dialog.close());
    document.body.append(dialog);
    dialog.showModal();
    return dialog;
  }

  IMS.dialog = {
    open: openDialog,

    /* Resolves to true when confirmed, false when cancelled or closed. */
    confirm({ title, message, confirm, cancel = 'Cancel', danger }) {
      return new Promise(function (resolve) {
        const dialog = openDialog({
          title: title,
          body: html`<p>${message}</p>`,
          footer: html`<button type="button" class="button" data-close>${cancel}</button>
            <button type="submit" class="button ${danger ? 'button-danger' : 'button-primary'}" value="yes">${confirm}</button>`
        });
        $(danger ? '[data-close].button' : '[type=submit]', dialog).focus();
        dialog.addEventListener('close', () => resolve(dialog.returnValue === 'yes'));
      });
    },

    /*
     * A dialog holding a form. save(values) may throw a ValidationError, which is
     * shown beside the fields. Resolves to what save() returned, or null.
     */
    form({ title, body, submit, danger, save }) {
      return new Promise(function (resolve) {
        let result = null;
        const dialog = openDialog({
          title: title,
          body: body,
          footer: html`<button type="button" class="button" data-close>Cancel</button>
            <button type="submit" class="button ${danger ? 'button-danger' : 'button-primary'}">${submit}</button>`
        });
        const form = $('form', dialog);
        const first = $('.dialog-body input, .dialog-body select, .dialog-body textarea', dialog);
        if (first) first.focus();
        IMS.forms.onSubmit(form, async function (values) {
          result = await save(values);
          dialog.close();
        });
        dialog.addEventListener('close', () => resolve(result));
      });
    }
  };

  /* ---- Menus ---- */

  let openMenu = null;

  function closeMenu(returnFocus) {
    if (!openMenu) return;
    const { element, trigger } = openMenu;
    openMenu = null;
    element.remove();
    trigger.setAttribute('aria-expanded', 'false');
    if (returnFocus) trigger.focus();
  }

  IMS.menu = {
    /* items: { label, href } or { label, action, danger } or { separator: true } */
    open(trigger, items) {
      const reopened = openMenu && openMenu.trigger === trigger;
      closeMenu();
      if (reopened) return;

      const element = document.createElement('div');
      element.className = 'menu';
      element.setAttribute('role', 'menu');
      setHtml(
        element,
        items.map(function (item, i) {
          if (item.separator) return html`<div class="menu-separator" role="separator"></div>`;
          if (item.href) return html`<a role="menuitem" tabindex="-1" href="${item.href}">${item.label}</a>`;
          return html`<button type="button" role="menuitem" tabindex="-1" data-index="${i}" class="${item.danger ? 'is-danger' : ''}">${item.label}</button>`;
        })
      );
      document.body.append(element);

      const box = trigger.getBoundingClientRect();
      const below = box.bottom + 4 + element.offsetHeight <= window.innerHeight;
      element.style.left = Math.max(8, box.right - element.offsetWidth) + 'px';
      element.style.top = (below ? box.bottom + 4 : Math.max(8, box.top - element.offsetHeight - 4)) + 'px';

      trigger.setAttribute('aria-expanded', 'true');
      openMenu = { element: element, trigger: trigger };
      const entries = $$('[role=menuitem]', element);
      entries[0].focus({ preventScroll: true });

      IMS.on(element, 'click', '[data-index]', function (event, button) {
        closeMenu(true);
        items[Number(button.dataset.index)].action();
      });
      element.addEventListener('keydown', function (event) {
        const at = entries.indexOf(document.activeElement);
        const next = { ArrowDown: at + 1, ArrowUp: at - 1 + entries.length, Home: 0, End: entries.length - 1 }[event.key];
        if (next !== undefined) {
          event.preventDefault();
          entries[next % entries.length].focus();
        } else if (event.key === 'Escape') {
          closeMenu(true);
        } else if (event.key === 'Tab') {
          closeMenu(true);
        }
      });
    }
  };

  document.addEventListener('pointerdown', function (event) {
    if (openMenu && !openMenu.element.contains(event.target) && !openMenu.trigger.contains(event.target)) closeMenu();
  });
  window.addEventListener('scroll', () => closeMenu(), true);
  window.addEventListener('resize', () => closeMenu());

  /* ---- Notifications ---- */

  let toastTimer;

  /* link: { label, action } adds one follow-up action. */
  IMS.toast = function (message, { error, link } = {}) {
    let region = $('#toast');
    if (!region) {
      region = document.createElement('div');
      region.id = 'toast';
      region.setAttribute('role', 'status');
      document.body.append(region);
    }
    clearTimeout(toastTimer);
    setHtml(
      region,
      html`<div class="toast ${error ? 'is-error' : ''}">
        <span>${message}</span>
        ${link ? html`<button type="button" class="toast-link">${link.label}</button>` : ''}
        <button type="button" class="icon-button" aria-label="Dismiss">${IMS.icon('close')}</button>
      </div>`
    );
    const clear = () => region.replaceChildren();
    $('.icon-button', region).addEventListener('click', clear);
    if (link) {
      $('.toast-link', region).addEventListener('click', function () {
        clear();
        link.action();
      });
    }
    toastTimer = setTimeout(clear, error || link ? 9000 : 5000);
  };
})((window.IMS = window.IMS || {}));
