/*
 * Application shell: sidebar, top bar, product lookup and account menu.
 *
 * Runs directly after the empty <aside> and <header> in each page, so the
 * navigation is there on first paint. In Django this markup moves into
 * templates/base.html and render() is deleted.
 */
(function (IMS) {
  'use strict';

  const { html, setHtml, $, config, url } = IMS;

  const NAVIGATION = [
    { items: [['dashboard', 'Dashboard']] },
    { heading: 'Catalog', items: [['products', 'Products'], ['categories', 'Categories']] },
    {
      heading: 'Stock',
      items: [['stockIn', 'Stock in'], ['stockOut', 'Stock out'], ['stockHistory', 'Stock history'], ['lowStock', 'Low stock']]
    },
    { items: [['reports', 'Reports']] }
  ];

  function render() {
    const user = IMS.auth.currentUser();
    if (!user) return;
    const current = document.body.dataset.nav;

    setHtml(
      $('#app-sidebar'),
      html`<a class="brand" href="${url('dashboard')}">
          <span class="brand-name">${config.appName}</span>
          <span class="brand-store">${config.storeName}</span>
        </a>
        <nav aria-label="Main">
          ${NAVIGATION.map(
            (group, i) => html`${group.heading ? html`<h2 class="nav-heading">${group.heading}</h2>` : ''}
              <ul class="${i > 0 && !group.heading ? 'nav-group-plain' : ''}">
                ${group.items.map(
                  ([route, label]) => html`<li>
                    <a class="nav-link" href="${url(route)}" ${current === route ? IMS.raw('aria-current="page"') : ''}>
                      ${label}${route === 'lowStock' ? html`<span class="nav-count" id="low-stock-count" hidden></span>` : ''}
                    </a>
                  </li>`
                )}
              </ul>`
          )}
        </nav>
        <p class="sidebar-note">Demonstration version. Data is kept in this browser only.</p>`
    );

    setHtml(
      $('#app-topbar'),
      html`<button type="button" class="icon-button menu-toggle" id="menu-toggle" aria-label="Open menu" aria-expanded="false" aria-controls="app-sidebar">
          ${IMS.icon('menu')}
        </button>
        <div class="picker topbar-lookup" role="search">
          ${IMS.icon('search')}
          <input type="text" id="lookup" class="input" aria-label="Find a product by name, SKU or barcode" placeholder="Find a product" autocomplete="off" />
        </div>
        <button type="button" class="account" id="account" aria-haspopup="menu">
          <span class="hide-sm">${user.name}</span><span class="show-sm">Account</span>${IMS.icon('down')}
        </button>`
    );

    $('#menu-toggle').addEventListener('click', () => toggleSidebar(true));
    $('#account').addEventListener('click', openAccountMenu);
  }

  /* Small screens: the sidebar opens over the page. */
  function toggleSidebar(open) {
    const sidebar = $('#app-sidebar');
    const toggle = $('#menu-toggle');
    sidebar.classList.toggle('is-open', open);
    $('.workspace').inert = open;
    toggle.setAttribute('aria-expanded', String(open));

    let backdrop = $('.sidebar-backdrop');
    if (open && !backdrop) {
      backdrop = document.createElement('div');
      backdrop.className = 'sidebar-backdrop';
      backdrop.addEventListener('click', () => toggleSidebar(false));
      document.body.append(backdrop);
      $('.nav-link', sidebar).focus();
    } else if (!open && backdrop) {
      backdrop.remove();
      toggle.focus();
    }
  }

  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape' && $('.sidebar-backdrop')) toggleSidebar(false);
  });

  window.matchMedia('(min-width: 961px)').addEventListener('change', function (event) {
    if (event.matches && $('.sidebar-backdrop')) toggleSidebar(false);
  });

  function openAccountMenu(event) {
    IMS.menu.open(event.currentTarget, [
      { label: 'Restore demo data', action: restoreDemo },
      { label: 'Start with an empty inventory', action: clearAll },
      { separator: true },
      { label: 'Sign out', action: () => IMS.auth.logout() }
    ]);
  }

  async function restoreDemo() {
    const agreed = await IMS.dialog.confirm({
      title: 'Restore demo data?',
      message: 'All products, categories and stock movements in this browser will be replaced with the original demonstration data.',
      confirm: 'Restore demo data',
      danger: true
    });
    if (!agreed) return;
    IMS.storage.loadDemoData();
    IMS.flash('Demo data restored.');
    location.href = url('dashboard');
  }

  async function clearAll() {
    const agreed = await IMS.dialog.confirm({
      title: 'Start with an empty inventory?',
      message: 'All products, categories and stock movements in this browser will be deleted. This cannot be undone.',
      confirm: 'Delete everything',
      danger: true
    });
    if (!agreed) return;
    IMS.storage.clear();
    IMS.flash('The inventory is now empty.');
    location.href = url('dashboard');
  }

  IMS.shell = {
    async updateCounts() {
      const badge = $('#low-stock-count');
      const count = await IMS.reports.reorderCount();
      badge.textContent = count;
      badge.hidden = count === 0;
      badge.setAttribute('aria-label', IMS.format.plural(count, 'product') + ' to reorder');
    }
  };

  render();

  document.addEventListener('DOMContentLoaded', function () {
    if (!$('#lookup')) return;
    IMS.productPicker($('#lookup'), {
      onSelect: (product) => (location.href = url('productDetail', { id: product.id }))
    });
  });
})((window.IMS = window.IMS || {}));
