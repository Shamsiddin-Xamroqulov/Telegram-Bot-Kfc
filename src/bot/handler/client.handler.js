const ClientModel = require("../../model/Client.model");
const bot = require("../bot");
const {
  clientStartText,
  clientRegistered,
  clientData,
  paymentText,
  handleConfirmProduct,
  adminNewOrderText,
} = require("../../other/text.service");
const { clientKeyboard, clientEnteringPhone } = require("../keys/keyboard");
const {
  registerInlineKeyboard,
  editName,
  confirmKeyboard,
  paymentKeyboard,
  deliverOrderKeyboard,
} = require("../keys/inline.js");
const {
  BOT,
  CLIENT_REG_STATES,
  ORDER_STATUS,
  isConfirmedStep,
} = require("../../config.js");
const ProductsModel = require("../../model/Products.model.js");
const logger = require("../../lib/logger");
const { safeMongoId } = require("../../utils/asyncHandler");

const parseUnitPrice = (rawPrice) => {
  if (typeof rawPrice === "string") {
    rawPrice = rawPrice.replace(/\s/g, "");
  }
  const unitPrice = Number(rawPrice);
  return Number.isFinite(unitPrice) ? unitPrice : NaN;
};

const formatMoney = (amount) =>
  Number(amount || 0).toLocaleString("uz-UZ");

const clientHandler = async (msg, chatId) => {
  const chatIdStr = String(chatId);
  let client = await ClientModel.findOne({ chatId: chatIdStr });

  if (!client) {
    client = await ClientModel.create({
      chatId: chatIdStr,
      step: CLIENT_REG_STATES.NONE,
    });
    return bot.sendMessage(chatId, clientRegistered(msg), {
      parse_mode: "HTML",
      reply_markup: registerInlineKeyboard(),
    });
  }

  if (client.step === CLIENT_REG_STATES.NONE) {
    return bot.sendMessage(chatId, clientRegistered(msg), {
      parse_mode: "HTML",
      reply_markup: registerInlineKeyboard(),
    });
  }

  if (isConfirmedStep(client.step, "client")) {
    return bot.sendMessage(chatId, clientStartText(msg), {
      parse_mode: "HTML",
      reply_markup: clientKeyboard(),
    });
  }

  if (client.step === CLIENT_REG_STATES.ENTERING_NAME) {
    return bot.sendMessage(chatId, "Ismingizni kiriting");
  }

  if (client.step === CLIENT_REG_STATES.ENTERING_PHONE) {
    return bot.sendMessage(chatId, "Telefon raqamingizni yuboring", {
      reply_markup: clientEnteringPhone(),
    });
  }
};

const handleRegisterClient = async (query, msg) => {
  const chatId = msg.chat.id;
  await ClientModel.findOneAndUpdate(
    { chatId: String(chatId) },
    { step: CLIENT_REG_STATES.ENTERING_NAME }
  );
  await bot.answerCallbackQuery(query.id);
  await bot.sendMessage(chatId, "Ismingizni kiriting");
};

const handleEnteringPhone = async (msg, text, chatId, client) => {
  const name = String(text || "").trim();
  if (name.length < 2 || name.length > 64) {
    return bot.sendMessage(chatId, "Ism 2–64 belgi oralig‘ida bo‘lishi kerak.");
  }

  await ClientModel.findByIdAndUpdate(client._id, {
    first_name: name,
    username: msg.chat.username || "",
    step: CLIENT_REG_STATES.ENTERING_PHONE,
  });

  await bot.sendMessage(chatId, "Telefon raqamingizni yuboring", {
    reply_markup: clientEnteringPhone(),
  });
};

const handleConfirmationClient = async (msg, chatId, clientContact, client) => {
  if (!clientContact) {
    return bot.sendMessage(
      chatId,
      "Iltimos, pastdagi tugma orqali telefon raqamingizni yuboring.",
      { reply_markup: clientEnteringPhone() }
    );
  }

  if (
    clientContact.user_id &&
    String(clientContact.user_id) !== String(msg.from.id)
  ) {
    return bot.sendMessage(
      chatId,
      "Faqat o‘zingizning telefon raqamingizni yuborishingiz mumkin."
    );
  }

  await ClientModel.findByIdAndUpdate(client._id, {
    contact: clientContact,
    step: CLIENT_REG_STATES.CONFIRMATION,
  });

  await bot.sendMessage(chatId, clientStartText(msg), {
    parse_mode: "HTML",
    reply_markup: clientKeyboard(),
  });
};

