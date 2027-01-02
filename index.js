import { call, addr, API, KEY_URL, MemecoinApiError } from './lib/client.js';
export { call, API, KEY_URL, MemecoinApiError };

// Every memecoinapi.com endpoint as a function. Path values are positional; everything else goes in the last
// argument: memecoin.firstBuyers(mint, { limit: 20 }). Add { key } to override MEMECOINAPI_KEY.
const endpointOptionIndex = new WeakMap();
function ep(method, path, pathNames, queryNames, bodyNames) {
  const endpoint = (...args) => {
    const opts = args.length > pathNames.length && args[pathNames.length] != null && typeof args[pathNames.length] === 'object' ? args[pathNames.length] : {};
    let p = path;
    pathNames.forEach((n, i) => {
      if (args[i] == null || args[i] === '') throw new MemecoinApiError('Missing ' + n + ' for ' + path, 400, 'missing_param');
      p = p.replace(':' + n, encodeURIComponent(String(args[i])));
    });
    const query = {}, body = {};
    for (const n of queryNames) if (opts[n] != null) query[n] = opts[n];
    for (const n of bodyNames) if (opts[n] != null) body[n] = opts[n];
    return call(p, { key: opts.key, query, body: method === 'POST' ? body : undefined, timeoutMs: opts.timeoutMs, signal: opts.signal, baseUrl: opts.baseUrl, auth: !['/v1/crypto/status', '/v1/crypto/feed'].includes(path) ,retry:opts.retry,baseDelayMs:opts.baseDelayMs});
  };
  endpointOptionIndex.set(endpoint, pathNames.length);
  return endpoint;
}

