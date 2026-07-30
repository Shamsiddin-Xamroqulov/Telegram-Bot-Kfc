const { PRODUCT_REG_STATES, BOT, isConfirmedStep } = require("../../config");
const { cloudinary, extractPublicId } = require("../../lib/cloudinary");
const ProductsModel = require("../../model/Products.model");
const {
  showLastProduct,
  captionText,
  deleteProduct,
  editProductText,
} = require("../../other/text.service");
const {
  weightValidation,
  price,
  kcalValidation,
  priceValidation,
} = require("../../utils/validation/product.validation");
const bot = require("../bot");
const {
  isHalal,
  checkProducts,
  adminProductKeyboard,
  buyProduct,
  deletePr,
  editProductKeyboard,
} = require("../keys/inline");
const { isAdmin } = require("../../utils/auth");
const { safeMongoId } = require("../../utils/asyncHandler");
const { chatIdFilter } = require("../../utils/chatId");
const logger = require("../../lib/logger");

const adminChat = () => String(BOT.ADMIN_ID);

const handleProductName = async (queryData, chatId) => {
  const categoryId = safeMongoId(queryData.split("_")[1]);
  if (!categoryId) return;

  const product = await ProductsModel.findOne({
    chatId: chatIdFilter(chatId),
    step: PRODUCT_REG_STATES.CHOOSING_CATEGORY,
  }).sort({ createdAt: -1 });

  if (!product) {
    return bot.sendMessage(chatId, "Faol mahsulot qo‘shish jarayoni topilmadi.");
  }

  await ProductsModel.findByIdAndUpdate(product._id, {
    category: categoryId,
    step: PRODUCT_REG_STATES.ENTERING_NAME,
  });

  await bot.sendMessage(chatId, "Mahsulot nomini kiriting 🔰");
};

const handleEnteringPrice = async (chatId, text, product) => {
  const name = String(text || "").trim();
  if (name.length < 2) {
    return bot.sendMessage(chatId, "Mahsulot nomi juda qisqa.");
  }

  await ProductsModel.findByIdAndUpdate(product._id, {
    name,
    step: PRODUCT_REG_STATES.ENTERING_PRICE,
  });

  await bot.sendMessage(
    chatId,
    "Narxini kiriting (Masalan: 150000, 150 000)"
  );
};

const handleEnteringDescription = async (msg, text, product) => {
  const validation = price.validate(text, { abortEarly: false });
  if (validation.error) {
    const message = validation.error.details.map((d) => d.message).join("\n");
    return bot.sendMessage(msg.chat.id, message);
  }

  await ProductsModel.findByIdAndUpdate(product._id, {
    price: text.trim(),
    step: PRODUCT_REG_STATES.ENTERING_WEIGHT,
  });

  await bot.sendMessage(
    msg.chat.id,
    "Mahsulotning og'irligini kiriting:\n(Misol: 100gr, 1kg, 1 porsiya, 1.5kg, 1l, 500g, 0.5ml, 2dona)"
  );
};

const handleEnteringWeight = async (msg, text, product) => {
  const validation = weightValidation.validate(text, { abortEarly: false });
  if (validation.error) {
    const message = validation.error.details.map((d) => d.message).join("\n");
    return bot.sendMessage(msg.chat.id, message);
  }

  await ProductsModel.findByIdAndUpdate(product._id, {
    weight: text.trim(),
    step: PRODUCT_REG_STATES.ENTERING_IS_HALAL,
  });

  await bot.sendMessage(
    msg.chat.id,
    "Iltimos, mahsulotingiz halolligini belgilang:\n\n✅ Halol\n❌ Halol emas",
    { reply_markup: isHalal() }
  );
};

const handleCheckHalal = async (queryData, msg) => {
  const chatId = msg.chat.id;
  const check = queryData.split("_")[1];

  await bot.deleteMessage(chatId, msg.message_id).catch(() => {});

  const lastProduct = await ProductsModel.findOne({
    chatId: chatIdFilter(chatId),
    step: PRODUCT_REG_STATES.ENTERING_IS_HALAL,
  }).sort({ createdAt: -1 });

  if (!lastProduct) return;

  if (check === "yes") {
    await ProductsModel.findByIdAndUpdate(lastProduct._id, {
      isHalal: true,
      step: PRODUCT_REG_STATES.ENTERING_CALORIES,
    });
    await bot.sendMessage(
      chatId,
      "Mahsulotning kkal ya'ni (Kaloriyasini kiriting):\n(Misol: 250 kcal, 1.5kkal, 3000 KCAL)"
    );
  } else {
    await ProductsModel.findByIdAndDelete(lastProduct._id);
    await bot.sendMessage(
      chatId,
      "Bizning botda faqat *Halol* mahsulotlar sotiladi! ❌\n\nMahsulot qo'shish bekor qilindi.",
      { parse_mode: "Markdown" }
    );
  }
};

