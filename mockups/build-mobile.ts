// Builds mobile.html and the original four directions in mobile-directions.html.
// Same fictional week as the desktop mockups and fixtures: today is Wednesday 2 December
// 2026 at 10:40 in Barcelona. Weeks start on Sunday and events are filled blocks, as in the app.
// Run with: node build-mobile.ts (add --pages to also write one page per direction).
import { readFileSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { homedir } from "node:os"

const here = dirname(fileURLToPath(import.meta.url))

// ---------- Palette (Tailwind stone, as in the app) ----------

const S = {
  s50: "#fafaf9",
  s100: "#f5f5f4",
  s200: "#e7e5e4",
  s300: "#d6d3d1",
  s400: "#a8a29e",
  s500: "#78716c",
  s600: "#57534e",
  s700: "#44403c",
  s900: "#1c1917",
}
const CAL = {
  herb: "#2563eb",
  personal: "#16a34a",
  holiday: "#d97706",
  us: S.s400,
  team: "#7c3aed",
  family: "#ea580c",
}
const NOWC = "#ef4444"
const SUN = "#f5b80f"
const RAIN = "#2f7de1"

// ---------- Fictional data: day 0 is Sunday 29 November 2026 ----------

type Cal = "herb" | "personal"
type Ev = {
  d: number
  s: number
  e: number
  title: string
  cal: Cal
  where?: string
  zoom?: boolean
}

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
]
const DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
const DOW_LONG = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]
const START = Date.UTC(2026, 10, 29)
const dayOf = (d: number) => {
  const t = new Date(START + d * 86400000)
  return { dow: t.getUTCDay(), n: t.getUTCDate(), m: t.getUTCMonth() }
}
const TODAY = 3
const NOW = 10 + 40 / 60
const SUNRISE = 8 + 6 / 60
const SUNSET = 17 + 22 / 60

const ONE_OFFS: Ev[] = [
  { d: 1, s: 17, e: 18, title: "Product review with Leslie", cal: "herb" },
  { d: 2, s: 13.5, e: 15, title: "Lunch with Lynne", cal: "personal", where: "Can Culleretes" },
  { d: 2, s: 18, e: 19, title: "Client call – Horizon Aid", cal: "herb", zoom: true },
  { d: 3, s: 12, e: 13, title: "Dentist", cal: "personal", where: "Dr. Puig, Gràcia" },
  { d: 3, s: 17, e: 18, title: "Calendar design review", cal: "herb", zoom: true },
  { d: 4, s: 16.5, e: 18, title: "Board prep with Shane", cal: "herb" },
  { d: 4, s: 19.5, e: 21, title: "Dinner with Marta and Jordi", cal: "personal", where: "Bar Mut" },
  { d: 5, s: 16.5, e: 17, title: "1:1 with Brent", cal: "herb", zoom: true },
  { d: 5, s: 18, e: 20, title: "Drive to Tamariu", cal: "personal" },
  { d: 6, s: 10, e: 13, title: "Hike – Camí de Ronda", cal: "personal" },
  { d: 7, s: 17.5, e: 19.5, title: "Drive back to Barcelona", cal: "personal" },
  { d: 10, s: 17, e: 18, title: "Product review with Leslie", cal: "herb" },
  { d: 11, s: 17, e: 18, title: "Team retro", cal: "herb", zoom: true },
  { d: 12, s: 18, e: 20, title: "Drive to Tamariu", cal: "personal" },
  { d: 16, s: 18, e: 19, title: "Client call – Horizon Aid", cal: "herb", zoom: true },
  { d: 18, s: 16.5, e: 18, title: "Year-end review", cal: "herb" },
  { d: 19, s: 19, e: 22, title: "DevResults holiday dinner", cal: "herb" },
  { d: 25, s: 20.5, e: 23, title: "Christmas Eve dinner", cal: "personal" },
]
const NO_STANDUP = new Set([25, 26, 32, 33])
const HOLIDAYS: Record<number, string> = {
  7: "Constitution Day",
  9: "Immaculate Conception",
  26: "Christmas Day",
  27: "Sant Esteve",
  33: "New Year's Day",
}
const eventsOn = (d: number): Ev[] => {
  const dow = dayOf(d).dow
  const list = ONE_OFFS.filter(e => e.d === d)
  if (dow >= 1 && dow <= 5 && !NO_STANDUP.has(d) && d >= 0)
    list.push({ d, s: 16, e: 16.25, title: "Standup", cal: "herb" })
  return list.sort((a, b) => a.s - b.s)
}
const TASKS: Record<number, { title: string; snoozed: string }[]> = {
  1: [{ title: "Reply to Leslie about onboarding doc", snoozed: "23 Nov" }],
  3: [
    { title: "Book Calvin's flight home", snoozed: "18 Nov" },
    { title: "Renew car insurance", snoozed: "25 Nov" },
  ],
  4: [{ title: "Review Q1 budget draft", snoozed: "27 Nov" }],
  5: [{ title: "Call plumber about Tamariu boiler", snoozed: "29 Nov" }],
}
const TEAM: Record<number, [number, number][]> = {
  1: [
    [15, 16.25],
    [17, 18.5],
    [19, 20],
  ],
  2: [
    [15.5, 16.25],
    [18, 19],
    [20, 21],
  ],
  3: [
    [14.5, 16.25],
    [17, 18],
    [19.5, 21],
  ],
  4: [
    [15, 16.25],
    [16.5, 18],
    [20, 21],
  ],
  5: [
    [16, 17],
    [18, 19.5],
  ],
}

// Hourly weather. Conditions per hour 0–23: S clear, P partly cloudy, C cloudy, R rain.
type Wx = { hi: number; lo: number; hiH: number; loH: number; cond: string }
const WX: Wx[] = [
  { hi: 14, lo: 8, hiH: 15, loH: 7.5, cond: "SSSSSSSSSSSSSSSSSSSSSSSS" },
  { hi: 15, lo: 8, hiH: 15, loH: 7.5, cond: "SSSSSSSSSSSSSSSSSSSSSSSS" },
  { hi: 14, lo: 9, hiH: 15.5, loH: 7.5, cond: "SSSSSSSSSSSSSPPPPPCCCCCC" },
  { hi: 12, lo: 9, hiH: 13.5, loH: 8, cond: "CCCCCCCCCCCCCCRRRRCCCCCC" },
  { hi: 13, lo: 7, hiH: 15, loH: 7.5, cond: "CCCCCCCCCCCPPPSSSSSSSSSS" },
  { hi: 15, lo: 8, hiH: 15, loH: 7.5, cond: "SSSSSSSSSSSSSSSSSSSSSSSS" },
  { hi: 16, lo: 9, hiH: 16, loH: 7.5, cond: "SSSSSSSSSSSSSSSSSSSSSSSS" },
  { hi: 14, lo: 10, hiH: 14, loH: 8, cond: "CCCCCCCCCCPPPPCCCCCCCCCC" },
  { hi: 14, lo: 7, hiH: 15, loH: 7.5, cond: "SSSSSSSSSSSSSSSSSSSSSSSS" },
  { hi: 13, lo: 8, hiH: 14, loH: 7.5, cond: "SSSSSSSSSSSPPPPPPSSSSSSS" },
  { hi: 11, lo: 6, hiH: 14, loH: 7.5, cond: "CCCCCCCCCRRRRRRCCCCCCCCC" },
]
const tempAt = (d: number, h: number): number => {
  const w = WX[d]
  const next = WX[d + 1] ?? w
  if (h <= w.loH) return d > 0 ? tempAt(d - 1, h + 24) : w.lo + (w.loH - h) * 0.3
  if (h <= w.hiH)
    return w.lo + ((w.hi - w.lo) * (1 - Math.cos((Math.PI * (h - w.loH)) / (w.hiH - w.loH)))) / 2
  const span = 24 + next.loH - w.hiH
  return w.hi - ((w.hi - next.lo) * (1 - Math.cos((Math.PI * (h - w.hiH)) / span))) / 2
}
const condAt = (d: number, h: number) => WX[d].cond[Math.min(23, Math.floor(h))]
const isNight = (h: number) => h < SUNRISE || h >= SUNSET
const daySummary = (d: number) => {
  const day = WX[d].cond.slice(8, 18)
  return day.includes("R") ? "R" : day.includes("P") ? "P" : day.split("C").length > 6 ? "C" : "S"
}

const TEMP_STOPS: [number, string][] = [
  [0, "#3b6fd8"],
  [6, "#5b9be0"],
  [10, "#8cc9d8"],
  [13, "#b9dfa0"],
  [16, "#f3d36b"],
  [22, "#f39a4c"],
  [30, "#e5484d"],
]
const hex = (c: string) => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16))
const tempColor = (t: number) => {
  const i = Math.max(0, TEMP_STOPS.findIndex(([v]) => v > t) - 1)
  const [v0, c0] = TEMP_STOPS[i]
  const [v1, c1] = TEMP_STOPS[Math.min(i + 1, TEMP_STOPS.length - 1)]
  const f = v1 === v0 ? 0 : Math.max(0, Math.min(1, (t - v0) / (v1 - v0)))
  const a = hex(c0)
  const b = hex(c1)
  return `rgb(${a.map((x, k) => Math.round(x + (b[k] - x) * f)).join(",")})`
}
// Conditions as the app's strip draws them: night is dark, rain is hatched blue.
const condFill = (c: string, night: boolean, dir: "v" | "h") => {
  const deg = dir === "v" ? 0 : 90
  if (c === "R") return `repeating-linear-gradient(${deg + 45}deg, ${RAIN} 0 3px, #8dbcf2 3px 5px)`
  if (c === "C") return "#bdb7b1"
  if (night) return S.s900
  if (c === "P") return `repeating-linear-gradient(${deg}deg, ${SUN} 0 4px, #c4bfb9 4px 8px)`
  return SUN
}

