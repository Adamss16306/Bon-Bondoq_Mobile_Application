// Shared by confirmed app orders and already-paid store receipts.
export const earnedPoints = (eligibleCents:number) => Math.floor(eligibleCents / 100);
