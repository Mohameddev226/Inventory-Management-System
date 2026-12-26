/*
 * Inventory rules as pure functions over the stored data.
 *
 * Quantity on hand is never stored. It is always the sum of a product's stock
 * movements, so the figure on screen and the history cannot disagree.
 */
(function (IMS) {
  'use strict';

  const { round } = IMS;

  /* Raised when input breaks a rule. fields: { field_name: 'message' }, as Django REST returns it. */
  class ValidationError extends Error {
    constructor(fields, lines) {
      super('Validation failed');
      this.fields = fields || {};
      this.lines = lines || {};
    }
  }

  const signed = (movement) => (movement.type === 'in' ? movement.quantity : -movement.quantity);

  function stockLevels(database) {
    const levels = new Map();
    database.movements.forEach(function (movement) {
      levels.set(movement.product, round.quantity((levels.get(movement.product) || 0) + signed(movement)));
    });
    return levels;
  }

  function stockStatus(quantity, reorderLevel) {
    if (quantity <= 0) return 'out';
    return quantity <= reorderLevel ? 'low' : 'in';
  }

  /* Whole multiples of the usual order size, enough to rise above the reorder level. */
  function suggestedOrder(product) {
    const shortfall = product.reorder_level - product.quantity;
    if (product.reorder_quantity > 0) {
      const lots = Math.max(1, Math.floor(shortfall / product.reorder_quantity) + 1);
      return round.quantity(lots * product.reorder_quantity);
    }
    return round.quantity(Math.max(shortfall + product.reorder_level, 1));
  }

  /* Movements in date order; entries on the same day keep the order they were recorded in. */
  function inDateOrder(movements) {
    return movements.slice().sort((a, b) => (a.date === b.date ? a.id - b.id : a.date < b.date ? -1 : 1));
  }

  /* Adds the balance left after each movement. */
  function withBalances(database) {
    const balances = new Map();
    return inDateOrder(database.movements).map(function (movement) {
      const balance = round.quantity((balances.get(movement.product) || 0) + signed(movement));
      balances.set(movement.product, balance);
      return Object.assign({}, movement, { balance: balance });
    });
  }

  /*
   * The most that can be issued on a date without the balance going below zero
   * on that day or on any later day already recorded.
   */
  function availableOn(database, productId, date) {
    let balance = 0;
    let lowest = null;
    inDateOrder(database.movements.filter((movement) => movement.product === productId)).forEach(function (movement) {
      if (movement.date > date && lowest === null) lowest = balance;
      balance = round.quantity(balance + signed(movement));
      if (lowest !== null) lowest = Math.min(lowest, balance);
    });
    return Math.max(0, lowest === null ? balance : lowest);
  }

  /* Stored products plus the figures worked out from their movements. */
  function describeProducts(database) {
    const levels = stockLevels(database);
    const categories = new Map(database.categories.map((category) => [category.id, category.name]));
    const activity = new Map();

    database.movements.forEach(function (movement) {
      const entry = activity.get(movement.product) || { count: 0, received: null, issued: null };
      if (movement.reason !== 'opening') entry.count += 1;
      if (movement.type === 'in' && (!entry.received || movement.date > entry.received)) entry.received = movement.date;
      if (movement.type === 'out' && (!entry.issued || movement.date > entry.issued)) entry.issued = movement.date;
      activity.set(movement.product, entry);
    });

    return database.products.map(function (product) {
      const quantity = levels.get(product.id) || 0;
      const entry = activity.get(product.id);
      return Object.assign({}, product, {
        category_name: categories.get(product.category) || '',
        quantity: quantity,
        stock_status: stockStatus(quantity, product.reorder_level),
        cost_value: round.money(quantity * product.cost_price),
        retail_value: round.money(quantity * product.selling_price),
        has_stock_record: Boolean(entry),
        movement_count: entry ? entry.count : 0,
        last_received: entry ? entry.received : null,
        last_issued: entry ? entry.issued : null
      });
    });
  }

  function sum(rows, key) {
    return round.quantity(rows.reduce((total, row) => total + (typeof key === 'function' ? key(row) : row[key]), 0));
  }

  /* Checks a typed number. Returns [value, message]; message is null when it is valid. */
  function checkNumber(input, { label, decimals = 2, required = false, positive = false, max = 9999999 }) {
    const value = typeof input === 'number' ? input : IMS.parseNumber(input);
    if (value === null) return required ? [null, 'Enter ' + label + '.'] : [0, null];
    if (Number.isNaN(value)) return [null, 'Use digits only, for example 12' + (decimals ? '.50' : '') + '.'];
    if (positive && value <= 0) return [null, 'Must be more than zero.'];
    if (value < 0) return [null, 'Cannot be negative.'];
    if (value > max) return [null, 'Must be ' + IMS.format.number(max) + ' or less.'];
    if (IMS.decimalsIn(value) > decimals) {
      return [null, decimals === 0 ? 'Use a whole number.' : 'Use up to ' + decimals + ' decimal places.'];
    }
    return [value, null];
  }

  IMS.ValidationError = ValidationError;
  IMS.rules = {
    signed: signed,
    suggestedOrder: suggestedOrder,
    withBalances: withBalances,
    availableOn: availableOn,
    describeProducts: describeProducts,
    sum: sum,
    checkNumber: checkNumber
  };
})((window.IMS = window.IMS || {}));
