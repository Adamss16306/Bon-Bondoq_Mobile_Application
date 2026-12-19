import React, { useEffect, useRef, useState } from "react";
import { View, Linking } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { useStore } from "../state/store";
import { api, ApiError } from "../services/api";
import { errorKey } from "../i18n";
import {
  requestOfferPermission,
  registerDevice,
  cancelOffers,
  supported,
} from "../notifications/promotions";
import { offerText } from "../data/offer";
import { productById } from "../data/catalog";
import { useShopping } from "../navigation/useShopping";
import { Button, Card, Txt } from "../components/ui";
import { ProductCard } from "../components/ProductCard";
export function OffersScreen() {
  const { state, update, t, refresh } = useStore();
  const actions = useShopping();
  const { offerId } = useLocalSearchParams<{ offerId: string }>();
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const lock = useRef(false);
  useEffect(() => {
    void refresh().catch(() => setError("offline"));
  }, [refresh]);
  useEffect(() => {
    if (
      offerId &&
      state.offers?.some((o) => o.id === offerId) &&
      state.activeOffer?.id !== offerId
    )
      update((s) => ({
        ...s,
        activeOffer: s.offers!.find((o) => o.id === offerId)!,
      }));
  }, [offerId, state.offers, state.activeOffer?.id, update]);
  async function consent(enabled: boolean) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      if (enabled) {
        if (!supported) throw new ApiError("notificationNative");
        if (!(await requestOfferPermission()))
          throw new ApiError("notificationDenied");
        await api("/consent", { enabled: true });
        await registerDevice();
      } else {
        await api("/consent", { enabled: false });
        await cancelOffers();
      }
      await refresh();
    } catch (e) {
      setError(
        e instanceof ApiError
          ? e.code
          : e instanceof Error
            ? e.message
            : "tryAgain",
      );
      await refresh().catch(() => {});
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const offers = state.offers ?? [];
  return (
    <View style={{ gap: 18 }}>
      <Card>
        <Txt title>{t("offersConsent")}</Txt>
        <Txt>{t("remoteConsent")}</Txt>
        {!supported && <Txt>{t("notificationNative")}</Txt>}
        <Button
          label={t(state.promotions.optedIn ? "disableOffers" : "enableOffers")}
          disabled={busy}
          onPress={() => void consent(!state.promotions.optedIn)}
        />
        {state.promotions.optedIn && <Txt>{t("offersEnabled")}</Txt>}
        {!!error && <Txt tone="error">{t(errorKey(error))}</Txt>}
        {error === "notificationDenied" && (
          <Button
            label={t("openSettings")}
            onPress={() => void Linking.openSettings()}
          />
        )}
      </Card>
      {!offers.length && <Txt>{t("noOffers")}</Txt>}
      {offers.map((o) => (
        <Card key={o.id}>
          <Txt title>{o.title[state.language]}</Txt>
          <Txt>{offerText(state.language, o)}</Txt>
          <Txt>
            {t("expiry")}:{" "}
            {new Date(o.expiresAt).toLocaleString(state.language)}
          </Txt>
          <Txt>
            {t(
              state.orders.some((order) => order.offerId === o.id)
                ? "offerUsed"
                : Date.parse(o.expiresAt) <= now
                  ? "offerExpired"
                  : "offerActive",
            )}
          </Txt>
          <Button
            label={t("useOffer")}
            disabled={
              Date.parse(o.expiresAt) <= now ||
              state.orders.some((order) => order.offerId === o.id)
            }
            onPress={() => {
              update((s) => ({ ...s, activeOffer: o }));
              actions.open(productById(o.productId)!);
            }}
          />
          <ProductCard product={productById(o.productId)!} {...actions} />
        </Card>
      ))}
    </View>
  );
}
