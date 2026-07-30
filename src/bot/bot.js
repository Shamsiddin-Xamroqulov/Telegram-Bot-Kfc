const TelegramBot = require("node-telegram-bot-api");
const serverConfig = require("../config");
const logger = require("../lib/logger");

const { BOT } = serverConfig;

const bot = new TelegramBot(BOT.BOT_TOKEN, {
  polling: {
    autoStart: false,
    params: { timeout: 30 },
  },
});

bot.on("polling_error", (err) => {
  logger.error("Telegram polling error", err);
});

bot.on("error", (err) => {
  logger.error("Telegram bot error", err);
});

module.exports = bot;
