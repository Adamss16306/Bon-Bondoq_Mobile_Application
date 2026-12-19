import React, { useCallback, useEffect, useRef, useState } from "react";
import { ScrollView, View } from "react-native";
import { router } from "expo-router";
import QRCode from "react-native-qrcode-svg";
import { api, ApiError } from "../services/api";
import { branches, products, productById } from "../data/catalog";
import { offerText } from "../data/offer";
import { SharedOffer } from "../types";
import { errorKey, euro } from "../i18n";
import { useStore } from "../state/store";
import { Button, Card, Choice, Field, Row, Txt } from "../components/ui";
export function AdminWorkspace({ children }: { children: React.ReactNode }) {
  const { t, signOut, state, update } = useStore();
  return (
    <ScrollView contentContainerStyle={{ padding: 20, gap: 18 }}>
      <Txt title>Bon & Bondoq</Txt>
      <Row>
        {(["ar", "de", "en"] as const).map((language) => (
          <Button
            key={language}
            secondary
            label={{ ar: "العربية", de: "Deutsch", en: "English" }[language]}
            selected={state.language === language}
            onPress={() => update((s) => ({ ...s, language }))}
          />
        ))}
      </Row>
      <Row>
        <Button
          label={t("adminOffers")}
          icon="pricetag-outline"
          onPress={() => router.replace("/admin/offers")}
        />
        <Button
          label={t("adminQR")}
          icon="qr-code-outline"
          onPress={() => router.replace("/admin/receipts")}
        />
      </Row>
      <Button secondary label={t("signOut")} onPress={() => void signOut()} />
      {children}
    </ScrollView>
  );
}
export function AdminOffers() {
  const { state, t } = useStore();
  const [offers, setOffers] = useState<SharedOffer[]>([]),
    [audience, setAudience] = useState(0),
    [selected, setSelected] = useState(""),
    [product, setProduct] = useState("coffee-white-mocha"),
    [percent, setPercent] = useState("10"),
    [expiry, setExpiry] = useState(() =>
      new Date(Date.now() + 86400_000).toISOString().slice(0, 10),
    ),
    [error, setError] = useState(""),
    [result, setResult] = useState<any>(null),
    [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const load = useCallback(async () => {
    const r = await api("/admin/offers");
    setOffers(r.offers);
    setAudience(r.audience);
  }, []);
  // Initial fetch synchronizes these screens with the shared backend.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load().catch(() => setError("offline"));
  }, [load]);
  async function action(fn: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      await fn();
      await load();
    } catch (e) {
      setError(e instanceof ApiError ? e.code : "tryAgain");
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  const o = offers.find((x) => x.id === selected);
  return (
    <View style={{ gap: 16 }}>
      <Txt title>{t("adminOffers")}</Txt>
      {offers.map((o) => (
        <Choice
          key={o.id}
          label={`${productById(o.productId)?.name[state.language]} · ${o.percent}% · ${o.expiresAt.slice(0, 10)}`}
          selected={selected === o.id}
          onPress={() => {
            setSelected(o.id);
            setResult(null);
          }}
        />
      ))}
      <Card>
        <Txt title>{t("createOffer")}</Txt>
        <ScrollView style={{ maxHeight: 180 }}>
          {products
            .filter((p) => !p.customizable)
            .map((p) => (
              <Choice
                key={p.id}
                label={p.name[state.language]}
                selected={product === p.id}
                onPress={() => setProduct(p.id)}
              />
            ))}
        </ScrollView>
        <Field
          accessibilityLabel={t("discountPercent")}
          placeholder={t("discountPercent")}
          value={percent}
          onChangeText={setPercent}
          keyboardType="number-pad"
        />
        <Field
          accessibilityLabel={t("expiry")}
          placeholder={t("expiry")}
          value={expiry}
          onChangeText={setExpiry}
        />
        <Button
          label={t("createOffer")}
          disabled={busy}
          onPress={() =>
            void action(async () => {
              const r = await api("/admin/offers", {
                productId: product,
                percent: Number(percent),
                expiresAt: expiry + "T23:59:59Z",
              });
              setSelected(r.id);
              setResult(null);
            })
          }
        />
      </Card>
      {o && (
        <Card>
          <Txt title>{t("previewOffer")}</Txt>
          <Txt>{o.title[state.language]}</Txt>
          <Txt>{offerText(state.language, o)}</Txt>
          <Txt>
            {t("expiry")}: {o.expiresAt}
          </Txt>
          <Txt>
            {t("audience")}: {audience}
          </Txt>
          <Button
            label={t("sendOffer")}
            disabled={busy || o.sendState !== "draft"}
            onPress={() =>
              void action(async () =>
                setResult(await api("/admin/send", { id: o.id })),
              )
            }
          />
          {o.published && <Txt>{t("published")}</Txt>}
          {result && (
            <>
              <Txt>
                {t("pushAccepted")}:{" "}
                {
                  result.deliveries.filter((d: any) => d.status === "accepted")
                    .length
                }
              </Txt>
              <Txt>
                {t("pushUnknown")}:{" "}
                {
                  result.deliveries.filter((d: any) => d.status !== "accepted")
                    .length
                }
              </Txt>
            </>
          )}
        </Card>
      )}
      {!!error && <Txt tone="error">{t(errorKey(error))}</Txt>}
    </View>
  );
}
export function AdminReceipts() {
  const { state, t } = useStore();
  const [branch, setBranch] = useState("mitte"),
    [reference, setReference] = useState(""),
    [amount, setAmount] = useState(""),
    [receipts, setReceipts] = useState<any[]>([]),
    [selected, setSelected] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const load = useCallback(
    async () => setReceipts(await api("/admin/receipts")),
    [],
  );
  // Initial fetch synchronizes these screens with the shared backend.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load().catch(() => setError("offline"));
    const timer = setInterval(() => void load().catch(() => {}), 3000);
    return () => clearInterval(timer);
  }, [load]);
  const r = receipts.find((x) => x.id === selected);
  return (
    <View style={{ gap: 16 }}>
      <Txt title>{t("adminQR")}</Txt>
      <Txt>{t("paidPurchaseInfo")}</Txt>
      <Row>
        {branches.map((b) => (
          <Button
            secondary
            key={b.id}
            label={b.name}
            selected={branch === b.id}
            onPress={() => setBranch(b.id)}
          />
        ))}
      </Row>
      <Field
        accessibilityLabel={t("receiptReference")}
        placeholder={t("receiptReference")}
        value={reference}
        onChangeText={setReference}
      />
      <Field
        accessibilityLabel={t("eligibleAmount")}
        placeholder={t("eligibleAmount")}
        value={amount}
        onChangeText={setAmount}
        keyboardType="decimal-pad"
      />
      <Button
        label={t("recordPurchase")}
        disabled={busy}
        onPress={() => {
          if (lock.current) return;
          lock.current = true;
          setBusy(true);
          setError("");
          void (async () => {
            try {
              if (!/^\d+([.,]\d{1,2})?$/.test(amount))
                throw new ApiError("invalidInput");
              const created = await api("/admin/receipts", {
                branch,
                reference,
                amount: Math.round(Number(amount.replace(",", ".")) * 100),
              });
              await load();
              setSelected(created.id);
            } catch (e) {
              setError(e instanceof ApiError ? e.code : "tryAgain");
            } finally {
              lock.current = false;
              setBusy(false);
            }
          })();
        }}
      />
      {!!error && <Txt tone="error">{t(errorKey(error))}</Txt>}
      {r && (
        <Card>
          <Txt title>{r.reference}</Txt>
          <Txt>
            {r.branch} · {euro(r.amount, state.language)} · {r.points}{" "}
            {t("points")}
          </Txt>
          <Txt testID="claim-status">{t(r.status as "available")}</Txt>
          <View
            style={{
              backgroundColor: "white",
              padding: 16,
              alignSelf: "center",
            }}
          >
            <QRCode value={`bonbondoq:receipt:${r.token}`} size={220} />
          </View>
          <Txt>{new Date(r.expires).toLocaleString(state.language)}</Txt>
        </Card>
      )}
      {receipts.map((r) => (
        <Button
          secondary
          key={r.id}
          label={`${r.reference} · ${t(r.status as "available")}`}
          onPress={() => setSelected(r.id)}
        />
      ))}
    </View>
  );
}
