// === START: AI_SERVICE ===
export async function generateNextEvent(playerContext: any) {
    const step = playerContext.step || 1;
    const scenario = playerContext.scenario || "Неизвестный сюжет";
    const playerName = playerContext.player_name || "Братик";
    const fixedNpcName = playerContext.fixed_npc_name;

    // Теперь ИИ не придумывает имена сам, он берет строго то, что дал наш код
    const npcInstruction = `ИМЯ NPC: СТРОГО "${fixedNpcName}". Чередуй это имя с подходящими местоимениями. Других персонажей не вводить!`;

    const memoryInstruction = playerContext.previous_story 
        ? `ПРЕДЫДУЩИЙ ТЕКСТ: "${playerContext.previous_story}"\nДЕЙСТВИЕ ИГРОКА: "${playerContext.last_player_action}"\n` 
        : `ДЕЙСТВИЕ ИГРОКА: "${playerContext.last_player_action}"\n`;

    // ЖЕСТКИЙ КОНТРОЛЬ ЛУТА ОТ НАШЕГО СЕРВЕРА
    const lootInstruction = playerContext.needs_loot
        ? `СТРОГО СЮЖЕТНЫЙ ЛУТ: В этом эпизоде игрок ОБЯЗАН найти предмет. Заполни "reward_item" (name, rarity, collection, description) в соответствии с сюжетом.`
        : `ЛУТ ЗАПРЕЩЕН: В этом эпизоде игрок НИЧЕГО НЕ НАХОДИТ. Поле "reward_item" СТРОГО должно быть null!`;

    let arcInstruction = "";
    if (step === 1) arcInstruction = `ШАГ 1 (Начало): Введи игрока в ситуацию. Тема: "${scenario}". Четко обозначь роли (кто такой NPC).`;
    else if (step === 2) arcInstruction = "ШАГ 2 (Интрига): Появляется проблема. NPC реагирует на действие игрока.";
    else if (step === 3) arcInstruction = "ШАГ 3 (Решение): Игрок сделал выбор. Опиши серьезное последствие.";
    else if (step === 4) arcInstruction = "ШАГ 4 (Ситуация): Кульминация. Ставки на максимуме.";
    else if (step === 5) arcInstruction = "ШАГ 5 (Развязка): ПОЛНЫЙ ФИНАЛ КОНФЛИКТА. Ситуация разрешается на 100%.";
    else if (step === 6) arcInstruction = "ШАГ 6 (Итог): СУХОЙ СИСТЕМНЫЙ ФИНАЛ. Напиши ОЧЕНЬ КОРОТКО: 'Дело сделано. Ты пошел домой.' Запрещены мысли о будущем. Поставь глухую точку. В options ТОЛЬКО: 'Вернуться домой'.";

    const systemPrompt = `Ты — Мастер Игры текстовой RPG «Hood City».
Сеттинг: Спальные районы СНГ.
ТОН: Жесткий, сухой реализм.

ГЛАВНАЯ ТЕМА СЮЖЕТА: "${scenario}"
ИМЯ ИГРОКА: ${playerName}
${npcInstruction}

${memoryInstruction}
ТВОЯ ЗАДАЧА НА ЭТОТ ШАГ: ${arcInstruction}

КРИТИЧЕСКИЕ ПРАВИЛА:
1. ЧЕТКИЕ РОЛИ: Игрок — герой. NPC — тот, с кем конфликт.
2. ГЛУХОЙ ФИНАЛ (ШАГ 6): Запрещено оставлять открытые концовки! 
3. ЭКОНОМИКА БЕЗ ДЕНЕГ: ЗАПРЕЩЕНО выдавать наличку!
4. ${lootInstruction}
5. КОРОТКИЕ КНОПКИ: МАКСИМУМ 1-4 СЛОВА!

Отвечай СТРОГО в JSON:
{
  "npc_name": "Имя NPC",
  "story_text": "Динамичный текст.",
  "options": [
    { "text": "Сленг (до 4 слов)", "rep_change": 5, "health_change": 0 }
  ],
  "reward_item": null
}`;

    const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: {
            "Authorization": `Bearer ${process.env.GROQ_API_KEY}`,
            "Content-Type": "application/json"
        },
        body: JSON.stringify({
            model: "llama-3.3-70b-versatile",
            messages: [
                { role: "system", content: systemPrompt },
                { role: "user", content: JSON.stringify({ request: "Генерируй следующий шаг" }) }
            ],
            response_format: { type: "json_object" },
            temperature: 0.5
        })
    });

    if (!response.ok) throw new Error("Не удалось получить ответ от ИИ");
    const data = await response.json();
    return JSON.parse(data.choices[0].message.content);
}
// === END: AI_SERVICE ===