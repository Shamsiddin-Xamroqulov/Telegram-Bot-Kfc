const { config } = require("dotenv");
config();

const requiredEnv = [
  "BOT_TOKEN",
  "ADMIN_ID",
  "DB_URI",
  "DB_NAME",
  "CLOUD_NAME",
  "API_KEY",
  "API_SECRET_KEY",
];

function validateEnv() {
  const missing = requiredEnv.filter((key) => {
    const value =
      process.env[key] || (key === "DB_URI" ? process.env.dbUri : undefined);
    return !value || String(value).trim() === "";
  });

  if (missing.length > 0) {
    console.error(
      `Missing required environment variables: ${missing.join(", ")}. ` +
        "Copy .env.example to .env and fill in the values."
    );
    process.exit(1);
  }
}

validateEnv();

const CLIENT_REG_STATES = {
  NONE: "none",
  ENTERING_NAME: "client_entering_name",
  ENTERING_PHONE: "client_entering_phone",
  EDIT_NAME: "edit_name",
  CONFIRMATION: "confirmed",
  LEGACY_CONFIRMED: ["successfull"],
};

const CATEGORY_REG_STATES = {
  NONE: "none",
  ENTERING_NAME: "entering_name",
  CATEGORY_PENDING: "category_pending",
  EDIT_CATEGORY: "edit_category",
  CONFIRMATION: "confirmed",
  LEGACY_CONFIRMED: ["successfuly"],
};

const PRODUCT_REG_STATES = {
  NONE: "none",
  CHOOSING_CATEGORY: "choosing_category",
  ENTERING_NAME: "name",
  ENTERING_PRICE: "price",
  ENTERING_WEIGHT: "weight",
  ENTERING_IS_HALAL: "Halal",
  ENTERING_CALORIES: "calories",
  ENTERING_DESCRIPTION: "description",
  ENTERING_PHOTO: "photo",
  EDIT_NAME: "edit_name",
  EDIT_PRICE: "edit_price",
  EDIT_WEIGHT: "edit_weight",
  EDIT_CALORIES: "edit_calories",
  EDIT_DESCRIPTION: "edit_description",
  EDIT_PHOTO: "edit_photo",
  PENDING: "product_pending",
  CANCELED: "canceled",
  CONFIRMATION: "confirmed",
  LEGACY_CONFIRMED: ["successfully_added"],
};

const STATE_MAP = {
  client: CLIENT_REG_STATES,
  category: CATEGORY_REG_STATES,
  product: PRODUCT_REG_STATES,
};

function isConfirmedStep(step, kind) {
  const states = STATE_MAP[kind];
  if (!states) return false;
  return (
    step === states.CONFIRMATION || states.LEGACY_CONFIRMED.includes(step)
  );
}

function confirmedStepFilter(kind) {
  const states = STATE_MAP[kind];
  return { $in: [states.CONFIRMATION, ...states.LEGACY_CONFIRMED] };
}

const serverConfig = {
  DB: {
    dbUri: process.env.DB_URI || process.env.dbUri,
    DB_NAME: process.env.DB_NAME,
  },
  BOT: {
    BOT_TOKEN: process.env.BOT_TOKEN,
    ADMIN_ID: String(process.env.ADMIN_ID),
    BOT_USERNAME: (process.env.BOT_USERNAME || "").replace(/^@/, ""),
  },
  CLIENT_REG_STATES,
  CATEGORY_REG_STATES,
  PRODUCT_REG_STATES,
  ORDER_STATUS: {
    PENDING: "pending",
    CONFIRMED: "confirmed",
    DELIVERED: "delivered",
    CANCELLED: "cancelled",
  },
  CLOUDINARY_CONFIG: {
    CLOUD_NAME: process.env.CLOUD_NAME,
    API_KEY: process.env.API_KEY,
    API_SECRET_KEY: process.env.API_SECRET_KEY,
  },
  isConfirmedStep,
  confirmedStepFilter,
};

module.exports = serverConfig;
