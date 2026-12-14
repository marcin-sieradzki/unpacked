// The Token guide (ADR 0003): Unpacked's own words for about 30 well-known Solana tokens, keyed by
// mint address and never by name or symbol, so a fake "USDC" never gets USDC's words or the Steady
// pill. Like src/copy.ts it is words on screen: plain, for someone new to crypto. Each mint was
// checked against Jupiter's validated token list and Trust Wallet's assets (2026-12-14); each logo
// is saved as src/view/logos/<mint>.png.

/** How much a Holding's value tends to move (GLOSSARY: Steadiness). */
export type Steadiness =
  | 'steady'
  | 'moves-with-crypto'
  | 'jumpy'
  | 'very-jumpy'
  | 'not-verified'
  /** Jupiter could not be reached, so there is nothing to judge by. */
  | 'cant-check'

export type GuideEntry = {
  symbol: string
  /** The row's name, sometimes with a plain gloss: "USDC, a digital dollar". */
  name: string
  /** One line: what it is. */
  what: string
  /** A short paragraph for the expanded row. */
  more: string
  tips: string[]
  steadiness: Steadiness
  /** A Liquid staking token: staked SOL in token form. */
  liquidStaking?: true
}

export const WRAPPED_SOL_MINT = 'So11111111111111111111111111111111111111112'

/** The Wallet's own SOL, which is not a token; priced through wrapped SOL. */
export const NATIVE_SOL: GuideEntry = {
  symbol: 'SOL',
  name: 'SOL',
  what: "Solana's own money. Every action pays a tiny fee in it.",
  more: 'SOL is to Solana what fuel is to a car: you need a little of it to do anything, even sending other coins. Its price goes up and down with the crypto market, sometimes 5 to 10% in a day.',
  tips: ['Keep about 0.05 SOL for fees', 'Stake it to earn a small reward each year'],
  steadiness: 'moves-with-crypto',
}

const MEME_MORE =
  'Meme coins have no business behind them: the price is only what people will pay today. It can halve or double within weeks.'
const MEME_TIPS = ['Only keep what you can lose']

const staked = (
  app: string,
  extra = '',
): Pick<GuideEntry, 'what' | 'more' | 'tips' | 'liquidStaking'> => ({
  what: 'SOL put to work. It slowly grows by a few percent a year.',
  more: `You, or an app for you, gave SOL to ${app}, which stakes it with the computers that run Solana. In return you hold this token, which you can swap back to SOL at any time. The reward shows up as each token becoming worth a bit more SOL.${extra}`,
  tips: ['Swap back to SOL any time'],
  liquidStaking: true,
})

