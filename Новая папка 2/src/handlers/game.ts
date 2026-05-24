import { generateNextEvent } from '../services/ai';
import { Composer, InlineKeyboard } from 'grammy';
import { PrismaClient, User } from '@prisma/client';
import { getItemInfo } from '../data/items';

const prisma = new PrismaClient();
export const gameHandler = new Composer();
// === START: AI_DYNAMIC_ENGINE ===

// --- БАЗА ИЗ 10 СЮЖЕТОВ ---
const DAY_SCENARIOS = [
    "Пошел в ларек за пивом, а там местные авторитеты прессуют продавщицу.",
    "Пошел на свидание с девушкой с района, но в кафе заявился её агрессивный бывший.",
    "Сидел на лавочке во дворе и нашел толстый кошелек. Внутри визитка серьезного человека.",
    "Сосед по площадке предложил легкие деньги: просто постоять 'на шухере' возле гаражей 10 минут.",
    "Кто-то поцарапал твою машину (или машину друга) во дворе, ты пошел искать виноватых по камерам.",
    "Шел через дворы вечером и случайно увидел, как мутные типы прячут закладку или товар.",
    "Возле подъезда встретил старого знакомого, которому ты задолжал денег год назад.",
    "Нашел породистую кошку с дорогим ошейником, на котором адрес местного криминального босса.",
    "В магазине тебе дали сдачу фальшивой пятитысячной купюрой.",
    "Ты оказался в подпольном баре ровно в тот момент, когда туда нагрянул жесткий рейд полиции."
];

// 1. Вспомогательная функция отрисовки
async function renderAiScene(ctx: any, aiEvent: any, currentStep: number) {
    const keyboard = new InlineKeyboard();
    
    if (aiEvent.options && Array.isArray(aiEvent.options)) {
        aiEvent.options.forEach((opt: any, index: number) => {
            let btnText = opt.text || "Сделать выбор";
            if (opt.health_change && opt.health_change < -10) btnText += ' ⚠️';
            keyboard.text(btnText, `ai_choice_${index}`).row();
        });
    }

    const npcName = aiEvent.npc_name || 'Событие';
    const stepText = currentStep === 6 ? "🏁 _Эпилог_" : `📍 _Шаг ${currentStep} из 5_`;
    
    // КРАСИВЫЙ ВЫВОД NFT (с защитой от null)
    let rewardNotice = "";
    if (aiEvent.reward_item && typeof aiEvent.reward_item === 'object' && aiEvent.reward_item.name) {
        rewardNotice = `\n\n🎁 *ПОЛУЧЕН УНИКАЛЬНЫЙ ПРЕДМЕТ*\n` +
                       `🔪 *Название:* ${aiEvent.reward_item.name}\n` +
                       `💎 *Редкость:* ${aiEvent.reward_item.rarity}\n` +
                       `📦 *Коллекция:* ${aiEvent.reward_item.collection}\n` +
                       `📜 *Описание:* _${aiEvent.reward_item.description}_`;
    }
    
    const text = `🌆 *Hood City: День 3*\n${stepText}\n👤 *${npcName}*\n\n_${aiEvent.story_text}_${rewardNotice}`;
    await ctx.editMessageText(text, { parse_mode: 'Markdown', reply_markup: keyboard });
}

// === ДОБАВЬ ЭТОТ МАССИВ СРАЗУ ПОСЛЕ DAY_SCENARIOS ===
const INTROS = [
    "Из приоткрытого окна веет легкой сыростью. Где-то вдалеке глухо гремит гром, обещая долгий дождь. На столе стынет остаток вчерашнего чая.",
    "Утро выдалось на удивление тихим. Бледные лучи солнца с трудом пробиваются сквозь серые тучи и грязное стекло панельки. Со двора доносится ленивый лай бродячей собаки.",
    "В комнате полумрак. За окном монотонно моросит мелкий дождь. Капли бьют по железному карнизу, нагоняя тоску, но желудок требует еды, а карман — денег.",
    "Ветер гоняет пустые пачки от сигарет по асфальту внизу. Район медленно просыпается. Ты смотришь на серые коробки домов и понимаешь, что этот день принесет новые проблемы."
];
const NPC_ROSTER = [
    "Таксист Армен", "Продавщица Зина", "Гопник Сиплый", "Соседка тетя Галя", 
    "Студентка Аня", "Барыга Шрам", "Участковый Михалыч", "Местный алкаш Петрович", 
    "Мутный тип в капюшоне", "Дворник дядя Вася", "Пацан с района Димон", "Блогерша Кристина"
];

// 2. Вступление к Дню 3 (Атмосферное начало)
gameHandler.callbackQuery('start_day_3', async (ctx) => {
    const userId = BigInt(ctx.from.id);
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) return;

    // Выбираем случайное описание утра
    const randomIntro = INTROS[Math.floor(Math.random() * INTROS.length)];

    const text = `🔥 *День 3*\n\nТы просыпаешься с тяжелой головой, встаешь с кровати и подходишь к окну.\n\n_${randomIntro}_\n\nПора собираться. Никто кроме тебя не решит твои проблемы на этом районе.`;
    
    // Кнопка, которая запустит генерацию ИИ
    const keyboard = new InlineKeyboard()
        .text('🚪 Выйти на улицу (Далее)', 'start_day_3_plot');

    await ctx.editMessageText(text, { parse_mode: 'Markdown', reply_markup: keyboard });
});