export const memecoin = {
  /**
   * The newest coins on every launchpad (pump.fun, LetsBonk, Bags, Meteora…), newest first.
   * @param [opts.launchpad] Only this launchpad. One of our ids from /v1/memecoin/pads: mayhem, pumpfun, letsbonk, stonkfun, float, launchlab, moonshot, boop, believe, 
   * @param [opts.limit] How many to return (1-50).
   * @see https://memecoinapi.com/endpoints/recent/
   */
  recent: ep("GET", "/v1/memecoin/recent", [], ["launchpad","limit"], []),
  /**
   * The newest trading pools opened on Solana DEXs and launchpads in the last minutes.
   * @param [opts.limit] How many to return (1-50).
   * @see https://memecoinapi.com/endpoints/new-pools/
   */
  newPools: ep("GET", "/v1/memecoin/new-pools", [], ["limit"], []),
  /**
   * How many coins pump.fun is launching and graduating per hour right now.
   * @see https://memecoinapi.com/endpoints/launch-rate/
   */
  launchRate: ep("GET", "/v1/memecoin/launch-rate", [], [], []),
  /**
   * How a pump.fun coin was born: its create transaction, creator's first buy, and who bought in its first blocks.
   * @param mint The coin's mint address.
   * @see https://memecoinapi.com/endpoints/launch/
   */
  launch: ep("GET", "/v1/memecoin/token/:mint/launch", ["mint"], [], []),
  /**
   * Wallets that bought in the coin's own launch block, and the ones that bought in the two blocks after it.
   * @param mint The coin's mint address.
   * @see https://memecoinapi.com/endpoints/bundles/
   */
  bundles: ep("GET", "/v1/memecoin/token/:mint/bundles", ["mint"], [], []),
  /**
   * The first wallets that bought a pump.fun coin, in order, with what each paid and its % of supply.
   * @param mint The coin's mint address.
   * @param [opts.limit] How many buyers (1-50).
   * @see https://memecoinapi.com/endpoints/first-buyers/
   */
  firstBuyers: ep("GET", "/v1/memecoin/token/:mint/first-buyers", ["mint"], ["limit"], []),
  /**
   * Wallets that bought in the coin's creation block or the next few, with the % of supply each took.
   * @param mint The coin's mint address.
   * @param [opts.slots] How many blocks after the creation block still count (0-10).
   * @see https://memecoinapi.com/endpoints/same-block-buyers/
   */
  sameBlockBuyers: ep("GET", "/v1/memecoin/token/:mint/same-block-buyers", ["mint"], ["slots"], []),
  /**
   * The newest coins created on pump.fun: who made each, how far along its launch curve it is, its market cap.
   * @param [opts.limit] How many to return (1-50).
   * @param [opts.chain] Which chain: solana, ethereum, base, bsc, arbitrum, polygon, avalanche, optimism, hyperevm, monad, abstract, sonic, berachain, sei, linea, z
   * @see https://memecoinapi.com/endpoints/launches/
   */
  launches: ep("GET", "/v1/memecoin/launches", [], ["limit","chain"], []),
  /**
   * Coins 80 %+ through the pump.fun curve (the launch phase before a real pool), launched today, closest first.
   * @param [opts.limit] How many to return (1-50).
   * @param [opts.chain] Which chain: solana, ethereum, base, bsc, arbitrum, polygon, avalanche, optimism, hyperevm, monad, abstract, sonic, berachain, sei, linea, z
   * @see https://memecoinapi.com/endpoints/graduating/
   */
  graduating: ep("GET", "/v1/memecoin/graduating", [], ["limit","chain"], []),
  /**
   * Coins that just finished the pump.fun curve and now trade in a real pool (PumpSwap), newest first.
   * @param [opts.limit] How many to return (1-50).
   * @param [opts.chain] Which chain: solana, ethereum, base, bsc, arbitrum, polygon, avalanche, optimism, hyperevm, monad, abstract, sonic, berachain, sei, linea, z
   * @see https://memecoinapi.com/endpoints/graduated/
   */
  graduated: ep("GET", "/v1/memecoin/graduated", [], ["limit","chain"], []),
  /**
   * The stream's last events over plain HTTP: the newest launches or graduations, up to 300.
   * @param [opts.type] launches or graduations.
   * @param [opts.limit] How many to return (1-300).
   * @see https://memecoinapi.com/endpoints/stream-recent/
   */
  streamRecent: ep("GET", "/v1/memecoin/stream/recent", [], ["type","limit"], []),
  /**
   * A coin's bonding curve read from chain: reserves, price, progress, what is left to graduate.
   * @param mint The coin's mint address.
   * @see https://memecoinapi.com/endpoints/curve/
   */
  curve: ep("GET", "/v1/memecoin/token/:mint/curve", ["mint"], [], []),
  /**
   * How far along its bonding curve a coin is, in %, and how much more must be bought to graduate.
   * @param mint The coin's mint address.
   * @see https://memecoinapi.com/endpoints/curve-progress/
   */
  curveProgress: ep("GET", "/v1/memecoin/token/:mint/curve/progress", ["mint"], [], []),
  /**
   * Whether a coin has left its bonding curve, and which pool it trades in now when the pad says.
   * @param mint The coin's mint address.
   * @see https://memecoinapi.com/endpoints/is-graduated/
   */
  isGraduated: ep("GET", "/v1/memecoin/token/:mint/curve/graduated", ["mint"], [], []),
  /**
   * Everything about one coin in one call: price, market cap, holders, launchpad, stage, links.
   * @param mint The coin's mint address.
   * @param [opts.chain] Which chain: solana, ethereum, base, bsc, arbitrum, polygon, avalanche, optimism, hyperevm, monad, abstract, sonic, berachain, sei, linea, z
   * @see https://memecoinapi.com/endpoints/token/
   */
  token: ep("GET", "/v1/memecoin/token/:mint", ["mint"], ["chain"], []),
  /**
   * The coin's price in USD and SOL right now, with its 24-hour change.
   * @param mint The coin's mint address.
   * @param [opts.chain] Which chain: solana, ethereum, base, bsc, arbitrum, polygon, avalanche, optimism, hyperevm, monad, abstract, sonic, berachain, sei, linea, z
   * @see https://memecoinapi.com/endpoints/price/
   */
  price: ep("GET", "/v1/memecoin/token/:mint/price", ["mint"], ["chain"], []),
  /**
   * The highest price and market cap the coin ever traded at, and how far below it is now.
   * @param mint The coin's mint address.
   * @param [opts.chain] Which chain: solana, ethereum, base, bsc, arbitrum, polygon, avalanche, optimism, hyperevm, monad, abstract, sonic, berachain, sei, linea, z
   * @see https://memecoinapi.com/endpoints/ath/
   */
  ath: ep("GET", "/v1/memecoin/token/:mint/ath", ["mint"], ["chain"], []),
  /**
   * Open, high, low, close and volume candles for the coin's main pool.
   * @param mint The coin's mint address.
   * @param [opts.interval] 1m, 5m, 15m, 1h, 4h or 1d.
   * @param [opts.limit] How many candles (1-500).
   * @param [opts.chain] Which chain: solana, ethereum, base, bsc, arbitrum, polygon, avalanche, optimism, hyperevm, monad, abstract, sonic, berachain, sei, linea, z
   * @see https://memecoinapi.com/endpoints/candles/
   */
  candles: ep("GET", "/v1/memecoin/token/:mint/candles", ["mint"], ["interval","limit","chain"], []),
  /**
   * The coin's name, ticker, description, image and the links its creator wrote about it.
   * @param mint The coin's mint address.
   * @param [opts.chain] Which chain: solana, ethereum, base, bsc, arbitrum, polygon, avalanche, optimism, hyperevm, monad, abstract, sonic, berachain, sei, linea, z
   * @see https://memecoinapi.com/endpoints/metadata/
   */
  metadata: ep("GET", "/v1/memecoin/token/:mint/metadata", ["mint"], ["chain"], []),
  /**
   * The coin's website, X and Telegram links, from its metadata and its listings.
   * @param mint The coin's mint address.
   * @param [opts.chain] Which chain: solana, ethereum, base, bsc, arbitrum, polygon, avalanche, optimism, hyperevm, monad, abstract, sonic, berachain, sei, linea, z
   * @see https://memecoinapi.com/endpoints/socials/
   */
  socials: ep("GET", "/v1/memecoin/token/:mint/socials", ["mint"], ["chain"], []),
  /**
   * When the coin was created and when it graduated, with its age in minutes.
   * @param mint The coin's mint address.
   * @param [opts.chain] Which chain: solana, ethereum, base, bsc, arbitrum, polygon, avalanche, optimism, hyperevm, monad, abstract, sonic, berachain, sei, linea, z
   * @see https://memecoinapi.com/endpoints/age/
   */
  age: ep("GET", "/v1/memecoin/token/:mint/age", ["mint"], ["chain"], []),
  /**
   * Total supply, decimals, and how much is still unsold on the pump.fun curve.
   * @param mint The coin's mint address.
   * @param [opts.chain] Which chain: solana, ethereum, base, bsc, arbitrum, polygon, avalanche, optimism, hyperevm, monad, abstract, sonic, berachain, sei, linea, z
   * @see https://memecoinapi.com/endpoints/supply/
   */
  supply: ep("GET", "/v1/memecoin/token/:mint/supply", ["mint"], ["chain"], []),
  /**
   * How many wallets hold the coin, and how much the top 10, 20 and 40 hold together.
   * @param mint The coin's mint address.
   * @param [opts.chain] Which chain: solana, ethereum, base, bsc, arbitrum, polygon, avalanche, optimism, hyperevm, monad, abstract, sonic, berachain, sei, linea, z
   * @see https://memecoinapi.com/endpoints/holder-count/
   */
  holderCount: ep("GET", "/v1/memecoin/token/:mint/holder-count", ["mint"], ["chain"], []),
  /**
   * Every pool the coin trades in, deepest first: DEX, liquidity, 24-hour volume.
   * @param mint The coin's mint address.
   * @param [opts.chain] Which chain: solana, ethereum, base, bsc, arbitrum, polygon, avalanche, optimism, hyperevm, monad, abstract, sonic, berachain, sei, linea, z
   * @see https://memecoinapi.com/endpoints/pools/
   */
  pools: ep("GET", "/v1/memecoin/token/:mint/pools", ["mint"], ["chain"], []),
  /**
   * How many dollars sit in the coin's pools, in total and in its deepest one.
   * @param mint The coin's mint address.
   * @param [opts.chain] Which chain: solana, ethereum, base, bsc, arbitrum, polygon, avalanche, optimism, hyperevm, monad, abstract, sonic, berachain, sei, linea, z
   * @see https://memecoinapi.com/endpoints/liquidity/
   */
  liquidity: ep("GET", "/v1/memecoin/token/:mint/liquidity", ["mint"], ["chain"], []),
  /**
   * Buy and sell volume, buy and sell counts, and the buy ratio over 5m, 1h, 6h and 24h.
   * @param mint The coin's mint address.
   * @param [opts.chain] Which chain: solana, ethereum, base, bsc, arbitrum, polygon, avalanche, optimism, hyperevm, monad, abstract, sonic, berachain, sei, linea, z
   * @see https://memecoinapi.com/endpoints/volume/
   */
  volume: ep("GET", "/v1/memecoin/token/:mint/volume", ["mint"], ["chain"], []),
  /**
   * How many wallets traded the coin, net buyers, and buyers Jupiter rates as real (organic).
   * @param mint The coin's mint address.
   * @param [opts.chain] Which chain: solana, ethereum, base, bsc, arbitrum, polygon, avalanche, optimism, hyperevm, monad, abstract, sonic, berachain, sei, linea, z
   * @see https://memecoinapi.com/endpoints/traders/
   */
  traders: ep("GET", "/v1/memecoin/token/:mint/traders", ["mint"], ["chain"], []),
  /**
   * The coin's latest trades in its main pool: wallet, buy or sell, size in USD, time.
   * @param mint The coin's mint address.
   * @param [opts.min_usd] Only trades at least this many dollars.
   * @param [opts.limit] How many to return (1-50).
   * @param [opts.chain] Which chain: solana, ethereum, base, bsc, arbitrum, polygon, avalanche, optimism, hyperevm, monad, abstract, sonic, berachain, sei, linea, z
   * @see https://memecoinapi.com/endpoints/trades/
   */
  trades: ep("GET", "/v1/memecoin/token/:mint/trades", ["mint"], ["min_usd","limit","chain"], []),
  /**
   * Whether the team paid DexScreener for a profile, ads or boosts, and when.
   * @param mint The coin's mint address.
   * @param [opts.chain] Which chain: solana, ethereum, base, bsc, arbitrum, polygon, avalanche, optimism, hyperevm, monad, abstract, sonic, berachain, sei, linea, z
   * @see https://memecoinapi.com/endpoints/dex-paid/
   */
  dexPaid: ep("GET", "/v1/memecoin/token/:mint/dex-paid", ["mint"], ["chain"], []),
  /**
   * What the coin is about (dogs, AI, politics…), from the words in its name and description.
   * @param mint The coin's mint address.
   * @param [opts.chain] Which chain: solana, ethereum, base, bsc, arbitrum, polygon, avalanche, optimism, hyperevm, monad, abstract, sonic, berachain, sei, linea, z
   * @see https://memecoinapi.com/endpoints/theme/
   */
  theme: ep("GET", "/v1/memecoin/token/:mint/theme", ["mint"], ["chain"], []),
  /**
   * Other coins using the same ticker or name, oldest first, so you can tell the original.
   * @param mint The coin's mint address.
   * @param [opts.chain] Which chain: solana, ethereum, base, bsc, arbitrum, polygon, avalanche, optimism, hyperevm, monad, abstract, sonic, berachain, sei, linea, z
   * @see https://memecoinapi.com/endpoints/copycats/
   */
  copycats: ep("GET", "/v1/memecoin/token/:mint/copycats", ["mint"], ["chain"], []),
  /**
   * Up to 50 coins in one call: price, market cap, liquidity, volume, holders and launchpad for each.
   * @param [opts.mints] Up to 50 mint addresses, as a JSON array (or one comma-separated string).
   * @see https://memecoinapi.com/endpoints/tokens/
   */
  tokens: ep("POST", "/v1/memecoin/tokens", [], [], ["mints"]),
  /**
   * The price of up to 50 coins in one call, in USD and SOL, with each one's 24-hour change.
   * @param [opts.mints] Up to 50 mint addresses, as a JSON array (or one comma-separated string).
   * @see https://memecoinapi.com/endpoints/prices/
   */
  prices: ep("POST", "/v1/memecoin/prices", [], [], ["mints"]),
  /**
   * The memecoins trending right now: Jupiter's ranking on Solana, GeckoTerminal's on every other chain.
   * @param [opts.window] Time window: 5m, 1h, 6h or 24h.
   * @param [opts.limit] How many to return (1-50).
   * @param [opts.chain] Which chain: solana, ethereum, base, bsc, arbitrum, polygon, avalanche, optimism, hyperevm, monad, abstract, sonic, berachain, sei, linea, z
   * @see https://memecoinapi.com/endpoints/trending/
   */
  trending: ep("GET", "/v1/memecoin/trending", [], ["window","limit","chain"], []),
  /**
   * The memecoins with the most dollars traded in the window.
   * @param [opts.window] Time window: 5m, 1h, 6h or 24h.
   * @param [opts.limit] How many to return (1-50).
   * @param [opts.chain] Which chain: solana, ethereum, base, bsc, arbitrum, polygon, avalanche, optimism, hyperevm, monad, abstract, sonic, berachain, sei, linea, z
   * @see https://memecoinapi.com/endpoints/top-volume/
   */
  topVolume: ep("GET", "/v1/memecoin/top-volume", [], ["window","limit","chain"], []),
  /**
   * Memecoins with the most real (not bot) trading, by Jupiter's organic score.
   * @param [opts.window] Time window: 5m, 1h, 6h or 24h.
   * @param [opts.limit] How many to return (1-50).
   * @param [opts.chain] Which chain: solana, ethereum, base, bsc, arbitrum, polygon, avalanche, optimism, hyperevm, monad, abstract, sonic, berachain, sei, linea, z
   * @see https://memecoinapi.com/endpoints/organic/
   */
  organic: ep("GET", "/v1/memecoin/organic", [], ["window","limit","chain"], []),
  /**
   * The memecoins up the most in the window, among those with real volume.
   * @param [opts.window] Time window: 5m, 1h, 6h or 24h.
   * @param [opts.limit] How many to return (1-50).
   * @param [opts.chain] Which chain: solana, ethereum, base, bsc, arbitrum, polygon, avalanche, optimism, hyperevm, monad, abstract, sonic, berachain, sei, linea, z
   * @see https://memecoinapi.com/endpoints/gainers/
   */
  gainers: ep("GET", "/v1/memecoin/gainers", [], ["window","limit","chain"], []),
  /**
   * The memecoins down the most in the window, among those with real volume.
   * @param [opts.window] Time window: 5m, 1h, 6h or 24h.
   * @param [opts.limit] How many to return (1-50).
   * @param [opts.chain] Which chain: solana, ethereum, base, bsc, arbitrum, polygon, avalanche, optimism, hyperevm, monad, abstract, sonic, berachain, sei, linea, z
   * @see https://memecoinapi.com/endpoints/losers/
   */
  losers: ep("GET", "/v1/memecoin/losers", [], ["window","limit","chain"], []),
  /**
   * Coins whose teams paid DexScreener for boosts (promotion), biggest spend first.
   * @param [opts.limit] How many to return (1-50).
   * @param [opts.chain] Which chain: solana, ethereum, base, bsc, arbitrum, polygon, avalanche, optimism, hyperevm, monad, abstract, sonic, berachain, sei, linea, z
   * @see https://memecoinapi.com/endpoints/boosted/
   */
  boosted: ep("GET", "/v1/memecoin/boosted", [], ["limit","chain"], []),
  /**
   * Coins that just paid for a DexScreener profile (a sign the team is still active).
   * @param [opts.limit] How many to return (1-50).
   * @param [opts.chain] Which chain: solana, ethereum, base, bsc, arbitrum, polygon, avalanche, optimism, hyperevm, monad, abstract, sonic, berachain, sei, linea, z
   * @see https://memecoinapi.com/endpoints/profiles/
   */
  profiles: ep("GET", "/v1/memecoin/profiles", [], ["limit","chain"], []),
  /**
   * Coins whose creator left and the community took over (a CTO), newest first.
   * @param [opts.limit] How many to return (1-50).
   * @param [opts.chain] Which chain: solana, ethereum, base, bsc, arbitrum, polygon, avalanche, optimism, hyperevm, monad, abstract, sonic, berachain, sei, linea, z
   * @see https://memecoinapi.com/endpoints/takeovers/
   */
  takeovers: ep("GET", "/v1/memecoin/takeovers", [], ["limit","chain"], []),
  /**
   * Find memecoins by name or ticker, most liquid first.
   * @param [opts.q] A name or ticker, e.g. bonk.
   * @param [opts.limit] How many to return (1-50).
   * @param [opts.chain] Which chain: solana, ethereum, base, bsc, arbitrum, polygon, avalanche, optimism, hyperevm, monad, abstract, sonic, berachain, sei, linea, z
   * @see https://memecoinapi.com/endpoints/search/
   */
  search: ep("GET", "/v1/memecoin/search", [], ["q","limit","chain"], []),
  /**
   * What people are launching coins about right now, from the names of the chain's newest coins.
   * @param [opts.chain] Which chain: solana, ethereum, base, bsc, arbitrum, polygon, avalanche, optimism, hyperevm, monad, abstract, sonic, berachain, sei, linea, z
   * @see https://memecoinapi.com/endpoints/narratives/
   */
  narratives: ep("GET", "/v1/memecoin/narratives", [], ["chain"], []),
  /**
   * A chain's 24h DEX volume and change, top DEXes and launchpads by volume and fees, and pump.fun launch rates.
   * @param [opts.chain] Which chain: solana, ethereum, base, bsc, arbitrum, polygon, avalanche, optimism, hyperevm, monad, abstract, sonic, berachain, sei, linea, z
   * @see https://memecoinapi.com/endpoints/chain-stats/
   */
  chainStats: ep("GET", "/v1/memecoin/chain-stats", [], ["chain"], []),
  /**
   * 24h DEX volume and its change for the main memecoin chains, biggest first, with each chain's share.
   * @see https://memecoinapi.com/endpoints/chains-volume/
   */
  chainsVolume: ep("GET", "/v1/memecoin/chains-volume", [], [], []),
  /**
   * The fast checks in one call: mint and freeze authority, top-10 share, creator share and history.
   * @param mint The coin's mint address.
   * @see https://memecoinapi.com/endpoints/audit/
   */
  audit: ep("GET", "/v1/memecoin/token/:mint/audit", ["mint"], [], []),
  /**
   * Who can print more of the coin or freeze holders, read from the mint itself, plus Token-2022 extras.
   * @param mint The coin's mint address.
   * @see https://memecoinapi.com/endpoints/authorities/
   */
  authorities: ep("GET", "/v1/memecoin/token/:mint/authorities", ["mint"], [], []),
  /**
   * The warnings Jupiter shows for this coin: unverified, brand new, low liquidity and the rest.
   * @param mint The coin's mint address.
   * @see https://memecoinapi.com/endpoints/warnings/
   */
  warnings: ep("GET", "/v1/memecoin/token/:mint/warnings", ["mint"], [], []),
  /**
   * Whether you could sell right now: quotes a 0.1 SOL buy and selling it straight back.
   * @param mint The coin's mint address.
   * @see https://memecoinapi.com/endpoints/sell-test/
   */
  sellTest: ep("GET", "/v1/memecoin/token/:mint/sell-test", ["mint"], [], []),
  /**
   * Top holders as bubbles, which wallets share a funder or funded each other, and how much each cluster holds.
   * @param mint The coin's mint address.
   * @see https://memecoinapi.com/endpoints/bubblemap/
   */
  bubblemap: ep("GET", "/v1/memecoin/token/:mint/bubblemap", ["mint"], [], []),
  /**
   * The 20 largest holders with their % of supply, flagged when one is the curve, a pool or the dev.
   * @param mint The coin's mint address.
   * @see https://memecoinapi.com/endpoints/holders-top/
   */
  holdersTop: ep("GET", "/v1/memecoin/token/:mint/holders/top", ["mint"], [], []),
  /**
   * One 0-99 score for how likely you can sell this coin after buying it, with the plain facts behind it.
   * @param mint The coin's mint address.
   * @param [opts.chain] Which chain: solana, ethereum, base, bsc, arbitrum, polygon, avalanche, optimism, hyperevm, monad, abstract, sonic, berachain, sei, linea, z
   * @see https://memecoinapi.com/endpoints/safety/
   */
  safety: ep("GET", "/v1/memecoin/token/:mint/safety", ["mint"], ["chain"], []),
  /**
   * Who holds this pump.fun coin: top wallets with their %, the creator, launch-block buyers, brand-new wallets.
   * @param mint The coin's mint address.
   * @param [opts.chain] Which chain: solana, ethereum, base, bsc, arbitrum, polygon, avalanche, optimism, hyperevm, monad, abstract, sonic, berachain, sei, linea, z
   * @see https://memecoinapi.com/endpoints/holders/
   */
  holders: ep("GET", "/v1/memecoin/token/:mint/holders", ["mint"], ["chain"], []),
  /**
   * Who made this coin and how many coins they made and graduated before.
   * @param mint The coin's mint address.
   * @see https://memecoinapi.com/endpoints/coin-creator/
   */
  coinCreator: ep("GET", "/v1/memecoin/token/:mint/creator", ["mint"], [], []),
  /**
   * Every pump.fun coin a wallet created, newest first, with each one's stage and market cap.
   * @param wallet The creator's wallet address.
   * @param [opts.limit] How many to return (1-50).
   * @see https://memecoinapi.com/endpoints/creator-coins/
   */
  creatorCoins: ep("GET", "/v1/memecoin/creator/:wallet/coins", ["wallet"], ["limit"], []),
  /**
   * The SOL in fees pump.fun owes this creator that they have not claimed yet.
   * @param wallet The creator's wallet address.
   * @see https://memecoinapi.com/endpoints/creator-rewards/
   */
  creatorRewards: ep("GET", "/v1/memecoin/creator/:wallet/rewards", ["wallet"], [], []),
  /**
   * Every buy and sell the coin's creator made of it: did the dev sell?
   * @param mint The coin's mint address.
   * @see https://memecoinapi.com/endpoints/creator-trades/
   */
  creatorTrades: ep("GET", "/v1/memecoin/token/:mint/creator-trades", ["mint"], [], []),
  /**
   * Every pump.fun coin this wallet created: how many, how many graduated, how many went to zero.
   * @param wallet The creator's wallet address.
   * @param [opts.chain] Which chain: solana, ethereum, base, bsc, arbitrum, polygon, avalanche, optimism, hyperevm, monad, abstract, sonic, berachain, sei, linea, z
   * @see https://memecoinapi.com/endpoints/creator/
   */
  creator: ep("GET", "/v1/memecoin/creator/:wallet", ["wallet"], ["chain"], []),
  /**
   * The memecoins a wallet holds right now, with what each is worth.
   * @param wallet The wallet's address.
   * @param [opts.all] true to include every token, not only launchpad coins.
   * @param [opts.chain] Which chain: solana, ethereum, base, bsc, arbitrum, polygon, avalanche, optimism, hyperevm, monad, abstract, sonic, berachain, sei, linea, z
   * @see https://memecoinapi.com/endpoints/wallet-holdings/
   */
  walletHoldings: ep("GET", "/v1/memecoin/wallet/:wallet/holdings", ["wallet"], ["all","chain"], []),
  /**
   * A wallet's latest memecoin buys and sells, from its own transactions.
   * @param wallet The wallet's address.
   * @param [opts.limit] How many to return (1-50).
   * @param [opts.chain] Which chain: solana, ethereum, base, bsc, arbitrum, polygon, avalanche, optimism, hyperevm, monad, abstract, sonic, berachain, sei, linea, z
   * @see https://memecoinapi.com/endpoints/wallet-trades/
   */
  walletTrades: ep("GET", "/v1/memecoin/wallet/:wallet/trades", ["wallet"], ["limit","chain"], []),
  /**
   * What a wallet spent and got back on one coin: realised profit, open position, in SOL and USD.
   * @param wallet The wallet's address.
   * @param [opts.mint] The coin's mint address.
   * @param [opts.chain] Which chain: solana, ethereum, base, bsc, arbitrum, polygon, avalanche, optimism, hyperevm, monad, abstract, sonic, berachain, sei, linea, z
   * @see https://memecoinapi.com/endpoints/wallet-pnl/
   */
  walletPnl: ep("GET", "/v1/memecoin/wallet/:wallet/pnl", ["wallet"], ["mint","chain"], []),
  /**
   * When a wallet first appeared on chain, and whether it is brand new (under a day old).
   * @param wallet The wallet's address.
   * @param [opts.chain] Which chain: solana, ethereum, base, bsc, arbitrum, polygon, avalanche, optimism, hyperevm, monad, abstract, sonic, berachain, sei, linea, z
   * @see https://memecoinapi.com/endpoints/wallet-age/
   */
  walletAge: ep("GET", "/v1/memecoin/wallet/:wallet/age", ["wallet"], ["chain"], []),
  /**
   * Every launchpad we recognise, its program, and whether its curve is decoded from chain or only detected.
   * @param [opts.chain] Which chain: solana, ethereum, base, bsc, arbitrum, polygon, avalanche, optimism, hyperevm, monad, abstract, sonic, berachain, sei, linea, z
   * @see https://memecoinapi.com/endpoints/pads/
   */
  pads: ep("GET", "/v1/memecoin/pads", [], ["chain"], []),
  /**
   * Which launchpad a coin was launched on, how we know, its curve account and its creator.
   * @param mint The coin's mint address.
   * @see https://memecoinapi.com/endpoints/launchpad/
   */
  launchpad: ep("GET", "/v1/memecoin/token/:mint/launchpad", ["mint"], [], []),
  /**
   * The newest coins seen on one launchpad, newest first, with creator, market cap and curve %.
   * @param pad A launchpad id from /v1/memecoin/pads: mayhem, pumpfun, letsbonk, stonkfun, float, launchlab, moonshot, boop, believe, bags, jupstudio, virt
   * @param [opts.limit] How many to return (1-50).
   * @param [opts.chain] Which chain: solana, ethereum, base, bsc, arbitrum, polygon, avalanche, optimism, hyperevm, monad, abstract, sonic, berachain, sei, linea, z
   * @see https://memecoinapi.com/endpoints/pad-launches/
   */
  padLaunches: ep("GET", "/v1/memecoin/pads/:pad/launches", ["pad"], ["limit","chain"], []),
  /**
   * One launchpad's recent launches counted: how many, its share of all pads, how many graduated.
   * @param pad A launchpad id from /v1/memecoin/pads: mayhem, pumpfun, letsbonk, stonkfun, float, launchlab, moonshot, boop, believe, bags, jupstudio, virt
   * @see https://memecoinapi.com/endpoints/pad-stats/
   */
  padStats: ep("GET", "/v1/memecoin/pads/:pad/stats", ["pad"], [], []),
};

