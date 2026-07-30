const serverConfig = require("../../config.js");
const { BOT } = serverConfig;
const { adminHandler } = require("./admin.handler.js");
const { clientHandler } = require("./client.handler.js");
const { isAdmin } = require("../../utils/auth");

const startHandler = async (msg, chatId) => {
  const username = BOT.BOT_USERNAME || "GoldenBiteBot";

  if (isAdmin(chatId)) {
    return adminHandler(msg, username);
  }

  return clientHandler(msg, chatId);
};

module.exports = { startHandler };
