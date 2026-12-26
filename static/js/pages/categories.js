(function (IMS) {
  'use strict';

  const { $, html, setHtml, format, url } = IMS;
  let categories = [];

  async function refresh() {
    categories = await IMS.categories.list();
    setHtml(
      $('#categories tbody'),
      categories.length
        ? categories.map(
            (category) => html`<tr>
              <td class="nowrap hide-sm">${category.code}</td>
              <td class="cell-main">
                <a href="${url('products', { category: category.id })}">${category.name}</a>
                ${category.description ? html`<span class="sub">${category.description}</span>` : ''}
              </td>
              <td class="num">${format.number(category.product_count)}</td>
              <td class="num hide-md">${category.attention_count ? html`<a href="${url('lowStock', { category: category.id })}">${format.number(category.attention_count)}</a>` : '0'}</td>
              <td class="num hide-sm">${format.money(category.cost_value)}</td>
              <td class="cell-actions">
                <button type="button" class="button button-small hide-sm" data-edit="${category.id}">Edit<span class="visually-hidden"> ${category.name}</span></button>
                <button type="button" class="button button-small hide-sm" data-remove="${category.id}">Delete<span class="visually-hidden"> ${category.name}</span></button>
                <button type="button" class="icon-button show-sm" data-menu="${category.id}" aria-haspopup="menu" aria-label="Actions for ${category.name}">${IMS.icon('more')}</button>
              </td>
            </tr>`
          )
        : IMS.table.empty(6, 'No categories yet', 'Every product belongs to a category, so add one before adding products.',
            html`<button type="button" class="button button-primary" data-add>Add category</button>`)
    );
    $('#categories tfoot').hidden = !categories.length;
    $('#total-products').textContent = format.number(IMS.rules.sum(categories, 'product_count'));
    $('#total-attention').textContent = format.number(IMS.rules.sum(categories, 'attention_count'));
    $('#total-value').textContent = format.money(IMS.rules.sum(categories, 'cost_value'));
  }

  const find = (id) => categories.find((category) => category.id === Number(id));

  async function edit(category) {
    const saved = await IMS.categoryDialog(category);
    if (!saved) return;
    await refresh();
    IMS.toast(category ? 'Changes to ' + saved.name + ' saved.' : saved.name + ' added.');
  }

  async function remove(category) {
    if (!category.product_count) {
      const agreed = await IMS.dialog.confirm({
        title: 'Delete this category?',
        message: category.name + ' has no products and will be deleted. This cannot be undone.',
        confirm: 'Delete category',
        danger: true
      });
      if (!agreed) return;
      await IMS.categories.remove(category.id);
    } else {
      const others = categories.filter((item) => item.id !== category.id);
      const products = format.plural(category.product_count, 'product');
      if (!others.length) {
        await IMS.dialog.confirm({
          title: 'This category cannot be deleted',
          message: category.name + ' contains ' + products + ' and there is no other category to move them to. Add another category first.',
          confirm: 'OK',
          cancel: 'Close'
        });
        return;
      }
      const done = await IMS.dialog.form({
        title: 'Delete ' + category.name + '?',
        submit: 'Move and delete',
        danger: true,
        body: html`<p>This category contains ${products}. Choose where to move them before it is deleted. Their SKUs do not change.</p>
          <div class="field">
            <label for="move-to">Move products to</label>
            <select class="input" id="move-to" name="move_to">
              ${IMS.options([{ value: '', label: 'Choose a category' }].concat(others.map((item) => ({ value: item.id, label: item.name }))))}
            </select>
          </div>`,
        save: async function (values) {
          await IMS.categories.remove(category.id, Number(values.move_to));
          return true;
        }
      });
      if (!done) return;
    }
    await refresh();
    await IMS.shell.updateCounts();
    IMS.toast(category.name + ' deleted.');
  }

  IMS.page({
    start() {
      const table = $('#categories');
      $('#add-category').addEventListener('click', () => edit(null));
      IMS.on(table, 'click', '[data-add]', () => edit(null));
      IMS.on(table, 'click', '[data-edit]', (event, button) => edit(find(button.dataset.edit)));
      IMS.on(table, 'click', '[data-remove]', (event, button) => remove(find(button.dataset.remove)));
      IMS.on(table, 'click', '[data-menu]', function (event, button) {
        const category = find(button.dataset.menu);
        IMS.menu.open(button, [
          { label: 'Edit', action: () => edit(category) },
          { label: 'Delete', action: () => remove(category), danger: true }
        ]);
      });
    },
    refresh: refresh
  });
})((window.IMS = window.IMS || {}));
