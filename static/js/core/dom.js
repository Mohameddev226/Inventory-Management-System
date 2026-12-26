/*
 * Small DOM helpers and safe HTML templating.
 *
 * html`<td>${value}</td>` escapes every value it is given, so text typed by a
 * user can never become markup. Nested html`` results and arrays are allowed.
 */
(function (IMS) {
  'use strict';

  class SafeHtml {
    constructor(value) {
      this.value = value;
    }
    toString() {
      return this.value;
    }
  }

  const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

  function toHtml(value) {
    if (value === null || value === undefined || value === false || value === true) return '';
    if (value instanceof SafeHtml) return value.value;
    if (Array.isArray(value)) return value.map(toHtml).join('');
    return String(value).replace(/[&<>"']/g, (character) => ENTITIES[character]);
  }

  IMS.html = function (strings, ...values) {
    return new SafeHtml(strings.reduce((out, part, i) => out + toHtml(values[i - 1]) + part));
  };

  /* Trusted markup written in this codebase. Never pass user input to raw(). */
  IMS.raw = (markup) => new SafeHtml(markup);

  IMS.setHtml = function (element, content) {
    element.innerHTML = toHtml(content);
    return element;
  };

  IMS.$ = (selector, root) => (root || document).querySelector(selector);
  IMS.$$ = (selector, root) => Array.from((root || document).querySelectorAll(selector));

  /* Delegated listener: on(table, 'click', '[data-action]', (event, match) => ...) */
  IMS.on = function (root, type, selector, handler) {
    root.addEventListener(type, function (event) {
      const match = event.target.closest(selector);
      if (match && root.contains(match)) handler(event, match);
    });
  };

  IMS.debounce = function (fn, wait) {
    let timer;
    return function (...args) {
      clearTimeout(timer);
      timer = setTimeout(() => fn.apply(this, args), wait);
    };
  };

  IMS.options = function (items, selected) {
    return items.map(
      (item) =>
        IMS.html`<option value="${item.value}" ${String(item.value) === String(selected) ? IMS.raw('selected') : ''}>${item.label}</option>`
    );
  };

  /* Icons are used only where they stand for an action or a control. */
  const ICONS = {
    menu: '<path d="M3 5h14M3 10h14M3 15h14"/>',
    search: '<circle cx="9" cy="9" r="5.25"/><path d="m13 13 4 4"/>',
    close: '<path d="m5 5 10 10M15 5 5 15"/>',
    more: '<path d="M10 4.5h.01M10 10h.01M10 15.5h.01" stroke-width="2.4"/>',
    down: '<path d="m6 8 4 4 4-4"/>'
  };

  IMS.icon = (name) =>
    new SafeHtml(
      '<svg class="icon" viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" ' +
        'stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' +
        ICONS[name] +
        '</svg>'
    );
})((window.IMS = window.IMS || {}));
