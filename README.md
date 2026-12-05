# Stall

Stall is a pocket point of sale for Solana Mobile. I type a price in my own currency, Stall converts it with live CoinGecko rates, locks the rate for a short window, shows a Solana Pay QR with a unique reference and confirms the payment on chain before the customer walks away.

I built Stall from scratch for the Solana Mobile and CoinGecko track after December 1, 2026, starting from the official `npx solana-mobile@latest create` Expo kit wallet scaffold.

Website: https://stall.kutluhaneth.com
APK: https://github.com/kutluhaneth46/stall/releases/latest/download/stall.apk

<p>
  <img src="docs/screens/till.png" width="200" alt="Till" />
  <img src="docs/screens/charge.png" width="200" alt="Solana Pay QR" />
  <img src="docs/screens/review.png" width="200" alt="Pay with Mobile Wallet Adapter" />
  <img src="docs/screens/receipt.png" width="200" alt="Receipt" />
</p>

## What I built

| Screen | What it does |
| --- | --- |
| Till | Keypad in sixteen local currencies, live SOL and USDC conversion, rate age and price lock length |
| Charge | Solana Pay transfer request QR with a fresh reference, countdown, automatic requote, pay on this phone, share link |
| Pay | Connect a wallet, get devnet test SOL from my faucet, open the demo stall, scan a QR or paste a link |
| Review | Shows merchant, item, amount and its value in my currency, then signs and sends through Mobile Wallet Adapter |
| Receipt | Thermal style receipt with the rate used, payer, recipient and an explorer link |
| Sales | Day close in my currency at the rates I sold at and at the live rate, shareable report |
| Settings | Language in eight languages, currency, asset, where payments land, Seeker identity |

## How Coingecko API is used

CoinGecko is the pricing engine of the till. The app never holds the API key. It calls my small proxy at `stall.kutluhaneth.com/api`, which calls the CoinGecko Pro API with the key from a server environment variable.

* `GET /simple/price?ids=solana,usd-coin,seeker&vs_currencies=<fiat>,usd&include_24hr_change=true&include_last_updated_at=true`
  * `solana` price in the seller currency turns a fiat price into a SOL amount.
  * `usd-coin` price in the seller currency does the same for USDC, and its USD price drives a peg check. If USDC is more than 0.5 percent off its peg, the till refuses USDC and asks for SOL.
  * `solana` 24 hour change sets the price lock window: 60 seconds when the move is under 5 percent, 45 seconds under 10 percent and 30 seconds above that. When the window ends, the charge is requoted with a new reference.
  * `seeker` gives the SKR price shown in the app.
  * `last_updated_at` is shown next to every converted amount as the rate age.
* The demo stall route converts a menu price into the tester's currency and then into SOL, so every demo order is priced live.
* Every screen that shows CoinGecko data carries the line "Price data by CoinGecko".

Proxy routes, in `web/api`:

| Route | Purpose |
| --- | --- |
| `GET /api/rates?vs=try` | CoinGecko rates, 24 hour change, lock window. Cached at the edge for 15 seconds |
| `POST /api/demo/order` | A real Solana Pay request from the demo till, priced from CoinGecko |
| `POST /api/faucet` | Sends 0.1 devnet SOL to wallets that have less than 0.08 SOL |

## How Solana Mobile is used

* **Mobile Wallet Adapter.** `@wallet-ui/react-native-kit` connects to any MWA wallet on the phone, such as Seeker's Seed Vault wallet, Phantom, Solflare or the Fake Wallet. The buyer flow signs and sends a real devnet transfer with `getTransactionSigner` and `signAndSendTransactionMessageWithSigners`. The private key never leaves the wallet.
* **Solana Pay.** I wrote the transfer request encoder, parser and verifier in `src/lib/solana-pay.ts` with `@solana/kit`. SOL uses the System program transfer. USDC uses an idempotent associated token account create plus `transferChecked`. The reference key is attached as a read only account, and the seller phone finds the payment with `getSignaturesForAddress(reference)` and checks recipient, token and amount from the parsed transaction before marking it paid.
* **Seeker identity.** `@solana-mobile/skr-domain` shows the seller's `.skr` name instead of a long address, and `@solana-mobile/skr-genesis-token` shows a Seeker verified badge on the receipt when the seller holds a Seeker Genesis Token.
* **Phone native touches.** Camera QR scanning, haptics and a local notification when money arrives, the screen stays awake while a QR is on display.
* **Network.** Payments run on devnet so judges can test for free. Seeker identity lookups read mainnet, where `.skr` names and Genesis Tokens live.

## Try it on one phone

1. Install the APK and a wallet that supports Mobile Wallet Adapter, set to devnet. The [Fake Wallet](https://github.com/solana-mobile/mobile-wallet-adapter/releases) works on an emulator.
2. Open Pay, connect, tap **Get test SOL**.
3. Tap **Demo stall**, approve the order in the wallet, watch the receipt appear.
4. To try the seller side, open Settings and choose **Use the demo till** as the receive address, then charge any amount on the Till and tap **Pay on this phone**.

## Setup

```bash
npm install
npm run android        # development build on a device or emulator
```

Release APK for Seeker and emulators:

```bash
export STALL_KEYSTORE=/path/outside/repo/stall-release.jks
export STALL_KEYSTORE_PASS=...
./scripts/build-apk.sh
```

Proxy and website, deployed on Vercel from `web/`:

```bash
cd web
cp .env.example .env    # COINGECKO_API_KEY, FAUCET_SECRET_KEY, SOLANA_RPC_URL
npm install
```

`scripts/devnet-selftest.mts` sends a real devnet Solana Pay payment and verifies it by reference with the same code the app uses.

## Stack

Expo SDK 58, React Native 0.88, Expo Router, `@solana/kit`, `@wallet-ui/react-native-kit`, `@solana-program/system`, `@solana-program/token`, `react-native-mmkv`, `nanostores`, `expo-camera`, `expo-haptics`, `expo-notifications`, `react-qr-code`.

## Credits

* Price data by [CoinGecko](https://www.coingecko.com/en/api).
* Scaffolded with the Solana Mobile Expo kit wallet template, Apache 2.0.
* App design inspired by the free [Makaryo Point Of Sales](https://www.figma.com/community/file/1535690091900824836) Figma kit, CC BY 4.0.
* Website based on [New Age](https://startbootstrap.com/theme/new-age) by Start Bootstrap, MIT.

Developed by [KutluhanEth](https://kutluhaneth.com) · [X](https://x.com/kutluhaneth) · [Telegram](https://t.me/kutluhaneth) · [GitHub](https://github.com/kutluhaneth46)
