/**
 * strobe-sdk — price-watcher pipeline example
 *
 * Builds a pipeline that: listens for new blocks → fetches ETH price →
 * asks the AI to analyze → sends result via webhook.
 *
 * Run: npx ts-node examples/price-watcher.ts
 */

import 'dotenv/config';
import { Pipeline, trigger, fetch, agent, emit } from '../src/core';

async function main(): Promise<void> {
  console.log('[strobe] Building price-watcher pipeline...');

  const pipeline = new Pipeline({
    name:  'price-watcher',
    chain: 'base',
  });

  pipeline
    // Trigger: fire every 10 blocks
    .use(trigger.onBlock({ every: 10 }))

    // Fetch: get ETH/USD from Chainlink
    .use(fetch.chainlink({ pair: 'ETH/USD' }))

    // Fetch: get Uniswap ETH/USDC pool state
    .use(fetch.uniswap({
      pool:    '0x4C36388bE6F416A29C8d8Eee81C771cE6bE14B5',  // ETH/USDC 0.05%
      fee:     500,
    }))

    // AI Agent: analyze both price feeds
    .use(agent.analyze({
      model:     'nexus-7b',
      maxTokens: 200,
      prompt: `
        Given the ETH/USD Chainlink price and Uniswap pool state,
        assess current market conditions in 2-3 sentences.
        Then output a single word signal: BUY, SELL, or HOLD.
      `,
    }))

    // Emit: send result to webhook
    .use(emit.webhook({
      url:     process.env.WEBHOOK_URL ?? 'https://webhook.site/your-id',
      headers: { 'x-source': 'strobe-pipeline' },
    }));

  // Dry run to validate without executing
  console.log('[strobe] Running dry-run to validate...');
  const ctx = await pipeline.dryRun();
  console.log('[strobe] Context after dry run:', JSON.stringify(ctx.data, null, 2));

  // Deploy
  console.log('[strobe] Deploying pipeline to Base...');
  const result = await pipeline.deploy({
    rpcUrl:     process.env.BASE_RPC_URL,
    privateKey: process.env.PRIVATE_KEY,
  });

  console.log(`[strobe] ✓ Pipeline deployed`);
  console.log(`  ID:    ${result.pipelineId}`);
  console.log(`  Chain: ${result.chain}`);
  console.log(`  Steps: ${result.stepCount}`);
  console.log('[strobe] Listening for blocks...');
}

main().catch(console.error);
