# DC ParkLens

DC ParkLens — scan stacked Washington DC parking signs and get a clear green/amber/red verdict, parking timers, free-spot probability, and pricing comparison.

## What the app does

- **Sign OCR scanning + rule engine:** Point your phone at a stacked set of Washington DC parking signs. DC ParkLens reads the signs with OCR and runs them through a parking rule engine to give a clear green / amber / red verdict on whether you can park there now, and for how long.
- **Active session timer + citations shield:** Once you park, start an active parking session timer that counts down to when your spot becomes restricted or expires, with alerts designed to help you move before you get a citation.
- **Crowdsourced temporary restrictions:** Drivers can report temporary restrictions they spot — such as emergency no-parking zones or event closures — so other drivers see them before they park.
- **Predictive free-spot probability:** Estimates how likely you are to find a free legal spot near your destination at a given time, so you can decide whether to circle the block or head straight to a garage.
- **Destination pricing comparison:** Compares nearby parking options and prices around your destination, so you can weigh street parking against garages and lots.

## The problem

Washington DC curb parking is governed by stacked signs that layer multiple rules on a single pole: Residential Permit Parking (RPP) zones, street sweeping schedules, rush-hour restrictions, metered parking hours and limits, and DDOT emergency permits for temporary no-parking. Reading every sign, working out which rules apply to your vehicle, and checking them against the current day and time is error-prone — and getting it wrong means citations, and sometimes towing. DC ParkLens turns that stack of signs into one clear answer.

## Status

An MVP prototype has been built. Development is proceeding in roadmap phases:

1. **Phase 1 — MVP prototype:** Sign scanning with OCR, the rule engine and green/amber/red verdict, and the active session timer.
2. **Phase 2 — Community and prediction:** Crowdsourced temporary-restriction reporting and predictive free-spot probability.
3. **Phase 3 — Pricing and native apps:** Destination pricing comparison and native mobile apps.

## Tech direction

DC ParkLens is being built as a mobile-first web MVP first, so it can be used from any phone browser without an install. Native iOS and Android apps are planned as the product matures.

## License

MIT — see [LICENSE](LICENSE).
## Code

- [`src/rule-engine.js`](src/rule-engine.js) — deterministic DC parking sign rule engine in plain JavaScript, no dependencies. It evaluates structured sign rules (RPP zones, street sweeping, rush-hour no-standing, meter hours, max duration, tow-away, day ranges, holiday exemptions) against a timestamp and driver permit zone, returning `{ verdict: 'green' | 'amber' | 'red', parkableUntil, reasons }`. Works in Node and the browser.
- [`src/sample-signs.json`](src/sample-signs.json) — three sample DC sign stacks in the rule schema: Penn Quarter meter + rush hour, Capitol Hill RPP Zone 6 + street sweeping, and Georgetown 2-hour + RPP.
- [`examples/evaluate.js`](examples/evaluate.js) — small Node example that loads a sample sign stack and prints the verdict.
- [`docs/ROADMAP.md`](docs/ROADMAP.md) — product roadmap, phases 1-6.

Run the example (requires Node.js, no install step):

```sh
node examples/evaluate.js
```

Optional arguments: a sample id, a local date-time, and your RPP permit zone — for example:

```sh
node examples/evaluate.js capitol-hill-rpp6-sweeping 2027-01-05T10:00 6
```
