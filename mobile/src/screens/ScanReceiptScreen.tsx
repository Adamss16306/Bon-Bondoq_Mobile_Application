import React, { useRef, useState } from "react";
import { Linking, View } from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";
import { useStore } from "../state/store";
import { ApiError } from "../services/api";
import { errorKey } from "../i18n";
import { Button, Card, Txt } from "../components/ui";
export function ScanReceiptScreen() {
  const { t, state, claimReceipt } = useStore();
  const [permission, requestPermission] = useCameraPermissions();
  const lock = useRef(false);
  const [result, setResult] = useState<any>(null),
    [error, setError] = useState(""),
    [pending, setPending] = useState("");
  async function claim(data: string) {
    if (lock.current) return;
    lock.current = true;
    setError("");
    const token = data.startsWith("bonbondoq:receipt:") ? data.slice(18) : "";
    setPending(data);
    try {
      if (!/^[A-Za-z0-9_-]{43}$/.test(token))
        throw new ApiError("claimInvalid");
      setResult(await claimReceipt(token));
    } catch (e) {
      setError(e instanceof ApiError ? e.code : "tryAgain");
    }
  }
  return (
    <Card>
      <Txt title>{t("scanReceipt")}</Txt>
      <Txt>{t("paidPurchaseInfo")}</Txt>
      {!permission?.granted ? (
        <>
          <Txt>
            {t(
              permission?.canAskAgain === false
                ? "cameraDenied"
                : "cameraExplain",
            )}
          </Txt>
          <Button
            label={t(
              permission?.canAskAgain === false
                ? "openSettings"
                : "allowCamera",
            )}
            onPress={() => {
              if (permission?.canAskAgain === false)
                void Linking.openSettings();
              else void requestPermission();
            }}
          />
        </>
      ) : !result && !error ? (
        <View style={{ height: 360 }}>
          <CameraView
            style={{ flex: 1 }}
            facing="back"
            barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
            onBarcodeScanned={({ data }) => void claim(data)}
          />
        </View>
      ) : null}
      {result && (
        <>
          <Txt>
            {t(result.repeated ? "claimRepeated" : "claimSuccess")}:{" "}
            {result.points} {t("points")}
          </Txt>
          <Txt title>
            {state.points} {t("points")}
          </Txt>
        </>
      )}
      {!!error && <Txt tone="error">{t(errorKey(error))}</Txt>}
      {error === "offline" && (
        <Button
          label={t("retry")}
          onPress={() => {
            lock.current = false;
            void claim(pending);
          }}
        />
      )}
      {!!(result || error) && (
        <Button
          label={t("scanAgain")}
          onPress={() => {
            lock.current = false;
            setResult(null);
            setError("");
            setPending("");
          }}
        />
      )}
    </Card>
  );
}
