/* Product and category actions that are offered on more than one page. */
(function (IMS) {
  'use strict';

  const { html, format } = IMS;

  IMS.productActions = {
    /* Each returns true when the data changed. */
    async discontinue(product) {
      const left = product.quantity > 0
        ? ' ' + format.quantity(product.quantity, product.unit) + ' still in stock can be issued, and stays in the stock value until then.'
        : '';
      const agreed = await IMS.dialog.confirm({
        title: 'Discontinue this product?',
        message: product.name + ' will be hidden from the product list and cannot be received any more. Its history is kept.' + left,
        confirm: 'Discontinue'
      });
      if (!agreed) return false;
      await IMS.products.setActive(product.id, false);
      IMS.toast(product.name + ' discontinued.');
      return true;
    },

    async reactivate(product) {
      await IMS.products.setActive(product.id, true);
      IMS.toast(product.name + ' is active again.');
      return true;
    },

    async remove(product) {
      if (product.movement_count > 0) {
        if (!product.is_active) {
          await IMS.dialog.confirm({
            title: 'This product cannot be deleted',
            message: product.name + ' has ' + format.plural(product.movement_count, 'stock movement') + '. It is already discontinued and hidden from daily work.',
            confirm: 'OK',
            cancel: 'Close'
          });
          return false;
        }
        const agreed = await IMS.dialog.confirm({
          title: 'This product cannot be deleted',
          message: product.name + ' has ' + format.plural(product.movement_count, 'stock movement') + '. Deleting it would leave gaps in the stock history. You can discontinue it instead.',
          confirm: 'Discontinue instead'
        });
        if (!agreed) return false;
        await IMS.products.setActive(product.id, false);
        IMS.toast(product.name + ' discontinued.');
        return true;
      }
      const agreed = await IMS.dialog.confirm({
        title: 'Delete this product?',
        message: product.name + ' (' + product.sku + ') will be deleted. This cannot be undone.',
        confirm: 'Delete product',
        danger: true
      });
      if (!agreed) return false;
      await IMS.products.remove(product.id);
      return true;
    },

    /* Entries for a product's action menu. onChange() runs after the data changed. */
    menu(product, onChange) {
      const run = (action) => async () => {
        if (await IMS.productActions[action](product)) await onChange(action);
      };
      const items = [{ label: 'Edit', href: IMS.url('productForm', { id: product.id }) }];
      if (product.is_active) items.push({ label: 'Stock in', href: IMS.url('stockIn', { product: product.id }) });
      if (product.quantity > 0) items.push({ label: 'Stock out', href: IMS.url('stockOut', { product: product.id }) });
      items.push({ label: 'Stock history', href: IMS.url('stockHistory', { product: product.id, period: 'all' }) });
      items.push({ separator: true });
      items.push(
        product.is_active
          ? { label: 'Discontinue', action: run('discontinue') }
          : { label: 'Make active again', action: run('reactivate') }
      );
      items.push({ label: 'Delete', action: run('remove'), danger: true });
      return items;
    }
  };

  /* Add or edit a category. Resolves to the saved category, or null when cancelled. */
  IMS.categoryDialog = function (category) {
    return IMS.dialog.form({
      title: category ? 'Edit category' : 'New category',
      submit: category ? 'Save changes' : 'Add category',
      body: html`<div class="field">
          <label for="category-name">Name</label>
          <input type="text" class="input" id="category-name" name="name" maxlength="60" value="${category ? category.name : ''}" autocomplete="off" />
        </div>
        <div class="field field-short">
          <label for="category-code">Code</label>
          <input type="text" class="input input-upper" id="category-code" name="code" maxlength="5" value="${category ? category.code : ''}" autocomplete="off" />
        </div>
        <p class="hint">2 to 5 letters or digits. New SKUs in this category start with it, for example ELE-1001.</p>
        <div class="field">
          <label for="category-description">Description <span class="optional">(optional)</span></label>
          <input type="text" class="input" id="category-description" name="description" maxlength="200" value="${category ? category.description : ''}" autocomplete="off" />
        </div>`,
      save: (values) => (category ? IMS.categories.update(category.id, values) : IMS.categories.create(values))
    });
  };
})((window.IMS = window.IMS || {}));
