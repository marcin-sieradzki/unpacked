// Seam 5 (docs/testing-seams.md): the Activity model. Parsed transactions and the Wallet's
// address in, plain sentences and fees out (ADR 0015). Pure: transactions are built by hand here.
import { describe, expect, it } from 'vitest'
import type { TokenInfo } from '../adapters/jupiter-tokens.ts'
import type {
  Instruction,
  TokenAccount,
  TokenBalance,
  Transaction,
} from '../adapters/solana-reader.ts'
import { describeActivity, type ActivityContext } from './activity.ts'

const ME = '7Fq3dGMdXn4LZfh1WnNwmrSQaNt6Fb3JYm1CQKxNpVrB'
const FRIEND = '9zgzjTUk44cV7jRERwAFA4xpjFEt1oP8hwDnq1hYo2dF'
const POOL = '7jkpbEmtRgYCLU4s2XVhEiavoRQ65Tk3BJLAGkoFhQgV'
const APP = '6dKA8RPEi71bnpTAyYfhrTk3hwuNYmk36sTPot1bnpQD'
const STAKE = '4JMVqSigA1HL1koYa5c8DYmuA2DkN5hu4CSERRLmhFLE'
const USDC = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v'
const JUP = 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN'
const WSOL = 'So11111111111111111111111111111111111111112'
const GIFT = 'A2mRG6Qq4h9FAqAiwp4a4SR6r2mFXp7eKXevCDD45vVW'
const MY_USDC = 'DEdycSZFZrJRxDP4sSpJ8W58hF4uUbRkaDVCdDCVRtXQ'
const MY_JUP = 'H3zAaEW4SuqkrBEqvKftdvRsHuTEpHTWLTazXzj7duEE'
const THEIR_USDC = 'CgydmUPUzTDX2cr3vShXte9K7uteeSZpUxXXymupKMy6'
const U64_MAX = 18_446_744_073_709_551_615n

const info = (mint: string, symbol: string, usdPrice: number | null, verified = true) =>
  ({
    mint,
    name: symbol,
    symbol,
    icon: null,
    decimals: 6,
    verified,
    tags: [],
    usdPrice,
    mcap: null,
  }) satisfies TokenInfo

const myJupAccount: TokenAccount = {
  address: MY_JUP,
  mint: JUP,
  program: 'token',
  amount: 1_250_000_000n,
  decimals: 6,
  delegate: null,
  delegatedAmount: 0n,
}

const context: ActivityContext = {
  wallet: ME,
  // SOL at $150.
  tokens: new Map([
    [WSOL, info(WSOL, 'SOL', 150)],
    [USDC, info(USDC, 'USDC', 1)],
    [GIFT, info(GIFT, 'GIFT', null, false)],
  ]),
  accounts: [myJupAccount],
}

type Change = { account: string; owner?: string; mint?: string; decimals?: number; delta: bigint }

/** A transaction from what it changed: SOL by account (fee left out), tokens by Token account. */
function tx({
  payer = ME,
  fee = 5_000n,
  failed = false,
  sol = {},
  tokens = [],
  instructions = [],
  others = [],
}: {
  payer?: string
  fee?: bigint
  failed?: boolean
  sol?: Record<string, bigint>
  tokens?: Change[]
  instructions?: Instruction[]
  others?: string[]
}): Transaction {
  const accounts = [
    ...new Set([payer, ...Object.keys(sol), ...tokens.map((t) => t.account), ...others]),
  ]
  const pre = accounts.map(() => 10_000_000_000n)
  const post = accounts.map((a, i) => pre[i]! + (sol[a] ?? 0n) - (a === payer ? fee : 0n))
  const balance = (t: Change, amount: bigint): TokenBalance => ({
    accountIndex: accounts.indexOf(t.account),
    mint: t.mint ?? USDC,
    owner: t.owner ?? ME,
    amount,
    decimals: t.decimals ?? 6,
  })
  return {
    signature: 'sig1',
    at: 1_797_255_720,
    failed,
    fee,
    accounts,
    preBalances: pre,
    postBalances: post,
    preTokenBalances: tokens.map((t) => balance(t, 5_000_000_000n)),
    postTokenBalances: tokens.map((t) => balance(t, 5_000_000_000n + t.delta)),
    instructions,
  }
}

const parsed = (program: string, type: string, info: Record<string, unknown>): Instruction => ({
  programId: program,
  program,
  type,
  info,
})

