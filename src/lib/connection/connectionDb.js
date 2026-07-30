const mongoose = require("mongoose");
const serverConfig = require("../../config.js");
const logger = require("../logger");

const { DB } = serverConfig;

async function connection() {
  mongoose.set("strictQuery", true);

  await mongoose.connect(DB.dbUri, {
    dbName: DB.DB_NAME,
    serverSelectionTimeoutMS: 10000,
  });

  logger.info("MongoDB connected", { dbName: DB.DB_NAME });
}

module.exports = connection;
