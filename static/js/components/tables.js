/* Table helpers: sorting, paging, empty rows, stock status and CSV export. */
(function (IMS) {
  'use strict';

  const { html, setHtml, $$, format } = IMS;

  const STATUS = { in: 'In stock', low: 'Low', out: 'Out of stock' };

  IMS.table = {
    /*
     * Column headings containing <button data-sort="field"> become sortable.
     * state: { sort, direction }, updated in place before onChange() is called.
     */
    sortable(table, state, onChange) {
      const buttons = $$('thead [data-sort]', table);
      const show = () =>
        buttons.forEach(function (button) {
          const heading = button.closest('th');
          if (button.dataset.sort === state.sort) {
            heading.setAttribute('aria-sort', state.direction === 'desc' ? 'descending' : 'ascending');
          } else {
            heading.removeAttribute('aria-sort');
          }
        });
      buttons.forEach((button) =>
        button.addEventListener('click', function () {
          const same = state.sort === button.dataset.sort;
          state.direction = same && state.direction !== 'desc' ? 'desc' : 'asc';
          state.sort = button.dataset.sort;
          show();
          onChange();
        })
      );
      show();
    },

    /* "1–25 of 214" with previous and next buttons. */
    pager(element, { count, page, size }, noun, onChange) {
      const pages = Math.max(1, Math.ceil(count / size));
      const from = count === 0 ? 0 : (page - 1) * size + 1;
      setHtml(
        element,
        html`<span>${
            pages === 1
              ? format.plural(count, noun)
              : format.number(from) + '–' + format.number(Math.min(count, page * size)) + ' of ' + format.plural(count, noun)
          }</span>
          ${
            pages > 1
              ? html`<div class="pager-buttons">
                  <button type="button" class="button button-small" data-page="${page - 1}" ${page === 1 ? IMS.raw('disabled') : ''}>Previous</button>
                  <span>Page ${page} of ${pages}</span>
                  <button type="button" class="button button-small" data-page="${page + 1}" ${page === pages ? IMS.raw('disabled') : ''}>Next</button>
                </div>`
              : ''
          }`
      );
      $$('[data-page]', element).forEach((button) =>
        button.addEventListener('click', () => onChange(Number(button.dataset.page)))
      );
    },

    /* A row that explains why a table is empty and offers the next step. */
    empty(columns, title, text, action) {
      return html`<tr class="empty-row">
        <td colspan="${columns}">
          <strong>${title}</strong>
          ${text ? html`<span>${text}</span>` : ''}
          ${action || ''}
        </td>
      </tr>`;
    }
  };

  IMS.stockStatus = (status) => html`<span class="status status-${status}">${STATUS[status]}</span>`;
  IMS.stockStatusText = (status) => STATUS[status];

  /* Downloads rows (arrays of values) as a CSV file that opens correctly in Excel. */
  IMS.downloadCsv = function (name, headings, rows) {
    const cell = function (value) {
      let text = value === null || value === undefined ? '' : String(value);
      /* Stops a spreadsheet from running text that starts like a formula. */
      if (typeof value === 'string' && /^[=+\-@\t\r]/.test(text)) text = "'" + text;
      return /[",\r\n]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text;
    };
    const lines = [headings].concat(rows).map((row) => row.map(cell).join(','));
    const file = new Blob(['\ufeff' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(file);
    link.download = name + '-' + IMS.dates.today() + '.csv';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  };
})((window.IMS = window.IMS || {}));
