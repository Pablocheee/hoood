import { Composer, InlineKeyboard } from 'grammy';
import { PrismaClient } from '@prisma/client';
import { getItemInfo } from '../data/items';
import { generateSecureComment, checkTonPayment, CONFIG } from '../services/ton';

const prisma = new PrismaClient();
export const marketplaceHandler = new Composer();

marketplaceHandler.callbackQuery('market_menu', async (ctx) => {
    const keyboard = new InlineKeyboard()
        .text('🛒 Купить предметы', 'market_buy').row()
        .text('💰 Продать предметы', 'market_sell').row()
        .text('📊 Мои лоты', 'market_my').row()
        .text('🔙 В меню', 'scene_menu');

    await ctx.editMessageText(`🏪 *Маркетплейс Hood City*\n\nВторичный рынок уникальных предметов.\nКомиссия системы: 5%`, { parse_mode: 'Markdown', reply_markup: keyboard });
});

// --- ПОКУПКА НА МАРКЕТПЛЕЙСЕ ---
marketplaceHandler.callbackQuery('market_buy', async (ctx) => {
    const listings = await prisma.listing.findMany({ take: 10, orderBy: { createdAt: 'desc' } });
    
    if (listings.length === 0) {
        return ctx.editMessageText("😔 Пока нет активных лотов", { reply_markup: new InlineKeyboard().text('🔙 Назад', 'market_menu') });
    }

    const keyboard = new InlineKeyboard();
    let text = "🛒 *Доступные лоты P2P:*\n\n";
    
    for (const lot of listings) {
        text += `${lot.emoji} *${lot.itemName} #${lot.serialNumber}* - ${lot.price} TON\n`;
        keyboard.text(`${lot.emoji} ${lot.itemName} #${lot.serialNumber} - ${lot.price} TON`, `market_view_${lot.id}`).row();
    }
    keyboard.text('🔙 Назад', 'market_menu');

    await ctx.editMessageText(text, { parse_mode: 'Markdown', reply_markup: keyboard });
});

marketplaceHandler.callbackQuery(/^market_view_(.+)$/, async (ctx) => {
    const listingId = ctx.match[1];
    const lot = await prisma.listing.findUnique({ where: { id: listingId } });
    
    if (!lot) return ctx.answerCallbackQuery('❌ Лот уже продан или удален!');

    const dateStr = new Date(lot.mintDate).toLocaleDateString('ru-RU');
    const userId = BigInt(ctx.from.id);
    
    // Генерируем безопасный комментарий для покупки лота
    const secureComment = generateSecureComment(userId, listingId);
    const amountTon = lot.price * 1e9;
    const tkUrl = `ton://transfer/${CONFIG.WALLET_ADDRESS}?amount=${amountTon}&text=${secureComment}`;
    
    const keyboard = new InlineKeyboard()
        .url('📱 Открыть Tonkeeper', tkUrl).row()
        .text('🔍 Купить (Проверка оплаты)', `market_check_${listingId}`).row()
        .text('🔙 К лотам', 'market_buy');

    const text = `🛒 *Покупка P2P лота*\n\n` +
                 `${lot.emoji} *${lot.itemName} #${lot.serialNumber}*\n` +
                 ` ${lot.description}\n` +
                 `💎 *Редкость:* ${lot.rarity}\n` +
                 `📅 *Дата минта:* ${dateStr}\n` +
                 `🔑 *Хэш токена:* \`${lot.instanceId.split('-')[0]}...\`\n\n` +
                 `💰 *Цена:* ${lot.price} TON\n\n` +
                 `*Для покупки:*\n` +
                 `1. Нажми 'Открыть Tonkeeper'\n` +
                 `2. Подтверди транзакцию\n` +
                 `3. Вернись и нажми 'Проверить оплату'`;

    await ctx.editMessageText(text, { parse_mode: 'Markdown', reply_markup: keyboard });
});

marketplaceHandler.callbackQuery(/^market_check_(.+)$/, async (ctx) => {
    const listingId = ctx.match[1];
    const lot = await prisma.listing.findUnique({ where: { id: listingId } });
    if (!lot) return ctx.answerCallbackQuery('❌ Лот больше недоступен');

    const userId = BigInt(ctx.from.id);
    if (lot.sellerId === userId) return ctx.answerCallbackQuery({ text: '❌ Нельзя купить свой же лот!', show_alert: true });

    await ctx.answerCallbackQuery('⏳ Ищем транзакцию в блокчейне TON...');

    // РЕАЛЬНАЯ ПРОВЕРКА ЧЕРЕЗ API
    const isPaid = await checkTonPayment(userId, listingId, lot.price);

    if (isPaid) {
        const user = await prisma.user.findUnique({ where: { id: userId } });
        if (user) {
            const nftToken = {
                instanceId: lot.instanceId,
                itemId: lot.itemId,
                serialNumber: lot.serialNumber,
                mintDate: lot.mintDate,
                rarity: lot.rarity
            };

            const inv = JSON.parse(user.inventory);
            inv.push(nftToken);

            await prisma.$transaction([
                prisma.user.update({ where: { id: userId }, data: { inventory: JSON.stringify(inv) } }),
                prisma.listing.delete({ where: { id: listingId } })
            ]);

            // Примечание: Здесь в будущем будет вызов API для отправки 95% продавцу

            await ctx.editMessageText(`🎉 Успешно приобретен уникальный актив:\n${lot.emoji} *${lot.itemName} #${lot.serialNumber}*!`, { 
                reply_markup: new InlineKeyboard().text('📦 Инвентарь', 'inventory_menu').row().text('🛒 В маркет', 'market_menu'),
                parse_mode: 'Markdown'
            });
        }
    } else {
        const keyboard = new InlineKeyboard()
            .text('🔄 Проверить еще раз', `market_check_${listingId}`).row()
            .text('🔙 Назад к лоту', `market_view_${listingId}`);

        await ctx.editMessageText(
            `❌ *Оплата не найдена*\n\nМы не нашли подходящей транзакции.\n\n*Совет:* Транзакции могут обрабатываться до 2-3 минут. Попробуй нажать кнопку проверки еще раз чуть позже.`,
            { parse_mode: 'Markdown', reply_markup: keyboard }
        );
    }
});

