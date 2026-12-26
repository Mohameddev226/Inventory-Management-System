/*
 * Application configuration.
 * Everything that differs between shops, or between the static demo and a
 * future Django deployment, is set here.
 */
(function (IMS) {
  'use strict';

  IMS.config = {
    appName: 'InventoryMS',
    storeName: 'Main Store',

    locale: 'en-US',
    currency: 'USD',
    pageSize: 25,

    /*
     * Page addresses. With Django, replace these with the URLs produced by
     * {% url %}; no other script contains a page address.
     */
    routes: {
      login: 'index.html',
      dashboard: 'dashboard.html',
      products: 'products.html',
      productForm: 'product-form.html',
      productDetail: 'product-detail.html',
      categories: 'categories.html',
      stockIn: 'stock-in.html',
      stockOut: 'stock-out.html',
      stockHistory: 'stock-history.html',
      lowStock: 'low-stock.html',
      reports: 'reports.html'
    },

    /*
     * DEMONSTRATION ACCOUNTS ONLY.
     * These are readable by anyone who opens the page source. They exist so the
     * sign-in screen can be shown working; they do not protect anything.
     */
    demoAccounts: [
      { username: 'manager', password: 'manager123', name: 'Store Manager' },
      { username: 'clerk', password: 'clerk123', name: 'Stock Clerk' }
    ],

    /* decimals: how many decimal places a quantity in this unit may have. */
    units: [
      { code: 'pcs', label: 'Piece (pcs)', decimals: 0 },
      { code: 'box', label: 'Box (box)', decimals: 0 },
      { code: 'pack', label: 'Pack (pack)', decimals: 0 },
      { code: 'pair', label: 'Pair (pair)', decimals: 0 },
      { code: 'roll', label: 'Roll (roll)', decimals: 0 },
      { code: 'm', label: 'Meter (m)', decimals: 2 },
      { code: 'kg', label: 'Kilogram (kg)', decimals: 3 },
      { code: 'L', label: 'Liter (L)', decimals: 2 }
    ],

    /*
     * Reasons for a stock movement.
     * party / reference: label of the matching document field, or null to hide it.
     * selectable: false keeps a reason out of the entry form.
     */
    reasons: {
      in: [
        { code: 'purchase', label: 'Supplier delivery', party: 'Supplier', reference: 'Delivery note or invoice no.' },
        { code: 'customer_return', label: 'Customer return', party: 'Customer', reference: 'Original receipt no.' },
        { code: 'count_surplus', label: 'Stock count: surplus', party: null, reference: 'Count sheet no.' },
        { code: 'opening', label: 'Opening stock', party: null, reference: null, selectable: false }
      ],
      out: [
        { code: 'sale', label: 'Sale', party: 'Customer', reference: 'Receipt or invoice no.', priced: true },
        { code: 'damaged', label: 'Damaged or expired', party: null, reference: 'Report no.' },
        { code: 'supplier_return', label: 'Returned to supplier', party: 'Supplier', reference: 'Return note no.' },
        { code: 'internal_use', label: 'Internal use', party: 'Used by', reference: 'Request no.' },
        { code: 'count_shortage', label: 'Stock count: shortage', party: null, reference: 'Count sheet no.' }
      ]
    }
  };

  /* Build a page address: IMS.url('productDetail', { id: 4 }) */
  IMS.url = function (route, params) {
    const base = IMS.config.routes[route];
    if (!base) throw new Error('Unknown route: ' + route);
    const query = new URLSearchParams();
    Object.entries(params || {}).forEach(function ([key, value]) {
      if (value !== undefined && value !== null && value !== '') query.set(key, value);
    });
    const text = query.toString();
    return text ? base + '?' + text : base;
  };

  IMS.unit = function (code) {
    return IMS.config.units.find((unit) => unit.code === code) || { code: code, label: code, decimals: 3 };
  };

  IMS.reason = function (type, code) {
    return IMS.config.reasons[type].find((reason) => reason.code === code) || { code: code, label: code };
  };
})((window.IMS = window.IMS || {}));
