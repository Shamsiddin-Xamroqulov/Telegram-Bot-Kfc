const bot = require("../bot");
const {
  adminStartText,
  showClients,
  showAdminKeyboards,
} = require("../../other/text.service.js");
const { adminKeyboard, adminProductsKeyboard } = require("../keys/keyboard.js");
const serverConfig = require("../../config.js");
const ClientModel = require("../../model/Client.model.js");

const { BOT } = serverConfig;

const adminHandler = async (msg, username) => {
  await bot.sendMessage(BOT.ADMIN_ID, adminStartText(msg, username), {
    parse_mode: "HTML",
    reply_markup: adminKeyboard(),
  });
};

const handleAdminShowKeyboards = async () => {
  await bot.sendMessage(BOT.ADMIN_ID, showAdminKeyboards(), {
    parse_mode: "Markdown",
    reply_markup: adminProductsKeyboard(),
  });
};

const handleBackKeyboard = async () => {
  await bot.sendMessage(BOT.ADMIN_ID, "🏠 Asosiy menyu", {
    reply_markup: adminKeyboard(),
  });
};

const handleShowClients = async () => {
  const clients = await ClientModel.find()
    .populate({
      path: "orders.items.product",
      model: "products",
      select: "name price",
    })
    .sort({ createdAt: -1 })
    .limit(50)
    .lean();

  const chunks = showClients(clients);
  for (const chunk of chunks) {
    await bot.sendMessage(BOT.ADMIN_ID, chunk, {
      parse_mode: "Markdown",
    });
  }
};

module.exports = {
  adminHandler,
  handleShowClients,
  handleAdminShowKeyboards,
  handleBackKeyboard,
};
