## Context

The workflow uses `actions/setup-node` with Node 20 and then self-upgrades npm to `latest` for OIDC trusted publishing. `latest` is now npm 12, whose engines exclude Node 20.

## Goals / Non-Goals

**Goals:**
- Make the publish job pass again with trusted publishing intact.

**Non-Goals:**
- Changing the package's supported Node range or the test matrix.

## Decisions

- Node 24: satisfies npm 11/12 engine ranges and is current LTS. Node 24 ships npm 11.x, which already meets the 11.5.1 minimum.
- Keep an explicit `npm install -g npm@^11.5.1` step so the minimum is guaranteed regardless of the bundled npm, while staying on a major compatible with the runtime.

## Risks / Trade-offs

- Tests run on Node 24 in the publish job only; the package targets Node >=18. Acceptable since CI for supported versions is separate from publishing.
