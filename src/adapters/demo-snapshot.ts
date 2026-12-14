// The Demo wallet's Snapshot (ADR 0009): a pretend Wallet in the real Solana JSON-RPC response
// shapes (`jsonParsed`), with real mints, so the Demo chain can answer the Solana reader and the
// same code runs on it. Hand-made, like the Captures in fixtures/: real mints for real tokens,
// made-up addresses for everything else (token accounts, apps, people, signatures); the validator
// is Helius' real one, so its name shows.
//
// What it holds (the design's maria.sol): 46.21 SOL; 1,840 USDC with a Permission for 500 USDC to an
// unknown app (amber); 7.92 mSOL; 1,250 JUP with an unlimited Permission (red, the demo's example
// scam); 50,000,000 BONK; 25 PYUSD under Token-2022 (a Permanent delegate on its mint); a fake
// "USDC", a sliver of RAY and an airdropped bait token (Small and unknown tokens); a Collectible
// listed on Tensor (a Known delegate, green); one Stake account of about 23 SOL, earning; and the
// 10 latest transactions. `createDemoSnapshot` returns a fresh copy each time: the Demo chain
// changes it in memory (Revokes) and never anywhere else.
import { decodeBase58 } from './base58.ts'

export const DEMO_WALLET = '7Fq3dGMdXn4LZfh1WnNwmrSQaNt6Fb3JYm1CQKxNpVrB'

/** When the Snapshot was "read", in Unix seconds: the date of the Jupiter Capture. */
export const DEMO_NOW = Date.UTC(2026, 11, 14, 14, 0) / 1000
const DEMO_SLOT = 331_871_244
const SLOTS_IN_EPOCH = 432_000

// Programs and sysvars (real).
export const SYSTEM_PROGRAM = '11111111111111111111111111111111'
export const TOKEN_PROGRAM = 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA'
export const TOKEN_2022_PROGRAM = 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PE6Ka8sbHw9NA3t'
export const STAKE_PROGRAM = 'Stake11111111111111111111111111111111111111'
const ASSOCIATED_TOKEN_PROGRAM = 'ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL'
const COMPUTE_BUDGET_PROGRAM = 'ComputeBudget111111111111111111111111111111'
const JUPITER_PROGRAM = 'JUP6LkbZbjS1jKKwapdHNy74zcZ3tLUZoi5QNyVTaV4'
/** Tensor's marketplace program (Tensor Marketplace, `TCMP…`), owner of its listing Delegates. */
export const TENSOR_PROGRAM = 'TCMPhJdwDryooaGtiocG1u3xcYbRpiJzb283XfCZsDp'
const RENT_SYSVAR = 'SysvarRent111111111111111111111111111111111'
const CLOCK_SYSVAR = 'SysvarC1ock11111111111111111111111111111111'
const STAKE_HISTORY_SYSVAR = 'SysvarStakeHistory1111111111111111111111111'
const STAKE_CONFIG = 'StakeConfig11111111111111111111111111111111'

// Mints (real).
const WSOL = 'So11111111111111111111111111111111111111112'
const USDC = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v'
const MSOL = 'mSoLzYCxHdYgdzU16g5QSh3i5K3z3KZK7ytfqcJm7So'
const JUP = 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN'
const BONK = 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263'
const PYUSD = '2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo'
const RAY = '4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R'
// Mints (made up, and in the Jupiter Capture as Unverified tokens).
const FAKE_USDC = 'FzfFp66VRPsQe88NVYH6sW92KyAPhUZBXWr41puLYbfg'
const GIFT = 'A2mRG6Qq4h9FAqAiwp4a4SR6r2mFXp7eKXevCDD45vVW'
/** The Collectible, Mad Lads #4127 (a made-up mint). */
export const DEMO_COLLECTIBLE = 'EKcWbPaPfATPXx4GSPZrTS7X2k4yqefr3SQTpU3jqGcD'

/** The demo's Token accounts, by what they hold. */
export const DEMO_TOKEN_ACCOUNTS = {
  usdc: 'DEdycSZFZrJRxDP4sSpJ8W58hF4uUbRkaDVCdDCVRtXQ',
  msol: 'HTvZP6K5uDD1qN9UGhiw569D1uszfYck9KzyR62L6aZL',
  jup: 'H3zAaEW4SuqkrBEqvKftdvRsHuTEpHTWLTazXzj7duEE',
  bonk: 'kBng3BPZVKGQPKo4QgeKaknQjcTke3d6GaVbGU8McRx',
  fakeUsdc: 'CiQaFfU5sEFQpU6SSmJdhNgtFsAsQrNgqGavaGrgz5bx',
  ray: '2fJyQ3XDKxn1men3xeZNvZXsLVEMeW4Fpj5H4Nw9vj9h',
  gift: 'ktEcHFCGZM1JuLgoNZYxzC6xgTsHYGtYtnaV8gnGKrJ',
  collectible: 'FYQxs4vSWM2HDPyGu6ihCS3RKNSutMorDZYYbGCCUmtz',
  pyusd: 'FRQCQrU7ArtquVV9WK3Masme4nUHjVh6SrfdShTnQ1fw',
} as const

