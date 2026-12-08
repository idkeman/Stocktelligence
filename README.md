# Stocktelligence

A static stock-market research dashboard for GitHub Pages.

## Features

- A saved watchlist with quote counters and price charts that automatically refresh every 30 seconds
  while the page is visible.
- A portfolio profit tracker that imports Investopedia MHTML/HTML snapshots or CSV holdings, calculates purchase cost and current market value, and refreshes imported holdings with the dashboard's 30-second quote cycle. Imported holdings are saved in browser localStorage.
- Market requests are queued with a three-request concurrency limit, a 20-second timeout, and
  retry/backoff handling for temporary provider failures.
- Interactive price charts for 1D, 5D, 1M, 3M, and 1Y ranges.
- Market-open markers on charts, using the first bar of each trading session (NYSE core open: 9:30
  AM Eastern Time).
- Daily spike-time and plummet-time analysis, refreshed every five minutes while the page is
  visible.
- Company/ticker search and a locally saved watchlist.
- Average daily spike-time estimates for every ticker in the watchlist, plus a detailed view for the
  selected stock.
- Per-company STRONG BUY / BUY / HOLD / SELL / STRONG SELL signals. Strong signals require the
  observed session extreme to reach at least 1.5 times the historical average five-minute
  spike/plummet move; simultaneous buy- and sell-side triggers remain HOLD.
- A selected-company news feed showing up to ten recent Yahoo Finance headlines with publisher,
  publication time, and direct article links. It refreshes about every five minutes while the page
  is visible and reloads when the selected ticker changes.
- A daily fluctuation leaderboard showing up to eight watchlist companies ranked by the dollar gap
  between today's high and low, with the gap as a percentage of session open for cross-price
  context.
- Per-company BUY / SELL / HOLD signals that compare the latest regular-session low/high against
  that company's average historical five-minute plummet/spike percentages. Both triggers reached
  produces a mixed HOLD; at least five completed sessions per pattern are required.
- A long-term price-history screen for every watchlist company, comparing the latest price with
  monthly closing prices approximately 1, 2, 3, 5, and 10 years earlier. It reports each period's
  percentage return, average monthly high and low, the average high-low spread per share and as a
  percentage, the current-price move to the average high/low, an illustrative $1,000 investment
  gain/loss at the average high, an overall positive/mixed/weak/wait screen, and the maximum
  observed drawdown across the available history. Long-range data is cached for 24 hours and
  refreshed daily.
- Buy-watch and sell-watch timing windows centered on the selected stock's average daily plummet and
  spike times. Each window spans 30 minutes and requires at least five completed sessions; the
  dashboard reports the sample count and current window status.

## Deploy

The site is plain HTML, CSS, and JavaScript. Enable GitHub Pages for the repository and choose the
main branch with the root folder.

## Market data and limitations

Stock bars and quote metadata are requested from Yahoo Finance's chart endpoint through
proxy.cors.dev so the static site can fetch the data from a browser. The Yahoo Finance endpoint is
undocumented and the CORS relay is a third-party service; availability, rate limits, and response
formats can change. The app surfaces relay/provider errors, limits concurrent requests, and retries
temporary failures, but cannot guarantee provider uptime. Data may be delayed and is not represented
as an exchange-authorized real-time feed. Do not use this page as an execution platform or as the
sole basis for a trading decision.

The long-term screen requests up to ten years of monthly bars for each watchlist ticker. It compares
the latest quote with the closest available monthly close near 1, 2, 3, 5, and 10 years earlier, and
calculates the largest peak-to-trough drawdown in the available monthly series. For each
1/2/3/5/10-year window, it averages the monthly high and low values and calculates their spread. It
also calculates how far today's price is from those average levels and shows a hypothetical $1,000
investment outcome if price reached the average high or low. These are historical scenarios, not
forecasts or guaranteed returns. Its positive/mixed/weak label is a simple historical
price-performance screen, not a valuation model: it does not assess earnings, cash flow, debt,
dividends, dilution, or valuation multiples. A strong historical return does not establish that a
stock is currently undervalued or worth buying.

The spike analyzer requests one month of five-minute bars and refreshes its cached analysis every
five minutes. For each available trading day, it identifies the session's largest positive
five-minute close-to-close percentage move. It then averages the time-of-day of those daily moves.
The sample count is shown in the dashboard. This is a descriptive historical statistic, not a
forecast or a claim that the stock spikes at that time every day. The buy/sell outlook uses a
30-minute window centered on the average plummet/spike time, requires at least five samples, and
does not confirm a reversal or provide a price target. Treat it as a timing reference only.

NYSE core trading hours are 9:30 a.m. to 4:00 p.m. Eastern Time on trading days. Actual market
holidays and early closes are determined by the exchange calendar; this static dashboard does not
independently calculate exchange holidays.

## Privacy

The watchlist is stored in the browser's localStorage. No account or sign-in is required. Stock
ticker queries are sent to the configured market-data endpoint and its CORS relay.


## Company news

