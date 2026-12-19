import React from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  TextProps,
  View,
  ViewProps,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useStore } from "../state/store";
export function Txt({
  style,
  tone,
  title,
  ...props
}: TextProps & { tone?: "muted" | "error"; title?: boolean }) {
  const { theme, rtl } = useStore();
  return (
    <Text
      {...props}
      style={[
        {
          color: tone ? theme[tone] : theme.text,
          fontFamily: rtl ? "Arabic" : "Manrope",
          fontSize: title ? 22 : 14,
          lineHeight: title ? 32 : 23,
          fontWeight: title ? "700" : "400",
          textAlign: rtl ? "right" : "left",
          writingDirection: rtl ? "rtl" : "ltr",
          flexShrink: 1,
        },
        style,
      ]}
    />
  );
}
export function Row({ style, ...props }: ViewProps) {
  const { rtl } = useStore();
  return (
    <View
      {...props}
      style={[
        {
          flexDirection: rtl ? "row-reverse" : "row",
          alignItems: "center",
          gap: 10,
          flexWrap: "wrap",
        },
        style,
      ]}
    />
  );
}
export function Card({ style, ...props }: ViewProps) {
  const { theme } = useStore();
  return (
    <View
      {...props}
      style={[
        {
          padding: 18,
          borderRadius: 24,
          borderWidth: 1,
          borderColor: theme.border,
          backgroundColor: theme.card,
          gap: 12,
        },
        style,
      ]}
    />
  );
}
export function Button({
  label,
  onPress,
  secondary,
  gold,
  selected,
  disabled,
  icon,
  testID,
  accessibilityLabel,
}: {
  label: string;
  onPress: () => void;
  secondary?: boolean;
  gold?: boolean;
  selected?: boolean;
  disabled?: boolean;
  icon?: React.ComponentProps<typeof Ionicons>["name"];
  testID?: string;
  accessibilityLabel?: string;
}) {
  const { theme, rtl } = useStore();
  const backgroundColor = gold
    ? theme.gold
    : selected
      ? theme.selected
      : secondary
        ? theme.field
        : theme.primary;
  const color = gold
    ? theme.onGold
    : selected || secondary
      ? theme.text
      : theme.onPrimary;
  return (
    <Pressable
      testID={testID}
      aria-disabled={!!disabled}
      aria-pressed={!!selected}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled, selected: !!selected }}
      accessibilityLabel={accessibilityLabel ?? label}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        backgroundColor,
        opacity: disabled ? 0.45 : pressed ? 0.75 : 1,
        minHeight: 46,
        borderRadius: 13,
        paddingHorizontal: 15,
        paddingVertical: 11,
        borderWidth: secondary || selected ? 1 : 0,
        borderColor: selected ? theme.primary : theme.border,
        alignItems: "center",
        justifyContent: "center",
        flexDirection: rtl ? "row-reverse" : "row",
        gap: 8,
        flexShrink: 1,
      })}
    >
      {icon && (
        <Ionicons testID={`icon-${icon}`} name={icon} size={19} color={color} />
      )}
      <Txt
        style={{
          color,
          fontWeight: "700",
          textAlign: "center",
          fontSize: 13,
          lineHeight: 21,
        }}
      >
        {label}
      </Txt>
    </Pressable>
  );
}
export function Field({
  inputRef,
  ...props
}: TextInputProps & {
  inputRef?: React.Ref<React.ComponentRef<typeof TextInput>>;
}) {
  const { theme, rtl } = useStore();
  return (
    <TextInput
      ref={inputRef}
      {...props}
      placeholderTextColor={theme.muted}
      style={[
        styles.field,
        {
          color: theme.text,
          backgroundColor: theme.field,
          borderColor: theme.border,
          textAlign: rtl ? "right" : "left",
          writingDirection: rtl ? "rtl" : "ltr",
          fontFamily: rtl ? "Arabic" : "Manrope",
        },
        props.style,
      ]}
    />
  );
}
export function Choice({
  label,
  selected,
  onPress,
  disabled,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  disabled?: boolean;
}) {
  const { theme } = useStore();
  return (
    <Pressable
      accessibilityRole="radio"
      aria-checked={selected}
      accessibilityLabel={label}
      accessibilityState={{ checked: selected, disabled: !!disabled }}
      onPress={onPress}
      disabled={disabled}
      style={{
        borderWidth: 1,
        borderColor: selected ? theme.primary : theme.border,
        backgroundColor: selected ? theme.selected : theme.field,
        padding: 14,
        borderRadius: 13,
        opacity: disabled ? 0.5 : 1,
        minHeight: 52,
      }}
    >
      <Row style={{ flexWrap: "nowrap" }}>
        <Ionicons
          name={selected ? "radio-button-on" : "radio-button-off"}
          color={theme.text}
          size={21}
        />
        <Txt style={{ fontWeight: "700" }}>{label}</Txt>
      </Row>
    </Pressable>
  );
}
const styles = StyleSheet.create({
  field: {
    minHeight: 50,
    borderRadius: 13,
    borderWidth: 1,
    padding: 13,
    fontSize: 15,
  },
});
