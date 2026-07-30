const { BOT } = require("../config");

const escapeHtml = (text) =>
  String(text ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const escapeMarkdown = (text) => {
  if (text === null || text === undefined) return "";
  return String(text)
    .replace(/_/g, "\\_")
    .replace(/\*/g, "\\*")
    .replace(/\[/g, "\\[")
    .replace(/\]/g, "\\]")
    .replace(/`/g, "\\`");
};

const botMention = () => BOT.BOT_USERNAME || "GoldenBiteBot";

const adminStartText = (msg, username) => {
  return `
🛍️ <b>Assalomu alaykum, ${escapeHtml(msg.from.first_name)}!</b>
Siz <b>GoldenBite botining admin panelidasiz. 👨‍💼</b>

Bu yerda siz quyidagi amallarni bajarishingiz mumkin:
🔹 Mahsulotlar ro‘yxatini ko‘rish
🔹 Yangi mahsulot qo‘shish
🔹 Mijozlarni kuzatish

Mahsulotlarni ko‘rish uchun inline qidiruvdan foydalaning:
👉 <u>@${escapeHtml(username || botMention())}</u>

Yoki yangi mahsulot qo‘shmoqchi bo‘lsangiz:
➕ <b>Mahsulotlar menyusi</b> tugmasini bosing.

<b>Botdan unumli foydalanish uchun iltimos, menyudagi buyruqlardan foydalaning.</b>
`;
};

const clientRegistered = (msg) => {
  return `
👋 Assalomu alaykum ${escapeHtml(msg.from.first_name || "")}!

Ro‘yxatdan o‘tish jarayoniga xush kelibsiz 📝
Iltimos, quyidagi bosqichlarni ketma-ket to‘ldiring:

1️⃣ Ismingizni kiriting
2️⃣ 📞 Telefon raqamingizni yuboring

Jarayonni yakunlagach, siz bizning xizmatlardan to‘liq foydalanishingiz mumkin bo‘ladi ✅
  `;
};

const clientStartText = (msg) => {
  return `
🍔 <b>Assalomu alaykum, ${escapeHtml(msg.from.first_name)}!</b>
Sizni <b>GoldenBite FastFood</b> botida ko‘rib turganimizdan xursandmiz! 👋

Bu bot orqali siz:
🔹 Tabiiy va sifatli FastFood mahsulotlarini ko‘rishingiz mumkin
🔹 Buyurtma berish yoki ma’lumot olish imkoniga egasiz

Mahsulotlarni ko‘rish uchun inline qidiruvdan foydalaning:
👉 <u>@${escapeHtml(botMention())}</u>

Yoki pastdagi menyudan kerakli bo‘limni tanlang 👇

<b>GoldenBite — Sifat, Ta’m va Ishonch!</b>
  `;
};

const productsMenu = () => {
  return `
🍔 *FastFoodlar menyusiga xush kelibsiz!*

Bu yerda siz eng *mazali* va *issiq* fastfood taomlarini topasiz
Har bir taom *yangi masalliqlardan* tayyorlanadi!

📋 *Kategoriyadan tanlang yoki barcha mahsulotlarni oching*
`;
};

const newProductsText = () => {
  return `
🌟 *Yangi mahsulot qo‘shish bo‘limi*

🛒 _Iltimos, quyidagi ma’lumotlarni kiriting:_

1️⃣ *Kategoriya*
2️⃣ *Mahsulot nomi*
3️⃣ *Narxi* (so‘mda)
4️⃣ *Og'irlik*
5️⃣ *Halol*
6️⃣ *Calories*
7️⃣ *Tavsif*
8️⃣ *Mahsulot rasmi*

Categoryni tanlang 👇
`;
};

const showLastProduct = (product) => {
  return `
  <b>${escapeHtml(product.category?.name || "Ko‘rsatilmagan")}</b>

🍔 <b>${escapeHtml(product.name || "Noma'lum mahsulot")}</b>
💰 <b>Narx:</b> ${product.price ? escapeHtml(product.price) + " UZS" : "Narx mavjud emas"}
⚖️ <b>Og‘irligi:</b> ${escapeHtml(product.weight || "Ko‘rsatilmagan")}
🔥 <b>Kcal:</b> ${escapeHtml(product.calories || "Ko‘rsatilmagan")}
🕌 <b>Halol:</b> ${product.isHalal ? "✅ Ha, halol" : "❌ Yo‘q"}

📜 <b>Tavsif:</b> ${escapeHtml(product.description || "Tavsif mavjud emas")}

✅ Mahsulotni tasdiqlaysizmi yoki bekor qilasizmi?
`;
};

const TELEGRAM_MESSAGE_LIMIT = 3500;

const showClients = (clients) => {
  if (!clients || clients.length === 0) {
    return ["👥 Hozircha hech qanday mijoz topilmadi."];
  }

  const blocks = clients.map((client, index) => {
    const order =
      client.orders && client.orders.length > 0
        ? client.orders[client.orders.length - 1]
        : null;

    const phone = client.contact?.phone_number || "Ko‘rsatilmagan";

    return `
╔═ 🔹 *Mijoz #${index + 1}* ════════════
👤 Ism: ${escapeMarkdown(client.first_name || "Noma'lum")}
📞 Telefon: ${escapeMarkdown(phone)}

📦 *Buyurtma ma’lumotlari:*
📋 Holat: ${escapeMarkdown(order?.status || "Yo‘q")}
💰 Umumiy summa: ${
      order?.total_price
        ? escapeMarkdown(order.total_price) + " UZS"
        : "0 UZS"
    }

${
  order?.items && order.items.length > 0
    ? order.items
        .map(
          (item, i) =>
            `   ${i + 1}. ${escapeMarkdown(
              item.product?.name || "Noma'lum mahsulot"
            )} — ${item.quantity} dona × ${escapeMarkdown(item.price)} UZS`
        )
        .join("\n")
    : "🛒 Mahsulotlar mavjud emas."
}

🕒 Ro‘yxatdan o‘tgan: ${escapeMarkdown(
      new Date(client.createdAt).toLocaleString("uz-UZ")
    )}
╚═══════════════════════════════
`;
  });

  const chunks = [];
  let current = "";

  for (const block of blocks) {
    if ((current + block).length > TELEGRAM_MESSAGE_LIMIT) {
      if (current) chunks.push(current);
      current = block;
    } else {
      current += block;
    }
  }

  if (current) chunks.push(current);
  return chunks;
};

const clientData = (cl) => {
  const date = new Date(cl.createdAt).toLocaleString("uz-UZ", {
    timeZone: "Asia/Tashkent",
    hour12: false,
  });

  return `
<b>🧾 Mijoz ma'lumotlari</b>

👤 <b>Ism:</b> ${escapeHtml(cl.first_name || "—")}
📛 <b>Username:</b> @${escapeHtml(cl.username || "yo'q")}
📞 <b>Telefon:</b> ${escapeHtml(cl.contact?.phone_number || "—")}
📅 <b>Ro‘yxatdan o‘tgan sana:</b> ${escapeHtml(date)}
`;
};

const paymentText = (totalPrice) => {
  return `
🛒 Sizning savatingiz tayyor!

To‘lov usulini tanlang (yetkazib berganda amalga oshiriladi):

💵 *Naqd* — kuryerga naqd to‘lov
💳 *Karta* — kuryerga karta orqali to‘lov

🧮 Jami: *${escapeMarkdown(Number(totalPrice || 0).toLocaleString("uz-UZ"))}* so‘m

Kerak bo‘lsa, buyurtmani bekor qilishingiz mumkin.
  `;
};

const handleConfirmProduct = () => {
  return `
🎉 *Buyurtmangiz yetkazib berildi!*

🙏 Bizga ishonch bildirganingiz uchun rahmat!
Yana buyurtma berish uchun menyudan foydalaning.
`;
};

const adminNewOrderText = (client, order, methodLabel) => {
  const items = (order.items || [])
    .map((item, i) => {
      const name = item.product?.name || "Noma'lum";
      return `${i + 1}. ${escapeMarkdown(name)} × ${item.quantity} — ${escapeMarkdown(
        item.price
      )} UZS`;
    })
    .join("\n");

  return `
🆕 *Yangi buyurtma!*

👤 ${escapeMarkdown(client.first_name || "Noma'lum")}
📞 ${escapeMarkdown(client.contact?.phone_number || "—")}
💬 chatId: \`${escapeMarkdown(client.chatId)}\`
💳 To‘lov: ${escapeMarkdown(methodLabel)}
💰 Jami: *${escapeMarkdown(Number(order.total_price || 0).toLocaleString("uz-UZ"))}* so‘m

📦 Mahsulotlar:
${items || "—"}
`;
};

const showAdminKeyboards = () => {
  return `
🍟 *Mahsulotlar bo‘limi*

Bu yerda siz quyidagi amallarni bajarishingiz mumkin 👇

1️⃣ *Yangi kategoriya qo‘shish*
2️⃣ *Yangi mahsulot qo‘shish*
3️⃣ *Mavjud mahsulotni tahrirlash*

Tanlang, qaysi amalni bajarishni xohlaysiz? 👇
  `;
};

const addedCategory = (name) => {
  return `
📁 *Yangi kategoriya qo‘shish jarayoni*

🔹 *Kategoriya nomi:* _${escapeMarkdown(name)}_

Iltimos, quyidagi ma’lumotni tasdiqlang.
Agar to‘g‘ri bo‘lsa — “✅ Ha, saqlash” tugmasini bosing.
Agar xato kiritilgan bo‘lsa — “❌ Bekor qilish” tugmasini tanlang.

*Tasdiqlaysizmi?*
`;
};

const editCategory = () => {
  return `
📝 *Kategoriya tahrirlash bo‘limi*

Iltimos, ushbu kategoriyaga yangi nom kiriting 👇
Masalan:
> 🍔 Burgerlar
> 🥤 Ichimliklar
> 🍰 Shirinliklar

⚠️ *Eslatma:*
- Kategoriya nomi emoji bilan boshlanishi kerak.
- Nom iloji boricha qisqa va tushunarli bo‘lsin.

Yangi nomni kiriting ⤵️
`;
};

const deleteProduct = () => {
  return `
🗑 Siz ushbu mahsulotni o‘chirmoqchimisiz?

❗ Bu amalni tasdiqlaganingizdan so‘ng mahsulot bazadan *butunlay o‘chiriladi*.

✅ O‘chirishni tasdiqlaysizmi?
  `;
};

const captionText = (p) => {
  return `
*${escapeMarkdown(p.category?.name || "Ko‘rsatilmagan")}*

🍔 *${escapeMarkdown(p.name || "Noma'lum mahsulot")}*
💰 Narxi: *${p.price ? escapeMarkdown(p.price) + " UZS" : "Narx mavjud emas"}*

⚖️ Og‘irligi: *${escapeMarkdown(p.weight || "Ko‘rsatilmagan")}*
🔥 Kkal: *${escapeMarkdown(p.calories || "Ko‘rsatilmagan")}*
🕌 Halol: *${p.isHalal ? "✅ Ha, halol" : "❌ Yo‘q"}*

📜 *Tavsif*: ${escapeMarkdown(p.description || "Tavsif yo‘q")}
`;
};

const editProductText = () => {
  return `
✏️ *Mahsulot tahrirlash bo‘limi*

Quyidagi bo‘limlardan birini tanlang 👇

▫️ *Nomi*
▫️ *Narxi*
▫️ *Og‘irligi / Hajmi*
▫️ *Kkal*
▫️ *Tavsif*
▫️ *Rasm*

🛠 *Qaysi qismini tahrirlashni xohlaysiz?*
`;
};

module.exports = {
  adminStartText,
  clientStartText,
  productsMenu,
  newProductsText,
  showLastProduct,
  clientRegistered,
  showClients,
  clientData,
  paymentText,
  handleConfirmProduct,
  adminNewOrderText,
  showAdminKeyboards,
  addedCategory,
  editCategory,
  deleteProduct,
  captionText,
  editProductText,
};
