/*
 * Stock documents: the entry form behind Stock in and Stock out, the list of
 * recent documents under it, and the dialog that shows a recorded document.
 */
(function (IMS) {
  'use strict';

  const { html, setHtml, $, $$, format, round } = IMS;

  /* ---- Recorded document ---- */

  IMS.viewDocument = async function (number) {
    const entry = await IMS.stock.document(number);
    if (!entry) return;
    const reason = IMS.reason(entry.type, entry.reason);
    const details = [
      ['Date', format.date(entry.date)],
      ['Reason', reason.label],
      [reason.party, entry.party],
      [reason.reference, entry.reference],
      ['Recorded by', entry.created_by + ', ' + format.date(IMS.dates.toIso(new Date(entry.created_at))) + ' ' + format.time(entry.created_at)],
      ['Note', entry.note]
    ].filter(([label, value]) => label && value);
    const priced = Boolean(reason.priced);

    const dialog = IMS.dialog.open({
      title: (entry.type === 'in' ? 'Stock in ' : 'Stock out ') + entry.document,
      wide: true,
      body: html`<dl class="details details-inline">
          ${details.map(([label, value]) => html`<div><dt>${label}</dt><dd>${value}</dd></div>`)}
        </dl>
        <div class="table-wrap">
          <table class="table">
            <thead>
              <tr>
                <th>Product</th>
                <th class="hide-sm">SKU</th>
                <th class="num">Quantity</th>
                <th class="num hide-sm">${priced ? 'Unit price' : 'Unit cost'}</th>
                <th class="num">${priced ? 'Amount' : 'Value at cost'}</th>
              </tr>
            </thead>
            <tbody>
              ${entry.lines.map(
                (line) => html`<tr>
                  <td><a href="${IMS.url('productDetail', { id: line.product })}">${line.product_name}</a></td>
                  <td class="hide-sm">${line.product_sku}</td>
                  <td class="num">${format.quantity(line.quantity, line.unit)}</td>
                  <td class="num hide-sm">${format.money(priced ? line.unit_price : line.unit_cost)}</td>
                  <td class="num">${format.money(line.value)}</td>
                </tr>`
              )}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row">Total</th>
                <td class="hide-sm"></td>
                <td></td>
                <td class="hide-sm"></td>
                <td class="num">${format.money(entry.value)}</td>
              </tr>
            </tfoot>
          </table>
        </div>`,
      footer: html`<button type="button" class="button" data-print>Print</button>
        <button type="button" class="button button-primary" data-close>Close</button>`
    });
    $('[data-print]', dialog).addEventListener('click', () => window.print());
    $('.dialog-foot [data-close]', dialog).focus();
  };

  /* Any element with data-document="IN-00012" opens that document. */
  IMS.on(document, 'click', '[data-document]', (event, button) => IMS.viewDocument(button.dataset.document));

  /* ---- Entry form ---- */

  /*
   * type: 'in' or 'out'. The page supplies the header fields and the table;
   * this adds the lines, totals, checks and saving.
   */
  IMS.stockForm = async function (form, type) {
    const incoming = type === 'in';
    const reasons = IMS.config.reasons[type].filter((reason) => reason.selectable !== false);
    const body = $('[data-lines]', form);
    const picker = $('[data-line-picker]', form);
    let lines = [];

    const currentReason = () => IMS.reason(type, form.elements.reason.value);
    const showsAmount = () => incoming || Boolean(currentReason().priced);

    setHtml(form.elements.reason, IMS.options(reasons.map((reason) => ({ value: reason.code, label: reason.label }))));
    form.elements.date.value = IMS.dates.today();
    form.elements.date.max = IMS.dates.today();

    function showReason() {
      const reason = currentReason();
      ['party', 'reference'].forEach(function (name) {
        const field = form.elements[name].closest('.field');
        field.hidden = !reason[name];
        const required = name === 'party' && reason.code === 'purchase';
        if (reason[name]) {
          setHtml($('label', field), html`${reason[name]} ${required ? '' : html`<span class="optional">(optional)</span>`}`);
        }
        IMS.forms.clearError(field);
      });
      const supplierParty = reason.party === 'Supplier';
      if (supplierParty) form.elements.party.setAttribute('list', 'supplier-list');
      else form.elements.party.removeAttribute('list');
      form.classList.toggle('no-amounts', !showsAmount());
      const updateCost = $('[data-update-cost]', form);
      if (updateCost) updateCost.hidden = reason.code !== 'purchase';
    }

    function amountOf(line) {
      const quantity = IMS.parseNumber(line.quantity);
      const amount = IMS.parseNumber(line.amount);
      return quantity > 0 && amount >= 0 ? round.money(quantity * amount) : 0;
    }

    /* Recalculates the figures beside the inputs without redrawing the inputs. */
    function calculate() {
      lines.forEach(function (line) {
        const row = $('[data-line="' + line.product.id + '"]', body);
        const quantity = IMS.parseNumber(line.quantity) || 0;
        const after = round.quantity(line.available + (incoming ? quantity : -quantity));
        $('[data-total]', row).textContent = format.money(amountOf(line));
        const cell = $('[data-after]', row);
        cell.textContent = Number.isNaN(after) ? '–' : format.quantity(after, line.product.unit);
        cell.classList.toggle('is-negative', after < 0);
      });
      $('[data-document-total]', form).textContent = format.money(round.money(lines.reduce((total, line) => total + amountOf(line), 0)));
      $('[data-line-count]', form).textContent = format.plural(lines.length, 'product');
    }

    function draw() {
      const amountLabel = incoming ? 'Unit cost' : 'Unit price';
      setHtml(
        body,
        lines.length
          ? lines.map(
              (line) => html`<tr data-line="${line.product.id}">
                <td class="line-product">
                  <strong>${line.product.name}</strong>
                  <span class="sub">${line.product.sku}${line.product.location ? ' · ' + line.product.location : ''}</span>
                </td>
                <td class="num line-now"><span class="line-label">${incoming ? 'In stock' : 'Available'}</span>${format.quantity(line.available, line.product.unit)}</td>
                <td class="num line-input">
                  <div class="field">
                    <span class="line-label">Quantity</span>
                    <input type="text" inputmode="decimal" class="input input-num" name="quantity-${line.product.id}" data-input="quantity" value="${line.quantity}" aria-label="Quantity of ${line.product.name}" autocomplete="off" />
                  </div>
                </td>
                <td class="num line-input col-amount">
                  <div class="field">
                    <span class="line-label">${amountLabel}</span>
                    <input type="text" inputmode="decimal" class="input input-num" name="amount-${line.product.id}" data-input="amount" value="${line.amount}" aria-label="${amountLabel} of ${line.product.name}" autocomplete="off" />
                  </div>
                </td>
                <td class="num col-amount line-total" data-total></td>
                <td class="num line-after"><span class="line-label">Stock after</span><span data-after></span></td>
                <td class="line-remove">
                  <button type="button" class="icon-button" data-remove aria-label="Remove ${line.product.name}">${IMS.icon('close')}</button>
                </td>
              </tr>`
            )
          : IMS.table.empty(7, 'No products added yet', 'Search above, or scan a barcode, to add the first line.')
      );
      calculate();
    }

    const lineOf = (element) => lines.find((line) => line.product.id === Number(element.closest('[data-line]').dataset.line));

    async function add(product, focus) {
      if (!lines.some((line) => line.product.id === product.id)) {
        lines.push({
          product: product,
          available: await IMS.stock.available(product.id, form.elements.date.value || IMS.dates.today()),
          quantity: '',
          amount: (incoming ? product.cost_price : product.selling_price).toFixed(2)
        });
        const problem = $('[data-form-alert] .alert', form);
        if (problem) problem.remove();
        draw();
      }
      if (focus) {
        const input = $('[data-line="' + product.id + '"] [data-input=quantity]', body);
        input.focus();
        input.select();
      }
    }

    /* Lines passed in the address: ?product=4 or ?products=4,9 (from Low stock). */
    async function addFromAddress() {
      const query = IMS.query.get();
      const wanted = String(query.products || query.product || '').split(',').map(Number).filter(Boolean);
      for (const id of wanted) {
        const product = await IMS.products.get(id);
        if (product && (incoming ? product.is_active : product.quantity > 0)) await add(product, false);
      }
      if (incoming && lines.length) {
        const suppliers = new Set(lines.map((line) => line.product.supplier));
        if (suppliers.size === 1) form.elements.party.value = lines[0].product.supplier;
      }
      const first = $('[data-input=quantity]', body);
      if (first && wanted.length) first.focus();
    }

    async function showRecent() {
      const documents = await IMS.stock.recentDocuments(type, 6);
      const summary = (entry) => entry.lines[0].product_name + (entry.lines.length > 1 ? ' and ' + (entry.lines.length - 1) + ' more' : '');
      setHtml(
        $('#recent-documents tbody'),
        documents.length
          ? documents.map(
              (entry) => html`<tr>
                <td><button type="button" class="link" data-document="${entry.document}">${entry.document}</button></td>
                <td>${format.date(entry.date)}</td>
                <td class="hide-sm">${IMS.reason(type, entry.reason).label}${entry.party ? ', ' + entry.party : ''}</td>
                <td class="hide-md">${summary(entry)}</td>
                <td class="num">${format.money(entry.value)}</td>
              </tr>`
            )
          : IMS.table.empty(5, 'Nothing recorded yet')
      );
    }

    function reset() {
      lines = [];
      ['party', 'reference', 'note'].forEach((name) => (form.elements[name].value = ''));
      IMS.forms.clearErrors(form);
      draw();
    }

    IMS.productPicker(picker, { forType: type, onSelect: (product) => add(product, true) });

    form.elements.reason.addEventListener('change', showReason);

    form.elements.date.addEventListener('change', async function () {
      if (!IMS.dates.isValid(form.elements.date.value)) return;
      for (const line of lines) line.available = await IMS.stock.available(line.product.id, form.elements.date.value);
      draw();
    });

    IMS.on(body, 'input', '[data-input]', function (event, input) {
      lineOf(input)[input.dataset.input] = input.value;
      calculate();
    });

    /* Enter moves on to the next product instead of saving a half-finished document. */
    form.addEventListener('keydown', function (event) {
      if (event.key !== 'Enter' || event.target.tagName !== 'INPUT') return;
      event.preventDefault();
      if (event.target.matches('[data-input]')) picker.focus();
    });

    IMS.on(body, 'click', '[data-remove]', function (event, button) {
      const line = lineOf(button);
      lines = lines.filter((item) => item !== line);
      draw();
      picker.focus();
    });

    $('[data-clear]', form).addEventListener('click', async function () {
      if (lines.length) {
        const agreed = await IMS.dialog.confirm({
          title: 'Clear this document?',
          message: format.plural(lines.length, 'line') + ' will be removed. Nothing has been recorded yet.',
          confirm: 'Clear',
          danger: true
        });
        if (!agreed) return;
      }
      reset();
    });

    IMS.forms.onSubmit(form, async function (values) {
      const input = {
        date: values.date,
        reason: values.reason,
        party: values.party,
        reference: values.reference,
        note: values.note,
        update_cost: values.reason === 'purchase' && values.update_cost,
        lines: lines.map((line) => ({
          product: line.product.id,
          quantity: line.quantity,
          [incoming ? 'unit_cost' : 'unit_price']: line.amount
        }))
      };
      try {
        const saved = await (incoming ? IMS.stock.receive(input) : IMS.stock.issue(input));
        reset();
        IMS.query.replace({});
        await Promise.all([showRecent(), IMS.shell.updateCounts()]);
        picker.focus();
        IMS.toast(saved.document + ' recorded with ' + format.plural(saved.line_count, 'product') + '.', {
          link: { label: 'View', action: () => IMS.viewDocument(saved.document) }
        });
      } catch (error) {
        if (!(error instanceof IMS.ValidationError)) throw error;
        Object.entries(error.lines).forEach(function ([id, problems]) {
          Object.entries(problems).forEach(function ([name, message]) {
            const input = $('[data-line="' + id + '"] [data-input=' + (name === 'quantity' ? 'quantity' : 'amount') + ']', body);
            IMS.forms.setError(input.closest('.field'), input, message);
          });
        });
        throw error;
      }
    });

    IMS.forms.confirmLeave(() => lines.some((line) => line.quantity !== ''));

    setHtml($('#supplier-list'), (await IMS.products.suppliers()).map((name) => html`<option value="${name}"></option>`));
    showReason();
    draw();
    await addFromAddress();

    return {
      async refresh() {
        for (const line of lines) line.available = await IMS.stock.available(line.product.id, form.elements.date.value);
        if (lines.length) calculate();
        await showRecent();
      }
    };
  };
})((window.IMS = window.IMS || {}));
