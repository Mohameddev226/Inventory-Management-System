/*
 * Stock documents and history.
 *
 * A document (one delivery, one sale) has one or more lines; each line is stored
 * as a movement. Movements are never edited or removed. A mistake is corrected
 * by recording a count surplus or shortage, so the history stays complete.
 */
(function (IMS) {
  'use strict';

  const { storage, rules, round, dates, ValidationError } = IMS;

  function checkHeader(type, input) {
    const fields = {};
    const values = {
      date: input.date,
      reason: input.reason,
      party: String(input.party || '').trim(),
      reference: String(input.reference || '').trim(),
      note: String(input.note || '').trim()
    };

    if (!dates.isValid(values.date)) fields.date = 'Enter a date.';
    else if (values.date > dates.today()) fields.date = 'The date cannot be in the future.';

    const reason = IMS.config.reasons[type].find((item) => item.code === values.reason && item.selectable !== false);
    if (!reason) {
      fields.reason = 'Choose a reason.';
    } else {
      if (!reason.party) values.party = '';
      if (reason.code === 'purchase' && !values.party) fields.party = 'Enter the supplier.';
    }
    if (values.party.length > 80) fields.party = 'Use 80 characters or fewer.';
    if (values.reference.length > 40) fields.reference = 'Use 40 characters or fewer.';
    if (values.note.length > 200) fields.note = 'Use 200 characters or fewer.';
    return { values: values, fields: fields, reason: reason };
  }

  /* Validates and stores one document. type is 'in' or 'out'. */
  function record(type, input) {
    return storage.update(function (database) {
      const { values, fields, reason } = checkHeader(type, input);
      const lineErrors = {};
      const seen = new Set();

      if (!input.lines.length) fields.lines = 'Add at least one product.';

      const lines = input.lines.map(function (line) {
        const product = database.products.find((item) => item.id === line.product);
        const errors = {};
        if (!product) {
          lineErrors[line.product] = { quantity: 'This product no longer exists. Remove the line.' };
          return null;
        }
        if (seen.has(product.id)) errors.quantity = 'This product is listed twice.';
        seen.add(product.id);

        const [quantity, quantityError] = rules.checkNumber(line.quantity, {
          label: 'a quantity',
          decimals: IMS.unit(product.unit).decimals,
          required: true,
          positive: true
        });
        if (quantityError) errors.quantity = quantityError;

        if (type === 'out' && !quantityError && !fields.date) {
          const available = rules.availableOn(database, product.id, values.date);
          if (quantity > available) {
            errors.quantity = 'Only ' + IMS.format.quantity(available, product.unit) + ' available.';
          }
        }

        let cost = product.cost_price;
        let price = null;
        if (type === 'in') {
          const [value, message] = rules.checkNumber(line.unit_cost, { label: 'a unit cost', required: true });
          cost = value;
          if (message) errors.unit_cost = message;
        } else if (reason && reason.priced) {
          const [value, message] = rules.checkNumber(line.unit_price, { label: 'a unit price', required: true });
          price = value;
          if (message) errors.unit_price = message;
        }

        if (Object.keys(errors).length) lineErrors[product.id] = errors;
        return { product: product, quantity: quantity, unit_cost: cost, unit_price: price };
      });

      if (Object.keys(fields).length || Object.keys(lineErrors).length) throw new ValidationError(fields, lineErrors);

      const number = (type === 'in' ? 'IN-' : 'OUT-') + String(storage.nextId(database, type)).padStart(5, '0');
      const now = new Date().toISOString();
      lines.forEach(function (line) {
        database.movements.push({
          id: storage.nextId(database, 'movement'),
          document: number,
          type: type,
          product: line.product.id,
          quantity: line.quantity,
          unit_cost: line.unit_cost,
          unit_price: line.unit_price,
          reason: values.reason,
          party: values.party,
          reference: values.reference,
          note: values.note,
          date: values.date,
          created_at: now,
          created_by: IMS.auth.currentUser().username
        });
        if (type === 'in' && input.update_cost) line.product.cost_price = line.unit_cost;
      });
      return { document: number, line_count: lines.length };
    });
  }

  /* Money value of a movement: sales at the price charged, everything else at cost. */
  const movementValue = (movement) =>
    round.money(movement.quantity * (movement.unit_price === null ? movement.unit_cost : movement.unit_price));

  function describe(database) {
    const products = new Map(database.products.map((product) => [product.id, product]));
    const names = IMS.auth.names();
    return rules.withBalances(database).map(function (movement) {
      const product = products.get(movement.product);
      return Object.assign(movement, {
        product_name: product.name,
        product_sku: product.sku,
        unit: product.unit,
        value: movementValue(movement),
        created_by: names.get(movement.created_by) || movement.created_by
      });
    });
  }

  function group(movements) {
    const documents = new Map();
    movements.forEach(function (movement) {
      if (!documents.has(movement.document)) {
        const { document, type, date, reason, party, reference, note, created_at, created_by } = movement;
        documents.set(document, {
          document, type, date, reason, party, reference, note, created_at, created_by, value: 0, lines: []
        });
      }
      const entry = documents.get(movement.document);
      entry.lines.push(movement);
      entry.value = round.money(entry.value + movement.value);
    });
    return Array.from(documents.values());
  }

  IMS.stock = {
    receive: async (input) => record('in', input),
    issue: async (input) => record('out', input),

    async available(productId, date) {
      return rules.availableOn(storage.read(), productId, date);
    },

    /*
     * filters: { search, type, reason, product, date_from, date_to, page, page_size }
     * Newest first. Totals cover every matching movement, not just the page.
     */
    async history(filters = {}) {
      const words = String(filters.search || '').toLowerCase().split(/\s+/).filter(Boolean);
      const rows = describe(storage.read())
        .filter(function (row) {
          if (filters.type && row.type !== filters.type) return false;
          if (filters.reason && row.reason !== filters.reason) return false;
          if (filters.product && row.product !== Number(filters.product)) return false;
          if (filters.date_from && row.date < filters.date_from) return false;
          if (filters.date_to && row.date > filters.date_to) return false;
          if (!words.length) return true;
          const text = [row.document, row.product_name, row.product_sku, row.party, row.reference].join(' ').toLowerCase();
          return words.every((word) => text.includes(word));
        })
        .reverse();

      const size = filters.page_size || rows.length || 1;
      const page = Math.min(Math.max(1, filters.page || 1), Math.max(1, Math.ceil(rows.length / size)));
      return {
        count: rows.length,
        page: page,
        results: rows.slice((page - 1) * size, page * size),
        document_count: new Set(rows.map((row) => row.document)).size
      };
    },

    async document(number) {
      return group(describe(storage.read()).filter((row) => row.document === number))[0] || null;
    },

    /* Latest documents of one type, most recently recorded first. */
    async recentDocuments(type, limit) {
      const rows = describe(storage.read()).filter((row) => row.type === type && row.reason !== 'opening');
      return group(rows)
        .sort((a, b) => b.lines[0].id - a.lines[0].id)
        .slice(0, limit);
    }
  };
})((window.IMS = window.IMS || {}));
