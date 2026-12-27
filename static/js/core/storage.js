/*
 * localStorage persistence.
 *
 * The whole data set is kept under one key so that a change touching several
 * collections is written in full or not at all.
 *
 * Page scripts never use this module; they go through /services. The only other
 * users are core/app.js (storage errors, changes made in other tabs) and
 * components/shell.js (the account menu). See docs/DJANGO_INTEGRATION.md.
 */
(function (IMS) {
  'use strict';

  const KEY = 'ims.database';
  const SCHEMA = 1;

  class StorageError extends Error {}

  function emptyDatabase() {
    return {
      schema: SCHEMA,
      sequences: { category: 0, product: 0, movement: 0, in: 0, out: 0, opening: 0 },
      categories: [],
      products: [],
      movements: []
    };
  }

  /*
   * Earlier versions filled a new browser with a sample shop. What is left of it is
   * removed here. Products that a person added or edited stay, with their history,
   * and so does every category that a person added, renamed or still uses.
   */
  const SAMPLE_CATEGORIES = {
    ADH: 'Adhesives & Sealants',
    ELE: 'Electrical',
    FAS: 'Fasteners & Fixings',
    HND: 'Hand Tools',
    PNT: 'Paint & Decorating',
    PLB: 'Plumbing',
    PTA: 'Power Tool Accessories',
    SAF: 'Safety & Workwear'
  };

  /* The 47 sample products had numbered barcodes that no real product has. */
  function isSampleProduct(product) {
    const barcode = '20' + String(4100 + (product.id - 1) * 7).padStart(10, '0');
    const edited = Math.abs(Date.parse(product.updated_at) - Date.parse(product.created_at)) > 3600000;
    return product.id <= 47 && product.barcode.startsWith(barcode) && !edited;
  }

  function removeSample(database) {
    const sample = new Set(database.products.filter(isSampleProduct).map((product) => product.id));
    if (!sample.size) return database;

    database.products = database.products.filter((product) => !sample.has(product.id));
    database.movements = database.movements.filter((movement) => !sample.has(movement.product));
    const used = new Set(database.products.map((product) => product.category));
    database.categories = database.categories.filter(
      (category) => used.has(category.id) || SAMPLE_CATEGORIES[category.code] !== category.name
    );
    if (!database.products.length && !database.categories.length) return startEmpty();
    save(database);
    return database;
  }

  function startEmpty() {
    const database = emptyDatabase();
    save(database);
    return database;
  }

  function save(database) {
    try {
      localStorage.setItem(KEY, JSON.stringify(database));
    } catch (error) {
      throw new StorageError(
        'This browser could not save the change. Its storage is full or has been turned off for this site.'
      );
    }
  }

  function read() {
    let text;
    try {
      text = localStorage.getItem(KEY);
    } catch (error) {
      throw new StorageError('This browser is blocking storage for this site, so inventory data cannot be loaded.');
    }

    if (text === null) return startEmpty();

    let database;
    try {
      database = JSON.parse(text);
    } catch (error) {
      /* Falls through to the message below. The stored text is left untouched. */
    }
    if (!database || database.schema !== SCHEMA) {
      throw new StorageError('The inventory data saved in this browser cannot be read.');
    }
    return removeSample(database);
  }

  IMS.StorageError = StorageError;

  IMS.storage = {
    key: KEY,
    read: read,

    /* Runs change(database) and saves the result. If it throws, nothing is saved. */
    update(change) {
      const database = read();
      const result = change(database);
      save(database);
      return result;
    },

    nextId(database, sequence) {
      database.sequences[sequence] += 1;
      return database.sequences[sequence];
    },

    clear: startEmpty
  };
})((window.IMS = window.IMS || {}));
