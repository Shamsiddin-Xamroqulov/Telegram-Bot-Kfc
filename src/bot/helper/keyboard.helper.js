const { BOT, PRODUCT_REG_STATES } = require("../../config");
const CategoryModel = require("../../model/Category.model");
const ProductsModel = require("../../model/Products.model");
const { productsMenu, newProductsText } = require("../../other/text.service");
const bot = require("../bot");
const { fastFoodMenu, categoryMenu, buyProduct } = require("../keys/inline");
const serverConfig = require("../../config");
const logger = require("../../lib/logger");
const { safeMongoId } = require("../../utils/asyncHandler");

const userProductCounts = new Map();
const COUNT_TTL_MS = 60 * 60 * 1000;

const pruneCounts = () => {
  const now = Date.now();
  for (const [key, value] of userProductCounts.entries()) {
    if (now - value.updatedAt > COUNT_TTL_MS) {
      userProductCounts.delete(key);
    }
  }
};

const keyboardHelper = async (chatId) => {
  const categories = await CategoryModel.find({
    step: serverConfig.confirmedStepFilter("category"),
  })
    .sort({ name: 1 })
    .lean();

  return bot.sendMessage(chatId, productsMenu(), {
    parse_mode: "Markdown",
    reply_markup: fastFoodMenu(categories),
  });
};

const handleShowAddedProducts = async () => {
  const categories = await CategoryModel.find({
    step: serverConfig.confirmedStepFilter("category"),
  }).lean();

  if (!categories.length) {
    return bot.sendMessage(
      BOT.ADMIN_ID,
      "Avval kamida bitta kategoriya qo‘shing."
    );
  }

  await ProductsModel.create({
    step: PRODUCT_REG_STATES.CHOOSING_CATEGORY,
    chatId: String(BOT.ADMIN_ID),
  });

  await bot.sendMessage(BOT.ADMIN_ID, newProductsText(), {
    parse_mode: "Markdown",
    reply_markup: categoryMenu(categories),
  });
};

const createUpdatedCaption = (oldCaption, newCount, newPrice, unitPrice) => {
  const safeNewPrice = Number.isFinite(newPrice) ? newPrice : 0;
  const safeUnitPrice = Number.isFinite(unitPrice) ? unitPrice : 0;

  const formattedPrice = safeNewPrice.toLocaleString("uz-UZ");
  const formattedUnitPrice = safeUnitPrice.toLocaleString("uz-UZ");
  const newPriceText = `💰 Narxi: ${formattedPrice} UZS (${newCount} x ${formattedUnitPrice} UZS)`;
  const fullPriceLineRegex = /💰 Narxi:.*(\(\d+ x [\d\s,]+ UZS\))*/m;

  if (oldCaption && oldCaption.match(fullPriceLineRegex)) {
    return oldCaption.replace(fullPriceLineRegex, newPriceText);
  }

  return oldCaption;
};

const handleCount = async (queryData, query) => {
  pruneCounts();

  const chatId = query.message.chat.id;
  const messageId = query.message.message_id;

  if (
    !queryData.startsWith("count_plus") &&
    !queryData.startsWith("count_minus")
  ) {
    return bot.answerCallbackQuery(query.id);
  }

  const parts = queryData.split("_");
  const action = parts[1];
  const productId = safeMongoId(parts[2]);

  if (!productId) {
    return bot.answerCallbackQuery(query.id, {
      text: "Noto‘g‘ri mahsulot.",
      show_alert: true,
    });
  }

  const key = `${chatId}_${productId}`;
  const stored = userProductCounts.get(key);
  let currentCount = stored?.count || 1;

  if (action === "plus") {
    currentCount = Math.min(currentCount + 1, 50);
  } else if (action === "minus" && currentCount > 1) {
    currentCount--;
  } else if (action === "minus" && currentCount === 1) {
    return bot.answerCallbackQuery(query.id, {
      text: "Miqdor 1 dan kam bo'lishi mumkin emas.",
    });
  }

  userProductCounts.set(key, { count: currentCount, updatedAt: Date.now() });

  const product = await ProductsModel.findById(productId);
  if (!product) {
    return bot.answerCallbackQuery(query.id, {
      text: "Mahsulot topilmadi.",
      show_alert: true,
    });
  }

  let rawPrice = product.price;
  if (typeof rawPrice === "string") rawPrice = rawPrice.replace(/\s/g, "");
  const unitPrice = Number(rawPrice);

  if (!Number.isFinite(unitPrice)) {
    return bot.answerCallbackQuery(query.id, {
      text: "Mahsulot narxi noto'g'ri formatda.",
      show_alert: true,
    });
  }

  const newPrice = currentCount * unitPrice;
  const newKeyboard = buyProduct(productId, currentCount);
  const newCaption = createUpdatedCaption(
    query.message.caption,
    currentCount,
    newPrice,
    unitPrice
  );

  await bot
    .editMessageCaption(newCaption, {
      chat_id: chatId,
      message_id: messageId,
      parse_mode: "Markdown",
      reply_markup: newKeyboard,
    })
    .catch((err) => {
      if (!String(err.message || "").includes("message is not modified")) {
        logger.error("Edit message caption failed", err);
      }
    });

  await bot.answerCallbackQuery(query.id);
};

const handleNext = async (chatId, messageId) => {
  await bot.deleteMessage(chatId, messageId).catch(() => {});
  await keyboardHelper(chatId);
};

module.exports = {
  keyboardHelper,
  handleShowAddedProducts,
  handleCount,
  handleNext,
};
