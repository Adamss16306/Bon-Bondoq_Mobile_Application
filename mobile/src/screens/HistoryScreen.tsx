import {
  DeliveryTimeline,
  TrackButton,
  OrderStatus,
} from "../components/DeliveryTimeline";
import React from "react";
import { router } from "expo-router";
import { View } from "react-native";
import { Order } from "../types";
import { customerCopy } from "../customerCopy";
import { euro } from "../i18n";
import { useStore } from "../state/store";
import { Button, Card, Row, Txt } from "../components/ui";

export function Receipt({ order }: { order: Order }) {
  const { state, t, theme } = useStore();
  const language = state.language;
  return (
    <Card testID="order-receipt">
      <Row style={{ justifyContent: "space-between" }}>
        <Txt title>{t("receipt")}</Txt>
        <Txt
          style={{
            color: theme.text,
            backgroundColor: theme.selected,
            padding: 8,
            borderRadius: 10,
          }}
        >
          <OrderStatus order={order} />
        </Txt>
      </Row>
      <Txt testID="order-reference" style={{ fontWeight: "700" }}>
        {t("orderNumber")}: {order.reference}
      </Txt>
      <Txt tone="muted">
        {new Date(order.createdAt).toLocaleString(
          language === "ar" ? "ar-DE" : language === "de" ? "de-DE" : "en-IE",
        )}
      </Txt>
      <Txt>
        {t("store")}: {order.branchLabel}
      </Txt>
      <Txt>
        {t(order.mode)}
        {order.mode !== "pickup" ? ` · ${order.dropoff}` : ""}
      </Txt>
      <Txt style={{ writingDirection: "ltr" }}>
        {customerCopy(order.paymentLabel[language])}
      </Txt>
      <Txt tone="muted">{t("fulfillmentUnavailable")}</Txt>
      {order.items.map((item, index) => (
        <View
          key={index}
          style={{
            gap: 5,
            borderTopWidth: 1,
            borderColor: theme.border,
            paddingTop: 12,
          }}
        >
          <Txt style={{ fontWeight: "700" }}>
            {item.recipeName ?? customerCopy(item.name[language])} ×{" "}
            {item.quantity}
          </Txt>
          {item.recipeName && (
            <Txt tone="muted">{customerCopy(item.name[language])}</Txt>
          )}
          {!!item.optionLabels[language] && (
            <Txt>{item.optionLabels[language]}</Txt>
          )}
          <Txt>{euro(item.unitCents * item.quantity, language)}</Txt>
          {!!item.rewardPoints && (
            <Txt>
              {item.rewardPoints * item.quantity} {t("points")}
            </Txt>
          )}
        </View>
      ))}
      <Txt>
        {t("subtotal")}: {euro(order.subtotal, language)}
      </Txt>
      {order.mode !== "pickup" && (
        <Txt>
          {t("fee")}: {euro(order.fee, language)}
        </Txt>
      )}
      {order.discount > 0 && (
        <Txt>
          {t("discount")}: −{euro(order.discount, language)}
        </Txt>
      )}
      {order.offerTitle && (
        <Txt>
          {customerCopy(order.offerTitle[language])}: −
          {euro(order.offerDiscount, language)}
        </Txt>
      )}
      <Txt title>
        {t("total")}: {euro(order.total, language)}
      </Txt>
      <Txt>
        {t("earned")}: {order.points} {t("points")}
      </Txt>
      {!!order.redeemedPoints && (
        <Txt>
          {t("pointsUsed")}: {order.redeemedPoints}
        </Txt>
      )}
      {!!order.voucherPoints && (
        <Txt>
          {t("voucher")}: {order.voucherPoints} {t("points")}
        </Txt>
      )}
      <Txt style={{ fontWeight: "700" }}>{t("noCharge")}</Txt>
      <TrackButton order={order} />
      <DeliveryTimeline order={order} />
    </Card>
  );
}

export function HistoryScreen({ browse }: { browse: () => void }) {
  const { state, t } = useStore();
  if (!state.orders.length)
    return (
      <Card>
        <Txt>{t("historyEmpty")}</Txt>
        <Button label={t("browse")} onPress={browse} />
      </Card>
    );
  return (
    <View style={{ gap: 16 }}>
      {[...state.orders]
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .map((o) => (
          <Card key={o.id}>
            <Txt>
              <OrderStatus order={o} /> · {t(o.mode)} · {o.branchLabel}
            </Txt>
            <Txt>
              {new Date(o.createdAt).toLocaleDateString(state.language)}
            </Txt>
            <Txt title>{euro(o.total, state.language)}</Txt>
            <TrackButton order={o} />
            <Button
              secondary
              label={`${t("orderNumber")}: ${o.reference}`}
              onPress={() =>
                router.push({ pathname: "/receipt/[id]", params: { id: o.id } })
              }
            />
          </Card>
        ))}
    </View>
  );
}
