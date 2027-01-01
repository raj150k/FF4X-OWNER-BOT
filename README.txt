FF4X OWNER BOT — public inbox relay for the FF4X Owner
========================================================

WHAT IT DOES
- Random users open the bot, tap Start ONCE, then send anything:
  text, photo, video, document, voice, sticker, location...
- Every message is delivered to the Owner (Telegram ID 8636937438)
  together with the sender's name, @username and numeric ID.
- Owner REPLY to any delivered message inside this bot chat ->
  your reply goes straight back to that user.
- /start shows the welcome photo (assets/welcome.jpg).
- Edited messages are also forwarded (labelled "Edited Message").

IMPORTANT TELEGRAM RULES (cannot be changed by code)
1) Every bot shows a START button. There is no bot that opens like a
   normal person chat without Start. After the one Start tap, users
   NEVER need /start or any menu again — they just send messages.
2) @ff4x_owner is your PERSONAL account username. Telegram does not
   allow a bot with the same username. The bot's DISPLAY NAME will be
   "FF4X OWNER" (that is what users see), but its username must be a
   free name ending in "bot", e.g. FF4XOwnerBot.
3) YOU (owner) must open the new bot and press Start once, so the bot
   is allowed to DM you at 8636937438. Until then forwards fail.

CREATE THE BOT (@BotFather)
1) Open @BotFather -> send /newbot
2) Name:        FF4X OWNER
3) Username:    FF4XOwnerBot        (must end with "bot"; if taken use
                FF4XOfficialOwnerBot)
4) Copy the token BotFather gives you.
5) Optional but recommended: /setuserpic -> select this bot -> upload
   the FF4X black/red anime picture (bot profile photo).

DEPLOY — OPTION A: RENDER (free, recommended, always online)
1) Create a NEW GitHub repo: FF4X-OWNER-BOT (owner raj150k).
   Push this folder's files to the repo ROOT
   (index.js, package.json, .env.example, README.txt, assets/).
2) render.com -> New Web Service -> connect that repo.
   - Runtime: Node
   - Build Command: npm install
   - Start Command: npm start
   - Root Directory: (EMPTY)
3) Environment variables:
   BOT_TOKEN          = (token from BotFather)
   OWNER_TELEGRAM_ID  = 8636937438
   WEBHOOK_URL        = https://<your-service-name>.onrender.com
4) Create service -> wait for "Live".
5) Open the bot, press Start (as owner). Done.

DEPLOY — OPTION B: TERMUX (long polling, no WEBHOOK_URL)
1) Push this folder to its own GitHub repo root.
2) In Termux: clone/copy folder, then:
     npm install
   Create .env from .env.example (BOT_TOKEN + OWNER_TELEGRAM_ID,
   WEBHOOK_URL empty), then:
     node index.js
   Keep Termux open (or use a session manager).

TEST
- From a friend's / second Telegram account: open the bot, Start,
  send "hello" + a photo. Your personal account (8636937438) should
  receive the message with the sender's name, @username and ID.
- Reply to that message in the bot chat -> the friend gets your reply.
