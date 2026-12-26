/* A buying list: products at or below their reorder level, grouped by supplier. */
(function (IMS) {
  'use strict';

  const { $, html, setHtml, format, url } = IMS;
  let form;

  async function matching() {
    const { category, supplier, status } = IMS.forms.values(form);
    const products = await IMS.reports.reorderList();
    return {
      total: products.length,
      products: products.filter(
        (product) =>
          (!category || product.category === Number(category)) &&
          (!supplier || product.supplier === supplier) &&
          (!status || product.stock_status === status)
      )
    };
  }

  function bySupplier(products) {
    const groups = new Map();
    products.forEach(function (product) {
      if (!groups.has(product.supplier)) groups.set(product.supplier, []);
      groups.get(product.supplier).push(product);
    });
    return Array.from(groups).sort((a, b) => (a[0] === '') - (b[0] === '') || a[0].localeCompare(b[0]));
  }

  const row = (product) => html`<tr>
    <td class="nowrap hide-lg">${product.sku}</td>
    <td class="cell-main"><a href="${url('productDetail', { id: product.id })}">${product.name}</a></td>
    <td class="nowrap">${IMS.stockStatus(product.stock_status)}</td>
    <td class="num"><strong>${format.number(product.quantity)}</strong> <span class="unit">${product.unit}</span></td>
    <td class="num hide-sm">${format.number(product.reorder_level)}</td>
    <td class="num"><strong>${format.number(product.suggested_quantity)}</strong> <span class="unit">${product.unit}</span></td>
    <td class="num hide-lg">${format.money(product.cost_price)}</td>
    <td class="num hide-sm">${format.money(product.suggested_cost)}</td>
  </tr>`;

  const group = ([supplier, products]) => html`<tbody>
    <tr class="group-row">
      <th colspan="8" scope="colgroup">
        <div class="group-head">
          <span>${supplier || 'No supplier set'}</span>
          <span class="group-note">${format.plural(products.length, 'product')}, about ${format.money(IMS.rules.sum(products, 'suggested_cost'))}</span>
          <a class="button button-small no-print" href="${url('stockIn', { products: products.map((product) => product.id).join(',') })}">Record delivery</a>
        </div>
      </th>
    </tr>
    ${products.map(row)}
  </tbody>`;

  async function refresh() {
    const { total, products } = await matching();
    const table = $('#low-stock');
    IMS.query.replace(IMS.forms.values(form));
    table.querySelectorAll('tbody, tfoot').forEach((section) => section.remove());

    const sections = document.createElement('table');
    if (products.length) {
      setHtml(
        sections,
        html`${bySupplier(products).map(group)}
          <tfoot>
            <tr>
              <td class="hide-lg"></td>
              <th scope="row">${format.plural(products.length, 'product')} to order</th>
              <td></td><td></td><td class="hide-sm"></td><td></td><td class="hide-lg"></td>
              <td class="num hide-sm">${format.money(IMS.rules.sum(products, 'suggested_cost'))}</td>
            </tr>
          </tfoot>`
      );
    } else {
      setHtml(
        sections,
        html`<tbody>${
          total
            ? IMS.table.empty(8, 'No low stock matches these filters', format.plural(total, 'product') + ' to reorder in total.')
            : IMS.table.empty(8, 'Nothing to reorder', 'Every active product is above its reorder level.')
        }</tbody>`
      );
    }
    table.append(...sections.children);
    $('#export').disabled = !products.length;
  }

  async function exportCsv() {
    const { products } = await matching();
    IMS.downloadCsv(
      'reorder-list',
      ['Supplier', 'SKU', 'Barcode', 'Product', 'Status', 'On hand', 'Reorder level', 'Order quantity', 'Unit', 'Unit cost', 'Estimated cost'],
      bySupplier(products).flatMap(([supplier, items]) =>
        items.map((product) => [
          supplier, product.sku, product.barcode, product.name, IMS.stockStatusText(product.stock_status), product.quantity, product.reorder_level,
          product.suggested_quantity, product.unit, product.cost_price, product.suggested_cost
        ])
      )
    );
  }

  IMS.page({
    async start() {
      form = $('#filters');
      const query = IMS.query.get();
      const [categories, suppliers] = await Promise.all([IMS.categories.list(), IMS.products.suppliers()]);
      setHtml(form.elements.supplier, IMS.options([{ value: '', label: 'All suppliers' }].concat(suppliers.map((name) => ({ value: name, label: name }))), query.supplier));
      setHtml(form.elements.category, IMS.options([{ value: '', label: 'All categories' }].concat(categories.map((item) => ({ value: item.id, label: item.name }))), query.category));
      if (['low', 'out'].includes(query.status)) form.elements.status.value = query.status;
      form.addEventListener('change', refresh);
      form.addEventListener('submit', (event) => event.preventDefault());
      $('#export').addEventListener('click', exportCsv);
      $('#print').addEventListener('click', () => window.print());
    },
    refresh: refresh
  });
})((window.IMS = window.IMS || {}));
