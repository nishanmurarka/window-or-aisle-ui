import type { IconName } from "@/components";

export type SeatMood = "window" | "aisle";

export interface SamplePass {
  id: string;
  initials: string;
  tone: "crimson" | "champagne" | "slate";
  name: string;
  route: string;
  dateTime: string;
  flight: string;
  seat: string;
  seatMood: SeatMood;
  note: string;
}

export const ROUTE_CORRIDORS = [
  "BLR → DEL",
  "BOM → GOI",
  "DEL → DXB",
  "MAA → SIN",
  "HYD → LHR",
  "CCU → BLR",
  "PNQ → DEL",
  "BOM → BLR",
] as const;

export const SAMPLE_PASSES: SamplePass[] = [
  {
    id: "ananya",
    initials: "AR",
    tone: "crimson",
    name: "Ananya Rao",
    route: "BLR → DEL",
    dateTime: "18 Jan · 14:35",
    flight: "6E 214",
    seat: "14A",
    seatMood: "window",
    note: "Flying up for a product meetup. Happy to grab filter coffee at T2 before boarding or split a cab into South Delhi.",
  },
  {
    id: "rohan",
    initials: "RK",
    tone: "slate",
    name: "Rohan Kulkarni",
    route: "BOM → BLR",
    dateTime: "19 Jan · 08:15",
    flight: "AI 504",
    seat: "11C",
    seatMood: "aisle",
    note: "Regular Monday morning commuter. Always up for swapping book recommendations or sharing an Indiranagar shuttle.",
  },
  {
    id: "meera",
    initials: "MN",
    tone: "champagne",
    name: "Meera Nair",
    route: "DEL → GOI",
    dateTime: "20 Jan · 11:50",
    flight: "UK 845",
    seat: "07F",
    seatMood: "window",
    note: "Solo workation to North Goa. Looking for fellow remote workers to co-work with near Assagao this week.",
  },
];

export const ONBOARDING_STEPS: {
  num: string;
  title: string;
  text: string;
  icon: IconName;
}[] = [
  {
    num: "01",
    title: "Drop your route",
    text: "Add your origin, destination, airline, and departure time—no booking reference or private PNR required.",
    icon: "ticket",
  },
  {
    num: "02",
    title: "Spot overlapping flyers",
    text: "Discover verified profiles travelling along the same corridor and date before you even leave for the airport.",
    icon: "users",
  },
  {
    num: "03",
    title: "Say hi on your terms",
    text: "Connect for terminal coffee, lounge company, or a shared airport cab—privacy-first and calm by design.",
    icon: "shield",
  },
];