// 2.1 Генерация первого шага (после нажатия "Далее")
gameHandler.callbackQuery('start_day_3_plot', async (ctx) => {
    const userId = BigInt(ctx.from.id);
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) return;

    await ctx.editMessageText("⏳ *Выходишь из подъезда... Ищем приключения...*", { parse_mode: 'Markdown' });

    try {
        // ВЫБИРАЕМ СЛУЧАЙНЫЙ СЮЖЕТ ИЗ 10
        const randomScenario = DAY_SCENARIOS[Math.floor(Math.random() * DAY_SCENARIOS.length)];
        const randomNpc = NPC_ROSTER[Math.floor(Math.random() * NPC_ROSTER.length)]; // Выбираем случайного персонажа!

        const context = {
            step: 1,
            scenario: randomScenario,
            player_name: user.name,
            fixed_npc_name: randomNpc, // ПЕРЕДАЕМ ИМЯ ИИ!
            last_player_action: "Игрок только что вышел из подъезда на улицу."
        };

        const aiEvent = await generateNextEvent(context);

        const aiState = {
            step: 1,
            scenario: randomScenario,
            npc_name: randomNpc, // Сохраняем имя в стейт!
            event: aiEvent
        };

        await prisma.user.update({
            where: { id: userId },
            data: { scene: 'ai_event', currentAiScene: JSON.stringify(aiState) }
        });

        await renderAiScene(ctx, aiEvent, 1);
    } catch (e) {
        await ctx.editMessageText("❌ Ошибка связи с Мастером Игры.", { reply_markup: new InlineKeyboard().text('🔙 В меню', 'scene_menu') });
    }
});

// 3. Обработка шагов сюжета
gameHandler.callbackQuery(/^ai_choice_(\d+)$/, async (ctx) => {
    const optionIndex = parseInt(ctx.match[1]);
    const userId = BigInt(ctx.from.id);
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user || !user.currentAiScene) return;

    const state = JSON.parse(user.currentAiScene);
    const currentEvent = state.event;
    const currentStep = state.step;
    const scenario = state.scenario;

    const chosenOption = currentEvent.options[optionIndex];
    if (!chosenOption) return ctx.answerCallbackQuery("❌ Вариант не найден!");

    // Применяем статы
    const hpChange = chosenOption.health_change || 0;
    const repChange = chosenOption.rep_change || 0;
    const newHealth = Math.max(0, Math.min(100, user.health + hpChange));
    const newRep = user.reputation + repChange;

    // ЕСЛИ ИГРОК НАЖАЛ "ВЕРНУТЬСЯ ДОМОЙ" НА ШАГЕ 6
    if (currentStep >= 6) {
        // Устанавливаем кулдаун (например, 4 часа до следующего квеста)
        const cooldownTime = new Date();
        cooldownTime.setHours(cooldownTime.getHours() + 4);

        await prisma.user.update({
            where: { id: userId },
            data: { 
                health: newHealth, 
                reputation: newRep, 
                scene: 'menu', 
                currentAiScene: null,
                currentDay: { increment: 1 }, // УВЕЛИЧИВАЕМ ДЕНЬ НА +1
                nextQuestTime: cooldownTime // ЗАПУСКАЕМ ТАЙМЕР
            }
        });
        
        const endText = `📅 *День ${(user.currentDay || 3)} завершен!*\n\nТы вернулся на хату после этого безумного дня.\n\n**Твои финальные статы:**\n❤️ Здоровье: ${newHealth} HP\n🏆 Репутация: ${newRep}\n\n_Следующий квест будет доступен через 4 часа._`;
        await ctx.editMessageText(endText, { parse_mode: 'Markdown', reply_markup: new InlineKeyboard().text('📱 В меню', 'scene_menu') });
        return;
    }

    await ctx.editMessageText(`⏳ *Твой выбор:* _"${chosenOption.text}"_\n\n...`, { parse_mode: 'Markdown' });

    try {
        const nextStep = currentStep + 1;
        
        // РЕШАЕМ В КОДЕ, УПАДЕТ ЛИ ЛУТ (30% шанс только на 6 шаге)
        const isLootDrop = nextStep === 6 ? (Math.random() < 0.3) : false;
        
        const context = {
            step: nextStep,
            scenario: scenario,
            player_name: user.name,
            fixed_npc_name: state.npc_name,
            needs_loot: isLootDrop, // Отправляем команду ИИ!
            previous_story: currentEvent.story_text,
            last_player_action: `Игрок выбрал действие: "${chosenOption.text}".`
        };

        const nextAiEvent = await generateNextEvent(context);

        // --- ЛОГИКА ВЫПАДЕНИЯ ЛУТА (NFT) ---
        let currentInventory: any[] = [];
        if (user.inventory) {
            try { currentInventory = JSON.parse(user.inventory); } catch (e) {}
        }

        // Проверяем, что ИИ действительно выдал объект предмета
        if (nextAiEvent.reward_item && typeof nextAiEvent.reward_item === 'object' && nextAiEvent.reward_item.name) {
            const item = nextAiEvent.reward_item;
            
            // ГЕНЕРИРУЕМ УНИКАЛЬНЫЙ ID (Серийный номер NFT)
            // Пример: item_1716551234_845
            const uniqueId = `item_${Date.now()}_${Math.floor(Math.random() * 1000)}`;

            const newItem = {
                type: 'nft',
                itemId: uniqueId, // Теперь каждый предмет в игре существует в единственном экземпляре!
                name: item.name,
                rarity: item.rarity || "Обычный",
                collection: item.collection || "Улицы",
                description: item.description || "Уникальный предмет"
            };
            currentInventory.push(newItem);
        }

        const newState = {
            step: nextStep,
            scenario: scenario,
            event: nextAiEvent
        };

        // Сохраняем обновленный инвентарь в БД!
        await prisma.user.update({
            where: { id: userId },
            data: {
                health: newHealth,
                reputation: newRep,
                inventory: JSON.stringify(currentInventory), // Обновляем инвентарь в БД
                currentAiScene: JSON.stringify(newState)
            }
        });

        await renderAiScene(ctx, nextAiEvent, nextStep);
    } catch (e) {
        await ctx.editMessageText("❌ Ошибка генерации.", { reply_markup: new InlineKeyboard().text('🔙 В меню', 'scene_menu') });
    }
});

