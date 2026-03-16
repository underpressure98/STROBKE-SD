# Strobe SDK — Release Notes

> Versions follow semantic versioning. The `beta` tag means the pipeline API may still have small breaking changes before v1.0.

---

## [0.8.0-beta] 2025-02-28

### Multi-agent pipelines

The biggest change in this release: pipelines can now chain multiple `agent.analyze()` steps, and each one receives the full output of all previous steps as context. Previously agents only received the last step's output.

```typescript
pipeline
  .use(fetch.chainlink({ pair: 'ETH/USD' }))
  .use(agent.extract({ fields: { price: 'number' } }))
  .use(agent.analyze({ prompt: 'Given the price, assess risk...' }))
  // Agent 2 sees BOTH the price AND agent 1's risk assessment
  .use(agent.decide({ choices: ['buy', 'sell', 'hold'] }))
```

PR #198, #194

### New: `agent.decide()` and `agent.extract()`

Two new constrained agent steps that are cheaper and faster than `agent.analyze()` for simple decisions.

- `agent.decide({ choices, reason? })` — forces output to one of the provided choices
- `agent.extract({ fields })` — structured extraction, outputs JSON matching your schema

PR #192, #188

### New triggers
- `trigger.onPrice({ pair, change })` — fires when price moves by `change` percent (#184)
- `trigger.onEvent({ contract, event, filter? })` — on-chain event listener (#180)

### New plugins
- `@strobe/discord` — post pipeline results to a Discord channel (#176)
- `@strobe/telegram` — Telegram bot alerts (#172)
- `@strobe/gnosis-safe` — propose multisig transactions from a pipeline (#168)

### Other
- CLI `strobe logs --follow` now streams in real-time via SSE (#196)
- Pipeline YAML config format added as alternative to TypeScript (#190)
- `pipeline.dryRun()` — simulate without executing or burning SBE (#186)
- Fix: pipeline crashed on `fetch.web()` when URL returned non-200 (#200)
- Fix: `agent.analyze()` context was truncated at 2048 tokens (#197)

---

## [0.7.0-beta] 2025-01-20

### Plugin system
The plugin API is now stable. See `src/plugins/base.ts` for the `StrobePlugin` base class.

- Community plugin registry at `registry.strobe-sdk.xyz` (#154)
- `strobe install <name>` CLI command (#150)
- `strobe plugins` — list installed plugins with version + status (#146)
- Certified plugin program launched — 24 plugins reviewed (#142)

### Contracts
- `StrobeRegistry.sol` deployed on Base Mainnet (#158)
- `$SBE Token` ERC-20 deployed (#155)
- 3% SBE burn per pipeline execution (#152)

---

## [0.6.0-beta] 2024-12-01

- Pipeline v2 with step-based DSL (#118)
- `@strobe/chainlink`, `@strobe/uniswap`, `@strobe/aave` plugins (#112, #108, #104)
- `@strobe/nexus` plugin — AI model integration (#100)
- REST API: `/v1/pipelines`, `/v1/logs` (#96)

---

## [0.2.0-alpha] 2024-09-15

Proof of concept. Block trigger, single agent step, webhook output. Testnet only.
