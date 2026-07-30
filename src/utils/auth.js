const { BOT } = require("../config");

const isAdmin = (chatId) => String(chatId) === String(BOT.ADMIN_ID);

const requireAdmin = async (chatId, bot, options = {}) => {
  if (isAdmin(chatId)) return true;

  if (options.alert && options.queryId) {
    await bot.answerCallbackQuery(options.queryId, {
      text: "⛔ Bu amal faqat admin uchun.",
      show_alert: true,
    });
  }

  return false;
};

module.exports = { isAdmin, requireAdmin };
