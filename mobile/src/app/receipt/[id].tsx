import { withAccess } from "../../navigation/withAccess";
import React from "react";
import { View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useStore } from "../../state/store";
import { Receipt } from "../../screens/HistoryScreen";
import { Button, Txt } from "../../components/ui";
function ReceiptRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { state, t } = useStore();
  const order = state.orders.find((o) => o.id === id);
  return (
    <View style={{ gap: 16 }}>
      <Button
        secondary
        label={t("back")}
        onPress={() => router.replace("/history")}
      />
      {order ? <Receipt order={order} /> : <Txt>{t("historyEmpty")}</Txt>}
    </View>
  );
}

export default withAccess(ReceiptRoute);
