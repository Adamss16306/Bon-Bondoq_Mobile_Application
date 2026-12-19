import { useEffect } from "react";
import { router } from "expo-router";
import {
  subscribeOfferTap,
  cancelOffers,
  registerIfPermitted,
} from "./promotions";
import { useStore } from "../state/store";
export function NotificationBridge() {
  const { user, state } = useStore();
  const id = user?.id;
  useEffect(() => {
    if (id && state.promotions.optedIn)
      void registerIfPermitted().catch(() => {});
  }, [id, state.promotions.optedIn]);
  useEffect(() => {
    void cancelOffers();
    return subscribeOfferTap((offerId) =>
      router.navigate({ pathname: "/offers", params: { offerId } }),
    );
  }, []);
  return null;
}