const handleShowProfile = async (msg, chatId, client) => {
  if (!isConfirmedStep(client.step, "client")) {
    return bot.sendMessage(chatId, "Avval ro‘yxatdan o‘ting.");
  }

  const showClients = await ClientModel.findOne({ chatId: String(chatId) });
  await bot.sendMessage(chatId, clientData(showClients), {
    parse_mode: "HTML",
    reply_markup: editName(client._id),
  });
};

const handleUpdateStatus = async (queryData, chatId, messageId) => {
  const clientId = safeMongoId(queryData.split("_")[1]);
  if (!clientId) {
    return bot.sendMessage(chatId, "Noto‘g‘ri so‘rov.");
  }

  const client = await ClientModel.findById(clientId);
  if (!client || String(client.chatId) !== String(chatId)) {
    return bot.sendMessage(chatId, "⛔ Bu amalni bajarish mumkin emas.");
  }

  await ClientModel.findByIdAndUpdate(clientId, {
    step: CLIENT_REG_STATES.EDIT_NAME,
  });

  await bot.editMessageText("Yangi ismingizni kiriting 👇", {
    chat_id: chatId,
    message_id: messageId,
  });
};

const handleEditClientName = async (text, chatId) => {
  const name = String(text || "").trim();
  if (name.length < 2 || name.length > 64) {
    return bot.sendMessage(chatId, "Ism 2–64 belgi oralig‘ida bo‘lishi kerak.");
  }

  await ClientModel.findOneAndUpdate(
    { chatId: String(chatId) },
    {
      first_name: name,
      step: CLIENT_REG_STATES.CONFIRMATION,
    }
  );

  const client = await ClientModel.findOne({ chatId: String(chatId) });
  await bot.sendMessage(chatId, clientData(client), {
    parse_mode: "HTML",
    reply_markup: editName(client._id),
  });
};

const buildCartCaption = async (order) => {
  const itemsList = await Promise.all(
    order.items.map(async (item) => {
      const itemProduct = await ProductsModel.findById(item.product).populate(
        "category"
      );
      if (!itemProduct) {
        return `\n🍔 *Noma'lum mahsulot*\n📦 Miqdor: *${item.quantity} dona*`;
      }

      return `
🍔 *${itemProduct.name || "Noma'lum mahsulot"}*
💰 Narxi: *${itemProduct.price ? `${itemProduct.price} UZS` : "Narx mavjud emas"}*

⚖️ Og‘irligi: *${itemProduct.weight || "Ko‘rsatilmagan"}*
🔥 Kkal: *${itemProduct.calories || "Ko‘rsatilmagan"}*
🕌 Halol: *${itemProduct.isHalal ? "✅ Ha, halol" : "❌ Yo‘q"}*

📜 *Tavsif*: ${itemProduct.description || "Tavsif yo‘q"}

📦 Miqdor: *${item.quantity} dona* (${formatMoney(item.price)} so'm)
`;
    })
  );

  return `
🛍 *Sizning savatingiz:*
${itemsList.join("\n")}
💰 *JAMI:* *${formatMoney(order.total_price)} so‘m*
Buyurtmani rasmiylashtirasizmi?
`;
};

