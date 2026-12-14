// Every word Unpacked shows, in one place: plain words for someone new to crypto. Never "SPL",
// "delegate", "PDA" or "lamports" on screen (CLAUDE.md). Any layer may import this module; it
// imports nothing.

export const brand = {
  name: 'Unpacked',
  tagline: 'Your wallet, explained in plain words',
}

export const header = {
  connect: 'Connect wallet',
  connectShort: 'Connect',
  connectLabel: 'Connect wallet',
  themeTo: (theme: 'light' | 'dark') => `Switch to ${theme} theme`,
  connectedLabel: (short: string) => `Wallet ${short}, disconnect`,
  demo: 'Demo wallet',
  demoLabel: 'Demo wallet, exit demo',
  code: 'Code on GitHub',
  site: 'marcinsieradzki.com',
  siteLabel: "Marcin Sieradzki's site",
}

export const footer = {
  about:
    'A portfolio project by Marcin Sieradzki. Unaudited, and it never asks for your secret phrase.',
}

export const links = {
  code: 'https://github.com/marcin-sieradzki/unpacked',
  site: 'https://www.marcinsieradzki.com',
}

export const connect = {
  title: 'Connect a wallet',
  lead: 'Unpacked asks your wallet for its address only. Nothing can move without you saying yes in the wallet.',
  close: 'Close',
  waiting: (wallet: string) => `Say yes in ${wallet} to share your address…`,
  rejected: (wallet: string) =>
    `You said no in ${wallet}, so nothing was shared. Try again any time.`,
  failed: (wallet: string) => `${wallet} didn't answer. Unlock it and try again.`,
  noneTitle: 'No Solana wallet in this browser yet',
  noneDesk:
    'Install Phantom, then come back to this page. Or look around with the demo wallet first.',
  nonePhone:
    'Open Unpacked inside the Phantom app to connect. Or look around with the demo wallet.',
  getPhantom: 'Get Phantom',
  openInPhantom: 'Open in Phantom',
  demo: 'Try with a demo wallet',
  safe: 'Unpacked never asks for your secret phrase.',
}

export const demo = {
  strip: 'Demo wallet · nothing is sent',
  more: 'Example coins and apps. Tap anything, take a permission back: it is all simulated.',
  pricesFrom: (date: string) => `Prices from ${date}.`,
  exit: 'Exit demo',
}

/** An ISO date as people read it: 2026-12-14 → Dec 14, 2026. */
export const readableDate = (iso: string) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  })

export const mine = {
  lookingAt: (short: string) => `You're looking at ${short}, not your connected wallet.`,
  show: 'Show my wallet',
}

export const field = {
  label: 'Wallet address or .sol name',
  placeholder: 'Paste an address or .sol name',
  lookUp: 'Look it up',
  invalid: "That doesn't look like a Solana address",
  /** A .sol name held as a Collectible has no Wallet behind it to explain (ADR 0014). */
  collectible: 'This name is held as a collectible; paste the address instead',
  unknownName: 'No wallet has that .sol name yet',
}

export const start = {
  eyebrow: 'Start here',
  title: 'What is in this wallet? Ask in plain words.',
  lead: 'Paste any Solana address. Unpacked tells you what each coin is, which apps can still move your tokens, and what happened lately. Looking never needs a password or a seed phrase.',
  connect: 'Or connect',
  demo: 'Try with a demo wallet',
  demoNote:
    'No wallet yet? The demo wallet is filled with example coins and apps, so you can try every part. Nothing is sent.',
  trust: 'Unpacked never asks for your secret phrase. Looking up is read-only.',
  peekTitle: 'A wallet, unpacked',
  peekExample: 'example',
  peek: [
    { name: 'USDC, a digital dollar', short: 'Meant to always be worth $1.', feel: 'Steady' },
    { name: 'SOL', short: "Solana's own money.", feel: 'Moves with crypto' },
    { name: 'BONK, a meme coin', short: 'A joke coin with a dog mascot.', feel: 'Very jumpy' },
  ],
  peekPermission: 'An app can still move all of your JUP',
  peekTakeBack: 'Take it back',
}

export const shows = {
  title: 'What Unpacked shows you',
  items: [
    {
      title: 'What you own',
      text: 'Every coin: what it is, how steady it is and what you can do with it.',
    },
    {
      title: 'Apps that can move your tokens',
      text: 'Which apps still hold a permission, and a button to take it back.',
    },
    {
      title: 'What happened lately',
      text: 'Your recent actions in plain words, with what each one cost.',
    },
  ],
}

