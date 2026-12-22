export type SeatMood = "window" | "aisle";

export interface DepartureEntry {
  id: string;
  initials: string;
  tone: "crimson" | "champagne" | "slate";
  name: string;
  route: string;
  departure: string;
  flight: string;
  seat: string;
  seatMood: SeatMood;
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
    seat: "14A",
    seatMood: "window",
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
    seat: "11C",
    seatMood: "aisle",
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
    seat: "07F",
    seatMood: "window",
    note: "Workation week in North Goa. Looking for fellow remote folks near Assagao.",
  },
];

export const PROCESS_STEPS = [
  {
    num: "01",
    title: "Add your route",
    text: "Enter your origin, destination, airline, and departure time. No booking reference or PNR is ever requested.",
  },
  {
    num: "02",
    title: "Match on overlapping flights",
    text: "See verified fellow travellers heading along the same corridor and date before you leave for the terminal.",
  },
  {
    num: "03",
    title: "Connect on your terms",
    text: "Reach out for pre-boarding coffee, lounge company, or a shared airport transfer with quiet mutual opt-in.",
  },
] as const;
