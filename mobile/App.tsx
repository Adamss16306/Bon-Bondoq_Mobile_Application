import { OrderNotices } from "./src/notifications/OrderNotices";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  AccessibilityInfo,
  ActivityIndicator,
  Animated,
  BackHandler,
  findNodeHandle,
  Image,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
} from "react-native";
import {
  SafeAreaProvider,
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { StatusBar } from "expo-status-bar";
import * as SplashScreen from "expo-splash-screen";
import { useFonts } from "expo-font";
import { StoreProvider, useStore } from "./src/state/store";
import { BackgroundActivity, ScrollToTop } from "./src/navigation/visibility";
import { NotificationBridge } from "./src/notifications/NotificationBridge";
import { Slot, router, usePathname } from "expo-router";
import { destinationIcons } from "./src/navigation/drawer";
import { translate } from "./src/i18n";
import { logo } from "./src/assets";
import { media } from "./src/media";
import { Button, Row, Txt } from "./src/components/ui";
import { BackgroundVideo } from "./src/components/BackgroundVideo";
void SplashScreen.preventAutoHideAsync().catch(() => {});
type Page =
  | "home"
  | "stores"
  | "cart"
  | "rewards"
  | "favorites"
  | "recipes"
  | "catalog"
  | "history"
  | "offers"
  | "tracking"
  | "receipt"
  | "location"
  | "scan";
const tabs = ["home", "stores", "cart", "rewards"] as const;
const icons = [
  "home-outline",
  "location-outline",
  "bag-outline",
  "gift-outline",
] as const;

function Intro({ done }: { done: () => void }) {
  const { reducedMotion, active, t } = useStore();
  const insets = useSafeAreaInsets();
  const [opacity] = useState(() => new Animated.Value(1));
  const ready = useRef(false);
  useEffect(() => {
    if (!active) {
      done();
      return;
    }
    if (reducedMotion || !media.pour) {
      const still = setTimeout(done, 400);
      return () => clearTimeout(still);
    }
    const loadingDeadline = setTimeout(() => {
      if (!ready.current) done();
    }, 3000);
    const timer = setTimeout(
      () =>
        Animated.timing(opacity, {
          toValue: 0,
          duration: 220,
          useNativeDriver: true,
        }).start(done),
      9000,
    );
    return () => {
      clearTimeout(timer);
      clearTimeout(loadingDeadline);
    };
  }, [reducedMotion, active, done, opacity]);
  return (
    <Animated.View
      testID="opening-scene"
      pointerEvents="none"
      style={[
        StyleSheet.absoluteFill,
        { zIndex: 50, opacity, backgroundColor: "#F7F6F0" },
      ]}
    >
      <BackgroundVideo
        source={media.pour}
        cover={media.pourCover}
        loop={false}
        onReady={() => {
          ready.current = true;
        }}
        onFailure={done}
        onEnd={done}
      >
        <View
          style={{
            position: "absolute",
            bottom: insets.bottom + 12,
            left: 22,
            right: 22,
            alignItems: "center",
          }}
        >
          <View
            style={{
              backgroundColor: "rgba(15,13,35,0.88)",
              borderRadius: 18,
              paddingHorizontal: 18,
              paddingVertical: 12,
            }}
          >
            <Txt
              testID="opening-message"
              style={{
                color: "#FFFFFF",
                textAlign: "center",
                fontSize: 20,
                lineHeight: 30,
                fontWeight: "700",
              }}
            >
              {t("loading")}
            </Txt>
          </View>
        </View>
      </BackgroundVideo>
    </Animated.View>
  );
}

function Application() {
  const insets = useSafeAreaInsets();
  const {
    state,
    user,
    signOut,
    update,
    ready,
    storageError,
    retryStorage,
    theme,
    t,
    notify,
    notice,
    rtl,
    reducedMotion,
    active,
    motionReady,
  } = useStore();
  const [fontsLoaded, fontError] = useFonts({
    Manrope: require("./node_modules/@expo-google-fonts/manrope/400Regular/Manrope_400Regular.ttf"),
    Arabic: require("./node_modules/@expo-google-fonts/ibm-plex-sans-arabic/400Regular/IBMPlexSansArabic_400Regular.ttf"),
    ...Ionicons.font,
  });
  const pathname = usePathname();
  const route = pathname.split("/")[1] || "home";
  const product =
    route === "product" && user?.role === "customer" && state.locationChosen;
  const page: Page = product
    ? "catalog"
    : [
          "home",
          "stores",
          "cart",
          "rewards",
          "favorites",
          "recipes",
          "catalog",
          "history",
          "offers",
          "tracking",
          "receipt",
          "location",
          "scan",
        ].includes(route)
      ? (route as Page)
      : "home";
  const [drawer, setDrawer] = useState(false),
    [intro, setIntro] = useState(true);
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null),
    menuRef = useRef<React.ComponentRef<typeof View>>(null);
  const [drawerAnim] = useState(() => new Animated.Value(0)),
    [toastAnim] = useState(() => new Animated.Value(0));
  const [cartScale] = useState(() => new Animated.Value(1));
  const count = state.cart.reduce((sum, x) => sum + x.quantity, 0);
  const finishIntro = useCallback(() => setIntro(false), []);
  const { width: windowWidth } = useWindowDimensions();
  const [drawerEdge, setDrawerEdge] = useState<"left" | "right">("right");
  const closing = useRef(false);
  const drawerTrigger = useRef<React.ComponentRef<typeof View> | null>(null);
  const openDrawer = (trigger: React.ComponentRef<typeof View>) => {
    drawerTrigger.current = trigger;
    trigger.measureInWindow((x, _y, width) => {
      setDrawerEdge(x + width / 2 < windowWidth / 2 ? "left" : "right");
      setDrawer(true);
    });
  };
  const measureEdge = () =>
    menuRef.current?.measureInWindow((x, _y, width) =>
      setDrawerEdge(x + width / 2 < windowWidth / 2 ? "left" : "right"),
    );
  useEffect(() => {
    const frame = requestAnimationFrame(() =>
      (drawerTrigger.current ?? menuRef.current)?.measureInWindow(
        (x, _y, width) =>
          setDrawerEdge(x + width / 2 < windowWidth / 2 ? "left" : "right"),
      ),
    );
    return () => cancelAnimationFrame(frame);
  }, [rtl, windowWidth, ready]);
  const closeDrawer = useCallback(() => {
    if (closing.current) return;
    closing.current = true;
    Animated.timing(drawerAnim, {
      toValue: 0,
      duration: reducedMotion ? 0 : 180,
      useNativeDriver: true,
    }).start(() => {
      setDrawer(false);
      closing.current = false;
      requestAnimationFrame(() => {
        if (Platform.OS === "web")
          (
            (drawerTrigger.current ?? menuRef.current) as unknown as {
              focus?: () => void;
            }
          )?.focus?.();
        else {
          const handle = findNodeHandle(
            drawerTrigger.current ?? menuRef.current,
          );
          if (handle) AccessibilityInfo.setAccessibilityFocus(handle);
        }
      });
    });
  }, [drawerAnim, reducedMotion]);
  function go(next: Page) {
    router.navigate(next === "home" ? "/" : (`/${next}` as "/catalog"));
    scroll.current?.scrollTo({ y: 0, animated: false });
  }
  useEffect(() => {
    if ((ready && motionReady && (fontsLoaded || fontError)) || storageError)
      void SplashScreen.hideAsync().catch(() => {});
  }, [ready, fontsLoaded, fontError, motionReady, storageError]);
  useEffect(() => {
    if (Platform.OS === "web" && typeof document !== "undefined") {
      document.documentElement.lang = state.language;
      document.title = "Bon & Bondoq";
    }
  }, [state.language]);
  useEffect(() => {
    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => {
        if (drawer) {
          closeDrawer();
          return true;
        }
        if (product) {
          if (router.canGoBack()) router.back();
          else router.replace("/catalog");
          return true;
        }
        if (page !== "home") {
          router.navigate("/");
          return true;
        }
        return false;
      },
    );
    return () => subscription.remove();
  }, [drawer, product, page, closeDrawer]);
  useEffect(() => {
    if (drawer) {
      drawerAnim.setValue(0);
      Animated.timing(drawerAnim, {
        toValue: 1,
        duration: reducedMotion ? 0 : 200,
        useNativeDriver: true,
      }).start();
    }
  }, [drawer, drawerAnim, reducedMotion]);
  useEffect(() => {
    toastAnim.setValue(0);
    if (notice)
      Animated.timing(toastAnim, {
        toValue: 1,
        duration: reducedMotion ? 0 : 160,
        useNativeDriver: true,
      }).start();
  }, [notice, toastAnim, reducedMotion]);
  useEffect(() => {
    if (reducedMotion) return;
    Animated.sequence([
      Animated.timing(cartScale, {
        toValue: 1.12,
        duration: 100,
        useNativeDriver: true,
      }),
      Animated.timing(cartScale, {
        toValue: 1,
        duration: 100,
        useNativeDriver: true,
      }),
    ]).start();
  }, [count, reducedMotion, cartScale]);
  if (!ready || !motionReady || (!fontsLoaded && !fontError))
    return (
      <SafeAreaView
        style={{
          flex: 1,
          backgroundColor: theme.background,
          padding: 30,
          justifyContent: "center",
          gap: 18,
        }}
      >
        <Image
          source={logo}
          style={{
            width: 90,
            height: 90,
            alignSelf: "center",
            borderRadius: 20,
          }}
        />
        {storageError ? (
          <>
            <Txt tone="error">{t("storageError")}</Txt>
            <Button label={t("retry")} onPress={retryStorage} />
          </>
        ) : (
          <>
            <ActivityIndicator color={theme.primary} />
            <Txt style={{ textAlign: "center" }}>{t("loading")}</Txt>
          </>
        )}
      </SafeAreaView>
    );
  const customer = user?.role === "customer" && state.locationChosen;
  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: theme.background, direction: "ltr" }}
      edges={["top", "bottom", "left", "right"]}
    >
      <NotificationBridge />
      <StatusBar style={theme.background === "#100F22" ? "light" : "dark"} />
      <View
        style={{ flex: 1, width: "100%", maxWidth: 620, alignSelf: "center" }}
        aria-hidden={drawer}
        accessibilityElementsHidden={drawer}
        importantForAccessibility={drawer ? "no-hide-descendants" : "auto"}
      >
        {customer && (
          <Row
            style={{
              paddingHorizontal: 19,
              paddingVertical: 12,
              backgroundColor: theme.card,
              borderBottomWidth: 1,
              borderColor: theme.border,
              flexWrap: "nowrap",
            }}
          >
            <Image
              source={logo}
              accessibilityLabel="Bon & Bondoq"
              style={{ width: 48, height: 48, borderRadius: 13 }}
            />
            <View style={{ flex: 1 }}>
              <Txt style={{ fontSize: 18, fontWeight: "700" }}>بن و بندق</Txt>
              <Txt tone="muted" style={{ fontSize: 10, letterSpacing: 1.5 }}>
                BON & BONDOQ
              </Txt>
            </View>
            <Pressable
              ref={menuRef}
              accessibilityRole="button"
              accessibilityLabel={t("menu")}
              onLayout={measureEdge}
              onPress={() => {
                if (drawer) {
                  closeDrawer();
                  return;
                }
                if (menuRef.current) openDrawer(menuRef.current);
              }}
              style={{
                width: 46,
                height: 46,
                borderRadius: 14,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: theme.selected,
              }}
            >
              <Ionicons name="menu-outline" size={25} color={theme.text} />
            </Pressable>
          </Row>
        )}
        {customer && active && !intro && (
          <OrderNotices key={user.id} account={user.id} />
        )}
        <ScrollView
          ref={scroll}
          key={page}
          automaticallyAdjustKeyboardInsets
          keyboardShouldPersistTaps="always"
          scrollEnabled={!product}
          contentContainerStyle={
            product ? { flex: 1 } : { padding: 18, paddingBottom: 32, gap: 20 }
          }
        >
          {customer && !product && (
            <View>
              <Txt tone="muted" style={{ fontSize: 12 }}>
                {t("welcome")}
              </Txt>
              <Row>
                {(page === "offers" || page === "history") && (
                  <Ionicons
                    testID={`destination-icon-${page}`}
                    name={destinationIcons[page]}
                    size={25}
                    color={theme.text}
                  />
                )}
                <Txt title accessibilityRole="header">
                  {t(
                    page === "tracking"
                      ? "trackTitle"
                      : page === "location"
                        ? "chooseLocation"
                        : page === "scan"
                          ? "scanReceipt"
                          : page === "catalog"
                            ? "catalog"
                            : page,
                  )}
                </Txt>
              </Row>
            </View>
          )}
          <ScrollToTop.Provider
            value={() =>
              scroll.current?.scrollTo({ y: 0, animated: !reducedMotion })
            }
          >
            <BackgroundActivity.Provider value={!drawer && !intro && !product}>
              <Slot />
            </BackgroundActivity.Provider>
          </ScrollToTop.Provider>
        </ScrollView>
        {storageError && (
          <View style={{ padding: 12, backgroundColor: theme.card }}>
            <Txt tone="error">{t("storageError")}</Txt>
            <Button label={t("retry")} onPress={retryStorage} />
          </View>
        )}
        {customer && (
          <Row
            style={{
              flexWrap: "nowrap",
              gap: 2,
              padding: 5,
              alignItems: "stretch",
              backgroundColor: theme.card,
              borderTopWidth: 1,
              borderColor: theme.border,
            }}
          >
            {tabs.map((tab, index) => {
              const selected =
                page === tab || (tab === "home" && page === "catalog");
              return (
                <Pressable
                  key={tab}
                  accessibilityRole="tab"
                  aria-selected={selected}
                  accessibilityState={{ selected }}
                  accessibilityLabel={`${t(tab)}${tab === "cart" ? ` (${count})` : ""}`}
                  onPress={() => go(tab)}
                  style={{
                    flex: 1,
                    minWidth: 0,
                    paddingVertical: 10,
                    paddingHorizontal: 1,
                    alignItems: "center",
                    gap: 4,
                    borderRadius: 14,
                    backgroundColor: selected ? theme.selected : "transparent",
                  }}
                >
                  <Animated.View
                    style={{
                      transform: [{ scale: tab === "cart" ? cartScale : 1 }],
                    }}
                  >
                    <Ionicons
                      name={icons[index]}
                      color={theme.text}
                      size={22}
                    />
                  </Animated.View>
                  <Txt
                    style={{
                      textAlign: "center",
                      fontSize: 10,
                      lineHeight: 15,
                      fontWeight: selected ? "700" : "400",
                    }}
                  >
                    {t(tab)}
                    {tab === "cart" && count ? ` (${count})` : ""}
                  </Txt>
                </Pressable>
              );
            })}
          </Row>
        )}
      </View>
      <Modal
        visible={drawer}
        transparent
        animationType="none"
        onRequestClose={closeDrawer}
        onShow={() => AccessibilityInfo.announceForAccessibility(t("menu"))}
      >
        <View
          style={{
            flex: 1,
            flexDirection: drawerEdge === "right" ? "row-reverse" : "row",
            backgroundColor: theme.overlay,
          }}
        >
          <Pressable
            testID="drawer-backdrop"
            accessibilityLabel={t("close")}
            onPress={closeDrawer}
            style={StyleSheet.absoluteFill}
          />
          <Animated.View
            testID="drawer-panel"
            accessibilityViewIsModal
            style={{
              width: "86%",
              maxWidth: 360,
              backgroundColor: theme.card,
              transform: [
                {
                  translateX: drawerAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [drawerEdge === "right" ? 360 : -360, 0],
                  }),
                },
              ],
            }}
          >
            <SafeAreaView style={{ flex: 1 }}>
              <ScrollView contentContainerStyle={{ padding: 20, gap: 20 }}>
                <Row style={{ justifyContent: "space-between" }}>
                  <Txt title>{t("menu")}</Txt>
                  <Button label={t("close")} secondary onPress={closeDrawer} />
                </Row>
                <Image
                  source={logo}
                  style={{
                    width: 70,
                    height: 70,
                    borderRadius: 17,
                    alignSelf: rtl ? "flex-end" : "flex-start",
                  }}
                />
                {(["recipes", "favorites", "history", "offers"] as const).map(
                  (key) => (
                    <Button
                      key={key}
                      label={t(key)}
                      secondary
                      icon={destinationIcons[key]}
                      onPress={() => {
                        go(key);
                        closeDrawer();
                      }}
                    />
                  ),
                )}
                <Button
                  secondary
                  label={t("changeLocation")}
                  onPress={() => {
                    go("location");
                    closeDrawer();
                  }}
                />
                <Button
                  secondary
                  label={t("signOut")}
                  onPress={() => {
                    closeDrawer();
                    void signOut();
                  }}
                />
                <Txt title>{t("language")}</Txt>
                <Row>
                  {(["ar", "de", "en"] as const).map((language) => (
                    <Button
                      key={language}
                      label={
                        { ar: "العربية", de: "Deutsch", en: "English" }[
                          language
                        ]
                      }
                      secondary
                      selected={state.language === language}
                      onPress={() => {
                        update((s) => ({ ...s, language }));
                        notify(translate(language, "preferenceSaved"));
                      }}
                    />
                  ))}
                </Row>
                <Txt title>{t("appearance")}</Txt>
                <Row>
                  {(["system", "light", "dark"] as const).map((mode) => (
                    <Button
                      key={mode}
                      label={t(mode === "light" ? "lightTheme" : mode)}
                      secondary
                      selected={state.theme === mode}
                      onPress={() => {
                        update((s) => ({ ...s, theme: mode }));
                        notify(t("preferenceSaved"));
                      }}
                    />
                  ))}
                </Row>
              </ScrollView>
              {!!notice && (
                <View style={{ padding: 16, backgroundColor: theme.selected }}>
                  <Txt accessibilityLiveRegion="polite">{notice}</Txt>
                </View>
              )}
            </SafeAreaView>
          </Animated.View>
        </View>
      </Modal>
      {!!notice && !product && !drawer && (
        <Animated.View
          pointerEvents="none"
          style={{
            position: "absolute",
            bottom: 100 + insets.bottom,
            left: 16,
            right: 16,
            maxWidth: 580,
            alignSelf: "center",
            borderRadius: 16,
            padding: 15,
            backgroundColor: theme.primary,
            opacity: toastAnim,
            transform: [
              {
                translateY: toastAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: [12, 0],
                }),
              },
            ],
          }}
        >
          <Txt
            accessibilityLiveRegion="polite"
            style={{ color: theme.onPrimary, fontWeight: "700" }}
          >
            {notice}
          </Txt>
        </Animated.View>
      )}
      {intro && <Intro done={finishIntro} />}
    </SafeAreaView>
  );
}
export default function App() {
  return (
    <SafeAreaProvider>
      <StoreProvider>
        <Application />
      </StoreProvider>
    </SafeAreaProvider>
  );
}
