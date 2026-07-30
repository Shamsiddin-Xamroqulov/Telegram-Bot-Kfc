const cloudinary = require("cloudinary").v2;
const serverConfig = require("../config.js");

const { CLOUDINARY_CONFIG } = serverConfig;

cloudinary.config({
  cloud_name: CLOUDINARY_CONFIG.CLOUD_NAME,
  api_key: CLOUDINARY_CONFIG.API_KEY,
  api_secret: CLOUDINARY_CONFIG.API_SECRET_KEY,
  secure: true,
});

function extractPublicId(url) {
  try {
    if (!url || typeof url !== "string") return null;
    const parts = url.split("/upload/")[1];
    if (!parts) return null;
    const withoutVersion = parts.split("/").slice(1).join("/");
    return withoutVersion.replace(/\.[^/.]+$/, "");
  } catch {
    return null;
  }
}

module.exports = { cloudinary, extractPublicId };