const handleEnteringCalories = async (chatId, text, product) => {
  const validation = kcalValidation.validate(text, { abortEarly: false });
  if (validation.error) {
    const message = validation.error.details.map((d) => d.message).join("\n");
    return bot.sendMessage(chatId, message);
  }

  const target =
    product ||
    (await ProductsModel.findOne({
      chatId: chatIdFilter(chatId),
      step: PRODUCT_REG_STATES.ENTERING_CALORIES,
    }).sort({ createdAt: -1 }));

  if (!target) {
    return bot.sendMessage(chatId, "Xatolik: mahsulot topilmadi ❌");
  }

  await ProductsModel.findByIdAndUpdate(target._id, {
    calories: text.trim(),
    step: PRODUCT_REG_STATES.ENTERING_DESCRIPTION,
  });

  await bot.sendMessage(chatId, "Mahsulot haqida ma'lumot kiriting:");
};

const handleEnteringPhoto = async (msg, text, product) => {
  await ProductsModel.findByIdAndUpdate(product._id, {
    description: String(text || "").trim(),
    step: PRODUCT_REG_STATES.ENTERING_PHOTO,
  });
  await bot.sendMessage(msg.chat.id, "Mahsulot rasmini kiriting (1 dona) 📸");
};

const handleProductsPending = async (msg, product) => {
  try {
    if (!msg.photo?.length) {
      return bot.sendMessage(msg.chat.id, "Iltimos, rasm yuboring 📸");
    }

    const file = msg.photo[msg.photo.length - 1];
    const fileLink = await bot.getFileLink(file.file_id);
    const uploadResult = await cloudinary.uploader.upload(fileLink, {
      folder: "goldenbite",
    });

    const pr = await ProductsModel.findByIdAndUpdate(
      product._id,
      { photo: uploadResult.secure_url, step: PRODUCT_REG_STATES.PENDING },
      { new: true }
    ).populate("category");

    await bot.sendPhoto(msg.chat.id, pr.photo, {
      caption: showLastProduct(pr),
      parse_mode: "HTML",
      reply_markup: checkProducts(),
    });
  } catch (err) {
    logger.error("Product photo upload failed", err);
    await bot.sendMessage(msg.chat.id, "Rasm yuklashda xatolik yuz berdi ❌");
  }
};

const handleConfirmationProducts = async (chatId, messageId) => {
  const product = await ProductsModel.findOne({
    chatId: chatIdFilter(chatId),
    step: PRODUCT_REG_STATES.PENDING,
  }).sort({ createdAt: -1 });

  if (!product) {
    return bot.sendMessage(chatId, "Tasdiqlash uchun mahsulot topilmadi.");
  }

  await bot.deleteMessage(chatId, messageId).catch(() => {});
  await ProductsModel.findByIdAndUpdate(product._id, {
    step: PRODUCT_REG_STATES.CONFIRMATION,
  });
  await bot.sendMessage(chatId, "Mahsulot muvaffaqiyatli qo‘shildi ✅");
};

const handleCanceledProducts = async (chatId, messageId) => {
  const product = await ProductsModel.findOne({
    chatId: chatIdFilter(chatId),
    step: PRODUCT_REG_STATES.PENDING,
  }).sort({ createdAt: -1 });

  if (product) {
    if (product.photo) {
      const publicId = extractPublicId(product.photo);
      if (publicId) {
        await cloudinary.uploader.destroy(publicId).catch(() => {});
      }
    }
    await ProductsModel.findByIdAndDelete(product._id);
  }

  await bot.deleteMessage(chatId, messageId).catch(() => {});
  await bot.sendMessage(chatId, "Mahsulot bekor qilindi ❌");
};

const handleShowProducts = async (msg, chatId, text) => {
  await bot.deleteMessage(chatId, msg.message_id).catch(() => {});

  const productId = safeMongoId(text.replace("/showproduct", "").trim());
  if (!productId) return;

  const p = await ProductsModel.findById(productId).populate("category");
  if (!p || !isConfirmedStep(p.step, "product") || !p.photo) return;

  await bot.sendPhoto(chatId, p.photo, {
    caption: captionText(p),
    parse_mode: "Markdown",
    reply_markup: isAdmin(chatId)
      ? adminProductKeyboard(p._id)
      : buyProduct(p._id),
  });
};

const handleDeleteProducts = async (queryData, chatId, messageId) => {
  const productId = safeMongoId(queryData.split("_")[1]);
  if (!productId) return;

  await bot.editMessageCaption(deleteProduct(), {
    chat_id: chatId,
    message_id: messageId,
    parse_mode: "Markdown",
    reply_markup: deletePr(productId),
  });
};