// --- ЗАПУСК ДНЯ 3 ---
gameHandler.command('day3', async (ctx) => {
    if (!ctx.from) return;
    try { await ctx.deleteMessage(); } catch(e) {} 
    
    const userId = BigInt(ctx.from.id);
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) return;

    // ПРОВЕРКА ТАЙМЕРА (КУЛДАУНА)
    const now = new Date();
    if (user.nextQuestTime && user.nextQuestTime > now) {
        const diffMs = user.nextQuestTime.getTime() - now.getTime();
        const diffHrs = Math.floor(diffMs / (1000 * 60 * 60));
        const diffMins = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
        
        await ctx.reply(`⏳ *Район пока отдыхает...*\n\nСледующий день начнется через: *${diffHrs} ч. ${diffMins} мин.*\nИди подлечись или проверь маркетплейс.`, { parse_mode: 'Markdown', reply_markup: new InlineKeyboard().text('🔙 В меню', 'scene_menu') });
        return;
    }

    const currentDay = user.currentDay || 3;
    const keyboard = new InlineKeyboard().text(`▶️ Начать День ${currentDay}`, 'start_day_3');
    const text = `🏙 *Hood City: День ${currentDay}*\n\nНовый день — новые проблемы. На районе постоянно что-то происходит, и сегодня тебе точно не удастся отсидеться дома.\n\nГотов выйти на улицу?`;
    
    await ctx.reply(text, { parse_mode: 'Markdown', reply_markup: keyboard });
});
// === END: AI_DYNAMIC_ENGINE ===

// === START: GAME_MAIN_MENU ===
// --- УНИВЕРСАЛЬНОЕ МЕНЮ ---
async function getMainMenu(user: User) {
    const validScenes = [
        'начало', 'магазин_вход', 'осмотр_магазина', 'диалог_с_аней', 'диалог_с_аней_3',
        'улица_после_балтики', 'улица_с_хугарденом', 'улица_с_бадом', 'драка_с_обрыганами',
        'конец_дня', 'ожидание_дня_2', 'день2_начало', 'день2_магазин_утро', 'день2_предложение',
        'день2_торг', 'день2_отказ', 'день2_дом', 'день2_адрес', 'день2_встреча_костяна',
        'день2_встреча_костяна_громко', 'день2_разговор_спокойный', 'день2_разговор_угрозы',
        'день2_обман', 'день2_драка', 'день2_отступление', 'день2_успех_драка', 'день2_жадность',
        'день2_успех', 'день2_провал', 'ожидание_дня_3'
    ];
    const isNew = (!validScenes.includes(user.scene) || user.scene === 'menu' || user.scene === 'начало');
    const startBtnText = isNew ? '▶️ Начать первый день' : '▶️ Продолжить';
    
    const keyboard = new InlineKeyboard()
        .text(startBtnText, 'continue_game').row()
        .text('🏪 Бутик TON Fashion', 'shop_menu').row()
        .text('🍔 Ларек (Расходники)', 'kiosk_menu').row()
        .text('💰 Маркетплейс', 'market_menu').row()
        .text('📦 Инвентарь', 'inventory_menu').row()
        .text('👑 Рейтинг', 'rating').row()
        .url('📢 Канал', 'https://t.me/Hood_City');

    const text = `📱 *Меню Hood City*\n\n👤 Игрок: ${user.name}\n🏆 Репутация: ${user.reputation}\n❤️ Здоровье: ${user.health}`;
    return { text, keyboard };
}
// === END: GAME_MAIN_MENU ===

gameHandler.command('menu', async (ctx) => {
    try { await ctx.deleteMessage(); } catch(e) {}
    const user = await prisma.user.findUnique({ where: { id: BigInt(ctx.from!.id) } });
    if (!user) return;
    const menu = await getMainMenu(user);
    await ctx.reply(menu.text, { parse_mode: 'Markdown', reply_markup: menu.keyboard });
});

gameHandler.callbackQuery('scene_menu', async (ctx) => {
    const user = await prisma.user.findUnique({ where: { id: BigInt(ctx.from.id) } });
    if (!user) return;
    const menu = await getMainMenu(user);
    await ctx.editMessageText(menu.text, { parse_mode: 'Markdown', reply_markup: menu.keyboard });
});

