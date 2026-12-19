import { ExpoConfig, ConfigContext } from "expo/config";
export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: config.name ?? "Bon & Bondoq",
  slug: config.slug ?? "bon-bondoq-demo",
  extra: {
    ...config.extra,
    ...(process.env.EXPO_PUBLIC_EAS_PROJECT_ID ? {eas:{projectId:process.env.EXPO_PUBLIC_EAS_PROJECT_ID}} : {}),
    googleMapsConfigured: !!process.env.GOOGLE_MAPS_ANDROID_API_KEY,
  },
  android: {...config.android, ...(process.env.GOOGLE_SERVICES_JSON ? {googleServicesFile:process.env.GOOGLE_SERVICES_JSON}: {})},
  plugins: [
    "expo-secure-store",
    ["expo-camera",{cameraPermission:"Allow Bon & Bondoq to scan your paid receipt QR.",recordAudioAndroid:false}],
    ...(config.plugins ?? []),
    [
      "expo-asset",
      {
        assets: [
          "./assets/hazelnut-opening.mp4",
          "./assets/hazelnut-opening-cover.jpg",
          "./assets/hero.mp4",
          "./assets/hero-cover.jpg",
          "./assets/logo.png",
        ],
      },
    ],
    [
      "react-native-maps",
      { androidGoogleMapsApiKey: process.env.GOOGLE_MAPS_ANDROID_API_KEY },
    ],
    ["expo-notifications", { color: "#17143F" }],
  ],
});
