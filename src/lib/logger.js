const levels = {
  error: 0,
  warn: 1,
  info: 2,
  debug: 3,
};

const currentLevel = levels[process.env.LOG_LEVEL || "info"] ?? levels.info;

function format(level, message, meta) {
  const entry = {
    time: new Date().toISOString(),
    level,
    message,
  };

  if (meta !== undefined) {
    if (meta instanceof Error) {
      entry.error = { name: meta.name, message: meta.message, stack: meta.stack };
    } else {
      entry.meta = meta;
    }
  }

  return JSON.stringify(entry);
}

const logger = {
  error(message, meta) {
    if (currentLevel >= levels.error) console.error(format("error", message, meta));
  },
  warn(message, meta) {
    if (currentLevel >= levels.warn) console.warn(format("warn", message, meta));
  },
  info(message, meta) {
    if (currentLevel >= levels.info) console.log(format("info", message, meta));
  },
  debug(message, meta) {
    if (currentLevel >= levels.debug) console.log(format("debug", message, meta));
  },
};

module.exports = logger;