/** The Delegates holding the demo's three Permissions. */
export const DEMO_DELEGATES = {
  /** Unlimited on JUP: red. The demo's example of a site reported as a scam. */
  scam: '6dKA8RPEi71bnpTAyYfhrTk3hwuNYmk36sTPot1bnpQD',
  /** 500 USDC to an app nobody knows: amber, "An app at 9xQe…P4tR". */
  unknown: '9xQez46RfAc3UhBJWtKFppwU8jH2mQZjQ8FJqd81P4tR',
  /** The Collectible's listing on Tensor: a Known delegate, matched by its owning program. */
  tensor: 'HQXseKRnRjNSY9ndNWU6C5ZzToPzL7ySS1kocphYhwvV',
} as const

/**
 * Example words only the demo may show (ADR 0009): production never calls anything a scam
 * (ADR 0004). Keyed by Delegate.
 */
export const DEMO_EXAMPLE_DELEGATES: Readonly<Record<string, { site: string; reported: true }>> = {
  [DEMO_DELEGATES.scam]: { site: 'claim-jup-drop.xyz', reported: true },
}

/**
 * The demo's Known delegate, pretend like the rest of the Demo wallet (ADR 0009): the real list
 * (src/model/known-delegates.ts) holds only sourced entries. Matched by the program that owns the
 * Delegate, as marketplace listing Delegates are per-user addresses (ADR 0004).
 */
export const DEMO_KNOWN_DELEGATES = [
  {
    name: 'Tensor (NFT marketplace)',
    kind: 'marketplace',
    why: 'Expected: this is how listing works. It ends when you cancel the listing.',
    match: { program: TENSOR_PROGRAM },
    source: 'Demo only: a pretend listing on the Demo chain.',
  },
] as const

export const DEMO_STAKE_ACCOUNT = '4JMVqSigA1HL1koYa5c8DYmuA2DkN5hu4CSERRLmhFLE'
/** Helius' validator (a real vote address, in Unpacked's list of named validators). */
const VOTE_ACCOUNT = 'he1iusunGwqrNtafDtLdhsUQDFvo13z9sUa36PauBtk'
const UNKNOWN_APP_PROGRAM = '63YRSTxJbTNCQJ8bUi9KEshYCdyWZo8VLsTKmMz8wqgv'
const PYUSD_PERMANENT_DELEGATE = 'BpQMXDEEQpbgoMJ32jn2NU3DB5BWr4fYmUx4WfLyfi7a'
const FRIEND = '9zgzjTUk44cV7jRERwAFA4xpjFEt1oP8hwDnq1hYo2dF'
const FRIEND_USDC = 'CgydmUPUzTDX2cr3vShXte9K7uteeSZpUxXXymupKMy6'
const STRANGER = '7xfwXyj6NeXTVpWaFGYXuPJ8E23sjC1k4hZDgXjaQJHC'
const STRANGER_GIFT = 'DYdqNMB5PFhBdeBB9CrH6Q9s4bMZcFH24UkkDH8wvPDH'
const DUST_SENDER = 'GQmfr1hekMMV4VLk7GeV7mcUR1zSWv3X4sotcaH3syry'
const RECIPIENT = 'c2ZpzWQ9UNB88fMWsTMB95DkHmeuqVECWb1tw4kFfEt'
const POOL_SOL = '7jkpbEmtRgYCLU4s2XVhEiavoRQ65Tk3BJLAGkoFhQgV'
const POOL_USDC = 'EGrjoMo3RPH1uiSzrk85n2ShWjafzZ259mDhGPCEBene'
const POOL_AUTHORITY = 'E3iQe1h7bnAMhrh3kKzoAuwQFpuAyAbxP6pJFBqZPR5Y'
const BLOCKHASHES = [
  'BXZmbD1Z2HfgsXRCoZgG8GndeBwJUdi5WCEbzyzs1BWD',
  'HnJoXisbdM7EjYCNxkX7kkuD4nWMufZbuD61XhqJNafM',
  'GrHVfU2L1Tnwse23zAZJu6NMjo6RADhqzyxQjr1w7vYq',
]

const U64_MAX = 18_446_744_073_709_551_615n
const TOKEN_ACCOUNT_RENT = 2_039_280
const STAKE_RENT = 2_282_880n

// The shapes, as the RPC answers them with `jsonParsed`. u64 fields past 2^53 are bigint here and
// written as plain JSON integers by the Demo chain.

export type RpcAccount = {
  data: unknown
  executable: boolean
  lamports: number | bigint
  owner: string
  rentEpoch: bigint
  space: number
}

export type EpochInfo = {
  absoluteSlot: number
  blockHeight: number
  epoch: number
  slotIndex: number
  slotsInEpoch: number
  transactionCount: number
}

export type ParsedTransaction = {
  slot: number
  blockTime: number
  version: 0
  meta: {
    err: unknown
    status: { Ok: null } | { Err: unknown }
    fee: number
    preBalances: number[]
    postBalances: number[]
    preTokenBalances: TokenBalance[]
    postTokenBalances: TokenBalance[]
    innerInstructions: { index: number; instructions: Instruction[] }[]
    logMessages: string[]
    rewards: []
    computeUnitsConsumed: number
    loadedAddresses: { readonly: []; writable: [] }
  }
  transaction: {
    signatures: string[]
    message: {
      accountKeys: { pubkey: string; signer: boolean; writable: boolean; source: 'transaction' }[]
      instructions: Instruction[]
      recentBlockhash: string
      addressTableLookups: []
    }
  }
}