// --- ПРОДАЖА (ВЫСТАВЛЕНИЕ ЛОТА) ---
marketplaceHandler.callbackQuery('market_sell', async (ctx) => {
    const user = await prisma.user.findUnique({ where: { id: BigInt(ctx.from.id) } });
    if (!user) return;

    const inventory: any[] = JSON.parse(user.inventory);
    if (inventory.length === 0) {
        return ctx.editMessageText("😔 У тебя нет предметов для продажи", { reply_markup: new InlineKeyboard().text('🔙 Назад', 'market_menu') });
    }

    const keyboard = new InlineKeyboard();
    for (const nft of inventory) {
        const info = getItemInfo(nft.itemId);
        if (info) {
            keyboard.text(`Продать ${info.emoji} ${info.name} #${nft.serialNumber} (${info.price} TON)`, `market_post_${nft.instanceId}`).row();
        }
    }
    keyboard.text('🔙 Назад', 'market_menu');
    await ctx.editMessageText("💰 *Выбери уникальный предмет для продажи:*", { parse_mode: 'Markdown', reply_markup: keyboard });
});

marketplaceHandler.callbackQuery(/^market_post_(.+)$/, async (ctx) => {
    const instanceId = ctx.match[1];
    const userId = BigInt(ctx.from.id);
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) return;

    const inv: any[] = JSON.parse(user.inventory);
    const nftIndex = inv.findIndex((i: any) => i.instanceId === instanceId);
    
    if (nftIndex === -1) return ctx.answerCallbackQuery('Предмет не найден в инвентаре!');

    const nft = inv[nftIndex];
    const info = getItemInfo(nft.itemId);
    if (!info) return ctx.answerCallbackQuery('Ошибка инфо');

    inv.splice(nftIndex, 1);

    await prisma.$transaction([
        prisma.user.update({ where: { id: userId }, data: { inventory: JSON.stringify(inv) } }),
        prisma.listing.create({
            data: {
                sellerId: userId,
                itemId: nft.itemId,
                instanceId: nft.instanceId,
                serialNumber: nft.serialNumber,
                mintDate: nft.mintDate,
                rarity: nft.rarity || info.rarity,
                itemName: info.name,
                emoji: info.emoji,
                price: info.price,
                description: info.description,
                limitedInfo: info.limited_info
            }
        })
    ]);

    await ctx.editMessageText(`✅ Токен ${info.emoji} *${info.name} #${nft.serialNumber}* выставлен на маркетплейс!`, { 
        reply_markup: new InlineKeyboard().text('🔙 Назад', 'market_menu'), parse_mode: 'Markdown' 
    });
});

// --- МОИ ЛОТЫ ---
marketplaceHandler.callbackQuery('market_my', async (ctx) => {
    const userId = BigInt(ctx.from.id);
    const listings = await prisma.listing.findMany({ where: { sellerId: userId } });

    if (listings.length === 0) {
        return ctx.editMessageText("😔 У тебя нет активных лотов", { reply_markup: new InlineKeyboard().text('🔙 Назад', 'market_menu') });
    }

    const keyboard = new InlineKeyboard();
    let text = "📊 *Твои выставленные лоты:*\n\n";

    for (const lot of listings) {
        text += `${lot.emoji} *${lot.itemName} #${lot.serialNumber}* - ${lot.price} TON\n`;
        keyboard.text(`❌ Снять ${lot.emoji} ${lot.itemName} #${lot.serialNumber}`, `market_remove_${lot.id}`).row();
    }
    keyboard.text('🔙 Назад', 'market_menu');

    await ctx.editMessageText(text, { parse_mode: 'Markdown', reply_markup: keyboard });
});

marketplaceHandler.callbackQuery(/^market_remove_(.+)$/, async (ctx) => {
    const listingId = ctx.match[1];
    const userId = BigInt(ctx.from.id);

    const lot = await prisma.listing.findUnique({ where: { id: listingId } });
    if (!lot || lot.sellerId !== userId) return ctx.answerCallbackQuery('Лот не найден!');

    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) return;

    const nftToken = {
        instanceId: lot.instanceId,
        itemId: lot.itemId,
        serialNumber: lot.serialNumber,
        mintDate: lot.mintDate,
        rarity: lot.rarity
    };

    const inv = JSON.parse(user.inventory);
    inv.push(nftToken);

    await prisma.$transaction([
        prisma.user.update({ where: { id: userId }, data: { inventory: JSON.stringify(inv) } }),
        prisma.listing.delete({ where: { id: listingId } })
    ]);

    await ctx.editMessageText(`✅ Токен возвращен в инвентарь!`, { reply_markup: new InlineKeyboard().text('🔙 Назад', 'market_my') });
});