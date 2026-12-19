import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  View,
  TextInputProps,
  useWindowDimensions,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { logo } from "../assets";
import { useStore } from "../state/store";
import { Button, Field, Row, Txt } from "../components/ui";
import {
  AuthMode,
  Credentials,
  fieldsByMode,
  normalizeEmail,
  passwordStrength,
  validateField,
} from "../auth";
import { api, ApiError } from "../services/api";
import { errorKey, MessageKey } from "../i18n";

const empty: Credentials = {
  name: "",
  email: "",
  phone: "",
  password: "",
  confirmPassword: "",
  code: "",
};
const labels = {
  name: "fullName",
  email: "email",
  phone: "phoneNumber",
  password: "password",
  confirmPassword: "repeatPassword",
  code: "resetCode",
} as const;
const auto: Record<keyof Credentials, TextInputProps["autoComplete"]> = {
  name: "name",
  email: "email",
  phone: "tel",
  password: "current-password",
  confirmPassword: "new-password",
  code: "one-time-code",
};
export function SignInScreen() {
  const {
    state,
    theme,
    update,
    t,
    signIn,
    authError,
    notify,
    reducedMotion,
    rtl,
  } = useStore();
  const { offerId } = useLocalSearchParams<{ offerId?: string }>();
  const [mode, setMode] = useState<AuthMode>("login"),
    [data, setData] = useState(empty),
    [touched, setTouched] = useState<
      Partial<Record<keyof Credentials, boolean>>
    >({}),
    [shown, setShown] = useState<Partial<Record<keyof Credentials, boolean>>>(
      {},
    ),
    [focus, setFocus] = useState(""),
    [busy, setBusy] = useState(false),
    [domain, setDomain] = useState<string>(),
    [failure, setFailure] = useState(""),
    [useAuthError, setUseAuthError] = useState(true),
    [success, setSuccess] = useState(false);
  const lock = useRef(false),
    [opacity] = useState(() => new Animated.Value(1));
  useEffect(() => {
    void api("/auth-config")
      .then((r) => setDomain(r.adminDomain))
      .catch(() => {});
  }, []);
  useEffect(() => {
    if (reducedMotion) {
      opacity.setValue(1);
      return;
    }
    opacity.setValue(0.5);
    const anim = Animated.timing(opacity, {
      toValue: 1,
      duration: 220,
      useNativeDriver: Platform.OS !== "web",
    });
    anim.start();
    return () => anim.stop();
  }, [mode, reducedMotion, opacity]);
  const fields = fieldsByMode[mode],
    register = mode === "register",
    login = mode === "login",
    forgot = mode === "forgot";
  const { height } = useWindowDimensions();
  const compact = login && height < 680;
  const logoSize = compact ? 56 : login ? 86 : 64;
  function change(next: AuthMode) {
    setMode(next);
    setData({ ...empty, email: data.email });
    setShown({});
    setTouched({});
    setFailure("");
    setUseAuthError(false);
    setSuccess(false);
  }
  async function submit() {
    if (lock.current) return;
    setTouched(Object.fromEntries(fields.map((k) => [k, true])));
    if (fields.some((k) => validateField(k, data, mode, domain))) return;
    lock.current = true;
    setBusy(true);
    setFailure("");
    setUseAuthError(false);
    setSuccess(false);
    try {
      const email = normalizeEmail(data.email);
      if (forgot) {
        await api("/forgot", { email });
        change("reset");
        return;
      }
      if (mode === "reset") {
        await api("/reset", {
          code: data.code.trim(),
          password: data.password,
          confirmPassword: data.confirmPassword,
        });
        change("login");
        setSuccess(true);
        return;
      }
      const user = await signIn(
        email,
        data.password,
        register
          ? {
              name: data.name.trim(),
              phone: data.phone,
              confirmPassword: data.confirmPassword,
            }
          : undefined,
      );
      if (!user) {
        setUseAuthError(true);
        return;
      }
      if (register) notify(t("createdAccount"));
      router.replace(
        user.role === "admin"
          ? "/admin/offers"
          : offerId
            ? { pathname: "/offers", params: { offerId } }
            : "/",
      );
    } catch (e) {
      setFailure(e instanceof ApiError ? e.code : "tryAgain");
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  const strength = passwordStrength(data.password);
  const error = failure || (useAuthError ? authError : "");
  const link = (label: string, target: AuthMode) => (
    <Pressable
      accessibilityRole="button"
      disabled={busy}
      onPress={() => change(target)}
      style={{ minHeight: 44, justifyContent: "center", paddingHorizontal: 3 }}
    >
      <Txt
        style={{
          fontWeight: "700",
          textDecorationLine: "underline",
          color: theme.primary,
        }}
      >
        {label}
      </Txt>
    </Pressable>
  );
  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      style={{ width: "100%", maxWidth: 460, alignSelf: "center" }}
    >
      <Row
        style={{ justifyContent: "space-between", flexWrap: "nowrap", gap: 4 }}
      >
        {(["ar", "de", "en"] as const).map((language) => (
          <Pressable
            key={language}
            accessibilityRole="button"
            accessibilityState={{ selected: state.language === language }}
            disabled={busy}
            style={{
              minHeight: 44,
              justifyContent: "center",
              paddingHorizontal: 7,
              borderBottomWidth: 2,
              borderBottomColor:
                state.language === language ? theme.gold : "transparent",
            }}
            onPress={() => update((s) => ({ ...s, language }))}
          >
            <Txt
              style={{
                fontSize: 13,
                fontWeight: state.language === language ? "700" : "400",
              }}
            >
              {{ ar: "العربية", de: "Deutsch", en: "English" }[language]}
            </Txt>
          </Pressable>
        ))}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("authTheme")}
          onPress={() =>
            update((s) => ({
              ...s,
              theme: theme.background === "#100F22" ? "light" : "dark",
            }))
          }
          style={{
            width: 40,
            height: 44,
            justifyContent: "center",
            alignItems: "center",
          }}
        >
          <Ionicons
            name={
              theme.background === "#100F22" ? "sunny-outline" : "moon-outline"
            }
            color={theme.text}
            size={20}
          />
        </Pressable>
      </Row>
      <Animated.View
        style={{
          opacity,
          gap: compact ? 8 : 16,
          paddingVertical: compact ? 6 : 16,
        }}
      >
        <View style={{ alignItems: "center", gap: compact ? 2 : 6 }}>
          <Image
            source={logo}
            accessibilityLabel="Bon & Bondoq"
            style={{
              width: logoSize,
              height: logoSize,
              borderRadius: 19,
            }}
          />
          <Txt style={{ letterSpacing: 2.7, fontSize: 11, fontWeight: "700" }}>
            BON &amp; BONDOQ
          </Txt>
          <Txt
            accessibilityRole="header"
            title
            style={{ textAlign: "center", fontSize: 26 }}
          >
            {t(
              login ? "welcomeBack" : register ? "createAccount" : "resetTitle",
            )}
          </Txt>
          <Txt
            tone="muted"
            style={{
              textAlign: "center",
              ...(compact && { fontSize: 12, lineHeight: 18 }),
            }}
          >
            {t(
              login
                ? "coffeeWelcome"
                : register
                  ? process.env.EXPO_PUBLIC_CLASSROOM === "1"
                    ? "classroomHint"
                    : "joinUs"
                  : forgot
                    ? "resetInfo"
                    : "useCode",
            )}
          </Txt>
        </View>
        <View
          style={{
            padding: compact ? 12 : 18,
            borderRadius: 24,
            borderWidth: 1,
            borderColor: theme.border,
            backgroundColor: theme.card,
            gap: compact ? 10 : 14,
          }}
        >
          {fields.map((k) => {
            const secret = k === "password" || k === "confirmPassword";
            const problem = touched[k]
              ? validateField(k, data, mode, domain)
              : undefined;
            const label = t(
              k === "password" && mode === "reset" ? "newPassword" : labels[k],
            );
            const ltr = k !== "name";
            return (
              <View key={mode + k} style={{ gap: 4 }}>
                <Txt style={{ fontWeight: "700", fontSize: 13 }}>{label}</Txt>
                <View style={{ justifyContent: "center" }}>
                  <Field
                    testID={mode + "-" + k}
                    accessibilityLabel={label}
                    editable={!busy}
                    aria-invalid={!!problem}
                    value={data[k]}
                    autoComplete={
                      k === "password" && !login ? "new-password" : auto[k]
                    }
                    importantForAutofill="yes"
                    autoCorrect={false}
                    autoCapitalize={k === "name" ? "words" : "none"}
                    keyboardType={
                      k === "email"
                        ? "email-address"
                        : k === "phone"
                          ? "phone-pad"
                          : "default"
                    }
                    secureTextEntry={secret && !shown[k]}
                    placeholder={k === "phone" ? "+49 151 12345678" : undefined}
                    style={{
                      minHeight: 50,
                      paddingRight: secret ? 48 : 13,
                      borderColor: problem
                        ? theme.error
                        : focus === k
                          ? theme.primary
                          : theme.border,
                      ...(ltr
                        ? { textAlign: "left", writingDirection: "ltr" }
                        : {}),
                    }}
                    onFocus={() => setFocus(k)}
                    onBlur={() => {
                      setFocus("");
                      setTouched((p) => ({ ...p, [k]: true }));
                    }}
                    onChangeText={(v) => {
                      setData((d) => ({ ...d, [k]: v }));
                      setFailure("");
                      setUseAuthError(false);
                      setTouched((p) => ({ ...p, [k]: true }));
                    }}
                    onSubmitEditing={k === fields.at(-1) ? submit : undefined}
                  />
                  {secret && (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={
                        t(shown[k] ? "hidePassword" : "showPassword") +
                        " · " +
                        label
                      }
                      onPress={() => setShown((p) => ({ ...p, [k]: !p[k] }))}
                      style={{
                        position: "absolute",
                        right: 1,
                        width: 46,
                        height: 46,
                        justifyContent: "center",
                        alignItems: "center",
                      }}
                    >
                      <Ionicons
                        name={shown[k] ? "eye-off-outline" : "eye-outline"}
                        size={21}
                        color={theme.muted}
                      />
                    </Pressable>
                  )}
                </View>
                {problem && (
                  <Txt tone="error" accessibilityLiveRegion="polite">
                    {t(problem)}
                  </Txt>
                )}
                {k === "password" && !login && (
                  <Row style={{ gap: 6 }}>
                    {[1, 2, 3].map((n) => (
                      <View
                        key={n}
                        style={{
                          flex: 1,
                          height: 4,
                          borderRadius: 2,
                          backgroundColor:
                            n > strength
                              ? theme.border
                              : strength === 3
                                ? theme.success
                                : strength === 1
                                  ? theme.error
                                  : theme.gold,
                        }}
                      />
                    ))}
                    <Txt tone="muted" style={{ fontSize: 12 }}>
                      {t(
                        (
                          [
                            "passwordHint",
                            "weakPassword",
                            "fairPassword",
                            "strongPassword",
                          ] as MessageKey[]
                        )[strength],
                      )}
                    </Txt>
                  </Row>
                )}
              </View>
            );
          })}
          {login && (
            <View
              style={{
                alignSelf: rtl ? "flex-start" : "flex-end",
                marginVertical: compact ? -6 : -9,
              }}
            >
              {link(t("forgotPassword"), "forgot")}
            </View>
          )}
          {!!error && (
            <Txt tone="error" accessibilityRole="alert">
              {t(errorKey(error))}
            </Txt>
          )}
          {success && (
            <Txt
              accessibilityLiveRegion="polite"
              style={{ color: theme.success }}
            >
              {t("resetDone")}
            </Txt>
          )}
          {busy && <ActivityIndicator color={theme.primary} />}
          <Button
            testID="auth-submit"
            disabled={busy}
            label={t(
              busy
                ? "working"
                : login
                  ? "signIn"
                  : register
                    ? "createAccount"
                    : forgot
                      ? "requestCode"
                      : "resetTitle",
            )}
            onPress={submit}
          />
          {forgot && link(t("haveCode"), "reset")}
        </View>
        <Row style={{ justifyContent: "center", gap: 4 }}>
          {(login || register) && (
            <Txt tone="muted">{t(login ? "noAccount" : "hasAccount")}</Txt>
          )}
          {login ? (
            <Button
              testID="auth-create-account"
              secondary
              disabled={busy}
              label={t("createAccount")}
              onPress={() => change("register")}
            />
          ) : (
            link(t("signIn"), "login")
          )}
        </Row>
      </Animated.View>
    </KeyboardAvoidingView>
  );
}