type Instruction =
  | {
      program: string
      programId: string
      parsed: { type: string; info: unknown }
      stackHeight: number | null
    }
  | { programId: string; accounts: string[]; data: string; stackHeight: number | null }

type TokenBalance = {
  accountIndex: number
  mint: string
  owner: string
  programId: string
  uiTokenAmount: UiAmount
}

type UiAmount = {
  amount: string
  decimals: number
  uiAmount: number | null
  uiAmountString: string
}

/** A Collectible as Helius DAS `getAssetBatch` answers it (ADR 0002). */
export type DasAsset = {
  interface: 'V1_NFT'
  id: string
  content: { metadata: { name: string; symbol: string }; links: Record<string, never> }
  ownership: {
    owner: string
    delegated: boolean
    delegate: string | null
    frozen: boolean
    ownership_model: 'single'
  }
  burnt: false
  mutable: boolean
}

export type DemoSnapshot = {
  wallet: string
  /** Every account the Demo chain knows, by address. */
  accounts: Map<string, RpcAccount>
  epoch: EpochInfo
  /** The Wallet's transactions, newest first. */
  transactions: ParsedTransaction[]
  assets: Map<string, DasAsset>
}

function ui(amount: bigint, decimals: number): UiAmount {
  const digits = amount.toString().padStart(decimals + 1, '0')
  const whole = digits.slice(0, digits.length - decimals)
  const fraction = digits.slice(digits.length - decimals).replace(/0+$/, '')
  const uiAmountString = fraction ? `${whole}.${fraction}` : whole
  return { amount: amount.toString(), decimals, uiAmount: Number(uiAmountString), uiAmountString }
}

type TokenAccountSpec = {
  address: string
  mint: string
  amount: bigint
  decimals: number
  program?: 'token' | 'token-2022'
  owner?: string
  delegate?: { address: string; amount: bigint }
}

function tokenAccount(spec: TokenAccountSpec): RpcAccount {
  const t22 = spec.program === 'token-2022'
  const info: Record<string, unknown> = {
    isNative: false,
    mint: spec.mint,
    owner: spec.owner ?? DEMO_WALLET,
    state: 'initialized',
    tokenAmount: ui(spec.amount, spec.decimals),
  }
  if (spec.delegate) {
    info.delegate = spec.delegate.address
    info.delegatedAmount = ui(spec.delegate.amount, spec.decimals)
  }
  if (t22) info.extensions = [{ extension: 'immutableOwner' }]
  return {
    data: {
      parsed: { info, type: 'account' },
      program: t22 ? 'spl-token-2022' : 'spl-token',
      space: t22 ? 170 : 165,
    },
    executable: false,
    lamports: t22 ? 2_074_080 : TOKEN_ACCOUNT_RENT,
    owner: t22 ? TOKEN_2022_PROGRAM : TOKEN_PROGRAM,
    rentEpoch: U64_MAX,
    space: t22 ? 170 : 165,
  }
}

function mint(
  decimals: number,
  supply: bigint,
  program: 'token' | 'token-2022' = 'token',
): RpcAccount {
  const t22 = program === 'token-2022'
  const info: Record<string, unknown> = {
    decimals,
    freezeAuthority: null,
    isInitialized: true,
    mintAuthority: null,
    supply: supply.toString(),
  }
  if (t22)
    info.extensions = [
      { extension: 'permanentDelegate', state: { delegate: PYUSD_PERMANENT_DELEGATE } },
    ]
  return {
    data: {
      parsed: { info, type: 'mint' },
      program: t22 ? 'spl-token-2022' : 'spl-token',
      space: t22 ? 234 : 82,
    },
    executable: false,
    lamports: 1_461_600,
    owner: t22 ? TOKEN_2022_PROGRAM : TOKEN_PROGRAM,
    rentEpoch: U64_MAX,
    space: t22 ? 234 : 82,
  }
}

/** An account with no data owned by a program: a plain wallet, or an app's account. */
const plain = (lamports: number, owner = SYSTEM_PROGRAM, space = 0): RpcAccount => ({
  data: ['', 'base64'],
  executable: false,
  lamports,
  owner,
  rentEpoch: U64_MAX,
  space,
})

/**
 * .sol names (ADR 0014): maria.sol is the Demo wallet's, and gallery.sol is held as a Collectible,
 * so its name account is owned by its NFT record. The addresses are the name accounts the .sol
 * resolver derives for them.
 */
export const DEMO_NAMES = {
  maria: { account: 'FQm1cCuZiNrtKpJZ5KpgCcK5kgLF6wgDCMuzH5XAEoTM', owner: DEMO_WALLET },
  gallery: {
    account: 'GhtYXZJbMeY4Jz7JkhVXwBPfg1xpaNMLqfyzuxkDQ6sX',
    owner: '8TYBJSB2pK1LPNU5xck7HnZzHqpzCkLhKkz9bmvqrzAW',
  },
}
const SOL_PARENT = '58PwtjSDuFHuUkYjH9BYnnQKHfwo9reZhC2zMJv9JPkx'
const NAME_PROGRAM = 'namesLPneVptA9Z5rqUDD9tMTWEJwofgaYwp8cawRkX'