const pad = (n: number) => String(n).padStart(2, "0")
const hm = (h: number) => `${Math.floor(h)}:${pad(Math.round((h % 1) * 60))}`
const range = (s: number, e: number) => `${hm(s)}–${hm(e)}`
const mix = (c: string, f: number) =>
  `rgb(${hex(c)
    .map(x => Math.round(x * f + 255 * (1 - f)))
    .join(",")})`

// ---------- Icons (Tabler) ----------

const svg = (paths: string, size: number, color: string, sw = 2) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" style="display:inline-block;vertical-align:middle;flex:none">${paths}</svg>`
const P = {
  menu: `<path d="M4 6h16M4 12h16M4 18h16"/>`,
  left: `<path d="M15 6l-6 6l6 6"/>`,
  right: `<path d="M9 6l6 6l-6 6"/>`,
  down: `<path d="M6 9l6 6l6-6"/>`,
  up: `<path d="M6 15l6-6l6 6"/>`,
  x: `<path d="M18 6L6 18M6 6l12 12"/>`,
  search: `<circle cx="10" cy="10" r="7"/><path d="M21 21l-6-6"/>`,
  plus: `<path d="M12 5v14M5 12h14"/>`,
  eye: `<circle cx="12" cy="12" r="2"/><path d="M22 12c-2.667 4.667-6 7-10 7s-7.333-2.333-10-7c2.667-4.667 6-7 10-7s7.333 2.333 10 7"/>`,
  eyeOff: `<path d="M10.585 10.587a2 2 0 0 0 2.829 2.828"/><path d="M16.681 16.673a8.717 8.717 0 0 1-4.681 1.327c-3.6 0-6.6-2-9-6c1.272-2.12 2.712-3.678 4.32-4.674m2.86-1.146a9.055 9.055 0 0 1 1.82-.18c3.6 0 6.6 2 9 6c-.666 1.11-1.379 2.067-2.138 2.87"/><path d="M3 3l18 18"/>`,
  stripe: `<path d="M12 4v16" stroke-width="3"/>`,
  circle: `<circle cx="12" cy="12" r="8.5"/>`,
  check: `<path d="M5 12l5 5l10-10"/>`,
  video: `<path d="M15 10l4.553-2.276A1 1 0 0 1 21 8.618v6.764a1 1 0 0 1-1.447.894L15 14v-4z"/><rect x="3" y="6" width="12" height="12" rx="2"/>`,
  users: `<circle cx="9" cy="7" r="4"/><path d="M3 21v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2"/><path d="M16 3.13a4 4 0 0 1 0 7.75M21 21v-2a4 4 0 0 0-3-3.85"/>`,
  calendar: `<rect x="4" y="5" width="16" height="16" rx="2"/><path d="M16 3v4M8 3v4M4 11h16"/>`,
  calMonth: `<rect x="4" y="5" width="16" height="16" rx="2"/><path d="M16 3v4M8 3v4M4 11h16M8 15h2v2H8z"/>`,
  columns: `<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M9.33 4v16M14.67 4v16"/>`,
  day: `<rect x="4" y="5" width="16" height="16" rx="2"/><path d="M16 3v4M8 3v4M4 11h16M8 15h8"/>`,
  list: `<path d="M9 6h11M9 12h11M9 18h11M5 6v.01M5 12v.01M5 18v.01"/>`,
  pin: `<circle cx="12" cy="11" r="3"/><path d="M17.657 16.657L13.414 20.9a2 2 0 0 1-2.827 0l-4.244-4.243a8 8 0 1 1 11.314 0z"/>`,
  bell: `<path d="M10 5a2 2 0 1 1 4 0a7 7 0 0 1 4 6v3a4 4 0 0 0 2 3H4a4 4 0 0 0 2-3v-3a7 7 0 0 1 4-6M9 17v1a3 3 0 0 0 6 0v-1"/>`,
  repeat: `<path d="M4 12V9a3 3 0 0 1 3-3h13m-3-3l3 3l-3 3M20 12v3a3 3 0 0 1-3 3H4m3 3l-3-3l3-3"/>`,
  trash: `<path d="M4 7h16M10 11v6M14 11v6M5 7l1 12a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2l1-12M9 7V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v3"/>`,
  copy: `<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>`,
  pencil: `<path d="M4 20h4L18.5 9.5a2.828 2.828 0 1 0-4-4L4 16v4M13.5 6.5l4 4"/>`,
  clock: `<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 3"/>`,
  text: `<path d="M4 6h16M4 12h16M4 18h10"/>`,
  sun: `<circle cx="12" cy="12" r="4"/><path d="M3 12h1m8-9v1m8 8h1m-9 8v1M5.6 5.6l.7.7m12.1-.7l-.7.7m0 11.4l.7.7m-12.1-.7l-.7.7"/>`,
  cloud: `<path d="M6.657 18C4.085 18 2 15.993 2 13.517c0-2.475 2.085-4.482 4.657-4.482c.393-1.762 1.794-3.2 3.675-3.773c1.88-.572 3.956-.193 5.444 1c1.488 1.19 2.162 3.007 1.77 4.769h.99c1.913 0 3.464 1.56 3.464 3.486c0 1.927-1.551 3.487-3.465 3.487h-11.878"/>`,
  rain: `<path d="M7 18a4.6 4.4 0 0 1 0-9a5 4.5 0 0 1 11 2h1a3.5 3.5 0 0 1 0 7"/><path d="M11 13v2m0 3v2m4-5v2m0 3v2"/>`,
  partly: `<path d="M6.5 8.5a3.5 3.5 0 0 1 6.4-1.9"/><path d="M3 9h.5M6.5 3v.5M2.9 4.9l.4.4M10.1 4.9l-.4.4"/><path d="M9 20a4 4 0 0 1 0-8a4.5 4 0 0 1 8.7 1.5h.8a3.25 3.25 0 0 1 0 6.5z"/>`,
  moon: `<path d="M12 3c.132 0 .263 0 .393 0a7.5 7.5 0 0 0 7.92 12.446a9 9 0 1 1-8.313-12.454z"/>`,
  sunrise: `<path d="M3 17h1m16 0h1M5.6 10.6l.7.7m12.1-.7l-.7.7M8 17a4 4 0 0 1 8 0M3 21h18M12 3v6l3-3M9 6l3 3"/>`,
  sunset: `<path d="M3 17h1m16 0h1M5.6 10.6l.7.7m12.1-.7l-.7.7M8 17a4 4 0 0 1 8 0M3 21h18M12 9V3l3 3M9 6l3-3"/>`,
  location: `<path d="M21 3L14.5 21a.55 .55 0 0 1-1 0L10 14L3 10.5a.55 .55 0 0 1 0-1L21 3"/>`,
  external: `<path d="M12 6H6a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6M11 13l9-9M15 4h5v5"/>`,
}
const wxIcon = (c: string, size: number, night = false) =>
  c === "R"
    ? svg(P.rain, size, RAIN)
    : c === "C"
      ? svg(P.cloud, size, S.s500)
      : c === "P"
        ? svg(P.partly, size, "#d39b06")
        : night
          ? svg(P.moon, size, S.s500)
          : svg(P.sun, size, "#e0a106")

// ---------- Drawing helpers ----------

const abs = (x: number, y: number, w: number, h: number, style: string, inner = "") =>
  `<div style="position:absolute;left:${x}px;top:${y}px;width:${w}px;height:${h}px;${style}">${inner}</div>`
const ellipsis = "white-space:nowrap;overflow:hidden;text-overflow:ellipsis"
const dot = (c: string, size = 8) =>
  `<span style="width:${size}px;height:${size}px;border-radius:${size}px;background:${c};flex:none;display:inline-block"></span>`
const pill = (label: string, extra = "") =>
  `<span style="display:inline-flex;align-items:center;gap:4px;height:32px;padding:0 12px;border:1px solid ${S.s200};border-radius:9px;font-size:14px;font-weight:500;color:${S.s700};background:#fff;${extra}">${label}</span>`
const iconBtn = (path: string, color = S.s700, size = 22) =>
  `<span style="width:40px;height:40px;display:inline-flex;align-items:center;justify-content:center;flex:none">${svg(path, size, color)}</span>`
const toggle = (on: boolean) =>
  `<span style="width:44px;height:26px;border-radius:13px;background:${on ? S.s900 : S.s300};position:relative;flex:none;display:inline-block"><span style="position:absolute;${on ? "right" : "left"}:3px;top:3px;width:20px;height:20px;border-radius:10px;background:#fff;box-shadow:0 1px 2px rgba(0,0,0,.2)"></span></span>`