export const TOKEN_GUIDE: Readonly<Record<string, GuideEntry>> = {
  [WRAPPED_SOL_MINT]: {
    symbol: 'SOL',
    name: 'Wrapped SOL',
    what: 'SOL packed as a token, so apps can treat it like any other coin.',
    more: 'Some apps need SOL in token form. Wrapped SOL is always worth exactly one SOL each, and your wallet app can unwrap it back into plain SOL.',
    tips: ['Unwrap it to get plain SOL back'],
    steadiness: 'moves-with-crypto',
  },
  EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v: {
    symbol: 'USDC',
    name: 'USDC, a digital dollar',
    what: 'Meant to always be worth $1. Good for saving and paying.',
    more: 'Circle, a regulated US company, holds cash and short-term US government bonds to back every USDC. That is why its price stays at $1 while the rest of crypto moves. Sending it costs less than a cent.',
    tips: ['Send it like a bank transfer', 'Swap to SOL when you need fees'],
    steadiness: 'steady',
  },
  Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB: {
    symbol: 'USDT',
    name: 'USDT, a digital dollar',
    what: 'Tether’s dollar coin, meant to always be worth $1.',
    more: 'Tether says it holds reserves, mostly short-term US government bonds, for every USDT. It is the most used digital dollar in the world. Its reserves are reported by Tether itself and checked less than USDC’s.',
    tips: ['Send it like a bank transfer', 'Swap to SOL when you need fees'],
    steadiness: 'steady',
  },
  '2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo': {
    symbol: 'PYUSD',
    name: 'PYUSD, PayPal’s digital dollar',
    what: 'A dollar coin made for PayPal, meant to always be worth $1.',
    more: 'Paxos, a regulated US company, issues PayPal USD and backs every coin with dollar deposits and short-term US government bonds. In the US you can move it between a wallet and PayPal or Venmo.',
    tips: ['Send it like a bank transfer'],
    steadiness: 'steady',
  },
  JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN: {
    symbol: 'JUP',
    name: 'JUP',
    what: 'A voting token of Jupiter, a popular swap app.',
    more: 'Holding JUP lets you vote on how the Jupiter app changes. It is not a share in a company and pays nothing by itself. Its price can move 10 to 20% in a week.',
    tips: ['Vote on Jupiter’s proposals'],
    steadiness: 'jumpy',
  },
  DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263: {
    symbol: 'BONK',
    name: 'BONK, a meme coin',
    what: 'A joke coin with a dog mascot. Very jumpy.',
    more: 'Meme coins have no business behind them: the price is only what people will pay today. Owning millions of BONK sounds like a lot, but each one is worth a tiny fraction of a cent.',
    tips: MEME_TIPS,
    steadiness: 'very-jumpy',
  },
  EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm: {
    symbol: 'WIF',
    name: 'WIF, a meme coin',
    what: 'dogwifhat: a joke coin about a dog in a knitted hat.',
    more: MEME_MORE,
    tips: MEME_TIPS,
    steadiness: 'very-jumpy',
  },
  '7GCihgDB8fe6KNjn2MYtkzZcRjQy3t9GHdC8uHYmW2hr': {
    symbol: 'POPCAT',
    name: 'POPCAT, a meme coin',
    what: 'A joke coin named after a cat picture that went viral.',
    more: MEME_MORE,
    tips: MEME_TIPS,
    steadiness: 'very-jumpy',
  },
  MEW1gQWJ3nEXg2qgERiKu7FAFj79PHvQVREQUzScPP5: {
    symbol: 'MEW',
    name: 'MEW, a meme coin',
    what: '“Cat in a dogs world”: a joke coin with a cat mascot.',
    more: MEME_MORE,
    tips: MEME_TIPS,
    steadiness: 'very-jumpy',
  },
  jtojtomepa8beP8AuQc6eXt5FriJwfFMwQx2v2f9mCL: {
    symbol: 'JTO',
    name: 'JTO',
    what: 'A voting token of Jito, an app for staking SOL.',
    more: 'Holding JTO lets you vote on how Jito changes. Jito also makes JitoSOL, staked SOL that earns rewards. JTO itself pays nothing, and its price can move 10 to 20% in a week.',
    tips: ['Vote on Jito’s proposals'],
    steadiness: 'jumpy',
  },
  HZ1JovNiVvGrGNiiYvEozEVgZ58xaU3RKwX8eACQBCt3: {
    symbol: 'PYTH',
    name: 'PYTH',
    what: 'A voting token of Pyth, which feeds live prices to apps.',
    more: 'Apps need to know prices, like the price of SOL in dollars, to work. Pyth collects them from trading firms and publishes them on many blockchains. PYTH lets holders vote on how it runs; its price can move 10 to 20% in a week.',
    tips: ['Vote on Pyth’s proposals'],
    steadiness: 'jumpy',
  },
  '4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R': {
    symbol: 'RAY',
    name: 'RAY',
    what: 'The token of Raydium, one of Solana’s biggest trading apps.',
    more: 'Raydium runs pools of tokens that people swap against. Part of its trading fees is used to buy RAY. Its price moves with how busy trading on Solana is, often 10 to 20% in a week.',
    tips: ['Only keep what you can lose'],
    steadiness: 'jumpy',
  },
  orcaEKTdK7LKz57vaAYr9QeNsVEPfiu6QeMU1kektZE: {
    symbol: 'ORCA',
    name: 'ORCA',
    what: 'A voting token of Orca, a Solana trading app.',
    more: 'Orca runs pools of tokens that people swap against. ORCA lets holders vote on how it runs. It is a small token, so its price can swing a lot in a day.',
    tips: ['Vote on Orca’s proposals'],
    steadiness: 'very-jumpy',
  },
  mSoLzYCxHdYgdzU16g5QSh3i5K3z3KZK7ytfqcJm7So: {
    symbol: 'mSOL',
    name: 'mSOL, staked SOL',
    ...staked('Marinade'),
    steadiness: 'moves-with-crypto',
  },
  J1toso1uCk3RLmjorhTtrVwY9HJ7X8V9yYac6Y7kGCPn: {
    symbol: 'JitoSOL',
    name: 'JitoSOL, staked SOL',
    ...staked('Jito', ' Jito adds a little extra from fees that traders pay to go first.'),
    steadiness: 'moves-with-crypto',
  },
  bSo13r4TkiE4KumL71LsHTPpL2euBYLFx6h9HP3piy1: {
    symbol: 'bSOL',
    name: 'bSOL, staked SOL',
    ...staked('BlazeStake'),
    steadiness: 'moves-with-crypto',
  },
  jupSoLaHXQiZZTSfEWMTRRgpnyFm8f6sZdosWBjx93v: {
    symbol: 'JupSOL',
    name: 'JupSOL, staked SOL',
    ...staked('Jupiter'),
    steadiness: 'moves-with-crypto',
  },
  he1iusmfkpAdwvxLNGV8Y1iSbj4rUy6yMhEA3fotn9A: {
    symbol: 'hSOL',
    name: 'hSOL, staked SOL',
    ...staked('Helius'),
    steadiness: 'moves-with-crypto',
  },
  '5oVNBeEEQvYi1cX3ir8Dx5n1P7pdxydbGF2X4TxVusJm': {
    symbol: 'INF',
    name: 'INF, staked SOL',
    what: 'SOL put to work in many places at once. It slowly grows.',
    more: 'INF, from Sanctum, holds a mix of other staked SOL tokens. It earns their staking rewards plus fees from people swapping between them. You can swap it back to SOL at any time.',
    tips: ['Swap back to SOL any time'],
    steadiness: 'moves-with-crypto',
    liquidStaking: true,
  },
  '27G8MtK7VtTcCHkpASjSDdkWWYfoqT6ggEuKidVJidD4': {
    symbol: 'JLP',
    name: 'JLP, a share in a trading pool',
    what: 'A share in Jupiter’s trading pool, which earns from fees.',
    more: 'The pool holds SOL, ETH, bitcoin and dollars that traders on Jupiter borrow to make bets. Holders earn most of the trading fees, but lose when traders win. Its value moves with SOL, ETH and bitcoin.',
    tips: ['Swap it back on Jupiter any time'],
    steadiness: 'moves-with-crypto',
  },
  rndrizKT3MK1iimdxRdWabcF7Zg7AR5T4nud4EkHBof: {
    symbol: 'RENDER',
    name: 'RENDER',
    what: 'The token of Render, a network that rents out graphics computers.',
    more: 'Artists and AI companies pay in RENDER to use other people’s graphics cards. Its price follows interest in AI and the crypto market, often 10 to 20% in a week.',
    tips: ['Only keep what you can lose'],
    steadiness: 'jumpy',
  },
  hntyVP6YFm1Hg25TN9WGLqM12b8TQmcknKrdu1oxWux: {
    symbol: 'HNT',
    name: 'HNT',
    what: 'The token of Helium, a wireless network run by people at home.',
    more: 'People put small radio hotspots in their homes and earn tokens for covering an area. HNT is Helium’s main token. Its price can move 10 to 20% in a week.',
    tips: ['Only keep what you can lose'],
    steadiness: 'jumpy',
  },
  mb1eu7TzEc71KxDpsmsKoucSSuuoGLv1drys1oP2jh6: {
    symbol: 'MOBILE',
    name: 'MOBILE',
    what: 'A reward token of Helium Mobile, a phone service.',
    more: 'Helium Mobile pays MOBILE to people who run hotspots or share their phone’s coverage data. It is a small token, so its price can swing a lot in a day.',
    tips: ['Only keep what you can lose'],
    steadiness: 'very-jumpy',
  },
  '85VBFQZC9TZkfaptBWjvUw7YbZjy52A6mjtPGjstQAmQ': {
    symbol: 'W',
    name: 'W',
    what: 'A voting token of Wormhole, which moves coins between blockchains.',
    more: 'Wormhole is a bridge: it lets a coin from one blockchain be used on another. W lets holders vote on how it runs and pays nothing by itself. Its price can move 10 to 20% in a week.',
    tips: ['Vote on Wormhole’s proposals'],
    steadiness: 'jumpy',
  },
  '3NZ9JMVBmGAqocybic2c7LQCJScmgsAZ6vQqTDzcqmJh': {
    symbol: 'WBTC',
    name: 'WBTC, bitcoin on Solana',
    what: 'Bitcoin brought over to Solana by the Wormhole bridge.',
    more: 'Each one stands for real wrapped bitcoin held by the Wormhole bridge on another blockchain, so its price follows bitcoin. If the bridge were hacked, it could lose its value.',
    tips: ['Its price follows bitcoin'],
    steadiness: 'moves-with-crypto',
  },
  '7vfCXTUXx5WJV5JADk17DUJ4ksgau7utNKj4b963voxs': {
    symbol: 'ETH',
    name: 'ETH, Ether on Solana',
    what: 'Ether, Ethereum’s own money, brought over by the Wormhole bridge.',
    more: 'Each one stands for real Ether held by the Wormhole bridge on Ethereum, so its price follows Ether. If the bridge were hacked, it could lose its value.',
    tips: ['Its price follows Ether'],
    steadiness: 'moves-with-crypto',
  },
  KMNo3nJsBXfcpJTVhZcXLW7RmTwTt4GVFE7suUBo9sS: {
    symbol: 'KMNO',
    name: 'KMNO',
    what: 'A voting token of Kamino, an app for lending and borrowing.',
    more: 'On Kamino people lend coins to earn interest and borrow against what they hold. KMNO lets holders vote on how it runs. It is a small token, so its price can swing a lot in a day.',
    tips: ['Vote on Kamino’s proposals'],
    steadiness: 'very-jumpy',
  },
  DriFtupJYLTosbwoN8koMbEYSx54aFAVLddWsbksjwg7: {
    symbol: 'DRIFT',
    name: 'DRIFT',
    what: 'A voting token of Drift, an app for trading with borrowed money.',
    more: 'Drift lets people bet on prices with more money than they have, which can lose everything fast. DRIFT lets holders vote on how it runs. Its price can swing a lot in a day.',
    tips: ['Vote on Drift’s proposals'],
    steadiness: 'very-jumpy',
  },
  TNSRxcUxoT9xBG3de7PiJyTDYu7kskLqcpddxnEJAS6: {
    symbol: 'TNSR',
    name: 'TNSR',
    what: 'A voting token of Tensor, a marketplace for collectibles.',
    more: 'Tensor is where many people buy and sell Solana collectibles. TNSR lets holders vote on how it runs and pays nothing by itself. Its price can swing a lot in a day.',
    tips: ['Vote on Tensor’s proposals'],
    steadiness: 'very-jumpy',
  },
  MNDEFzGvMt87ueuHvVU9VcTqsAP5b3fTGPsHuuPA5ey: {
    symbol: 'MNDE',
    name: 'MNDE',
    what: 'A voting token of Marinade, the app behind mSOL.',
    more: 'MNDE lets holders vote on how Marinade runs, such as which computers it stakes SOL with. It pays nothing by itself, and its price can swing a lot in a day.',
    tips: ['Vote on Marinade’s proposals'],
    steadiness: 'very-jumpy',
  },
}

/** Stablecoins, by mint only (GLOSSARY: Stablecoin). */
export const STABLECOIN_MINTS: ReadonlySet<string> = new Set([
  'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
  'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB',
  '2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo',
])

export const isGuideMint = (mint: string): boolean => Object.hasOwn(TOKEN_GUIDE, mint)
