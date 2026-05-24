// === START: FEATURES_MODULE ===
import { Composer, InlineKeyboard } from 'grammy';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
export const featuresHandler = new Composer();

// --- ВНУТРЕННЯЯ ФУНКЦИЯ ГЕНЕРАЦИИ РЕЙТИНГА ---
async function generateRatingText(userId: bigint) {
    const topUsers = await prisma.user.findMany({
        orderBy: { reputation: 'desc' },
        take: 10
    });

    if (topUsers.length === 0) {
        return "🏆 *Рейтинг игроков Hood City*\n\n📊 Пока нет игроков в рейтинге!\n🎮 Будь первым в топе!";
    }

    let message = "🏆 *Топ 10 игроков Hood City*\n\n";

    topUsers.forEach((u, index) => {
        let medal = "🔸 ";
        if (index === 0) medal = "🥇 ";
        else if (index === 1) medal = "🥈 ";
        else if (index === 2) medal = "🥉 ";

        const displayName = u.name || u.username || `Игрок ${u.id.toString().slice(-4)}`;
        message += `${medal}*${index + 1}.* ${displayName} - \`${u.reputation}\` реп.\n`;
    });

    const currentUser = await prisma.user.findUnique({ where: { id: userId } });
    if (currentUser) {
        const higherRepCount = await prisma.user.count({
            where: { reputation: { gt: currentUser.reputation } }
        });
        
        const rank = higherRepCount + 1;
        message += `\n🎯 *Твоя позиция:* *${rank}* (${currentUser.reputation} реп.)`;
    }

    return message;
}

// --- ВНУТРЕННЯЯ ФУНКЦИЯ ГЕНЕРАЦИИ ИНВЕНТАРЯ (ЛУТ / NFT) ---
async function generateInventoryText(userId: bigint) {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) return "❌ Ошибка: Игрок не найден.";

    let inventory: any[] = [];
    try {
        if (user.inventory) inventory = JSON.parse(user.inventory);
    } catch (e) {
        console.error("Ошибка парсинга инвентаря:", e);
    }

    if (inventory.length === 0) {
        return `🎒 *Инвентарь: ${user.name}*\n\nТвой рюкзак абсолютно пуст. Выходи на район и найди что-нибудь ценное!`;
    }

    let text = `🎒 *Инвентарь: ${user.name}*\n\n`;

    inventory.forEach((item) => {
        // Проверяем, что это наш динамический NFT предмет от ИИ
        if (item.type === 'nft' && item.name) {
            // Умный определитель редкости (с защитой от перевода на русский)
            let rarityEmoji = "⚪"; // Common по умолчанию
            const rarityLower = (item.rarity || "").toLowerCase();
            
            if (rarityLower.includes('uncommon') || rarityLower.includes('необыч')) rarityEmoji = "🟢";
            else if (rarityLower.includes('rare') || rarityLower.includes('редк')) rarityEmoji = "🔵";
            else if (rarityLower.includes('epic') || rarityLower.includes('эпич')) rarityEmoji = "🟣";
            else if (rarityLower.includes('legendary') || rarityLower.includes('легенд')) rarityEmoji = "🟠";

            text += `${rarityEmoji} *${item.name}*\n`;
            text += `💎 Редкость: _${item.rarity}_\n`;
            if (item.collection) text += `📦 Коллекция: _${item.collection}_\n`;
            if (item.description) text += `📜 _${item.description}_\n\n`;
        } else {
            // Фолбэк для обычных магазинных предметов (если они есть)
            text += `📦 *${item.name || item.itemId}*\n\n`;
        }
    });

    return text;
}

// --- ОБРАБОТЧИКИ ИНВЕНТАРЯ ---
featuresHandler.callbackQuery('inventory', async (ctx) => {
    const userId = BigInt(ctx.from.id);
    const message = await generateInventoryText(userId);
    const keyboard = new InlineKeyboard().text("🔙 В меню", "scene_menu");
    
    await ctx.editMessageText(message, { parse_mode: 'Markdown', reply_markup: keyboard });
});

featuresHandler.command('inventory', async (ctx) => {
    if (!ctx.from) return;
    try { await ctx.deleteMessage(); } catch(e) {} 
    
    const userId = BigInt(ctx.from.id);
    const message = await generateInventoryText(userId);
    const keyboard = new InlineKeyboard().text("🔙 В меню", "scene_menu");
    
    await ctx.reply(message, { parse_mode: 'Markdown', reply_markup: keyboard });
});

// --- ОБРАБОТЧИКИ РЕЙТИНГА ---
featuresHandler.callbackQuery('rating', async (ctx) => {
    const userId = BigInt(ctx.from.id);
    const message = await generateRatingText(userId);
    const keyboard = new InlineKeyboard().text("🔙 В меню", "scene_menu");
    
    await ctx.editMessageText(message, { parse_mode: 'Markdown', reply_markup: keyboard });
});

featuresHandler.command('rating', async (ctx) => {
    if (!ctx.from) return;
    try { await ctx.deleteMessage(); } catch(e) {} 
    
    const userId = BigInt(ctx.from.id);
    const message = await generateRatingText(userId);
    const keyboard = new InlineKeyboard().text("🔙 В меню", "scene_menu");
    
    await ctx.reply(message, { parse_mode: 'Markdown', reply_markup: keyboard });
});

// --- ССЫЛКА НА КАНАЛ ---
const channelText = "📢 Наш официальный Telegram канал:\n👉 [Hood_City](https://t.me/Hood_City)\n\nПодписывайся, чтобы быть в курсе всех обновлений!";

featuresHandler.callbackQuery('channel', async (ctx) => {
    const keyboard = new InlineKeyboard().text("🔙 В меню", "scene_menu");
    await ctx.editMessageText(channelText, { parse_mode: 'Markdown', link_preview_options: { is_disabled: true }, reply_markup: keyboard });
});

featuresHandler.command('channel', async (ctx) => {
    try { await ctx.deleteMessage(); } catch(e) {}
    const keyboard = new InlineKeyboard().text("🔙 В меню", "scene_menu");
    await ctx.reply(channelText, { parse_mode: 'Markdown', link_preview_options: { is_disabled: true }, reply_markup: keyboard });
});
// === END: FEATURES_MODULE ===