export const words = {
  title: "Words you'll see",
  list: [
    {
      word: 'Network fee',
      text: 'A tiny payment, usually less than a cent, to the computers that run Solana. Every action pays one, so keep a little SOL.',
    },
    {
      word: 'Stablecoin',
      text: 'A coin built to keep the same value as a normal currency, usually $1. USDC is one.',
    },
    {
      word: 'Staking',
      text: 'Lending your SOL to help run the network, in return for a small reward. You can take it back.',
    },
    {
      word: 'Liquid staking token',
      text: 'A coin you get for staked SOL, like mSOL or JitoSOL. It slowly grows in SOL value and you can swap it back any time.',
    },
    {
      word: 'Seed phrase',
      text: '12 or 24 words that ARE your wallet. Anyone who has them can take everything. Never type them into a website.',
    },
    {
      word: 'Signing',
      text: 'Saying yes to an action with your wallet. Read what you sign: it can send coins or give an app permission.',
    },
    {
      word: 'Permission',
      text: 'The right you gave an app to move some of one token later, without asking you again. You can take it back.',
    },
    {
      word: 'Verified token',
      text: 'Jupiter checked that it is the real coin of that name. Verified does not mean safe or a good buy.',
    },
  ],
}

export const wallet = {
  loading: 'Reading this wallet…',
  /** How long ago the Snapshot was read, in seconds, as "checked 3 minutes ago". */
  checked: (seconds: number) => {
    if (seconds < 60) return 'checked just now'
    const [count, unit] =
      seconds < 3_600
        ? [Math.floor(seconds / 60), 'minute']
        : seconds < 86_400
          ? [Math.floor(seconds / 3_600), 'hour']
          : [Math.floor(seconds / 86_400), 'day']
    return `checked ${count} ${unit}${count === 1 ? '' : 's'} ago`
  },
  refresh: 'Refresh',
  refreshing: 'Refreshing…',
  ownTitle: 'What you own',
  ownLead: 'Tap a coin to see what it is and what you can do with it.',
}

/** The short form of an address, as 7Fq3…pVrB. */
export const shortAddress = (address: string) => `${address.slice(0, 4)}…${address.slice(-4)}`

/** Steadiness in words; never colour alone (ADR 0012). */
export const steadiness = {
  steady: 'Steady',
  'moves-with-crypto': 'Moves with crypto',
  jumpy: 'Jumpy',
  'very-jumpy': 'Very jumpy',
  'not-verified': 'Not verified',
  'cant-check': "Can't check right now",
} as const

/** Words for a token outside the Token guide, by its category (ADR 0003). */
export const category = {
  stablecoin: (symbol: string) => ({
    what: `${symbol} is a digital dollar, meant to always be worth $1.`,
    more: 'A company holds money or bonds to back every coin, so its price stays near $1 while the rest of crypto moves. How safe it is depends on that company.',
    tips: ['Send it like a bank transfer'],
  }),
  liquidStaking: () => ({
    what: 'Staked SOL. It slowly grows by a few percent a year.',
    more: 'You, or an app for you, gave SOL to a staking app, which stakes it with the computers that run Solana. In return you hold this token, which you can usually swap back to SOL at any time.',
    tips: ['Swap back to SOL any time'],
  }),
  verified: (symbol: string) => ({
    what: `Jupiter checked that this is the real ${symbol}. That does not make it safe.`,
    more: 'Verified means it is the real token of that name, not that it is a good buy. Unpacked has no words of its own for it yet, so look it up before you buy more.',
    tips: ['Only keep what you can lose'],
  }),
  unverified: () => ({
    what: 'Nobody has checked this token. Anyone can make one with any name.',
    more: 'Its name and price can say anything, so Unpacked leaves it out of the total. Strangers send tokens like this as bait: never open a link in its name or try to sell it on a site you don’t know.',
    tips: ['Ignore it, or hide it in your wallet app'],
  }),
  unchecked: () => ({
    what: "Unpacked can't check this token right now.",
    more: 'Its name, logo and price come from Jupiter, which did not answer. Try again in a moment.',
    tips: [],
  }),
}

/** The Wallet's total, rounded as "about": $16,480. */
export function aboutUsd(total: number): string {
  const step = total < 1_000 ? 1 : total < 100_000 ? 10 : 10 ** (Math.floor(Math.log10(total)) - 2)
  const rounded = Math.round(total / step) * step
  return `$${rounded.toLocaleString('en-US', { maximumFractionDigits: 0 })}`
}

const appCount = (apps: number) => (apps === 1 ? '1 app' : `${apps} apps`)

