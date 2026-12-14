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

export const mine = {
  lookingAt: (short: string) => `You're looking at ${short}, not your connected wallet.`,
  show: 'Show my wallet',
}

export const field = {
  label: 'Wallet address or .sol name',
  placeholder: 'Paste an address or .sol name',
  lookUp: 'Look it up',
  invalid: "That doesn't look like a Solana address",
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
  failed: 'The Solana connection is busy right now. Try again in a moment.',
  retry: 'Try again',
  checked: 'checked just now',
  ownTitle: 'What you own',
  ownLead: 'Tap a coin to see what it is and what you can do with it.',
  sol: {
    name: 'SOL',
    what: "Solana's own money. Every action pays a tiny fee in it.",
    feel: 'Moves with crypto',
  },
}

/** The short form of an address, as 7Fq3…pVrB. */
export const shortAddress = (address: string) => `${address.slice(0, 4)}…${address.slice(-4)}`
