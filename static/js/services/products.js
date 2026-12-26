/* Product operations. */
(function (IMS) {
  'use strict';

  const { storage, rules, round, ValidationError } = IMS;

  const TEXT_LIMITS = { name: 120, sku: 30, barcode: 14, supplier: 80, location: 30, notes: 500 };

  function clean(database, input, current) {
    const values = {};
    const fields = {};
    const others = database.products.filter((product) => !current || product.id !== current.id);

    Object.entries(TEXT_LIMITS).forEach(function ([name, limit]) {
      values[name] = String(input[name] || '').trim();
      if (name !== 'notes') values[name] = values[name].replace(/\s+/g, ' ');
      if (values[name].length > limit) fields[name] = 'Use ' + limit + ' characters or fewer.';
    });
    values.sku = values.sku.toUpperCase();

    if (!values.name) fields.name = 'Enter a product name.';

    if (!values.sku) fields.sku = 'Enter a SKU.';
    else if (!/^[A-Z0-9][A-Z0-9._/-]*$/.test(values.sku)) fields.sku = 'Use letters, digits, and . _ / - only.';
    else if (others.some((product) => product.sku === values.sku)) fields.sku = 'Another product already uses this SKU.';

    if (values.barcode) {
      const owner = others.find((product) => product.barcode === values.barcode);
      if (!/^\d{8,14}$/.test(values.barcode)) fields.barcode = 'Enter 8 to 14 digits.';
      else if (owner) fields.barcode = 'Already used by ' + owner.sku + '.';
    }

    values.category = Number(input.category);
    if (!database.categories.some((category) => category.id === values.category)) fields.category = 'Choose a category.';

    values.unit = input.unit;
    if (!IMS.config.units.some((unit) => unit.code === values.unit)) fields.unit = 'Choose a unit.';
    const decimals = IMS.unit(values.unit).decimals;
    const hasMovements = current && database.movements.some((movement) => movement.product === current.id);
    if (hasMovements && values.unit !== current.unit) {
      fields.unit = 'The unit cannot change once stock has been recorded.';
    }

    [
      ['cost_price', { label: 'a cost price', required: true }],
      ['selling_price', { label: 'a selling price', required: true }],
      ['reorder_level', { label: 'a reorder level', decimals: decimals }],
      ['reorder_quantity', { label: 'an order quantity', decimals: decimals }]
    ].forEach(function ([name, options]) {
      const [value, message] = rules.checkNumber(input[name], options);
      values[name] = value;
      if (message) fields[name] = message;
    });

    let opening = 0;
    if (!current) {
      const [value, message] = rules.checkNumber(input.opening_quantity, { label: 'a quantity', decimals: decimals });
      opening = value;
      if (message) fields.opening_quantity = message;
    }

    if (Object.keys(fields).length) throw new ValidationError(fields);
    return { values: values, opening: opening };
  }

  function matches(product, term) {
    const text = [product.name, product.sku, product.barcode, product.supplier, product.location].join(' ').toLowerCase();
    return term
      .toLowerCase()
      .split(/\s+/)
      .every((word) => text.includes(word));
  }

  function compare(key, direction) {
    const sign = direction === 'desc' ? -1 : 1;
    const STATUS_ORDER = { out: 0, low: 1, in: 2 };
    return function (a, b) {
      let result;
      if (key === 'stock_status') result = STATUS_ORDER[a.stock_status] - STATUS_ORDER[b.stock_status];
      else if (typeof a[key] === 'number') result = a[key] - b[key];
      else result = String(a[key] || '').localeCompare(String(b[key] || ''), undefined, { numeric: true });
      return result * sign || a.name.localeCompare(b.name, undefined, { numeric: true });
    };
  }

  function findStored(database, id) {
    const product = database.products.find((item) => item.id === id);
    if (!product) throw new ValidationError({ non_field_errors: 'This product no longer exists.' });
    return product;
  }

  IMS.products = {
    /*
     * filters: { search, category, supplier, view, sort, direction, page, page_size }
     * view: 'all' | 'in' | 'low' | 'out' | 'discontinued'
     * Returns one page of results with totals for everything that matched.
     */
    async list(filters = {}) {
      const matching = rules.describeProducts(storage.read()).filter(function (product) {
        if (filters.search && !matches(product, filters.search)) return false;
        if (filters.category && product.category !== Number(filters.category)) return false;
        if (filters.supplier && product.supplier !== filters.supplier) return false;
        return true;
      });

      const active = matching.filter((product) => product.is_active);
      const views = {
        all: active,
        in: active.filter((product) => product.stock_status === 'in'),
        low: active.filter((product) => product.stock_status === 'low'),
        out: active.filter((product) => product.stock_status === 'out'),
        discontinued: matching.filter((product) => !product.is_active)
      };
      const rows = (views[filters.view] || views.all).slice().sort(compare(filters.sort || 'name', filters.direction));

      const size = filters.page_size || rows.length || 1;
      const page = Math.min(Math.max(1, filters.page || 1), Math.max(1, Math.ceil(rows.length / size)));
      return {
        count: rows.length,
        page: page,
        results: rows.slice((page - 1) * size, page * size),
        cost_value: rules.sum(rows, 'cost_value'),
        view_counts: Object.fromEntries(Object.entries(views).map(([name, items]) => [name, items.length]))
      };
    },

    async get(id) {
      return rules.describeProducts(storage.read()).find((product) => product.id === id) || null;
    },

    /* Products for the search box. An exact SKU or barcode always comes first. */
    async lookup(term, { forType, limit = 8 } = {}) {
      const text = term.trim();
      if (!text) return [];
      const exact = (product) => product.sku.toLowerCase() === text.toLowerCase() || product.barcode === text;
      return rules
        .describeProducts(storage.read())
        .filter(function (product) {
          if (forType === 'in' && !product.is_active) return false;
          if (forType === 'out' && !product.is_active && product.quantity <= 0) return false;
          return matches(product, text);
        })
        .sort((a, b) => exact(b) - exact(a) || a.name.localeCompare(b.name, undefined, { numeric: true }))
        .slice(0, limit)
        .map((product) => Object.assign(product, { exact: exact(product) }));
    },

    async suppliers() {
      const names = storage.read().products.map((product) => product.supplier);
      return Array.from(new Set(names.filter(Boolean))).sort((a, b) => a.localeCompare(b));
    },

    /* Next free SKU in a category, for example FAS-1009. */
    async suggestSku(categoryId) {
      const database = storage.read();
      const category = database.categories.find((item) => item.id === categoryId);
      if (!category) return '';
      const numbers = database.products
        .filter((product) => product.sku.startsWith(category.code + '-'))
        .map((product) => Number(product.sku.slice(category.code.length + 1)))
        .filter(Number.isInteger);
      return category.code + '-' + (Math.max(1000, ...numbers) + 1);
    },

    async create(input) {
      return storage.update(function (database) {
        const { values, opening } = clean(database, input, null);
        const now = new Date().toISOString();
        const product = Object.assign({ id: storage.nextId(database, 'product') }, values, {
          is_active: true,
          created_at: now,
          updated_at: now
        });
        database.products.push(product);

        if (opening > 0) {
          const number = storage.nextId(database, 'opening');
          database.movements.push({
            id: storage.nextId(database, 'movement'),
            document: 'OPN-' + String(number).padStart(5, '0'),
            type: 'in',
            product: product.id,
            quantity: opening,
            unit_cost: product.cost_price,
            unit_price: null,
            reason: 'opening',
            party: '',
            reference: '',
            note: '',
            date: IMS.dates.today(),
            created_at: now,
            created_by: IMS.auth.currentUser().username
          });
        }
        return product;
      });
    },

    async update(id, input) {
      return storage.update(function (database) {
        const product = findStored(database, id);
        const { values } = clean(database, input, product);
        return Object.assign(product, values, { updated_at: new Date().toISOString() });
      });
    },

    async setActive(id, active) {
      return storage.update(function (database) {
        const product = findStored(database, id);
        product.is_active = active;
        product.updated_at = new Date().toISOString();
        return product;
      });
    },

    /* Only a product with no history can be deleted; otherwise past documents would lose their lines. */
    async remove(id) {
      return storage.update(function (database) {
        const used = database.movements.some((item) => item.product === id && item.reason !== 'opening');
        if (used) {
          throw new ValidationError({
            non_field_errors: 'This product has stock history and cannot be deleted. Discontinue it instead.'
          });
        }
        database.products = database.products.filter((product) => product.id !== id);
        database.movements = database.movements.filter((movement) => movement.product !== id);
      });
    },

    margin(cost, price) {
      return price > 0 ? round.money(price - cost) / price : null;
    }
  };
})((window.IMS = window.IMS || {}));
