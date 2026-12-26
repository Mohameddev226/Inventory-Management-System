(function (IMS) {
  'use strict';

  const { $, html, setHtml, format, url } = IMS;
  const SIZE = 50;

  let form;
  let period;
  let page = 1;
  let productId = '';

  function filters() {
    const [type, reason] = form.elements.kind.value.split(':');
    return Object.assign({ search: form.elements.search.value.trim(), type: type, reason: reason, product: productId }, period.range());
  }

  const isFiltered = () => Boolean(form.elements.search.value.trim() || form.elements.kind.value || productId);

  /* Who the goods came from or went to, with their document number. */
  const source = (row) => [row.party, row.reference].filter(Boolean).join(', ');

  async function refresh() {
    const data = await IMS.stock.history(Object.assign(filters(), { page: page, page_size: SIZE }));
    page = data.page;
    IMS.query.replace(
      Object.assign({ search: form.elements.search.value.trim(), kind: form.elements.kind.value, product: productId, page: page > 1 ? page : '' }, period.state())
    );
    $('#period-label').textContent = period.label();
    $('#clear-filters').hidden = !isFiltered();
    setHtml(
      $('#history tbody'),
      data.count
        ? data.results.map(
            (row) => html`<tr>
              <td class="nowrap">${format.date(row.date)}<button type="button" class="link sub show-sm" data-document="${row.document}">${row.document}</button></td>
              <td class="nowrap hide-sm"><button type="button" class="link" data-document="${row.document}">${row.document}</button></td>
              <td class="nowrap hide-xl">${row.product_sku}</td>
              <td class="cell-main"><a href="${url('productDetail', { id: row.product })}">${row.product_name}</a></td>
              <td class="hide-md">${IMS.reason(row.type, row.reason).label}<span class="sub show-xl">${source(row)}</span></td>
              <td class="hide-xl">${source(row)}</td>
              <td class="num">${row.type === 'in' ? format.number(row.quantity) : ''}</td>
              <td class="num">${row.type === 'out' ? format.number(row.quantity) : ''}</td>
              <td class="num hide-sm"><strong>${format.number(row.balance)}</strong> <span class="unit">${row.unit}</span></td>
              <td class="hide-lg cell-user" title="${row.created_by}">${row.created_by}</td>
            </tr>`
          )
        : IMS.table.empty(10, 'No stock movements found', 'Nothing was recorded for this period and these filters.')
    );
    IMS.table.pager($('#pager'), { count: data.count, page: page, size: SIZE }, 'movement', function (next) {
      page = next;
      refresh();
      window.scrollTo({ top: 0 });
    });
  }

  async function showProduct() {
    const product = productId ? await IMS.products.get(Number(productId)) : null;
    if (!product) productId = '';
    const banner = $('#one-product');
    banner.hidden = !product;
    if (product) $('#one-product-name').textContent = product.name + ' (' + product.sku + ')';
  }

  async function exportCsv() {
    const data = await IMS.stock.history(filters());
    IMS.downloadCsv(
      'stock-history',
      ['Date', 'Document', 'SKU', 'Product', 'Type', 'Reason', 'Customer or supplier', 'Reference', 'In', 'Out', 'Balance', 'Unit', 'Unit cost', 'Unit price', 'Note', 'Recorded by', 'Recorded at'],
      data.results.map((row) => [
        row.date, row.document, row.product_sku, row.product_name, row.type === 'in' ? 'Stock in' : 'Stock out', IMS.reason(row.type, row.reason).label,
        row.party, row.reference, row.type === 'in' ? row.quantity : '', row.type === 'out' ? row.quantity : '', row.balance, row.unit,
        row.unit_cost, row.unit_price, row.note, row.created_by, row.created_at
      ])
    );
  }

  IMS.page({
    async start() {
      form = $('#filters');
      const query = IMS.query.get();
      const reasons = (type) => IMS.config.reasons[type].map((reason) => ({ value: type + ':' + reason.code, label: reason.label }));
      setHtml(
        form.elements.kind,
        html`<option value="">All movements</option>
          <optgroup label="Stock in"><option value="in">All stock in</option>${IMS.options(reasons('in'))}</optgroup>
          <optgroup label="Stock out"><option value="out">All stock out</option>${IMS.options(reasons('out'))}</optgroup>`
      );
      form.elements.search.value = query.search || '';
      form.elements.kind.value = query.kind || '';
      if (form.elements.kind.selectedIndex < 0) form.elements.kind.value = '';
      productId = query.product || '';
      page = Number(query.page) || 1;
      period = IMS.periodFilter(form, { initial: 'days30' });
      await showProduct();

      const apply = function () {
        page = 1;
        refresh();
      };
      form.elements.search.addEventListener('input', IMS.debounce(apply, 150));
      form.addEventListener('change', function (event) {
        /* The search box already updates as you type. Leaving it must not redraw the
           table, or a click on a row would land on an element that has been replaced. */
        if (event.target !== form.elements.search) apply();
      });
      form.addEventListener('submit', function (event) {
        event.preventDefault();
        apply();
      });
      $('#clear-filters').addEventListener('click', async function () {
        form.elements.search.value = '';
        form.elements.kind.value = '';
        productId = '';
        await showProduct();
        apply();
      });
      $('#all-products').addEventListener('click', async function () {
        productId = '';
        await showProduct();
        apply();
      });
      $('#export').addEventListener('click', exportCsv);
      $('#print').addEventListener('click', () => window.print());
    },
    refresh: refresh
  });
})((window.IMS = window.IMS || {}));