const modeSwitch = (active: 0 | 1 | 2) =>
  `<span style="display:inline-flex;background:${S.s100};border-radius:9px;padding:3px;gap:2px;flex:none">${[
    P.eyeOff,
    P.stripe,
    P.eye,
  ]
    .map(
      (p, i) =>
        `<span style="width:36px;height:28px;display:flex;align-items:center;justify-content:center;border-radius:7px;${i === active ? "background:#fff;box-shadow:0 1px 2px rgba(0,0,0,.12)" : ""}">${svg(p, 16, i === active ? S.s900 : S.s400)}</span>`,
    )
    .join("")}</span>`

// ---------- Phone chrome ----------

const W = 390
const H = 844
const SB = 54
const HOME = 34

// The status bar is transparent so overlays dim the app beneath it, as iOS does.
const statusBar = (dark = false) => {
  const c = dark ? "#fff" : S.s900
  return (
    abs(
      34,
      17,
      60,
      22,
      `font-size:16px;font-weight:600;color:${c};text-align:center;letter-spacing:-.2px`,
      "10:40",
    ) +
    abs(133, 11, 124, 36, `background:#000;border-radius:20px`) +
    abs(
      290,
      19,
      72,
      16,
      `display:flex;align-items:center;justify-content:flex-end;gap:6px`,
      `<svg width="18" height="12" viewBox="0 0 18 12"><rect x="0" y="8" width="3" height="4" rx="1" fill="${c}"/><rect x="5" y="5.5" width="3" height="6.5" rx="1" fill="${c}"/><rect x="10" y="3" width="3" height="9" rx="1" fill="${c}"/><rect x="15" y="0" width="3" height="12" rx="1" fill="${c}"/></svg>
       <svg width="16" height="12" viewBox="0 0 16 12"><path d="M8 11.5l2.2-2.6a3.2 3.2 0 0 0-4.4 0zM3.6 6.6a6.4 6.4 0 0 1 8.8 0l1.4-1.7a8.6 8.6 0 0 0-11.6 0zM.8 3.3a10.6 10.6 0 0 1 14.4 0l1.4-1.6a12.8 12.8 0 0 0-17.2 0z" fill="${c}"/></svg>
       <svg width="26" height="12" viewBox="0 0 26 12"><rect x=".5" y=".5" width="22" height="11" rx="3.2" fill="none" stroke="${c}" opacity=".4"/><rect x="2" y="2" width="15" height="8" rx="2" fill="${c}"/><rect x="24" y="4" width="1.6" height="4" rx=".8" fill="${c}" opacity=".4"/></svg>`,
    )
  )
}
const homeBar = (dark = false) =>
  abs(128, H - 13, 134, 5, `background:${dark ? "#fff" : S.s900};border-radius:3px`)
const phone = (inner: string, opts: { darkStatus?: boolean; darkHome?: boolean } = {}) =>
  `<div style="position:relative;width:${W}px;height:${H}px;border-radius:50px;overflow:hidden;background:#fff;box-shadow:0 0 0 1px ${S.s300},0 18px 40px rgba(28,25,23,.14)">${abs(0, 0, W, SB, "background:#fff")}${inner}${statusBar(opts.darkStatus)}${homeBar(opts.darkHome)}</div>`
const dim = (a = 0.32) => abs(0, 0, W, H, `background:rgba(28,25,23,${a})`)
const sheet = (y: number, inner: string, h = H - y) =>
  abs(
    0,
    y,
    W,
    h,
    `background:#fff;border-radius:16px 16px 0 0;box-shadow:0 -6px 24px rgba(28,25,23,.12);overflow:hidden`,
    abs(177, 7, 36, 5, `background:${S.s300};border-radius:3px`) + inner,
  )
const header = (inner: string, y = SB, h = 52) =>
  abs(
    0,
    y,
    W,
    h,
    `display:flex;align-items:center;gap:6px;padding:0 10px 0 6px;background:#fff;border-bottom:1px solid ${S.s200}`,
    inner,
  )
const title = (t: string, size = 18) =>
  `<span style="font-size:${size}px;font-weight:600;color:${S.s900};${ellipsis}">${t}</span>`
const spacer = `<span style="flex:1"></span>`

// ---------- Weather drawing ----------

// A day's 24-hour conditions and temperature as two horizontal strips, with the high and low
// marked at the hour they happen, as in the app's week header.
function hStrip(
  x: number,
  y: number,
  w: number,
  d: number,
  labels = true,
  now = false,
  h0 = 0,
  h1 = 24,
) {
  const hx = (h: number) => ((h - h0) / (h1 - h0)) * w
  let cond = ""
  for (let h = Math.floor(h0); h < h1; h++)
    cond += `<div style="position:absolute;left:${hx(h)}px;width:${w / (h1 - h0) + 0.5}px;top:0;height:6px;background:${condFill(condAt(d, h), isNight(h + 0.5), "h")}"></div>`
  const stops = Array.from({ length: 25 }, (_, i) => {
    const h = h0 + ((h1 - h0) * i) / 24
    return `${tempColor(tempAt(d, h))} ${((i / 24) * 100).toFixed(1)}%`
  }).join(",")
  const wx = WX[d]
  const mark = (h: number, t: number, hi: boolean) =>
    `<div style="position:absolute;left:${hx(h) - 0.5}px;top:10px;width:1px;height:9px;background:${S.s500}"></div><div style="position:absolute;left:${hx(h) - 14}px;top:19px;width:28px;text-align:center;font-size:10px;line-height:12px;color:${hi ? S.s500 : S.s400}">${Math.round(t)}°</div>`
  return abs(
    x,
    y,
    w,
    32,
    "",
    `<div style="position:absolute;left:0;top:0;width:${w}px;height:6px;overflow:hidden">${cond}</div>
     <div style="position:absolute;left:0;top:8px;width:${w}px;height:6px;background:linear-gradient(90deg,${stops})"></div>
     ${labels ? mark(wx.loH, wx.lo, false) + mark(wx.hiH, wx.hi, true) : ""}
     ${now ? `<div style="position:absolute;left:${hx(NOW) - 1}px;top:-2px;width:2px;height:18px;background:${NOWC}"></div>` : ""}`,
  )
}

// A day's weather running down beside the hours: conditions, then temperature with its high
// and low written in.
function vSpine(x: number, yOf: (h: number) => number, d: number, H0: number, H1: number) {
  let o = ""
  for (let h = H0; h < H1; h++)
    o += abs(
      x,
      yOf(h),
      6,
      yOf(h + 1) - yOf(h) + 0.5,
      `background:${condFill(condAt(d, h), isNight(h + 0.5), "v")}`,
    )
  const stops = Array.from({ length: (H1 - H0) * 2 + 1 }, (_, i) => {
    const h = H0 + i / 2
    return `${tempColor(tempAt(d, h))} ${(((h - H0) / (H1 - H0)) * 100).toFixed(1)}%`
  }).join(",")
  o += abs(
    x + 8,
    yOf(H0),
    16,
    yOf(H1) - yOf(H0),
    `background:linear-gradient(180deg,${stops});border-radius:2px`,
  )
  const wx = WX[d]
  ;[
    [Math.max(wx.loH, H0 + 0.3), wx.lo],
    [wx.hiH, wx.hi],
  ].forEach(([h, t]) => {
    o += abs(
      x + 8,
      yOf(h) - 8,
      16,
      16,
      `font-size:10px;line-height:16px;font-weight:600;color:${S.s900};text-align:center;background:rgba(255,255,255,.6);border-radius:3px`,
      `${t}`,
    )
  })
  return o
}

// ---------- Time grid ----------

type GridOpts = {
  x: number
  y: number
  w: number
  h: number
  days: number[]
  H0: number
  H1: number
  gutter: number
  spine?: boolean
  big?: boolean
}
function timeGrid(o: GridOpts) {
  const cw = (o.w - o.gutter) / o.days.length
  const HR = o.h / (o.H1 - o.H0)
  const y = (h: number) => o.y + (h - o.H0) * HR
  const cx = (i: number) => o.x + o.gutter + i * cw
  let s = ""
  o.days.forEach((_, i) => {
    const g = (h: number) => y(h) - o.y
    s += abs(
      cx(i),
      o.y,
      cw,
      o.h,
      `${i > 0 ? `border-left:1px solid ${S.s100};` : ""}background:linear-gradient(180deg, ${S.s100} ${g(SUNRISE - 0.4)}px, #fff ${g(SUNRISE + 0.4)}px, #fff ${g(SUNSET - 0.4)}px, ${S.s100} ${g(SUNSET + 0.4)}px)`,
    )
  })
  for (let h = o.H0 + 1; h < o.H1; h++) {
    s += abs(o.x + o.gutter, y(h), o.w - o.gutter, 1, `background:rgba(120,113,108,.12)`)
    if (Math.abs(h - SUNRISE) > 0.45 && Math.abs(h - SUNSET) > 0.45)
      s += abs(
        o.x,
        y(h) - 7,
        o.gutter - 7,
        14,
        `font-size:11px;color:${S.s400};text-align:right;font-variant-numeric:tabular-nums`,
        `${h}:00`,
      )
  }
  ;[
    [SUNRISE, P.sunrise, "8:06"],
    [SUNSET, P.sunset, "17:22"],
  ].forEach(([h, p, l]) => {
    if ((h as number) > o.H0 && (h as number) < o.H1)
      s += abs(
        o.x,
        y(h as number) - 7,
        o.gutter - 5,
        14,
        `font-size:10.5px;color:${S.s500};display:flex;align-items:center;justify-content:flex-end;gap:1px`,
        `${svg(p as string, 11, S.s500)}${l}`,
      )
  })
  o.days.forEach((d, i) => {
    const left = cx(i) + (o.spine ? 30 : 3)
    if (o.spine) s += vSpine(cx(i) + 4, y, d, o.H0, o.H1)
    ;(TEAM[d] ?? []).forEach(([a, b]) => {
      if (b > o.H0 && a < o.H1)
        s += abs(
          cx(i) + cw - 5,
          y(Math.max(a, o.H0)) + 1,
          3,
          (Math.min(b, o.H1) - Math.max(a, o.H0)) * HR - 2,
          `background:${CAL.team};border-radius:2px`,
        )
    })
    eventsOn(d).forEach(ev => {
      if (ev.e <= o.H0 || ev.s >= o.H1) return
      const past = d < TODAY || (d === TODAY && ev.e <= NOW)
      const hh = Math.max(19, (ev.e - ev.s) * HR - 2)
      const short = hh < 34
      const bg = past ? mix(CAL[ev.cal], 0.35) : CAL[ev.cal]
      const fg = past ? S.s900 : "#fff"
      const ts = o.big ? 14 : 11.5
      const ss = o.big ? 12.5 : 11
      s += abs(
        left,
        y(ev.s) + 1,
        cx(i) + cw - left - 8,
        hh,
        `background:${bg};color:${fg};border-radius:5px;padding:${short ? "0 7px" : "4px 7px"};overflow:hidden;${short ? "display:flex;align-items:center;gap:6px" : ""}`,
        short
          ? `<span style="font-size:${ts - 1}px;font-weight:600;${ellipsis}">${ev.title}</span><span style="font-size:${ss - 0.5}px;opacity:.85">${hm(ev.s)}</span>`
          : `<div style="font-size:${ts}px;font-weight:600;line-height:${ts + 4}px;${o.big || hh < 2 * (ts + 4) + ss + 10 ? ellipsis : "overflow:hidden;max-height:" + (ts + 4) * 2 + "px"}">${ev.title}</div><div style="font-size:${ss}px;line-height:${ss + 4}px;opacity:.85;${ellipsis}">${range(ev.s, ev.e)}${ev.where && o.big ? ` · ${ev.where}` : ""}${ev.zoom && o.big ? " · Zoom" : ""}</div>`,
      )
    })
    if (d === TODAY && NOW > o.H0 && NOW < o.H1) {
      s += abs(cx(i) - 4, y(NOW) - 4, 8, 8, `background:${NOWC};border-radius:4px`)
      s += abs(cx(i), y(NOW) - 1, cw, 2, `background:${NOWC}`)
    }
  })
  return s
}

