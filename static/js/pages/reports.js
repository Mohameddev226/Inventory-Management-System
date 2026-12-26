/*
 * Reports. Each entry in REPORTS describes one report: the filters it uses, how
 * to load it, and its columns. The same columns produce the table and the CSV.
 */
(function (IMS) {
  'use strict';

  const { $, $$, html, setHtml, format, url } = IMS;

  const productLink = (product) => html`<a href="${url('productDetail', { id: product.id })}">${product.name}</a>`;
  const share = (part, whole) => (whole > 0 ? format.percent(part / whole) : '–');

  /* column: { label, value(row) for CSV, show(row) for the table, num, className, total } */
  const REPORTS = {
    valuation: {
      title: 'Stock valuation',
      about: 'What the stock on hand is worth today, at cost and at selling price.',
      filters: ['category'],
      async load(filters) {
        const data = await IMS.reports.valuation(filters);
        return {
          summary: [
            ['Products in stock', format.number(data.product_count)],
            ['Value at cost', format.money(data.cost_value)],
            ['Value at selling price', format.money(data.retail_value)],
            ['Margin if all is sold', format.money(data.retail_value - data.cost_value)]
          ],
          groups: data.groups.map((group) => ({ name: group.name, rows: group.products, total: [group.cost_value, group.retail_value] })),
          columns: [
            { label: 'SKU', value: (row) => row.sku, className: 'nowrap hide-sm' },
            { label: 'Product', value: (row) => row.name, show: productLink, className: 'cell-main' },
            { label: 'Category', value: (row) => row.category_name, csvOnly: true },
            { label: 'On hand', value: (row) => row.quantity, show: (row) => format.quantity(row.quantity, row.unit), num: true },
            { label: 'Cost price', value: (row) => row.cost_price, show: (row) => format.money(row.cost_price), num: true, className: 'hide-md' },
            { label: 'Value at cost', value: (row) => row.cost_value, show: (row) => format.money(row.cost_value), num: true, total: format.money(data.cost_value), groupTotal: 0 },
            { label: 'Selling price', value: (row) => row.selling_price, show: (row) => format.money(row.selling_price), num: true, className: 'hide-md' },
            { label: 'Value at selling price', value: (row) => row.retail_value, show: (row) => format.money(row.retail_value), num: true, className: 'hide-sm', total: format.money(data.retail_value), groupTotal: 1 }
          ],
          empty: ['No stock on hand', 'There is nothing to value for this selection.']
        };
      }
    },

    movement: {
      title: 'Stock movement',
      about: 'Opening balance, stock in, stock out and closing balance of each product that moved in the period.',
      filters: ['category', 'period'],
      async load(filters) {
        const rows = await IMS.reports.movement(filters);
        const unit = (row) => html` <span class="unit">${row.product.unit}</span>`;
        return {
          summary: [['Products that moved', format.number(rows.length)]],
          groups: [{ rows: rows }],
          columns: [
            { label: 'SKU', value: (row) => row.product.sku, className: 'nowrap hide-sm' },
            { label: 'Product', value: (row) => row.product.name, show: (row) => productLink(row.product), className: 'cell-main' },
            { label: 'Unit', value: (row) => row.product.unit, csvOnly: true },
            { label: 'Opening', value: (row) => row.opening, show: (row) => format.number(row.opening), num: true, className: 'hide-sm' },
            { label: 'In', value: (row) => row.received, show: (row) => format.number(row.received), num: true },
            { label: 'Out', value: (row) => row.issued, show: (row) => format.number(row.issued), num: true },
            { label: 'Closing', value: (row) => row.closing, show: (row) => html`<strong>${format.number(row.closing)}</strong>${unit(row)}`, num: true }
          ],
          empty: ['No stock moved in this period', 'Choose a longer period or another category.']
        };
      }
    },

    sales: {
      title: 'Sales and margin',
      about: 'Stock issued with the reason Sale. Customer returns are not deducted. Cost is the cost price on the day of the sale.',
      filters: ['category', 'period'],
      async load(filters) {
        const data = await IMS.reports.sales(filters);
        return {
          summary: [
            ['Receipts', format.number(data.documents)],
            ['Sales', format.money(data.revenue)],
            ['Cost of goods', format.money(data.cost)],
            ['Gross margin', format.money(data.margin) + (data.revenue ? ' (' + share(data.margin, data.revenue) + ')' : '')]
          ],
          groups: [{ rows: data.rows }],
          columns: [
            { label: 'SKU', value: (row) => row.product.sku, className: 'nowrap hide-md' },
            { label: 'Product', value: (row) => row.product.name, show: (row) => productLink(row.product), className: 'cell-main' },
            { label: 'Quantity sold', value: (row) => row.quantity, show: (row) => format.quantity(row.quantity, row.product.unit), num: true },
            { label: 'Sales', value: (row) => row.revenue, show: (row) => format.money(row.revenue), num: true, total: format.money(data.revenue) },
            { label: 'Cost', value: (row) => row.cost, show: (row) => format.money(row.cost), num: true, className: 'hide-md', total: format.money(data.cost) },
            { label: 'Margin', value: (row) => row.margin, show: (row) => format.money(row.margin), num: true, className: 'hide-sm', total: format.money(data.margin) },
            { label: 'Margin %', value: (row) => (row.revenue ? IMS.round.money((row.margin / row.revenue) * 100) : ''), show: (row) => share(row.margin, row.revenue), num: true, className: 'hide-sm', total: share(data.margin, data.revenue) }
          ],
          empty: ['No sales in this period', 'Choose a longer period or another category.']
        };
      }
    },

    slow: {
      title: 'Slow-moving stock',
      about: 'Products in stock that have not been sold or issued recently, with the money tied up in them.',
      filters: ['category', 'days'],
      async load(filters) {
        const rows = await IMS.reports.slowMoving(filters);
        const total = IMS.rules.sum(rows, 'cost_value');
        return {
          summary: [['Products', format.number(rows.length)], ['Value at cost', format.money(total)]],
          groups: [{ rows: rows }],
          columns: [
            { label: 'SKU', value: (row) => row.sku, className: 'nowrap hide-sm' },
            { label: 'Product', value: (row) => row.name, show: productLink, className: 'cell-main' },
            { label: 'Last issued', value: (row) => row.last_issued || 'Never', show: (row) => format.date(row.last_issued) || 'Never', className: 'nowrap hide-md' },
            { label: 'Days without movement', value: (row) => row.idle_days, show: (row) => format.number(row.idle_days), num: true },
            { label: 'On hand', value: (row) => row.quantity, show: (row) => format.quantity(row.quantity, row.unit), num: true, className: 'hide-sm' },
            { label: 'Value at cost', value: (row) => row.cost_value, show: (row) => format.money(row.cost_value), num: true, total: format.money(total) }
          ],
          empty: ['No slow-moving stock', 'Everything in stock has been sold or issued within this time.']
        };
      }
    }
  };

  let form;
  let period;
  let current = 'valuation';
  let loaded = null;

  const cellClass = (column) => [column.num ? 'num' : '', column.className || ''].join(' ').trim();

  function tableHtml(report) {
    const columns = report.columns.filter((column) => !column.csvOnly);
    const rowCount = report.groups.reduce((total, group) => total + group.rows.length, 0);
    const totals = columns.some((column) => column.total);
    const body = report.groups.map(
      (group) => html`<tbody>
        ${group.name
          ? html`<tr class="group-row">${columns.map((column, i) =>
              i === 0
                ? html`<th scope="rowgroup" class="${cellClass(column)}">${''}</th>`
                : html`<th class="${cellClass(column)}">${i === 1 ? group.name : column.groupTotal !== undefined ? format.money(group.total[column.groupTotal]) : ''}</th>`
            )}</tr>`
          : ''}
        ${group.rows.map((row) => html`<tr>${columns.map((column) => html`<td class="${cellClass(column)}">${column.show ? column.show(row) : column.value(row)}</td>`)}</tr>`)}
      </tbody>`
    );
    return html`<caption class="visually-hidden">${REPORTS[current].title}</caption>
      <thead><tr>${columns.map((column) => html`<th scope="col" class="${cellClass(column)}">${column.label}</th>`)}</tr></thead>
      ${rowCount ? body : html`<tbody>${IMS.table.empty(columns.length, ...report.empty)}</tbody>`}
      ${rowCount && totals
        ? html`<tfoot><tr>${columns.map((column, i) => html`<td class="${cellClass(column)}">${i === 1 ? 'Total' : column.total || ''}</td>`)}</tr></tfoot>`
        : ''}`;
  }

  async function refresh() {
    const report = REPORTS[current];
    const uses = (name) => report.filters.includes(name);
    $$('[data-filter]', form).forEach((field) => (field.hidden = !uses(field.dataset.filter)));
    $$('#report-list [data-report]').forEach(function (link) {
      if (link.dataset.report === current) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });

    const days = Number(form.elements.days.value);
    const range = period.range();
    loaded = await report.load({
      category: form.elements.category.value,
      days: days,
      date_from: range.date_from,
      date_to: range.date_to || IMS.dates.today()
    });

    $('#report-title').textContent = report.title;
    $('#report-about').textContent = report.about;
    const scope = [uses('period') ? period.label() : uses('days') ? 'No movement for ' + days + ' days or more' : format.date(IMS.dates.today())];
    if (form.elements.category.value) scope.push(form.elements.category.selectedOptions[0].textContent);
    $('#report-scope').textContent = scope.join(', ');
    setHtml($('#report-summary'), loaded.summary.map(([label, value]) => html`<div><dt>${label}</dt><dd>${value}</dd></div>`));
    setHtml($('#report-table'), tableHtml(loaded));
    $('#export').disabled = !loaded.groups.some((group) => group.rows.length);

    IMS.query.replace(
      Object.assign(
        { report: current === 'valuation' ? '' : current, category: form.elements.category.value },
        uses('period') ? period.state() : {},
        uses('days') && days !== 30 ? { days: days } : {}
      )
    );
  }

  function exportCsv() {
    IMS.downloadCsv(
      REPORTS[current].title.toLowerCase().replace(/ /g, '-'),
      loaded.columns.map((column) => column.label),
      loaded.groups.flatMap((group) => group.rows.map((row) => loaded.columns.map((column) => column.value(row))))
    );
  }

  IMS.page({
    async start() {
      form = $('#filters');
      const query = IMS.query.get();
      if (REPORTS[query.report]) current = query.report;
      const categories = await IMS.categories.list();
      setHtml(form.elements.category, IMS.options([{ value: '', label: 'All categories' }].concat(categories.map((item) => ({ value: item.id, label: item.name }))), query.category));
      if (['14', '30', '60'].includes(query.days)) form.elements.days.value = query.days;
      period = IMS.periodFilter(form, { initial: 'days30' });

      IMS.on($('#report-list'), 'click', '[data-report]', function (event, link) {
        event.preventDefault();
        current = link.dataset.report;
        refresh();
      });
      form.addEventListener('change', refresh);
      form.addEventListener('submit', (event) => event.preventDefault());
      $('#export').addEventListener('click', exportCsv);
      $('#print').addEventListener('click', () => window.print());
    },
    refresh: refresh
  });
})((window.IMS = window.IMS || {}));
