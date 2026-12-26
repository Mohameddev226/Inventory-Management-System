/* Add product and Edit product use the same page; ?id= selects the product to edit. */
(function (IMS) {
  'use strict';

  const { $, html, setHtml, format, url } = IMS;

  let form;
  let product = null;
  let saved = '';
  let suggestedSku = '';

  const snapshot = () => JSON.stringify(IMS.forms.values(form));

  async function fillCategories(selected) {
    const categories = await IMS.categories.list();
    setHtml(
      form.elements.category,
      IMS.options([{ value: '', label: 'Choose a category' }].concat(categories.map((item) => ({ value: item.id, label: item.name }))), selected || '')
    );
  }

  /* Offers the next SKU for the category, unless one has been typed. */
  async function suggestSku() {
    if (product) return;
    const input = form.elements.sku;
    if (input.value && input.value !== suggestedSku) return;
    suggestedSku = await IMS.products.suggestSku(Number(form.elements.category.value));
    input.value = suggestedSku;
    IMS.forms.clearError(input.closest('.field'));
  }

  function showMargin() {
    const cost = IMS.parseNumber(form.elements.cost_price.value);
    const price = IMS.parseNumber(form.elements.selling_price.value);
    const output = $('#margin');
    const ready = cost !== null && price > 0 && cost >= 0;
    const margin = ready ? IMS.products.margin(cost, price) : null;
    output.textContent = ready ? format.money(price - cost) + ' (' + format.percent(margin) + ')' : '–';
    output.classList.toggle('is-negative', ready && margin < 0);
    $('#margin-warning').hidden = !(ready && margin < 0);
  }

  function showUnit() {
    document.querySelectorAll('[data-unit]').forEach((element) => (element.textContent = form.elements.unit.value));
  }

  function fill(values) {
    Object.entries(values).forEach(function ([name, value]) {
      const input = form.elements[name];
      if (input) input.value = value;
    });
    ['cost_price', 'selling_price'].forEach((name) => (form.elements[name].value = values[name].toFixed(2)));
  }

  async function startEdit(id) {
    product = await IMS.products.get(id);
    if (!product) {
      form.hidden = true;
      $('#not-found').hidden = false;
      return;
    }
    document.title = 'Edit ' + product.name + ' · ' + IMS.config.appName;
    $('h1').textContent = 'Edit product';
    $('#subtitle').textContent = product.sku + ' · ' + product.name;
    $('#crumb').textContent = 'Edit product';
    fill(product);
    $('#sku-hint').remove();
    $('#opening-field').remove();
    $('#save-another').remove();
    $('#save').textContent = 'Save changes';
    $('#cancel').href = url('productDetail', { id: product.id });

    const onHand = $('#on-hand');
    onHand.hidden = false;
    setHtml($('dd', onHand), html`${format.quantity(product.quantity, product.unit)}
      <span class="hint">Changed through <a href="${url('stockIn', { product: product.id })}">Stock in</a> and <a href="${url('stockOut', { product: product.id })}">Stock out</a></span>`);
    if (product.has_stock_record) {
      form.elements.unit.disabled = true;
      $('#unit-hint').hidden = false;
    }
  }

  function startAdd() {
    const query = IMS.query.get();
    if (query.category) form.elements.category.value = query.category;
    if (form.elements.category.value) suggestSku();
  }

  IMS.page({
    async start() {
      form = $('#product-form');
      const id = Number(IMS.query.get().id);
      setHtml(form.elements.unit, IMS.options(IMS.config.units.map((unit) => ({ value: unit.code, label: unit.label })), 'pcs'));
      setHtml($('#supplier-list'), (await IMS.products.suppliers()).map((name) => html`<option value="${name}"></option>`));
      await fillCategories();
      if (IMS.query.get().id !== undefined) await startEdit(id);
      else startAdd();
      showUnit();
      showMargin();
      saved = snapshot();

      form.elements.category.addEventListener('change', suggestSku);
      form.elements.unit.addEventListener('change', showUnit);
      form.elements.cost_price.addEventListener('input', showMargin);
      form.elements.selling_price.addEventListener('input', showMargin);

      $('#new-category').addEventListener('click', async function () {
        const category = await IMS.categoryDialog();
        if (!category) return;
        await fillCategories(category.id);
        IMS.forms.clearError(form.elements.category.closest('.field'));
        await suggestSku();
        form.elements.category.focus();
      });

      IMS.forms.onSubmit(form, async function (values, submitter) {
        if (product) {
          values.unit = form.elements.unit.value;
          await IMS.products.update(product.id, values);
          saved = snapshot();
          IMS.flash('Changes to ' + values.name.trim() + ' saved.');
          location.href = url('productDetail', { id: product.id });
          return;
        }
        const created = await IMS.products.create(values);
        saved = snapshot();
        IMS.flash(created.name + ' added.');
        location.href = submitter && submitter.id === 'save-another'
          ? url('productForm', { category: created.category })
          : url('productDetail', { id: created.id });
      });
      IMS.forms.confirmLeave(() => !form.hidden && snapshot() !== saved);
    }
  });
})((window.IMS = window.IMS || {}));
