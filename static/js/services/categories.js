/* Category operations. Every function returns a promise, as a call to an API would. */
(function (IMS) {
  'use strict';

  const { storage, rules, ValidationError } = IMS;

  function clean(database, input, id) {
    const values = {
      name: String(input.name || '').trim().replace(/\s+/g, ' '),
      code: String(input.code || '').trim().toUpperCase(),
      description: String(input.description || '').trim()
    };
    const others = database.categories.filter((category) => category.id !== id);
    const fields = {};

    if (!values.name) fields.name = 'Enter a category name.';
    else if (values.name.length > 60) fields.name = 'Use 60 characters or fewer.';
    else if (others.some((category) => category.name.toLowerCase() === values.name.toLowerCase())) {
      fields.name = 'There is already a category with this name.';
    }

    if (!values.code) fields.code = 'Enter a code.';
    else if (!/^[A-Z0-9]{2,5}$/.test(values.code)) fields.code = 'Use 2 to 5 letters or digits.';
    else if (others.some((category) => category.code === values.code)) fields.code = 'This code is already in use.';

    if (values.description.length > 200) fields.description = 'Use 200 characters or fewer.';

    if (Object.keys(fields).length) throw new ValidationError(fields);
    return values;
  }

  IMS.categories = {
    /* All categories by name, with product counts and stock value. */
    async list() {
      const database = storage.read();
      const products = rules.describeProducts(database);
      return database.categories
        .map(function (category) {
          const own = products.filter((product) => product.category === category.id);
          return Object.assign({}, category, {
            product_count: own.length,
            attention_count: own.filter((product) => product.is_active && product.stock_status !== 'in').length,
            cost_value: rules.sum(own, 'cost_value')
          });
        })
        .sort((a, b) => a.name.localeCompare(b.name));
    },

    async create(input) {
      return storage.update(function (database) {
        const values = clean(database, input, null);
        const category = Object.assign({ id: storage.nextId(database, 'category') }, values);
        database.categories.push(category);
        return category;
      });
    },

    async update(id, input) {
      return storage.update(function (database) {
        const category = database.categories.find((item) => item.id === id);
        if (!category) throw new ValidationError({ non_field_errors: 'This category no longer exists.' });
        return Object.assign(category, clean(database, input, id));
      });
    },

    /* A category holding products can be deleted only by moving them to another one. */
    async remove(id, moveTo) {
      return storage.update(function (database) {
        const own = database.products.filter((product) => product.category === id);
        if (own.length) {
          const target = database.categories.find((category) => category.id === moveTo && category.id !== id);
          if (!target) throw new ValidationError({ move_to: 'Choose a category for these products.' });
          own.forEach((product) => (product.category = target.id));
        }
        database.categories = database.categories.filter((category) => category.id !== id);
        return own.length;
      });
    }
  };
})((window.IMS = window.IMS || {}));
