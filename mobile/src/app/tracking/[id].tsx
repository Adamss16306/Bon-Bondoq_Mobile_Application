import { Arrival } from "../../components/OrderHighlights";
import TrackingMap from "../../components/TrackingMap";
import React from "react";
import { View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { withAccess } from "../../navigation/withAccess";
import { useStore } from "../../state/store";
import { Order } from "../../types";
import { customerCopy } from "../../customerCopy";
import { euro } from "../../i18n";
import { Card, Button, Row, Txt } from "../../components/ui";
import {
  DeliveryTimeline,
  ProgressBar,
  StageIcon,
  useProgress,
} from "../../components/DeliveryTimeline";
function Tracking({ order }: { order: Order }) {
  const { state, t } = useStore();
  const p = useProgress(order),
    lang = state.language;
  const actions = (
    <View style={{ gap: 8 }}>
      <Button
        label={t("viewReceipt")}
        icon="receipt-outline"
        onPress={() =>
          router.push({ pathname: "/receipt/[id]", params: { id: order.id } })
        }
      />
      <Button
        secondary
        label={t("continueShopping")}
        onPress={() => router.replace("/")}
      />
    </View>
  );
  return (
    <View testID="order-tracking" style={{ gap: 14 }}>
      <Card>
        <Txt tone="muted">
          {t("orderNumber")} · {order.reference} · {t(order.mode)}
        </Txt>
        <Row style={{ flexWrap: "nowrap" }}>
          <StageIcon p={p} />
          <Txt title testID="tracking-stage">
            {t(p.stage)}
          </Txt>
        </Row>
        <ProgressBar p={p} />
        <Txt>
          {t("routeStore")} · {order.branchLabel}
        </Txt>
        {order.mode !== "pickup" && (
          <Txt>
            {t("deliveryPoint")} · {order.dropoff}
          </Txt>
        )}
        {!p.active && order.mode !== "pickup" && (
          <>
            <Arrival order={order} />
            {actions}
          </>
        )}
        <TrackingMap order={order} />
      </Card>
      {(p.active || order.mode === "pickup") && actions}
      <Card>
        <DeliveryTimeline order={order} />
      </Card>
      <Card>
        <Txt title>{t("summaryTitle")}</Txt>
        {order.items.map((item, i) => (
          <Txt key={i}>
            {item.quantity} × {item.recipeName ?? customerCopy(item.name[lang])}
          </Txt>
        ))}
        <Txt style={{ fontWeight: "700" }}>
          {t("total")} · {euro(order.total, lang)}
        </Txt>
      </Card>
    </View>
  );
}
function OrderRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { state, t } = useStore();
  const order = state.orders.find((o) => o.id === id);
  return order ? (
    <Tracking key={order.id} order={order} />
  ) : (
    <Txt>{t("historyEmpty")}</Txt>
  );
}
export default withAccess(OrderRoute);