const taskRow = (title: string, size = 14, extra = "") =>
  `<div style="display:flex;align-items:center;gap:9px;font-size:${size}px;color:${S.s700};height:32px">${svg(P.circle, size + 2, S.s400)}<span style="flex:1;${ellipsis}">${title}</span>${extra}</div>`

const teamBar = (d: number, w: number) => {
  const t = TEAM[d] ?? []
  const free = t.length ? `free until ${hm(t[0][0])}` : "free all day"
  return `<div style="display:flex;align-items:center;gap:10px;height:28px;font-size:12.5px;color:${S.s500};width:${w}px">
     <span style="display:flex;align-items:center;gap:6px;flex:none">${`<span style="width:8px;height:8px;border-radius:2px;background:${CAL.team}"></span>`}Team</span>
     <span style="position:relative;flex:1;height:4px;border-radius:2px;background:${S.s100}">${t.map(([s, e]) => `<span style="position:absolute;left:${((s - 8) / 14) * 100}%;width:${((e - s) / 14) * 100}%;top:0;bottom:0;border-radius:2px;background:${CAL.team}"></span>`).join("")}</span>
     <span style="flex:none">${free}</span></div>`
}

// ======================================================================
// A · Three days
// ======================================================================

const A_DAYS = [3, 4, 5]
const A_GUT = 44
const A_CW = (W - A_GUT) / 3

function aBase() {
  let o = header(
    `${iconBtn(P.menu)}${title("December")}${spacer}${pill("Today")}${pill(`${svg(P.columns, 16, S.s600)}3 days${svg(P.down, 14, S.s500)}`, "padding:0 8px 0 10px")}`,
  )
  // Weather band joined across the visible days, above the dates
  const by = SB + 52 + 6
  A_DAYS.forEach((d, i) => (o += hStrip(A_GUT + i * A_CW, by, A_CW + 0.5, d, true, d === TODAY)))
  // Day headers
  const hy = by + 34
  A_DAYS.forEach((d, i) => {
    const day = dayOf(d)
    const today = d === TODAY
    o += abs(
      A_GUT + i * A_CW,
      hy,
      A_CW,
      34,
      `display:flex;align-items:center;gap:6px;padding:0 8px;${i > 0 ? `border-left:1px solid ${S.s100}` : ""}`,
      `<span style="font-size:13px;color:${today ? S.s900 : S.s500};font-weight:${today ? 600 : 500}">${DOW[day.dow]}</span><span style="font-size:16px;font-weight:600;${today ? `color:#fff;background:${S.s900};border-radius:13px;min-width:26px;height:26px;line-height:26px;text-align:center;display:inline-block` : ""}">${day.n}</span>`,
    )
  })
  // Snoozed tasks
  const ty = hy + 34
  o += abs(0, ty, W, 46, `border-bottom:1px solid ${S.s200}`)
  A_DAYS.forEach((d, i) =>
    (TASKS[d] ?? []).forEach(
      (t, k) =>
        (o += abs(
          A_GUT + i * A_CW + 5,
          ty + 3 + k * 20,
          A_CW - 9,
          20,
          `display:flex;align-items:center;gap:4px;font-size:11.5px;color:${S.s700}`,
          `${svg(P.circle, 12, S.s400)}<span style="${ellipsis}">${t.title}</span>`,
        )),
    ),
  )
  const gy = ty + 46
  o += timeGrid({ x: 0, y: gy, w: W, h: H - gy, days: A_DAYS, H0: 8, H1: 21.4, gutter: A_GUT })
  // Edge fade: the days continue sideways
  o += abs(
    W - 14,
    SB + 52,
    14,
    H - SB - 52,
    `background:linear-gradient(90deg, rgba(255,255,255,0), rgba(255,255,255,.85))`,
  )
  return o
}
const fab = (y = H - HOME - 72) =>
  abs(
    W - 76,
    y,
    58,
    58,
    `background:${S.s900};border-radius:29px;display:flex;align-items:center;justify-content:center;box-shadow:0 6px 16px rgba(28,25,23,.28)`,
    svg(P.plus, 26, "#fff", 2.2),
  )

function aGrid() {
  return phone(aBase() + fab())
}

function aSheet() {
  const rsvp = ["Yes", "Maybe", "No"]
    .map(
      l =>
        `<span style="flex:1;height:44px;display:flex;align-items:center;justify-content:center;border:1px solid ${S.s200};border-radius:10px;font-size:15px;font-weight:500;color:${S.s900}">${l}</span>`,
    )
    .join("")
  const row = (icon: string, inner: string) =>
    `<div style="display:flex;gap:12px;align-items:flex-start;font-size:15px;color:${S.s900};padding:10px 0">${svg(icon, 19, S.s500)}<div style="flex:1">${inner}</div></div>`
  const inner = abs(
    20,
    22,
    W - 40,
    500,
    "",
    `<div style="display:flex;align-items:center;gap:8px;font-size:13px;color:${S.s500};height:36px">${dot(CAL.herb, 8)}Herb${spacer}${iconBtn(P.pencil, S.s600, 20)}${iconBtn(P.trash, S.s600, 20)}${iconBtn(P.x, S.s600, 20)}</div>
     <div style="font-size:24px;font-weight:600;margin-top:4px">1:1 with Brent</div>
     <div style="font-size:15px;color:${S.s500};margin-top:4px">Friday 4 December · 16:30–17:00</div>
     <div style="display:flex;align-items:center;gap:6px;font-size:13px;color:${S.s500};margin-top:6px">${wxIcon("S", 15)}Clear, 15°</div>
     <div style="margin-top:18px;font-size:13px;font-weight:600;color:${S.s500}">Brent invited you. Going?</div>
     <div style="display:flex;gap:8px;margin-top:8px">${rsvp}</div>
     <div style="margin-top:14px;height:48px;border-radius:11px;background:${S.s900};color:#fff;display:flex;align-items:center;justify-content:center;gap:8px;font-size:15px;font-weight:600">${svg(P.video, 19, "#fff")}Join Zoom meeting</div>
     <div style="margin-top:8px">
       ${row(
         P.users,
         `<div style="display:flex;align-items:center;gap:8px;height:24px">${svg(P.check, 15, S.s900)}<span style="flex:1">Brent Keller</span><span style="font-size:13px;color:${S.s500}">Organizer</span></div>
          <div style="display:flex;align-items:center;gap:8px;height:24px">${svg(P.circle, 15, S.s400)}<span style="flex:1">Herb Caudill</span><span style="font-size:13px;color:${S.s500}">Awaiting reply</span></div>`,
       )}
       ${row(P.bell, "10 minutes before")}
     </div>`,
  )
  return phone(aBase() + dim() + sheet(318, inner))
}

