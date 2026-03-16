/**
 * Pipeline — the core primitive of Strobe SDK.
 *
 * Compose triggers, data fetchers, AI agents, and on-chain actions
 * into a deployable automation pipeline.
 *
 * @example
 * const pipeline = new Pipeline({ name: 'price-watcher', chain: 'base' });
 * pipeline
 *   .use(trigger.onBlock({ every: 10 }))
 *   .use(fetch.chainlink({ pair: 'ETH/USD' }))
 *   .use(agent.analyze({ model: 'nexus-7b', prompt: '...' }))
 *   .use(emit.webhook({ url: process.env.HOOK_URL }));
 * await pipeline.deploy();
 */

import { ethers } from 'ethers';
import type { PipelineConfig, PipelineStep, PipelineContext, DeployResult } from './types';

const REGISTRY_ADDRESS = '0x4a1b9c2f3d5e6a7b8c9d0e1f2a3b4c5d6e7f8a9b';
const REGISTRY_ABI = [
  'function registerPipeline(string name, string[] steps, bool active) returns (bytes32)',
  'function updatePipeline(bytes32 id, bool active)',
  'function recordExecution(bytes32 id, bool success) payable',
  'event PipelineRegistered(bytes32 indexed id, string name)',
  'event Executed(bytes32 indexed id, uint256 stepCount, bool success)',
];

export type PipelineStatus = 'draft' | 'deployed' | 'running' | 'paused' | 'error';

interface ExecutionRecord {
  timestamp:  number;
  success:    boolean;
  durationMs: number;
  context:    PipelineContext;
}

export class Pipeline {
  readonly name:  string;
  readonly chain: string;
  #steps:     PipelineStep[]     = [];
  #status:    PipelineStatus     = 'draft';
  #pipelineId: string | null     = null;
  #history:   ExecutionRecord[]  = [];
  #provider:  ethers.JsonRpcProvider | null = null;
  #registry:  ethers.Contract | null        = null;

  constructor(config: PipelineConfig) {
    this.name  = config.name;
    this.chain = config.chain ?? 'base';
  }

  /**
   * Add a step to the pipeline. Steps execute in order.
   * Each step receives the accumulated context from all previous steps.
   *
   * @param step - A trigger, fetcher, agent, or emitter step
   */
  use(step: PipelineStep): this {
    if (this.#status !== 'draft') {
      throw new Error('Cannot add steps to a deployed pipeline. Call undeploy() first.');
    }
    this.#steps.push(step);
    return this;
  }

  /**
   * Deploy the pipeline on-chain and start listening for triggers.
   */
  async deploy(opts: { rpcUrl?: string; privateKey?: string } = {}): Promise<DeployResult> {
    if (this.#steps.length < 2) {
      throw new Error('Pipeline needs at least one trigger and one action step.');
    }

    const rpc = opts.rpcUrl ?? chainRpc(this.chain);
    this.#provider = new ethers.JsonRpcProvider(rpc);

    // Register on-chain if private key provided
    if (opts.privateKey) {
      const signer    = new ethers.Wallet(opts.privateKey, this.#provider);
      this.#registry  = new ethers.Contract(REGISTRY_ADDRESS, REGISTRY_ABI, signer);
      const stepNames = this.#steps.map(s => s.name ?? 'unknown');
      const tx        = await this.#registry.registerPipeline(this.name, stepNames, true);
      const receipt   = await tx.wait(1);
      this.#pipelineId = receipt.logs?.[0]?.data ?? null;
    }

    this.#status = 'deployed';

    // Start the trigger
    const trigger = this.#steps[0];
    if (!trigger.subscribe) throw new Error('First step must be a trigger with a subscribe() method');

    trigger.subscribe(async () => {
      await this.#executeRun();
    }, this.#provider!);

    this.#status = 'running';

    return {
      pipelineId: this.#pipelineId ?? 'local-' + this.name,
      chain:      this.chain,
      stepCount:  this.#steps.length,
    };
  }

  /** Run the pipeline once manually (useful for testing). */
  async run(): Promise<PipelineContext> {
    return this.#executeRun();
  }

  /** Simulate without executing on-chain actions. Doesn't burn SBE. */
  async dryRun(): Promise<PipelineContext> {
    return this.#executeRun({ dry: true });
  }

  async #executeRun(opts: { dry?: boolean } = {}): Promise<PipelineContext> {
    const startedAt = Date.now();
    let ctx: PipelineContext = { data: {}, meta: { pipeline: this.name, dry: opts.dry ?? false } };

    try {
      for (let i = 1; i < this.#steps.length; i++) {
        const step = this.#steps[i];

        if (step.fetch)     { ctx.data = { ...ctx.data, ...(await step.fetch(ctx)) }; }
        else if (step.transform) { ctx.data = { ...ctx.data, ...(await step.transform(ctx)) }; }
        else if (step.analyze)  { ctx.data = { ...ctx.data, ...(await step.analyze(ctx)) }; }
        else if (step.emit && !opts.dry) { await step.emit(ctx); }
      }

      this.#history.push({ timestamp: startedAt, success: true, durationMs: Date.now() - startedAt, context: ctx });
      await this.#recordExecution(true);
    } catch (err) {
      this.#history.push({ timestamp: startedAt, success: false, durationMs: Date.now() - startedAt, context: ctx });
      await this.#recordExecution(false);
      this.#status = 'error';
      throw err;
    }

    return ctx;
  }

  async #recordExecution(success: boolean): Promise<void> {
    if (!this.#registry || !this.#pipelineId) return;
    try {
      const tx = await this.#registry.recordExecution(this.#pipelineId, success, {
        value: ethers.parseUnits('0.001', 'gwei'),  // SBE burn fee
      });
      await tx.wait(1);
    } catch { /* non-critical */ }
  }

  get status():  PipelineStatus { return this.#status; }
  get stepCount(): number { return this.#steps.length; }
  get history(): Readonly<ExecutionRecord[]> { return this.#history; }
}

function chainRpc(chain: string): string {
  return {
    base:     'https://mainnet.base.org',
    arbitrum: 'https://arb1.arbitrum.io/rpc',
    optimism: 'https://mainnet.optimism.io',
  }[chain] ?? 'https://mainnet.base.org';
}
