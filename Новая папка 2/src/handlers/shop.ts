// === START: SHOP_AND_KIOSK_MODULE ===
import { Composer, InlineKeyboard } from 'grammy';
import { PrismaClient } from '@prisma/client';
import { LIMITED_COLLECTION, CONSUMABLES, getItemInfo } from '../data/items';
import * as crypto from 'crypto';
import { generateSecureComment, checkTonPayment, CONFIG } from '../services/ton';

const prisma = new PrismaClient();
export const shopHandler = new Composer();

// ==========================================
// 1. БУТИК TON FASHION (ПЕРВИЧНЫЙ РЫНОК NFT)
// ==========================================
shopHandler.callbackQuery('shop_menu', async (ctx) => {
    const coll = LIMITED_COLLECTION["premium_fashion_v1"];
    const leftTotal = coll.total_supply - coll.sold;
    
    let text = `🏪 *Бутик TON Fashion*\n\n` +
               `🔥 *Ограниченная коллекция!*\n` +
               `📦 Всего предметов: ${coll.total_supply}\n` +
               `💰 Продано: ${coll.sold}\n` +
               `🎯 Осталось: ${leftTotal}\n\n` +
               `*Выбери предмет для покупки:*\n`;

    const keyboard = new InlineKeyboard();
    
    for (const [id, item] of Object.entries(coll.items)) {
        const i = item as any;
        const available = i.supply - i.sold;

        if (available > 0) {
            keyboard.text(`${i.emoji} ${i.name} - ${i.price} TON (📦 ${available}/${i.supply})`, `shop_view_${id}`).row();
        } else {
            keyboard.text(`❌ ${i.name} - ПРОДАНО`, `shop_sold`).row();
        }
    }
    
    keyboard.text('📦 Мой инвентарь', 'inventory_menu').row();
    keyboard.text('🔙 В меню', 'scene_menu');

    await ctx.editMessageText(text, { parse_mode: 'Markdown', reply_markup: keyboard });
});

shopHandler.callbackQuery('shop_sold', async (ctx) => {
    await ctx.answerCallbackQuery('Этот предмет полностью распродан! 😔');
});

shopHandler.callbackQuery(/^shop_view_(.+)$/, async (ctx) => {
    const itemId = ctx.match[1];
    const item = getItemInfo(itemId);
    if (!item) return ctx.answerCallbackQuery('❌ Ошибка: Предмет не найден');

    const available = item.supply - item.sold;
    const amountTon = item.price * 1e9;
    
    const userId = BigInt(ctx.from.id);
    const secureComment = generateSecureComment(userId, itemId);

    const tkUrl = `ton://transfer/${CONFIG.WALLET_ADDRESS}?amount=${amountTon}&text=${secureComment}`;

    const keyboard = new InlineKeyboard()
        .url('📱 Открыть Tonkeeper', tkUrl).row()
        .text('🔍 Проверить оплату', `shop_check_${itemId}`).row()
        .text('🔙 В бутик', 'shop_menu');

    const text = `🛒 *Покупка ${item.name}*\n\n` +
                 `${item.emoji} *${item.name}*\n` +
                 ` ${item.description}\n` +
                 `🏷️ ${item.limited_info}\n` +
                 `✨ *Редкость:* ${item.rarity}\n` +
                 `📦 *Осталось в мире:* ${available} из ${item.supply}\n\n` +
                 `💎 *Сумма к оплате:* ${item.price} TON\n\n` +
                 `*Для покупки:*\n` +
                 `1. Нажми 'Открыть Tonkeeper'\n` +
                 `2. Подтверди транзакцию\n` +
                 `3. Вернись и нажми 'Проверить оплату'`;

    await ctx.editMessageText(text, { parse_mode: 'Markdown', reply_markup: keyboard });
});

shopHandler.callbackQuery(/^shop_check_(.+)$/, async (ctx) => {
    const itemId = ctx.match[1];
    const userId = BigInt(ctx.from.id);
    const item = getItemInfo(itemId);

    if (!item) return;

    await ctx.answerCallbackQuery('⏳ Ищем транзакцию в блокчейне TON...');

    const isPaid = await checkTonPayment(userId, itemId, item.price);

    if (isPaid) {
        const user = await prisma.user.findUnique({ where: { id: userId } });
        if (user) {
            item.sold += 1;
            LIMITED_COLLECTION["premium_fashion_v1"].sold += 1;

            const nftToken = {
                instanceId: crypto.randomUUID(),
                itemId: itemId,
                serialNumber: item.sold,
                mintDate: new Date().toISOString(),
                rarity: item.rarity,
                type: "nft"
            };

            const inv = JSON.parse(user.inventory);
            inv.push(nftToken);
            
            await prisma.user.update({ where: { id: userId }, data: { inventory: JSON.stringify(inv) } });

            const keyboard = new InlineKeyboard()
                .text('📦 Открыть инвентарь', 'inventory_menu').row()
                .text('🏪 В бутик', 'shop_menu');

            await ctx.editMessageText(
                `🎉 *Оплата подтверждена!*\n\nТы успешно сминтил ${item.emoji} *${item.name} #${nftToken.serialNumber}*!\n\nУникальный предмет добавлен в твой инвентарь.`,
                { parse_mode: 'Markdown', reply_markup: keyboard }
            );
        }
    } else {
        const keyboard = new InlineKeyboard()
            .text('🔄 Проверить еще раз', `shop_check_${itemId}`).row()
            .text('🔙 Назад к предмету', `shop_view_${itemId}`);

        await ctx.editMessageText(
            `❌ *Оплата не найдена*\n\nМы не нашли подходящей транзакции. Подожди пару минут и попробуй снова.`,
            { parse_mode: 'Markdown', reply_markup: keyboard }
        );
    }
});