function aDrawer() {
  const DW = 318
  let d = ""
  d += abs(
    18,
    SB + 8,
    DW - 30,
    40,
    `display:flex;align-items:center;gap:10px`,
    `<span style="width:28px;height:28px;border-radius:7px;background:${S.s900};display:flex;align-items:center;justify-content:center">${svg(P.calendar, 17, "#fff")}</span>${title("Calendar", 17)}${spacer}${iconBtn(P.x, S.s600, 20)}`,
  )
  // Mini month, Sunday first
  const my = SB + 62
  d += abs(
    18,
    my,
    DW - 36,
    24,
    `display:flex;align-items:center;font-size:14px;font-weight:600`,
    `December 2026${spacer}<span style="display:flex;gap:14px">${svg(P.left, 18, S.s500)}${svg(P.right, 18, S.s500)}</span>`,
  )
  const cw = (DW - 36) / 7
  ;["S", "M", "T", "W", "T", "F", "S"].forEach(
    (l, i) =>
      (d += abs(
        18 + i * cw,
        my + 30,
        cw,
        16,
        `font-size:11px;color:${S.s400};text-align:center`,
        l,
      )),
  )
  d += abs(18 + 3 * cw, my + 50, cw * 3, 28, `background:${S.s100};border-radius:8px`)
  for (let r = 0; r < 5; r++)
    for (let c = 0; c < 7; c++) {
      const k = r * 7 + c
      const day = dayOf(k)
      const today = k === TODAY
      const other = day.m !== 11
      d += abs(
        18 + c * cw,
        my + 50 + r * 30,
        cw,
        28,
        `display:flex;align-items:center;justify-content:center`,
        `<span style="font-size:13px;${today ? `background:${S.s900};color:#fff;font-weight:600;width:26px;height:26px;border-radius:13px;display:flex;align-items:center;justify-content:center` : `color:${other ? S.s300 : S.s700}`}">${day.n}</span>`,
      )
    }
  const head = (y: number, t: string) =>
    abs(18, y, 200, 18, `font-size:12.5px;font-weight:600;color:${S.s500}`, t)
  const row = (
    y: number,
    color: string,
    name: string,
    right: string,
    off = false,
    square = false,
  ) =>
    abs(
      18,
      y,
      DW - 30,
      40,
      `display:flex;align-items:center;gap:11px;font-size:15px;color:${off ? S.s400 : S.s900}`,
      `<span style="width:10px;height:10px;border-radius:${square ? 2 : 5}px;background:${color};flex:none;${off ? "opacity:.45" : ""}"></span><span style="flex:1;${ellipsis}">${name}</span>${right}`,
    )
  const add = (y: number, t: string) =>
    abs(
      18,
      y,
      200,
      30,
      `display:flex;align-items:center;gap:8px;font-size:14px;color:${S.s500}`,
      `${svg(P.plus, 16, S.s500)}${t}`,
    )
  let y = my + 210
  d += head(y, "Calendars")
  y += 22
  d += row(y, CAL.herb, "Herb", iconBtn(P.eye, S.s700, 19))
  d += row(y + 40, CAL.personal, "Personal", iconBtn(P.eye, S.s700, 19))
  d += row(y + 80, CAL.holiday, "Holidays in Spain", iconBtn(P.eye, S.s700, 19))
  d += row(y + 120, CAL.us, "Holidays in US", iconBtn(P.eyeOff, S.s400, 19), true)
  d += add(y + 162, "Add calendar")
  y += 206
  d += head(y, "Groups")
  y += 22
  d += row(y, CAL.team, "DevResults team", modeSwitch(1), false, true)
  d += row(y + 44, CAL.family, "Family", modeSwitch(0), true, true)
  d += add(y + 90, "New group")
  y += 132
  d += head(y, "Layers")
  y += 22
  d += abs(
    18,
    y,
    DW - 36,
    40,
    `display:flex;align-items:center;gap:11px;font-size:15px`,
    `${svg(P.circle, 17, S.s400)}<span style="flex:1">Snoozed tasks</span>${toggle(true)}`,
  )
  d += abs(
    18,
    y + 40,
    DW - 36,
    40,
    `display:flex;align-items:center;gap:11px;font-size:15px`,
    `${svg(P.cloud, 17, S.s400)}<span style="flex:1">Weather</span>${toggle(true)}`,
  )
  return phone(
    aBase() +
      dim(0.38) +
      abs(0, 0, DW, H, `background:#fff;box-shadow:6px 0 24px rgba(28,25,23,.16)`, d),
  )
}

// ======================================================================
// B · One day with a weather spine
// ======================================================================