// --- ПОЛНЫЙ СЮЖЕТ ИГРЫ ---
const SCENES: Record<string, any> = {
    // --- ДЕНЬ 1 ---
    'начало': {
        text: (name: string) => `🌃 Добро пожаловать в Hood City, ${name}!\n\nВечер. Автозаводский район. Неоновая вывеска 'Красное & Белое' мигает, гул проезжающих тачек. Перед тобой - дверь в магазин.`,
        choices: () => [{ text: '🚪 Зайти в магазин', target: 'магазин_вход' }]
    },
    'магазин_вход': {
        text: () => `🏪 Ты внутри магазина. Воздух пахнет чипсами, дешевым пивом и чем-то еще, от чего слегка щиплет в носу.`,
        choices: () => [{ text: '👀 Осмотреться', target: 'осмотр_магазина' }]
    },
    'осмотр_магазина': {
        text: () => `👀 Перед тобой - куча бухла. За прилавком - Аня. Не кассирша, а просто Аня. Знаешь ее еще со школы. Она дошик разогревает, на тебя смотрит чуть свысока, но без зла.`,
        choices: () => [{ text: '💬 Подойти к Ане', target: 'диалог_с_аней' }]
    },
    'диалог_с_аней': {
        text: (name: string) => `👱‍♀️ Аня (не отрываясь от дошика):\n- Ну что, ${name}, как жизнь-то? Опять по пивку? Или денег, как всегда, нет?`,
        choices: () => [
            { text: '🍺 "Да чё там, давай свою балтику..."', target: 'улица_после_балтики', rep: -5 },
            { text: '🍺 "А чё это твой Хугарден такой особенный?"', target: 'улица_с_хугарденом', rep: 10 },
            { text: '🍻 "Деньги есть. Дай две банки..."', target: 'диалог_с_аней_3', rep: 10 },
            { text: '😠 "Отстань с расспросами, дай пиво..."', target: 'улица_с_бадом', rep: 5 }
        ]
    },
    'диалог_с_аней_3': {
        text: (name: string) => `👱‍♀️ Аня медленно убирает дошик в сторону. Глаза сужаются.\n- Опа... ${name} на деньги поднялся? - пауза, изучающий взгляд. - Ладно, раз такое дело...\n\nОна достает две банки, одну ставит перед тобой, вторую быстро убирает под прилавок.`,
        choices: () => [
            { text: '🍻 "Принято. Распиваю здесь"', target: 'улица_с_хугарденом', rep: 10 },
            { text: '🚪 "Я подумал... Может, все же на улице?"', target: 'улица_после_балтики', rep: -10 }
        ]
    },
    'улица_после_балтики': {
        text: () => `🌃 Ты выходишь из магазина с банкой 'Балтики' в руке. Вечерний воздух пахнет бензином и пылью. У стены магазина курят двое обрыган - знакомые лица с района.\n\nОдин из них, в потрепанной куртке, тушит окурок и смотрит на твое пиво:\n- О, счастливчик с бухлом нашелся! Давай сюда!`,
        choices: () => [
            { text: '🍺 "На тебе, только отстань"', target: 'конец_дня', rep: -5 },
            { text: '💪 "Ищи себе сам, это мое"', target: 'драка_с_обрыганами', rep: 0 }
        ]
    },
    'улица_с_хугарденом': {
        text: () => `🌃 Ты выходишь из магазина с Hoegaarden в руке. Банка красиво поблескивает в свете фонарей. У стены курят обрыганы.\n\n- О, пацан с понтами! - один из них показывает на твою банку. - Шикуешь, я смотрю... Давай разапьем твой крафт, а то один будешь бухать?`,
        choices: () => [
            { text: '💪 "На чужое не зарись"', target: 'конец_дня', rep: 15 },
            { text: '🍻 Побухать с обрыганами', target: 'конец_дня', rep: 10 },
            { text: '🏃‍♂️ Убежать и крикнуть "пошли нахуй"', target: 'конец_дня', rep: 0 }
        ]
    },
    'улица_с_бадом': {
        text: () => `🌃 Ты выходишь с банкой 'Бад' - пиво дешевое, душа пустая. У стены обрыганы, в глазах пустота.\n\n- О, братан! Поделишься? - один тычет пальцем в твой 'Бад'.`,
        choices: () => [
            { text: '💥 Ударить бутылкой', target: 'конец_дня', rep: 15, health: -5 },
            { text: '😠 "Отъебитесь, нищеброды"', target: 'конец_дня', rep: 10 }
        ]
    },
    'драка_с_обрыганами': {
        text: () => `💪 - Ищи себе сам, это мое! - говоришь ты, сжимая банку.\n\nОбрыган в куртке наступает ближе:\n- Зажал чтоле...\n\nДругой внезапно хватает тебя сзади.`,
        choices: () => [
            { text: '🥊 Резко дернуться и ударить локтем', target: 'конец_дня', rep: 15, health: -15 },
            { text: '🏃‍♂️ Попытаться вырваться и убежать', target: 'конец_дня', rep: -5 },
            { text: '🆘 Кричать "Помогите!"', target: 'конец_дня', rep: -15 }
        ]
    },
    'конец_дня': {
        text: (name: string, user: User) => `📅 *1 День окончен.*\n\n**Итоги дня:**\n🏆 Репутация: ${user.reputation}\n❤️ Здоровье: ${user.health}\n\nТы пережил свой первый день на районе. День 2 будет доступен через 2 часа!`,
        choices: () => [{ text: '📱 В меню', target: 'menu' }],
        onEnter: async (userId: bigint) => {
            await prisma.user.update({ 
                where: { id: userId }, 
                data: { day1Completed: true, day1CompletedAt: new Date(), scene: 'ожидание_дня_2' } 
            });
        }
    },
    'ожидание_дня_2': {
        text: (name: string, user: User) => {
            if (!user.day1CompletedAt) return '⏳ Ошибка времени...';
            const diffMs = Date.now() - user.day1CompletedAt.getTime();
            const twoHours = 2 * 60 * 60 * 1000;
            
            if (diffMs >= twoHours) {
                return `🔥 *День 2 доступен*\n\nТаймер завершен! Ты готов продолжить историю.`;
            }
            const left = twoHours - diffMs;
            const hours = Math.floor(left / (1000 * 60 * 60));
            const mins = Math.floor((left % (1000 * 60 * 60)) / (1000 * 60));
            return `⏰ *День 2 еще не доступен!*\n\nПриходи через: ${hours} ч. ${mins} мин.\n\nПока можешь заглянуть в магазин или маркетплейс.`;
        },
        choices: (user: User) => {
            if (!user.day1CompletedAt) return [{ text: '📱 В меню', target: 'menu' }];
            const diffMs = Date.now() - user.day1CompletedAt.getTime();
            if (diffMs >= (2 * 60 * 60 * 1000)) {
                return [{ text: '▶️ Начать День 2', target: 'день2_начало' }, { text: '📱 В меню', target: 'menu' }];
            }
            return [{ text: '🔄 Обновить таймер', target: 'ожидание_дня_2' }, { text: '📱 В меню', target: 'menu' }];
        }
    },

    // --- ДЕНЬ 2 ---
    'день2_начало': {
        text: (name: string) => `🔥 *День 2*\n\nУтро. Ты просыпаешься с тяжелой головой. Вчерашний день оставил свой след...\nСолнце бьет в глаза сквозь грязное окно. На тумбочке пустая банка из-под пива напоминает о вчерашних событиях.\n\nТелефон вибрирует. Сообщение от Ани:\n*'Привет, ${name}. Вчера ты хорошо себя показал. Зайди сегодня в магазин, поговорить есть о чем.'*`,
        choices: () => [
            { text: '🏪 Пойти в магазин к Ане', target: 'день2_магазин_утро', rep: 5 },
            { text: '🏠 Остаться дома и проспаться', target: 'день2_дом', rep: -5, health: 20 }
        ]
    },
    'день2_магазин_утро': {
        text: () => `🏪 *Магазин 'Красное & Белое' - Утро*\n\nТы заходишь в магазин. Утренняя смена, воздух пахнет свежесваренным кофе. Аня за прилавком, разбирает новую поставку.\n\n👱‍♀️ *Аня:* 'О, пришел! Думала, проспишь до вечера. Слушай, вчера ты меня подкупил... Не только пивом, а подходом. Есть одно дельце. Интересует?'\nОна оглядывается по сторонам и понижает голос.`,
        choices: () => [
            { text: '👂 "Рассказывай, интересно"', target: 'день2_предложение', rep: 10 },
            { text: '😴 "Мне бы сегодня поспать, давай в другой раз"', target: 'день2_отказ', rep: -10 }
        ]
    },
    'день2_предложение': {
        text: () => `👱‍♀️ *Аня:* 'Отлично. Значит, так. Есть один чел, должен мне денег. Прилично. Но он тянет, говорит, что нет. А я знаю, что есть.'\n\nОна достает из-под прилавка бумажку с адресом.\n\n👱‍♀️ *Аня:* 'Съезди к нему, поговори. По-хорошему. Если не поймет - можешь и по-плохому. С тебя - результат. С меня - 30% от суммы.'\nТы смотришь на адрес. Район не из лучших.`,
        choices: () => [
            { text: '✅ "Берусь. Дай адрес"', target: 'день2_адрес', rep: 5 },
            { text: '💰 "50 на 50, или сам разбирайся"', target: 'день2_торг', rep: 15 },
            { text: '❌ "Это не мое, найди кого-то другого"', target: 'день2_отказ', rep: -10 }
        ]
    },
    'день2_торг': {
        text: () => `👱‍♀️ *Аня:* 'Ха, наглец! Ну ладно... 40% и мое уважение. Больше не предложу.'\n\nОна смотрит на тебя с новой оценкой.\n\n👱‍♀️ *Аня:* 'Знаешь торговаться - это хорошо. В нашем деле без этого никуда. Так что, берешься?'`,
        choices: () => [
            { text: '✅ 40% - справедливо. Берусь', target: 'день2_адрес', rep: 5 },
            { text: '💰 Нет, 50%', target: 'день2_отказ', rep: -5 }
        ]
    },
    'день2_адрес': {
        text: () => `🏭 *Автозаводской район*\n\nТы идешь по указанному адресу. Район выглядит заброшенным: разбитые дороги, облупленные фасады пятиэтажек. Подъезд с разбитыми стеклами, на стенах граффити. Поднимаешься на третий этаж.\n\nСтоишь перед дверью квартиры №34. Слышно, как внутри кто-то двигается.`,
        choices: () => [
            { text: '👋 Вежливо постучать', target: 'день2_встреча_костяна' },
            { text: '👊 Громко постучать, показать серьезность', target: 'день2_встреча_костяна_громко', rep: 5 },
            { text: '💥 Резко ударить ногой в дверь', target: 'день2_драка', rep: 10, health: -10 }
        ]
    },
    'день2_встреча_костяна': {
        text: () => `🚪 *Квартира №34*\n\nТы вежливо стучишь в дверь. Через несколько секунд слышишь шаги.\nДверь приоткрывается на цепочке. В щели видишь мужчину лет тридцати, в спортивном костюме.\n\n👨 *Костян:* 'Чё надо?'\nЕго взгляд оценивающий, но не агрессивный.`,
        choices: () => [
            { text: '🗣️ Спокойно объяснить ситуацию', target: 'день2_разговор_спокойный', rep: 10 },
            { text: '⚡ Сразу перейти к угрозам', target: 'день2_разговор_угрозы' },
            { text: '🎭 Попытаться обмануть', target: 'день2_обман', rep: 15 }
        ]
    },
    'день2_встреча_костяна_громко': {
        text: () => `👊 Ты громко стучишь в дверь, показывая серьезность намерений.\n\nЧерез несколько секунд слышишь быстрые шаги. Дверь резко открывается.\n\n👨 *Костян:* 'Ты чё, обалдел? Кто такой и нахуя ломишься?'\nЕго взгляд оценивающий, но в глазах видна настороженность.`,
        choices: () => [
            { text: '🗣️ "От Ани. По делу"', target: 'день2_разговор_спокойный', rep: 10 },
            { text: '⚡ "Деньги где, бля?"', target: 'день2_разговор_угрозы' },
            { text: '🎭 Попытаться обмануть', target: 'день2_обман', rep: 15 }
        ]
    },
    'день2_разговор_спокойный': {
        text: () => `👨 *Костян:* 'А... от Ани. Понимаю.'\nОн открывает дверь полностью. Видно, что парень не глупый.\n\n👨 *Костян:* 'Знаешь что, я как раз собирался ей отдать. Деньги сложные были, но сейчас все нормально.'\nОн возвращается с пачкой денег.\n👨 *Костян:* 'Держи. И передай Ане, что извини за задержку. Ты, кстати, адекватный пацан. Может, как-нибудь пересечемся.'\n\nТы забираешь деньги. Задание выполнено без проблем!`,
        choices: () => [{ text: '🏪 Вернуться к Ане', target: 'день2_успех' }]
    },
    'день2_разговор_угрозы': {
        text: () => `👨 *Костян:* 'О, угрозы? Серьезно?'\nОн усмехается и распахивает дверь. Видно, что он не испугался.\n\n👨 *Костян:* 'Слушай, пацан, я таких как ты видал. Не пугаешь. Но раз уж пришел...'\nОн делает шаг вперед. Ситуация накаляется.\n👨 *Костян:* 'Можешь передать Ане, что деньги будут. Но не потому что ты тут угрожаешь, а потому что я человек слова.'`,
        choices: () => [
            { text: '😐 Отступить и принять его условия', target: 'день2_отступление', rep: -5 },
            { text: '🥊 Начать драку', target: 'день2_драка' }
        ]
    },
    'день2_обман': {
        text: () => `🎭 Ты говоришь с хитрой улыбкой:\n- Слушай, Костян, я не от Ани. Есть предложение по-крупному. Деньги не её, а мои. Давай договоримся?\n\n👨 *Костян:* 'Интересно... Заходи, рассказывай.'\nОн пропускает тебя в квартиру. Внутри чисто, но чувствуется напряжение.`,
        choices: () => [
            { text: '💰 "Давай 50/50 от долга Ани"', target: 'день2_успех', rep: 20 },
            { text: '🎯 "Отдай всё, и мы в расчете"', target: 'день2_провал', rep: -10, health: -30 }
        ]
    },
    // === START: COMBAT_SYSTEM_LOGIC ===
    'день2_драка': {
        text: (name: string, user: User) => {
            // Рассчитываем статы экипировки
            const inv = JSON.parse(user.inventory);
            const equipped = inv.filter((i: any) => i.isEquipped);
            const agility = equipped.reduce((acc: number, i: any) => acc + (getItemInfo(i.itemId)?.stats?.agility || 0), 0);
            const armor = equipped.reduce((acc: number, i: any) => acc + (getItemInfo(i.itemId)?.stats?.armor || 0), 0);
            
            return `🥊 *Бой с Костяном*\n\n` +
                   `Костян высок и силен. У него преимущество в размахе рук.\n` +
                   `Твои бонусы: Ловкость ${agility}, Броня ${armor}\n\n` +
                   `Выбери тактику:`;
        },
        choices: () => [
            { text: '🏃‍♂️ Разорвать дистанцию (требует ловкости)', target: 'день2_fight_dodge', rep: 0, health: 0 },
            { text: '🛡️ Глухая защита (зависит от брони)', target: 'день2_fight_defend', rep: 0, health: -5 },
            { text: '💥 Контратака (рискованно)', target: 'день2_fight_attack', rep: 0, health: -10 }
        ]
    },

    // Логика боя (упрощенная модель)
    'день2_fight_dodge': {
        text: (name: string, user: User) => {
            const inv = JSON.parse(user.inventory);
            const agility = inv.filter((i: any) => i.isEquipped).reduce((acc: number, i: any) => acc + (getItemInfo(i.itemId)?.stats?.agility || 0), 0);
            
            const success = (agility > 5) || (Math.random() > 0.5);
            return success ? "✅ Ты ловко ушел с линии атаки! Костян промахнулся." : "❌ Костян зацепил тебя вскользь.";
        },
        choices: () => [{ text: '👊 Ударить в ответ', target: 'день2_успех_драка' }]
    },
    // === END: COMBAT_SYSTEM_LOGIC ===
    'день2_отступление': {
        text: () => `👨 *Костян:* 'Вот и умница. Завтра деньги будут у Ани. Можешь идти.'\n\nТы отступаешь. Задание выполнено, но достоинство немного пострадало.`,
        choices: () => [{ text: '🏪 Вернуться к Ане', target: 'день2_успех' }]
    },
    'день2_успех_драка': {
        text: () => `💵 Ты забираешь причитающиеся деньги и уходишь. Сила и умение постоять за себя повысили твою репутацию в районе.`,
        choices: () => [{ text: '🏪 Вернуться к Ане', target: 'день2_успех' }]
    },
    'день2_жадность': {
        text: () => `💰 Ты забираешь не только долг Ани, но и дополнительные деньги 'за беспокойство'. Костян смотрит на тебя с ненавистью, но молчит.\n\nЗадание выполнено, но жадность может иметь последствия...`,
        choices: () => [{ text: '🏪 Вернуться к Ане', target: 'день2_успех' }]
    },

    // --- КОНЦОВКИ ДНЯ 2 ---
    'день2_успех': {
        text: (name: string, user: User) => `🎉 *День 2 успешно завершен!*\n\n**Итоги дня:**\n🏆 Репутация: ${user.reputation}\n❤️ Здоровье: ${user.health}\n\nТы успешно выполнил задание Ани и зарекомендовал себя как надежный человек!\nДень 3 будет доступен через 2 часа!`,
        choices: () => [{ text: '📱 В меню', target: 'menu' }],
        onEnter: async (userId: bigint) => {
            await prisma.user.update({ where: { id: userId }, data: { day2Completed: true, day2CompletedAt: new Date(), scene: 'ожидание_дня_3' } });
        }
    },
    'день2_провал': {
        text: (name: string, user: User) => `💥 *Костян:* 'Ты думаешь, я лох? Пошёл нахуй!'\nОн резко бьет тебя кулаком в живот. Ты падаешь, теряя сознание.\n\nПриходишь в себя на улице. Денег нет, здоровье пострадало.\n\n**Итоги дня:**\n🏆 Репутация: ${user.reputation}\n❤️ Здоровье: ${user.health}\n\nДень завершен неудачно. День 3 будет доступен через 2 часа!`,
        choices: () => [{ text: '📱 В меню', target: 'menu' }],
        onEnter: async (userId: bigint) => {
            await prisma.user.update({ where: { id: userId }, data: { day2Completed: true, day2CompletedAt: new Date(), scene: 'ожидание_дня_3' } });
        }
    },
    'день2_отказ': {
        text: (name: string, user: User) => `👱‍♀️ *Аня:* 'Ясно... Ну что ж, каждый сам выбирает свой путь. Можешь идти. В следующий раз подумай, прежде чем отказываться.'\n\nТы выходишь из магазина. Чувствуется, что доверие Ани потеряно.\n\n**Итоги дня:**\n🏆 Репутация: ${user.reputation}\n❤️ Здоровье: ${user.health}\n\nДень 3 будет доступен через 2 часа!`,
        choices: () => [{ text: '📱 В меню', target: 'menu' }],
        onEnter: async (userId: bigint) => {
            await prisma.user.update({ where: { id: userId }, data: { day2Completed: true, day2CompletedAt: new Date(), scene: 'ожидание_дня_3' } });
        }
    },
    'день2_дом': {
        text: (name: string, user: User) => `🏠 *Дома*\n\nТы решаешь остаться дома. Проспав до обеда, ты чувствуешь себя значительно лучше. Здоровье восстановлено, но возможность заработать упущена.\n\n**Итоги дня:**\n🏆 Репутация: ${user.reputation}\n❤️ Здоровье: ${user.health}\n\nДень 3 будет доступен через 2 часа!`,
        choices: () => [{ text: '📱 В меню', target: 'menu' }],
        onEnter: async (userId: bigint) => {
            await prisma.user.update({ where: { id: userId }, data: { day2Completed: true, day2CompletedAt: new Date(), scene: 'ожидание_дня_3' } });
        }
    },

    // --- ДЕНЬ 3 (ЗАГЛУШКА) ---
    'ожидание_дня_3': {
        text: (name: string, user: User) => {
            if (!user.day2CompletedAt) return '⏳ Ошибка времени...';
            const diffMs = Date.now() - user.day2CompletedAt.getTime();
            const twoHours = 2 * 60 * 60 * 1000;
            
            if (diffMs >= twoHours) {
                return `🔥 *День 3*\n\nСюжет дня 3 в разработке! Скоро здесь будет продолжение приключений!`;
            }
            const left = twoHours - diffMs;
            const hours = Math.floor(left / (1000 * 60 * 60));
            const mins = Math.floor((left % (1000 * 60 * 60)) / (1000 * 60));
            return `⏰ *День 3 еще не доступен!*\n\nПриходи через: ${hours} ч. ${mins} мин.`;
        },
        choices: (user: User) => {
            if (!user.day2CompletedAt) return [{ text: '📱 В меню', target: 'menu' }];
            const diffMs = Date.now() - user.day2CompletedAt.getTime();
            if (diffMs >= (2 * 60 * 60 * 1000)) {
                return [{ text: '📱 В меню', target: 'menu' }];
            }
            return [{ text: '🔄 Обновить таймер', target: 'ожидание_дня_3' }, { text: '📱 В меню', target: 'menu' }];
        }
    }
};

