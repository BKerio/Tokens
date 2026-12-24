import type { TokenControlConfig } from '../../lib/env.js';
import type { ControlCommand } from '../../integrations/prism/prism.client.js';

export type ControlTokenType = 'CLEAR_TAMPER' | 'CLEAR_CREDIT' | 'SET_MAX_OVERDRAFT';

/** STS class 2 (meter-specific engineering) token subclasses. */
const MSE_CLEAR_CREDIT = 1;
const MSE_CLEAR_TAMPER = 5;

/**
 * Decides which Prism command issues a control token.
 *
 * Clear tamper and clear credit are standard STS engineering tokens, so they
 * need no setup. A TOKEN_CONTROL_*_INDEX in .env overrides that with a
 * manufacturer-specific set-control token. Max overdraft has no STS standard
 * token, so its index is always required.
 */
export function resolveControl(
  controls: Record<ControlTokenType, TokenControlConfig>,
  type: ControlTokenType,
  inputValue?: number,
): ControlCommand {
  const cfg = controls[type];
  if (cfg.index === null) {
    if (type === 'CLEAR_TAMPER') return { kind: 'mse', subclass: MSE_CLEAR_TAMPER, value: 0 };
    // The value is the STS register to clear.
    if (type === 'CLEAR_CREDIT') return { kind: 'mse', subclass: MSE_CLEAR_CREDIT, value: cfg.value ?? 0 };
    throw new Error('Max overdraft is not configured: set TOKEN_CONTROL_MAX_OVERDRAFT_INDEX in the server .env to the control index given by the meter manufacturer.');
  }
  const value = type === 'SET_MAX_OVERDRAFT' ? (inputValue ?? cfg.value) : cfg.value;
  if (value === null || Number.isNaN(value)) throw new Error(`A control value is required for ${type}.`);
  return { kind: 'set-control', index: cfg.index, value, isFlag: cfg.isFlag };
}
