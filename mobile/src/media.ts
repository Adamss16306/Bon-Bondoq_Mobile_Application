import { ImageSourcePropType } from "react-native";
// Static require entries are replaced with generated local files when available.
export const media: {
  pour: number | null;
  hero: number | null;
  pourCover: ImageSourcePropType;
  heroCover: ImageSourcePropType;
} = {
  pour: require("../assets/hazelnut-opening.mp4"),
  hero: require("../assets/hero.mp4"),
  pourCover: require("../assets/hazelnut-opening-cover.jpg"),
  heroCover: require("../assets/hero-cover.jpg"),
};