const handleBuyProduct = async (queryData, query) => {
  const chatId = query.message.chat.id;
  const messageId = query.message.message_id;
  const queryId = query.id;

  const parts = queryData.split("_");
  const productId = safeMongoId(parts[1]);
  const count = Math.min(Math.max(parseInt(parts[2], 10) || 1, 1), 50);

  if (!productId) {
    return bot.answerCallbackQuery(queryId, {
      text: "❌ Noto‘g‘ri mahsulot.",
      show_alert: true,
    });
  }

  const product = await ProductsModel.findById(productId).populate("category");
  if (!product || !isConfirmedStep(product.step, "product")) {
    return bot.answerCallbackQuery(queryId, {
      text: "❌ Mahsulot topilmadi.",
      show_alert: true,
    });
  }

  let client = await ClientModel.findOne({ chatId: String(chatId) });
  if (!client || !isConfirmedStep(client.step, "client")) {
    await bot.answerCallbackQuery(queryId, {
      text: "❌ Avval ro‘yxatdan o‘ting.",
      show_alert: true,
    });
    return bot.sendMessage(chatId, "❌ Siz ro‘yxatdan o‘tmagansiz. /start");
  }

  const unitPrice = parseUnitPrice(product.price);
  if (Number.isNaN(unitPrice)) {
    return bot.answerCallbackQuery(queryId, {
      text: "❌ Narx noto'g'ri formatda.",
      show_alert: true,
    });
  }

  const itemTotalPrice = unitPrice * count;
  if (!Array.isArray(client.orders)) client.orders = [];

  let order = client.orders.find((o) => o.status === ORDER_STATUS.PENDING);
  if (!order) {
    order = {
      status: ORDER_STATUS.PENDING,
      total_price: 0,
      items: [],
      createdAt: new Date(),
    };
    client.orders.push(order);
    order = client.orders[client.orders.length - 1];
  }

  const existingItem = order.items.find(
    (item) => String(item.product) === String(product._id)
  );

  if (existingItem) {
    existingItem.quantity += count;
    existingItem.price += itemTotalPrice;
  } else {
    order.items.push({
      product: product._id,
      quantity: count,
      price: itemTotalPrice,
    });
  }

  order.total_price = order.items.reduce((sum, item) => sum + item.price, 0);

  try {
    await client.save();
    await bot.answerCallbackQuery(queryId, {
      text: `🛒 Savatga qo‘shildi! Jami: ${formatMoney(order.total_price)} so'm`,
    });
  } catch (err) {
    logger.error("Failed to save cart", err);
    return bot.answerCallbackQuery(queryId, {
      text: "❌ Saqlashda xatolik yuz berdi.",
      show_alert: true,
    });
  }

  const newCaption = await buildCartCaption(order);

  try {
    await bot.editMessageCaption(newCaption, {
      chat_id: chatId,
      message_id: messageId,
      parse_mode: "Markdown",
      reply_markup: confirmKeyboard(),
    });
  } catch (err) {
    if (!String(err.message || "").includes("message is not modified")) {
      logger.error("editMessageCaption failed", err);
    }
  }
};

const handleConfirmOrder = async (_queryData, query) => {
  const chatId = query.message.chat.id;
  const client = await ClientModel.findOne({ chatId: String(chatId) });
  const order = client?.orders?.find((o) => o.status === ORDER_STATUS.PENDING);

  if (!order || !order.items?.length) {
    return bot.answerCallbackQuery(query.id, {
      text: "Savat bo‘sh.",
      show_alert: true,
    });
  }

  await bot.answerCallbackQuery(query.id);
  await bot.sendMessage(chatId, paymentText(order.total_price), {
    parse_mode: "Markdown",
    reply_markup: paymentKeyboard(),
  });
};

const handleCancelOrder = async (_queryData, query) => {
  const chatId = query.message.chat.id;
  const messageId = query.message.message_id;

  await ClientModel.updateOne(
    { chatId: String(chatId) },
    { $pull: { orders: { status: ORDER_STATUS.PENDING } } }
  );

  await bot.answerCallbackQuery(query.id, { text: "Buyurtma bekor qilindi." });
  await bot.deleteMessage(chatId, messageId).catch(() => {});
  await bot.sendMessage(chatId, "❌ Savat tozalandi.", {
    reply_markup: clientKeyboard(),
  });
};