// --- ОБРАБОТЧИК КНОПКИ "НАЧАТЬ/ПРОДОЛЖИТЬ" ---
gameHandler.callbackQuery('continue_game', async (ctx) => {
    const userId = BigInt(ctx.from.id);
    let user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) return;

    if (!SCENES[user.scene]) {
        await prisma.user.update({ where: { id: userId }, data: { scene: 'начало' } });
        user.scene = 'начало';
    }

    const scene = SCENES[user.scene];
    if (!scene) return ctx.answerCallbackQuery('❌ Ошибка системы. Напишите админу.');

    const keyboard = new InlineKeyboard();
    const choices = scene.choices(user);
    for (const choice of choices) {
        keyboard.text(choice.text, `transition_${choice.target}_${choice.rep || 0}_${choice.health || 0}`).row();
    }

    await ctx.editMessageText(scene.text(user.name || 'Игрок', user), { reply_markup: keyboard, parse_mode: 'Markdown' })
        .catch(e => {
            if (e.description && e.description.includes('is not modified')) return ctx.answerCallbackQuery('⏳ Данные еще не обновились.');
            throw e;
        });
});

// --- ОБРАБОТЧИК ПЕРЕХОДОВ ---
gameHandler.callbackQuery(/^transition_(.+)_(.+)_(.+)$/, async (ctx) => {
    const match = ctx.match as RegExpMatchArray;
    const targetScene = match[1];
    const repStr = match[2];
    const healthStr = match[3];
    const userId = BigInt(ctx.from.id);
    
    if (targetScene === 'menu') {
        const user = await prisma.user.findUnique({ where: { id: userId } });
        if (user) {
            const menu = await getMainMenu(user);
            await ctx.editMessageText(menu.text, { reply_markup: menu.keyboard, parse_mode: 'Markdown' })
                .catch(e => {
                    if (e.description && e.description.includes('is not modified')) return ctx.answerCallbackQuery('⏳ Меню актуально.');
                    throw e;
                });
        }
        return;
    }
    
    const rep = parseInt(repStr);
    const healthDelta = parseInt(healthStr);
    
    if (rep !== 0 || healthDelta !== 0) {
        await prisma.user.update({
            where: { id: userId },
            data: { reputation: { increment: rep }, health: { increment: healthDelta } }
        });
    }

    await prisma.user.update({ where: { id: userId }, data: { scene: targetScene } });
    let user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) return;

    const scene = SCENES[targetScene];
    if (!scene) return ctx.answerCallbackQuery('❌ Сцена не найдена');
    
    if (scene.onEnter) {
        await scene.onEnter(userId);
        user = await prisma.user.findUnique({ where: { id: userId } }) || user;
    }
    
    const keyboard = new InlineKeyboard();
    const choices = scene.choices(user);
    
    for (const choice of choices) {
        keyboard.text(choice.text, `transition_${choice.target}_${choice.rep || 0}_${choice.health || 0}`).row();
    }
    
    await ctx.editMessageText(scene.text(user.name || 'Игрок', user), { reply_markup: keyboard, parse_mode: 'Markdown' })
        .catch(e => {
            if (e.description && e.description.includes('is not modified')) return ctx.answerCallbackQuery('⏳ Время еще не вышло.');
            throw e;
        });
});

