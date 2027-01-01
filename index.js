// FF4X OWNER Bot — public contact / inbox relay for the FF4X Owner.
//
// How it works:
//  - Anybody opens the bot, taps Start once (Telegram rule for ALL bots),
//    then simply sends text / photo / video / document / voice / sticker /
//    anything — no menu, no commands needed after that.
//  - Every message is delivered to the Owner's Telegram ID
//    (OWNER_TELEGRAM_ID, default 8636937438) together with the sender's
//    name, @username and numeric Telegram ID.
//  - The Owner can REPLY to any delivered message inside this bot chat and
//    the reply is sent back to that user automatically.
//
// IMPORTANT: the Owner must open this bot and press Start once himself,
// otherwise Telegram forbids the bot from DM-ing him.
//
// Run modes:
//  - WEBHOOK_URL set   -> Express webhook server (Render free web service)
//  - WEBHOOK_URL unset -> long polling (Termux / local machine)
require('dotenv').config();
const express = require('express');
const fs = require('fs');
const path = require('path');
const { Telegraf } = require('telegraf');

const BOT_TOKEN = String(process.env.BOT_TOKEN || '').trim();
if (!BOT_TOKEN) {
  console.error('ERROR: BOT_TOKEN env is missing. Create a bot with @BotFather and set it.');
  process.exit(1);
}

const OWNER_ID = Number(String(process.env.OWNER_TELEGRAM_ID || '8636937438').replace(/\D/g, ''));
if (!OWNER_ID) {
  console.error('ERROR: OWNER_TELEGRAM_ID env is missing/invalid.');
  process.exit(1);
}

const bot = new Telegraf(BOT_TOKEN);

// Owner-chat message_id -> original sender Telegram ID (for reply relay).
const replyMap = new Map();
// Per-user throttle for the "delivered" confirmation text.
const lastConfirmAt = new Map();
// Per-owner throttle for the plain-message hint.
let lastOwnerNoticeAt = 0;

