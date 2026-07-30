const logger = require("../lib/logger");

const wrapHandler = (handlerName, handler) => async (...args) => {
  try {
    return await handler(...args);
  } catch (err) {
    logger.error(`Unhandled error in ${handlerName}`, err);

    const bot = require("../bot/bot");
    const maybeQuery = args.find((a) => a && a.id && a.message);
    const maybeMsg = args.find((a) => a && a.chat && a.chat.id);

    try {
      if (maybeQuery) {
        await bot.answerCallbackQuery(maybeQuery.id, {
          text: "❌ Ichki xatolik yuz berdi. Qayta urinib ko‘ring.",
          show_alert: true,
        }).catch(() => {});
      } else if (maybeMsg) {
        await bot.sendMessage(
          maybeMsg.chat.id,
          "❌ Ichki xatolik yuz berdi. Iltimos, keyinroq qayta urinib ko‘ring."
        ).catch(() => {});
      }
    } catch (_) {
      // ignore secondary failures
    }
  }
};

const safeMongoId = (value) => {
  if (!value || typeof value !== "string") return null;
  return /^[a-fA-F0-9]{24}$/.test(value) ? value : null;
};

const escapeRegex = (value) =>
  String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

module.exports = { wrapHandler, safeMongoId, escapeRegex };
