# DC ParkLens Roadmap

Summary of the product phases from the PRD. Each phase builds on the
previous one: first make the sign stack legible, then make the curb
predictable, then make parking choices comparable and bookable.

## Phase 1 - MVP: scan, timer, map

- Sign OCR scanning of stacked DC parking signs, parsed into structured
  rules and evaluated by the deterministic rule engine
  (`src/rule-engine.js`) into a green / amber / red verdict with a
  "parkable until" time and human-readable reasons.
- Active parking session timer with move-by alerts (the citations
  shield), driven by the same rule evaluation.
- Map view of nearby curb segments and their current verdicts.
- Mobile-first web app; no install required.

## Phase 2 - Crowdsourced temporary restrictions

- Drivers report temporary restrictions they encounter: DDOT emergency
  no-parking permits, construction, filming, event closures.
- Reports are time-boxed, location-pinned, and layered over the sign
  rules so verdicts reflect the curb as it is today, not just as signed.
- Lightweight verification (confirmations, expiry, photo evidence) to
  keep reports trustworthy.

## Phase 3 - Predictive free-spot probability

- Estimate the probability of finding a free legal spot near a
  destination, by block, day, and time.
- Inputs: historical occupancy signals, sign-rule availability windows,
  crowdsourced reports, events, and weather.
- Surface a simple confidence score so drivers can decide whether to
  circle the block or head straight to a garage.

## Phase 4 - Destination pricing comparison

- Compare the real cost of options near a destination: metered curb
  parking (with time limits and citation risk), public garages, and
  private lots.
- Rank by total cost for the expected stay, walking distance, and
  availability confidence from Phase 3.

## Phase 5 - Sponsored garages

- Garage and lot operators can sponsor placement in pricing results,
  clearly labelled as sponsored.
- Sponsored listings still show live price and availability; ranking
  transparency is preserved for organic results.

## Phase 6 - Partner portal

- Self-serve portal for parking operators and partners: manage
  locations, pricing, availability feeds, and sponsored campaigns.
- Reporting on impressions, click-throughs, and bookings, plus API
  access for inventory and rate updates.
- Foundation for expanding beyond DC to other cities with stacked-sign
  curb rules.
