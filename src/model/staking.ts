// Stake states and validator names (GLOSSARY: Stake account, Stake state). Pure: no I/O.
import type { StakeAccount } from '../adapters/solana-reader.ts'

/** Where a Stake account is in its life: activating, active, deactivating or inactive. */
export type StakeState = 'starting' | 'earning' | 'stopping' | 'ready'

/** u64 max: the deactivation epoch of a Stake account never told to stop. */
const NEVER = 18_446_744_073_709_551_615n

/**
 * A Stake account's state in the given epoch. Staking starts at the next epoch boundary and stops
 * at the next one too, so the epoch it was staked in is "starting" and the epoch it was told to
 * stop in is "stopping". Warmup and cooldown spread over more epochs only when the whole network
 * moves a lot of stake at once; Unpacked ignores that rare case rather than read stake history.
 */
export function stakeStateOf(account: StakeAccount, epoch: bigint): StakeState {
  const delegation = account.delegation
  if (!delegation) return 'ready'
  const { activationEpoch, deactivationEpoch } = delegation
  // Told to stop in the very epoch it started: it never earned, and is free again.
  if (activationEpoch === deactivationEpoch) return 'ready'
  if (deactivationEpoch !== NEVER) return deactivationEpoch >= epoch ? 'stopping' : 'ready'
  return activationEpoch >= epoch ? 'starting' : 'earning'
}

/**
 * Validators named by their vote address. Only addresses checked in two places are here; every
 * other validator is shown by its short address. Checked 2026-12-14 against Marinade's operator
 * list (github.com/marinade-finance/delegation-strategy-2, store/operators.default.csv) and, for
 * Helius, the Helius SDK's HELIUS_VALIDATOR_ID (github.com/helius-labs/helius-sdk,
 * src/staking/types.ts); Jito's carry Jito's own `J1to` vanity prefix.
 */
const VALIDATOR_NAMES: Readonly<Record<string, string>> = {
  he1iusunGwqrNtafDtLdhsUQDFvo13z9sUa36PauBtk: 'Helius',
  J1to1yufRnoWn81KYg1XkTWzmKjnYSnmE2VY8DGUJ9Qv: 'Jito',
  J1to2NAwajc8hD6E6kujdQiPn1Bbt2mGKKZLY9kSQKdB: 'Jito',
}

export const validatorName = (vote: string): string | null => VALIDATOR_NAMES[vote] ?? null