// === START: INVENTORY_MODULE ===
// --- ИНВЕНТАРЬ И ЭКИПИРОВКА ---
gameHandler.callbackQuery('inventory_menu', async (ctx) => {
    const user = await prisma.user.findUnique({ where: { id: BigInt(ctx.from.id) } });
    if (!user) return;

    const inventory: any[] = JSON.parse(user.inventory);
    
    if (inventory.length === 0) {
        return ctx.editMessageText("📦 *Твой инвентарь пуст*\nЗагляни в бутик или ларек!", {
            parse_mode: 'Markdown',
            reply_markup: new InlineKeyboard().text('🔙 Назад', 'scene_menu')
        });
    }

    let text = "📦 *Твой инвентарь:*\n\nВыбери предмет для взаимодействия:\n";
    const keyboard = new InlineKeyboard();
    
    for (const item of inventory) {
        const info = getItemInfo(item.itemId);
        if (!info) continue;

        const equipMark = item.isEquipped ? "✅ " : "";
        const btnText = `${equipMark}${info.emoji} ${info.name}`;
        
        // Если это NFT, показываем серийник, если расходник - просто название
        const displayName = item.type === 'consumable' ? btnText : `${btnText} #${item.serialNumber}`;
        
        keyboard.text(displayName, `inv_view_${item.instanceId}`).row();
    }
    
    keyboard.text('🔙 Назад в меню', 'scene_menu');
    
    await ctx.editMessageText(text, { parse_mode: 'Markdown', reply_markup: keyboard });
});

