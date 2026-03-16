# Contributing to strobe-sdk

## Dev environment

```bash
git clone https://github.com/strobe-sdk/strobe-sdk
cd strobe-sdk
corepack enable && corepack prepare yarn@4.0.2 --activate
yarn install
cp .env.example .env
```

`.env`:
```
BASE_RPC_URL=https://mainnet.base.org
ANTHROPIC_API_KEY=     # for agent step integration tests
PRIVATE_KEY=           # testnet, optional
```

## Commands

```bash
yarn test              # Vitest, all tests
yarn test:coverage     # must stay above 90%
yarn build             # tsup — ESM + CJS + types
yarn hardhat compile   # compile contracts
yarn hardhat test      # contract unit tests
yarn cli dev           # run CLI in dev/watch mode
```

## What to contribute

### New plugins (highest impact)

Adding a plugin is the best first contribution. A plugin is a single file in `src/plugins/` that extends `StrobePlugin`:

```typescript
// src/plugins/my-source.ts
import { StrobePlugin, PipelineContext } from '../core/pipeline';

export class MySourcePlugin extends StrobePlugin {
  name = '@strobe/my-source';
  version = '1.0.0';

  async fetch(ctx: PipelineContext): Promise<Record<string, unknown>> {
    // your data source here
    return { value: 42 };
  }
}
```

Submit to the plugin registry after PR merge — see `PLUGIN_REGISTRY.md`.

### New step types

`trigger.*`, `fetch.*`, `agent.*`, and `emit.*` steps live in `src/steps/`. Adding a new step type is straightforward — look at existing ones for the pattern.

### Tests

We have high unit coverage but limited integration tests. Integration tests that run against a forked Base node (using `hardhat --network forked`) are especially valuable.

## PR format

- Branch: `feat/<name>`, `fix/<name>`, `plugin/<name>`, `docs/<name>`
- Commit: conventional — `feat(agent): add extract() step`, `fix(cli): logs --follow SSE reconnect`
- Keep it focused — one feature per PR
- Include a usage example in the PR description

## Contracts

`StrobeRegistry.sol` is relatively simple (registry + SBE burn) but changes still require:
- Slither analysis
- Test coverage of all new code paths
- Gas delta reported in PR body

Questions: open a [Discussion](https://github.com/strobe-sdk/strobe-sdk/discussions) or join [Discord](https://discord.gg/strobe-sdk).
