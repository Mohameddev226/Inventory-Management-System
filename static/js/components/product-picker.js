/*
 * Product search box with suggestions.
 *
 * The input must sit inside an element with class "picker". A barcode scanner
 * types the code and presses Enter; an exact SKU or barcode is then chosen
 * straight away, without waiting for the list to open.
 */
(function (IMS) {
  'use strict';

  const { html, setHtml, $$ } = IMS;
  let counter = 0;

  IMS.productPicker = function (input, { forType, onSelect }) {
    const list = document.createElement('ul');
    const listId = 'picker-list-' + (counter += 1);
    let results = [];
    let active = -1;
    let request = 0;

    list.id = listId;
    list.className = 'picker-list';
    list.setAttribute('role', 'listbox');
    list.setAttribute('aria-label', 'Matching products');
    list.hidden = true;
    input.closest('.picker').append(list);
    input.setAttribute('role', 'combobox');
    input.setAttribute('aria-autocomplete', 'list');
    input.setAttribute('aria-expanded', 'false');
    input.setAttribute('aria-controls', listId);

    function close() {
      request += 1;
      list.hidden = true;
      active = -1;
      input.setAttribute('aria-expanded', 'false');
      input.removeAttribute('aria-activedescendant');
    }

    function highlight(index) {
      active = index;
      $$('[role=option]', list).forEach(function (option, i) {
        option.setAttribute('aria-selected', String(i === active));
        if (i === active) {
          input.setAttribute('aria-activedescendant', option.id);
          option.scrollIntoView({ block: 'nearest' });
        }
      });
    }

    async function search() {
      const term = input.value;
      if (!term.trim()) {
        close();
        return;
      }
      const current = (request += 1);
      const found = await IMS.products.lookup(term, { forType: forType });
      if (current !== request) return;
      results = found;
      setHtml(
        list,
        results.length
          ? results.map(
              (product, i) => html`<li role="option" id="${listId}-${i}" data-index="${i}" aria-selected="false">
                <span class="picker-name">${product.name}</span>
                <span class="picker-sku">${product.sku}</span>
                <span class="picker-stock">${IMS.format.quantity(product.quantity, product.unit)}</span>
              </li>`
            )
          : html`<li class="picker-none">No product matches “${term.trim()}”.</li>`
      );
      list.hidden = false;
      input.setAttribute('aria-expanded', 'true');
      if (results.length) highlight(0);
    }

    function choose(product) {
      input.value = '';
      close();
      onSelect(product);
    }

    input.addEventListener('input', search);
    input.addEventListener('focus', search);
    input.addEventListener('blur', close);

    input.addEventListener('keydown', async function (event) {
      if (event.key === 'Enter') {
        event.preventDefault();
        const chosen = results[active];
        if (!input.value.trim()) return;
        const [first] = await IMS.products.lookup(input.value, { forType: forType, limit: 1 });
        if (first && first.exact) choose(first);
        else if (!list.hidden && chosen) choose(chosen);
        else search();
      } else if (event.key === 'Escape' && !list.hidden) {
        event.stopPropagation();
        close();
      } else if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && !list.hidden && results.length) {
        event.preventDefault();
        const step = event.key === 'ArrowDown' ? 1 : -1;
        highlight((active + step + results.length) % results.length);
      }
    });

    /* mousedown keeps focus in the input, so blur does not close the list first. */
    list.addEventListener('mousedown', (event) => event.preventDefault());
    IMS.on(list, 'click', '[data-index]', (event, option) => choose(results[Number(option.dataset.index)]));
  };
})((window.IMS = window.IMS || {}));
