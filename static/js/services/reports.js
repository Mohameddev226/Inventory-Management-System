/* Figures for the dashboard, the low stock page and the reports. */
(function (IMS) {
  'use strict';

  const { storage, rules, round, dates } = IMS;
  const { sum } = rules;

  const inRange = (from, to) => (movement) => (!from || movement.date >= from) && (!to || movement.date <= to);

  function salesTotals(movements) {
    const sales = movements.filter((movement) => movement.reason === 'sale');
    return {
      documents: new Set(sales.map((movement) => movement.document)).size,
      revenue: round.money(sum(sales, (movement) => movement.quantity * movement.unit_price)),
      cost: round.money(sum(sales, (movement) => movement.quantity * movement.unit_cost))
    };
  }

  /* Active products at or below their reorder level: out of stock first, then lowest cover. */
  function needingReorder(database) {
    const cover = (product) => (product.reorder_level > 0 ? product.quantity / product.reorder_level : 0);
    return rules
      .describeProducts(database)
      .filter((product) => product.is_active && product.stock_status !== 'in')
      .map(function (product) {
        const quantity = rules.suggestedOrder(product);
        return Object.assign(product, {
          suggested_quantity: quantity,
          suggested_cost: round.money(quantity * product.cost_price)
        });
      })
      .sort((a, b) => cover(a) - cover(b) || a.name.localeCompare(b.name));
  }

  IMS.reports = {
    async dashboard() {
      const database = storage.read();
      const products = rules.describeProducts(database);
      const active = products.filter((product) => product.is_active);
      const today = dates.today();
      const week = database.movements.filter(inRange(dates.addDays(today, -6), today));
      const deliveries = week.filter((item) => item.reason === 'purchase');

      const total = sum(products, 'cost_value');
      const categories = database.categories
        .map(function (category) {
          const own = products.filter((product) => product.category === category.id);
          const value = sum(own, 'cost_value');
          return { id: category.id, name: category.name, product_count: own.length, cost_value: value, share: total ? value / total : 0 };
        })
        .sort((a, b) => b.cost_value - a.cost_value);

      return {
        product_count: active.length,
        in_count: active.filter((product) => product.stock_status === 'in').length,
        low_count: active.filter((product) => product.stock_status === 'low').length,
        out_count: active.filter((product) => product.stock_status === 'out').length,
        cost_value: total,
        retail_value: sum(products, 'retail_value'),
        categories: categories,
        week: {
          sales: salesTotals(week),
          deliveries: new Set(deliveries.map((item) => item.document)).size,
          received_value: round.money(sum(deliveries, (item) => item.quantity * item.unit_cost)),
          losses_value: round.money(
            sum(week.filter((item) => ['damaged', 'count_shortage'].includes(item.reason)), (item) => item.quantity * item.unit_cost)
          )
        }
      };
    },

    reorderList: async () => needingReorder(storage.read()),

    reorderCount: async () => needingReorder(storage.read()).length,

    /* Current stock at cost and at selling price. */
    async valuation({ category } = {}) {
      const products = rules
        .describeProducts(storage.read())
        .filter((product) => product.quantity > 0 && (!category || product.category === Number(category)))
        .sort((a, b) => a.category_name.localeCompare(b.category_name) || a.name.localeCompare(b.name, undefined, { numeric: true }));

      const groups = [];
      products.forEach(function (product) {
        let group = groups[groups.length - 1];
        if (!group || group.id !== product.category) {
          group = { id: product.category, name: product.category_name, products: [] };
          groups.push(group);
        }
        group.products.push(product);
      });
      groups.forEach(function (group) {
        group.cost_value = sum(group.products, 'cost_value');
        group.retail_value = sum(group.products, 'retail_value');
      });
      return {
        groups: groups,
        product_count: products.length,
        cost_value: sum(products, 'cost_value'),
        retail_value: sum(products, 'retail_value')
      };
    },

    /* Opening balance + in - out = closing balance, per product, for a period. */
    async movement({ date_from, date_to, category }) {
      const database = storage.read();
      const rows = new Map(
        rules.describeProducts(database).map((product) => [
          product.id,
          { product: product, opening: 0, received: 0, issued: 0, closing: 0, moved: false }
        ])
      );
      database.movements.forEach(function (movement) {
        const row = rows.get(movement.product);
        if (movement.date > date_to) return;
        if (movement.date < date_from) {
          row.opening = round.quantity(row.opening + rules.signed(movement));
        } else {
          const side = movement.type === 'in' ? 'received' : 'issued';
          row[side] = round.quantity(row[side] + movement.quantity);
          row.moved = true;
        }
        row.closing = round.quantity(row.closing + rules.signed(movement));
      });
      return Array.from(rows.values())
        .filter((row) => row.moved && (!category || row.product.category === Number(category)))
        .sort((a, b) => a.product.name.localeCompare(b.product.name, undefined, { numeric: true }));
    },

    /* Sales by product. Cost is the unit cost on the day of the sale. */
    async sales({ date_from, date_to, category }) {
      const database = storage.read();
      const products = new Map(rules.describeProducts(database).map((product) => [product.id, product]));
      const sales = database.movements.filter(
        (movement) =>
          movement.reason === 'sale' &&
          inRange(date_from, date_to)(movement) &&
          (!category || products.get(movement.product).category === Number(category))
      );
      const rows = new Map();
      sales.forEach(function (movement) {
        const row = rows.get(movement.product) || { product: products.get(movement.product), quantity: 0, revenue: 0, cost: 0 };
        row.quantity = round.quantity(row.quantity + movement.quantity);
        row.revenue = round.money(row.revenue + movement.quantity * movement.unit_price);
        row.cost = round.money(row.cost + movement.quantity * movement.unit_cost);
        rows.set(movement.product, row);
      });
      const list = Array.from(rows.values()).sort((a, b) => b.revenue - a.revenue);
      list.forEach((row) => (row.margin = round.money(row.revenue - row.cost)));
      return {
        rows: list,
        documents: new Set(sales.map((movement) => movement.document)).size,
        revenue: sum(list, 'revenue'),
        cost: sum(list, 'cost'),
        margin: sum(list, 'margin')
      };
    },

    /* Products in stock that have not been sold or issued for a number of days. */
    async slowMoving({ days, category }) {
      const today = dates.today();
      return rules
        .describeProducts(storage.read())
        .filter((product) => product.quantity > 0 && (!category || product.category === Number(category)))
        .map(function (product) {
          const since = product.last_issued || dates.toIso(new Date(product.created_at));
          return Object.assign(product, { idle_days: dates.daysBetween(since, today) });
        })
        .filter((product) => product.idle_days >= days)
        .sort((a, b) => b.cost_value - a.cost_value);
    }
  };
})((window.IMS = window.IMS || {}));