function esc(s) {
  return String(s == null ? '—' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function truncate(str, max) {
  const s = String(str);
  return s.length <= max ? s : s.slice(0, max - 1) + '…';
}

function senderName(from) {
  return [from.first_name, from.last_name].filter(Boolean).join(' ').trim() || '—';
}

function senderInfo(ctx, edited) {
  const from = ctx.from;
  const uname = from.username ? `@${esc(from.username)}` : '—';
  return [
    `${edited ? '✏️ <b>Edited Message — FF4X OWNER</b>' : '📩 <b>New Message — FF4X OWNER</b>'}`,
    `👤 Name: ${esc(senderName(from))}`,
    `🔗 Username: ${uname}`,
    `🆔 Telegram ID: <code>${from.id}</code>`,
  ].join('\n');
}

const CAPTION_TYPES = new Set([
  'photo', 'video', 'document', 'animation', 'audio', 'voice', 'video_note',
]);

function contentType(msg) {
  const keys = [
    'text', 'photo', 'video', 'document', 'animation', 'audio', 'voice',
    'video_note', 'sticker', 'contact', 'location', 'venue', 'poll', 'dice',
  ];
  return keys.find((k) => msg[k] !== undefined) || 'unknown';
}

async function reactSafe(chatId, messageId, emoji) {
  try {
    await bot.telegram.setMessageReaction(chatId, messageId, [
      { type: 'emoji', emoji },
    ]);
  } catch (_) { /* older clients / reactions unavailable — ignore */ }
}

// ---- welcome -------------------------------------------------------------------
async function sendWelcome(ctx) {
  const isOwner = ctx.from.id === OWNER_ID;
  const firstName = esc(ctx.from.first_name || 'there');
  const caption = isOwner
    ? [
        '╭─「 👑 FF4X OWNER 」─',
        '│',
        `│ Welcome back, Owner! 👋`,
        '│',
        '│ 📩 User messages will arrive here',
        '│    with their name + Telegram ID.',
        '│',
        '│ 💬 Reply to any message to',
        '│    answer that user directly.',
        '│',
        '│ <i>FF4X Owner Inbox Bot</i>',
        '╰──────────────────',
      ].join('\n')
    : [
        '╭─「 👑 FF4X OWNER 」─',
        '│',
        `│ Welcome, <b>${firstName}</b>! 🎉`,
        '│',
        '│ এখানে যেকোনো মেসেজ, ছবি বা',
        '│ ভিডিও পাঠান — সরাসরি FF4X',
        '│ Owner-এর কাছে পৌঁছে যাবে।',
        '│',
        '│ 🔑 Key · 💰 Payment · 👥 Reseller',
        '│ যেকোনো প্রয়োজনে মেসেজ করুন।',
        '│',
        '│ <i>Official FF4X Owner Bot</i>',
        '╰──────────────────',
      ].join('\n');

  const extra = { parse_mode: 'HTML' };
  if (!isOwner) {
    extra.reply_markup = {
      inline_keyboard: [[
        { text: '👑 FF4X Owner @ff4x_owner', url: 'https://t.me/ff4x_owner' },
      ]],
    };
  }

  const imgPath = path.join(__dirname, 'assets', 'welcome.jpg');
  try {
    if (fs.existsSync(imgPath)) {
      await ctx.replyWithPhoto({ source: imgPath }, { caption, ...extra });
    } else {
      await ctx.reply(caption, extra);
    }
  } catch (_) {
    try { await ctx.reply(caption, extra); } catch (e2) { console.error('[ff4x-owner] welcome failed:', e2.message); }
  }
}

bot.start(async (ctx) => { await sendWelcome(ctx); });

bot.command('id', async (ctx) => {
  const uname = ctx.from.username ? `@${esc(ctx.from.username)}` : '—';
  await ctx.reply(
    `🆔 <b>Your Telegram User ID</b>\n\n<code>${ctx.from.id}</code>\n🔗 Username: ${uname}`,
    { parse_mode: 'HTML' },
  );
});

bot.command('help', async (ctx) => {
  if (ctx.from.id === OWNER_ID) {
    await ctx.reply(
      '👑 <b>Owner Inbox</b>\n\n• User messages arrive here with sender name + ID.\n• <b>Reply</b> to any delivered message to answer that user.\n• Plain messages here (not a reply) do nothing.',
      { parse_mode: 'HTML' },
    );
    return;
  }
  await ctx.reply(
    '📩 Just send your message / photo / video here — it goes straight to the FF4X Owner with your name and Telegram ID.\n\nSend /id to see your own ID.',
    { parse_mode: 'HTML' },
  );
});

// ---- owner side: reply relay ----------------------------------------------------
async function handleOwnerMessage(ctx) {
  const msg = ctx.message;
  const repliedId = msg.reply_to_message && msg.reply_to_message.message_id;
  const targetId = repliedId ? replyMap.get(repliedId) : null;

  if (!targetId) {
    const now = Date.now();
    if (now - lastOwnerNoticeAt > 30 * 1000) {
      lastOwnerNoticeAt = now;
      try {
        await ctx.reply(
          '👑 <b>FF4X Owner Inbox</b>\n\nUser messages will appear here with their name + Telegram ID.\n\n💬 <b>Reply</b> to any delivered message and your reply goes straight back to that user.',
          { parse_mode: 'HTML' },
        );
      } catch (_) { /* ignore */ }
    }
    return;
  }

  try {
    if (msg.text) {
      await bot.telegram.sendMessage(
        targetId,
        `👑 <b>FF4X Owner</b>\n\n${esc(msg.text)}`,
        { parse_mode: 'HTML' },
      );
    } else {
      await bot.telegram.copyMessage(targetId, OWNER_ID, msg.message_id);
    }
    await reactSafe(OWNER_ID, msg.message_id, '✅');
  } catch (e) {
    console.error('[ff4x-owner] owner reply relay failed:', e.message);
    try {
      await ctx.reply('⚠️ That user could not be reached (bot blocked/not started?).', { parse_mode: 'HTML' });
    } catch (_) { /* ignore */ }
  }
}

// ---- user side: relay everything to the owner -----------------------------------
async function relayToOwner(ctx, edited = false, msgOverride = null) {
  const msg = msgOverride || ctx.message;
  if (!msg || !ctx.from || ctx.from.is_bot) return;
  const info = senderInfo(ctx, edited);
  const type = contentType(msg);

  let deliveredId = null;
  let infoSentId = null;

  async function forwardPlusInfo() {
    const sent = await bot.telegram.forwardMessage(OWNER_ID, ctx.chat.id, msg.message_id);
    deliveredId = sent.message_id;
    const infoMsg = await bot.telegram.sendMessage(OWNER_ID, info, { parse_mode: 'HTML' });
    infoSentId = infoMsg.message_id;
  }

  try {
    if (CAPTION_TYPES.has(type)) {
      const captionBase = msg.caption ? `${esc(msg.caption)}\n\n` : '';
      const sent = await bot.telegram.copyMessage(OWNER_ID, ctx.chat.id, msg.message_id, {
        caption: truncate(captionBase + info, 1024),
        parse_mode: 'HTML',
      });
      deliveredId = sent.message_id;
    } else {
      await forwardPlusInfo();
    }
  } catch (e) {
    // copyMessage rejected (unsupported type/fields) — fall back to a plain
    // forward followed by the sender-info message.
    try {
      await forwardPlusInfo();
    } catch (e2) {
      console.error('[ff4x-owner] relay to owner failed:', e2.message);
      try {
        await ctx.reply('⚠️ Owner-এর কাছে এখন পাঠানো যাচ্ছে না। একটু পরে আবার পাঠান।', { parse_mode: 'HTML' });
      } catch (_) { /* ignore */ }
      return;
    }
  }

  if (deliveredId) replyMap.set(deliveredId, ctx.from.id);
  if (infoSentId) replyMap.set(infoSentId, ctx.from.id);

  await reactSafe(ctx.chat.id, msg.message_id, '👀');

  const now = Date.now();
  if (now - (lastConfirmAt.get(ctx.from.id) || 0) > 15 * 1000) {
    lastConfirmAt.set(ctx.from.id, now);
    try {
      await ctx.reply('✅ <b>Owner-এর কাছে পাঠানো হয়েছে</b>', { parse_mode: 'HTML' });
    } catch (_) { /* ignore */ }
  }
}

bot.on('message', async (ctx) => {
  if (ctx.from && ctx.from.id === OWNER_ID) return handleOwnerMessage(ctx);
  return relayToOwner(ctx, false);
});

bot.on('edited_message', async (ctx) => {
  if (ctx.from && ctx.from.id === OWNER_ID) return;
  return relayToOwner(ctx, true, ctx.update.edited_message);
});

bot.catch((err) => console.error('[ff4x-owner] update error:', err));

// ---- boot -----------------------------------------------------------------------
async function main() {
  try {
    await bot.telegram.setMyCommands([
      { command: 'start', description: 'Open FF4X Owner bot' },
      { command: 'id', description: 'Show your Telegram ID' },
      { command: 'help', description: 'Help' },
    ]);
  } catch (e) {
    console.warn('[ff4x-owner] setMyCommands failed:', e.message);
  }

  const webhookUrl = String(process.env.WEBHOOK_URL || '').trim();
  if (webhookUrl) {
    const app = express();
    app.get('/', (req, res) => res.send('FF4X OWNER Bot is running 👑'));
    const hookPath = '/telegraf'; // Telegraf createWebhook default path
    if (typeof bot.createWebhook === 'function') {
      app.use(await bot.createWebhook({ domain: new URL(webhookUrl).host }));
    } else {
      app.use(bot.webhookCallback(hookPath));
    }
    const port = process.env.PORT || 3000;
    app.listen(port, async () => {
      console.log(`[ff4x-owner] webhook server on port ${port}`);
      try {
        await bot.telegram.setWebhook(`${webhookUrl.replace(/\/$/, '')}${hookPath}`);
        console.log('[ff4x-owner] webhook set:', webhookUrl.replace(/\/$/, '') + hookPath);
      } catch (e) {
        console.error('[ff4x-owner] setWebhook failed:', e.message);
      }
    });
  } else {
    try { await bot.telegram.deleteWebhook({ drop_pending_updates: false }); } catch (_) { /* ignore */ }
    bot.launch(() => console.log('[ff4x-owner] started (long polling)'));
    process.once('SIGINT', () => bot.stop('SIGINT'));
    process.once('SIGTERM', () => bot.stop('SIGTERM'));
  }
}

main().catch((e) => {
  console.error('[ff4x-owner] fatal:', e);
  process.exit(1);
});
