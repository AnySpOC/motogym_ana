# Gym Ana project guidance

Before changing automatic timing, read the [requirements](docs/SYSTEM_DESIGN.md),
[code design](docs/CODE_DESIGN.md), [simulation tests](docs/SIMULATION_TESTS.md),
and [release readiness](docs/PRODUCT_RELEASE_READINESS.md). Follow the linked
AUT-01 through AUT-04 requirements instead of duplicating the documents.

- Distinguish an accepted arming request, START readiness, a provisional STOP
  preview, a confirmed STOP, and the saved event timestamp.
- Add regression scenarios to the simulation harness that runs the actual
  `app.js`. Run `npm test` before proposing publication; report whether the
  same build was verified on an iPhone separately.
- Keep raw ride logs, GPS coordinates, GoPro video, and private field labels
  and reports out of Git. Do not push or publish without user approval.
