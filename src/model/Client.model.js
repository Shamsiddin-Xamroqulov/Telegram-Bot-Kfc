const { Schema, model } = require("mongoose");
const serverConfig = require("../config");
const { CLIENT_REG_STATES, ORDER_STATUS } = serverConfig;

const orderItemSchema = new Schema(
  {
    product: {
      type: Schema.Types.ObjectId,
      ref: "products",
      required: true,
    },
    quantity: {
      type: Number,
      required: true,
      min: 1,
    },
    price: {
      type: Number,
      required: true,
      min: 0,
    },
  },
  { _id: false }
);

const orderSchema = new Schema(
  {
    status: {
      type: String,
      enum: Object.values(ORDER_STATUS),
      default: ORDER_STATUS.PENDING,
    },
    paymentMethod: {
      type: String,
      enum: ["cash", "card"],
    },
    total_price: {
      type: Number,
      default: 0,
      min: 0,
    },
    items: [orderItemSchema],
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: true }
);

const ClientSchema = new Schema(
  {
    chatId: {
      type: String,
      unique: true,
      required: true,
      index: true,
    },
    first_name: {
      type: String,
      trim: true,
    },
    username: {
      type: String,
      trim: true,
    },
    contact: {
      type: Object,
    },
    orders: [orderSchema],
    step: {
      type: String,
      default: CLIENT_REG_STATES.NONE,
      index: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

module.exports = model("clients", ClientSchema);