function weekRibbon(y: number, sel: number, weather = true) {
  const cw = W / 7
  let o = abs(0, y, W, weather ? 78 : 68, `background:#fff;border-bottom:1px solid ${S.s200}`)
  for (let i = 0; i < 7; i++) {
    const d = i
    const day = dayOf(d)
    const isSel = d === sel
    o += abs(
      i * cw,
      y + 4,
      cw,
      70,
      `display:flex;flex-direction:column;align-items:center;gap:3px`,
      `<span style="font-size:11px;color:${S.s400};font-weight:500">${DOW[day.dow][0]}</span>
       <span style="width:32px;height:32px;border-radius:16px;display:flex;align-items:center;justify-content:center;font-size:16px;font-weight:600;${isSel ? `background:${S.s900};color:#fff` : `color:${d < TODAY ? S.s400 : S.s900}`}">${day.n}</span>
       ${
         weather
           ? `<span style="display:flex;align-items:center;gap:2px;font-size:11px;color:${S.s500}">${wxIcon(daySummary(d), 13)}${WX[d].hi}°</span>`
           : `<span style="display:flex;gap:2px;height:5px">${eventsOn(d)
               .slice(0, 3)
               .map(e => dot(d < TODAY ? mix(CAL[e.cal], 0.4) : CAL[e.cal], 5))
               .join("")}</span>`
       }`,
    )
  }
  return o
}

const tabBar = (active: number) => {
  const tabs: [string, string][] = [
    [P.day, "Day"],
    [P.calMonth, "Month"],
    [P.list, "Agenda"],
  ]
  return abs(
    0,
    H - HOME - 56,
    W,
    56 + HOME,
    `background:#fff;border-top:1px solid ${S.s200};display:flex;padding:6px 10px 0 10px`,
    tabs
      .map(
        ([p, l], i) =>
          `<span style="flex:1;display:flex;flex-direction:column;align-items:center;gap:2px;font-size:11px;font-weight:500;color:${i === active ? S.s900 : S.s400}">${svg(p, 24, i === active ? S.s900 : S.s400)}${l}</span>`,
      )
      .join("") +
      `<span style="flex:1;display:flex;justify-content:center"><span style="width:52px;height:40px;border-radius:12px;background:${S.s900};display:flex;align-items:center;justify-content:center">${svg(P.plus, 24, "#fff", 2.2)}</span></span>`,
  )
}

function bBase() {
  let o = header(
    `${iconBtn(P.menu)}${title("December 2026")}${spacer}${pill("Today")}${iconBtn(P.search, S.s700, 21)}`,
  )
  o += weekRibbon(SB + 52, TODAY)
  const ty = SB + 52 + 78
  o += abs(16, ty + 4, W - 32, 68, "", (TASKS[TODAY] ?? []).map(t => taskRow(t.title)).join(""))
  o += abs(0, ty + 76, W, 1, `background:${S.s200}`)
  const gy = ty + 77
  o += timeGrid({
    x: 0,
    y: gy,
    w: W,
    h: H - HOME - 56 - gy,
    days: [TODAY],
    H0: 8,
    H1: 20,
    gutter: 50,
    spine: true,
    big: true,
  })
  return o + tabBar(0)
}

function bDay() {
  return phone(bBase())
}

function bDetail() {
  let o = header(
    `<span style="display:flex;align-items:center;font-size:16px;color:${S.s900}">${iconBtn(P.left, S.s900, 24)}Wed 2</span>${spacer}<span style="font-size:16px;font-weight:600;padding:0 8px">Edit</span>`,
  )
  const hours = [11, 12, 13, 14, 15]
  const hourly = hours
    .map(
      h =>
        `<div style="flex:1;display:flex;flex-direction:column;align-items:center;gap:5px;${h === 12 || h === 13 ? "" : "opacity:.55"}">
           <span style="font-size:12px;color:${S.s500}">${h}:00</span>${wxIcon(condAt(TODAY, h), 20)}<span style="font-size:13px;font-weight:600">${Math.round(tempAt(TODAY, h))}°</span></div>`,
    )
    .join("")
  const row = (icon: string, inner: string, right = "") =>
    `<div style="display:flex;gap:14px;align-items:center;font-size:16px;color:${S.s900};min-height:52px;border-bottom:1px solid ${S.s100}">${svg(icon, 20, S.s500)}<div style="flex:1">${inner}</div>${right}</div>`
  o += abs(
    20,
    SB + 72,
    W - 40,
    640,
    "",
    `<div style="display:flex;align-items:center;gap:8px;font-size:13px;color:${S.s500}">${dot(CAL.personal, 8)}Personal</div>
     <div style="font-size:28px;font-weight:600;margin-top:10px">Dentist</div>
     <div style="font-size:16px;color:${S.s500};margin-top:6px">Wednesday 2 December<br>12:00–13:00</div>
     <div style="margin-top:20px;border:1px solid ${S.s200};border-radius:12px;padding:14px 14px 12px 14px;background:${S.s50}">
       <div style="display:flex;align-items:center;gap:8px;font-size:14px;font-weight:600">${wxIcon("C", 18)}Cloudy, 11–12°${spacer}<span style="font-size:12.5px;font-weight:400;color:${S.s500}">Barcelona</span></div>
       <div style="font-size:13.5px;color:${S.s600};margin-top:4px">Rain from 14:00 to 18:00</div>
       <div style="position:relative;margin-top:12px;height:14px;border-radius:3px;overflow:hidden">${hStrip(0, 0, 316, TODAY, false, false, 10.5, 15.5)}</div>
       <div style="display:flex;margin-top:10px">${hourly}</div>
     </div>
     <div style="margin-top:12px">
       ${row(P.pin, `Dr. Puig, Gràcia<div style="font-size:13px;color:${S.s500}">Open in Maps</div>`, svg(P.external, 18, S.s400))}
       ${row(P.bell, "1 day before")}
       ${row(P.repeat, `<span style="color:${S.s500}">Does not repeat</span>`)}
     </div>
     <div style="display:flex;gap:10px;margin-top:22px">
       <span style="flex:1;height:46px;border:1px solid ${S.s200};border-radius:11px;display:flex;align-items:center;justify-content:center;gap:8px;font-size:15px;font-weight:500">${svg(P.copy, 18, S.s600)}Duplicate</span>
       <span style="flex:1;height:46px;border:1px solid ${S.s200};border-radius:11px;display:flex;align-items:center;justify-content:center;gap:8px;font-size:15px;font-weight:500;color:#b91c1c">${svg(P.trash, 18, "#b91c1c")}Delete</span>
     </div>`,
  )
  return phone(o)
}

function bNew() {
  const card = (rows: string[]) =>
    `<div style="border:1px solid ${S.s200};border-radius:12px;margin-top:12px;overflow:hidden">${rows.join(`<div style="height:1px;background:${S.s100};margin-left:46px"></div>`)}</div>`
  const r = (icon: string, inner: string, right = "") =>
    `<div style="display:flex;align-items:center;gap:12px;height:50px;padding:0 14px;font-size:16px;color:${S.s900}">${icon ? svg(icon, 20, S.s500) : `<span style="width:20px;flex:none"></span>`}<div style="flex:1;display:flex;align-items:center;gap:6px">${inner}</div>${right}</div>`
  const chip = (t: string) =>
    `<span style="background:${S.s100};border-radius:8px;padding:5px 10px;font-size:16px;font-variant-numeric:tabular-nums">${t}</span>`
  // The team's day, with the new event's slot outlined, so a free time is easy to pick
  const t = TEAM[TODAY]
  const bar = `<div style="position:relative;height:22px;margin:2px 0 0 0">
      <div style="position:absolute;left:0;right:0;top:9px;height:4px;border-radius:2px;background:${S.s100}"></div>
      ${t.map(([s, e]) => `<div style="position:absolute;left:${((s - 8) / 14) * 100}%;width:${((e - s) / 14) * 100}%;top:9px;height:4px;border-radius:2px;background:${CAL.team}"></div>`).join("")}
      ${eventsOn(TODAY)
        .map(
          ev =>
            `<div style="position:absolute;left:${((ev.s - 8) / 14) * 100}%;width:${((ev.e - ev.s) / 14) * 100}%;top:9px;height:4px;border-radius:2px;background:${S.s400}"></div>`,
        )
        .join("")}
      <div style="position:absolute;left:${((13 - 8) / 14) * 100}%;width:${(0.5 / 14) * 100}%;top:2px;height:18px;border:2px solid ${S.s900};border-radius:4px"></div>
    </div>
    <div style="display:flex;justify-content:space-between;font-size:11px;color:${S.s400}"><span>8:00</span><span>12:00</span><span>16:00</span><span>20:00</span></div>`
  const inner = `
    <div style="display:flex;align-items:center;height:52px;padding:0 16px;border-bottom:1px solid ${S.s200}">
      <span style="font-size:16px;color:${S.s600}">Cancel</span>${spacer}<span style="font-size:16px;font-weight:600">New event</span>${spacer}
      <span style="background:${S.s900};color:#fff;border-radius:9px;padding:6px 14px;font-size:15px;font-weight:600">Save</span>
    </div>
    <div style="padding:14px 16px">
      <div style="border:1.5px solid ${S.s900};border-radius:11px;height:50px;display:flex;align-items:center;padding:0 14px;font-size:18px;font-weight:600">Call with Leslie<span style="width:2px;height:22px;background:#2563eb;margin-left:1px"></span></div>
      ${card([
        r(P.clock, "All day", toggle(false)),
        r(
          "",
          `<span style="color:${S.s500};width:52px">Starts</span>${chip("Wed 2 Dec")}${chip("13:00")}`,
        ),
        r(
          "",
          `<span style="color:${S.s500};width:52px">Ends</span>${chip("Wed 2 Dec")}${chip("13:30")}`,
        ),
        `<div style="padding:4px 14px 12px 46px"><div style="display:flex;align-items:center;gap:6px;font-size:12.5px;color:${S.s500}"><span style="width:8px;height:8px;border-radius:2px;background:${CAL.team}"></span>DevResults team free until 14:30</div>${bar}</div>`,
        r(
          P.repeat,
          `<span style="color:${S.s500}">Does not repeat</span>`,
          svg(P.right, 16, S.s400),
        ),
      ])}
      ${card([
        r("", `${dot(CAL.herb, 10)}<span>Herb</span>`, svg(P.down, 16, S.s400)),
        r(P.video, "Add Zoom meeting", toggle(true)),
        r(
          P.users,
          `<span style="background:${S.s100};border-radius:14px;padding:3px 6px 3px 10px;font-size:14px;display:flex;align-items:center;gap:4px">Leslie Sage${svg(P.x, 14, S.s500)}</span><span style="color:${S.s400}">Add guests</span>`,
        ),
        r(P.pin, `<span style="color:${S.s400}">Location</span>`),
        r(P.bell, "10 minutes before", svg(P.right, 16, S.s400)),
        r(P.text, `<span style="color:${S.s400}">Description (Markdown)</span>`),
      ])}
    </div>`
  return phone(
    bBase() +
      dim(0.4) +
      abs(
        0,
        SB + 8,
        W,
        H - SB - 8,
        `background:#fff;border-radius:14px 14px 0 0;overflow:hidden`,
        inner,
      ),
    { darkStatus: true },
  )
}

// ======================================================================
// C · Agenda only
// ======================================================================

function agendaDay(d: number, w: number) {
  const day = dayOf(d)
  const today = d === TODAY
  const wx = WX[d]
  let o = `<div style="display:flex;align-items:center;gap:8px;height:30px;margin-top:18px">
      <span style="font-size:17px;font-weight:600">${DOW_LONG[day.dow]} ${day.n} ${MONTHS[day.m]}</span>
      ${today ? `<span style="font-size:11.5px;font-weight:600;color:#fff;background:${S.s900};border-radius:5px;padding:1px 7px">Today</span>` : ""}
      ${spacer}<span style="display:flex;align-items:center;gap:4px;font-size:13px;color:${S.s500}">${wxIcon(daySummary(d), 16)}<span style="color:${S.s900};font-weight:500">${wx.hi}°</span>${wx.lo}°</span>
    </div>
    <div style="position:relative;height:34px;margin-top:4px">${hStrip(0, 0, w, d, true, today)}</div>`
  o += (TASKS[d] ?? [])
    .map(t =>
      taskRow(
        t.title,
        14.5,
        `<span style="font-size:12px;color:${S.s400}">snoozed ${t.snoozed}</span>`,
      ),
    )
    .join("")
  const evs = eventsOn(d)
  let nowDone = !today
  evs.forEach(ev => {
    if (!nowDone && ev.s > NOW) {
      o += `<div style="display:flex;align-items:center;gap:8px;height:22px;font-size:11.5px;color:${NOWC};font-weight:600"><span>10:40</span><span style="flex:1;height:1.5px;background:${NOWC}"></span></div>`
      nowDone = true
    }
    const sub = [ev.where, ev.zoom ? "Zoom" : ""].filter(Boolean).join(" · ")
    o += `<div style="display:flex;gap:12px;align-items:stretch;min-height:52px;padding:6px 0">
        <span style="width:46px;flex:none;font-size:14px;font-variant-numeric:tabular-nums;color:${S.s900};font-weight:500;line-height:19px">${hm(ev.s)}<div style="color:${S.s400};font-weight:400;font-size:12.5px">${hm(ev.e)}</div></span>
        <span style="width:4px;border-radius:2px;background:${CAL[ev.cal]};flex:none"></span>
        <span style="flex:1;min-width:0;display:flex;flex-direction:column;justify-content:center"><span style="font-size:15.5px;font-weight:500;${ellipsis}">${ev.title}</span>${sub ? `<span style="font-size:13px;color:${S.s500};display:flex;align-items:center;gap:4px">${ev.zoom ? svg(P.video, 14, S.s500) : svg(P.pin, 14, S.s500)}${sub}</span>` : ""}</span>
      </div>`
  })
  if (TEAM[d]) o += `<div style="margin-top:4px">${teamBar(d, w)}</div>`
  return o
}

function cHeader(open = false) {
  return header(
    `<span style="display:flex;align-items:center;gap:4px;padding-left:10px">${title("December", 20)}${svg(open ? P.up : P.down, 18, S.s500)}</span>${spacer}${pill("Today")}${iconBtn(P.search, S.s700, 21)}`,
    SB,
    54,
  )
}
function cBase() {
  let o = abs(
    16,
    SB + 54 - 14,
    W - 32,
    H - SB - 40,
    "overflow:hidden",
    agendaDay(TODAY, W - 32) + agendaDay(TODAY + 1, W - 32) + agendaDay(TODAY + 2, W - 32),
  )
  o += cHeader()
  return o
}

function cAgenda() {
  return phone(cBase() + fab())
}

function cMonth() {
  const cw = (W - 24) / 7
  let g = ""
  ;["S", "M", "T", "W", "T", "F", "S"].forEach(
    (l, i) =>
      (g += abs(
        12 + i * cw,
        10,
        cw,
        16,
        `font-size:11.5px;color:${S.s400};text-align:center;font-weight:500`,
        l,
      )),
  )
  for (let r = 0; r < 5; r++)
    for (let c = 0; c < 7; c++) {
      const k = r * 7 + c
      const day = dayOf(k)
      const today = k === TODAY
      const other = day.m !== 11
      const hol = HOLIDAYS[k]
      const marks = [
        ...(hol ? [CAL.holiday] : []),
        ...eventsOn(k)
          .filter(e => e.title !== "Standup")
          .map(e => CAL[e.cal]),
      ].slice(0, 3)
      g += abs(
        12 + c * cw,
        32 + r * 48,
        cw,
        48,
        `display:flex;flex-direction:column;align-items:center;gap:3px;padding-top:4px`,
        `<span style="width:32px;height:32px;border-radius:16px;display:flex;align-items:center;justify-content:center;font-size:16px;font-weight:${today ? 600 : 500};${today ? `background:${S.s900};color:#fff` : `color:${other ? S.s300 : k < TODAY ? S.s400 : S.s900}`}">${day.n}</span>
         <span style="display:flex;gap:3px;height:5px">${marks.map(c2 => dot(k < TODAY ? mix(c2, 0.4) : c2, 5)).join("")}</span>`,
      )
    }
  const panel = abs(
    0,
    SB + 54,
    W,
    338,
    `background:#fff;border-bottom:1px solid ${S.s200};box-shadow:0 10px 24px rgba(28,25,23,.12)`,
    g +
      abs(
        16,
        284,
        W - 32,
        44,
        `display:flex;align-items:center;font-size:14.5px;color:${S.s600}`,
        `<span style="display:flex;align-items:center;gap:2px">${svg(P.left, 18, S.s500)}November</span>${spacer}<span style="display:flex;align-items:center;gap:2px">January${svg(P.right, 18, S.s500)}</span>`,
      ),
  )
  return phone(
    cBase() + abs(0, SB + 54, W, H, "background:rgba(28,25,23,.28)") + panel + cHeader(true),
  )
}

function cForecast() {
  const d = TODAY
  const hours = Array.from({ length: 9 }, (_, i) => 10 + i)
  const cols = hours
    .map(
      (h, i) =>
        `<div style="width:46px;flex:none;display:flex;flex-direction:column;align-items:center;gap:6px">
          <span style="font-size:12.5px;color:${i === 0 ? S.s900 : S.s500};font-weight:${i === 0 ? 600 : 400}">${i === 0 ? "Now" : h}</span>
          ${wxIcon(condAt(d, h), 22, isNight(h + 0.5))}
          <span style="font-size:14px;font-weight:600">${Math.round(tempAt(d, h))}°</span>
          <span style="font-size:11px;color:${condAt(d, h) === "R" ? RAIN : "transparent"};font-weight:500">${h === 14 || h === 17 ? "1" : "2"} mm</span>
        </div>`,
    )
    .join("")
  const bars = Array.from({ length: 24 }, (_, h) => {
    const t = tempAt(d, h + 0.5)
    return `<div style="flex:1;height:${8 + (t - 6) * 6}px;background:${tempColor(t)};border-radius:2px 2px 0 0;${h + 1 <= NOW ? "opacity:.45" : ""}"></div>`
  }).join("")
  const nextDays = [4, 5, 6, 7]
    .map(k => {
      const w = WX[k]
      const day = dayOf(k)
      const lo = (w.lo - 5) / 14
      const hi = (w.hi - 5) / 14
      return `<div style="display:flex;align-items:center;gap:12px;height:40px;font-size:15px;border-top:1px solid ${S.s100}">
          <span style="width:40px">${DOW[day.dow]}</span>${wxIcon(daySummary(k), 20)}
          <span style="width:30px;text-align:right;color:${S.s500}">${w.lo}°</span>
          <span style="position:relative;flex:1;height:5px;border-radius:3px;background:${S.s100}"><span style="position:absolute;left:${lo * 100}%;width:${(hi - lo) * 100}%;top:0;bottom:0;border-radius:3px;background:linear-gradient(90deg,${tempColor(w.lo)},${tempColor(w.hi)})"></span></span>
          <span style="width:30px;font-weight:600">${w.hi}°</span></div>`
    })
    .join("")
  const inner = abs(
    20,
    24,
    W - 40,
    560,
    "",
    `<div style="display:flex;align-items:center;font-size:13.5px;color:${S.s500}">Wednesday 2 December${spacer}<span style="display:flex;align-items:center;gap:4px">${svg(P.location, 14, S.s500)}Barcelona</span></div>
     <div style="display:flex;align-items:center;gap:12px;margin-top:10px">${wxIcon("R", 40)}<span style="font-size:38px;font-weight:600;letter-spacing:-1px">${Math.round(tempAt(TODAY, NOW))}°</span><span style="font-size:15px;color:${S.s500};line-height:20px">High 12° · low 9°<br><span style="color:${S.s900};font-weight:500">Rain 14:00–18:00</span></span></div>
     <div style="display:flex;margin:16px -20px 0 -20px;padding:0 12px;overflow:hidden">${cols}</div>
     <div style="display:flex;align-items:flex-end;gap:2px;height:70px;margin-top:14px;position:relative">${bars}<div style="position:absolute;left:${(NOW / 24) * 100}%;top:0;bottom:0;width:2px;background:${NOWC}"></div></div>
     <div style="display:flex;justify-content:space-between;font-size:11px;color:${S.s400};margin-top:4px"><span>0:00</span><span>6:00</span><span>12:00</span><span>18:00</span><span>24:00</span></div>
     <div style="display:flex;gap:18px;margin-top:14px;font-size:13.5px;color:${S.s600}"><span style="display:flex;align-items:center;gap:5px">${svg(P.sunrise, 17, S.s500)}8:06</span><span style="display:flex;align-items:center;gap:5px">${svg(P.sunset, 17, S.s500)}17:22</span><span style="display:flex;align-items:center;gap:5px">${svg(P.moon, 15, S.s500)}Last quarter</span></div>
     <div style="margin-top:14px">${nextDays}</div>`,
  )
  return phone(cBase() + dim() + sheet(196, inner))
}

// ======================================================================
// D · Month with a day sheet
// ======================================================================

function dHeader() {
  return header(
    `${iconBtn(P.menu)}${title("December 2026")}${spacer}${pill("Today")}${iconBtn(P.plus, S.s900, 24)}`,
  )
}
function dMonth(y: number, rows: number, rowH: number) {
  const cw = W / 7
  let o = abs(
    0,
    y,
    W,
    24,
    `display:flex;border-bottom:1px solid ${S.s200}`,
    ["S", "M", "T", "W", "T", "F", "S"]
      .map(
        l =>
          `<span style="flex:1;text-align:center;font-size:11.5px;color:${S.s400};font-weight:500;line-height:24px">${l}</span>`,
      )
      .join(""),
  )
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < 7; c++) {
      const k = r * 7 + c
      const day = dayOf(k)
      const today = k === TODAY
      const other = day.m !== 11
      const past = k < TODAY
      const hol = HOLIDAYS[k]
      const evs = eventsOn(k)
      const marks = [
        ...(hol
          ? [
              `<div style="height:14px;border-radius:3px;background:#fdf0d9;color:#8a4b06;font-size:9px;font-weight:600;line-height:14px;padding:0 3px;${ellipsis}">${hol}</div>`,
            ]
          : []),
        ...evs
          .filter(e => e.title !== "Standup")
          .map(
            e =>
              `<div style="height:14px;border-radius:3px;background:${past ? mix(CAL[e.cal], 0.35) : CAL[e.cal]};color:${past ? S.s700 : "#fff"};font-size:9px;font-weight:600;line-height:14px;padding:0 3px;${ellipsis}">${e.title}</div>`,
          ),
      ].slice(0, 2)
      const standup = evs.some(e => e.title === "Standup")
      const wxd = k >= TODAY && k < WX.length && k <= TODAY + 6
      o += abs(
        c * cw,
        y + 24 + r * rowH,
        cw,
        rowH,
        `border-bottom:1px solid ${S.s100};${c > 0 ? `border-left:1px solid ${S.s100};` : ""}padding:4px 3px;${k === TODAY ? `background:${S.s50}` : ""}`,
        `<div style="display:flex;align-items:center;justify-content:space-between;height:22px;padding:0 1px">
           <span style="min-width:22px;height:22px;border-radius:11px;display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:${today ? 600 : 500};${today ? `background:${S.s900};color:#fff` : `color:${other ? S.s300 : past ? S.s400 : S.s900}`}">${day.n}</span>
           ${wxd ? wxIcon(daySummary(k), 13) : ""}
         </div>
         <div style="display:flex;flex-direction:column;gap:2px;margin-top:3px">${marks.join("")}</div>
         ${standup ? `<div style="position:absolute;left:5px;bottom:5px;display:flex;gap:2px">${dot(past ? mix(CAL.herb, 0.4) : CAL.herb, 4)}</div>` : ""}`,
      )
    }
  return o
}

function dBase() {
  return dHeader() + dMonth(SB + 52, 5, 66)
}
function dDaySheetContent(w: number) {
  const wx = WX[TODAY]
  return `<div style="display:flex;align-items:center;gap:8px;height:30px">
      <span style="font-size:18px;font-weight:600">Wednesday 2 December</span>${spacer}
      <span style="display:flex;align-items:center;gap:4px;font-size:13px;color:${S.s500}">${wxIcon("R", 16)}<span style="color:${S.s900};font-weight:500">${wx.hi}°</span>${wx.lo}°</span></div>
    <div style="font-size:13px;color:${S.s500};margin-top:1px">Rain 14:00–18:00</div>
    <div style="margin-top:6px">${(TASKS[TODAY] ?? []).map(t => taskRow(t.title, 14.5)).join("")}</div>
    ${eventsOn(TODAY)
      .map(
        ev => `<div style="display:flex;align-items:center;gap:12px;height:44px;border-top:1px solid ${S.s100}">
        <span style="width:44px;font-size:14px;font-variant-numeric:tabular-nums;color:${S.s500}">${hm(ev.s)}</span>
        <span style="width:4px;height:28px;border-radius:2px;background:${CAL[ev.cal]}"></span>
        <span style="flex:1;font-size:15.5px;font-weight:500;${ellipsis}">${ev.title}</span>
        <span style="font-size:13px;color:${S.s400}">${range(ev.s, ev.e).split("–")[1]}</span></div>`,
      )
      .join("")}
    <div style="border-top:1px solid ${S.s100};padding-top:6px">${teamBar(TODAY, w)}</div>`
}

function dMonthSheet() {
  return phone(dBase() + sheet(468, abs(20, 22, W - 40, 340, "", dDaySheetContent(W - 40))))
}

function dExpanded() {
  let o = dHeader()
  // The month folds to the selected week
  o += weekRibbon(SB + 52, TODAY, false)
  const sy = SB + 52 + 68
  let s = abs(
    20,
    18,
    W - 40,
    60,
    "",
    `<div style="display:flex;align-items:center;gap:8px;height:30px"><span style="font-size:18px;font-weight:600">Wednesday 2 December</span>${spacer}<span style="display:flex;align-items:center;gap:4px;font-size:13px;color:${S.s500}">${wxIcon("R", 16)}<span style="color:${S.s900};font-weight:500">12°</span>9°</span></div>
     <div style="margin-top:2px">${(TASKS[TODAY] ?? []).map(t => taskRow(t.title, 14.5)).join("")}</div>`,
  )
  const gy = 124
  s += abs(0, gy - 1, W, 1, `background:${S.s200}`)
  s += timeGrid({
    x: 0,
    y: gy,
    w: W,
    h: H - sy - gy - 6,
    days: [TODAY],
    H0: 8,
    H1: 20,
    gutter: 50,
    spine: true,
    big: true,
  })
  o += abs(
    0,
    sy,
    W,
    H - sy,
    `background:#fff;border-radius:16px 16px 0 0;box-shadow:0 -6px 24px rgba(28,25,23,.1);overflow:hidden`,
    abs(177, 7, 36, 5, `background:${S.s300};border-radius:3px`) + s,
  )
  return phone(o)
}

function dQuick() {
  const KB = 291
  const ky = H - KB
  const keyRow = (keys: string[], y: number, inset = 0) => {
    const kw = 33
    const gap = 6
    const total = keys.length * kw + (keys.length - 1) * gap
    const x0 = (W - total) / 2 + inset
    return keys
      .map((k, i) =>
        abs(
          x0 + i * (kw + gap),
          y,
          kw,
          42,
          `background:#fff;border-radius:5px;box-shadow:0 1px 0 #898a8d;display:flex;align-items:center;justify-content:center;font-size:22px;color:#000`,
          k,
        ),
      )
      .join("")
  }
  let kb = abs(0, 0, W, KB, `background:#d1d4da`)
  kb += keyRow("qwertyuiop".split(""), 8)
  kb += keyRow("asdfghjkl".split(""), 62)
  kb += keyRow("zxcvbnm".split(""), 116)
  kb += abs(
    3,
    116,
    42,
    42,
    `background:#abb0ba;border-radius:5px;box-shadow:0 1px 0 #898a8d;display:flex;align-items:center;justify-content:center;font-size:18px`,
    "⇧",
  )
  kb += abs(
    W - 45,
    116,
    42,
    42,
    `background:#abb0ba;border-radius:5px;box-shadow:0 1px 0 #898a8d;display:flex;align-items:center;justify-content:center;font-size:18px`,
    "⌫",
  )
  kb += abs(
    3,
    170,
    88,
    42,
    `background:#abb0ba;border-radius:5px;box-shadow:0 1px 0 #898a8d;font-size:16px;display:flex;align-items:center;justify-content:center`,
    "123",
  )
  kb += abs(
    97,
    170,
    196,
    42,
    `background:#fff;border-radius:5px;box-shadow:0 1px 0 #898a8d;font-size:16px;display:flex;align-items:center;justify-content:center`,
    "space",
  )
  kb += abs(
    299,
    170,
    88,
    42,
    `background:#abb0ba;border-radius:5px;box-shadow:0 1px 0 #898a8d;font-size:16px;display:flex;align-items:center;justify-content:center`,
    "return",
  )
  const chip = (t: string, dark = false) =>
    `<span style="display:inline-flex;align-items:center;gap:6px;height:36px;padding:0 12px;border-radius:10px;font-size:15px;${dark ? `background:${S.s900};color:#fff` : `background:${S.s100};color:${S.s900}`}">${t}</span>`
  const qs = abs(
    0,
    ky - 250,
    W,
    250,
    `background:#fff;border-radius:16px 16px 0 0;box-shadow:0 -6px 24px rgba(28,25,23,.12)`,
    abs(
      16,
      16,
      W - 32,
      226,
      "",
      `<div style="display:flex;align-items:center;gap:8px"><span style="font-size:13px;font-weight:600;color:${S.s500}">New event</span>${spacer}<span style="font-size:14px;color:${S.s500}">More options</span></div>
       <div style="display:flex;align-items:center;height:48px;margin-top:6px;font-size:20px;font-weight:600">Call with Leslie<span style="width:2px;height:24px;background:#2563eb;margin-left:1px"></span></div>
       <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:4px">
         ${chip(`${svg(P.clock, 16, S.s600)}Wed 2 Dec · 13:00–13:30`)}
         ${chip(`${dot(CAL.herb, 9)}Herb`)}
         ${chip(`${svg(P.video, 16, S.s600)}Zoom`)}
         ${chip(`${svg(P.users, 16, S.s600)}Leslie Sage`)}
       </div>
       <div style="display:flex;justify-content:flex-end;margin-top:12px">${chip("Save", true)}</div>`,
    ),
  )
  // The month stays visible above, with the new event's day marked
  return phone(dBase() + dim(0.28) + qs + abs(0, ky, W, KB, "", kb), { darkHome: false })
}

/** Give the interactive mockup the same dates, weather and artwork as the original gallery. */
function buildPhone() {
  const days = Array.from({ length: 35 }, (_, d) => ({
    ...dayOf(d),
    events: eventsOn(d),
    tasks: TASKS[d]?.map(task => task.title) ?? [],
    holiday: HOLIDAYS[d],
    team: TEAM[d] ?? [],
    weather: WX[d] && {
      ...WX[d],
      icon: wxIcon(daySummary(d), 16),
      colors: Array.from({ length: 24 }, (_, h) => tempColor(tempAt(d, h))),
    },
  }))
  const data = {
    days,
    icons: P,
    colors: CAL,
    today: TODAY,
    now: NOW,
    months: MONTHS,
    weekdays: DOW_LONG,
  }
  const template = readFileSync(join(here, "mobile.template.html"), "utf8")
  writeFileSync(
    join(here, "mobile.html"),
    template.replace("{{DATA}}", () => JSON.stringify(data)),
  )
}

buildPhone()

// ---------- Assemble ----------

type Screen = { label: string; note: string; html: string }
const canvas = (screens: Screen[]) => {
  const xs = [30, 445, 860]
  const body = screens
    .map(
      (s, i) =>
        abs(
          xs[i],
          14,
          W,
          30,
          `font-size:13.5px;color:${S.s600};${ellipsis}`,
          `<strong style="color:${S.s900};font-weight:600">${s.label}</strong> · ${s.note}`,
        ) + abs(xs[i], 52, W, H, "", s.html),
    )
    .join("")
  return `<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@400;500;600&display=swap"><style>body{margin:0;background:#f0efec}*{box-sizing:border-box}</style></head><body><div style="width:1280px;height:920px;position:relative;overflow:hidden;font-family:'IBM Plex Sans',sans-serif;background:#f0efec;color:${S.s900}">${body}</div></body></html>`
}

const OPTIONS = [
  {
    name: "A · Three days",
    why: "The desktop week narrowed to three days starting today, with the same weather band, busy stripes and filled events, so the phone reads like the Mac; the sidebar becomes a drawer and event details a bottom sheet.",
    tradeoff:
      "At 115 pixels a column, titles wrap or truncate and the weather band is only a hint; it's the most cramped to tap and drag in.",
    screens: [
      { label: "Three days", note: "swipe sideways for more", html: aGrid() },
      { label: "Event sheet", note: "tap an event; RSVP in reach", html: aSheet() },
      {
        label: "Calendars drawer",
        note: "the sidebar, with touch-sized controls",
        html: aDrawer(),
      },
    ],
  },
  {
    name: "B · One day, weather spine",
    why: "One day at full width, with hourly weather running down beside the hours so you can see the rain arriving after the dentist; a week ribbon on top shows each day's forecast, and tabs switch to Month and Agenda.",
    tradeoff: "You see one day at a time, so comparing days means swiping or switching to Month.",
    screens: [
      { label: "Day", note: "swipe sideways for the next day", html: bDay() },
      { label: "Event", note: "full screen, with the weather at that time", html: bDetail() },
      { label: "New event", note: "team availability under the times", html: bNew() },
    ],
  },
  {
    name: "C · Agenda only",
    why: 'The phone answers "what\'s next?": a continuous list of days, each headed by its 24-hour weather strip, with the month one tap away under the title and no grid at all; planning stays on the Mac.',
    tradeoff:
      "Free time has to be read rather than seen, and there's nowhere to drag an event to a new time.",
    screens: [
      { label: "Agenda", note: "scrolls continuously in both directions", html: cAgenda() },
      { label: "Jump to a date", note: "tap the month name", html: cMonth() },
      { label: "Forecast", note: "tap a day's weather strip", html: cForecast() },
    ],
  },
  {
    name: "D · Month with day sheet",
    why: "The month is home, with a bottom sheet for the chosen day; drag the sheet up and the month folds into one week above that day's timeline, as in Apple's Calendar.",
    tradeoff:
      "Month cells fit only two short marks, so most of the reading happens in the sheet, and the sheet's two heights are one more gesture to learn.",
    screens: [
      { label: "Month", note: "scrolls down by week; today's sheet below", html: dMonthSheet() },
      { label: "Sheet pulled up", note: "the month folds to one week", html: dExpanded() },
      { label: "Quick add", note: "the keyboard-open state", html: dQuick() },
    ],
  },
]

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;")
const pages = OPTIONS.map(op => canvas(op.screens))
const tpl = readFileSync(join(homedir(), ".claude/skills/mockup-browser/template.html"), "utf8")
const out = tpl
  .replaceAll("{{TITLE}}", "Calendar on the phone")
  .replace(
    "{{SUBTITLE}}",
    "Four ways to adapt the chosen desktop design to an iPhone, three screens each. Every option shows the same fictional week as the desktop mockups: today is Wednesday 2 December 2026 at 10:40 in Barcelona. Compare shape, not content.",
  )
  .replace(
    "{{TABS}}",
    OPTIONS.map((op, i) => `<button class="tab" data-i="${i}">${op.name}</button>`).join(
      "\n      ",
    ),
  )
  .replace(
    "{{PANELS}}",
    OPTIONS.map(
      (op, i) => `<section class="panel" data-i="${i}" hidden>
        <div class="meta">
          <p><strong>Why:</strong> ${op.why}</p>
          <p><strong>Tradeoff:</strong> ${op.tradeoff}</p>
        </div>
        <div class="frame-wrap" style="--w: 1280; --h: 920">
          <iframe title="${op.name}" width="1280" height="920" loading="lazy" srcdoc="${esc(pages[i])}"></iframe>
        </div>
      </section>`,
    ).join("\n      "),
  )
writeFileSync(join(here, "mobile-directions.html"), out)
if (process.argv.includes("--pages"))
  pages.forEach((p, i) => writeFileSync(join(here, `mobile-${i}.html`), p))
console.log("wrote mobile-directions.html")