The selected-company news panel requests up to ten headlines from Yahoo Finance's undocumented
finance search endpoint through the same public CORS relay used for quote data. It refreshes
approximately every five minutes while the browser tab is visible, refreshes when a different ticker
is selected, and provides direct links to publisher articles. The feed depends on Yahoo Finance and
the third-party relay; headline coverage, timestamps, links, availability, and refresh timing are
not guaranteed. Opening an article takes the user to the publisher's site.


## Market-wide fluctuation scanner

The fluctuation leaderboard is no longer limited to the saved watchlist. It combines multiple Yahoo
Finance US equity screeners (`most_actives`, `small_cap_gainers`, `day_gainers`, `day_losers`, and
`aggressive_small_caps`), deduplicates symbols, and ranks available daily high-minus-low dollar
ranges. Each predefined Yahoo screener returns at most 250 results, so this is a broad market scan
rather than a guarantee that every US-listed security is included. It refreshes every five minutes
while the page is visible and can be refreshed manually. Results depend on Yahoo Finance and the
public CORS relay.


## Daily high/low percentages

The selected quote view shows the daily high and low as prices and percentages relative to the
regular-session open. Percentages are labelled "from open" and are unavailable if a valid open is
missing.

## Paired spike/plummet outlook

Spike and plummet timing cards are displayed side by side. Each includes its corresponding
sell-watch or buy-watch window and the historical average size of the largest daily five-minute
move. These are descriptive historical measurements, not forecasts.

## Market news catalyst monitor

The market headline monitor scans up to 12 symbols from the broad-market fluctuation leaders and up
to 4 watchlist names. It screens Yahoo Finance headlines from the past seven days into potential
positive, potential negative, or mixed/unclear categories using keyword rules, collapses duplicate
titles, and shows publisher links and publication ages. It refreshes approximately every five
minutes while the page is visible. It is not AI sentiment analysis: keyword rules can miss context
or misclassify rumors, allegations, sarcasm, and mixed reports. Coverage is limited to the scanned
symbols; categories are research prompts, not buy/sell recommendations.


## Custom Market Pulse watchlist

The Market Pulse news scanner supports a custom list of up to 30 ticker symbols. Add a ticker in the
Market Pulse controls or remove it with the × control. The list is saved in the browser's local
storage. When at least one custom ticker is saved, it replaces the automatic symbol selection;
clearing all custom tickers restores automatic selection from market fluctuation leaders and the
watchlist. The scanner checks up to 8 recent headlines per ticker, deduplicates matching titles, and
displays up to 12 headlines in each catalyst category. News is polled about every five minutes while
the tab is visible, with a manual refresh control. This is polling, not a guaranteed live push feed;
feed availability and freshness depend on Yahoo Finance and the public CORS relay.


## Ticker-strip Market Pulse

The YOUR MARKET PULSE strip below the page heading can be customized independently of the watchlist
and the market-news catalyst scanner. Add or remove up to 30 ticker symbols; the selected list is
saved in browser localStorage under `stocktelligence-ticker-pulse`. When no custom list is saved,
the strip displays the first five watchlist tickers. Quote refreshes include the selected Market
Pulse symbols as well as the watchlist and selected company. This list is local to the
browser/device and is not synchronized across devices.


## Portfolio profit tracker

Upload an Investopedia `.mhtml`, `.mht`, `.html`, or `.htm` portfolio snapshot, or a CSV containing ticker/symbol, quantity/shares, and purchase price/average cost columns. The dashboard calculates each holding's invested cost, current value, unrealized profit/loss, and overall return using the latest available quote. Imported positions are saved in the browser's localStorage and included in the regular quote refresh while the page is visible. This is an unrealized holdings snapshot: it does not calculate closed trades, dividends, commissions, taxes, or options, and quote freshness depends on Yahoo Finance and the public CORS relay.


## Investopedia simulator connection (read-only)

The Portfolio Tracker now includes an optional Supabase-backed Investopedia connection.

1. Open **Portfolio tracker** on the deployed Stocktelligence site.
2. Create a Stocktelligence account or sign in. This account protects the saved brokerage session and is separate from Investopedia.
3. Enter the email address associated with Investopedia and select **Send verification code**.
4. Enter the five-digit code sent to your email and select **Verify code & connect**.
5. Use **Sync now** to refresh the portfolio. While connected, Stocktelligence also checks for updated portfolio data about every five minutes while the page is open.

The connection imports the active simulator portfolio's stock holdings, quantities, purchase prices, Investopedia quote prices, account value, buying power, and cash. Existing file upload remains available as a fallback. Disconnecting removes the saved Investopedia session.

**Security and compatibility:** Investopedia does not publish a supported simulator API. This integration uses the simulator's undocumented login/token and GraphQL endpoints. The initial connection now uses Investopedia's passwordless email-code flow and stores the short-lived login challenge encrypted in Supabase while you enter the code. Investopedia's authentication endpoints are undocumented and may change; if its current form or token exchange differs, the connection will report the failed step without storing an Investopedia password. Continue using the portfolio file importer if Investopedia changes the flow. After a successful connection, refresh tokens are encrypted server-side in Supabase and scoped to the signed-in Stocktelligence user. The Edge Function contains only fixed read-only GraphQL queries; it does not include trade placement, editing, or cancellation operations.
