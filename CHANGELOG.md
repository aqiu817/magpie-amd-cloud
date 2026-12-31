# Changelog

## 0.1.2 - 2026-12-31

- TokenLab quota window (`官方剩余（30 天周期总量）`) now carries `resetsAt` (ms) whenever the server's `x-ratelimit-reset-user-budget-usd` header has been captured. The reset time was previously only mentioned in the note text, so hosts that render a percent window could not show the period reset. When the header is absent `resetsAt` is omitted.
- TokenLab `usage()` now includes the profile-page guidance as `usage.error` only when there is no quota window to show (no captured server headers and no local `usage.cost` accumulation). When a window is available the `error` field is omitted, so hosts that short-circuit on `usage.error` render the points window instead of an error banner.

## 0.1.1 - 2026-12-04

- International site (TokenLab): capture the server-side rate-limit headers (`x-ratelimit-*-user-budget-usd`) from every chat response — streaming and non-streaming — and persist them per account. The quota window now shows the **official remaining points** (includes usage made before the plugin was installed) with the period reset time; the local `usage.cost` estimate stays as a cross-check in the description.
- Fixed a rounding bug that zeroed out tiny percentages (`used` below 0.005%); percentages now keep 4 decimal places.
- Fixed `num(null)` coercion that could record a missing `remaining` header as 0.
- `labFetch` now resolves `input.url` when the host passes a `Request` object instead of a URL string.
- Model catalog caching with 60s TTL, shared in-flight refreshes, and Retry-After honoring (PR #1 by @Ethereal49).

## 0.1.0 - 2026-11-13

- Initial release of `magpie-amd-cloud`.
- Adds two providers in one plugin: `amd-cloud` (AMD Radeon Cloud, CN) and `amd-cloud-lab` (AMD TokenLab, international).
- API key sign-in for both sites, live chat-model catalog fetch with static fallbacks, direct OpenAI-compatible chat completions.
- CN site: rolling 24h quota window via `/v1/usage` with pts display.
- International site: local point-consumption estimate from response `usage.cost`, profile-page guidance for authoritative balance and renewal.
- Zero runtime dependencies; Node test suite included.