const handleBackProducts = async (queryData, chatId, messageId) => {
  const productId = safeMongoId(queryData.split("_")[1]);
  if (!productId) return;

  const product = await ProductsModel.findById(productId).populate("category");
  if (!product) return;

  await bot.editMessageCaption(captionText(product), {
    chat_id: chatId,
    message_id: messageId,
    parse_mode: "Markdown",
    reply_markup: adminProductKeyboard(product._id),
  });
};

const handleEditProduct = async (queryData, chatId, messageId) => {
  const productId = safeMongoId(queryData.split("_")[2]);
  if (!productId) return;

  await bot.editMessageCaption(editProductText(), {
    chat_id: chatId,
    message_id: messageId,
    parse_mode: "Markdown",
    reply_markup: editProductKeyboard(productId),
  });
};

const beginEdit = async (productId, step, prompt) => {
  await ProductsModel.findByIdAndUpdate(productId, {
    step,
    chatId: adminChat(),
  });
  await bot.sendMessage(BOT.ADMIN_ID, prompt);
};

const handleEditPrName = async (queryData, chatId, messageId) => {
  await bot.deleteMessage(chatId, messageId).catch(() => {});
  const productId = safeMongoId(queryData.split("_")[1]);
  if (!productId) return;
  await beginEdit(
    productId,
    PRODUCT_REG_STATES.EDIT_NAME,
    "Mahsulot nomini kiriting 🔰"
  );
};

const sendUpdatedProduct = async (updatePr) => {
  await bot.sendPhoto(BOT.ADMIN_ID, updatePr.photo, {
    caption: captionText(updatePr),
    parse_mode: "Markdown",
    reply_markup: editProductKeyboard(updatePr._id),
  });
};

const handleUpdateName = async (text, product) => {
  const updatePr = await ProductsModel.findByIdAndUpdate(
    product._id,
    { name: String(text).trim(), step: PRODUCT_REG_STATES.CONFIRMATION },
    { new: true }
  ).populate("category");
  await sendUpdatedProduct(updatePr);
};

const handleEditPrice = async (queryData, chatId, messageId) => {
  await bot.deleteMessage(chatId, messageId).catch(() => {});
  const productId = safeMongoId(queryData.split("_")[1]);
  if (!productId) return;
  await beginEdit(
    productId,
    PRODUCT_REG_STATES.EDIT_PRICE,
    "Narxini kiriting (Masalan: 150000, 150 000)"
  );
};

const handleEditProductPrice = async (text, pr) => {
  const { error, value } = priceValidation.validate(text, {
    abortEarly: false,
  });
  if (error) return bot.sendMessage(BOT.ADMIN_ID, error.message);

  const updatePr = await ProductsModel.findByIdAndUpdate(
    pr._id,
    { price: value, step: PRODUCT_REG_STATES.CONFIRMATION },
    { new: true }
  ).populate("category");

  await sendUpdatedProduct(updatePr);
};

const handleEditWeight = async (queryData, chatId, messageId) => {
  await bot.deleteMessage(chatId, messageId).catch(() => {});
  const productId = safeMongoId(queryData.split("_")[1]);
  if (!productId) return;
  await beginEdit(
    productId,
    PRODUCT_REG_STATES.EDIT_WEIGHT,
    "Mahsulotning og'irligini kiriting:\n(Misol: 100gr, 1kg, 1 porsiya, 1.5kg, 1l, 500g, 0.5ml, 2dona)"
  );
};

const handleEditProductWeight = async (text, pr) => {
  const { error, value } = weightValidation.validate(text, {
    abortEarly: false,
  });
  if (error) return bot.sendMessage(BOT.ADMIN_ID, error.message);

  const updatePr = await ProductsModel.findByIdAndUpdate(
    pr._id,
    { weight: value, step: PRODUCT_REG_STATES.CONFIRMATION },
    { new: true }
  ).populate("category");

  await sendUpdatedProduct(updatePr);
};

const handleEditKcal = async (queryData, chatId, messageId) => {
  await bot.deleteMessage(chatId, messageId).catch(() => {});
  const productId = safeMongoId(queryData.split("_")[1]);
  if (!productId) return;
  await beginEdit(
    productId,
    PRODUCT_REG_STATES.EDIT_CALORIES,
    "Mahsulotning kkal ya'ni (Kaloriyasini kiriting):\n(Misol: 250 kcal, 1.5kkal, 3000 KCAL)"
  );
};

const handleEditDescription = async (queryData, chatId, messageId) => {
  await bot.deleteMessage(chatId, messageId).catch(() => {});
  const productId = safeMongoId(queryData.split("_")[1]);
  if (!productId) return;
  await beginEdit(
    productId,
    PRODUCT_REG_STATES.EDIT_DESCRIPTION,
    "Mahsulot haqida ma'lumot kiriting:"
  );
};

