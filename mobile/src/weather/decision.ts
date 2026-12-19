import { deliveryWeatherRules as rules } from "./config";
export interface Weather {
  observedAt: number;
  wind: number;
  gust: number;
  precipitation: number;
  code: number;
}
export type WeatherReason =
  | "weatherGood"
  | "weatherUnavailable"
  | "weatherStale"
  | "weatherWind"
  | "weatherRain"
  | "weatherStorm";
export function weatherDecision(
  w: Weather | null,
  now = Date.now(),
): WeatherReason {
  if (
    !w ||
    ![w.observedAt, w.wind, w.gust, w.precipitation, w.code].every(
      Number.isFinite,
    ) ||
    Math.min(w.wind, w.gust, w.precipitation, w.code) < 0
  )
    return "weatherUnavailable";
  if (now - w.observedAt > rules.maxAgeMs || w.observedAt > now + 60_000)
    return "weatherStale";
  if ([95, 96, 99].includes(w.code)) return "weatherStorm";
  if (w.wind >= rules.windKmh || w.gust >= rules.gustKmh) return "weatherWind";
  if (w.precipitation >= rules.precipitationMm) return "weatherRain";
  return "weatherGood";
}