export const crypto = {
  /**
   * The USD price of up to 50 tokens at once. Pass addresses, or the chain's own coin by name (SOL, ETH…).
   * @param [opts.mint] One token address, or up to 50 separated by commas. The chain's coin works by name: SOL, ETH, BNB, POL or AVAX.
   * @param [opts.chain] Which chain: solana, ethereum, base, bsc, arbitrum, polygon, avalanche, optimism, hyperevm, monad, abstract, sonic, berachain, sei, linea, z
   * @see https://memecoinapi.com/endpoints/price/
   */
  price: ep("GET", "/v1/crypto/price", [], ["mint","chain"], []),
  /**
   * Open, high, low, close and volume candles for a token's busiest pair, newest first.
   * @param mint The token's address (its mint on Solana, its contract elsewhere).
   * @param [opts.interval] Candle width: 1m, 5m, 1h or 1d.
   * @param [opts.limit] How many candles, up to 500.
   * @param [opts.chain] Which chain: solana, ethereum, base, bsc, arbitrum, polygon, avalanche, optimism, hyperevm, monad, abstract, sonic, berachain, sei, linea, z
   * @see https://memecoinapi.com/endpoints/candles/
   */
  candles: ep("GET", "/v1/crypto/token/:mint/candles", ["mint"], ["interval","limit","chain"], []),
  /**
   * Everything about one token: price, market cap, liquidity, volume, supply, who can mint, pairs, logo.
   * @param mint The token's address (its mint on Solana, its contract elsewhere).
   * @param [opts.chain] Which chain: solana, ethereum, base, bsc, arbitrum, polygon, avalanche, optimism, hyperevm, monad, abstract, sonic, berachain, sei, linea, z
   * @see https://memecoinapi.com/endpoints/token/
   */
  token: ep("GET", "/v1/crypto/token/:mint", ["mint"], ["chain"], []),
  /**
   * How many wallets hold a token, and what share of the supply the ten biggest hold.
   * @param mint The token's address (its mint on Solana, its contract elsewhere).
   * @param [opts.chain] Which chain: solana, ethereum, base, bsc, arbitrum, polygon, avalanche, optimism, hyperevm, monad, abstract, sonic, berachain, sei, linea, z
   * @see https://memecoinapi.com/endpoints/holders/
   */
  holders: ep("GET", "/v1/crypto/token/:mint/holders", ["mint"], ["chain"], []),
  /**
   * Every trading pair for a token, most liquid first, with price, liquidity and 24h volume.
   * @param mint The token's address (its mint on Solana, its contract elsewhere).
   * @param [opts.chain] Which chain: solana, ethereum, base, bsc, arbitrum, polygon, avalanche, optimism, hyperevm, monad, abstract, sonic, berachain, sei, linea, z
   * @see https://memecoinapi.com/endpoints/pairs/
   */
  pairs: ep("GET", "/v1/crypto/token/:mint/pairs", ["mint"], ["chain"], []),
  /**
   * What a wallet holds: the native coin and every token, with USD values and a total. chain=all for every chain.
   * @param wallet The wallet's address: a Solana address, or a 0x address on an EVM chain.
   * @param [opts.chain] Which chain: solana, ethereum, base, bsc, arbitrum, polygon, avalanche, optimism, hyperevm, monad, abstract, sonic, berachain, sei, linea, z
   * @see https://memecoinapi.com/endpoints/wallet/
   */
  wallet: ep("GET", "/v1/crypto/wallet/:wallet", ["wallet"], ["chain"], []),
  /**
   * A wallet's recent transactions, newest first: status, fee, every balance that moved, a one-line summary.
   * @param wallet The wallet's address: a Solana address, or a 0x address on an EVM chain.
   * @param [opts.chain] Which chain: solana, ethereum, base, bsc, arbitrum, polygon, avalanche, optimism, hyperevm, monad, abstract, sonic, berachain, sei, linea, z
   * @param [opts.limit] How many, up to 25.
   * @see https://memecoinapi.com/endpoints/transactions/
   */
  transactions: ep("GET", "/v1/crypto/wallet/:wallet/transactions", ["wallet"], ["chain","limit"], []),
  /**
   * A wallet's recent activity in plain English, newest first: "Bought 1.2M BONK for 1.5 SOL on Raydium".
   * @param wallet The wallet's address: a Solana address, or a 0x address on an EVM chain.
   * @param [opts.chain] Which chain: solana, ethereum, base, bsc, arbitrum, polygon, avalanche, optimism, hyperevm, monad, abstract, sonic, berachain, sei, linea, z
   * @param [opts.limit] How many, up to 25.
   * @see https://memecoinapi.com/endpoints/activity/
   */
  activity: ep("GET", "/v1/crypto/wallet/:wallet/activity", ["wallet"], ["chain","limit"], []),
  /**
   * Realized and unrealized profit per token from the wallet's own trades over the last N days.
   * @param wallet The wallet's address: a Solana address, or a 0x address on an EVM chain.
   * @param [opts.chain] Which chain: solana, ethereum, base, bsc, arbitrum, polygon, avalanche, optimism, hyperevm, monad, abstract, sonic, berachain, sei, linea, z
   * @param [opts.days] How far back to read trades, 1 to 90 days.
   * @see https://memecoinapi.com/endpoints/pnl/
   */
  pnl: ep("GET", "/v1/crypto/wallet/:wallet/pnl", ["wallet"], ["chain","days"], []),
  /**
   * What is known about an address: exchange or protocol names, contract or not, age, transaction count.
   * @param wallet The wallet's address: a Solana address, or a 0x address on an EVM chain.
   * @param [opts.chain] Which chain: solana, ethereum, base, bsc, arbitrum, polygon, avalanche, optimism, hyperevm, monad, abstract, sonic, berachain, sei, linea, z
   * @see https://memecoinapi.com/endpoints/labels/
   */
  labels: ep("GET", "/v1/crypto/wallet/:wallet/labels", ["wallet"], ["chain"], []),
  /**
   * One transaction: status, fee, programs, every balance that moved, and what it did in one line.
   * @param signature The transaction signature (the tx hash on EVM chains).
   * @param [opts.chain] Which chain: solana, ethereum, base, bsc, arbitrum, polygon, avalanche, optimism, hyperevm, monad, abstract, sonic, berachain, sei, linea, z
   * @see https://memecoinapi.com/endpoints/transaction/
   */
  transaction: ep("GET", "/v1/crypto/transaction/:signature", ["signature"], ["chain"], []),
  /**
   * The newest confirmed block: number, hash, time and how many transactions it holds.
   * @param [opts.chain] Which chain: solana, ethereum, base, bsc, arbitrum, polygon, avalanche, optimism, hyperevm, monad, abstract, sonic, berachain, sei, linea, z
   * @see https://memecoinapi.com/endpoints/block/
   */
  block: ep("GET", "/v1/crypto/block/latest", [], ["chain"], []),
  /**
   * Any read-only JSON-RPC method, answered by a healthy node. Nothing that signs or sends.
   * @param [opts.method] Solana: one of the 50 read-only methods: getAccountInfo, getBalance, getBlock, getBlockHeight, getBlockTime, getBlocks, getBlocksWithLimit, 
   * @param [opts.params] The method's params array, as in the chain's JSON-RPC docs (solana.com/docs/rpc, ethereum.org/developers/docs/apis/json-rpc).
   * @param [opts.chain] Which chain: solana, ethereum, base, bsc, arbitrum, polygon, avalanche, optimism, hyperevm, monad, abstract, sonic, berachain, sei, linea, z
   * @see https://memecoinapi.com/endpoints/rpc/
   */
  rpc: ep("POST", "/v1/crypto/rpc", [], [], ["method","params","chain"]),
  /**
   * Whether each data source is answering right now: latency and last error from our own recent calls. No key.
   * @see https://memecoinapi.com/endpoints/status/
   */
  status: ep("GET", "/v1/crypto/status", [], [], []),
  /**
   * The 20 tokens trending over the window, as full token records without the pair list.
   * @param [opts.window] Ranked over 5m, 1h, 6h or 24h.
   * @param [opts.chain] Which chain: solana, ethereum, base, bsc, arbitrum, polygon, avalanche, optimism, hyperevm, monad, abstract, sonic, berachain, sei, linea, z
   * @see https://memecoinapi.com/endpoints/trending/
   */
  trending: ep("GET", "/v1/crypto/trending", [], ["window","chain"], []),
  /**
   * The 10 tokens trending over 24h on a chain, as full token records. No key, no charge, never an error.
   * @param [opts.chain] Which chain: solana, ethereum, base, bsc, arbitrum, polygon, avalanche, optimism, hyperevm, monad, abstract, sonic, berachain, sei, linea, z
   * @see https://memecoinapi.com/endpoints/feed/
   */
  feed: ep("GET", "/v1/crypto/feed", [], ["chain"], []),
  /**
   * The newest tokens to get a trading pool, as full token records without the pair list.
   * @param [opts.chain] Which chain: solana, ethereum, base, bsc, arbitrum, polygon, avalanche, optimism, hyperevm, monad, abstract, sonic, berachain, sei, linea, z
   * @see https://memecoinapi.com/endpoints/new/
   */
  new: ep("GET", "/v1/crypto/new", [], ["chain"], []),
  /**
   * Find up to 10 tokens by name, symbol or address: exact matches first, then by 24h volume. No pair list.
   * @param [opts.q] A name, symbol or token address.
   * @param [opts.chain] Which chain: solana, ethereum, base, bsc, arbitrum, polygon, avalanche, optimism, hyperevm, monad, abstract, sonic, berachain, sei, linea, z
   * @see https://memecoinapi.com/endpoints/search/
   */
  search: ep("GET", "/v1/crypto/search", [], ["q","chain"], []),
  /**
   * Every perpetual futures market on an exchange: mark price, funding, open interest, 24h volume. Biggest first.
   * @param [opts.venue] Which exchange: hyperliquid, binance, bybit, dydx, or all for every exchange in one list. Default hyperliquid.
   * @see https://memecoinapi.com/endpoints/perps/
   */
  perps: ep("GET", "/v1/crypto/perps", [], ["venue"], []),
  /**
   * One perpetual market: mark and index price, funding per 8h and per year, open interest and its 24h change.
   * @param symbol The coin as a plain base asset: BTC, ETH, SOL, HYPE. Exchange spellings like BTCUSDT or BTC-USD work too.
   * @param [opts.venue] Which exchange: hyperliquid, binance, bybit, dydx. Default hyperliquid.
   * @see https://memecoinapi.com/endpoints/perp/
   */
  perp: ep("GET", "/v1/crypto/perp/:symbol", ["symbol"], ["venue"], []),
  /**
   * A perpetual's funding rate history, newest first, each payment also shown as a yearly percentage.
   * @param symbol The coin as a plain base asset: BTC, ETH, SOL, HYPE. Exchange spellings like BTCUSDT or BTC-USD work too.
   * @param [opts.venue] Which exchange: hyperliquid, binance, bybit, dydx, or all for every exchange in one list. Default hyperliquid.
   * @param [opts.limit] How many funding payments, newest first, up to 500.
   * @see https://memecoinapi.com/endpoints/funding/
   */
  funding: ep("GET", "/v1/crypto/perp/:symbol/funding", ["symbol"], ["venue","limit"], []),
  /**
   * Open, high, low, close and USD volume candles for a perpetual futures market, newest first.
   * @param symbol The coin as a plain base asset: BTC, ETH, SOL, HYPE. Exchange spellings like BTCUSDT or BTC-USD work too.
   * @param [opts.venue] Which exchange: hyperliquid, binance, bybit, dydx. Default hyperliquid.
   * @param [opts.interval] Candle width: 1m, 5m, 1h or 1d.
   * @param [opts.limit] How many candles, up to 500.
   * @see https://memecoinapi.com/endpoints/perp-candles/
   */
  perpCandles: ep("GET", "/v1/crypto/perp/:symbol/candles", ["symbol"], ["venue","interval","limit"], []),
};

