# Adding a Django backend

For the developer who connects this frontend to Django. Nothing here exists yet; it describes how the current code is meant to be connected.

## What changes and what stays

| Part | With Django |
| --- | --- |
| `static/` | Stays. It is already a Django static folder. |
| `*.html` | Move to `templates/`. The shared head, sidebar and top bar become `base.html`. |
| `js/pages/`, most of `js/components/` | Stay. |
| `js/services/categories.js`, `products.js`, `stock.js`, `reports.js` | Keep every function name; replace the bodies with calls to the API. |
| `js/services/rules.js` | The rules move to Python. Keep `ValidationError` and `sum`, which the pages use. |
| `js/services/auth.js` | Replaced by Django's own accounts, login and sign-up. |
| `js/core/storage.js` | Deleted. |

Every service function already returns a promise, field names already use Django's `snake_case`, and list functions already return `{ count, results }`. That is why the pages do not need to change.

## 1. Models

```python
from django.conf import settings
from django.db import models


class Category(models.Model):
    name = models.CharField(max_length=60, unique=True)
    code = models.CharField(max_length=5, unique=True)
    description = models.CharField(max_length=200, blank=True)


class Product(models.Model):
    category = models.ForeignKey(Category, on_delete=models.PROTECT)
    name = models.CharField(max_length=120)
    sku = models.CharField(max_length=30, unique=True)
    barcode = models.CharField(max_length=14, unique=True, null=True, blank=True)
    unit = models.CharField(max_length=10)
    cost_price = models.DecimalField(max_digits=12, decimal_places=2)
    selling_price = models.DecimalField(max_digits=12, decimal_places=2)
    reorder_level = models.DecimalField(max_digits=12, decimal_places=3, default=0)
    reorder_quantity = models.DecimalField(max_digits=12, decimal_places=3, default=0)
    supplier = models.CharField(max_length=80, blank=True)
    location = models.CharField(max_length=30, blank=True)
    notes = models.CharField(max_length=500, blank=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)


class StockMovement(models.Model):
    class Type(models.TextChoices):
        IN = "in"
        OUT = "out"

    document = models.CharField(max_length=12, db_index=True)
    type = models.CharField(max_length=3, choices=Type.choices)
    product = models.ForeignKey(Product, on_delete=models.PROTECT)
    quantity = models.DecimalField(max_digits=12, decimal_places=3)
    unit_cost = models.DecimalField(max_digits=12, decimal_places=2)
    unit_price = models.DecimalField(max_digits=12, decimal_places=2, null=True)
    reason = models.CharField(max_length=20)
    party = models.CharField(max_length=80, blank=True)
    reference = models.CharField(max_length=40, blank=True)
    note = models.CharField(max_length=200, blank=True)
    date = models.DateField(db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT)
```

An empty barcode has to be saved as `NULL`, because two empty strings would break the unique rule. The pages expect a string, so the serializer should return `""` for `NULL`, and `created_by` as the person's name (`get_full_name()`).

## 2. API

| Service function | Suggested endpoint |
| --- | --- |
| `categories.list` / `create` | `GET` / `POST /api/categories/` |
| `categories.update` | `PATCH /api/categories/<id>/` |
| `categories.remove(id, moveTo)` | `DELETE /api/categories/<id>/?move_to=<id>` |
| `products.list(filters)` | `GET /api/products/` |
| `products.lookup(term, options)` | `GET /api/products/lookup/?q=` |
| `products.get` / `update` / `remove` | `GET` / `PATCH` / `DELETE /api/products/<id>/` |
| `products.create` | `POST /api/products/` |
| `products.setActive` | `PATCH /api/products/<id>/` |
| `products.suppliers`, `products.suggestSku` | `GET /api/products/suppliers/`, `GET /api/products/next-sku/` |
| `stock.receive`, `stock.issue` | `POST /api/stock/in/`, `POST /api/stock/out/` |
| `stock.available(product, date)` | `GET /api/stock/available/` |
| `stock.history(filters)` | `GET /api/stock/movements/` |
| `stock.document`, `stock.recentDocuments` | `GET /api/stock/documents/<number>/`, `GET /api/stock/documents/` |
| `reports.*` | `GET /api/reports/<name>/` |

