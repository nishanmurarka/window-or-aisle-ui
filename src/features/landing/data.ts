export interface DepartureEntry {
  id: string;
  initials: string;
  tone: "crimson" | "champagne" | "slate";
  name: string;
  route: string;
  departure: string;
  flight: string;
  note: string;
}

export const CORRIDORS = [
  "BLR — DEL",
  "BOM — GOI",
  "DEL — DXB",
  "MAA — SIN",
  "HYD — LHR",
  "CCU — BLR",
] as const;

export const DEPARTURE_ENTRIES: DepartureEntry[] = [
  {
    id: "ananya",
    initials: "AR",
    tone: "champagne",
    name: "Ananya Rao",
    route: "BLR → DEL",
    departure: "18 Jan · 14:35",
    flight: "6E 214",
    note: "Product meetup in Delhi. Open to filter coffee at T2 or splitting a South Delhi cab.",
  },
  {
    id: "rohan",
    initials: "RK",
    tone: "slate",
    name: "Rohan Kulkarni",
    route: "BOM → BLR",
    departure: "19 Jan · 08:15",
    flight: "AI 504",
    note: "Monday commuter. Always happy to trade book picks or share an Indiranagar shuttle.",
  },
  {
    id: "meera",
    initials: "MN",
    tone: "crimson",
    name: "Meera Nair",
    route: "DEL → GOI",
    departure: "20 Jan · 11:50",
    flight: "UK 845",
    note: "Workation week in North Goa. Looking for fellow remote folks near Assagao.",
  },
];

export const PROCESS_STEPS = [
  {
    num: "01",
    title: "Add your flight",
    text: "Search by route or flight number and departure date to pick your exact flight.",
  },
  {
    num: "02",
    title: "Verify your ticket",
    text: "Upload a PDF, JPG, or PNG boarding pass to match your flight number, route, and date. Passenger name and PNR are ignored during scanning.",
  },
  {
    num: "03",
    title: "See who's on your flight.",
    text: "Browse eligible visible people on the same flight, pick an optional travel vibe, and decide whether your profile is visible.",
  },
] as const;
