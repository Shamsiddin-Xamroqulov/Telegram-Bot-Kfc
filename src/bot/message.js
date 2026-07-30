const {
  PRODUCT_REG_STATES,
  CLIENT_REG_STATES,
  CATEGORY_REG_STATES,
} = require("../config.js");
const CategoryModel = require("../model/Category.model.js");
const ClientModel = require("../model/Client.model.js");
const ProductsModel = require("../model/Products.model.js");
const bot = require("./bot");
const { isAdmin } = require("../utils/auth");
const { wrapHandler } = require("../utils/asyncHandler");
const { chatIdFilter } = require("../utils/chatId");
const {
  handleShowClients,
  handleAdminShowKeyboards,
  handleBackKeyboard,
} = require("./handler/admin.handler.js");
const {
  handleAddCategory,
  handleAddedCategory,
  handleUpdateCategory,
} = require("./handler/category.handler.js");
const {
  handleEnteringPhone,
  handleConfirmationClient,
  handleShowProfile,
  handleEditClientName,
} = require("./handler/client.handler.js");
const {
  handleEnteringPrice,
  handleEnteringDescription,
  handleEnteringWeight,
  handleEnteringCalories,
  handleEnteringPhoto,
  handleProductsPending,
  handleShowProducts,
  handleUpdateName,
  handleEditProductPrice,
  handleEditProductWeight,
  handleEditProductKcal,
  handleEditProductDesc,
  handleEditProductPhoto,
} = require("./handler/product.handler.js");
const { startHandler } = require("./handler/start.handler");
const {
  keyboardHelper,
  handleShowAddedProducts,
} = require("./helper/keyboard.helper.js");

const PRODUCT_EDIT_STEPS = [
  PRODUCT_REG_STATES.EDIT_NAME,
  PRODUCT_REG_STATES.EDIT_PRICE,
  PRODUCT_REG_STATES.EDIT_WEIGHT,
  PRODUCT_REG_STATES.EDIT_CALORIES,
  PRODUCT_REG_STATES.EDIT_DESCRIPTION,
  PRODUCT_REG_STATES.EDIT_PHOTO,
];

const PRODUCT_WIZARD_STEPS = [
  PRODUCT_REG_STATES.ENTERING_NAME,
  PRODUCT_REG_STATES.ENTERING_PRICE,
  PRODUCT_REG_STATES.ENTERING_WEIGHT,
  PRODUCT_REG_STATES.ENTERING_CALORIES,
  PRODUCT_REG_STATES.ENTERING_DESCRIPTION,
  PRODUCT_REG_STATES.ENTERING_PHOTO,
  PRODUCT_REG_STATES.ENTERING_IS_HALAL,
  PRODUCT_REG_STATES.CHOOSING_CATEGORY,
  PRODUCT_REG_STATES.PENDING,
];

