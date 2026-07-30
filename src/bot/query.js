const CategoryModel = require("../model/Category.model");
const ProductsModel = require("../model/Products.model");
const bot = require("./bot");
const serverConfig = require("../config");
const { requireAdmin } = require("../utils/auth");
const { wrapHandler, escapeRegex } = require("../utils/asyncHandler");
const {
  handleConfirmCategory,
  handleCanceledCategory,
  handleEditCategory,
} = require("./handler/category.handler");
const {
  handleRegisterClient,
  handleUpdateStatus,
  handleBuyProduct,
  handleConfirmOrder,
  handleCancelOrder,
  handlePayment,
  handleCancelPayment,
  handleDeliverOrder,
} = require("./handler/client.handler");
const {
  handleProductName,
  handleCheckHalal,
  handleConfirmationProducts,
  handleCanceledProducts,
  handleDeleteProducts,
  handleEditProduct,
  handleBackProducts,
  handleDeletePr,
  handleCancelDelete,
  handleEditPrName,
  handleEditPrice,
  handleEditWeight,
  handleEditKcal,
  handleEditDescription,
  handleEditPhoto,
} = require("./handler/product.handler");
const { handleCount, handleNext } = require("./helper/keyboard.helper");

const ADMIN_CALLBACK_PREFIXES = [
  "confirmation",
  "canceled",
  "halal",
  "delete_",
  "confirm_delete_",
  "cancel_delete_",
  "product_edit_",
  "confirm_category_",
  "canceled_category_",
  "category_edit_",
  "back_",
  "name_",
  "price_",
  "weight_",
  "kcal_",
  "description_",
  "photo_",
  "deliver_order_",
];

const isAdminOnlyCallback = (data) => {
  if (data.startsWith("category_") && !data.startsWith("category_edit_")) {
    return true;
  }
  return ADMIN_CALLBACK_PREFIXES.some(
    (prefix) => data === prefix || data.startsWith(prefix)
  );
};

bot.on(
  "callback_query",
  wrapHandler("callback_query", async (query) => {
    const queryData = query.data || "";
    const chatId = query.message?.chat?.id;
    const messageId = query.message?.message_id;

    if (!chatId || !messageId) {
      return bot.answerCallbackQuery(query.id, {
        text: "Xabar topilmadi.",
        show_alert: true,
      });
    }

    if (isAdminOnlyCallback(queryData)) {
      const allowed = await requireAdmin(chatId, bot, {
        alert: true,
        queryId: query.id,
      });
      if (!allowed) return;
    }

    if (queryData === "register") {
      return handleRegisterClient(query, query.message);
    }

    if (
      queryData.startsWith("category_") &&
      !queryData.startsWith("category_edit_")
    ) {
      return handleProductName(queryData, chatId);
    }

    if (queryData === "confirmation") {
      return handleConfirmationProducts(chatId, messageId);
    }

    if (queryData === "canceled") {
      return handleCanceledProducts(chatId, messageId);
    }

    if (queryData.startsWith("halal")) {
      return handleCheckHalal(queryData, query.message);
    }

    if (
      queryData.startsWith("edit_") &&
      !queryData.startsWith("category_edit_") &&
      !queryData.startsWith("product_edit_")
    ) {
      return handleUpdateStatus(queryData, chatId, messageId);
    }

    if (queryData.startsWith("count")) return handleCount(queryData, query);
    if (queryData.startsWith("buy_")) return handleBuyProduct(queryData, query);

    if (queryData === "confirm_order" || queryData.startsWith("confirm_order_")) {
      return handleConfirmOrder(queryData, query);
    }

    if (queryData === "cancel_order" || queryData.startsWith("cancel_order_")) {
      return handleCancelOrder(queryData, query);
    }

    if (queryData === "cancel_payment") {
      return handleCancelPayment(query);
    }

    if (queryData.startsWith("payment_")) return handlePayment(query);

    if (queryData.startsWith("deliver_order_")) {
      return handleDeliverOrder(queryData, query);
    }

    if (queryData.startsWith("delete_")) {
      return handleDeleteProducts(queryData, chatId, messageId);
    }

    if (queryData.startsWith("confirm_delete_")) {
      return handleDeletePr(queryData, chatId, messageId);
    }

    if (queryData.startsWith("cancel_delete_")) {
      return handleCancelDelete(queryData, chatId, messageId);
    }

    if (queryData === "next" || queryData.startsWith("next")) {
      return handleNext(chatId, messageId);
    }

    if (queryData.startsWith("product_edit_")) {
      return handleEditProduct(queryData, chatId, messageId);
    }

    if (queryData.startsWith("confirm_category_")) {
      return handleConfirmCategory(queryData, chatId, messageId);
    }

    if (queryData.startsWith("canceled_category_")) {
      return handleCanceledCategory(queryData, chatId, messageId);
    }

    if (queryData.startsWith("category_edit_")) {
      return handleEditCategory(queryData, chatId, messageId);
    }

    if (queryData.startsWith("back_")) {
      return handleBackProducts(queryData, chatId, messageId);
    }

    if (queryData.startsWith("name_")) {
      return handleEditPrName(queryData, chatId, messageId);
    }
    if (queryData.startsWith("price_")) {
      return handleEditPrice(queryData, chatId, messageId);
    }
    if (queryData.startsWith("weight_")) {
      return handleEditWeight(queryData, chatId, messageId);
    }
    if (queryData.startsWith("kcal_")) {
      return handleEditKcal(queryData, chatId, messageId);
    }
    if (queryData.startsWith("description_")) {
      return handleEditDescription(queryData, chatId, messageId);
    }
    if (queryData.startsWith("photo_")) {
      return handleEditPhoto(queryData, chatId, messageId);
    }

    await bot.answerCallbackQuery(query.id);
  })
);

bot.on(
  "inline_query",
  wrapHandler("inline_query", async (query) => {
    const q = (query.query || "").toLowerCase().trim();
    let findQuery = {
      step: serverConfig.confirmedStepFilter("product"),
      isHalal: true,
    };

    if (q && q !== "all") {
      const category = await CategoryModel.findOne({
        name: { $regex: new RegExp(`^${escapeRegex(q)}$`, "i") },
        step: serverConfig.confirmedStepFilter("category"),
      });

      if (category) {
        findQuery.category = category._id;
      } else {
        findQuery.name = { $regex: new RegExp(escapeRegex(q), "i") };
      }
    }

    const products = await ProductsModel.find(findQuery)
      .limit(20)
      .populate("category")
      .lean();

    const results = products
      .filter((p) => p.photo && p.name)
      .map((p) => ({
        type: "article",
        id: String(p._id),
        title: `${p.name} — ${p.price} UZS`,
        description: p.description || "Batafsil ma'lumot",
        thumb_url: p.photo,
        input_message_content: {
          message_text: `/showproduct${p._id}`,
        },
      }));

    await bot.answerInlineQuery(query.id, results, {
      cache_time: 10,
      is_personal: true,
    });
  })
);