/** A name account: the .sol parent, the owner and an empty class, then 32 bytes of nothing. */
function nameAccount(owner: string): RpcAccount {
  const data = new Uint8Array(128)
  data.set(decodeBase58(SOL_PARENT)!, 0)
  data.set(decodeBase58(owner)!, 32)
  return {
    data: [btoa(String.fromCharCode(...data)), 'base64'],
    executable: false,
    lamports: 1_781_760,
    owner: NAME_PROGRAM,
    rentEpoch: U64_MAX,
    space: 128,
  }
}

const program = (): RpcAccount => ({
  data: ['', 'base64'],
  executable: true,
  lamports: 1_141_440,
  owner: 'BPFLoaderUpgradeab1e11111111111111111111111',
  rentEpoch: U64_MAX,
  space: 36,
})

const epoch = (slot: number) => Math.floor(slot / SLOTS_IN_EPOCH)
const ACTIVATION_EPOCH = 764n

function stakeAccount(): RpcAccount {
  const stake = 23_035_400_000n
  return {
    data: {
      parsed: {
        info: {
          meta: {
            authorized: { staker: DEMO_WALLET, withdrawer: DEMO_WALLET },
            lockup: { custodian: SYSTEM_PROGRAM, epoch: 0, unixTimestamp: 0 },
            rentExemptReserve: STAKE_RENT.toString(),
          },
          stake: {
            creditsObserved: 412_345_678,
            delegation: {
              activationEpoch: ACTIVATION_EPOCH.toString(),
              deactivationEpoch: U64_MAX.toString(),
              stake: stake.toString(),
              voter: VOTE_ACCOUNT,
              warmupCooldownRate: 0.25,
            },
          },
        },
        type: 'delegated',
      },
      program: 'stake',
      space: 200,
    },
    executable: false,
    lamports: stake + STAKE_RENT,
    owner: STAKE_PROGRAM,
    rentEpoch: U64_MAX,
    space: 200,
  }
}

const SOL_LAMPORTS = 46_210_000_000

function accounts(): Map<string, RpcAccount> {
  const T = DEMO_TOKEN_ACCOUNTS
  const D = DEMO_DELEGATES
  return new Map<string, RpcAccount>([
    [DEMO_WALLET, plain(SOL_LAMPORTS)],
    // Token program, in the order the RPC lists them.
    [
      T.usdc,
      tokenAccount({
        address: T.usdc,
        mint: USDC,
        amount: 1_840_000_000n,
        decimals: 6,
        delegate: { address: D.unknown, amount: 500_000_000n },
      }),
    ],
    [T.msol, tokenAccount({ address: T.msol, mint: MSOL, amount: 7_920_000_000n, decimals: 9 })],
    [
      T.jup,
      tokenAccount({
        address: T.jup,
        mint: JUP,
        amount: 1_250_000_000n,
        decimals: 6,
        delegate: { address: D.scam, amount: U64_MAX },
      }),
    ],
    [
      T.bonk,
      tokenAccount({ address: T.bonk, mint: BONK, amount: 5_000_000_000_000n, decimals: 5 }),
    ],
    [
      T.fakeUsdc,
      tokenAccount({ address: T.fakeUsdc, mint: FAKE_USDC, amount: 2_500_000_000n, decimals: 6 }),
    ],
    [T.ray, tokenAccount({ address: T.ray, mint: RAY, amount: 1_200n, decimals: 6 })],
    [
      T.gift,
      tokenAccount({ address: T.gift, mint: GIFT, amount: 1_000_000_000_000n, decimals: 9 }),
    ],
    [
      T.collectible,
      tokenAccount({
        address: T.collectible,
        mint: DEMO_COLLECTIBLE,
        amount: 1n,
        decimals: 0,
        delegate: { address: D.tensor, amount: 1n },
      }),
    ],
    // Token-2022.
    [
      T.pyusd,
      tokenAccount({
        address: T.pyusd,
        mint: PYUSD,
        amount: 25_000_000n,
        decimals: 6,
        program: 'token-2022',
      }),
    ],
    [DEMO_STAKE_ACCOUNT, stakeAccount()],
    // Mints, for telling a mint from a Wallet and for Permanent delegates.
    [USDC, mint(6, 9_100_000_000_000_000n)],
    [MSOL, mint(9, 3_100_000_000_000_000n)],
    [JUP, mint(6, 10_000_000_000_000_000n)],
    [BONK, mint(5, 8_800_000_000_000_000_000n)],
    [RAY, mint(6, 555_000_000_000_000n)],
    [FAKE_USDC, mint(6, 2_500_000_000_000_000n)],
    [GIFT, mint(9, 1_000_000_000_000_000_000n)],
    [DEMO_COLLECTIBLE, mint(0, 1n)],
    [PYUSD, mint(6, 1_000_000_000_000_000n, 'token-2022')],
    [WSOL, mint(9, 0n)],
    // The Delegates: a plain wallet, an unknown app's account, and Tensor's listing account.
    [D.scam, plain(18_400_000)],
    [D.unknown, plain(1_559_040, UNKNOWN_APP_PROGRAM, 96)],
    [D.tensor, plain(1_447_680, TENSOR_PROGRAM, 80)],
    [UNKNOWN_APP_PROGRAM, program()],
    [TENSOR_PROGRAM, program()],
    [JUPITER_PROGRAM, program()],
    [DEMO_NAMES.maria.account, nameAccount(DEMO_NAMES.maria.owner)],
    [DEMO_NAMES.gallery.account, nameAccount(DEMO_NAMES.gallery.owner)],
  ])
}

