const { Schema, model } = require("mongoose");
const serverConfig = require("../config");
const { PRODUCT_REG_STATES } = serverConfig;

const ProductsSchema = new Schema(
  {
    chatId: {
      type: String,
      required: true,
      index: true,
    },
    category: {
      type: Schema.Types.ObjectId,
      ref: "categories",
    },
    name: {
      type: String,
      trim: true,
    },
    price: {
      type: String,
    },
    weight: {
      type: String,
    },
    isHalal: {
      type: Boolean,
      default: false,
    },
    calories: {
      type: String,
    },
    description: {
      type: String,
      trim: true,
    },
    photo: {
      type: String,
    },
    step: {
      type: String,
      default: PRODUCT_REG_STATES.NONE,
      index: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

ProductsSchema.index({ category: 1, step: 1 });

module.exports = model("products", ProductsSchema);