export const summary = {
  label: 'Summary',
  empty: 'There is nothing in this wallet right now.',
  adding: 'Adding up this wallet…',
  unavailable: (coins: number) =>
    `Prices are unavailable right now, so this wallet can't be added up. It holds ${coins === 1 ? '1 coin' : `${coins} coins`}.`,
  lessThanADollar: 'This wallet holds less than $1.',
  total: (total: number, largest: string, mostly: boolean) =>
    `This wallet holds about ${aboutUsd(total)}. ${mostly ? `Most of it is in ${largest}.` : `${largest} is its largest part.`}`,
  /** Joins the app count onto a sentence: "…in SOL, and 3 apps can still move some of your tokens." */
  withApps: (sentence: string, apps: number) =>
    apps === 0
      ? sentence
      : sentence.endsWith('.')
        ? `${sentence.slice(0, -1)}, and ${appCount(apps)} can still move some of your tokens.`
        : `${sentence} ${appCount(apps)} can still move some of your tokens.`,
  staked: (staked: number) => `${aboutUsd(staked)} of it is staked.`,
  allStaked: (total: number) => `This wallet holds about ${aboutUsd(total)}, all of it staked SOL.`,
  steadyTile: 'Steady (dollars)',
  checkTile: 'Things to check',
  /** Until Permissions are read. */
  checkPending: '—',
  checkPendingLabel: 'Not checked yet',
  noValue: '—',
}

/** Permissions (ADR 0004): which apps can move the Wallet's tokens, in plain words. */
export const permissions = {
  title: 'Apps that can move your tokens',
  lead: 'When you approve some apps, they keep permission to move a token later. Take it back if you don’t use the app any more.',
  checking: 'Checking which apps can move your tokens…',
  none: 'No token permissions found.',
  noneMore:
    'Unpacked checks permissions on tokens. Apps can hold other kinds of access it can’t see.',
  unknownApp: (short: string) => `An app at ${short}`,
  /** Said before each Permission to screen readers, since the dot's colour says it to the eye. */
  level: { red: 'Needs a look.', amber: 'Worth a look.', green: 'Expected.' },
  allOf: (symbol: string, unlimited: boolean) =>
    `Can move all of your ${symbol}${unlimited ? ', with no limit' : ''}.`,
  upTo: (amount: string, symbol: string) => `Can move up to ${amount} ${symbol}.`,
  later: (amount: string | null, symbol: string) =>
    amount === null
      ? `Can move any ${symbol} that arrives later, with no limit.`
      : `Can move up to ${amount} ${symbol} that arrives later.`,
  listed: (name: string) => `Can move ${name} while it is listed for sale.`,
  collectible: (name: string | null) => `Can move ${name ?? 'one of your collectibles'}.`,
  approvedOn: (date: string) => `Approved on ${date}.`,
  approvedLongAgo: 'Approved some time ago.',
  approvedLooking: 'Checking when it was approved…',
  /** Demo only (ADR 0009): production never calls anything a scam (ADR 0004). */
  reported: 'This site is reported as a scam.',
  takeBack: 'Take permission back',
  cancelListing: 'Cancel listing',
  connectToTakeBack: 'Connect this wallet to take it back',
  takeBackAll: (count: number) => `Take back all ${count}`,
}

/** Taking a Permission back (ADR 0005): the confirm sheet and each state of the row. */
export const revoke = {
  title: 'Take this permission back?',
  titleAll: (count: number) => `Take back ${count} permissions?`,
  /** What the wallet will show, said before it does (ADR 0005). */
  onlyRemoves: 'This only removes a permission. Nothing is sent.',
  whatThenAll: 'The apps can’t move these tokens any more. Your tokens stay where they are.',
  whatThen: 'The app can’t move this token any more. Your tokens stay where they are.',
  approveIn: (demo: boolean) =>
    demo
      ? 'The demo wallet will ask you to approve it.'
      : 'Your wallet will ask you to approve it. It costs a network fee of 0.000005 SOL, a tiny fraction of a cent.',
  confirm: 'Take it back',
  confirmAll: (count: number) => `Take back ${count}`,
  cancel: 'Not now',
  close: 'Close',
  checking: 'Checking it with Solana…',
  waiting: 'Approve it in your wallet…',
  confirming: 'Taking it back on Solana…',
  done: 'Permission taken back.',
  rejected: 'You said no in your wallet, so nothing changed.',
  failed: {
    'would-fail': 'Solana turned it down, so nothing changed.',
    wallet: 'Your wallet couldn’t send it, so nothing changed.',
    connection: 'The Solana connection is busy. Refresh in a moment to see if it went through.',
  },
  expired: 'It took too long, so Solana dropped it and nothing changed.',
  tryAgain: 'Try again',
}

