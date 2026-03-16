<p align="center">
  <img src="docs/preview.svg" width="100%" alt="Strobe SDK"/>
</p>

<h1 align="center">strobe-sdk</h1>

<p align="center">
  Open-source framework for building multi-agent automation pipelines on EVM chains.<br/>
  Compose triggers, data fetchers, AI agents, and on-chain actions in a single file.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/build-passing-00cfff?style=flat-square&labelColor=020c12"/>
  <img src="https://img.shields.io/badge/coverage-96%25-40e0ff?style=flat-square&labelColor=020c12"/>
  <img src="https://img.shields.io/badge/npm-v0.8.0--beta-00cfff?style=flat-square&labelColor=020c12"/>
  <img src="https://img.shields.io/badge/plugins-84-40e0ff?style=flat-square&labelColor=020c12"/>
  <img src="https://img.shields.io/badge/pipelines%20live-1%2C240-00cfff?style=flat-square&labelColor=020c12"/>
  <img src="https://img.shields.io/badge/license-MIT-40e0ff?style=flat-square&labelColor=020c12"/>
</p>

---

```bash
npm install @strobe/sdk
# or: pip install strobe-sdk
```

---

## What is Strobe?

Strobe is a pipeline framework. You wire together **triggers** (new block, scheduled time, webhook), **data sources** (Chainlink, Uniswap, Aave, any API), **AI agents** (Nexus, GPT, or any LLM), and **on-chain actions** (swap, transfer, emit event) — and Strobe runs it as a continuous automated pipeline.

Pipelines deploy to Base (or any EVM chain), burn a small amount of $SBE on each execution, and can be monitored in real-time via the dashboard or WebSocket stream.

---

## Install

```bash
# Package manager
npm install @strobe/sdk           # npm
yarn add @strobe/sdk              # yarn
pip install strobe-sdk            # python

# CLI
npm install -g @strobe/cli
strobe --version                  # → 0.8.0-beta
```

---

## A complete pipeline in 20 lines

```typescript
import { Pipeline, trigger, fetch, agent, emit } from '@strobe/sdk';

const pipeline = new Pipeline({
  name:  'eth-price-watcher',
  chain: 'base',
});

pipeline
  .use(trigger.onBlock({ every: 10 }))
  .use(fetch.chainlink({ pair: 'ETH/USD' }))
  .use(fetch.uniswap({ pool: 'ETH/USDC', fee: 500 }))
  .use(agent.analyze({
    model:  'nexus-7b',
    prompt: 'Given the ETH price and pool data, should we rebalance? Reply with BUY, SELL, or HOLD and a 1-sentence reason.',
  }))
  .use(emit.webhook({ url: process.env.HOOK_URL }));

await pipeline.deploy();
// → Pipeline deployed to Base · listening for blocks
// → Plugin @strobe/chainlink v1.4.0 active
// → Plugin @strobe/uniswap v2.1.3 active
```

That's it. Strobe handles:
- Block subscription via ethers WebSocket
- Chainlink and Uniswap data fetching
- model API call with context from both feeds
- Webhook delivery on every result
- $SBE burn on execution
- Error handling, retry, and logging

---

## Triggers

```typescript
trigger.onBlock({ every: 5 })                  // every 5 blocks
trigger.onSchedule({ cron: '*/10 * * * *' })   // every 10 minutes
trigger.onPrice({ pair: 'ETH/USD', change: 2 })// when price changes 2%
trigger.onEvent({ contract, event: 'Transfer'})// on-chain event listener
trigger.onWebhook({ path: '/trigger' })         // incoming HTTP trigger
```

---

## Data fetchers

```typescript
fetch.chainlink({ pair: 'ETH/USD' })           // price feed
fetch.uniswap({ pool: '...', fee: 500 })       // pool state
fetch.aave({ asset: 'USDC' })                  // lending rates
fetch.coingecko({ coin: 'bitcoin' })           // market data
fetch.web({ url: 'https://...' })              // any URL
fetch.contract({ address, abi, method })       // raw contract call
```

---

## AI agents

```typescript
agent.analyze({
  model:   'nexus-7b',    // or: 'gpt-4o', 'nexus-nano'
  prompt:  string,             // gets previous step's output as context
  schema:  z.object({...}),    // optional: Zod schema for structured output
  maxTokens: 300,
})

agent.decide({
  model:  'nexus-7b',
  choices: ['BUY', 'SELL', 'HOLD'],    // constrained output
  reason: true,                         // include explanation
})

agent.extract({
  model:  'nexus-nano',              // cheap model for extraction
  fields: { price: 'number', trend: 'string' },
})
```

---

## On-chain actions

```typescript
emit.webhook({ url })                          // HTTP POST
emit.swap({ router: 'uniswap', ...params })    // execute swap
emit.transfer({ to, amount, token })           // ERC-20 transfer
emit.log({ contract, event })                  // emit on-chain log
emit.store({ key, value })                     // write to KV store
```

---

## Plugin system

Strobe has 84 community plugins. Install any with `strobe install <name>`:

