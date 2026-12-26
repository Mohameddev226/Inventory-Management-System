/*
 * SAMPLE DATA for a fictional hardware and building supplies shop.
 *
 * Suppliers, prices and documents are invented. Nine weeks of history are built
 * backwards from today, so the dashboard and reports always have recent figures.
 * The generator uses a fixed sequence: every reset gives the same data.
 */
(function (IMS) {
  'use strict';

  const DAYS = 63;

  const CATEGORIES = [
    ['Adhesives & Sealants', 'ADH', 'Glues, silicone, fillers and tapes'],
    ['Electrical', 'ELE', 'Cable, sockets, switches and lamps'],
    ['Fasteners & Fixings', 'FAS', 'Screws, bolts, anchors and nails'],
    ['Hand Tools', 'HND', 'Hammers, screwdrivers, saws and measuring tools'],
    ['Paint & Decorating', 'PNT', 'Paint, brushes, rollers and preparation'],
    ['Plumbing', 'PLB', 'Pipe, fittings, valves and traps'],
    ['Power Tool Accessories', 'PTA', 'Drill bits, blades and discs'],
    ['Safety & Workwear', 'SAF', 'Gloves, eye and ear protection, workwear']
  ];

  const HALDEN = 'Halden Fixings';
  const NORTHGATE = 'Northgate Trade Supply';
  const BRIGHTLINE = 'Brightline Electrical';
  const CARROW = 'Carrow Plumbing Merchants';
  const TAMAR = 'Tamar Paints';

  /* category, name, unit, cost, price, on hand today, reorder level, order quantity, sold per week, supplier, location */
  const PRODUCTS = [
    ['FAS', 'Wood screw 4.0 × 40 mm, box of 200', 'box', 3.1, 5.95, 64, 25, 60, 14, HALDEN, 'A1-02'],
    ['FAS', 'Wood screw 5.0 × 70 mm, box of 100', 'box', 3.65, 6.95, 18, 20, 60, 9, HALDEN, 'A1-03'],
    ['FAS', 'Drywall screw 3.5 × 35 mm, box of 500', 'box', 5.2, 9.5, 41, 15, 40, 8, HALDEN, 'A1-05'],
    ['FAS', 'Nylon wall plug 8 mm, pack of 100', 'pack', 1.45, 3.25, 87, 30, 100, 16, HALDEN, 'A2-01'],
    ['FAS', 'Hex bolt M10 × 60 zinc plated', 'pcs', 0.38, 0.85, 310, 100, 300, 45, HALDEN, 'A2-04'],
    ['FAS', 'Expansion anchor M8 × 75', 'pcs', 0.62, 1.4, 0, 60, 200, 28, HALDEN, 'A2-06'],
    ['FAS', 'Round wire nails 75 mm', 'kg', 2.1, 3.9, 22.5, 10, 25, 4, HALDEN, 'A3-01'],
    ['HND', 'Claw hammer 16 oz, fiberglass handle', 'pcs', 8.9, 16.5, 14, 6, 12, 2, NORTHGATE, 'B1-01'],
    ['HND', 'Screwdriver set, 6 piece', 'pcs', 9.75, 18.95, 11, 5, 10, 2, NORTHGATE, 'B1-03'],
    ['HND', 'Adjustable wrench 250 mm', 'pcs', 7.4, 13.95, 4, 5, 10, 2, NORTHGATE, 'B1-06'],
    ['HND', 'Measuring tape 5 m', 'pcs', 3.2, 7.5, 33, 12, 36, 6, NORTHGATE, 'B2-01'],
    ['HND', 'Spirit level 600 mm', 'pcs', 9.1, 17.95, 9, 4, 8, 1, NORTHGATE, 'B2-03'],
    ['HND', 'Hand saw 550 mm, 8 TPI', 'pcs', 6.85, 12.95, 16, 6, 12, 2, NORTHGATE, 'B2-05'],
    ['HND', 'Bolt cutter 600 mm', 'pcs', 21.5, 38.95, 5, 2, 4, 0, NORTHGATE, 'B3-02'],
    ['PTA', 'Masonry drill bit SDS-plus 8 × 160 mm', 'pcs', 1.95, 4.5, 38, 15, 50, 8, NORTHGATE, 'B4-01'],
    ['PTA', 'HSS drill bit set, 13 piece', 'pcs', 7.8, 14.95, 12, 5, 10, 2, NORTHGATE, 'B4-02'],
    ['PTA', 'Metal cutting disc 115 × 1.0 mm', 'pcs', 0.72, 1.75, 45, 50, 200, 32, NORTHGATE, 'B4-04'],
    ['PTA', 'Circular saw blade 190 mm, 40 T', 'pcs', 11.2, 21.5, 7, 3, 6, 1, NORTHGATE, 'B4-06'],
    ['PTA', 'Sanding sheet 230 × 280 mm, 120 grit', 'pcs', 0.28, 0.75, 180, 80, 250, 30, TAMAR, 'B5-01'],
    ['ELE', 'Twin and earth cable 2.5 mm²', 'm', 0.86, 1.65, 212.5, 100, 200, 38, BRIGHTLINE, 'C1-01'],
    ['ELE', 'Twin and earth cable 1.5 mm²', 'm', 0.54, 1.1, 68, 100, 200, 42, BRIGHTLINE, 'C1-02'],
    ['ELE', 'Double socket outlet 13 A, white', 'pcs', 2.35, 4.95, 46, 20, 50, 9, BRIGHTLINE, 'C1-05'],
    ['ELE', 'Light switch 1 gang 2 way', 'pcs', 1.15, 2.75, 52, 20, 50, 8, BRIGHTLINE, 'C1-06'],
    ['ELE', 'LED lamp E27 9 W warm white', 'pcs', 1.3, 3.25, 0, 40, 100, 22, BRIGHTLINE, 'C2-01'],
    ['ELE', 'Insulating tape 19 mm × 20 m, black', 'roll', 0.48, 1.25, 74, 30, 100, 12, BRIGHTLINE, 'C2-04'],
    ['ELE', 'Extension lead 4 way, 5 m', 'pcs', 6.9, 13.5, 13, 6, 12, 2, BRIGHTLINE, 'C2-06'],
    ['PLB', 'PVC pressure pipe 20 mm × 3 m', 'pcs', 2.05, 4.25, 58, 25, 60, 10, CARROW, 'D1-01'],
    ['PLB', 'PVC elbow 20 mm, 90°', 'pcs', 0.22, 0.6, 165, 60, 200, 26, CARROW, 'D1-03'],
    ['PLB', 'Brass ball valve ½ in', 'pcs', 3.85, 7.95, 8, 10, 24, 4, CARROW, 'D2-01'],
    ['PLB', 'PTFE thread seal tape 12 m', 'roll', 0.25, 0.8, 120, 40, 100, 15, CARROW, 'D2-02'],
    ['PLB', 'Bottle trap 1¼ in, white', 'pcs', 3.4, 7.25, 19, 8, 20, 3, CARROW, 'D2-05'],
    ['PLB', 'Flexible tap connector ½ in × 300 mm', 'pcs', 1.9, 4.5, 27, 12, 30, 5, CARROW, 'D2-06'],
    ['PLB', 'Cistern fill valve, bottom entry', 'pcs', 5.6, 11.5, 6, 3, 6, 0, CARROW, 'D3-01'],
    ['PNT', 'Interior emulsion, brilliant white, 10 L', 'pcs', 18.4, 32.95, 21, 8, 16, 4, TAMAR, 'E1-01'],
    ['PNT', 'Exterior masonry paint, white, 10 L', 'pcs', 24.5, 43.95, 3, 5, 10, 2, TAMAR, 'E1-02'],
    ['PNT', 'Wood varnish, clear satin, 750 ml', 'pcs', 6.3, 12.5, 15, 6, 12, 2, TAMAR, 'E1-04'],
    ['PNT', 'Paint roller kit 230 mm', 'pcs', 3.95, 8.5, 24, 10, 24, 4, TAMAR, 'E2-01'],
    ['PNT', 'Paint brush 50 mm, synthetic', 'pcs', 1.35, 3.5, 49, 20, 48, 9, TAMAR, 'E2-02'],
    ['PNT', 'White spirit', 'L', 1.6, 3.4, 36.5, 15, 40, 6, TAMAR, 'E3-01'],
    ['ADH', 'Silicone sealant, clear, 300 ml', 'pcs', 2.2, 4.95, 57, 24, 48, 10, TAMAR, 'F1-01'],
    ['ADH', 'PVA wood glue 750 ml', 'pcs', 2.85, 5.95, 23, 10, 24, 3, TAMAR, 'F1-03'],
    ['ADH', 'Expanding foam 750 ml', 'pcs', 3.7, 7.95, 9, 12, 24, 5, TAMAR, 'F1-04'],
    ['ADH', 'Two-part epoxy 25 ml', 'pcs', 2.4, 5.75, 18, 6, 12, 0, NORTHGATE, 'F1-06'],
    ['SAF', 'Work gloves, nitrile coated, size L', 'pair', 1.1, 2.95, 62, 30, 72, 12, NORTHGATE, 'G1-01'],
    ['SAF', 'Safety glasses, clear', 'pcs', 1.65, 4.25, 28, 12, 24, 4, NORTHGATE, 'G1-02'],
    ['SAF', 'Dust mask FFP2, box of 20', 'box', 7.9, 15.95, 10, 6, 12, 2, NORTHGATE, 'G1-04'],
    ['SAF', 'Ear defenders SNR 27 dB', 'pcs', 5.4, 11.95, 8, 4, 8, 1, NORTHGATE, 'G1-05']
  ];

  const DISCONTINUED = ['Cistern fill valve, bottom entry'];

  const TRADE_CUSTOMERS = ['Ridgeway Builders', 'Oakfield Property Care', 'Marlow Joinery', 'Eastgate School'];

  const DELIVERY_PREFIX = {
    [HALDEN]: 'HF-',
    [NORTHGATE]: 'NTS/',
    [BRIGHTLINE]: 'BL',
    [CARROW]: 'CPM-',
    [TAMAR]: 'TP-'
  };

  /* Repeatable pseudo-random numbers from 0 up to 1 (mulberry32). */
  function sequence(seed) {
    return function () {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* EAN-13 starting with 2: the range kept for a shop's own internal codes. */
  function internalBarcode(number) {
    const digits = '20' + String(number).padStart(10, '0');
    const total = digits.split('').reduce((sum, digit, i) => sum + Number(digit) * (i % 2 ? 3 : 1), 0);
    return digits + ((10 - (total % 10)) % 10);
  }

  IMS.createSampleData = function (database) {
    const random = sequence(20417);
    const pick = (list) => list[Math.floor(random() * list.length)];
    const { dates, round } = IMS;
    const today = dates.today();
    const firstDay = dates.addDays(today, -DAYS);

    /* A time of day on a date, never later than now. */
    const at = function (date, hour) {
      const time = dates.parse(date);
      time.setMinutes(hour * 60 + Math.floor(random() * 50));
      return new Date(Math.min(time.getTime(), Date.now() - 60000)).toISOString();
    };

    CATEGORIES.forEach(function ([name, code, description], i) {
      database.categories.push({ id: i + 1, name: name, code: code, description: description });
    });
    const categoryId = (code) => CATEGORIES.findIndex((category) => category[1] === code) + 1;

    const numbers = {};
    const items = PRODUCTS.map(function (row, i) {
      const [code, name, unit, cost, price, onHand, level, order, weekly, supplier, location] = row;
      numbers[code] = (numbers[code] || 1000) + 1;
      return {
        weekly: weekly,
        onHand: onHand,
        product: {
          id: i + 1,
          name: name,
          sku: code + '-' + numbers[code],
          barcode: internalBarcode(4100 + i * 7),
          supplier: supplier,
          location: location,
          notes: '',
          category: categoryId(code),
          unit: unit,
          cost_price: cost,
          selling_price: price,
          reorder_level: level,
          reorder_quantity: order,
          is_active: !DISCONTINUED.includes(name),
          created_at: at(firstDay, 9),
          updated_at: at(firstDay, 9)
        }
      };
    });
    database.products = items.map((item) => item.product);

    const documents = [];
    const selling = items.filter((item) => item.weekly > 0);

    /* Sales: two to four receipts on each trading day. */
    for (let day = 1; day <= DAYS; day += 1) {
      const date = dates.addDays(firstDay, day);
      if (dates.parse(date).getDay() === 0) continue;
      const receipts = 2 + Math.floor(random() * 3);
      for (let n = 0; n < receipts; n += 1) {
        const trade = random() < 0.3;
        const chosen = new Set();
        const wanted = trade ? 3 + Math.floor(random() * 3) : 1 + Math.floor(random() * 2);
        while (chosen.size < wanted) chosen.add(pick(selling));
        documents.push({
          type: 'out',
          reason: 'sale',
          date: date,
          created_at: at(date, 9 + n * 2),
          created_by: random() < 0.75 ? 'Stock Clerk' : 'Store Manager',
          party: trade ? pick(TRADE_CUSTOMERS) : '',
          lines: Array.from(chosen).map((item) => ({
            item: item,
            quantity: Math.max(1, Math.round(item.weekly * (trade ? 0.5 + random() * 0.7 : 0.1 + random() * 0.4)))
          }))
        });
      }
    }

    /* Occasional entries that are not sales. */
    [
      ['out', 'damaged', -47, 'Interior emulsion, brilliant white, 10 L', 1, 'Tin dented in storage, leaking'],
      ['out', 'internal_use', -33, 'Work gloves, nitrile coated, size L', 4, 'Issued to yard staff'],
      ['out', 'count_shortage', -20, 'Metal cutting disc 115 × 1.0 mm', 6, 'Quarterly count'],
      ['in', 'count_surplus', -20, 'PVC elbow 20 mm, 90°', 5, 'Quarterly count'],
      ['in', 'customer_return', -11, 'Double socket outlet 13 A, white', 2, 'Unopened, ordered too many'],
      ['out', 'supplier_return', -8, 'Safety glasses, clear', 3, 'Scratched on arrival'],
      ['out', 'damaged', -3, 'Expanding foam 750 ml', 2, 'Past use-by date']
    ].forEach(function ([type, reason, offset, name, quantity, note]) {
      const item = items.find((entry) => entry.product.name === name);
      const date = dates.addDays(today, offset);
      documents.push({
        type: type,
        reason: reason,
        date: date,
        created_at: at(date, 17),
        created_by: 'Store Manager',
        party: reason === 'supplier_return' ? item.product.supplier : '',
        note: note,
        lines: [{ item: item, quantity: quantity }]
      });
    });

    /*
     * Deliveries: each supplier calls every two weeks. Working backwards from
     * today's quantity, a delivery is limited so that stock before it arrived
     * could not have been negative.
     */
    const issuedAfter = (item, date) =>
      documents.reduce(function (total, entry) {
        if (entry.date < date) return total;
        const line = entry.lines.find((candidate) => candidate.item === item);
        return line ? total + (entry.type === 'out' ? line.quantity : -line.quantity) : total;
      }, 0);

    Object.keys(DELIVERY_PREFIX).forEach(function (supplier, index) {
      for (let offset = -(2 + index * 2); offset > -DAYS + 5; offset -= 14) {
        let date = dates.addDays(today, offset);
        if (dates.parse(date).getDay() === 0) date = dates.addDays(date, -1);
        const lines = [];
        items
          .filter((item) => item.product.supplier === supplier && item.weekly > 0)
          .forEach(function (item) {
            const spare = item.onHand + issuedAfter(item, date) - item.product.reorder_level * 0.3;
            const whole = item.product.reorder_quantity;
            const quantity = spare >= whole ? whole : spare >= whole / 2 ? Math.floor(whole / 2) : 0;
            if (quantity > 0 && random() < 0.7) lines.push({ item: item, quantity: quantity });
          });
        if (!lines.length) continue;
        documents.push({
          type: 'in',
          reason: 'purchase',
          date: date,
          created_at: at(date, 8),
          created_by: 'Store Manager',
          party: supplier,
          reference: DELIVERY_PREFIX[supplier] + (20000 + Math.floor(random() * 9000)),
          lines: lines
        });
      }
    });

    /* Opening stock is whatever makes the history add up to today's quantity. */
    items.forEach(function (item) {
      documents.push({
        type: 'in',
        reason: 'opening',
        date: firstDay,
        created_at: item.product.created_at,
        created_by: 'Store Manager',
        lines: [{ item: item, quantity: round.quantity(item.onHand + issuedAfter(item, firstDay)) }]
      });
    });

    documents
      .sort((a, b) => (a.date === b.date ? a.created_at.localeCompare(b.created_at) : a.date < b.date ? -1 : 1))
      .forEach(function (entry) {
        const lines = entry.lines.filter((line) => line.quantity > 0);
        if (!lines.length) return;
        const kind = entry.reason === 'opening' ? 'opening' : entry.type;
        const prefix = { opening: 'OPN-', in: 'IN-', out: 'OUT-' }[kind];
        const number = String((database.sequences[kind] += 1)).padStart(5, '0');
        lines.forEach(function ({ item, quantity }) {
          database.movements.push({
            id: (database.sequences.movement += 1),
            document: prefix + number,
            type: entry.type,
            product: item.product.id,
            quantity: quantity,
            unit_cost: item.product.cost_price,
            unit_price: entry.reason === 'sale' ? item.product.selling_price : null,
            reason: entry.reason,
            party: entry.party || '',
            reference: entry.reference || '',
            note: entry.note || '',
            date: entry.date,
            created_at: entry.created_at,
            created_by: entry.created_by
          });
        });
      });

    database.sequences.category = CATEGORIES.length;
    database.sequences.product = PRODUCTS.length;
    return database;
  };
})((window.IMS = window.IMS || {}));
