import { router } from "expo-router";
import React, { useRef, useState, useEffect, useCallback } from "react";
import { ActivityIndicator, View } from "react-native";
import { branches, productById } from "../data/catalog";
import {
  availability,
  checkoutIssues,
  lineKey,
  reviewCart,
  totals,
  unitPrice,
} from "../domain";
import { api, ApiError } from "../services/api";
import { weatherDecision, WeatherReason, Weather } from "../weather/decision";
import { describeOptions, euro, errorKey } from "../i18n";
import { CardForm, CardFormHandle } from "../components/CardForm";
import { demoOffer, offerEligible } from "../data/offer";
import { Receipt } from "./HistoryScreen";
import { Checkout, fulfilmentFees } from "../types";
import { useStore } from "../state/store";
import { Button, Card, Choice, Row, Txt } from "../components/ui";
export function OrderSummary() {
  const { state, t } = useStore();
  const order = state.orders.at(-1);
  return order ? (
    <View style={{ gap: 12 }}>
      <Txt title>{t("confirmed")}</Txt>
      <Receipt order={order} />
    </View>
  ) : null;
}
export function CheckoutScreen({ browse }: { browse: () => void }) {
  const { state, update, purchase, saving, current, notify, t } = useStore();
  const [checkout, setCheckout] = useState<Checkout>({
    mode: "pickup",
    payment: "",
    dropoff: "",
  });
  const [weather, setWeather] = useState<WeatherReason | "weatherChecking">(
    "weatherChecking",
  );
  const [reading, setReading] = useState<Weather | null>(null);
  const [weatherChanged, setWeatherChanged] = useState(false);
  const weatherEpoch = useRef(0);
  const checkWeather = useCallback(async () => {
    const epoch = ++weatherEpoch.current;
    const branch = state.branchId;
    let data: Weather | null = null;
    try {
      const result = await api("/weather?branch=" + branch);
      data = result.data;
    } catch {}
    const reason = weatherDecision(data);
    if (epoch === weatherEpoch.current) {
      setWeather(reason);
      setReading(
        reason === "weatherUnavailable" || reason === "weatherStale"
          ? null
          : data,
      );
    }
    return reason;
  }, [state.branchId]);
  // A newly selected area requires a fresh external weather reading.
  useEffect(() => {
    const epochs = weatherEpoch;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setWeather("weatherChecking");
    setReading(null);
    if (state.branchId !== "mitte") return;
    void checkWeather();
    const timer = setInterval(() => void checkWeather(), 30000);
    return () => {
      epochs.current++;
      clearInterval(timer);
    };
  }, [state.branchId, checkWeather]);
  // Reconcile fulfillment with the newly received weather decision.
  useEffect(() => {
    if (
      checkout.mode === "drone" &&
      (state.branchId !== "mitte" || weather !== "weatherGood")
    ) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setCheckout({ mode: "pickup", payment: "", dropoff: "" });
      cardForm.current?.clear();
      setWeatherChanged(true);
    }
  }, [weather, checkout.mode, state.branchId]);
  const [attempted, setAttempted] = useState(false);
  const busy = useRef(false);
  const cardForm = useRef<CardFormHandle>(null);
  const [saveError, setSaveError] = useState(false);
  const amounts = totals(
      state.cart,
      checkout.mode,
      state.coupon,
      offerEligible(state),
    ),
    issues = checkoutIssues(state, checkout);
  const branchName = branches.find((b) => b.id === state.branchId)!.name;
  function select(next: Partial<Checkout>, label: string) {
    if (busy.current) return;
    if (next.mode) {
      setWeatherChanged(false);
      setSaveError(false);
    }
    if (next.mode === "pickup" || next.payment === "paypal")
      cardForm.current?.clear();
    setCheckout((previous) => ({ ...previous, ...next }));
    notify(`${t("selected")}: ${label}`);
  }
  async function confirm() {
    if (busy.current || !current.current.cart.length) return;
    const safeCard =
      checkout.mode !== "pickup" && checkout.payment === "card"
        ? cardForm.current?.validate()
        : undefined;
    if (
      checkout.mode !== "pickup" &&
      checkout.payment === "card" &&
      !safeCard
    ) {
      setAttempted(true);
      return;
    }
    busy.current = true;
    if (issues.length) {
      setAttempted(true);
      notify(t(issues[0]));
      busy.current = false;
      return;
    }
    try {
      if (checkout.mode === "drone") {
        const reason = await checkWeather();
        if (reason !== "weatherGood") {
          setCheckout({ mode: "pickup", payment: "", dropoff: "" });
          setWeatherChanged(true);
          busy.current = false;
          return;
        }
      }
      const order = await purchase(checkout, safeCard);
      if (order && order.mode !== "pickup")
        router.replace({
          pathname: "/tracking/[id]",
          params: { id: order.id },
        });
    } catch (e) {
      const code = e instanceof ApiError ? e.code : "saveOrderFailed";
      if (code.startsWith("weather")) {
        setWeather(code as WeatherReason);
        setReading(null);
        setCheckout({ mode: "pickup", payment: "", dropoff: "" });
        setWeatherChanged(true);
      }
      notify(t(errorKey(code)));
      setSaveError(true);
      busy.current = false;
      return;
    }
    cardForm.current?.clear();
    setSaveError(false);
    notify("");
    setAttempted(false);
    setCheckout({ mode: "pickup", payment: "", dropoff: "" });
    // The state ref is already empty, so a subsequent tap cannot create another order.
    busy.current = false;
  }
  return (
    <View style={{ gap: 18 }}>
      {!state.cart.length ? (
        <Card>
          <Txt>{t("emptyCart")}</Txt>
          <Button label={t("browse")} onPress={browse} />
        </Card>
      ) : (
        <Card>
          <View pointerEvents={saving ? "none" : "auto"} style={{ gap: 12 }}>
            <Txt tone="muted">{t("fulfillmentUnavailable")}</Txt>
            <Txt style={{ fontWeight: "700" }}>
              {t("store")}: {branchName}
            </Txt>
            {state.cart.map((line) => {
              const key = lineKey(line),
                p = productById(line.productId),
                issue = availability(
                  line.productId,
                  state.branchId,
                  line.options,
                );
              return (
                <View key={key} style={{ gap: 8, paddingVertical: 12 }}>
                  <Txt style={{ fontWeight: "700" }}>
                    {line.recipeName ??
                      p?.name[state.language] ??
                      line.productId}
                  </Txt>
                  {line.recipeName && (
                    <Txt tone="muted">{p?.name[state.language]}</Txt>
                  )}
                  <Txt>{describeOptions(line.options, state.language)}</Txt>
                  {line.review && (
                    <Txt tone="error">
                      {t("reviewNeeded")}:{" "}
                      {euro(line.quotedCents, state.language)} →{" "}
                      {euro(
                        unitPrice(line.productId, state.branchId, line.options),
                        state.language,
                      )}
                    </Txt>
                  )}
                  {!!line.rewardPoints && (
                    <Txt>
                      {t("rewardReserved")}: {line.rewardPoints} {t("points")} ·{" "}
                      {t("euroCharge")}:{" "}
                      {euro(line.quotedCents, state.language)}
                    </Txt>
                  )}
                  <Row style={{ justifyContent: "space-between" }}>
                    <Txt>
                      {euro(
                        unitPrice(
                          line.productId,
                          state.branchId,
                          line.options,
                        ) * line.quantity,
                        state.language,
                      )}
                    </Txt>
                    <Row>
                      <Button
                        label="−"
                        accessibilityLabel={`${t("decrease")} · ${p?.name[state.language]}`}
                        secondary
                        onPress={() =>
                          update((s) => {
                            const item = s.cart.find((x) => lineKey(x) === key);
                            if (!item) return s;
                            const q = item.quantity - 1;
                            notify(q ? `${t("quantity")}: ${q}` : t("removed"));
                            return {
                              ...s,
                              cart: s.cart
                                .map((x) =>
                                  lineKey(x) === key
                                    ? { ...x, quantity: q }
                                    : x,
                                )
                                .filter((x) => x.quantity > 0),
                            };
                          })
                        }
                      />
                      <Txt accessibilityLiveRegion="polite">
                        {line.quantity}
                      </Txt>
                      <Button
                        label="+"
                        disabled={!!line.rewardPoints}
                        accessibilityLabel={`${t("increase")} · ${p?.name[state.language]}`}
                        secondary
                        onPress={() =>
                          update((s) => {
                            const item = s.cart.find((x) => lineKey(x) === key);
                            if (!item) return s;
                            notify(`${t("quantity")}: ${item.quantity + 1}`);
                            return {
                              ...s,
                              cart: s.cart.map((x) =>
                                lineKey(x) === key
                                  ? { ...x, quantity: x.quantity + 1 }
                                  : x,
                              ),
                            };
                          })
                        }
                      />
                    </Row>
                  </Row>
                  {issue && <Txt tone="error">{t(issue)}</Txt>}
                  {line.review && <Txt tone="error">{t("reviewNeeded")}</Txt>}
                  <Button
                    secondary
                    label={t("remove")}
                    onPress={() => {
                      update((s) => ({
                        ...s,
                        cart: s.cart.filter((x) => lineKey(x) !== key),
                      }));
                      notify(t("removed"));
                    }}
                  />
                </View>
              );
            })}
            {issues.includes("reviewNeeded") && (
              <Button
                label={t("review")}
                secondary
                onPress={() => {
                  update((s) => ({ ...s, cart: reviewCart(s.cart) }));
                  notify(t("reviewed"));
                }}
              />
            )}
            <Txt title>{t("delivery")}</Txt>
            <Choice
              label={t("pickup")}
              selected={checkout.mode === "pickup"}
              onPress={() =>
                select(
                  { mode: "pickup", dropoff: "", payment: "" },
                  `${t("pickup")} · ${branchName}`,
                )
              }
            />
            <Choice
              label={`${t("standard")} · ${euro(fulfilmentFees.standard, state.language)}`}
              selected={checkout.mode === "standard"}
              onPress={() => select({ mode: "standard" }, t("standard"))}
            />
            <Choice
              label={`${t("drone")} · ${euro(fulfilmentFees.drone, state.language)}`}
              selected={checkout.mode === "drone"}
              disabled={state.branchId !== "mitte" || weather !== "weatherGood"}
              onPress={() => select({ mode: "drone" }, t("drone"))}
            />
            {state.branchId === "mitte" ? (
              <>
                <Txt tone="muted" accessibilityLiveRegion="polite">
                  {t(weather)}
                </Txt>
                {reading && (
                  <Txt tone="muted" style={{ fontSize: 12 }}>
                    {t("windReading")} {reading.wind} {t("kmh")} ·{" "}
                    {t("gustReading")} {reading.gust} {t("kmh")} ·{" "}
                    {t("rainReading")} {reading.precipitation}{" "}
                    {t("millimetres")}
                  </Txt>
                )}
                {weather !== "weatherChecking" && weather !== "weatherGood" && (
                  <Button
                    secondary
                    label={t("retry")}
                    onPress={() => void checkWeather()}
                  />
                )}
              </>
            ) : (
              <Txt tone="muted">{t("mitteOnly")}</Txt>
            )}
            {weatherChanged && <Txt tone="error">{t("weatherChanged")}</Txt>}
            {checkout.mode === "pickup" ? (
              <Card>
                <Txt style={{ fontWeight: "700" }}>{t("storePayment")}</Txt>
              </Card>
            ) : (
              <>
                <Txt style={{ fontWeight: "700" }}>{t("chooseDropoff")}</Txt>
                {(
                  [
                    "Alexanderplatz · 10178",
                    "Hackescher Markt · 10178",
                  ] as const
                ).map((point) => (
                  <Choice
                    key={point}
                    label={point}
                    selected={checkout.dropoff === point}
                    onPress={() => select({ dropoff: point }, point)}
                  />
                ))}
                {attempted && !checkout.dropoff && (
                  <Txt tone="error">{t("chooseDropoff")}</Txt>
                )}
                <Txt style={{ fontWeight: "700" }}>{t("choosePayment")}</Txt>
                {(["card", "paypal"] as const).map((payment) => (
                  <Choice
                    key={payment}
                    label={t(payment)}
                    selected={checkout.payment === payment}
                    onPress={() => select({ payment }, t(payment))}
                  />
                ))}
                {attempted && !checkout.payment && (
                  <Txt tone="error">{t("choosePayment")}</Txt>
                )}
                {checkout.payment === "card" && <CardForm ref={cardForm} />}
                {!!checkout.dropoff && (
                  <Txt>
                    {t("chooseDropoff")}: {checkout.dropoff}
                  </Txt>
                )}
              </>
            )}
            <Txt>
              {t("subtotal")}: {euro(amounts.subtotal, state.language)}
            </Txt>
            {checkout.mode !== "pickup" && (
              <Txt>
                {t("fee")}: {euro(amounts.fee, state.language)}
              </Txt>
            )}
            {amounts.discount > 0 && (
              <Txt>
                {t("discount")}: −{euro(amounts.discount, state.language)}
              </Txt>
            )}
            {amounts.offerDiscount > 0 && (
              <Txt>
                {(state.activeOffer ?? demoOffer).title[state.language]}: −
                {euro(amounts.offerDiscount, state.language)}
              </Txt>
            )}
            <Txt title>
              {t("total")}: {euro(amounts.total, state.language)}
            </Txt>
            {attempted &&
              issues
                .filter((i) => !["chooseDropoff", "choosePayment"].includes(i))
                .map((i) => (
                  <Txt key={i} tone="error" accessibilityRole="alert">
                    {t(i)}
                  </Txt>
                ))}
            {saveError && (
              <Txt tone="error" accessibilityRole="alert">
                {t("saveOrderFailed")}
              </Txt>
            )}
            {saving && (
              <ActivityIndicator accessibilityLabel={t("savingOrder")} />
            )}
            <Txt>{t("noChargeFuture")}</Txt>
            <Button
              disabled={saving}
              label={saving ? t("savingOrder") : t("confirmOrder")}
              onPress={confirm}
            />
          </View>
        </Card>
      )}
      <OrderSummary />
    </View>
  );
}