// --- ПРОСМОТР ПРЕДМЕТА В ИНВЕНТАРЕ ---
gameHandler.callbackQuery(/^inv_view_(.+)$/, async (ctx) => {
    const instanceId = ctx.match[1];
    const user = await prisma.user.findUnique({ where: { id: BigInt(ctx.from.id) } });
    if (!user) return;

    const inventory: any[] = JSON.parse(user.inventory);
    const item = inventory.find((i: any) => i.instanceId === instanceId);
    
    if (!item) return ctx.answerCallbackQuery('❌ Предмет не найден!');

    const info = getItemInfo(item.itemId);
    if (!info) return ctx.answerCallbackQuery('❌ Ошибка предмета');

    const keyboard = new InlineKeyboard();

    let text = `${info.emoji} *${info.name}*\n\n${info.description}\n\n`;

    if (item.type === 'consumable') {
        text += `❤️ *Восстанавливает:* ${info.heal} HP\n`;
        keyboard.text('🍔 Использовать', `inv_use_${instanceId}`).row();
    } else {
        const dateStr = new Date(item.mintDate).toLocaleDateString('ru-RU');
        text += `💎 *Редкость:* ${info.rarity}\n`;
        if (info.stats) {
            const ag = info.stats.agility;
            const ar = info.stats.armor;
            text += `📊 *Статы:* Ловкость: ${ag > 0 ? '+'+ag : ag} | Защита: +${ar}\n`;
        }
        text += `📅 *Минт:* ${dateStr}\n`;
        text += `🔑 *ID:* \`${item.instanceId.split('-')[0]}...\`\n\n`;

        if (item.isEquipped) {
            text += `✅ *Предмет сейчас надет*\n`;
            keyboard.text('👕 Снять', `inv_unequip_${instanceId}`).row();
        } else {
            keyboard.text('👕 Надеть', `inv_equip_${instanceId}`).row();
        }
    }

    keyboard.text('🔙 В инвентарь', 'inventory_menu');

    await ctx.editMessageText(text, { parse_mode: 'Markdown', reply_markup: keyboard });
});

