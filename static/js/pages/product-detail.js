(function (IMS) {
  'use strict';

  const { $, html, setHtml, format, url } = IMS;
  const ROWS = 15;
  let product = null;

  function showHeader() {
    document.title = product.name + ' · ' + IMS.config.appName;
    $('h1').textContent = product.name;
    $('#crumb').textContent = product.sku;
    setHtml($('#subtitle'), html`${product.sku} · <a href="${url('products', { category: product.category })}">${product.category_name}</a>`);
    $('#discontinued').hidden = product.is_active;
    $('#edit').href = url('productForm', { id: product.id });
    $('#stock-in').href = url('stockIn', { product: product.id });
    $('#stock-in').hidden = !product.is_active;
    $('#stock-out').href = url('stockOut', { product: product.id });
    $('#stock-out').hidden = product.quantity <= 0;
  }

  function showFigures() {
    const margin = IMS.products.margin(product.cost_price, product.selling_price);
    $('#figure-quantity').textContent = format.quantity(product.quantity, product.unit);
    setHtml($('#figure-status'), IMS.stockStatus(product.stock_status));
    $('#figure-level').textContent = format.quantity(product.reorder_level, product.unit);
    $('#figure-order').textContent = product.reorder_quantity ? 'Usual order ' + format.quantity(product.reorder_quantity, product.unit) : 'No usual order set';
    $('#figure-value').textContent = format.money(product.cost_value);
    $('#figure-retail').textContent = format.money(product.retail_value) + ' at selling price';
    $('#figure-price').textContent = format.money(product.selling_price);
    $('#figure-margin').textContent = 'Cost ' + format.money(product.cost_price) + (margin === null ? '' : ', margin ' + format.percent(margin));
  }

  function showDetails() {
    const rows = [
      ['SKU', product.sku],
      ['Barcode', product.barcode],
      ['Unit', IMS.unit(product.unit).label],
      ['Location', product.location],
      ['Supplier', product.supplier ? html`<a href="${url('products', { supplier: product.supplier })}">${product.supplier}</a>` : ''],
      ['Last received', format.date(product.last_received)],
      ['Last issued', format.date(product.last_issued)],
      ['Added', format.date(IMS.dates.toIso(new Date(product.created_at)))],
      ['Notes', product.notes]
    ];
    setHtml($('#details'), rows.map(([label, value]) => html`<div><dt>${label}</dt><dd>${value || html`<span class="muted">Not set</span>`}</dd></div>`));
  }

  async function showMovements() {
    const history = await IMS.stock.history({ product: product.id, page_size: ROWS });
    const all = $('#all-movements');
    all.href = url('stockHistory', { product: product.id, period: 'all' });
    all.hidden = history.count <= ROWS;
    all.textContent = 'View all ' + format.number(history.count);
    setHtml(
      $('#movements tbody'),
      history.count
        ? history.results.map(
            (row) => html`<tr>
              <td class="nowrap">${format.date(row.date)}</td>
              <td class="hide-sm"><button type="button" class="link" data-document="${row.document}">${row.document}</button></td>
              <td>${IMS.reason(row.type, row.reason).label}${row.party ? html`<span class="sub">${row.party}</span>` : ''}</td>
              <td class="num">${row.type === 'in' ? format.number(row.quantity) : ''}</td>
              <td class="num">${row.type === 'out' ? format.number(row.quantity) : ''}</td>
              <td class="num"><strong>${format.number(row.balance)}</strong></td>
            </tr>`
          )
        : IMS.table.empty(6, 'No stock recorded yet', 'Record a delivery to bring this product into stock.')
    );
  }

  async function refresh() {
    product = await IMS.products.get(Number(IMS.query.get().id));
    $('#product').hidden = !product;
    $('#not-found').hidden = Boolean(product);
    if (!product) return;
    showHeader();
    showFigures();
    showDetails();
    await showMovements();
  }

  IMS.page({
    start() {
      $('#more').addEventListener('click', function (event) {
        const items = IMS.productActions.menu(product, async function (action) {
          if (action === 'remove') {
            const gone = !(await IMS.products.get(product.id));
            if (gone) {
              IMS.flash(product.name + ' deleted.');
              location.href = url('products');
              return;
            }
          }
          await refresh();
          await IMS.shell.updateCounts();
        });
        /* Edit, Stock in and Stock out already have their own buttons here. */
        IMS.menu.open(event.currentTarget, items.filter((item) => !['Edit', 'Stock in', 'Stock out'].includes(item.label)));
      });
    },
    refresh: refresh
  });
})((window.IMS = window.IMS || {}));
