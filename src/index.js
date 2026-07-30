const connection = require("./lib/connection/connectionDb");
const logger = require("./lib/logger");
const mongoose = require("mongoose");

async function shutdown(signal) {
  logger.info(`Received ${signal}, shutting down gracefully`);
  try {
    const bot = require("./bot/bot");
    if (bot.isPolling()) {
      await bot.stopPolling();
    }
  } catch (err) {
    logger.warn("Failed to stop polling cleanly", err);
  }

  try {
    await mongoose.connection.close();
  } catch (err) {
    logger.warn("Failed to close MongoDB connection", err);
  }

  process.exit(0);
}

async function bootstrap() {
  try {
    await connection();

    const bot = require("./bot/bot");
    require("./bot/message");
    require("./bot/query");

    await bot.startPolling();
    logger.info("Bot started successfully");
  } catch (err) {
    logger.error("Failed to start application", err);
    process.exit(1);
  }
}

process.on("unhandledRejection", (reason) => {
  logger.error("Unhandled promise rejection", reason);
});

process.on("uncaughtException", (err) => {
  logger.error("Uncaught exception", err);
  process.exit(1);
});

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));

bootstrap();
