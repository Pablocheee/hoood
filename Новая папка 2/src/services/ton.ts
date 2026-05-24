import * as crypto from 'crypto';

// [SETTINGS]
export const CONFIG = {
    // ВАШ ТОН КОШЕЛЕК
    WALLET_ADDRESS: process.env.TON_WALLET || "UQAVTMHfwYcMn7ttJNXiJVaoA-jjRTeJHc2sjpkAVzc84oSY",
    TONCENTER_API: "https://toncenter.com/api/v2/getTransactions"
};

export function generateSecureComment(userId: bigint, targetId: string): string {
    const timestamp = Math.floor(Date.now() / 1000);
    const baseString = `${userId}_${targetId}_${timestamp}`;
    const hash = crypto.createHash('md5').update(`${baseString}_${CONFIG.WALLET_ADDRESS}`).digest('hex').substring(0, 8);
    return `${baseString}_${hash}`;
}

export function verifyTransactionComment(comment: string, userId: bigint, targetId: string): boolean {
    try {
        const parts = comment.split('_');
        if (parts.length < 4) return false;
        
        if (parts[0] !== userId.toString()) return false;
        if (parts[1] !== targetId) return false;
        
        const timestamp = parseInt(parts[parts.length - 2]);
        const hash = parts[parts.length - 1];
        
        const now = Math.floor(Date.now() / 1000);
        if (now - timestamp > 3600) return false; // Транзакция не старше 1 часа
        
        const baseString = parts.slice(0, -1).join('_');
        const expectedHash = crypto.createHash('md5').update(`${baseString}_${CONFIG.WALLET_ADDRESS}`).digest('hex').substring(0, 8);
        
        return hash === expectedHash;
    } catch (e) {
        return false;
    }
}

export async function checkTonPayment(userId: bigint, targetId: string, expectedAmountTon: number): Promise<boolean> {
    try {
        const url = `${CONFIG.TONCENTER_API}?address=${CONFIG.WALLET_ADDRESS}&limit=20`;
        const response = await fetch(url);
        if (!response.ok) return false;
        
        const data = await response.json();
        const transactions = data.result || [];
        
        for (const tx of transactions) {
            const inMsg = tx.in_msg || {};
            const txComment = inMsg.message || '';
            const txValue = Number(inMsg.value || 0);
            const txTime = Number(tx.utime || 0);
            
            const txAmountTon = txValue / 1e9;
            const isRecent = (Math.floor(Date.now() / 1000) - txTime) < 3600;
            
            // Проверка подписи, суммы и актуальности времени
            if (verifyTransactionComment(txComment, userId, targetId) && Math.abs(txAmountTon - expectedAmountTon) < 0.001 && isRecent) {
                return true;
            }
        }
        return false;
    } catch (e) {
        console.error("[TON ERROR]", e);
        return false;
    }
}