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
   * Earlier versions filled a new browser with a sample shop of 47 products in 8
   * categories. A copy that nobody has added to or changed is replaced with an
   * empty inventory. Entries made by a person carry that person's email address.
   */
  function isUntouchedSample({ sequences, categories, products, movements }) {
    return (
      sequences.category === 8 &&
      categories.length === 8 &&
      sequences.product === 47 &&
      products.length === 47 &&
      products.every(function (product, i) {
        const barcode = '20' + String(4100 + i * 7).padStart(10, '0');
        const edited = Math.abs(Date.parse(product.updated_at) - Date.parse(product.created_at)) > 3600000;
        return product.barcode.startsWith(barcode) && !edited;
      }) &&
      !movements.some((movement) => movement.created_by.includes('@'))
    );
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
    return isUntouchedSample(database) ? startEmpty() : database;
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