// The 10 latest transactions, newest first. Each lists its accounts with the SOL and token changes
// it made; balances before and after are worked out from today's Snapshot backwards, so they agree
// with it.

type TxSpec = {
  signature: string
  /** Unix seconds. */
  at: number
  fee: number
  err?: unknown
  logs?: string[]
  keys: { pubkey: string; signer?: boolean; writable?: boolean }[]
  /** SOL changes, fees left out, by address. */
  sol?: Record<string, number>
  tokens?: {
    account: string
    mint: string
    owner: string
    decimals: number
    delta: bigint
    program?: string
    /** The token account was made by this transaction. */
    created?: boolean
  }[]
  instructions: Instruction[]
  inner?: { index: number; instructions: Instruction[] }[]
}

const at = (iso: string) => Date.parse(iso) / 1000
const parsed = (
  programName: string,
  programId: string,
  type: string,
  info: unknown,
  stackHeight: number | null = null,
): Instruction => ({ program: programName, programId, parsed: { type, info }, stackHeight })
const raw = (
  programId: string,
  accounts: string[],
  data: string,
  stackHeight: number | null = null,
): Instruction => ({
  programId,
  accounts,
  data,
  stackHeight,
})
const budget = [
  raw(COMPUTE_BUDGET_PROGRAM, [], 'HnkkG7'),
  raw(COMPUTE_BUDGET_PROGRAM, [], '3DTZbgwsozUF'),
]