const handleEditProductKcal = async (text, pr) => {
  const { error, value } = kcalValidation.validate(text, {
    abortEarly: false,
  });
  if (error) return bot.sendMessage(BOT.ADMIN_ID, error.message);

  const updatePr = await ProductsModel.findByIdAndUpdate(
    pr._id,
    { calories: value, step: PRODUCT_REG_STATES.CONFIRMATION },
    { new: true }
  ).populate("category");

  await sendUpdatedProduct(updatePr);
};

const handleEditProductDesc = async (text, pr) => {
  const updatePr = await ProductsModel.findByIdAndUpdate(
    pr._id,
    {
      description: String(text || "").trim(),
      step: PRODUCT_REG_STATES.CONFIRMATION,
    },
    { new: true }
  ).populate("category");

  await sendUpdatedProduct(updatePr);
};

const handleEditPhoto = async (queryData, chatId, messageId) => {
  await bot.deleteMessage(chatId, messageId).catch(() => {});
  const productId = safeMongoId(queryData.split("_")[1]);
  if (!productId) return;
  await beginEdit(
    productId,
    PRODUCT_REG_STATES.EDIT_PHOTO,
    "Mahsulot rasmini kiriting (1 dona) 📸"
  );
};

const handleEditProductPhoto = async (msg, pr) => {
  try {
    if (!msg.photo?.length) {
      return bot.sendMessage(BOT.ADMIN_ID, "Iltimos, rasm yuboring 📸");
    }

    const product = await ProductsModel.findById(pr._id);
    if (!product) return;

    if (product.photo) {
      const publicId = extractPublicId(product.photo);
      if (publicId) {
        await cloudinary.uploader.destroy(publicId).catch(() => {});
      }
    }

    const file = msg.photo[msg.photo.length - 1];
    const fileLink = await bot.getFileLink(file.file_id);
    const upPhoto = await cloudinary.uploader.upload(fileLink, {
      folder: "goldenbite",
    });

    const updatePr = await ProductsModel.findByIdAndUpdate(
      product._id,
      {
        photo: upPhoto.secure_url,
        step: PRODUCT_REG_STATES.CONFIRMATION,
      },
      { new: true }
    ).populate("category");

    await sendUpdatedProduct(updatePr);
  } catch (err) {
    logger.error("Edit product photo failed", err);
    await bot.sendMessage(BOT.ADMIN_ID, "Rasm yangilashda xatolik yuz berdi ❌");
  }
};

const handleDeletePr = async (queryData, chatId, messageId) => {
  try {
    const productId = safeMongoId(queryData.split("_")[2]);
    if (!productId) return;

    const findProduct = await ProductsModel.findById(productId);
    if (!findProduct) {
      return bot.sendMessage(
        BOT.ADMIN_ID,
        "⚠️ Mahsulot topilmadi yoki allaqachon o‘chirilgan."
      );
    }

    if (findProduct.photo) {
      const publicId = extractPublicId(findProduct.photo);
      if (publicId) {
        await cloudinary.uploader.destroy(publicId).catch(() => {});
      }
    }

    await ProductsModel.findByIdAndDelete(productId);
    await bot.deleteMessage(chatId, messageId).catch(() => {});
    await bot.sendMessage(
      BOT.ADMIN_ID,
      "✅ *Mahsulot muvaffaqiyatli o‘chirildi!*\n\n🗂 Endi bu mahsulot menyuda mavjud emas.",
      { parse_mode: "Markdown" }
    );
  } catch (error) {
    logger.error("Product delete failed", error);
    await bot.sendMessage(chatId, "❌ Mahsulotni o‘chirishda xatolik yuz berdi.");
  }
};

const handleCancelDelete = async (queryData, chatId, messageId) => {
  const productId = safeMongoId(queryData.split("_")[2]);
  if (!productId) return;

  const product = await ProductsModel.findById(productId).populate("category");
  if (!product) return;

  await bot.editMessageCaption(captionText(product), {
    chat_id: chatId,
    message_id: messageId,
    parse_mode: "Markdown",
    reply_markup: adminProductKeyboard(product._id),
  });
};

module.exports = {
  handleProductName,
  handleEnteringPrice,
  handleEnteringDescription,
  handleEnteringWeight,
  handleCheckHalal,
  handleEnteringCalories,
  handleEnteringPhoto,
  handleProductsPending,
  handleConfirmationProducts,
  handleCanceledProducts,
  handleShowProducts,
  handleDeleteProducts,
  handleEditProduct,
  handleBackProducts,
  handleDeletePr,
  handleCancelDelete,
  handleEditPrName,
  handleUpdateName,
  handleEditPrice,
  handleEditProductPrice,
  handleEditWeight,
  handleEditProductWeight,
  handleEditKcal,
  handleEditDescription,
  handleEditProductKcal,
  handleEditProductDesc,
  handleEditPhoto,
  handleEditProductPhoto,
};
