import { ActiveOrders } from "../components/OrderHighlights";
import React, { useState, useContext } from "react";
import { Image, View } from "react-native";

import { StoreMap } from "../components/StoreMap";
import { BackgroundActivity } from "../navigation/visibility";
import { Product } from "../types";
import { branches, categories } from "../data/catalog";
import { changeBranch, searchProducts } from "../domain";
import { useStore } from "../state/store";
import { logo } from "../assets";
import { media } from "../media";
import { BackgroundVideo } from "../components/BackgroundVideo";
import { ProductCard } from "../components/ProductCard";
import { Button, Card, Field, Row, Txt } from "../components/ui";
export function BranchPicker() {
  const { state, update, notify, t } = useStore();
  return (
    <View style={{ gap: 10 }}>
      <Txt style={{ fontWeight: "700" }}>{t("changeLocation")}</Txt>
      <Row>
        {branches.map((branch) => (
          <Button
            key={branch.id}
            label={branch.name}
            secondary
            selected={state.branchId === branch.id}
            onPress={() => {
              if (state.branchId === branch.id) return;
              update((s) => changeBranch(s, branch.id));
              notify(
                `${t("storeChanged")}: ${branch.name}${state.cart.length ? ` · ${t("reviewNeeded")}` : ""}`,
              );
            }}
          />
        ))}
      </Row>
    </View>
  );
}
export function CatalogScreen({
  open,
  add,
  stores = false,
  catalogOnly = false,
  videoActive = true,
  go,
}: {
  open: (p: Product) => void;
  add: (p: Product) => void;
  stores?: boolean;
  catalogOnly?: boolean;
  videoActive?: boolean;
  go: (page: "catalog" | "rewards") => void;
}) {
  const { state, t } = useStore();
  const visible = useContext(BackgroundActivity);
  const [query, setQuery] = useState(""),
    [category, setCategory] = useState(0);
  const results = searchProducts(query, category, state.branchId).sort(
    (a, b) =>
      [0, 4, 1, 2, 3].indexOf(a.category) - [0, 4, 1, 2, 3].indexOf(b.category),
  );
  return (
    <View style={{ gap: 20 }}>
      {!stores && !catalogOnly && <ActiveOrders />}
      {!stores && !catalogOnly && (
        <View style={{ height: 350, borderRadius: 27, overflow: "hidden" }}>
          <BackgroundVideo
            enabled={videoActive && visible}
            source={media.hero}
            cover={media.heroCover}
          >
            <View
              style={{
                flex: 1,
                padding: 22,
                justifyContent: "center",
                gap: 14,
                backgroundColor: "rgba(20,19,63,0.62)",
              }}
            >
              <Row>
                <Image
                  source={logo}
                  style={{ width: 44, height: 44, borderRadius: 11 }}
                />
                <Txt
                  style={{
                    color: "#F4DDAA",
                    fontSize: 11,
                    letterSpacing: 2,
                    fontWeight: "700",
                  }}
                >
                  BON & BONDOQ
                </Txt>
              </Row>
              <Txt
                style={{
                  fontSize: 31,
                  lineHeight: 42,
                  color: "#FFFFFF",
                  fontWeight: "700",
                }}
              >
                {t("headline")}
              </Txt>
              <Txt style={{ color: "#FFF7E8", maxWidth: 320 }}>
                {t("heroText")}
              </Txt>
              <Row>
                <Button
                  gold
                  label={t("browse")}
                  icon="arrow-forward"
                  onPress={() => go("catalog")}
                />
              </Row>
            </View>
          </BackgroundVideo>
        </View>
      )}
      {stores ? <StoreMap /> : <BranchPicker />}
      <View style={{ gap: 6 }}>
        <Txt title>{t("catalog")}</Txt>
        <Txt tone="muted">
          {branches.find((b) => b.id === state.branchId)?.name} ·{" "}
          {t("fulfillmentUnavailable")}
        </Txt>
      </View>
      <View style={{ gap: 10 }}>
        <Row style={{ flexWrap: "nowrap" }}>
          <View style={{ flex: 1 }}>
            <Field
              testID="catalog-search"
              accessibilityLabel={t("search")}
              placeholder={t("search")}
              value={query}
              onChangeText={setQuery}
              returnKeyType="search"
            />
          </View>
          {!!query && (
            <Button secondary label={t("clear")} onPress={() => setQuery("")} />
          )}
        </Row>
        <Row>
          {[0, 4, 1, 2, 3].map((i) => (
            <Button
              key={i}
              label={categories[i][state.language]}
              secondary
              selected={category === i}
              onPress={() => setCategory(i)}
            />
          ))}
        </Row>
      </View>
      {!results.length && (
        <Card>
          <Txt>{t("noResults")}</Txt>
          <Button
            label={t("reset")}
            onPress={() => {
              setQuery("");
              setCategory(0);
            }}
          />
        </Card>
      )}
      {results.map((product) => (
        <ProductCard key={product.id} product={product} open={open} add={add} />
      ))}
      {!stores && !catalogOnly && (
        <>
          <Card>
            <Txt title>
              {state.points} {t("points")}
            </Txt>
            <Button gold label={t("rewards")} onPress={() => go("rewards")} />
          </Card>
          <StoreMap />
        </>
      )}
    </View>
  );
}