The object each function returns today is the contract for its endpoint. Read the function to see the exact fields.

With Django REST framework, set `COERCE_DECIMAL_TO_STRING = False`. The pages expect numbers, and the framework sends decimals as strings by default.

A small helper replaces `core/storage.js`:

```js
(function (IMS) {
  'use strict';

  const csrfToken = () => (document.cookie.match(/(?:^|; )csrftoken=([^;]+)/) || [])[1];

  IMS.api = async function (method, path, body) {
    const response = await fetch('/api/' + path, {
      method: method,
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', 'X-CSRFToken': csrfToken() },
      body: body === undefined ? undefined : JSON.stringify(body)
    });
    if (response.status === 204) return null;
    const data = await response.json();
    if (response.status === 400) throw new IMS.ValidationError(data.fields, data.lines);
    if (!response.ok) throw new Error('Request failed: ' + response.status);
    return data;
  };
})((window.IMS = window.IMS || {}));
```

A service function then becomes one line:

```js
create: (input) => IMS.api('POST', 'products/', input),
```

### Validation errors

The forms show whatever is in `ValidationError`. For the helper above, answer with status 400 and this shape:

```json
{
  "fields": { "sku": "Another product already uses this SKU." },
  "lines": { "14": { "quantity": "Only 3 pcs available." } }
}
```

`fields` uses the form's input names, with `non_field_errors` for the form as a whole. `lines` is used by stock documents, keyed by product id. Each message is one string; REST framework sends lists by default, so convert them in an exception handler.

## 3. Rules the server must enforce

Browser checks are only a convenience. Repeat all of these in Python:

- Record a stock document in one `transaction.atomic()` block, and lock its products with `select_for_update()`. Otherwise two sales at the same moment can both take the last item.
- Refuse a stock out above the quantity available on its date and on every later date. See `availableOn` in `rules.js`.
- Refuse dates in the future, repeated products in a document, and quantities with more decimals than the unit allows.
- Do not offer an endpoint that edits or deletes a movement.
- Take `created_by` from `request.user`, never from the request body.

## 4. Templates and login

1. Move the markup built by `render()` in `components/shell.js` into `base.html`, and delete `render()`. The rest of that file handles the menu button and the account menu.
2. Replace `static/...` with `{% static %}` and page addresses with `{% url %}`. In JavaScript, page addresses are only in `config.routes`.
3. Use `django.contrib.auth` for login and logout, and `@login_required` or `LoginRequiredMixin` on every page and endpoint. Handle `signup.html` with a form based on `BaseUserCreationForm` that saves the email address, in lower case, as the username, so that signing in works as it does now. Django then checks and hashes the passwords. Decide first who may register: with an open sign-up page, anyone who finds the address can see the stock.
4. Remove the note about accounts from `signup.html`, and `data-auth="required"` from each `<html>` tag.
5. Replace `services/auth.js` with a version whose `currentUser()` returns the user printed by the template and whose `guard()` does nothing. Accounts made in the browser cannot be moved over; people sign up again. Remove `hasAccount()` and the message in `pages/login.js` that uses it: a server must answer a wrong email and a wrong password in the same way, or strangers can find out who has an account.
6. Remove what depended on local storage: the "Start with an empty inventory" entry in the account menu (`shell.js`), and the storage message and the `storage` listener in `core/app.js`.

## 5. Hosting

Netlify serves static files only and cannot run Django. Once the backend exists, host Django elsewhere and let it serve these pages. That keeps the pages and the API on one address, which the session cookie and CSRF protection rely on.
