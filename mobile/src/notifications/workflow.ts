import { AppState, Language } from "../types";
import { MessageKey } from "../i18n";
export interface PromotionPort {
  permission: () => Promise<boolean>;
  schedule: (language: Language) => Promise<void>;
  cancel: () => Promise<void>;
}
export interface PromotionStore {
  read: () => AppState;
  commit: (fn: (s: AppState) => AppState) => Promise<boolean>;
}
export async function enablePromotion(
  store: PromotionStore,
  port: PromotionPort,
): Promise<MessageKey> {
  if (store.read().promotions.demoScheduled) return "offerScheduled";
  try {
    if (!(await port.permission())) return "notificationDenied";
    if (
      !(await store.commit((s) => ({
        ...s,
        promotions: { ...s.promotions, optedIn: true, demoScheduled: true },
      })))
    )
      return "storageError";
    try {
      await port.schedule(store.read().language);
      return "offerScheduled";
    } catch {
      await store.commit((s) => ({
        ...s,
        promotions: { ...s.promotions, demoScheduled: false },
      }));
      return "notificationFailed";
    }
  } catch {
    return "notificationFailed";
  }
}
export async function disablePromotion(
  store: PromotionStore,
  port: PromotionPort,
): Promise<MessageKey> {
  try {
    await port.cancel();
    return (await store.commit((s) => ({
      ...s,
      promotions: { ...s.promotions, optedIn: false, demoScheduled: false },
    })))
      ? "offersDisabled"
      : "storageError";
  } catch {
    return "notificationFailed";
  }
}
