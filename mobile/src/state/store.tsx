import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  AccessibilityInfo,
  AppState as NativeAppState,
  useColorScheme,
} from "react-native";
import { api, ApiError, sessionToken } from "../services/api";
import { AppState, Checkout } from "../types";
import { SafeCard } from "../payments/card";
import { cancelOffers, registeredDevice } from "../notifications/promotions";
import { hydrateState, initialState, STORAGE_KEY } from "./storage";
import { translate, MessageKey } from "../i18n";
import { themes } from "../theme";
function useStoreValue() {
  const [state, setState] = useState<AppState>(initialState);
  const [user, setUser] = useState<{
    id: string;
    email: string;
    fullName?: string | null;
    role: "admin" | "customer";
  } | null>(null);
  const userRef = useRef(user);
  const sessionEpoch = useRef(0);
  const userId = user?.id;
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState("");
  const current = useRef(state);
  const transaction = useRef(false);
  const [saving, setSaving] = useState(false);
  const [ready, setReady] = useState(false),
    [storageError, setStorageError] = useState(false);
  const [notice, setNotice] = useState("");
  const [noticeEpoch, setNoticeEpoch] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(true);
  const [motionReady, setMotionReady] = useState(false);
  const [active, setActive] = useState(
    NativeAppState.currentState === "active",
  );
  const queue = useRef(Promise.resolve()),
    noticeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scheme = useColorScheme();
  const theme =
    themes[
      state.theme === "system"
        ? scheme === "dark"
          ? "dark"
          : "light"
        : state.theme
    ];
  const install = useCallback((next: AppState) => {
    current.current = next;
    setState(next);
  }, []);
  const refresh = useCallback(async () => {
    await queue.current;
    if (transaction.current) return;
    const epoch = sessionEpoch.current,
      snapshot = current.current;
    const result = await api("/me");
    if (epoch !== sessionEpoch.current || transaction.current) return;
    userRef.current = result.user;
    setUser(result.user);
    if (snapshot === current.current) install(result.state);
    await AsyncStorage.setItem(
      STORAGE_KEY + ":" + result.user.id,
      JSON.stringify(result.state),
    );
  }, [install]);
  const hydrate = useCallback(async () => {
    try {
      // Only device preferences cross accounts. Anonymous financial history is never imported.
      const prefs = hydrateState(await AsyncStorage.getItem(STORAGE_KEY));
      install({
        ...initialState,
        language: prefs.language,
        theme: prefs.theme,
      });
      setReady(true); // Opening media never waits for online authentication.
      if (await sessionToken()) await refresh();
    } catch (e) {
      setAuthError(e instanceof ApiError ? e.code : "offline");
      if (e instanceof ApiError && e.status === 401) await sessionToken("");
    } finally {
      setReady(true);
      setAuthReady(true);
    }
  }, [install, refresh]);
  async function signIn(
    email: string,
    password: string,
    registration?: { name: string; phone: string; confirmPassword: string },
  ) {
    setAuthError("");
    sessionEpoch.current++;
    try {
      const result = registration
        ? await api("/register", {
            ...registration,
            email,
            password,
            language: state.language,
            theme: state.theme,
          })
        : await api("/login", { email, password });
      await sessionToken(result.token);
      userRef.current = result.user;
      setUser(result.user);
      install(result.state);
      setStorageError(false);
      await cancelOffers().catch(() => {});
      await AsyncStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          language: result.state.language,
          theme: result.state.theme,
        }),
      ).catch(() => {});
      return result.user as NonNullable<typeof user>;
    } catch (e) {
      setAuthError(e instanceof ApiError ? e.code : "tryAgain");
      return false;
    }
  }
  async function signOut() {
    sessionEpoch.current++;
    const priorId = userRef.current?.id;
    try {
      await queue.current;
      await api("/logout", { device: registeredDevice() });
    } catch {}
    await sessionToken("");
    await cancelOffers().catch(() => {});
    if (priorId)
      await AsyncStorage.removeItem(STORAGE_KEY + ":" + priorId).catch(
        () => {},
      );
    setStorageError(false);
    setAuthError("");
    if (noticeTimer.current) clearTimeout(noticeTimer.current);
    userRef.current = null;
    setUser(null);
    install({
      ...initialState,
      language: current.current.language,
      theme: current.current.theme,
    });
    setNotice("");
    await AsyncStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        language: current.current.language,
        theme: current.current.theme,
      }),
    ).catch(() => {});
  }
  // Hydration synchronizes React with the external device store, once before writes.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void hydrate();
  }, [hydrate]);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled()
      .then(setReducedMotion)
      .catch(() => setReducedMotion(true))
      .finally(() => setMotionReady(true));
    const motion = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      setReducedMotion,
    );
    const app = NativeAppState.addEventListener("change", (value) =>
      setActive(value === "active"),
    );
    return () => {
      motion.remove();
      app.remove();
      if (noticeTimer.current) clearTimeout(noticeTimer.current);
    };
  }, []);
  const persist = useCallback((next: AppState) => {
    const id = userRef.current?.id;
    queue.current = queue.current
      .catch(() => {})
      .then(async () => {
        if (id !== userRef.current?.id) return;
        // Per-account drafts are cached; authoritative points/orders always come from /me.
        await AsyncStorage.setItem(
          id ? STORAGE_KEY + ":" + id : STORAGE_KEY,
          JSON.stringify(next),
        );
        if (id && userRef.current?.role === "customer")
          await api("/draft", next, "PUT");
        await AsyncStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({ language: next.language, theme: next.theme }),
        );
        setStorageError(false);
      })
      .catch(() => setStorageError(true));
  }, []);
  const update = useCallback(
    (fn: (previous: AppState) => AppState) => {
      if (!ready || transaction.current) return;
      const next = fn(current.current);
      if (next === current.current) return;
      current.current = next;
      setState(next);
      persist(next);
    },
    [ready, persist],
  );
  const commit = useCallback(
    async (fn: (previous: AppState) => AppState) => {
      if (!ready || transaction.current) return false;
      transaction.current = true;
      setSaving(true);
      try {
        await queue.current;
        const next = fn(current.current);
        if (next === current.current) return false;
        // One durable snapshot contains the order, points and cleared cart.
        // No optimistic UI mutation is made for checkout.
        if (userRef.current?.id) await api("/draft", next, "PUT");
        await AsyncStorage.setItem(
          STORAGE_KEY + ":" + (userRef.current?.id ?? "guest"),
          JSON.stringify(next),
        );
        current.current = next;
        setState(next);
        setStorageError(false);
        return true;
      } catch {
        setStorageError(true);
        return false;
      } finally {
        transaction.current = false;
        setSaving(false);
      }
    },
    [ready],
  );
  async function purchase(checkout: Checkout, card?: SafeCard) {
    if (transaction.current || !userRef.current) throw new ApiError("tryAgain");
    transaction.current = true;
    setSaving(true);
    const id = userRef.current.id,
      epoch = sessionEpoch.current;
    try {
      await queue.current;
      const key = STORAGE_KEY + ":pending:" + id;
      const fingerprint = JSON.stringify([
        current.current.cart,
        checkout,
        current.current.activeOffer?.id,
      ]);
      let pending = JSON.parse((await AsyncStorage.getItem(key)) ?? "null");
      if (!pending || pending.fingerprint !== fingerprint) {
        pending = {
          fingerprint,
          id: `BB-${Date.now()}-${Math.random().toString(36).slice(2)}`,
        };
        await AsyncStorage.setItem(key, JSON.stringify(pending));
      }
      const result = await api("/orders", {
        id: pending.id,
        state: current.current,
        checkout,
        card,
      });
      // Server save succeeded: do not repeat checkout if the local cache write fails.
      if (userRef.current?.id !== id || epoch !== sessionEpoch.current)
        throw new ApiError("signInRequired");
      install(result.state);
      await AsyncStorage.removeItem(key).catch(() => {});
      await AsyncStorage.setItem(
        STORAGE_KEY + ":" + id,
        JSON.stringify(result.state),
      ).catch(() => {});
      return result.order;
    } finally {
      transaction.current = false;
      setSaving(false);
    }
  }
  async function claimReceipt(token: string) {
    if (transaction.current || !userRef.current) throw new ApiError("tryAgain");
    transaction.current = true;
    setSaving(true);
    const id = userRef.current.id,
      epoch = sessionEpoch.current;
    try {
      await queue.current;
      const result = await api("/claim", { token });
      if (userRef.current?.id !== id || epoch !== sessionEpoch.current)
        throw new ApiError("signInRequired");
      install(result.state);
      await AsyncStorage.setItem(
        STORAGE_KEY + ":" + id,
        JSON.stringify(result.state),
      ).catch(() => {});
      return result;
    } finally {
      transaction.current = false;
      setSaving(false);
    }
  }
  useEffect(() => {
    if (active && userId) {
      void refresh().catch(() => {});
    }
  }, [active, userId, refresh]); // server refresh after background/QR/admin changes
  const notify = useCallback((message: string) => {
    if (noticeTimer.current) clearTimeout(noticeTimer.current);
    setNotice(message);
    setNoticeEpoch((epoch) => epoch + 1);
    noticeTimer.current = setTimeout(() => {
      AccessibilityInfo.announceForAccessibility(message);
    }, 250);
  }, []);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 3800);
    return () => clearTimeout(timer);
  }, [notice, noticeEpoch]);
  const t = (key: MessageKey) => translate(state.language, key);
  const retryStorage = () =>
    transaction.current
      ? undefined
      : ready
        ? persist(current.current)
        : void hydrate();
  return {
    state,
    user,
    authReady,
    authError,
    signIn,
    signOut,
    refresh,
    purchase,
    claimReceipt,
    current,
    update,
    commit,
    saving,
    ready,
    storageError,
    retryStorage,
    notify,
    notice,
    theme,
    t,
    reducedMotion,
    motionReady,
    active,
    rtl: state.language === "ar",
  };
}
const StoreContext = createContext<ReturnType<typeof useStoreValue> | null>(
  null,
);
export function StoreProvider({ children }: { children: React.ReactNode }) {
  return (
    <StoreContext.Provider value={useStoreValue()}>
      {children}
    </StoreContext.Provider>
  );
}
export function useStore() {
  const store = useContext(StoreContext);
  if (!store) throw new Error("Missing StoreProvider");
  return store;
}
