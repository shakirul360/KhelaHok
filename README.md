# KhelaHok (খেলা হোক)

Book a football turf in Dhaka, fill your team and split the cost.

One Expo (React Native) codebase runs in the browser now and builds the Android app later.
It also holds a second website, where turf owners run their calendar, prices and earnings.

## Run it

You need Node 22 or newer.

```
npm install
npm run web
```

The browser opens at http://localhost:8081. Narrow the window or use the browser's phone view.
Any valid Bangladeshi mobile number works, and the sign-in code is `1971`.

The turf owner website runs on its own:

```
npm run owner
```

It opens at http://localhost:8082 with the same sign-in code. Pick any turf to try it.

```
npm test            # booking rules
npm run typecheck
```

## Where things are

| Folder | What it holds |
|---|---|
| `src/app` | One file per screen. The file path is the address. |
| `src/ui` | Colours and fonts (`theme.ts`), shared components (`kit.tsx`), artwork (`art.tsx`) |
| `src/domain/engine.ts` | Booking, cutoff, refund and rating rules, with no screen code |
| `src/domain/venue.ts` | What a turf can do: slots, closures, prices, staff, earnings |
| `src/owner` | The turf owner website: its screens (`routes`), sample bookings and storage |
| `src/data` | Sample data and storage on the device |
| `tests` | Tests for the rules |

To change the look, start with `src/ui/theme.ts`. The background is `src/ui/backdrop.tsx`.

Maps come from OpenStreetMap, which needs no account. Directions open in Google Maps.

## What isn't real yet

There is no server. The five turfs are real, but their prices, free times and rules are placeholders
(change them in `src/data/seed.ts`). Players, games and tournaments are made up, and everything you do is saved only in your own browser.
No text messages are sent and no money moves. Sample players answer you on their own (`src/data/demo.ts`),
and Profile, Test tools moves time forward so you can try the deadlines.

The player app and the owner website don't share data until there is a server: a booking made in one
doesn't show in the other.

## Rules still to confirm

- Paid players have 2 hours to cover a shortfall after the cutoff.
- Booking after the cutoff means the host pays in full and can't cancel.
- A turf keeps 25% or 50% of the deposit when a game is cancelled.
- A weekly booking pays every week's deposit at the start.
- Refunds arrive as credit in the app.
- Tournaments stop at registration.
