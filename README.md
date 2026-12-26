# InventoryMS

An inventory management interface for a single shop: products, categories, stock in, stock out, stock history, reordering and reports.

It is built with plain HTML, CSS and JavaScript. There is no framework, no build step and no server. The code is organized so that a Django backend can be added later.

## What this version is, and is not

This is a **frontend demonstration**.

- **Data stays in one browser.** Everything is saved in that browser's `localStorage`. Another computer, another browser or a private window sees different data. Clearing the browser's site data deletes it.
- **It is not multi-user.** Two people cannot work on the same stock.
- **Signing in is not security.** Sign in and Sign up both run in the browser. A new account exists only in the browser where it was created, and anyone using that browser can read or change the data with its developer tools. Passwords are stored as salted hashes, not as readable text, but only a server can really protect an account.
- **Do not use it for real business records** until it has a backend with a database, real accounts and backups.

## Accounts

**Sign up** creates an account from a name, an email address and a password, then opens the sign-in page. The dashboard opens only after signing in with that email address and password, in the same browser. There is no way to recover a forgotten password in this version.

There are no built-in accounts, so the first step in a new browser is always **Sign up**.

All accounts belong to the same shop: they see the same stock and can do the same things. The name of the person is recorded on each stock movement.

The inventory starts empty. Add categories first, then products, then record deliveries and sales. **Start with an empty inventory** in the account menu, top right, deletes everything recorded in that browser.

## Pages

| Page | File | Purpose |
| --- | --- | --- |
| Login | `index.html` | Sign in with an email address and password |
| Sign Up | `signup.html` | Create an account in this browser |
| Dashboard | `dashboard.html` | What needs attention, latest movements, last 7 days |
| Products | `products.html` | Search, filter, sort and export the product list |
| Add/Edit Product | `product-form.html` | Add a product, or edit one with `?id=` |
| Product Details | `product-detail.html` | Stock, prices and movements of one product |
| Categories | `categories.html` | Add, edit and delete categories |
| Stock In | `stock-in.html` | Record deliveries, customer returns and count surpluses |
| Stock Out | `stock-out.html` | Record sales, damage, supplier returns and count shortages |
| Stock History | `stock-history.html` | Every movement with its running balance |
| Low Stock | `low-stock.html` | What to order, grouped by supplier |
| Reports | `reports.html` | Valuation, movement, sales and margin, slow-moving stock |

`404.html` is shown for unknown addresses.

## How stock is calculated

- **On hand** is the sum of a product's stock movements. It is never typed in or stored separately, so it always agrees with the history.
- **Low** means on hand is at or below the reorder level. **Out of stock** means it is zero.
- **Stock out** cannot exceed what was available on the chosen date, or on any later date already recorded.
- **Movements cannot be edited or deleted.** Correct a mistake by recording a count surplus or shortage.
- **A product with stock history cannot be deleted**, only discontinued.

## Run it on your computer

Open `index.html` in a current version of Chrome, Edge, Firefox or Safari.

To use a local web server instead, as Netlify does, run this in the project folder (it needs [Node.js](https://nodejs.org)):

```bash
npx http-server -c-1
```

Then open <http://localhost:8080>. This address has its own `localStorage`, separate from the file you opened directly.

## Put it on GitHub

1. Sign in to GitHub and create a repository at <https://github.com/new>. Leave it empty: no README, no `.gitignore`, no license.
2. Open a terminal in the project folder and run the commands below, with your own GitHub username and repository name.

```bash
git init
git add .
git commit -m "Add inventory management frontend"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/YOUR-REPOSITORY.git
git push -u origin main
```

If Git asks who you are, run these once and then repeat the commit:

```bash
git config --global user.name "Your Name"
git config --global user.email "you@example.com"
```

To publish later changes:

```bash
git add .
git commit -m "Describe the change"
git push
```

## Publish it on Netlify

1. Sign in at <https://app.netlify.com>.
2. Choose to add a new project and import an existing one from Git.
3. Choose GitHub, allow access, and select the repository.
4. Leave the build command empty. The publish directory is `.`, which `netlify.toml` already sets.
5. Deploy.

Netlify gives the site an address ending in `.netlify.app` and publishes again after every push to `main`.

A published site is public. Anyone who opens it can sign up, and each person works on a separate copy of the data in their own browser.

## Publish it on GitHub Pages

This is an alternative to Netlify. On a free GitHub account the repository has to be public.

1. In the repository, open **Settings**, then **Pages**.
2. Under **Source**, choose **Deploy from a branch**.
3. Choose `main` and `/ (root)`, then save.

The site appears at `https://YOUR-USERNAME.github.io/YOUR-REPOSITORY/` and is published again after every push. Keep the empty `.nojekyll` file: without it GitHub tries to process the files and the build fails. If you rename the repository, change its name in `404.html` and `netlify.toml` too.

The security headers in `netlify.toml` apply on Netlify only.

## Project structure

```text
index.html, dashboard.html, ...   One file per page
404.html                          Unknown addresses
netlify.toml                      Publish folder and security headers
docs/DJANGO_INTEGRATION.md        How to add the backend
static/
  css/
    base.css                      Colors, sizes, font, element defaults
    layout.css                    Sidebar, top bar, page header
    components.css                Buttons, forms, tables, dialogs, menus
    pages.css                     Layouts used by a single page
    print.css                     Printed version
  js/
    core/                         Configuration, safe HTML, formatting, storage, start-up
    services/                     Business logic, the only layer that knows where data lives
    components/                   Parts shared by several pages
    pages/                        One script per page
  fonts/                          Source Sans 3 and its license
  img/                            Browser tab icon, and the picture on the sign-in pages
```

## Change the basics

These are all in `static/js/core/config.js`:

- shop name, currency and number format
- units, and how many decimal places each allows
- reasons for stock in and stock out
- products per page

Colors and sizes are at the top of `static/css/base.css`.

## Font license

Source Sans 3 is licensed under the SIL Open Font License 1.1. The license is in `static/fonts/LICENSE.txt`.
