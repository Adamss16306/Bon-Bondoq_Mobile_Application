import { createContext } from "react";
export const BackgroundActivity = createContext(true);
export const ScrollToTop = createContext<() => void>(() => {});