// Live launches + trades over WebSocket. Returns a handle; call handle.close() to stop.
// opts.onError/onClose are notified of socket events. With opts.reconnect, an
// unexpected close reconnects with backoff (opts.maxReconnects, opts.baseDelayMs)
// and resubscribes; a manual close() never reconnects.
export function stream({ channel = 'launches', mint, onEvent, onError, onClose, reconnect = false, maxReconnects = 5, baseDelayMs = 250, key = process.env.MEMECOINAPI_KEY, baseUrl, WebSocketImpl, signal } = {}) {
  if (!key) throw new MemecoinApiError('No API key. Make one at ' + KEY_URL + ', then: export MEMECOINAPI_KEY=c2a_...', 401, 'missing_api_key');
  if (typeof channel !== 'string' || !channel.trim()) throw new MemecoinApiError('Channel must be a non-empty string.', 400, 'bad_channel');
  if (mint !== undefined && mint !== null && mint !== '') addr(mint, 'mint');
  const Impl = WebSocketImpl || globalThis.WebSocket;
  if (!Impl) throw new Error('No WebSocket implementation: use Node 22+, a browser, or pass { WebSocketImpl }.');
  const endpoint = (baseUrl || process.env.MEMECOINAPI_URL || API).replace(/\/$/, '');
  const url = `${endpoint.replace(/^http/, 'ws')}/v1/memecoin/stream?key=${encodeURIComponent(key)}`;
  let socket = null;
  let closed = false;
  let attempts = 0;
  let timer = null;
  const connect = () => {
    if (closed) return;
    socket = new Impl(url);
    socket.onopen = () => {
      attempts = 0;
      socket.send(JSON.stringify({ subscribe: channel, ...(mint ? { mint } : {}) }));
    };
    socket.onmessage = (m) => { let e; try { e = JSON.parse(m.data); } catch { return; } if (e.type !== 'subscribed') onEvent?.(e); };
    socket.onerror = (event) => { onError?.(event); };
    socket.onclose = (event) => {
      onClose?.(event);
      if (closed || !reconnect || attempts >= maxReconnects) {
        signal?.removeEventListener('abort', close);
        return;
      }
      timer = setTimeout(connect, baseDelayMs * 2 ** attempts);
      attempts += 1;
    };
  };
  const close = () => {
    if (closed) return;
    closed = true;
    signal?.removeEventListener('abort', close);
    if (timer !== null) clearTimeout(timer);
    socket?.close();
  };
  if (!signal?.aborted) {
    connect();
    if (signal?.aborted) close();
    else signal?.addEventListener('abort', close, { once: true });
  }
  return {
    close,
    get socket() { return socket; },
  };
}

export function createClient(defaults = {}) {
  const withDefaults = (options = {}) => {
    const merged = { ...defaults };
    for (const [key, value] of Object.entries(options ?? {})) {
      if (value !== undefined) merged[key] = value;
    }
    return merged;
  };
  const bind = (group) => Object.fromEntries(
    Object.entries(group).map(([name, endpoint]) => [name, (...args) => {
      const index = endpointOptionIndex.get(endpoint);
      args[index] = withDefaults(args[index] ?? {});
      return endpoint(...args);
    }])
  );
  return {
    memecoin: bind(memecoin),
    crypto: bind(crypto),
    stream: (options = {}) => stream(withDefaults(options)),
    call: (path, options = {}) => call(path, withDefaults(options)),
  };
}

export default { memecoin, crypto, stream, call, createClient };
