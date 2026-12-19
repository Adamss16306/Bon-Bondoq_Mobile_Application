import * as Notifications from "expo-notifications";
import { AndroidImportance, IosAuthorizationStatus } from "expo-notifications";
import { Platform } from "react-native";
import { Language } from "../types";
import Constants from "expo-constants";
import { api } from "../services/api";
import { demoOffer } from "../data/offer";
let deviceToken = "";
export const registeredDevice = () => deviceToken;
export async function registerIfPermitted() {
  const permission = await Notifications.getPermissionsAsync();
  if (permission.granted) await registerDevice();
}
export async function registerDevice() {
  const projectId =
    Constants.expoConfig?.extra?.eas?.projectId ??
    Constants.easConfig?.projectId;
  if (!projectId) throw new Error("notificationFailed");
  deviceToken = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
  await api("/device", { token: deviceToken });
}
export const supported = true;
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});
export async function requestOfferPermission() {
  if (Platform.OS === "android")
    await Notifications.setNotificationChannelAsync("offers", {
      name: "Bon & Bondoq offers",
      importance: AndroidImportance.DEFAULT,
    });
  let status = await Notifications.getPermissionsAsync();
  if (!status.granted && status.canAskAgain)
    status = await Notifications.requestPermissionsAsync();
  return (
    status.granted || status.ios?.status === IosAuthorizationStatus.PROVISIONAL
  );
}
// Retained interface for migration tests; automatic local offers are retired.
export async function scheduleOffer(_language: Language) {
  throw new Error("Admin publication required");
}
export async function cancelOffers() {
  const pending = await Notifications.getAllScheduledNotificationsAsync();
  for (const n of pending)
    if (
      n.content.data?.offerId === demoOffer.id ||
      n.identifier === demoOffer.notificationId
    )
      await Notifications.cancelScheduledNotificationAsync(n.identifier);
}
export function subscribeOfferTap(open: (offerId: string) => void) {
  let lastId = "";
  const handle = (r: Notifications.NotificationResponse | null) => {
    // Re-enabling offers reuses the schedule identifier. Deduplicate a response,
    // not all future deliveries of that identifier in this app session.
    const responseId = r
      ? `${r.notification.request.identifier}:${r.notification.date}:${r.actionIdentifier}`
      : "";
    if (
      !r ||
      typeof r.notification.request.content.data?.offerId !== "string" ||
      lastId === responseId
    )
      return;
    lastId = responseId;
    open(String(r.notification.request.content.data.offerId));
    void Notifications.clearLastNotificationResponseAsync();
  };
  const subscription =
    Notifications.addNotificationResponseReceivedListener(handle);
  // Also handles a notification that launched the terminated app.
  handle(Notifications.getLastNotificationResponse());
  return () => subscription.remove();
}
