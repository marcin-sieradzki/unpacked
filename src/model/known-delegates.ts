// The Known delegate list (ADR 0004): only entries with a public source noted beside them, matched
// by exact address or by the program that owns the Delegate.
//
// It is empty for now, on purpose. The two marketplaces checked do not leave a Token account
// Delegate when something is listed, so there is nothing to recognise yet:
// - Tensor's marketplace (`TCMPhJdwDryooaGtiocG1u3xcYbRpiJzb283XfCZsDp`) moves a listed NFT into
//   an escrow it owns: https://github.com/tensor-foundation/marketplace/blob/main/program/src/instructions/legacy/list.rs
// - Magic Eden's M2 (`M2mx93ekt1fmXSVkTrUL9xVFHkmME8HTUi5Cyc5aF7K`) hands the account's ownership
//   to its program signer: https://github.com/me-foundation/m2/blob/553914eb57c5a61522a25553fbc5b243d6c0f518/programs/m2/src/m2_ins/sell.rs
// Add an app here only with a source that shows its Delegate address or owning program. The demo's
// Tensor entry is pretend and lives with the Demo wallet (`DEMO_KNOWN_DELEGATES`), never here.
import type { KnownDelegate } from './permissions.ts'

export const KNOWN_DELEGATES: readonly KnownDelegate[] = []
