import { BranchId } from "../types";
export interface MapLocation {
  id: string;
  name: string;
  label: string;
  latitude: number;
  longitude: number;
  kind: "pickup" | "delivery";
  branchId?: BranchId;
  source: string;
}
// Landmarks verified on 2026-12-06. Pickup markers are deliberately fictional
// demo locations at these landmarks, NOT evidence of shops at these addresses.
export const locations: MapLocation[] = [
  {
    id: "mitte",
    name: "Mitte",
    label: "Rotes Rathaus · Berlin",
    latitude: 52.5183,
    longitude: 13.4085,
    kind: "pickup",
    branchId: "mitte",
    source: "https://en.wikipedia.org/wiki/Rotes_Rathaus",
  },
  {
    id: "kreuzberg",
    name: "Kreuzberg",
    label: "Kottbusser Tor · Berlin",
    latitude: 52.49917,
    longitude: 13.41806,
    kind: "pickup",
    branchId: "kreuzberg",
    source: "https://en.wikipedia.org/wiki/Kottbusser_Tor_(Berlin_U-Bahn)",
  },
  {
    id: "charlottenburg",
    name: "Charlottenburg",
    label: "Ernst-Reuter-Platz · Berlin",
    latitude: 52.51264,
    longitude: 13.32189,
    kind: "pickup",
    branchId: "charlottenburg",
    source: "https://en.wikipedia.org/wiki/Ernst-Reuter-Platz",
  },
  {
    id: "alexanderplatz",
    name: "Alexanderplatz",
    label: "Alexanderplatz · 10178",
    latitude: 52.5217,
    longitude: 13.4136,
    kind: "delivery",
    source: "https://en.wikipedia.org/wiki/Alexanderplatz",
  },
  {
    id: "hackescher-markt",
    name: "Hackescher Markt",
    label: "Hackescher Markt · 10178",
    latitude: 52.5233,
    longitude: 13.4028,
    kind: "delivery",
    source: "https://en.wikipedia.org/wiki/Hackescher_Markt",
  },
];