bot.on(
  "message",
  wrapHandler("message", async (msg) => {
    const chatId = msg.chat.id;
    const chatIdStr = String(chatId);
    const type = msg.chat.type;
    const text = msg.text;
    const clientContact = msg.contact;

    if (type !== "private") return;

    if (text === "/start") {
      return startHandler(msg, chatId);
    }

    if (text === "🍔 Mahsulotlar") {
      return keyboardHelper(chatId);
    }

    if (isAdmin(chatId)) {
      if (text === "🛒 Mahsulotlar menyusi") return handleAdminShowKeyboards();
      if (text === "🧩 Kategoriya qo‘shish") return handleAddCategory();
      if (text === "⬅ Orqaga") return handleBackKeyboard();
      if (text === "🛍 Mahsulot qo‘shish") return handleShowAddedProducts();
      if (text === "👥 Clientlarni ko‘rish") return handleShowClients();
      if (text === "✏️ Mahsulotlarni tahrirlash") return keyboardHelper(chatId);

      const categoryDraft = await CategoryModel.findOne({
        adminChatId: chatIdStr,
        step: CATEGORY_REG_STATES.ENTERING_NAME,
      }).sort({ createdAt: -1 });

      if (categoryDraft && text) {
        return handleAddedCategory(text, categoryDraft);
      }

      const editCategory = await CategoryModel.findOne({
        adminChatId: chatIdStr,
        step: CATEGORY_REG_STATES.EDIT_CATEGORY,
      }).sort({ createdAt: -1 });

      if (editCategory && text) {
        return handleUpdateCategory(text, editCategory);
      }

      const draftProduct = await ProductsModel.findOne({
        chatId: chatIdFilter(chatId),
        step: { $in: PRODUCT_WIZARD_STEPS },
      })
        .sort({ createdAt: -1 })
        .populate("category");

      if (draftProduct) {
        if (draftProduct.step === PRODUCT_REG_STATES.ENTERING_NAME && text) {
          return handleEnteringPrice(chatId, text, draftProduct);
        }
        if (draftProduct.step === PRODUCT_REG_STATES.ENTERING_PRICE && text) {
          return handleEnteringDescription(msg, text, draftProduct);
        }
        if (draftProduct.step === PRODUCT_REG_STATES.ENTERING_WEIGHT && text) {
          return handleEnteringWeight(msg, text, draftProduct);
        }
        if (draftProduct.step === PRODUCT_REG_STATES.ENTERING_CALORIES && text) {
          return handleEnteringCalories(chatId, text, draftProduct);
        }
        if (draftProduct.step === PRODUCT_REG_STATES.ENTERING_DESCRIPTION && text) {
          return handleEnteringPhoto(msg, text, draftProduct);
        }
        if (draftProduct.step === PRODUCT_REG_STATES.ENTERING_PHOTO) {
          if (!msg.photo || !msg.photo.length) {
            return bot.sendMessage(chatId, "Iltimos, mahsulot rasmini yuboring 📸");
          }
          return handleProductsPending(msg, draftProduct);
        }
      }

      const editingProduct = await ProductsModel.findOne({
        chatId: chatIdFilter(chatId),
        step: { $in: PRODUCT_EDIT_STEPS },
      })
        .sort({ updatedAt: -1 })
        .populate("category");

      if (editingProduct) {
        if (editingProduct.step === PRODUCT_REG_STATES.EDIT_NAME && text) {
          return handleUpdateName(text, editingProduct);
        }
        if (editingProduct.step === PRODUCT_REG_STATES.EDIT_PRICE && text) {
          return handleEditProductPrice(text, editingProduct);
        }
        if (editingProduct.step === PRODUCT_REG_STATES.EDIT_WEIGHT && text) {
          return handleEditProductWeight(text, editingProduct);
        }
        if (editingProduct.step === PRODUCT_REG_STATES.EDIT_CALORIES && text) {
          return handleEditProductKcal(text, editingProduct);
        }
        if (editingProduct.step === PRODUCT_REG_STATES.EDIT_DESCRIPTION && text) {
          return handleEditProductDesc(text, editingProduct);
        }
        if (editingProduct.step === PRODUCT_REG_STATES.EDIT_PHOTO) {
          if (!msg.photo || !msg.photo.length) {
            return bot.sendMessage(chatId, "Iltimos, yangi rasmni yuboring 📸");
          }
          return handleEditProductPhoto(msg, editingProduct);
        }
      }
    }

    const client = await ClientModel.findOne({ chatId: chatIdStr });

    if (client) {
      if (client.step === CLIENT_REG_STATES.ENTERING_NAME && text) {
        return handleEnteringPhone(msg, text, chatId, client);
      }
      if (client.step === CLIENT_REG_STATES.ENTERING_PHONE) {
        return handleConfirmationClient(msg, chatId, clientContact, client);
      }
      if (text === "👤 Shaxsiy kabinet") {
        return handleShowProfile(msg, chatId, client);
      }
      if (client.step === CLIENT_REG_STATES.EDIT_NAME && text) {
        return handleEditClientName(text, chatId);
      }
    }

    if (text && text.startsWith("/showproduct")) {
      return handleShowProducts(msg, chatId, text);
    }
  })
);
