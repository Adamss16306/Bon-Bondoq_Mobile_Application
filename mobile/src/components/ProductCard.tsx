import { offerPrice } from "../data/offer";
import React from "react";
import { Image, Pressable, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { productImages, coffeeCover } from "../assets";
import { categories, defaultOptions } from "../data/catalog";
import { unitPrice } from "../domain";
import { Product } from "../types";
import { useStore } from "../state/store";
import { euro } from "../i18n";
import { Button, Card, Row, Txt } from "./ui";
export function Favorite({ product }: { product: Product }) {
  const { state, update, notify, theme, t } = useStore();
  const favorite = state.favorites.includes(product.id);
  return (
    <Pressable
      accessibilityRole="checkbox"
      aria-checked={favorite}
      accessibilityState={{ checked: favorite }}
      accessibilityLabel={`${t(favorite ? "unfavorite" : "favorite")} · ${product.name[state.language]}`}
      onPress={() => {
        update((s) => {
          const exists = s.favorites.includes(product.id);
          notify(t(exists ? "favoriteRemoved" : "favoriteAdded"));
          return {
            ...s,
            favorites: exists
              ? s.favorites.filter((id) => id !== product.id)
              : [...s.favorites, product.id],
          };
        });
      }}
      style={{
        backgroundColor: theme.card,
        borderRadius: 24,
        width: 46,
        height: 46,
        justifyContent: "center",
        alignItems: "center",
        borderWidth: 1,
        borderColor: theme.border,
      }}
    >
      <Ionicons
        name={favorite ? "heart" : "heart-outline"}
        color={favorite ? theme.error : theme.text}
        size={24}
      />
    </Pressable>
  );
}
export function ProductCard({
  product,
  open,
  add,
}: {
  product: Product;
  open: (p: Product) => void;
  add: (p: Product) => void;
}) {
  const { state, theme, t } = useStore();
  const unavailable = product.unavailableAt?.includes(state.branchId);
  return (
    <Card style={{ padding: 12 }}>
      <View style={{ position: "relative" }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${t("details")} · ${product.name[state.language]}`}
          onPress={() => open(product)}
        >
          <Image
            source={productImages[product.image] ?? coffeeCover}
            style={{
              width: "100%",
              height: 218,
              backgroundColor: "#FFFFFF",
              borderRadius: 16,
            }}
            resizeMode={product.demo ? "cover" : "contain"}
          />
        </Pressable>
        <View style={{ position: "absolute", top: 10, right: 10 }}>
          <Favorite product={product} />
        </View>
      </View>
      <View style={{ padding: 3, gap: 7 }}>
        <Txt tone="muted" style={{ fontSize: 12, fontWeight: "700" }}>
          {categories[product.category][state.language]}
        </Txt>
        <Pressable onPress={() => open(product)} accessibilityRole="button">
          <Txt style={{ fontWeight: "700", fontSize: 18, lineHeight: 27 }}>
            {product.name[state.language]}
          </Txt>
        </Pressable>
        {unavailable && <Txt tone="error">{t("unavailable")}</Txt>}
        <Row style={{ justifyContent: "space-between" }}>
          <Txt style={{ fontWeight: "700", fontSize: 18, color: theme.text }}>
            {euro(
              offerPrice(
                state,
                product.id,
                unitPrice(
                  product.id,
                  state.branchId,
                  product.customizable ? defaultOptions : null,
                ),
              ),
              state.language,
            )}
          </Txt>
          <Button
            label={product.customizable ? t("details") : t("add")}
            icon={product.customizable ? "options-outline" : "add"}
            onPress={() =>
              product.customizable ? open(product) : add(product)
            }
            disabled={unavailable}
          />
        </Row>
      </View>
    </Card>
  );
}
