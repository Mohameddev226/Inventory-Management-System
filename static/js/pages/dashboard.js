(function (IMS) {
  'use strict';

  const { $, html, setHtml, format, url } = IMS;
  const ROWS = 8;

  function showFigures(data) {
    $('#figure-products').textContent = format.number(data.product_count);
    $('#figure-products-note').textContent = format.number(data.in_count) + ' above reorder level';
    $('#figure-value').textContent = format.money(data.cost_value);
    $('#figure-value-note').textContent = format.money(data.retail_value) + ' at selling price';
    $('#figure-low').textContent = format.number(data.low_count);
    $('#figure-out').textContent = format.number(data.out_count);
  }

  function showReorder(products) {
    const link = $('#reorder-all');
    link.hidden = products.length <= ROWS;
    link.textContent = 'View all ' + products.length;
    setHtml(
      $('#reorder tbody'),
      products.length
        ? products.slice(0, ROWS).map(
            (product) => html`<tr>
              <td class="cell-main"><a href="${url('productDetail', { id: product.id })}">${product.name}</a></td>
              <td>${IMS.stockStatus(product.stock_status)}</td>
              <td class="num">${format.quantity(product.quantity, product.unit)}</td>
              <td class="num hide-sm">${format.number(product.reorder_level)}</td>
              <td class="num hide-sm">${format.number(product.suggested_quantity)}</td>
            </tr>`
          )
        : IMS.table.empty(5, 'Nothing to reorder', 'Every active product is above its reorder level.')
    );
  }

  function showMovements(rows) {
    setHtml(
      $('#movements tbody'),
      rows.length
        ? rows.map(
            (row) => html`<tr>
              <td class="nowrap">${format.date(row.date)}</td>
              <td class="hide-md"><button type="button" class="link" data-document="${row.document}">${row.document}</button></td>
              <td class="cell-main"><a href="${url('productDetail', { id: row.product })}">${row.product_name}</a></td>
              <td class="hide-sm">${IMS.reason(row.type, row.reason).label}</td>
              <td class="num">${row.type === 'in' ? '+' : '−'}${format.quantity(row.quantity, row.unit)}</td>
            </tr>`
          )
        : IMS.table.empty(5, 'No stock movements yet', 'Deliveries and sales appear here once they are recorded.')
    );
  }

  function showWeek(week) {
    const rows = [
      ['Sales', format.money(week.sales.revenue), format.plural(week.sales.documents, 'receipt')],
      ['Gross margin on sales', format.money(week.sales.revenue - week.sales.cost), week.sales.revenue ? format.percent((week.sales.revenue - week.sales.cost) / week.sales.revenue) : ''],
      ['Supplier deliveries', format.money(week.received_value), format.plural(week.deliveries, 'delivery', 'deliveries')],
      ['Damage and count shortages', format.money(week.losses_value), 'at cost']
    ];
    setHtml(
      $('#week'),
      rows.map(([label, value, note]) => html`<div><dt>${label}</dt><dd>${value}<span class="sub">${note}</span></dd></div>`)
    );
  }

  function showCategories(categories) {
    setHtml(
      $('#categories tbody'),
      categories.length
        ? categories.map(
            (category) => html`<tr>
              <td><a href="${url('products', { category: category.id })}">${category.name}</a></td>
              <td class="num">${format.money(category.cost_value)}</td>
              <td class="num">${format.percent(category.share)}</td>
            </tr>`
          )
        : IMS.table.empty(3, 'No categories yet')
    );
  }

  IMS.page({
    async refresh() {
      const [data, reorder, movements] = await Promise.all([
        IMS.reports.dashboard(),
        IMS.reports.reorderList(),
        IMS.stock.history({ page_size: ROWS })
      ]);
      $('#today').textContent = new Intl.DateTimeFormat(IMS.config.locale, { dateStyle: 'full' }).format(new Date());
      $('#getting-started').hidden = data.product_count > 0 || movements.count > 0;
      showFigures(data);
      showReorder(reorder);
      showMovements(movements.results);
      showWeek(data.week);
      showCategories(data.categories);
    }
  });
})((window.IMS = window.IMS || {}));
