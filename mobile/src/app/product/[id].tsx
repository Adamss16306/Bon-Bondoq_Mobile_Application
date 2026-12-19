import { withAccess } from "../../navigation/withAccess";
import React from "react";
import { View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { productById } from "../../data/catalog";
import { useShopping } from "../../navigation/useShopping";
import { useStore } from "../../state/store";
import { ProductDetail } from "../../screens/ProductDetail";
import { Button, Txt } from "../../components/ui";
function Screen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const product = productById(id);
  const { theme, notice, t } = useStore();
  const { add } = useShopping();
  const close = () =>
    router.canGoBack() ? router.back() : router.replace("/catalog");
  if (!product)
    return (
      <View>
        <Txt>{t("missingProduct")}</Txt>
        <Button label={t("browse")} onPress={close} />
      </View>
    );
  return (
    <View
      style={{ flex: 1, backgroundColor: theme.background, direction: "ltr" }}
    >
      <View
        style={{ flex: 1, maxWidth: 620, width: "100%", alignSelf: "center" }}
      >
        <ProductDetail key={id} product={product} add={add} close={close} />
      </View>
      {!!notice && (
        <View
          pointerEvents="none"
          style={{ padding: 12, backgroundColor: theme.primary }}
        >
          <Txt
            accessibilityLiveRegion="polite"
            style={{ color: theme.onPrimary }}
          >
            {notice}
          </Txt>
        </View>
      )}
    </View>
  );
}

export default withAccess(Screen);