/** The Demo wallet's own prompt (ADR 0009): Unpacked's look, never Phantom's. */
export const demoPrompt = {
  name: 'Demo wallet',
  title: 'Approve this request?',
  from: 'Unpacked asks to',
  what: (count: number) =>
    count === 1 ? 'Take back 1 permission' : `Take back ${count} permissions`,
  change: 'Apps lose permission to move these tokens. No tokens move.',
  fee: 'Network fee',
  feeValue: '0.000005 SOL',
  pretend: 'A pretend wallet: nothing is really sent.',
  approve: 'Approve',
  reject: 'Reject',
}

export const holdings = {
  /** Under a Holding whose token has a Permanent delegate (ADR 0004). */
  creatorCanMove: 'The token’s creator can always move it.',
  youHave: 'You have',
  ofWallet: (share: string) => `${share} of this wallet`,
  notCounted: 'not counted in the total',
  pricesUnavailable: 'Prices are unavailable right now.',
  smallTitle: 'Small and unknown tokens',
  smallWhat: (count: number) =>
    `${count === 1 ? '1 token' : `${count} tokens`} worth less than a cent, or that nobody has checked.`,
  smallMore:
    'Strangers often send tokens like these as bait. Never open a link in their names, and never try to sell them on a site you don’t know. They are not counted in the total.',
  collectibles: (count: number) =>
    `Plus ${count === 1 ? '1 collectible' : `${count} collectibles`}: one-of-a-kind tokens, often art. Unpacked counts them but doesn’t list them.`,
}

/**
 * Odd input, errors and an empty Wallet (ADR 0015): each says what the address is in plain words
 * and what to do next.
 */
export const notice = {
  mint: {
    title: 'This is a coin, not a wallet',
    text: 'This address is where Solana keeps the rules of one coin: how many exist and who can make more. It holds nothing itself. Paste the address of a wallet that holds the coin instead.',
  },
  program: {
    title: 'This is an app, not a wallet',
    text: 'This address is code that runs on Solana, the inside of an app. It doesn’t own coins the way a wallet does. Paste a wallet’s address instead.',
  },
  'token-account': {
    title: 'This is one coin inside a wallet',
    text: 'A wallet keeps each coin in a small box of its own, and this address is one of those boxes. Look up the wallet that owns it to see everything it holds.',
  },
  ownedBy: 'Owned by',
  lookUpOwner: 'Look up the wallet that owns it',
  'app-account': {
    title: 'This belongs to an app, not a person',
    text: 'This address is a record an app keeps on Solana, such as staked SOL or a trade in progress. There is no wallet here to explain. Paste a wallet’s address instead.',
  },
  empty: {
    title: 'There is nothing in this wallet right now',
    text: 'This address has no SOL and no coins. If someone just sent something, Refresh in a moment.',
  },
  busy: {
    title: 'The Solana connection is busy',
    text: 'Unpacked couldn’t read this wallet just now. Nothing is wrong with the wallet. Refresh in a moment.',
  },
}

/** Stake accounts (GLOSSARY: Stake account, Stake state). "Period" is an epoch, about 2 days. */
export const staked = {
  title: 'Staked',
  lead: 'SOL you handed to a validator, one of the computers that run Solana, to earn a small reward. It is still yours.',
  with: (validator: string) => `Staked with ${validator}`,
  withAddress: (short: string) => `Staked with validator ${short}`,
  notHanded: 'Staked SOL, not with a validator',
  state: {
    starting: 'Starting',
    earning: 'Earning',
    stopping: 'Stopping',
    ready: 'Ready to withdraw',
  },
  what: {
    starting: 'Starts earning when the current period of about 2 days ends.',
    earning: 'Earning a small reward, a few percent a year.',
    stopping: 'Stops earning when the current period of about 2 days ends.',
    ready: 'Not earning. Withdraw it to get the SOL back in your wallet.',
  },
  youHave: 'You have',
  inIt: 'in it',
  validator: 'Validator',
  howTitle: 'How to unstake in Phantom',
  how: {
    starting:
      'Tap SOL, open this stake under your staked SOL, and tap Unstake. Once it has stopped, about 2 days later, tap Withdraw.',
    earning:
      'Tap SOL, open this stake under your staked SOL, and tap Unstake. It stops earning when the current period of about 2 days ends; then tap Withdraw.',
    stopping:
      'It is already unstaking. When it says ready to withdraw, tap SOL, open this stake and tap Withdraw.',
    ready: 'Tap SOL, open this stake under your staked SOL, and tap Withdraw.',
  },
  liquidNote:
    'This is staked SOL in token form: it earns like staking, and you swap it back instead of unstaking.',
  seeStaked: 'See the SOL you staked yourself',
}

