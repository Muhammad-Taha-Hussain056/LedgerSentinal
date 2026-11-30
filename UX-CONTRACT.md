# LedgerSentinel interaction contract

The product and API behavior in [docs/product.md](docs/product.md) and
[docs/architecture.md](docs/architecture.md) govern this contract. Visual identity
and runtime token ownership remain in [DESIGN.md](DESIGN.md).

## Current scope

P0 adds service readiness to the existing preparation page. No domain navigation,
financial totals, forms, tables or confirmation dialogs are available yet.
The document owns scrolling at every width; panels never clip the page.
English is the sole locale, the theme is light, and WCAG 2.2 AA is the target.

## Canonical UI map

| Capability | Canonical owner | Source of truth | Allowed variants | Verification |
| --- | --- | --- | --- | --- |
| Scrollbar | apps/web/src/app/globals.css | DESIGN.md | forced colors | tests/e2e/foundation.spec.ts |
| Surface | packages/ui/src/surface.tsx | DESIGN.md | named section | apps/web/src/app/page.test.tsx |
| Readiness | apps/web/src/components/service-readiness.tsx | UX-CONTRACT.md | checking / ready / unavailable | tests/e2e/readiness.spec.ts |
| Button | packages/ui/src/button.tsx | DESIGN.md | neutral / busy | apps/web/src/components/service-readiness.test.tsx |
| Form errors | apps/web/src/lib/forms/problem-errors.ts | shared problem contract | field / root | apps/web/src/lib/query/workspace.test.tsx |
| Query cache | apps/web/src/lib/query/query-client.ts | request isolation | server / browser | apps/web/src/lib/query/workspace.test.tsx |

Owners introduced by later P0 tasks are planned until their tests pass. No table,
select, date, toast or dialog owner is claimed by this phase.

## State and recovery

- Initial readiness uses a bounded server prefetch and safe hydrated data. The
  browser uses the same query key through the BFF. Errors are never hydrated.
- Checking is a text status with an accessible busy state, not a fake percentage.
  Ready means the API has just completed the configured database probe. It does
  not establish financial readiness or authenticate a protected browser action.
- Check again manually refreshes readiness. While checking, duplicate activation
  is blocked using aria-disabled plus an activation guard (native disabled blurs
  keyboard focus). Keep the control footprint stable and keyboard focus on it.
- Failure replaces any prior ready claim with unavailable. Keep a persistent
  explanation and reference identifier, with a working Check again action.
- Never display raw exception messages, upstream detail, secrets or database
  addresses. Choose local copy by status/code. Do not retry indefinitely or poll.
- Do not render navigation to unfinished routes. The preparation route remains
  the sole destination. No decorative or inactive controls are permitted.

## Rules for subsequent phase screens

These rules constrain later work; they do not claim those screens exist.

- Lists use bounded server pagination with page/filter state in the URL. Preserve
  list context on detail/back navigation. Tables own horizontal overflow only;
  document scrolling remains the default vertical owner.
- Forms use RHF and contract-derived Zod, noValidate, submit-first validation,
  inline described errors and a root summary. Focus the first invalid field;
  retain safe input after failures. Map unknown server paths to the root.
- Financial writes wait for authoritative success. Prevent repeated submissions;
  on ambiguous results recover current state instead of inventing a new identity.
- Full reversal and human approval require explicit object/amount/consequence
  confirmation. Keep the dialog open on failure, initially focus the safe action,
  restore trigger focus on cancel and a meaningful destination on success.
- Conflict requires a current-state refresh and explicit reconsideration. A 401
  requires local reprovisioning; there is no login or refresh product. A 403 does
  not become an automatic retry. No approval or matching happens automatically.
- Loading, empty, denied, unavailable, partial and stale outcomes must be visible
  where applicable. Critical recovery information never lives only in a toast.
