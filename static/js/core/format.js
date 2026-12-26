/*
 * Number, money and date formatting, plus the rounding rules used everywhere.
 * Calendar dates are plain 'YYYY-MM-DD' strings in the user's own time zone.
 */
(function (IMS) {
  'use strict';

  const { locale, currency } = IMS.config;

  const moneyFormat = new Intl.NumberFormat(locale, { style: 'currency', currency: currency });
  const dateFormat = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', year: 'numeric' });
  const timeFormat = new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit' });

  function round(value, places) {
    const factor = Math.pow(10, places);
    return Math.round((value + Number.EPSILON * Math.sign(value)) * factor) / factor;
  }

  function parseDate(text) {
    const [year, month, day] = text.split('-').map(Number);
    return new Date(year, month - 1, day);
  }

  function isoDate(date) {
    const pad = (n) => String(n).padStart(2, '0');
    return date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate());
  }

  IMS.round = {
    money: (value) => round(value, 2),
    quantity: (value) => round(value, 3)
  };

  IMS.dates = {
    today: () => isoDate(new Date()),
    toIso: isoDate,
    parse: parseDate,
    addDays(text, days) {
      const date = parseDate(text);
      date.setDate(date.getDate() + days);
      return isoDate(date);
    },
    daysBetween: (from, to) => Math.round((parseDate(to) - parseDate(from)) / 86400000),
    startOfMonth: (text) => text.slice(0, 8) + '01',
    isValid(text) {
      return /^\d{4}-\d{2}-\d{2}$/.test(text || '') && isoDate(parseDate(text)) === text;
    }
  };

  IMS.format = {
    money: (value) => moneyFormat.format(value),
    number: (value, places) =>
      new Intl.NumberFormat(locale, { maximumFractionDigits: places === undefined ? 3 : places }).format(value),
    percent: (value) =>
      new Intl.NumberFormat(locale, { style: 'percent', minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(value),
    quantity: (value, unit) => IMS.format.number(value) + ' ' + unit,
    date: (text) => (text ? dateFormat.format(parseDate(text)) : ''),
    time: (timestamp) => timeFormat.format(new Date(timestamp)),
    plural: (count, one, many) => IMS.format.number(count) + ' ' + (count === 1 ? one : many || one + 's')
  };

  /* Reads what a person typed. Returns null when empty and NaN when not a number. */
  IMS.parseNumber = function (text) {
    const value = String(text === null || text === undefined ? '' : text).trim();
    if (value === '') return null;
    return /^-?(\d+(\.\d*)?|\.\d+)$/.test(value) ? Number(value) : NaN;
  };

  IMS.decimalsIn = (value) => (String(value).split('.')[1] || '').length;
})((window.IMS = window.IMS || {}));
