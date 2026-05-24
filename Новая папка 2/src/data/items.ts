// === START: ITEMS_DATA ===
// --- ОГРАНИЧЕННАЯ NFT КОЛЛЕКЦИЯ ---
export const LIMITED_COLLECTION: Record<string, any> = {
    premium_fashion_v1: {
        name: "Premium Fashion v1",
        total_supply: 100,
        sold: 0,
        items: {
            armani_glasses: {
                name: "Очки Armani", price: 0.3, supply: 20, sold: 0,
                emoji: "🕶️", description: "Элегантные очки от Armani - статус и стиль",
                collection: "Premium Fashion v1", limited_info: "Ограниченный выпуск: 20/20", rarity: "Эпический 🟣",
                stats: { agility: 5, armor: 0 } // Дает бонус к уворотам в бою
            },
            burberry_coat: {
                name: "Пальто Burberry", price: 0.45, supply: 15, sold: 0,
                emoji: "🧥", description: "Классическое пальто с знаменитым узором",
                collection: "Premium Fashion v1", limited_info: "Ограниченный выпуск: 15/15", rarity: "Легендарный 🟡",
                stats: { agility: -2, armor: 15 } // Дает броню, снижая урон
            },
            nike_jordan: {
                name: "Кроссовки Nike Jordan", price: 0.25, supply: 30, sold: 0,
                emoji: "👟", description: "Легендарные кроссовки для настоящих ценителей",
                collection: "Premium Fashion v1", limited_info: "Ограниченный выпуск: 30/30", rarity: "Редкий 🔵",
                stats: { agility: 15, armor: 0 } // Сильный бонус к уворотам
            },
            gucci_bag: {
                name: "Сумка Gucci", price: 0.4, supply: 10, sold: 0,
                emoji: "👜", description: "Роскошная сумка с фирменным логотипом",
                collection: "Premium Fashion v1", limited_info: "Ограниченный выпуск: 10/10", rarity: "Мифический 🔴",
                stats: { agility: 0, armor: 0 }
            },
            supreme_hoodie: {
                name: "Худи Supreme", price: 0.2, supply: 15, sold: 0,
                emoji: "👕", description: "Культовый бренд уличной моды",
                collection: "Premium Fashion v1", limited_info: "Ограниченный выпуск: 15/15", rarity: "Эпический 🟣",
                stats: { agility: 2, armor: 2 }
            },
            rolex_watch: {
                name: "Часы Rolex", price: 0.5, supply: 10, sold: 0,
                emoji: "⌚️", description: "Статусные часы для успешных людей",
                collection: "Premium Fashion v1", limited_info: "Ограниченный выпуск: 10/10", rarity: "Мифический 🔴",
                stats: { agility: 0, armor: 5 }
            }
        }
    }
};

// --- РАСХОДНИКИ (ДЛЯ ЛАРЬКА) ---
export const CONSUMABLES: Record<string, any> = {
    "energy_drink": {
        name: "Энергетик 'Adrenaline'", price: 0.02,
        emoji: "🥫", description: "Быстрый заряд бодрости.",
        type: "consumable", heal: 15, rarity: "Обычный ⚪"
    },
    "shawarma": {
        name: "Шаурма 'У Ашота'", price: 0.05,
        emoji: "🌯", description: "Жирная, сочная, восстанавливает силы.",
        type: "consumable", heal: 35, rarity: "Необычный 🟢"
    },
    "medkit": {
        name: "Уличная аптечка", price: 0.1,
        emoji: "🩹", description: "Бинты, перекись, обезболивающее.",
        type: "consumable", heal: 60, rarity: "Редкий 🔵"
    }
};

// --- УНИВЕРСАЛЬНЫЙ ПОИСК ПРЕДМЕТА ---
export function getItemInfo(itemId: string) {
    // 1. Ищем в NFT коллекции
    for (const collection of Object.values(LIMITED_COLLECTION)) {
        if (collection.items[itemId]) {
            return { ...collection.items[itemId], type: "nft" };
        }
    }
    // 2. Ищем в расходниках
    if (CONSUMABLES[itemId]) {
        return CONSUMABLES[itemId];
    }
    return null;
}
// === END: ITEMS_DATA ===