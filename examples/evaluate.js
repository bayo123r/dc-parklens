/**
 * DC ParkLens example: evaluate a sample sign stack.
 *
 * Usage:
 *   node examples/evaluate.js
 *   node examples/evaluate.js capitol-hill-rpp6-sweeping
 *   node examples/evaluate.js penn-quarter-meter-rush-hour 2027-01-04T08:15 6
 *
 * Arguments (all optional):
 *   1. sample id from src/sample-signs.json (default: first sample)
 *   2. local date-time to evaluate, e.g. 2027-01-04T08:15 (default: now)
 *   3. your RPP permit zone, e.g. 6 (default: no permit)
 */
'use strict';

const { evaluate } = require('../src/rule-engine');
const { samples } = require('../src/sample-signs.json');

const [sampleId, whenArg, permitZone] = process.argv.slice(2);

const sample = samples.find((s) => s.id === sampleId) || samples[0];
if (sampleId && sample.id !== sampleId) {
  console.error('Unknown sample "' + sampleId + '". Available: ' +
    samples.map((s) => s.id).join(', '));
  process.exit(1);
}

const when = whenArg ? new Date(whenArg) : new Date();
const result = evaluate(sample, when, { permitZone });

console.log(sample.name + ' (' + sample.location + ')');
console.log('Evaluated at: ' + when.toString());
console.log('Permit zone:  ' + (permitZone || '(none)'));
console.log('Verdict:      ' + result.verdict.toUpperCase());
console.log('Parkable until: ' + (result.parkableUntil || '(not parkable / no limit found)'));
result.reasons.forEach((reason) => console.log(' - ' + reason));
