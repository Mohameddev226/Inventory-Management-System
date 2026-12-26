(function (IMS) {
  'use strict';

  const { $, $$, html, setHtml, format, url } = IMS;

  const VIEWS = ['all', 'in', 'low', 'out', 'discontinued'];
  const state = { search: '', category: '', supplier: '', view: 'all', sort: 'name', direction: 'asc', page: 1 };
  let results = [];

  function readAddress() {
    const query = IMS.query.get();
    Object.keys(state).forEach((key) => query[key] && (state[key] = query[key]));
    state.page = Number(state.page) || 1;
    if (!VIEWS.includes(state.view)) state.view = 'all';
  }

  function writeAddress() {
    IMS.query.replace({
      search: state.search,
      category: state.category,
      supplier: state.supplier,
      view: state.view === 'all' ? '' : state.view,
      sort: state.sort === 'name' && state.direction === 'asc' ? '' : state.sort,
      direction: state.direction === 'asc' ? '' : state.direction,
      page: state.page > 1 ? state.page : ''
    });
  }

  const isFiltered = () => Boolean(state.search || state.category || state.supplier);

  function emptyMessage() {
    if (isFiltered()) {
      return IMS.table.empty(11, 'No products match these filters', 'Check the spelling or clear the filters.',
        html`<button type="button" class="button" data-clear-filters>Clear filters</button>`);
    }
    const messages = {
      in: ['No products above their reorder level', ''],
      low: ['No products are running low', 'Products appear here when they reach their reorder level.'],
      out: ['Nothing is out of stock', ''],
      discontinued: ['No discontinued products', 'Products you stop selling are kept here with their history.']
    };
    if (messages[state.view]) return IMS.table.empty(11, ...messages[state.view]);
    return IMS.table.empty(11, 'No products yet', 'Add your first product to start tracking its stock.',
      html`<a class="button button-primary" href="${url('productForm')}">Add product</a>`);
  }

  function row(product) {
    return html`<tr>
      <td class="nowrap hide-sm">${product.sku}</td>
      <td class="cell-main">
        <a href="${url('productDetail', { id: product.id })}">${product.name}</a>
        <span class="sub show-sm">${product.sku}</span>
      </td>
      <td class="hide-lg">${product.category_name}</td>
      <td class="hide-xl nowrap">${product.location}</td>
      <td class="num"><strong>${format.number(product.quantity)}</strong> <span class="unit">${product.unit}</span></td>
      <td class="num hide-md">${format.number(product.reorder_level)}</td>
      <td class="nowrap">${IMS.stockStatus(product.stock_status)}</td>
      <td class="num hide-lg">${format.money(product.cost_price)}</td>
      <td class="num hide-md">${format.money(product.selling_price)}</td>
      <td class="num hide-lg">${format.money(product.cost_value)}</td>
      <td class="cell-actions">
        <button type="button" class="icon-button" data-menu="${product.id}" aria-haspopup="menu" aria-label="Actions for ${product.name}">${IMS.icon('more')}</button>
      </td>
    </tr>`;
  }

  async function refresh() {
    const data = await IMS.products.list(Object.assign({}, state, { page_size: IMS.config.pageSize }));
    state.page = data.page;
    results = data.results;
    writeAddress();

    setHtml($('#products tbody'), results.length ? results.map(row) : emptyMessage());
    $('#products tfoot').hidden = !results.length;
    $('#stock-value').textContent = format.money(data.cost_value);
    $$('#views [data-view]').forEach(function (button) {
      button.setAttribute('aria-pressed', String(button.dataset.view === state.view));
      $('.tab-count', button).textContent = format.number(data.view_counts[button.dataset.view]);
    });
    $('#clear-filters').hidden = !isFiltered();
    IMS.table.pager($('#pager'), { count: data.count, page: data.page, size: IMS.config.pageSize }, 'product', function (page) {
      state.page = page;
      refresh();
      $('#products').scrollIntoView({ block: 'nearest' });
    });
  }

  function clearFilters() {
    const form = $('#filters');
    ['search', 'category', 'supplier'].forEach(function (name) {
      state[name] = '';
      form.elements[name].value = '';
    });
    state.page = 1;
    refresh();
  }

  async function exportCsv() {
    const data = await IMS.products.list(Object.assign({}, state, { page: 1, page_size: 0 }));
    IMS.downloadCsv(
      'products',
      ['SKU', 'Barcode', 'Product', 'Category', 'Supplier', 'Location', 'Unit', 'On hand', 'Reorder level', 'Order quantity', 'Cost price', 'Selling price', 'Stock value', 'Status'],
      data.results.map((product) => [
        product.sku, product.barcode, product.name, product.category_name, product.supplier, product.location, product.unit,
        product.quantity, product.reorder_level, product.reorder_quantity, product.cost_price, product.selling_price, product.cost_value,
        product.is_active ? IMS.stockStatusText(product.stock_status) : 'Discontinued'
      ])
    );
  }

  IMS.page({
    async start() {
      readAddress();
      const form = $('#filters');
      const [categories, suppliers] = await Promise.all([IMS.categories.list(), IMS.products.suppliers()]);
      setHtml(form.elements.category, IMS.options([{ value: '', label: 'All categories' }].concat(categories.map((item) => ({ value: item.id, label: item.name }))), state.category));
      setHtml(form.elements.supplier, IMS.options([{ value: '', label: 'All suppliers' }].concat(suppliers.map((name) => ({ value: name, label: name }))), state.supplier));
      form.elements.search.value = state.search;

      const applyFilters = function () {
        ['search', 'category', 'supplier'].forEach((name) => (state[name] = form.elements[name].value.trim()));
        state.page = 1;
        refresh();
      };
      form.elements.search.addEventListener('input', IMS.debounce(applyFilters, 150));
      form.addEventListener('change', function (event) {
        /* The search box already updates as you type. Leaving it must not redraw the
           table, or a click on a row would land on an element that has been replaced. */
        if (event.target !== form.elements.search) applyFilters();
      });
      form.addEventListener('submit', function (event) {
        event.preventDefault();
        applyFilters();
      });
      $('#clear-filters').addEventListener('click', clearFilters);
      $('#export').addEventListener('click', exportCsv);

      IMS.on($('#views'), 'click', '[data-view]', function (event, button) {
        state.view = button.dataset.view;
        state.page = 1;
        refresh();
      });
      IMS.table.sortable($('#products'), state, function () {
        state.page = 1;
        refresh();
      });
      IMS.on($('#products'), 'click', '[data-clear-filters]', clearFilters);
      IMS.on($('#products'), 'click', '[data-menu]', function (event, button) {
        const product = results.find((item) => item.id === Number(button.dataset.menu));
        IMS.menu.open(button, IMS.productActions.menu(product, async function (action) {
          if (action === 'remove') IMS.toast(product.name + ' deleted.');
          await refresh();
          await IMS.shell.updateCounts();
        }));
      });
    },
    refresh: refresh
  });
})((window.IMS = window.IMS || {}));
