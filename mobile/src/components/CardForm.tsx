import React, {
  forwardRef,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import { Image, TextInput, View } from "react-native";
import { logo } from "../assets";
import { useStore } from "../state/store";
import {
  CardError,
  CardField,
  SafeCard,
  cardBrand,
  cardFieldOrder,
  digits,
  emptyCard,
  formatCardNumber,
  formatExpiry,
  validateCard,
} from "../payments/card";
import { Field, Row, Txt } from "./ui";
export interface CardFormHandle {
  validate: () => SafeCard | undefined;
  clear: () => void;
}
// No raw card fields are passed to props, store, routes, notifications or analytics.
export const CardForm = forwardRef<CardFormHandle>(function CardForm(_, ref) {
  const { t, theme } = useStore();
  const [fields, setFields] = useState(emptyCard),
    [errors, setErrors] = useState<Partial<Record<CardField, CardError>>>({});
  // Stable refs support focusing the first invalid field after rendering errors.
  const inputs = useRef<
    Record<
      CardField,
      React.RefObject<React.ComponentRef<typeof TextInput> | null>
    >
  >({
    holder: React.createRef(),
    number: React.createRef(),
    expiry: React.createRef(),
    code: React.createRef(),
  });
  useImperativeHandle(
    ref,
    () => ({
      validate() {
        const result = validateCard(fields);
        setErrors(result.errors);
        const first = cardFieldOrder.find((key) => result.errors[key]);
        if (first)
          requestAnimationFrame(() => inputs.current[first].current?.focus());
        return result.card;
      },
      clear() {
        setFields(emptyCard());
        setErrors({});
      },
    }),
    [fields],
  );
  const brand = cardBrand(digits(fields.number));
  const labels = {
    holder: "cardholder",
    number: "cardNumber",
    expiry: "cardExpiry",
    code: "cardCode",
  } as const;
  return (
    <View testID="card-form" style={{ gap: 14 }}>
      <View
        testID="card-preview"
        style={{
          backgroundColor: "#17143F",
          borderColor: "#D6B675",
          borderWidth: 1,
          borderRadius: 22,
          padding: 20,
          gap: 14,
        }}
      >
        <Row style={{ justifyContent: "space-between" }}>
          <Image
            source={logo}
            style={{ width: 42, height: 42, borderRadius: 10 }}
          />
          <Txt style={{ color: "#E8CE91", fontWeight: "700" }}>
            BON & BONDOQ
          </Txt>
        </Row>
        <Txt
          style={{
            color: "#FFFFFF",
            fontSize: 22,
            writingDirection: "ltr",
            textAlign: "left",
          }}
        >
          ••••{" "}
          {digits(fields.number).length >= 4
            ? digits(fields.number).slice(-4)
            : "••••"}
        </Txt>
        <Txt
          style={{
            color: "#E8CE91",
            writingDirection: "ltr",
            textAlign: "left",
          }}
        >
          {brand ?? "Visa · Mastercard · American Express"}
        </Txt>
      </View>
      {cardFieldOrder.map((key) => (
        <View key={key} style={{ gap: 5 }}>
          <Txt style={{ fontWeight: "700" }}>{t(labels[key])}</Txt>
          <Field
            inputRef={inputs.current[key]}
            testID={`card-${key}`}
            accessibilityLabel={t(labels[key])}
            aria-invalid={!!errors[key]}
            aria-describedby={errors[key] ? `card-${key}-error` : undefined}
            value={fields[key]}
            placeholder={key === "expiry" ? "MM/YY" : undefined}
            keyboardType={key === "holder" ? "default" : "number-pad"}
            inputMode={key === "holder" ? "text" : "numeric"}
            autoComplete="off"
            importantForAutofill="noExcludeDescendants"
            textContentType="none"
            autoCorrect={false}
            spellCheck={false}
            autoCapitalize={key === "holder" ? "words" : "none"}
            secureTextEntry={key === "code"}
            maxLength={key === "holder" ? 80 : key === "number" ? 32 : 8}
            style={[
              key !== "holder" && {
                writingDirection: "ltr",
                textAlign: "left",
                fontFamily: "Manrope",
              },
              errors[key] && { borderColor: theme.error },
            ]}
            onChangeText={(value) => {
              setFields((previous) => ({
                ...previous,
                [key]:
                  key === "number"
                    ? formatCardNumber(value)
                    : key === "expiry"
                      ? formatExpiry(value)
                      : value,
              }));
              setErrors((previous) => ({ ...previous, [key]: undefined }));
            }}
          />
          {!!errors[key] && (
            <Txt
              nativeID={`card-${key}-error`}
              tone="error"
              accessibilityRole="alert"
            >
              {t(errors[key]!)}
            </Txt>
          )}
        </View>
      ))}
    </View>
  );
});