function transactionSpecs(): TxSpec[] {
  const W = DEMO_WALLET
  const T = DEMO_TOKEN_ACCOUNTS
  const D = DEMO_DELEGATES
  return [
    {
      // You swapped 2.5 SOL for 391 USDC, through Jupiter.
      signature:
        '41DkV2NpJL8Leo1QA7MEYbAqx1f6G2DBbAA1JY33LRbW5TaAWztH3akh5gdxQuCA8sgvtmpoYF9AZ79pPnRbQLFG',
      at: at('2026-12-14T13:42:00Z'),
      fee: 85_000,
      keys: [
        { pubkey: W, signer: true, writable: true },
        { pubkey: T.usdc, writable: true },
        { pubkey: POOL_SOL, writable: true },
        { pubkey: POOL_USDC, writable: true },
        { pubkey: POOL_AUTHORITY },
        { pubkey: USDC },
        { pubkey: JUPITER_PROGRAM },
        { pubkey: TOKEN_PROGRAM },
        { pubkey: SYSTEM_PROGRAM },
        { pubkey: COMPUTE_BUDGET_PROGRAM },
      ],
      sol: { [W]: -2_500_000_000, [POOL_SOL]: 2_500_000_000 },
      tokens: [
        { account: T.usdc, mint: USDC, owner: W, decimals: 6, delta: 391_000_000n },
        {
          account: POOL_USDC,
          mint: USDC,
          owner: POOL_AUTHORITY,
          decimals: 6,
          delta: -391_000_000n,
        },
      ],
      instructions: [
        ...budget,
        raw(
          JUPITER_PROGRAM,
          [TOKEN_PROGRAM, W, T.usdc, POOL_SOL, POOL_USDC, POOL_AUTHORITY, USDC],
          'PrpFmsY4d26dKbdKMAXs4neEJfS9K7r1oyS1WBR4aLFxbUKtQdM6pQHSN5w',
        ),
      ],
      inner: [
        {
          index: 2,
          instructions: [
            parsed(
              'system',
              SYSTEM_PROGRAM,
              'transfer',
              { source: W, destination: POOL_SOL, lamports: 2_500_000_000 },
              2,
            ),
            parsed(
              'spl-token',
              TOKEN_PROGRAM,
              'transfer',
              {
                source: POOL_USDC,
                destination: T.usdc,
                authority: POOL_AUTHORITY,
                amount: '391000000',
              },
              2,
            ),
          ],
        },
      ],
    },
    {
      // A friend sent you 1,200 USDC; they paid the fee. Their wallet app made sure your USDC
      // account exists first (createIdempotent), which names your Wallet in the transaction, so
      // it is in your signatures (getSignaturesForAddress lists only transactions naming you).
      signature:
        '2Ab3ErLSeLoMoumVsbTieiSdG4Up8euxesQSLQYmhUsBPpMdAKV9J9BSdpuirN8y1J7FTvJxTwc32ukyREQ3Zvn2',
      at: at('2026-12-14T12:10:00Z'),
      fee: 5_000,
      keys: [
        { pubkey: FRIEND, signer: true, writable: true },
        { pubkey: FRIEND_USDC, writable: true },
        { pubkey: T.usdc, writable: true },
        { pubkey: W },
        { pubkey: USDC },
        { pubkey: SYSTEM_PROGRAM },
        { pubkey: TOKEN_PROGRAM },
        { pubkey: ASSOCIATED_TOKEN_PROGRAM },
      ],
      tokens: [
        { account: FRIEND_USDC, mint: USDC, owner: FRIEND, decimals: 6, delta: -1_200_000_000n },
        { account: T.usdc, mint: USDC, owner: W, decimals: 6, delta: 1_200_000_000n },
      ],
      instructions: [
        parsed('spl-associated-token-account', ASSOCIATED_TOKEN_PROGRAM, 'createIdempotent', {
          source: FRIEND,
          account: T.usdc,
          wallet: W,
          mint: USDC,
          systemProgram: SYSTEM_PROGRAM,
          tokenProgram: TOKEN_PROGRAM,
        }),
        parsed('spl-token', TOKEN_PROGRAM, 'transferChecked', {
          source: FRIEND_USDC,
          mint: USDC,
          destination: T.usdc,
          authority: FRIEND,
          tokenAmount: ui(1_200_000_000n, 6),
        }),
      ],
    },
    {
      // Someone sent you a tiny amount of SOL, often bait.
      signature:
        '2z3DBzzUdA4jcAG3UxFdkLnNBruv7MKwVexz9Arx663zkWciEni6FDzBJ2FFaWMpMkzrqQJeJ8jee5nPrtBU4Qhi',
      at: at('2026-12-12T08:31:00Z'),
      fee: 5_000,
      keys: [
        { pubkey: DUST_SENDER, signer: true, writable: true },
        { pubkey: W, writable: true },
        { pubkey: SYSTEM_PROGRAM },
      ],
      sol: { [DUST_SENDER]: -1_000, [W]: 1_000 },
      instructions: [
        parsed('system', SYSTEM_PROGRAM, 'transfer', {
          source: DUST_SENDER,
          destination: W,
          lamports: 1_000,
        }),
      ],
    },
    {
      // A swap that failed: the price moved too far. Only the fee was paid.
      signature:
        '5LdtT4zs6w4buFzKALP7YG9ZQBKqNRPrvgxy3jtdYEupgVpMvUUCrfSGzAsG312NHgZMnE45WY3Qh9M1B6fDqCQr',
      at: at('2026-12-10T19:05:00Z'),
      fee: 45_000,
      err: { InstructionError: [2, { Custom: 6001 }] },
      logs: [
        `Program ${JUPITER_PROGRAM} invoke [1]`,
        'Program log: Error: SlippageToleranceExceeded',
        `Program ${JUPITER_PROGRAM} failed: custom program error: 0x1771`,
      ],
      keys: [
        { pubkey: W, signer: true, writable: true },
        { pubkey: T.usdc, writable: true },
        { pubkey: T.bonk, writable: true },
        { pubkey: JUPITER_PROGRAM },
        { pubkey: TOKEN_PROGRAM },
        { pubkey: COMPUTE_BUDGET_PROGRAM },
      ],
      instructions: [
        ...budget,
        raw(
          JUPITER_PROGRAM,
          [TOKEN_PROGRAM, W, T.usdc, T.bonk],
          'PrpFmsY4d26dKbdKMAXs4neEJfS9K7r1oyS1WBR4aLFxbUKtQdM6pQHSN5x',
        ),
      ],
    },
    {
      // A stranger airdropped 1,000 GIFT: bait. They paid for the token account and the fee.
      signature:
        '4Wd72Jj8wLpJCheeCFryVvp1uvBxHFEu9HFxaWdABujcZp3kFTvhbmhSXEPzYq6ZkfuBsAioLM1HaVnNj3NCPuRv',
      at: at('2026-12-08T03:12:00Z'),
      fee: 5_000,
      keys: [
        { pubkey: STRANGER, signer: true, writable: true },
        { pubkey: T.gift, writable: true },
        { pubkey: STRANGER_GIFT, writable: true },
        { pubkey: W },
        { pubkey: GIFT },
        { pubkey: SYSTEM_PROGRAM },
        { pubkey: TOKEN_PROGRAM },
        { pubkey: ASSOCIATED_TOKEN_PROGRAM },
      ],
      sol: { [STRANGER]: -TOKEN_ACCOUNT_RENT, [T.gift]: TOKEN_ACCOUNT_RENT },
      tokens: [
        {
          account: T.gift,
          mint: GIFT,
          owner: W,
          decimals: 9,
          delta: 1_000_000_000_000n,
          created: true,
        },
        {
          account: STRANGER_GIFT,
          mint: GIFT,
          owner: STRANGER,
          decimals: 9,
          delta: -1_000_000_000_000n,
        },
      ],
      instructions: [
        parsed('spl-associated-token-account', ASSOCIATED_TOKEN_PROGRAM, 'createIdempotent', {
          source: STRANGER,
          account: T.gift,
          wallet: W,
          mint: GIFT,
          systemProgram: SYSTEM_PROGRAM,
          tokenProgram: TOKEN_PROGRAM,
        }),
        parsed('spl-token', TOKEN_PROGRAM, 'transfer', {
          source: STRANGER_GIFT,
          destination: T.gift,
          authority: STRANGER,
          amount: '1000000000000',
        }),
      ],
    },
    {
      // You staked 23 SOL with a validator, in a new Stake account.
      signature:
        '2hbga2Uw7cVSHkPrmfdtvW6QRZnoCHSvyGg9KdLR3nqPJDE7677EtkYgaWN9MSLEq6VVytQHaihXRj536hdnYsMX',
      at: at('2026-12-05T10:20:00Z'),
      fee: 10_000,
      keys: [
        { pubkey: W, signer: true, writable: true },
        { pubkey: DEMO_STAKE_ACCOUNT, signer: true, writable: true },
        { pubkey: VOTE_ACCOUNT },
        { pubkey: SYSTEM_PROGRAM },
        { pubkey: STAKE_PROGRAM },
        { pubkey: RENT_SYSVAR },
        { pubkey: CLOCK_SYSVAR },
        { pubkey: STAKE_HISTORY_SYSVAR },
        { pubkey: STAKE_CONFIG },
      ],
      sol: { [W]: -23_002_282_880, [DEMO_STAKE_ACCOUNT]: 23_002_282_880 },
      instructions: [
        parsed('system', SYSTEM_PROGRAM, 'createAccount', {
          source: W,
          newAccount: DEMO_STAKE_ACCOUNT,
          lamports: 23_002_282_880,
          space: 200,
          owner: STAKE_PROGRAM,
        }),
        parsed('stake', STAKE_PROGRAM, 'initialize', {
          stakeAccount: DEMO_STAKE_ACCOUNT,
          rentSysvar: RENT_SYSVAR,
          authorized: { staker: W, withdrawer: W },
          lockup: { unixTimestamp: 0, epoch: 0, custodian: SYSTEM_PROGRAM },
        }),
        parsed('stake', STAKE_PROGRAM, 'delegate', {
          stakeAccount: DEMO_STAKE_ACCOUNT,
          voteAccount: VOTE_ACCOUNT,
          clockSysvar: CLOCK_SYSVAR,
          stakeHistorySysvar: STAKE_HISTORY_SYSVAR,
          stakeConfigAccount: STAKE_CONFIG,
          stakeAuthority: W,
        }),
      ],
    },
    {
      // You gave claim-jup-drop.xyz an unlimited Permission on your JUP (the demo's example scam).
      signature:
        '4KPhDPDEuggTNDm9r4vqoizamJkUc4Bz8smjuYcEucBy9J5zjUsRZPiEemLiNMRYzNAmkzFiqpr1YncXqBfwLP2e',
      at: at('2026-11-28T16:47:00Z'),
      fee: 5_000,
      keys: [
        { pubkey: W, signer: true, writable: true },
        { pubkey: T.jup, writable: true },
        { pubkey: D.scam },
        { pubkey: TOKEN_PROGRAM },
      ],
      instructions: [
        parsed('spl-token', TOKEN_PROGRAM, 'approve', {
          source: T.jup,
          delegate: D.scam,
          owner: W,
          amount: U64_MAX.toString(),
        }),
      ],
    },
    {
      // You sent 0.5 SOL.
      signature:
        '4NvNPwtMHmazQZELXZiR1aPTjarahArrhCrytuN7stepMJ337xz2EmpFVWCVU4LWvfMTKFSEzbCiEL1p5f1eBo6j',
      at: at('2026-11-20T09:15:00Z'),
      fee: 5_000,
      keys: [
        { pubkey: W, signer: true, writable: true },
        { pubkey: RECIPIENT, writable: true },
        { pubkey: SYSTEM_PROGRAM },
      ],
      sol: { [W]: -500_000_000, [RECIPIENT]: 500_000_000 },
      instructions: [
        parsed('system', SYSTEM_PROGRAM, 'transfer', {
          source: W,
          destination: RECIPIENT,
          lamports: 500_000_000,
        }),
      ],
    },
    {
      // An unknown app asked for a Permission on 500 USDC, inside its own instruction.
      signature:
        '5KbS2VnWphYCv1raboZT8MPLgrNrgSBpHSMSwvaqooVGsRVfWKk4574zieAeNTsiTnGW4QZvjfSYd6peJm3uxH6b',
      at: at('2026-10-03T18:02:00Z'),
      fee: 5_000,
      keys: [
        { pubkey: W, signer: true, writable: true },
        { pubkey: T.usdc, writable: true },
        { pubkey: D.unknown, writable: true },
        { pubkey: USDC },
        { pubkey: UNKNOWN_APP_PROGRAM },
        { pubkey: TOKEN_PROGRAM },
      ],
      instructions: [
        raw(UNKNOWN_APP_PROGRAM, [W, T.usdc, D.unknown, USDC, TOKEN_PROGRAM], '6YkZ3Hn9wqP2b'),
      ],
      inner: [
        {
          index: 0,
          instructions: [
            parsed(
              'spl-token',
              TOKEN_PROGRAM,
              'approveChecked',
              {
                source: T.usdc,
                mint: USDC,
                delegate: D.unknown,
                owner: W,
                tokenAmount: ui(500_000_000n, 6),
              },
              2,
            ),
          ],
        },
      ],
    },
    {
      // You listed Mad Lads #4127 on Tensor, which takes a Permission on it while it is listed.
      signature:
        '4DnT285qEGjjwnesSFdB32g3b6KVwQT9aqtLUwdYAArBiAnuCiqwYDTdCKVeqMqn7EhdQej5RRntdUSRpnM2jfQL',
      at: at('2026-09-14T21:30:00Z'),
      fee: 5_000,
      keys: [
        { pubkey: W, signer: true, writable: true },
        { pubkey: T.collectible, writable: true },
        { pubkey: D.tensor, writable: true },
        { pubkey: DEMO_COLLECTIBLE },
        { pubkey: TENSOR_PROGRAM },
        { pubkey: TOKEN_PROGRAM },
        { pubkey: SYSTEM_PROGRAM },
      ],
      sol: { [W]: -1_447_680, [D.tensor]: 1_447_680 },
      instructions: [
        raw(
          TENSOR_PROGRAM,
          [W, T.collectible, D.tensor, DEMO_COLLECTIBLE, TOKEN_PROGRAM],
          '3Bxs4Bc3VYuGVB19',
        ),
      ],
      inner: [
        {
          index: 0,
          instructions: [
            parsed(
              'spl-token',
              TOKEN_PROGRAM,
              'approve',
              { source: T.collectible, delegate: D.tensor, owner: W, amount: '1' },
              2,
            ),
          ],
        },
      ],
    },
  ]
}