// --- ИСПОЛЬЗОВАТЬ РАСХОДНИК ---
gameHandler.callbackQuery(/^inv_use_(.+)$/, async (ctx) => {
    const instanceId = ctx.match[1];
    const userId = BigInt(ctx.from.id);
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) return;

    const inventory: any[] = JSON.parse(user.inventory);
    const itemIndex = inventory.findIndex((i: any) => i.instanceId === instanceId);
    
    if (itemIndex === -1) return ctx.answerCallbackQuery('❌ Предмет не найден!');

    const item = inventory[itemIndex];
    const info = getItemInfo(item.itemId);
    
    if (!info || item.type !== 'consumable') return ctx.answerCallbackQuery('❌ Это нельзя использовать!');

    // Логика лечения (максимум 100 HP)
    const newHealth = Math.min(100, user.health + info.heal);
    const healedFor = newHealth - user.health;

    // Удаляем предмет (съели)
    inventory.splice(itemIndex, 1);

    await prisma.user.update({
        where: { id: userId },
        data: { health: newHealth, inventory: JSON.stringify(inventory) }
    });

    const keyboard = new InlineKeyboard().text('🔙 В инвентарь', 'inventory_menu');
    await ctx.editMessageText(
        `✅ Ты использовал ${info.emoji} *${info.name}*!\n\n❤️ Восстановлено: ${healedFor} HP\nТекущее здоровье: ${newHealth} HP`,
        { parse_mode: 'Markdown', reply_markup: keyboard }
    );
});

// --- НАДЕТЬ / СНЯТЬ ЭКИПИРОВКУ ---
gameHandler.callbackQuery(/^inv_(equip|unequip)_(.+)$/, async (ctx) => {
    const action = ctx.match[1];
    const instanceId = ctx.match[2];
    const userId = BigInt(ctx.from.id);
    
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) return;

    const inventory: any[] = JSON.parse(user.inventory);
    const item = inventory.find((i: any) => i.instanceId === instanceId);
    
    if (!item) return ctx.answerCallbackQuery('❌ Предмет не найден!');

    // Меняем статус
    item.isEquipped = (action === 'equip');

    await prisma.user.update({
        where: { id: userId },
        data: { inventory: JSON.stringify(inventory) }
    });

    await ctx.answerCallbackQuery(action === 'equip' ? '✅ Предмет надет!' : '👕 Предмет снят!');
    
    const keyboard = new InlineKeyboard().text('🔙 В инвентарь', 'inventory_menu');
    const msgText = action === 'equip' 
        ? `✅ Ты надел предмет. Теперь его статы будут помогать тебе в боях!` 
        : `👕 Предмет убран в рюкзак.`;

    await ctx.editMessageText(msgText, { parse_mode: 'Markdown', reply_markup: keyboard });
});
// === END: INVENTORY_MODULE ===