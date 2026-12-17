# Anime Cinema Auction

Live multiplayer auction: one person hosts a room, friends join with a 5-letter code (or invite link), and everyone bids on anime characters against a countdown. No accounts needed. The server runs the clock and checks every bid.

## Option A: put it online for free (Render) - about 5 minutes
1. Create a free GitHub account if you don't have one, then make a **new repository** (e.g. `anime-auction`).
2. On the repo page choose **Add file > Upload files**, drag in everything from this folder (`server.js`, `package.json`, `render.yaml`, the `public` folder, etc. - NOT `node_modules`), and commit.
3. Go to https://render.com, sign up with GitHub, choose **New > Web Service** and pick your repo.
   - Runtime: Node
   - Build command: `npm install`
   - Start command: `npm start`
   - Instance type: **Free**
   (Or use **New > Blueprint** and Render reads `render.yaml` for you.)
4. After the first deploy you get a URL like `https://anime-auction-xxxx.onrender.com`. Send it to your friends. That's the game link.

Free-tier notes: the service sleeps after ~15 minutes with no visitors, and the first visit afterwards takes ~30-60 seconds to wake. Open the link yourself a minute before game time. Rooms live in memory, so a restart or redeploy clears them.

## Option B: play tonight from your own laptop (no hosting)
1. Install Node.js 18+ from https://nodejs.org
2. In this folder run:  `npm install`  then  `npm start`
3. Open http://localhost:3000 and create a room.
4. To let friends in, run a tunnel in a second terminal (no account needed):
   `cloudflared tunnel --url http://localhost:3000`
   (install: https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/ )
   It prints an `https://something.trycloudflare.com` link. Send that link. Alternatives: `ngrok http 3000`.
   Your laptop must stay on and online during the game.

## How it plays
- Host sets: anime pool, tiers, number of characters, bid timer, last-second extension, minimum raise, budget (default 2,500 Cr).
- Each lot starts at the character's base price (S 500, A 400, B 300, C 200, D 100 Cr).
- Quick-bid buttons (Min, +25, +50, +100, +250, +500) plus a custom amount. You can't bid more than your purse or outbid yourself.
- A bid in the last seconds extends the clock. Highest bid at zero wins; no bids = unsold.
- Host can skip a lot or end the auction. Closing the host's tab does not stop the game; if the host stays away 30s, host duties pass to the next connected player.
- Rejoin after a refresh or dropped connection automatically (same browser).
- Afterwards each player assigns movie roles to the characters they bought.

## Files
- `server.js` - HTTP + WebSocket server, all auction rules
- `public/index.html` - the game UI
- `public/data.js` - character roster and prices (edit this to add or change characters)