// ==========================================
// 2. ЛАРЕК (МАГАЗИН РАСХОДНИКОВ)
// ==========================================
shopHandler.callbackQuery('kiosk_menu', async (ctx) => {
    let text = `🍔 *Ларек на районе*\n\n` +
               `Здесь можно купить перекус и подлечиться.\n` +
               `Дешево, сердито, спасает жизнь.\n\n` +
               `*В наличии:*\n`;

    const keyboard = new InlineKeyboard();

    for (const [id, item] of Object.entries(CONSUMABLES)) {
        keyboard.text(`${item.emoji} ${item.name} - ${item.price} TON`, `kiosk_view_${id}`).row();
    }

    keyboard.text('📦 Мой инвентарь', 'inventory_menu').row();
    keyboard.text('🔙 В меню', 'scene_menu');

    await ctx.editMessageText(text, { parse_mode: 'Markdown', reply_markup: keyboard });
});

shopHandler.callbackQuery(/^kiosk_view_(.+)$/, async (ctx) => {
    const itemId = ctx.match[1];
    const item = CONSUMABLES[itemId];
    if (!item) return ctx.answerCallbackQuery('❌ Ошибка: Предмет не найден');

    const amountTon = item.price * 1e9;
    const userId = BigInt(ctx.from.id);
    const secureComment = generateSecureComment(userId, itemId);

    const tkUrl = `ton://transfer/${CONFIG.WALLET_ADDRESS}?amount=${amountTon}&text=${secureComment}`;

    const keyboard = new InlineKeyboard()
        .url('📱 Оплатить (Tonkeeper)', tkUrl).row()
        .text('🔍 Проверить оплату', `kiosk_check_${itemId}`).row()
        .text('🔙 Назад в Ларек', 'kiosk_menu');

    const text = `🛒 *Покупка: ${item.name}*\n\n` +
                 `${item.emoji} *${item.name}*\n` +
                 ` ${item.description}\n` +
                 `❤️ *Восстанавливает:* ${item.heal} HP\n\n` +
                 `💎 *К оплате:* ${item.price} TON`;

    await ctx.editMessageText(text, { parse_mode: 'Markdown', reply_markup: keyboard });
});

shopHandler.callbackQuery(/^kiosk_check_(.+)$/, async (ctx) => {
    const itemId = ctx.match[1];
    const userId = BigInt(ctx.from.id);
    const item = CONSUMABLES[itemId];

    if (!item) return;

    await ctx.answerCallbackQuery('⏳ Ищем транзакцию в блокчейне TON...');

    const isPaid = await checkTonPayment(userId, itemId, item.price);

    if (isPaid) {
        const user = await prisma.user.findUnique({ where: { id: userId } });
        if (user) {
            // Создаем токен расходника (без серийных номеров, так как это не NFT)
            const consumableToken = {
                instanceId: crypto.randomUUID(),
                itemId: itemId,
                type: "consumable" // Важный флаг для инвентаря
            };

            const inv = JSON.parse(user.inventory);
            inv.push(consumableToken);

            await prisma.user.update({ where: { id: userId }, data: { inventory: JSON.stringify(inv) } });

            const keyboard = new InlineKeyboard()
                .text('📦 Открыть инвентарь', 'inventory_menu').row()
                .text('🍔 Вернуться в Ларек', 'kiosk_menu');

            await ctx.editMessageText(
                `🎉 *Оплата подтверждена!*\n\nТы успешно купил ${item.emoji} *${item.name}*!\n\nПредмет добавлен в твой инвентарь. Используй его, когда здоровье будет на исходе.`,
                { parse_mode: 'Markdown', reply_markup: keyboard }
            );
        }
    } else {
        const keyboard = new InlineKeyboard()
            .text('🔄 Проверить еще раз', `kiosk_check_${itemId}`).row()
            .text('🔙 Назад', `kiosk_view_${itemId}`);

        await ctx.editMessageText(
            `❌ *Оплата не найдена*\n\nМы не нашли подходящей транзакции. Подожди пару минут и попробуй снова.`,
            { parse_mode: 'Markdown', reply_markup: keyboard }
        );
    }
});
// === END: SHOP_AND_KIOSK_MODULE ===