describe('Activity model', () => {
  it('says what was sent, and the Network fee in SOL and about USD when the Wallet paid it', () => {
    const entry = describeActivity(
      tx({ sol: { [ME]: -500_000_000n, [FRIEND]: 500_000_000n } }),
      context,
    )
    expect(entry).toMatchObject({
      kind: 'sent',
      text: 'You sent 0.5 SOL to 9zgz…o2dF.',
      cost: 'Network fee 0.000005 SOL, less than 1¢',
      flagged: false,
      link: null,
    })
  })

  it('says what was received and from whom, free for the Wallet when someone else paid', () => {
    const entry = describeActivity(
      tx({
        payer: FRIEND,
        tokens: [
          { account: THEIR_USDC, owner: FRIEND, delta: -1_200_000_000n },
          { account: MY_USDC, delta: 1_200_000_000n },
        ],
      }),
      context,
    )
    expect(entry).toMatchObject({
      kind: 'received',
      text: 'You received 1,200 USDC from 9zgz…o2dF.',
      cost: 'Free for you',
      flagged: false,
    })
  })

  it('tells a swap as A for B, wrapped SOL counted as SOL, the fee in about cents', () => {
    const entry = describeActivity(
      tx({
        fee: 85_000n,
        sol: { [ME]: -2_500_000_000n, [POOL]: 2_500_000_000n },
        tokens: [{ account: MY_USDC, delta: 391_000_000n }],
      }),
      context,
    )
    expect(entry).toMatchObject({
      kind: 'swapped',
      text: 'You swapped 2.5 SOL for 391 USDC.',
      cost: 'Network fee 0.000085 SOL, about 1¢',
    })
  })

  it.each([
    ['a sliver of SOL', tx({ payer: FRIEND, sol: { [FRIEND]: -1_000n, [ME]: 1_000n } })],
    [
      'an Unverified token without a price',
      tx({
        payer: FRIEND,
        tokens: [{ account: 'giftAcct', mint: GIFT, decimals: 9, delta: 1_000_000_000_000n }],
      }),
    ],
    [
      'a token worth less than a cent',
      tx({ payer: FRIEND, tokens: [{ account: MY_USDC, delta: 4_000n }] }),
    ],
  ])('tells %s sent by a stranger as a tiny amount, often bait', (_label, transaction) => {
    expect(describeActivity(transaction, context)).toMatchObject({
      kind: 'tiny-incoming',
      text: 'Someone sent you a tiny amount, often bait. Don’t open links that come with it.',
      cost: 'Free for you',
      flagged: true,
    })
  })

  it('leaves out the SOL kept aside for a new token box in a swap', () => {
    const entry = describeActivity(
      tx({
        sol: { [ME]: -2_039_280n },
        tokens: [
          { account: MY_USDC, delta: -10_000_000n },
          { account: MY_JUP, mint: JUP, delta: 8_000_000n },
        ],
      }),
      context,
    )
    expect(entry.text).toBe('You swapped 10 USDC for 8 JUP.')
  })

  it('flags a Permission given for all of a token, named through the Wallet’s Token account', () => {
    const TOKEN = 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA'
    const entry = describeActivity(
      tx({
        others: [MY_JUP, APP],
        instructions: [
          parsed(TOKEN, 'approve', {
            source: MY_JUP,
            delegate: APP,
            owner: ME,
            amount: U64_MAX.toString(),
          }),
        ],
      }),
      context,
    )
    expect(entry).toMatchObject({
      kind: 'permission-given',
      text: 'You gave an app (6dKA…npQD) permission to move all of your JUP.',
      cost: 'Network fee 0.000005 SOL, less than 1¢',
      flagged: true,
    })
  })

  it('flags a Permission for part of a token, given inside another app’s instruction', () => {
    const TOKEN = 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA'
    const entry = describeActivity(
      tx({
        others: [MY_USDC, APP],
        instructions: [
          { programId: POOL, program: null, type: null, info: null },
          parsed(TOKEN, 'approveChecked', {
            source: MY_USDC,
            mint: USDC,
            delegate: APP,
            owner: ME,
            tokenAmount: { amount: '500000000', decimals: 6 },
          }),
        ],
      }),
      context,
    )
    expect(entry).toMatchObject({
      kind: 'permission-given',
      text: 'You gave an app (6dKA…npQD) permission to move up to 500 USDC.',
      flagged: true,
    })
  })

  it('says a Permission was taken back', () => {
    const TOKEN = 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA'
    const entry = describeActivity(
      tx({
        others: [MY_JUP],
        instructions: [parsed(TOKEN, 'revoke', { source: MY_JUP, owner: ME })],
      }),
      context,
    )
    expect(entry).toMatchObject({
      kind: 'permission-taken-back',
      text: 'You took back an app’s permission to move your JUP.',
      flagged: false,
    })
  })

  it('says how much SOL was staked, without the part kept aside for the Stake account', () => {
    const STAKE_PROGRAM = 'Stake11111111111111111111111111111111111111'
    const entry = describeActivity(
      tx({
        fee: 10_000n,
        sol: { [ME]: -23_002_282_880n, [STAKE]: 23_002_282_880n },
        instructions: [
          parsed('11111111111111111111111111111111', 'createAccount', {
            source: ME,
            newAccount: STAKE,
            lamports: 23_002_282_880,
            space: 200,
            owner: STAKE_PROGRAM,
          }),
          parsed(STAKE_PROGRAM, 'delegate', { stakeAccount: STAKE, stakeAuthority: ME }),
        ],
      }),
      context,
    )
    expect(entry).toMatchObject({ kind: 'staked', text: 'You staked 23 SOL with a validator.' })
  })

  it('says a transaction failed, with the fee it still cost', () => {
    const entry = describeActivity(tx({ failed: true, fee: 45_000n }), context)
    expect(entry).toMatchObject({
      kind: 'failed',
      text: 'Something you tried didn’t go through, so nothing moved.',
      cost: 'Network fee 0.000045 SOL, less than 1¢',
    })
  })

  it('says something else happened, with a Solscan link, when it can’t be put in words', () => {
    const entry = describeActivity(
      tx({
        tokens: [
          { account: MY_USDC, delta: -10_000_000n },
          { account: MY_JUP, mint: JUP, delta: -8_000_000n },
        ],
      }),
      context,
    )
    expect(entry).toMatchObject({
      kind: 'other',
      text: 'Something else happened that Unpacked can’t put in plain words yet.',
      link: 'https://solscan.io/tx/sig1',
      flagged: false,
    })
  })
})
