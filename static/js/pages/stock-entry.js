/* Stock in and Stock out. <form data-type="in"> or "out" decides which one this is. */
(function (IMS) {
  'use strict';

  let entry;

  IMS.page({
    async start() {
      const form = IMS.$('#stock-form');
      entry = await IMS.stockForm(form, form.dataset.type);
    },
    refresh: () => entry.refresh()
  });
})((window.IMS = window.IMS || {}));
