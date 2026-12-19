import { offerPrice } from "../data/offer";
import React, { useState } from "react";
import { Image, ScrollView, View } from "react-native";
import { categories, defaultOptions } from "../data/catalog";
import { availability, unitPrice } from "../domain";
import { coffeeCover, productImages } from "../assets";
import { describeOptions, euro } from "../i18n";
import { Options, Product } from "../types";
import { useStore } from "../state/store";
import { Button, Card, Field, Row, Txt } from "../components/ui";
import { Favorite } from "../components/ProductCard";
export function ProductDetail({
  product,
  add,
  close,
}: {
  product: Product;
  add: (p: Product, options: Options | null, name?: string) => boolean;
  close: () => void;
}) {
  const { state, update, t, notify, theme } = useStore();
  const [options, setOptions] = useState<Options>({ ...defaultOptions }),
    [name, setName] = useState(""),
    [nameError, setNameError] = useState(false);
  const issue = availability(
    product.id,
    state.branchId,
    product.customizable ? options : null,
  );
  return (
    <View style={{ flex: 1 }}>
      <ScrollView
        style={{ flex: 1 }}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ gap: 18, padding: 18, paddingBottom: 36 }}
      >
        <Row style={{ justifyContent: "space-between" }}>
          <Button
            secondary
            label={t("back")}
            onPress={close}
            icon="arrow-back"
          />
          <Favorite product={product} />
        </Row>
        <Image
          source={productImages[product.image] ?? coffeeCover}
          style={{
            height: 260,
            width: "100%",
            borderRadius: 24,
            backgroundColor: "#FFFFFF",
          }}
          resizeMode={product.demo ? "cover" : "contain"}
        />
        <Txt tone="muted">{categories[product.category][state.language]}</Txt>
        <Txt title>{product.name[state.language]}</Txt>
        <Txt title>
          {euro(
            offerPrice(
              state,
              product.id,
              unitPrice(
                product.id,
                state.branchId,
                product.customizable ? options : null,
              ),
            ),
            state.language,
          )}
        </Txt>
        {!!product.description && (
          <Txt>{product.description[state.language]}</Txt>
        )}

        <Txt tone="muted">
          {t("store")}:{" "}
          {state.branchId === "mitte"
            ? "Mitte"
            : state.branchId === "kreuzberg"
              ? "Kreuzberg"
              : "Charlottenburg"}
        </Txt>
        <Txt tone={issue ? "error" : "muted"}>
          {t(issue ?? "availableHere")}
        </Txt>

        {product.customizable && (
          <Card>
            {(["weight", "grind", "cardamom"] as const).map((group) => (
              <View key={group} style={{ gap: 10 }}>
                <Txt style={{ fontWeight: "700" }}>{t(group)}</Txt>
                <Row>
                  {(group === "weight"
                    ? ["250", "500", "1000"]
                    : group === "grind"
                      ? ["whole", "medium", "fine"]
                      : ["none", "light", "extra"]
                  ).map((value) => (
                    <Button
                      key={value}
                      label={
                        group === "weight" ? `${value} g` : t(value as "whole")
                      }
                      secondary
                      selected={options[group] === value}
                      onPress={() => setOptions({ ...options, [group]: value })}
                    />
                  ))}
                </Row>
              </View>
            ))}
            <Txt>{t("recipeName")}</Txt>
            <Field
              accessibilityLabel={t("recipeName")}
              placeholder={t("recipePlaceholder")}
              value={name}
              maxLength={80}
              onChangeText={(value) => {
                setName(value);
                setNameError(false);
              }}
            />
            {nameError && (
              <Txt tone="error" accessibilityRole="alert">
                {t("nameRequired")}
              </Txt>
            )}
            <Button
              label={t("saveRecipe")}
              secondary
              icon="bookmark-outline"
              onPress={() => {
                if (!name.trim()) {
                  setNameError(true);
                  return;
                }
                update((s) => ({
                  ...s,
                  recipes: [
                    ...s.recipes,
                    {
                      id: `recipe-${Date.now()}-${Math.random().toString(36).slice(2)}`,
                      name,
                      productId: product.id,
                      options: { ...options },
                    },
                  ],
                }));
                notify(`${t("saved")}: ${name}`);
              }}
            />
          </Card>
        )}
        {issue && (
          <Txt tone="error" accessibilityRole="alert">
            {t(issue)}
          </Txt>
        )}
      </ScrollView>
      <View
        testID="detail-action"
        style={{
          padding: 16,
          gap: 8,
          borderTopWidth: 1,
          borderColor: theme.border,
          backgroundColor: theme.card,
        }}
      >
        {product.customizable && (
          <Txt style={{ fontSize: 12 }}>
            {t("yourSelection")}: {describeOptions(options, state.language)}
          </Txt>
        )}
        <Row style={{ justifyContent: "space-between" }}>
          <Txt title>
            {euro(
              offerPrice(
                state,
                product.id,
                unitPrice(
                  product.id,
                  state.branchId,
                  product.customizable ? options : null,
                ),
              ),
              state.language,
            )}
          </Txt>
          <Button
            label={t("add")}
            icon="bag-add-outline"
            disabled={!!issue}
            onPress={() => {
              if (
                add(
                  product,
                  product.customizable ? options : null,
                  name.trim() ? name : undefined,
                )
              )
                close();
            }}
          />
        </Row>
      </View>
    </View>
  );
}