/** Base units as a decimal string for display only (ADR 0007): 46210000000n, 9 → "46.21". */
export function amountText(amount: bigint, decimals: number, maxFraction = 4): string {
  const scale = 10n ** BigInt(decimals)
  const whole = amount / scale
  const fraction = (amount % scale)
    .toString()
    .padStart(decimals, '0')
    .slice(0, maxFraction)
    .replace(/0+$/, '')
  const grouped = whole.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  return fraction ? `${grouped}.${fraction}` : grouped
}

/** About so many dollars, for a fee: less than 1¢, about 2¢, about $1.20. */
const aboutCents = (usd: number) =>
  usd < 0.01
    ? 'less than 1¢'
    : usd < 1
      ? `about ${Math.round(usd * 100)}¢`
      : `about $${usd.toFixed(2)}`

/** Activity (ADR 0015): one plain sentence for each recent transaction, and what it cost. */
export const activity = {
  title: 'What happened lately',
  loading: 'Reading what happened lately…',
  none: 'Nothing has happened in this wallet yet.',
  failedToLoad: 'Unpacked couldn’t read what happened lately. Refresh in a moment.',
  /** When it happened, in local time: "Today, 13:42", "Yesterday, 08:31", "Nov 28". */
  when: (at: number, now: number) => {
    const date = new Date(at * 1000)
    const day = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
    const daysAgo = Math.round((day(new Date(now)) - day(date)) / 86_400_000)
    const time = date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
    if (daysAgo === 0) return `Today, ${time}`
    if (daysAgo === 1) return `Yesterday, ${time}`
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      ...(date.getFullYear() === new Date(now).getFullYear() ? {} : { year: 'numeric' }),
    })
  },
  unknownWhen: 'Recently',
  flagged: 'Worth a look',
  showMore: 'Show more',
  showMoreFailed: 'Couldn’t read more. Try again',
  loadingMore: 'Reading more…',
  solscanLabel: 'See it on Solscan',
  free: 'Free for you',
  fee: (sol: string, usd: number | null) =>
    `Network fee ${sol} SOL${usd === null ? '' : `, ${aboutCents(usd)}`}`,
  received: (what: string, from: string | null) =>
    `You received ${what}${from ? ` from ${from}` : ''}.`,
  swapped: (gave: string, got: string) => `You swapped ${gave} for ${got}.`,
  sent: (what: string, to: string | null) => `You sent ${what}${to ? ` to ${to}` : ''}.`,
  failed: 'Something you tried didn’t go through, so nothing moved.',
  gave: (app: string | null, what: string) =>
    `You gave ${app ? `an app (${app})` : 'an app'} permission to move ${what}.`,
  allOf: (token: string) => `all of your ${token}`,
  upTo: (amount: string) => `up to ${amount}`,
  aCollectible: 'one of your collectibles',
  someTokens: 'some of your tokens',
  tookBack: (token: string | null) =>
    `You took back an app’s permission to move your ${token ?? 'tokens'}.`,
  staked: (sol: string | null) => `You staked ${sol ? `${sol} SOL` : 'SOL'} with a validator.`,
  tiny: 'Someone sent you a tiny amount, often bait. Don’t open links that come with it.',
  unverified: (symbol: string) => `“${symbol}” (not verified)`,
  other: 'Something else happened that Unpacked can’t put in plain words yet.',
  solscan: (signature: string) => `https://solscan.io/tx/${signature}`,
}

/** The Base panel (ADR 0013): read-only ETH and USDC on Base when the Connected wallet is Phantom. */
export const base = {
  title: 'Also in your Phantom: Base',
  lead: 'Base is another network, separate from Solana, that Phantom also holds coins on. Unpacked only shows them here; it never moves them.',
  show: 'Show Base balances',
  asking: 'Say yes in Phantom…',
  saidNo: 'You said no in Phantom, so nothing was shared. Try again any time.',
  failed: "Base didn't answer just now.",
  retry: 'Try again',
  eth: { name: 'ETH', what: 'The money Base runs on, like SOL on Solana.' },
  usdc: { name: 'USDC, a digital dollar', what: 'Meant to always be worth $1.' },
  address: 'Your Base address',
}