const OTHER_LAMPORTS = 5_000_000_000

/** Builds the transactions, working each account's balances backwards from today. */
function transactions(known: Map<string, RpcAccount>): ParsedTransaction[] {
  const sol = new Map<string, number>()
  const tokens = new Map<string, bigint>()
  const solNow = (address: string) => {
    const account = known.get(address)
    return sol.get(address) ?? (account ? Number(account.lamports) : OTHER_LAMPORTS)
  }
  const tokenNow = (address: string) => {
    if (tokens.has(address)) return tokens.get(address)!
    const info = (known.get(address)?.data as { parsed?: { info?: { tokenAmount?: UiAmount } } })
      ?.parsed?.info
    return BigInt(info?.tokenAmount?.amount ?? '5000000000000')
  }

  return transactionSpecs().map((spec, n) => {
    const payer = spec.keys[0]!.pubkey
    const post: number[] = []
    const pre: number[] = []
    for (const { pubkey } of spec.keys) {
      const after = solNow(pubkey)
      const before = after - (spec.sol?.[pubkey] ?? 0) + (pubkey === payer ? spec.fee : 0)
      post.push(after)
      pre.push(before)
      sol.set(pubkey, before)
    }
    const preTokenBalances: TokenBalance[] = []
    const postTokenBalances: TokenBalance[] = []
    for (const change of spec.tokens ?? []) {
      const accountIndex = spec.keys.findIndex((k) => k.pubkey === change.account)
      const after = tokenNow(change.account)
      const before = after - change.delta
      tokens.set(change.account, before)
      const balance = (amount: bigint): TokenBalance => ({
        accountIndex,
        mint: change.mint,
        owner: change.owner,
        programId: change.program ?? TOKEN_PROGRAM,
        uiTokenAmount: ui(amount, change.decimals),
      })
      postTokenBalances.push(balance(after))
      if (!change.created) preTokenBalances.push(balance(before))
    }
    const slot = DEMO_SLOT - Math.round((DEMO_NOW - spec.at) / 0.4)
    return {
      slot,
      blockTime: spec.at,
      version: 0,
      meta: {
        err: spec.err ?? null,
        status: spec.err ? { Err: spec.err } : { Ok: null },
        fee: spec.fee,
        preBalances: pre,
        postBalances: post,
        preTokenBalances,
        postTokenBalances,
        innerInstructions: spec.inner ?? [],
        logMessages: spec.logs ?? [],
        rewards: [],
        computeUnitsConsumed: 48_000 + n * 1_731,
        loadedAddresses: { readonly: [], writable: [] },
      },
      transaction: {
        signatures:
          spec.keys[1]?.signer === true
            ? [spec.signature, `${spec.signature.slice(0, -4)}St4k`]
            : [spec.signature],
        message: {
          accountKeys: spec.keys.map((k) => ({
            pubkey: k.pubkey,
            signer: k.signer === true,
            writable: k.writable === true,
            source: 'transaction',
          })),
          instructions: spec.instructions,
          recentBlockhash: BLOCKHASHES[n % BLOCKHASHES.length]!,
          addressTableLookups: [],
        },
      },
    }
  })
}

function assets(): Map<string, DasAsset> {
  return new Map([
    [
      DEMO_COLLECTIBLE,
      {
        interface: 'V1_NFT',
        id: DEMO_COLLECTIBLE,
        content: { metadata: { name: 'Mad Lads #4127', symbol: 'MAD' }, links: {} },
        ownership: {
          owner: DEMO_WALLET,
          delegated: true,
          delegate: DEMO_DELEGATES.tensor,
          frozen: false,
          ownership_model: 'single',
        },
        burnt: false,
        mutable: true,
      },
    ],
  ])
}

/** A fresh, changeable copy of the Demo wallet's Snapshot. */
export function createDemoSnapshot(): DemoSnapshot {
  const known = accounts()
  const slot = DEMO_SLOT
  return {
    wallet: DEMO_WALLET,
    accounts: known,
    epoch: {
      absoluteSlot: slot,
      blockHeight: 309_755_120,
      epoch: epoch(slot),
      slotIndex: slot - epoch(slot) * SLOTS_IN_EPOCH,
      slotsInEpoch: SLOTS_IN_EPOCH,
      transactionCount: 412_908_771_250,
    },
    transactions: transactions(known),
    assets: assets(),
  }
}