```bash
strobe install @strobe/chainlink    # Chainlink price feeds
strobe install @strobe/uniswap      # Uniswap v3 + v2
strobe install @strobe/aave         # Aave lending protocol
strobe install @strobe/nexus    # AI models
strobe install @strobe/coingecko    # CoinGecko market data
strobe install @strobe/discord      # Discord notifications
strobe install @strobe/telegram     # Telegram bot alerts
strobe install @strobe/gnosis-safe  # Gnosis Safe multisig
```

Write your own plugin — it's just a class with `fetch()`, `transform()`, or `emit()`:

```typescript
import { StrobePlugin } from '@strobe/sdk';

export class MyDataPlugin extends StrobePlugin {
  name = '@mine/my-plugin';

  async fetch(ctx: PipelineContext): Promise<Record<string, unknown>> {
    const data = await myExternalApi.get(ctx.block);
    return { myMetric: data.value };
  }
}

pipeline.use(new MyDataPlugin());
```

---

## CLI

```bash
strobe init                           # scaffold a new pipeline project
strobe deploy pipeline.ts             # deploy pipeline to chain
strobe ls                             # list deployed pipelines
strobe logs pipeline-alpha --follow   # stream live execution logs
strobe stop pipeline-alpha            # pause pipeline (keeps config)
strobe rm pipeline-alpha              # remove pipeline + refund SBE
strobe install @strobe/chainlink      # install a plugin
strobe plugins                        # list installed plugins
```

---

## Multi-agent pipelines

Chain multiple AI agents in sequence — each agent receives the previous step's output as context:

```typescript
pipeline
  .use(trigger.onBlock({ every: 20 }))
  .use(fetch.chainlink({ pair: 'BTC/USD' }))

  // Agent 1: Extract signal
  .use(agent.extract({
    model:  'nexus-nano',
    fields: { price: 'number', trend: 'up | down | flat' },
  }))

  // Agent 2: Deep analysis with signal context
  .use(agent.analyze({
    model:  'nexus-7b',
    prompt: 'Given the BTC trend signal, analyze risk for a 5% position. Output JSON.',
    schema: z.object({ action: z.enum(['enter','exit','hold']), risk: z.number() }),
  }))

  // Agent 3: Final decision with full context
  .use(agent.decide({
    model:   'nexus-7b',
    choices: ['execute', 'skip'],
    reason:  true,
  }))

  .use(emit.webhook({ url: process.env.TRADING_HOOK }));
```

---

## Contracts

| Contract | Network | Address |
|---|---|---|
| StrobeRegistry | Base Mainnet | `0x4a1b…9c2f` |
| $SBE Token | Base Mainnet | `0x8d3e…5b7a` |
| StrobeRegistry | Arbitrum One | `0x2f8c…4d1e` |
| StrobeRegistry | Optimism | `0x6b9a…3c8f` |

$SBE mechanics: 3% of execution gas is purchased as $SBE and burned. Pipelines with more executions burn more. 500M total supply, deflationary.

---

## Repo layout

```
strobe-sdk/
├── src/
│   ├── core/
│   │   ├── pipeline.ts       Pipeline class — build, validate, deploy
│   │   ├── runner.ts         execution engine, block subscription
│   │   └── context.ts        PipelineContext — data passing between steps
│   ├── steps/
│   │   ├── triggers.ts       onBlock, onSchedule, onPrice, onEvent
│   │   ├── fetchers.ts       chainlink, uniswap, web
│   │   ├── agents.ts         analyze, decide, extract
│   │   └── emitters.ts       webhook, swap, transfer, log
│   ├── plugins/
│   │   └── base.ts           StrobePlugin base class
│   ├── contracts/
│   │   ├── StrobeRegistry.sol pipeline registry + SBE burn
│   │   └── SBEToken.sol      ERC-20 with execution burn
│   └── cli/
│       └── index.ts
├── examples/
│   ├── price-watcher.ts
│   ├── multi-agent.ts
│   └── custom-plugin.ts
├── tests/
├── docs/preview.svg
└── .github/workflows/ci.yml
```

---

## Develop

```bash
git clone https://github.com/strobe-sdk/strobe-sdk
cd strobe-sdk
yarn install            # uses Yarn 4

yarn test               # vitest, 96% coverage
yarn build              # tsup
yarn hardhat compile    # contracts
yarn cli dev            # CLI in dev mode
```

---

## Roadmap

```
✅ Q3 2024   Pipeline v1, block triggers, webhook emit, testnet
✅ Q4 2024   Plugin system, CLI, Chainlink + Uniswap plugins
✅ Q1 2025   AI agent steps, multi-agent chains, mainnet launch
🔄 Q2 2025   $SBE TGE, dashboard UI, 100+ plugins
⬜ Q3 2025   Cross-chain pipelines, streaming output
⬜ Q4 2025   Enterprise tier, private pipelines, SLA
```

---

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Uses Yarn 4, Vitest, and Hardhat. We especially want more plugin contributions — check `src/plugins/` for the base class.

---

[MIT](LICENSE) — [strobe-sdk.xyz](https://strobe-sdk.xyz) · [docs](https://docs.strobe-sdk.xyz) · [discord](https://discord.gg/strobe-sdk)
