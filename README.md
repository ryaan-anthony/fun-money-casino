# Fun Money Casino
Six casino games in your pocket: slots, blackjack, Texas Hold'em, roulette, craps and Bầu Cua. All play money. You start with $200, and when it's gone there's an ATM.

No ads, no purchases, no accounts, no servers. It works offline and your balance stays on your phone.

## Get it on a phone
- **Android 12 or newer:** open the latest run under **Actions > Apps**, download **FunMoneyCasino-android**, unzip it and open the APK. Pushing a tag such as `v1.0` also puts the APK on the Releases page.
- **iPhone (iOS 16 or newer):** needs a Mac with Xcode and Node 24. Run `npm ci && npx cap sync ios`, open `ios/App/App.xcodeproj`, choose your team under Signing, plug in the phone and press Run.

## How we know it's fair
`npm test` checks the rules in `game/engine.js`:
- Exact odds, by going through every outcome: slots return 97.0%, every roulette bet has the 2.70% edge, every craps bet has its textbook edge (before rounding to the dollar), Bầu Cua 7.87%.
- All 2,598,960 five-card poker hands, plus seven-card showdowns and side pots compared with a second, separately written set of rules.
- 150,000 random blackjack rounds settled twice, and textbook play losing about half a percent.
- Dice, wheel, shuffle and seats show no favorites, and the computer players never see your cards.

`npm run test:mutants` plants mistakes in the rules, one at a time, and checks that the tests catch each one.
`npm run test:screen` plays the real screens at random. It checks that every dollar is accounted for and that the reels, dice, wheel and cards you see are the ones that paid.

The apps are only built when all of this passes.

House rules: payouts round to the nearest dollar, and half a dollar goes to you. Chips on a table when the app closes come back to you.

## Layout
- `game/` the whole game, plain JavaScript with no build step. Serve this folder to play in a browser.
- `android/`, `ios/` the apps around it (Capacitor).
- `test/`, `tools/` the checks above, and the ones that play on a virtual phone.

`android/app/sideload.keystore` only signs builds for your own devices, and its password is public. A Google Play release needs a separate private key that is never committed.
