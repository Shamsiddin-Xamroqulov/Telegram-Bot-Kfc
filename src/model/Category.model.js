const { Schema, model } = require("mongoose");
const serverConfig = require("../config");
const { CATEGORY_REG_STATES } = serverConfig;

const CategorySchema = new Schema(
  {
    name: {
      type: String,
      trim: true,
    },
    adminChatId: {
      type: String,
      index: true,
    },
    step: {
      type: String,
      default: CATEGORY_REG_STATES.NONE,
      index: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

CategorySchema.index({ name: 1, step: 1 });

module.exports = model("categories", CategorySchema);
