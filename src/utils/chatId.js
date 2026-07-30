const toChatIdVariants = (chatId) => {
  const str = String(chatId);
  const num = Number(chatId);
  if (Number.isFinite(num) && str === String(num)) {
    return [str, num];
  }
  return [str];
};

const chatIdFilter = (chatId) => {
  const variants = toChatIdVariants(chatId);
  return variants.length === 1 ? variants[0] : { $in: variants };
};

module.exports = { toChatIdVariants, chatIdFilter };
