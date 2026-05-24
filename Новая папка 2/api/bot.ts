import { Bot, InlineKeyboard } from 'grammy';
import { ENV } from '../src/config';
import { marketplaceHandler } from '../src/handlers/marketplace';
import { gameHandler } from '../src/handlers/game';
import { shopHandler } from '../src/handlers/shop';
import { featuresHandler } from '../src/handlers/features';
import { PrismaClient } from '@prisma/client';

// Используем глобальный инстанс для Prisma, чтобы Vercel не съел все соединения
const globalForPrisma = global as unknown as { prisma: PrismaClient };
const prisma = globalForPrisma.prisma || new PrismaClient();
if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma;

const bot = new Bot(ENV.BOT_TOKEN);

// === START: GLOBAL_QUEST_LOCK ===
// --- ГЛОБАЛЬНЫЙ БЛОКИРАТОР КВЕСТОВ (ДОЛЖЕН БЫТЬ ВЫШЕ ВСЕХ КОМАНД) ---
bot.use(async (ctx, next) => {
    if (!ctx.from || ctx.from.is_bot) return next();

    // Всегда пропускаем админскую команду /reset для тестов
    if (ctx.message?.text?.startsWith('/reset')) return next();

    const userId = BigInt(ctx.from.id);
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) return next();

    // Локации, в которых доступно меню (Свободные зоны / Хабы)
    const hubScenes = ['начало', 'ожидание_дня_2', 'ожидание_дня_3', 'menu'];
    const isLocked = !hubScenes.includes(user.scene);

    if (isLocked) {
        // 1. Блокируем ЛЮБЫЕ текстовые команды (начинаются с /)
        if (ctx.message?.text?.startsWith('/')) {
            try { await ctx.deleteMessage(); } catch (e) {} 
            
            const msg = await ctx.reply("⚠️ *Сначала заверши текущее задание!*", { parse_mode: 'Markdown' });
            setTimeout(() => {
                ctx.api.deleteMessage(ctx.chat!.id, msg.message_id).catch(() => {});
            }, 3000);
            
            return; // Жестко прерываем выполнение
        }
        
        // 2. Усиленная блокировка кнопок: разрешаем ТОЛЬКО переходы по квесту и выборы ИИ
        if (ctx.callbackQuery) {
            const cbData = ctx.callbackQuery.data;
            // Разрешаем классические переходы (transition_) и динамические ИИ-выборы (ai_choice_)
            if (cbData && !cbData.startsWith('transition_') && !cbData.startsWith('ai_choice_')) {
                await ctx.answerCallbackQuery({ text: '⚠️ Недоступно во время задания!', show_alert: true });
                return; // Прерываем выполнение
            }
        }
    }

    // Если всё ок или игрок в Хабе - пропускаем к командам и модулям
    return next();
});
// === END: GLOBAL_QUEST_LOCK ===

// Отслеживаем каждое сообщение
bot.use(async (ctx, next) => {
    if (ctx.from && !ctx.from.is_bot) {
        try {
            const userId = BigInt(ctx.from.id);
            await prisma.user.upsert({
                where: { id: userId },
                update: { username: ctx.from.username, name: ctx.from.first_name },
                create: {
                    id: userId,
                    username: ctx.from.username || '',
                    name: ctx.from.first_name || 'Игрок',
                }
            });
        } catch (e) {
            console.error(`[DATABASE] ❌ ОШИБКА:`, e);
        }
    }
    return next();
});

// --- ПОДКЛЮЧАЕМ МОДУЛИ ---
bot.use(gameHandler);
bot.use(marketplaceHandler);
bot.use(shopHandler);
bot.use(featuresHandler);
// === END: QUEST_LOCK_AND_MODULES ===

// Команда /start
bot.command('start', async (ctx) => {
    if (!ctx.from) return;
    const userId = BigInt(ctx.from.id);
    const user = await prisma.user.findUnique({ where: { id: userId } });
    
    if (!user) return;

    // Удаляем само сообщение "/start" от пользователя, чтобы чат был чистым
    try { await ctx.deleteMessage(); } catch(e) {}

    // Умная проверка: если сцена из старых тестов или меню, считаем это началом
    const validScenes = ['начало', 'осмотр_магазина', 'диалог_с_аней', 'улица_балтика', 'улица_хугарден', 'драка', 'конец_дня', 'ожидание_дня_2', 'день2_магазин_утро', 'день2_дом'];
    const currentScene = (!validScenes.includes(user.scene) || user.scene === 'menu') ? 'начало' : user.scene;
    
    const isNew = currentScene === 'начало';
    const startBtnText = isNew ? '▶️ Начать первый день' : '▶️ Продолжить';

    const keyboard = new InlineKeyboard()
        .text(startBtnText, 'continue_game').row()
        .text('🏪 TON Магазин', 'shop_menu').row()
        .text('💰 Маркетплейс', 'market_menu').row()
        .text('👑 Рейтинг', 'rating');

    const text = `🌃 *Добро пожаловать в Hood City!*\n\n` +
                 `👤 Игрок: ${user.name}\n` +
                 `🏆 Репутация: ${user.reputation}\n` +
                 `❤️ Здоровье: ${user.health}\n\n` +
                 `Выбери действие:`;
    
    await ctx.reply(text, { parse_mode: 'Markdown', reply_markup: keyboard });
});

// === START: API_BOT_ADDITIONS ===
// --- КОМАНДА СБРОСА ПРОГРЕССА (ТОЛЬКО ДЛЯ АДМИНА) ---
bot.command('reset', async (ctx) => {
    if (!ctx.from) return;
    
    // Твой личный Telegram ID
    const ADMIN_ID = 7318415778; 
    
    if (ctx.from.id !== ADMIN_ID) {
        // Обычные игроки ничего не произойдет
        return;
    }

    const userId = BigInt(ctx.from.id);
    
    await prisma.user.update({
        where: { id: userId },
        data: {
            reputation: 0,
            health: 100,
            scene: 'начало',
            day1Completed: false,
            day2Completed: false,
            day1CompletedAt: null,
            day2CompletedAt: null,
            inventory: '[]'
        }
    });
    
    await ctx.reply("🔄 *[АДМИН] Прогресс полностью сброшен!*\nНажми /start чтобы начать с чистого листа.", { parse_mode: 'Markdown' });
});

// --- ГЛОБАЛЬНЫЙ ПЕРЕХВАТЧИК ОШИБОК ---
bot.catch((err) => {
    const ctx = err.ctx;
    const e = err.error as any;
    
    // Мягко игнорируем ошибку немодифицированного сообщения (например, спам кнопки таймера)
    if (e.description && e.description.includes('message is not modified')) {
        return; 
    }
    
    console.error(`[BOT ERROR] Ошибка при обработке ${ctx.update.update_id}:`, e);
});
// === END: API_BOT_ADDITIONS ===

bot.start({
    onStart: (botInfo) => {
      console.log(`🚀 Бот @${botInfo.username} успешно запущен локально!`);
    }
  });