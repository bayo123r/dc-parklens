/**
 * DC ParkLens - deterministic parking sign rule engine.
 *
 * Takes the structured rules parsed (e.g. by OCR) from a stacked set of
 * Washington DC curb signs and answers one question for a given moment
 * and driver: can I park here, and until when?
 *
 * No dependencies. Works in Node (CommonJS) and in the browser
 * (exposes `window.DCParkLensRuleEngine`).
 *
 * Rule schema - each sign on the pole becomes one rule object:
 *
 *   {
 *     type: 'no-standing' | 'no-parking' | 'street-sweeping' | 'rpp'
 *           | 'meter' | 'max-duration',
 *     days: [1,2,3,4,5] | 'Mon-Fri' | 'Mon,Wed,Fri' | 'daily',
 *           // 0 = Sunday ... 6 = Saturday. Omitted means every day.
 *     start: '07:00', end: '09:30',   // 24h local time; end <= start
 *                                     // means the window crosses midnight.
 *                                     // Omitted means all day.
 *     towAway: true,                  // tow-away zone while active.
 *     zone: '6',                      // rpp only: permit zone.
 *     maxMinutesWithoutPermit: 120,   // rpp only: grace for non-permit
 *                                     // drivers (0 = permit holders only).
 *     maxMinutes: 120,                // meter / max-duration limit.
 *     exemptPermitZone: '2',          // max-duration only: permit holders
 *                                     // of this zone are exempt.
 *     holidayExempt: true,            // rule not enforced on holidays.
 *                                     // Defaults: true for meter, rpp,
 *                                     // street-sweeping and max-duration;
 *                                     // false for no-standing/no-parking.
 *     label: 'NO STANDING 7-9:30AM MON-FRI'  // original sign text.
 *   }
 *
 * evaluate(stack, when, options)
 *   stack   - array of rules, or { rules: [...] } / { signs: [...] }
 *   when    - Date, timestamp, or ISO string (local DC time assumed)
 *   options - { permitZone, holidays: ['2027-01-01', ...],
 *               amberWithinMinutes: 60 }
 *
 * Returns { verdict: 'green'|'amber'|'red', parkableUntil, reasons[] }
 *   red   - parking is prohibited right now (parkableUntil is null).
 *   amber - you may park, but pay the meter / mind a time limit /
 *           a restriction starts within amberWithinMinutes.
 *   green - you may park with no active restriction.
 *   parkableUntil - ISO timestamp of the moment you must move by
 *           (next prohibition or duration limit), or null if red or
 *           no limit is found within the next 7 days.
 */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.DCParkLensRuleEngine = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var DAY_NAMES = { sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6 };
  var PROHIBITIONS = ['no-standing', 'no-parking', 'street-sweeping'];
  var HOLIDAY_EXEMPT_BY_DEFAULT = ['meter', 'rpp', 'street-sweeping', 'max-duration'];

  /** Normalise `days` (array, 'Mon-Fri', 'Mon,Wed', 'daily') to a Set of 0-6. */
  function parseDays(days) {
    if (!days || days === 'daily' || days === 'all') return new Set([0, 1, 2, 3, 4, 5, 6]);
    if (Array.isArray(days)) return new Set(days.map(Number));
    var out = new Set();
    String(days).toLowerCase().split(',').forEach(function (part) {
      part = part.trim();
      var range = part.split('-');
      if (range.length === 2 && range[0].trim() in DAY_NAMES && range[1].trim() in DAY_NAMES) {
        var a = DAY_NAMES[range[0].trim()], b = DAY_NAMES[range[1].trim()];
        for (var d = a; ; d = (d + 1) % 7) { out.add(d); if (d === b) break; }
      } else if (part.slice(0, 3) in DAY_NAMES) {
        out.add(DAY_NAMES[part.slice(0, 3)]);
      }
    });
    return out;
  }

  /** '07:30' -> minutes since midnight (450). */
  function parseTime(t) {
    if (t == null) return null;
    var m = /^(\d{1,2}):(\d{2})$/.exec(String(t).trim());
    if (!m) throw new Error('Bad time, expected HH:MM, got: ' + t);
    return Number(m[1]) * 60 + Number(m[2]);
  }

  /** Local YYYY-MM-DD key, for holiday lookup. */
  function dateKey(d) {
    function p(n) { return (n < 10 ? '0' : '') + n; }
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }

  function isHolidayExempt(rule, when, holidays) {
    if (!holidays.has(dateKey(when))) return false;
    if (typeof rule.holidayExempt === 'boolean') return rule.holidayExempt;
    return HOLIDAY_EXEMPT_BY_DEFAULT.indexOf(rule.type) !== -1;
  }

  /** Is the rule's day/time window active at `when`? Handles overnight windows. */
  function isActive(rule, when, holidays) {
    if (isHolidayExempt(rule, when, holidays)) return false;
    var days = parseDays(rule.days);
    var start = parseTime(rule.start), end = parseTime(rule.end);
    if (start == null || end == null) return days.has(when.getDay());
    var mins = when.getHours() * 60 + when.getMinutes();
    if (end > start) return days.has(when.getDay()) && mins >= start && mins < end;
    // Window crosses midnight, e.g. 22:00-06:00 starting on a listed day.
    var yesterday = (when.getDay() + 6) % 7;
    return (days.has(when.getDay()) && mins >= start) ||
           (days.has(yesterday) && mins < end);
  }

  function label(rule) { return rule.label || rule.type; }

  /**
   * Assess one instant. Returns { prohibited: [reasons], cautions: [reasons],
   * limits: [{ minutes, reason }] } where limits are max-stay clocks that
   * start ticking when the driver parks at this instant.
   */
  function assess(rules, when, permitZone, holidays) {
    var prohibited = [], cautions = [], limits = [];
    rules.forEach(function (rule) {
      if (!isActive(rule, when, holidays)) return;
      if (PROHIBITIONS.indexOf(rule.type) !== -1) {
        prohibited.push(label(rule) + ' is in effect' +
          (rule.towAway ? ' (tow-away zone)' : '') + '.');
      } else if (rule.type === 'rpp') {
        if (permitZone != null && String(permitZone) === String(rule.zone)) {
          cautions.push('Residential Permit Parking Zone ' + rule.zone +
            ' - your permit covers this space.');
        } else if (rule.maxMinutesWithoutPermit > 0) {
          limits.push({ minutes: rule.maxMinutesWithoutPermit,
            reason: 'RPP Zone ' + rule.zone + ': non-permit drivers limited to ' +
              rule.maxMinutesWithoutPermit + ' minutes.' });
        } else {
          prohibited.push('RPP Zone ' + rule.zone +
            ': permit holders only at this time.');
        }
      } else if (rule.type === 'meter') {
        cautions.push('Metered parking is in effect - pay the meter.');
        if (rule.maxMinutes) limits.push({ minutes: rule.maxMinutes,
          reason: 'Meter limit is ' + rule.maxMinutes + ' minutes.' });
      } else if (rule.type === 'max-duration') {
        var exempt = rule.exemptPermitZone != null && permitZone != null &&
          String(permitZone) === String(rule.exemptPermitZone);
        if (!exempt && rule.maxMinutes) limits.push({ minutes: rule.maxMinutes,
          reason: 'Maximum stay is ' + rule.maxMinutes + ' minutes.' });
      }
    });
    return { prohibited: prohibited, cautions: cautions, limits: limits };
  }

  /**
   * First minute after `when` at which parking becomes prohibited, or a
   * duration limit that started at `when` expires. Deterministic scan,
   * one minute at a time, up to 7 days out; null if nothing binds.
   */
  function parkableUntil(rules, when, permitZone, holidays, limits) {
    var earliestLimit = limits.reduce(function (min, l) {
      return Math.min(min, l.minutes);
    }, Infinity);
    for (var step = 1; step <= 7 * 24 * 60; step++) {
      if (step >= earliestLimit) return new Date(when.getTime() + earliestLimit * 60000);
      var t = new Date(when.getTime() + step * 60000);
      // A limit that only starts later (e.g. RPP grace) also binds:
      var a = assess(rules, t, permitZone, holidays);
      if (a.prohibited.length) return t;
      var laterLimit = a.limits.reduce(function (min, l) {
        return Math.min(min, step + l.minutes);
      }, Infinity);
      if (laterLimit < earliestLimit) earliestLimit = laterLimit;
    }
    return null;
  }

  function evaluate(stack, when, options) {
    options = options || {};
    var rules = Array.isArray(stack) ? stack : (stack.rules || stack.signs || []);
    var at = when instanceof Date ? when : new Date(when == null ? Date.now() : when);
    if (isNaN(at.getTime())) throw new Error('Invalid timestamp: ' + when);
    var holidays = new Set(options.holidays || []);
    var amberWithin = options.amberWithinMinutes == null ? 60 : options.amberWithinMinutes;

    var now = assess(rules, at, options.permitZone, holidays);
    if (now.prohibited.length) {
      return { verdict: 'red', parkableUntil: null, reasons: now.prohibited };
    }

    var until = parkableUntil(rules, at, options.permitZone, holidays, now.limits);
    var reasons = now.cautions.concat(now.limits.map(function (l) { return l.reason; }));
    var minutesLeft = until ? Math.round((until - at) / 60000) : Infinity;
    if (until) reasons.push('You must move by ' + until.toISOString() +
      ' (' + minutesLeft + ' minutes).');
    else reasons.push('No restriction found in the next 7 days.');

    var amber = now.cautions.some(function (r) { return /Metered/.test(r); }) ||
      now.limits.length > 0 || minutesLeft <= amberWithin;
    return {
      verdict: amber ? 'amber' : 'green',
      parkableUntil: until ? until.toISOString() : null,
      reasons: reasons
    };
  }

  return { evaluate: evaluate, parseDays: parseDays, parseTime: parseTime };
});