const handleCancelPayment = async (query) => {
  const chatId = query.message.chat.id;
  const messageId = query.message.message_id;

  await ClientModel.updateOne(
    { chatId: String(chatId) },
    { $pull: { orders: { status: ORDER_STATUS.PENDING } } }
  );

  await bot.answerCallbackQuery(query.id, { text: "To‘lov bekor qilindi." });
  await bot.editMessageText("❌ Buyurtma bekor qilindi.", {
    chat_id: chatId,
    message_id: messageId,
  });
};

const handlePayment = async (query) => {
  const chatId = query.message.chat.id;
  const messageId = query.message.message_id;
  const method = query.data.split("_")[1];

  if (!["cash", "card"].includes(method)) {
    return bot.answerCallbackQuery(query.id, {
      text: "Noto‘g‘ri to‘lov usuli.",
      show_alert: true,
    });
  }

  const client = await ClientModel.findOne({ chatId: String(chatId) }).populate({
    path: "orders.items.product",
    model: "products",
  });

  if (!client) {
    return bot.answerCallbackQuery(query.id, {
      text: "Mijoz topilmadi.",
      show_alert: true,
    });
  }

  const order = client.orders.find((o) => o.status === ORDER_STATUS.PENDING);
  if (!order) {
    return bot.answerCallbackQuery(query.id, {
      text: "Faol buyurtma topilmadi.",
      show_alert: true,
    });
  }

  order.status = ORDER_STATUS.CONFIRMED;
  order.paymentMethod = method;
  await client.save();

  const methodLabel = method === "cash" ? "💵 Naqd" : "💳 Karta (kuryerga)";

  await bot.answerCallbackQuery(query.id, { text: "Buyurtma qabul qilindi!" });
  await bot.editMessageText(
    `✅ Buyurtmangiz qabul qilindi!\n\nTo‘lov usuli: ${methodLabel}\nJami: ${formatMoney(
      order.total_price
    )} so‘m\n\nTez orada operator bog‘lanadi.`,
    {
      chat_id: chatId,
      message_id: messageId,
    }
  );

  try {
    await bot.sendMessage(
      BOT.ADMIN_ID,
      adminNewOrderText(client, order, methodLabel),
      {
        parse_mode: "Markdown",
        reply_markup: deliverOrderKeyboard(client.chatId, order._id),
      }
    );
  } catch (err) {
    logger.error("Failed to notify admin about new order", err);
  }
};

const handleDeliverOrder = async (queryData, query) => {
  const parts = queryData.split("_");
  const clientChatId = parts[2];
  const orderId = safeMongoId(parts[3]);

  if (!clientChatId || !orderId) {
    return bot.answerCallbackQuery(query.id, {
      text: "Noto‘g‘ri so‘rov.",
      show_alert: true,
    });
  }

  const client = await ClientModel.findOne({ chatId: String(clientChatId) });
  if (!client) {
    return bot.answerCallbackQuery(query.id, {
      text: "Mijoz topilmadi.",
      show_alert: true,
    });
  }

  const order = client.orders.id(orderId);
  if (!order) {
    return bot.answerCallbackQuery(query.id, {
      text: "Buyurtma topilmadi.",
      show_alert: true,
    });
  }

  if (order.status === ORDER_STATUS.DELIVERED) {
    return bot.answerCallbackQuery(query.id, {
      text: "Allaqachon yetkazilgan.",
      show_alert: true,
    });
  }

  order.status = ORDER_STATUS.DELIVERED;
  await client.save();

  await bot.answerCallbackQuery(query.id, { text: "Yetkazildi deb belgilandi." });
  await bot.editMessageReplyMarkup(
    { inline_keyboard: [] },
    {
      chat_id: query.message.chat.id,
      message_id: query.message.message_id,
    }
  ).catch(() => {});

  await bot.sendMessage(
    clientChatId,
    handleConfirmProduct(),
    { parse_mode: "Markdown" }
  ).catch(() => {});
};

module.exports = {
  clientHandler,
  handleRegisterClient,
  handleEnteringPhone,
  handleConfirmationClient,
  handleShowProfile,
  handleUpdateStatus,
  handleEditClientName,
  handleBuyProduct,
  handleConfirmOrder,
  handleCancelOrder,
  handlePayment,
  handleCancelPayment,
  handleDeliverOrder,
};
