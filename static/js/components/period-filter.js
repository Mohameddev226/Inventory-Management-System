/*
 * Period selection shared by Stock history and Reports: a list of ready-made
 * periods plus two date inputs. Changing a date switches the list to "Custom".
 */
(function (IMS) {
  'use strict';

  const { dates } = IMS;

  const PERIODS = {
    today: ['Today', (today) => [today, today]],
    week: ['Last 7 days', (today) => [dates.addDays(today, -6), today]],
    month: ['This month', (today) => [dates.startOfMonth(today), today]],
    days30: ['Last 30 days', (today) => [dates.addDays(today, -29), today]],
    all: ['All dates', () => ['', '']],
    custom: ['Custom dates', null]
  };

  /* form needs fields named period, date_from and date_to. */
  IMS.periodFilter = function (form, { initial, exclude = [] }) {
    const { period, date_from: from, date_to: to } = form.elements;
    const query = IMS.query.get();

    IMS.setHtml(
      period,
      IMS.options(
        Object.entries(PERIODS)
          .filter(([key]) => !exclude.includes(key))
          .map(([key, [label]]) => ({ value: key, label: label }))
      )
    );
    from.max = to.max = dates.today();

    function apply(key) {
      period.value = key;
      if (PERIODS[key][1]) [from.value, to.value] = PERIODS[key][1](dates.today());
    }

    if (dates.isValid(query.date_from) || dates.isValid(query.date_to)) {
      period.value = 'custom';
      from.value = query.date_from || '';
      to.value = query.date_to || '';
    } else {
      apply(PERIODS[query.period] && query.period !== 'custom' && !exclude.includes(query.period) ? query.period : initial);
    }

    period.addEventListener('change', () => apply(period.value));
    [from, to].forEach((input) => input.addEventListener('change', () => (period.value = 'custom')));

    return {
      reset: () => apply(initial),
      /* For the address bar: the period name, or the dates when custom. */
      state: () =>
        period.value === 'custom'
          ? { date_from: from.value, date_to: to.value }
          : { period: period.value === initial ? '' : period.value },
      range: () => ({ date_from: from.value, date_to: to.value }),
      label() {
        if (!from.value && !to.value) return 'All dates';
        if (from.value === to.value) return IMS.format.date(from.value);
        if (!from.value) return 'Up to ' + IMS.format.date(to.value);
        return IMS.format.date(from.value) + ' to ' + IMS.format.date(to.value || dates.today());
      }
    };
  };
})((window.IMS = window.IMS || {}));
