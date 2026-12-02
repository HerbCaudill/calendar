// Builds ui-directions.html (round 2): week, month and agenda views in the tasks app's
// monochrome style, with three experiments for hourly weather strips in the week view.
// Run with: node build.ts
import { readFileSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { homedir } from "node:os"

const here = dirname(fileURLToPath(import.meta.url))

// ---------- Palette (Tailwind stone, as in the tasks app) ----------

const S = {
  white: "#ffffff",
  s50: "#fafaf9",
  s100: "#f5f5f4",
  s200: "#e7e5e4",
  s300: "#d6d3d1",
  s400: "#a8a29e",
  s500: "#78716c",
  s600: "#57534e",
  s700: "#44403c",
  s900: "#1c1917",
  black: "#0c0a09",
}
const CAL = {
  work: "#2563eb",
  personal: "#16a34a",
  holiday: "#d97706",
  team: "#7c3aed",
  family: "#ea580c",
  us: S.s400,
}
const NOWC = "#ef4444"

// ---------- Shared fictional data: week of 30 Nov – 6 Dec 2026, today Wed 2 Dec 10:40 ----------

type Cal = "work" | "personal"
type Ev = { d: number; s: number; e: number; title: string; cal: Cal; where?: string }

const DAYS = [
  { dow: "Mon", name: "Monday", n: 30, mon: "November" },
  { dow: "Tue", name: "Tuesday", n: 1, mon: "December" },
  { dow: "Wed", name: "Wednesday", n: 2, mon: "December" },
  { dow: "Thu", name: "Thursday", n: 3, mon: "December" },
  { dow: "Fri", name: "Friday", n: 4, mon: "December" },
  { dow: "Sat", name: "Saturday", n: 5, mon: "December" },
  { dow: "Sun", name: "Sunday", n: 6, mon: "December" },
  { dow: "Mon", name: "Monday", n: 7, mon: "December" },
]
const TODAY = 2
const NOW = 10 + 40 / 60
const SUNRISE = 8 + 6 / 60
const SUNSET = 17 + 22 / 60

const EVENTS: Ev[] = [
  ...[0, 1, 2, 3, 4, 7].map(d => ({ d, s: 16, e: 16.25, title: "Standup", cal: "work" as Cal })),
  { d: 0, s: 17, e: 18, title: "Product review with Leslie", cal: "work" },
  { d: 1, s: 13.5, e: 15, title: "Lunch with Lynne", cal: "personal", where: "Can Culleretes" },
  { d: 1, s: 18, e: 19, title: "Client call – Horizon Aid", cal: "work" },
  { d: 2, s: 12, e: 13, title: "Dentist", cal: "personal", where: "Dr. Puig, Gràcia" },
  { d: 2, s: 17, e: 18, title: "Calendar design review", cal: "work" },
  { d: 3, s: 16.5, e: 18, title: "Board prep with Shane", cal: "work" },
  { d: 3, s: 19.5, e: 21, title: "Dinner with Marta and Jordi", cal: "personal", where: "Bar Mut" },
  { d: 4, s: 16.5, e: 17, title: "1:1 with Brent", cal: "work" },
  { d: 4, s: 18, e: 20, title: "Drive to Tamariu", cal: "personal" },
  { d: 5, s: 10, e: 13, title: "Hike – Camí de Ronda", cal: "personal" },
  { d: 6, s: 17.5, e: 19.5, title: "Drive back to Barcelona", cal: "personal" },
]
const ALLDAY = [{ d: 6, title: "Constitution Day" }]
const TASKS = [
  { d: 0, title: "Reply to Leslie about onboarding doc", snoozed: "23 Nov" },
  { d: 2, title: "Book Calvin's flight home", snoozed: "18 Nov" },
  { d: 2, title: "Renew car insurance", snoozed: "25 Nov" },
  { d: 3, title: "Review Q1 budget draft", snoozed: "27 Nov" },
  { d: 4, title: "Call plumber about Tamariu boiler", snoozed: "29 Nov" },
]
const TEAM: [number, number, number][] = [
  [0, 15, 16.25],
  [0, 17, 18.5],
  [0, 19, 20],
  [1, 15.5, 16.25],
  [1, 18, 19],
  [1, 20, 21],
  [2, 14.5, 16.25],
  [2, 17, 18],
  [2, 19.5, 21],
  [3, 15, 16.25],
  [3, 16.5, 18],
  [3, 20, 21],
  [4, 16, 17],
  [4, 18, 19.5],
  [7, 15, 16.25],
  [7, 17, 18],
]

// Hourly weather. Conditions per hour 0–23: S clear, P partly cloudy, C cloudy, R rain.
const WX = [
  { hi: 15, lo: 8, hiH: 15, loH: 7.5, cond: "SSSSSSSSSSSSSSSSSSSSSSSS" },
  { hi: 14, lo: 9, hiH: 15.5, loH: 7.5, cond: "SSSSSSSSSSSSSPPPPPCCCCCC" },
  { hi: 12, lo: 9, hiH: 13.5, loH: 8, cond: "CCCCCCCCCCCCCCRRRRCCCCCC" },
  { hi: 13, lo: 7, hiH: 15, loH: 7.5, cond: "CCCCCCCCCCCPPPSSSSSSSSSS" },
  { hi: 15, lo: 8, hiH: 15, loH: 7.5, cond: "SSSSSSSSSSSSSSSSSSSSSSSS" },
  { hi: 16, lo: 9, hiH: 16, loH: 7.5, cond: "SSSSSSSSSSSSSSSSSSSSSSSS" },
  { hi: 14, lo: 10, hiH: 14, loH: 8, cond: "CCCCCCCCCCPPPPCCCCCCCCCC" },
  { hi: 14, lo: 7, hiH: 15, loH: 7.5, cond: "SSSSSSSSSSSSSSSSSSSSSSSS" },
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
const COND_NAME: Record<string, string> = { S: "Clear", P: "Partly cloudy", C: "Cloudy", R: "Rain" }

// Absolute temperature scale, so a cold day always looks cold.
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
  const a = hex(c0),
    b = hex(c1)
  return `rgb(${a.map((x, k) => Math.round(x + (b[k] - x) * f)).join(",")})`
}
const SUN = "#f5b80f"
const condFill = (c: string, night: boolean, dir: "v" | "h") => {
  const deg = dir === "v" ? 0 : 90
  if (c === "S") return night ? "#cfd6e3" : SUN
  if (c === "P")
    return night ? "#c9cbd1" : `repeating-linear-gradient(${deg}deg, ${SUN} 0 4px, #c4bfb9 4px 8px)`
  if (c === "C") return "#bdb7b1"
  return `repeating-linear-gradient(${deg + 45}deg, #2f7de1 0 3px, #8dbcf2 3px 5px)`
}

const pad = (n: number) => String(n).padStart(2, "0")
const hm = (h: number) => `${Math.floor(h)}:${pad(Math.round((h % 1) * 60))}`
const range = (s: number, e: number) => `${hm(s)}–${hm(e)}`

// ---------- Icons (Tabler-style) ----------

const svg = (paths: string, size: number, color: string, sw = 2) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" style="display:inline-block;vertical-align:middle;flex:none">${paths}</svg>`
const P = {
  left: `<path d="M15 6l-6 6l6 6"/>`,
  right: `<path d="M9 6l6 6l-6 6"/>`,
  down: `<path d="M6 9l6 6l6-6"/>`,
  search: `<circle cx="10" cy="10" r="7"/><path d="M21 21l-6-6"/>`,
  eye: `<circle cx="12" cy="12" r="2"/><path d="M22 12c-2.667 4.667-6 7-10 7s-7.333-2.333-10-7c2.667-4.667 6-7 10-7s7.333 2.333 10 7"/>`,
  eyeOff: `<path d="M10.585 10.587a2 2 0 0 0 2.829 2.828"/><path d="M16.681 16.673a8.717 8.717 0 0 1-4.681 1.327c-3.6 0-6.6-2-9-6c1.272-2.12 2.712-3.678 4.32-4.674m2.86-1.146a9.055 9.055 0 0 1 1.82-.18c3.6 0 6.6 2 9 6c-.666 1.11-1.379 2.067-2.138 2.87"/><path d="M3 3l18 18"/>`,
  stripe: `<path d="M12 4v16" stroke-width="3"/>`,
  circle: `<circle cx="12" cy="12" r="8.5"/>`,
  check: `<path d="M5 12l5 5l10-10"/>`,
  keyboard: `<rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 10h0m4 0h0m4 0h0m4 0h0M6 14h0m12 0h0M9 14h6"/>`,
  video: `<path d="M15 10l4.553-2.276A1 1 0 0 1 21 8.618v6.764a1 1 0 0 1-1.447.894L15 14v-4z"/><rect x="3" y="6" width="12" height="12" rx="2"/>`,
  users: `<circle cx="9" cy="7" r="4"/><path d="M3 21v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2"/><path d="M16 3.13a4 4 0 0 1 0 7.75M21 21v-2a4 4 0 0 0-3-3.85"/>`,
  plus: `<path d="M12 5v14M5 12h14"/>`,
  calendar: `<rect x="4" y="5" width="16" height="16" rx="2"/><path d="M16 3v4M8 3v4M4 11h16"/>`,
  sunrise: `<path d="M3 17h1m16 0h1M5.6 10.6l.7.7m12.1-.7l-.7.7M8 17a4 4 0 0 1 8 0M3 21h18M12 3v6l3-3M9 6l3 3"/>`,
  sunset: `<path d="M3 17h1m16 0h1M5.6 10.6l.7.7m12.1-.7l-.7.7M8 17a4 4 0 0 1 8 0M3 21h18M12 9V3l3 3M9 6l3-3"/>`,
  cloud: `<path d="M6.657 18C4.085 18 2 15.993 2 13.517c0-2.475 2.085-4.482 4.657-4.482c.393-1.762 1.794-3.2 3.675-3.773c1.88-.572 3.956-.193 5.444 1c1.488 1.19 2.162 3.007 1.77 4.769h.99c1.913 0 3.464 1.56 3.464 3.486c0 1.927-1.551 3.487-3.465 3.487h-11.878"/>`,
}

// ---------- Page helpers ----------

const page = (inner: string) =>
  `<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@400;500;600&display=swap"><style>body{margin:0;background:#fff}*{box-sizing:border-box}</style></head><body><div style="width:1280px;height:840px;position:relative;overflow:hidden;font-family:'IBM Plex Sans',sans-serif;background:#fff;color:${S.s900}">${inner}</div></body></html>`
const abs = (x: number, y: number, w: number, h: number, style: string, inner = "") =>
  `<div style="position:absolute;left:${x}px;top:${y}px;width:${w}px;height:${h}px;${style}">${inner}</div>`
const kbd = (s: string, dark = false) =>
  `<span style="display:inline-block;min-width:18px;padding:0 4px;border-radius:4px;font-size:11px;line-height:18px;text-align:center;background:${dark ? "#3a3633" : S.s200};color:${dark ? "#e7e5e4" : S.s600};font-weight:500">${s}</span>`
const ellipsis = "white-space:nowrap;overflow:hidden;text-overflow:ellipsis"
const dot = (c: string, size = 7) =>
  `<span style="width:${size}px;height:${size}px;border-radius:${size}px;background:${c};flex:none;display:inline-block"></span>`

// ---------- Shared chrome: top bar, sidebar, view header ----------

const SIDE = 240,
  TOP = 50,
  MH = 50
const CY = TOP + MH // content top

type View = "Week" | "Month" | "Agenda"
function chrome(view: View, title: string, sub: string, main: string) {
  let o = ""
  // Top bar
  o += abs(
    0,
    0,
    1280,
    TOP,
    `border-bottom:1px solid ${S.s200};display:flex;align-items:center;gap:12px;padding:0 16px;background:#fff`,
    `<span style="width:24px;height:24px;border-radius:6px;background:${S.s900};display:flex;align-items:center;justify-content:center">${svg(P.calendar, 15, "#fff")}</span>
     <span style="display:flex;align-items:center;gap:8px;width:300px;border:1px solid ${S.s200};border-radius:8px;padding:5px 8px;font-size:13px;color:${S.s500};background:${S.s50}">${svg(P.search, 15, S.s500)}<span style="flex:1">Search or run a command</span>${kbd("⌘K")}</span>
     <span style="flex:1"></span>
     <span style="width:8px;height:8px;border-radius:4px;background:${S.s400}"></span>
     <span style="display:flex;align-items:center;gap:6px">${svg(P.keyboard, 17, S.s500)}${kbd("⌘/")}</span>`,
  )
  // Sidebar
  o += abs(0, TOP, SIDE, 840 - TOP, `border-right:1px solid ${S.s200};background:#fff`)
  o += abs(
    18,
    TOP + 16,
    204,
    20,
    `display:flex;align-items:center;justify-content:space-between;font-size:13px;font-weight:600`,
    `<span>December 2026</span><span style="display:flex;gap:6px">${svg(P.left, 15, S.s500)}${svg(P.right, 15, S.s500)}</span>`,
  )
  const mm = [
    [30, 1, 2, 3, 4, 5, 6],
    [7, 8, 9, 10, 11, 12, 13],
    [14, 15, 16, 17, 18, 19, 20],
    [21, 22, 23, 24, 25, 26, 27],
    [28, 29, 30, 31, 1, 2, 3],
  ]
  ;["M", "T", "W", "T", "F", "S", "S"].forEach(
    (d, i) =>
      (o += abs(
        18 + i * 29,
        TOP + 44,
        29,
        16,
        `font-size:10px;color:${S.s400};text-align:center`,
        d,
      )),
  )
  if (view === "Week") o += abs(16, TOP + 63, 208, 22, `background:${S.s100};border-radius:6px`)
  mm.forEach((row, r) =>
    row.forEach((n, i) => {
      const dim = (r === 0 && i === 0) || (r === 4 && i > 3)
      const today = r === 0 && n === 2
      o += abs(
        18 + i * 29,
        TOP + 63 + r * 24,
        29,
        22,
        `font-size:11px;line-height:22px;text-align:center;color:${today ? "#fff" : dim ? S.s300 : S.s700};${today ? `background:${S.s900};border-radius:11px;width:22px;margin-left:3.5px;font-weight:600` : ""}`,
        String(n),
      )
    }),
  )
  const modes = (active: 0 | 1 | 2) =>
    `<span style="display:flex;background:${S.s100};border-radius:6px;padding:2px;gap:1px">${[
      P.eyeOff,
      P.stripe,
      P.eye,
    ]
      .map(
        (p, i) =>
          `<span style="width:22px;height:18px;display:flex;align-items:center;justify-content:center;border-radius:4px;${i === active ? `background:#fff;box-shadow:0 1px 2px rgba(0,0,0,.12)` : ""}">${svg(p, 13, i === active ? S.s900 : S.s400)}</span>`,
      )
      .join("")}</span>`
  const row = (yy: number, color: string, name: string, mode: 0 | 1 | 2, square = false) =>
    abs(
      18,
      yy,
      206,
      26,
      `display:flex;align-items:center;gap:9px;font-size:13px;color:${mode === 0 ? S.s400 : S.s900}`,
      `<span style="width:9px;height:9px;border-radius:${square ? 2 : 5}px;background:${color};flex:none;${mode === 0 ? "opacity:.4" : ""}"></span><span style="flex:1;${ellipsis}">${name}</span>${modes(mode)}`,
    )
  const head = (yy: number, t: string) =>
    abs(18, yy, 200, 18, `font-size:12px;font-weight:600;color:${S.s500}`, t)
  const sy = TOP + 200
  o += head(sy, "Calendars")
  o += row(sy + 22, CAL.work, "Herb", 2)
  o += row(sy + 50, CAL.personal, "Personal", 2)
  o += row(sy + 78, CAL.holiday, "Holidays in Spain", 2)
  o += row(sy + 106, CAL.us, "Holidays in US", 0)
  o += head(sy + 148, "Groups")
  o += row(sy + 170, CAL.team, "DevResults team", 1, true)
  o += row(sy + 198, CAL.family, "Family", 0, true)
  o += abs(
    18,
    sy + 230,
    200,
    18,
    `font-size:12px;color:${S.s400};display:flex;align-items:center;gap:6px`,
    `${svg(P.plus, 13, S.s400)}New group`,
  )
  const toggle = (yy: number, icon: string, name: string, on: boolean) =>
    abs(
      18,
      yy,
      206,
      26,
      `display:flex;align-items:center;gap:9px;font-size:13px;color:${S.s900}`,
      `${icon}<span style="flex:1">${name}</span><span style="width:28px;height:16px;border-radius:8px;background:${on ? S.s900 : S.s300};position:relative"><span style="position:absolute;${on ? "right" : "left"}:2px;top:2px;width:12px;height:12px;border-radius:6px;background:#fff"></span></span>`,
    )
  o += head(sy + 272, "Layers")
  o += toggle(sy + 294, svg(P.circle, 14, S.s400), "Snoozed tasks", true)
  o += toggle(sy + 322, svg(P.cloud, 14, S.s400), "Weather", true)

  // View header
  const views = [
    ["Day", "D"],
    ["Week", "W"],
    ["Month", "M"],
    ["Agenda", "A"],
  ]
  o += abs(
    SIDE,
    TOP,
    1280 - SIDE,
    MH,
    `display:flex;align-items:center;gap:12px;padding:0 16px;border-bottom:1px solid ${S.s200}`,
    `<span style="font-size:15px;font-weight:600">${title}</span><span style="font-size:13px;color:${S.s500}">${sub}</span>
     <span style="display:flex;align-items:center;gap:6px;font-size:13px;color:${S.s600};margin-left:8px">Today ${kbd("T")}</span>
     <span style="display:flex;gap:2px">${svg(P.left, 17, S.s500)}${svg(P.right, 17, S.s500)}</span>
     <span style="flex:1"></span>
     <span style="display:flex;background:${S.s100};border-radius:9px;padding:3px;font-size:13px">${views
       .map(
         ([l, k]) =>
           `<span style="display:flex;gap:6px;align-items:center;padding:3px 10px;border-radius:7px;${l === view ? "background:#fff;box-shadow:0 1px 2px rgba(0,0,0,.1);font-weight:500;color:" + S.s900 : `color:${S.s500}`}">${l}${l === view ? "" : ` ${kbd(k)}`}</span>`,
       )
       .join("")}</span>
     <span style="display:flex;align-items:center;gap:6px;background:${S.s900};color:#fff;border-radius:8px;padding:5px 10px 5px 8px;font-size:13px;font-weight:500">${svg(P.plus, 15, "#fff")}New event ${kbd("N", true)}</span>`,
  )
  return page(o + main)
}

// ======================================================================
// Week view with weather variants
// ======================================================================

type Variant = "edge" | "header" | "spine"
function weekView(variant: Variant) {
  const GUT = 50,
    COL = 132
  const HEAD = variant === "header" ? 86 : 50
  const ALL = 46
  const H0 = 7,
    H1 = 22
  const gridTop = CY + HEAD + ALL
  const HR = (840 - gridTop) / (H1 - H0)
  const y = (h: number) => gridTop + (h - H0) * HR
  const x = (d: number) => SIDE + GUT + d * COL
  const evLeft = variant === "edge" ? 17 : variant === "spine" ? 27 : 4
  let o = ""

  // Day headers and all-day row
  for (let d = 0; d < 8; d++) {
    const today = d === TODAY
    const w = WX[d]
    let bars = ""
    if (variant === "header") {
      // Two horizontal 24-hour strips: conditions, then temperature, with high and low marked
      const bx = 0,
        bw = COL + 1
      const hx = (h: number) => bx + (h / 24) * bw
      let cond = ""
      for (let h = 0; h < 24; h++)
        cond += `<div style="position:absolute;left:${hx(h)}px;width:${bw / 24 + 0.5}px;top:0;height:6px;background:${condFill(condAt(d, h), isNight(h), "h")}"></div>`
      const stops = Array.from(
        { length: 25 },
        (_, h) => `${tempColor(tempAt(d, h))} ${((h / 24) * 100).toFixed(1)}%`,
      ).join(",")
      const mark = (h: number, t: number, hi: boolean) =>
        `<div style="position:absolute;left:${hx(h) - 0.5}px;top:14px;width:1px;height:9px;background:${S.s500}"></div><div style="position:absolute;left:${hx(h) - 14}px;top:23px;width:28px;text-align:center;font-size:9.5px;line-height:12px;font-weight:400;color:${hi ? S.s500 : S.s400}">${Math.round(t)}°</div>`
      bars = `<div style="position:absolute;left:-1px;top:0;width:${COL + 1}px;height:40px">
        <div style="position:absolute;left:${bx}px;top:4px;width:${bw}px;height:6px;overflow:hidden">${cond}</div>
        <div style="position:absolute;left:${bx}px;top:14px;width:${bw}px;height:6px;background:linear-gradient(90deg,${stops})"></div>
        ${mark(w.loH, w.lo, false)}${mark(w.hiH, w.hi, true)}
      </div>`
    }
    o += abs(
      x(d),
      CY,
      COL,
      HEAD,
      `border-left:1px solid ${S.s100};padding:0 12px;${HEAD === 50 ? "height:50px;align-items:center" : "height:" + HEAD + "px;align-items:flex-end;padding-bottom:12px"};display:flex;gap:6px`,
      `<span style="font-size:12px;color:${today ? S.s900 : S.s500};font-weight:${today ? 600 : 500}">${DAYS[d].dow}</span>
       <span style="font-size:15px;font-weight:600;${today ? `color:#fff;background:${S.s900};border-radius:12px;min-width:24px;height:24px;line-height:24px;text-align:center;display:inline-block` : `color:${S.s900}`}">${DAYS[d].n}</span>${bars}`,
    )
    o += abs(
      x(d),
      CY + HEAD,
      COL,
      ALL,
      `border-left:1px solid ${S.s100};border-bottom:1px solid ${S.s200}`,
    )
  }
  ALLDAY.forEach(
    a =>
      (o += abs(
        x(a.d) + 5,
        CY + HEAD + 4,
        COL - 10,
        18,
        `background:#fdf0d9;color:#8a4b06;border-radius:4px;font-size:11px;font-weight:500;padding:1px 6px;${ellipsis}`,
        a.title,
      )),
  )
  const count: Record<number, number> = {}
  TASKS.forEach(t => {
    const i = (count[t.d] = (count[t.d] ?? -1) + 1)
    o += abs(
      x(t.d) + 6,
      CY + HEAD + 4 + i * 19,
      COL - 12,
      18,
      `display:flex;align-items:center;gap:5px;font-size:11.5px;color:${S.s700}`,
      `${svg(P.circle, 12, S.s400)}<span style="${ellipsis}">${t.title}</span>`,
    )
  })

  // Grid with daylight shading
  for (let d = 0; d < 8; d++) {
    const g = (h: number) => y(h) - gridTop
    o += abs(
      x(d),
      gridTop,
      COL,
      840 - gridTop,
      `border-left:1px solid ${S.s100};background:linear-gradient(180deg, ${S.s100} ${g(SUNRISE - 0.5)}px, #fff ${g(SUNRISE + 0.5)}px, #fff ${g(SUNSET - 0.5)}px, ${S.s100} ${g(SUNSET + 0.5)}px)`,
    )
  }
  for (let h = H0 + 1; h < H1; h++) {
    o += abs(SIDE + GUT, y(h), 1280 - SIDE - GUT, 1, `background:rgba(120,113,108,.1)`)
    if (h !== 8)
      o += abs(
        SIDE,
        y(h) - 7,
        GUT - 8,
        14,
        `font-size:10.5px;color:${S.s400};text-align:right`,
        `${h}:00`,
      )
  }
  o += abs(
    SIDE + 2,
    y(SUNRISE) - 7,
    GUT - 8,
    14,
    `font-size:10px;color:${S.s500};display:flex;align-items:center;justify-content:flex-end;gap:2px;background:#fff`,
    `${svg(P.sunrise, 11, S.s500)}8:06`,
  )
  o += abs(
    SIDE + 2,
    y(SUNSET) - 7,
    GUT - 8,
    14,
    `font-size:10px;color:${S.s500};display:flex;align-items:center;justify-content:flex-end;gap:2px;background:#fff`,
    `${svg(P.sunset, 11, S.s500)}17:22`,
  )

  // Weather strips inside the grid
  if (variant !== "header") {
    const cw = variant === "edge" ? 5 : 6
    const tw = variant === "edge" ? 5 : 16
    for (let d = 0; d < 8; d++) {
      const x0 = x(d) + 3
      for (let h = H0; h < H1; h++) {
        o += abs(
          x0,
          y(h),
          cw,
          HR + 0.5,
          `background:${condFill(condAt(d, h), isNight(h + 0.5), "v")}`,
        )
      }
      const stops = Array.from({ length: (H1 - H0) * 2 + 1 }, (_, i) => {
        const h = H0 + i / 2
        return `${tempColor(tempAt(d, h))} ${(((h - H0) / (H1 - H0)) * 100).toFixed(1)}%`
      }).join(",")
      o += abs(
        x0 + cw + 2,
        gridTop,
        tw,
        840 - gridTop,
        `background:linear-gradient(180deg,${stops})`,
      )
      const w = WX[d]
      const marks: [number, number, boolean][] = [
        [w.loH, w.lo, false],
        [w.hiH, w.hi, true],
      ]
      marks.forEach(([h, t, hi]) => {
        if (variant === "edge") {
          o += abs(x0 + cw + 1, y(h) - 1, 8, 2, `background:${S.s900}`)
          o += abs(
            x0 + cw + 10,
            y(h) - 8,
            34,
            16,
            `font-size:10px;line-height:16px;font-weight:${hi ? 600 : 500};color:${hi ? S.s900 : S.s600};text-align:left`,
            `${hi ? "↑" : "↓"} ${t}°`,
          )
        } else {
          o += abs(
            x0 + cw + 2,
            y(h) - 7,
            tw,
            14,
            `font-size:9.5px;line-height:14px;font-weight:600;color:${S.s900};text-align:center;background:rgba(255,255,255,.55);border-radius:2px`,
            `${t}`,
          )
        }
      })
    }
  }

  // Team stripes
  TEAM.forEach(
    ([d, s, e]) =>
      (o += abs(
        x(d) + COL - 6,
        y(s) + 1,
        3,
        (e - s) * HR - 2,
        `background:${CAL.team};border-radius:2px`,
      )),
  )

  // Events: neutral cards; calendar shown by a colored dot
  EVENTS.forEach(ev => {
    const h = Math.max(18, (ev.e - ev.s) * HR - 2)
    const short = h < 30
    const left = x(ev.d) + evLeft
    o += abs(
      left,
      y(ev.s) + 1,
      COL - evLeft - 10,
      h,
      `background:#fff;border:1px solid ${S.s200};border-radius:5px;box-shadow:0 1px 2px rgba(28,25,23,.05);padding:${short ? "0 6px" : "4px 7px"};overflow:hidden;${short ? "display:flex;align-items:center;gap:5px" : ""}`,
      short
        ? `${dot(CAL[ev.cal], 6)}<span style="font-size:10.5px;font-weight:600;${ellipsis}">${ev.title}</span><span style="font-size:10px;color:${S.s500}">${hm(ev.s)}</span>`
        : `<div style="display:flex;align-items:center;gap:5px">${dot(CAL[ev.cal], 6)}<span style="font-size:11.5px;font-weight:600;line-height:14px;${ellipsis}">${ev.title}</span></div><div style="font-size:10.5px;color:${S.s500};line-height:14px;margin-top:1px">${range(ev.s, ev.e)}${ev.where ? ` · ${ev.where}` : ""}</div>`,
    )
  })

  // Now line
  o += abs(x(TODAY) - 4, y(NOW) - 4, 8, 8, `background:${NOWC};border-radius:4px`)
  o += abs(x(TODAY), y(NOW) - 1, COL, 2, `background:${NOWC}`)

  // Hover card on Wednesday's rain
  if (variant !== "header") {
    const hx = x(2) + 3
    o += abs(
      hx + 30,
      y(13.9),
      176,
      62,
      `background:#fff;border-radius:8px;box-shadow:0 6px 24px rgba(28,25,23,.16),0 0 0 1px rgba(28,25,23,.06);padding:8px 11px;font-size:11.5px;color:${S.s900};z-index:2`,
      `<div style="font-weight:600">14:00 · Rain, 12°</div><div style="color:${S.s500};margin-top:2px">2 mm/h · wind 18 km/h</div><div style="color:${S.s500};margin-top:2px">Clears by 18:00</div>`,
    )
  }

  // Right-edge fade for continuous horizontal scrolling
  o += abs(
    1240,
    CY,
    40,
    840 - CY,
    `background:linear-gradient(90deg, rgba(255,255,255,0), rgba(255,255,255,.9))`,
  )

  return chrome("Week", "December 2026", "Week 49", o)
}

// ======================================================================
// Endless month
// ======================================================================

function monthView() {
  const DOW = 28,
    GUT = 36
  const COL = (1280 - SIDE - GUT) / 7
  const ROW = 134
  const start = Date.UTC(2026, 10, 23)
  const dayAt = (i: number) => {
    const t = new Date(start + i * 86400000)
    return { m: t.getUTCMonth(), d: t.getUTCDate() }
  }
  const MONTHS = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
  ]
  type X = { s?: number; title: string; cal: Cal | "holiday" }
  const extra: Record<string, X[]> = {
    "10-24": [{ s: 18, title: "Client call – Horizon Aid", cal: "work" }],
    "10-26": [{ s: 20, title: "Thanksgiving dinner", cal: "personal" }],
    "11-8": [{ title: "Immaculate Conception", cal: "holiday" }],
    "11-9": [{ s: 17, title: "Product review with Leslie", cal: "work" }],
    "11-10": [{ s: 17, title: "Team retro", cal: "work" }],
    "11-11": [{ s: 18, title: "Drive to Tamariu", cal: "personal" }],
    "11-15": [{ s: 18, title: "Client call – Horizon Aid", cal: "work" }],
    "11-17": [{ s: 16.5, title: "Year-end review", cal: "work" }],
    "11-18": [{ s: 19, title: "DevResults holiday dinner", cal: "work" }],
    "11-24": [{ s: 20.5, title: "Christmas Eve dinner", cal: "personal" }],
    "11-25": [{ title: "Christmas Day", cal: "holiday" }],
    "11-26": [{ title: "Sant Esteve", cal: "holiday" }],
  }
  const noStandup = new Set(["10-26", "10-27", "11-24", "11-25"])
  let o = ""
  ;["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].forEach(
    (d, i) =>
      (o += abs(
        SIDE + GUT + i * COL,
        CY,
        COL,
        DOW,
        `font-size:12px;color:${S.s500};padding:6px 10px;font-weight:500`,
        d,
      )),
  )
  o += abs(SIDE, CY + DOW - 1, 1280 - SIDE, 1, `background:${S.s200}`)
  for (let w = 0; w < 6; w++) {
    const top = CY + DOW + w * ROW
    o += abs(
      SIDE,
      top,
      GUT,
      ROW,
      `border-bottom:1px solid ${S.s200}`,
      w <= 1
        ? `<div style="position:absolute;left:10px;top:10px;writing-mode:vertical-rl;transform:rotate(180deg);font-size:12px;font-weight:600;color:${w === 1 ? S.s900 : S.s400};height:110px;text-align:right">${w === 0 ? "November" : "December"}</div>`
        : "",
    )
    for (let i = 0; i < 7; i++) {
      const idx = w * 7 + i
      const md = dayAt(idx)
      const key = `${md.m}-${md.d}`
      const wi = idx - 7
      const inWeek = wi >= 0 && wi < 7
      const isToday = md.m === 11 && md.d === 2
      const other = md.m !== 11
      type Item = { kind: "ev" | "task" | "hol"; s?: number; title: string; color: string }
      const items: Item[] = []
      if (inWeek) {
        ALLDAY.filter(a => a.d === wi).forEach(a =>
          items.push({ kind: "hol", title: a.title, color: CAL.holiday }),
        )
        TASKS.filter(t => t.d === wi).forEach(t =>
          items.push({ kind: "task", title: t.title, color: S.s400 }),
        )
        EVENTS.filter(e => e.d === wi)
          .sort((a, b) => a.s - b.s)
          .forEach(e => items.push({ kind: "ev", s: e.s, title: e.title, color: CAL[e.cal] }))
      } else {
        ;(extra[key] ?? [])
          .filter(e => e.cal === "holiday")
          .forEach(e => items.push({ kind: "hol", title: e.title, color: CAL.holiday }))
        const evs: Item[] = (extra[key] ?? [])
          .filter(e => e.cal !== "holiday")
          .map(e => ({ kind: "ev", s: e.s, title: e.title, color: CAL[e.cal as Cal] }))
        if (i < 5 && !noStandup.has(key))
          evs.push({ kind: "ev", s: 16, title: "Standup", color: CAL.work })
        evs.sort((a, b) => a.s! - b.s!).forEach(e => items.push(e))
      }
      const team = inWeek
        ? TEAM.filter(t => t[0] === wi)
        : i < 5 && !noStandup.has(key)
          ? ([
              [0, 15, 16.25],
              [0, 17, 18],
            ] as [number, number, number][])
          : []
      o += abs(
        SIDE + GUT + i * COL,
        top,
        COL,
        ROW,
        `background:${other ? S.s50 : "#fff"};border-left:1px solid ${S.s200};border-bottom:1px solid ${S.s200};padding:7px 9px`,
        `<div style="height:22px;display:flex;align-items:center">
           <span style="font-size:12.5px;font-weight:${isToday || md.d === 1 ? 600 : 500};color:${isToday ? "#fff" : other ? S.s400 : S.s900};${isToday ? `background:${S.s900};border-radius:11px;min-width:22px;height:22px;line-height:22px;text-align:center;padding:0 6px` : ""}">${md.d === 1 ? `1 ${MONTHS[md.m]}` : md.d}</span>
         </div>
         <div style="margin-top:3px">${items
           .slice(0, 6)
           .map(it =>
             it.kind === "hol"
               ? `<div style="font-size:11px;line-height:16px;background:#fdf0d9;color:#8a4b06;border-radius:3px;padding:0 5px;margin-bottom:2px;${ellipsis}">${it.title}</div>`
               : it.kind === "task"
                 ? `<div style="display:flex;align-items:center;gap:5px;font-size:11.5px;line-height:17px;color:${S.s700}">${svg(P.circle, 11, S.s400)}<span style="${ellipsis}">${it.title}</span></div>`
                 : `<div style="display:flex;align-items:center;gap:5px;font-size:11.5px;line-height:17px;color:${other ? S.s500 : S.s900}">${dot(it.color, 6)}<span style="color:${S.s400};font-variant-numeric:tabular-nums">${it.s !== undefined ? hm(it.s) : ""}</span><span style="${ellipsis}">${it.title}</span></div>`,
           )
           .join("")}</div>
         ${team.length ? `<div style="position:absolute;left:9px;right:9px;bottom:8px;height:3px;border-radius:2px;background:${S.s100}">${team.map(([, s, e]) => `<div style="position:absolute;left:${((s - 8) / 14) * 100}%;width:${((e - s) / 14) * 100}%;top:0;bottom:0;border-radius:2px;background:${CAL.team}"></div>`).join("")}</div>` : ""}`,
      )
    }
  }
  o += abs(
    SIDE,
    800,
    1280 - SIDE,
    40,
    `background:linear-gradient(rgba(255,255,255,0), rgba(255,255,255,.92))`,
  )
  return chrome("Month", "December 2026", "", o)
}

// ======================================================================
// Agenda and detail
// ======================================================================

function agendaView() {
  const MID = 520
  const L = SIDE
  const teamBar = (d: number) => {
    const t = TEAM.filter(x => x[0] === d)
    return `<div style="display:flex;align-items:center;gap:12px;margin-top:10px;font-size:12px;color:${S.s500}">
       <span style="width:92px;flex:none;display:flex;align-items:center;gap:6px"><span style="width:8px;height:8px;border-radius:2px;background:${CAL.team}"></span>Team</span>
       <span style="position:relative;flex:1;height:4px;border-radius:2px;background:${S.s100}">${t.map(([, s, e]) => `<span style="position:absolute;left:${((s - 8) / 14) * 100}%;width:${((e - s) / 14) * 100}%;top:0;bottom:0;border-radius:2px;background:${CAL.team}"></span>`).join("")}</span>
       <span style="width:110px;flex:none;text-align:right">free until ${hm(t[0][1])}</span>
     </div>`
  }
  const dayHead = (d: number, todayTag = false) =>
    `<div style="display:flex;align-items:center;gap:10px;margin-top:24px;padding-bottom:8px;border-bottom:1px solid ${S.s200}">
      <span style="font-size:17px;font-weight:600">${DAYS[d].name} ${DAYS[d].n} ${DAYS[d].mon}</span>
      ${todayTag ? `<span style="font-size:11px;font-weight:600;color:#fff;background:${S.s900};border-radius:4px;padding:1px 6px">Today</span>` : ""}
    </div>`
  const tasksBlock = (d: number) =>
    TASKS.filter(t => t.d === d)
      .map(
        t =>
          `<div style="display:flex;align-items:center;gap:9px;margin-top:8px;font-size:13px;color:${S.s700}">${svg(P.circle, 14, S.s400)}<span style="flex:1">${t.title}</span><span style="font-size:11.5px;color:${S.s400}">snoozed ${t.snoozed}</span></div>`,
      )
      .join("")
  const evRow = (ev: Ev, selected = false, past = false) =>
    `<div style="display:flex;gap:10px;padding:7px 10px;margin:3px -10px 0 -10px;border-radius:7px;${selected ? `background:${S.s100}` : ""};${past ? "opacity:.45" : ""}">
       <span style="width:92px;flex:none;font-size:12.5px;color:${S.s500};font-variant-numeric:tabular-nums;padding-top:1px">${range(ev.s, ev.e)}</span>
       ${dot(CAL[ev.cal], 7)}
       <span style="flex:1;margin-top:-1px"><div style="font-size:13.5px;font-weight:500">${ev.title}</div>${ev.where ? `<div style="font-size:12px;color:${S.s500};margin-top:1px">${ev.where}</div>` : ""}</span>
     </div>`.replace(
      `${dot(CAL[ev.cal], 7)}`,
      `<span style="margin-top:6px;display:flex">${dot(CAL[ev.cal], 7)}</span>`,
    )
  const evsOf = (d: number) => EVENTS.filter(e => e.d === d).sort((a, b) => a.s - b.s)

  let mid = evRow(
    EVENTS.find(e => e.d === 1 && e.title.startsWith("Client"))!,
    false,
    true,
  )
  mid += dayHead(2, true) + tasksBlock(2)
  mid += `<div style="margin-top:12px;display:flex;align-items:center;gap:8px;font-size:11px;color:${NOWC};font-weight:600"><span>10:40</span><span style="flex:1;height:1.5px;background:${NOWC}"></span></div>`
  mid +=
    evsOf(2)
      .map(e => evRow(e, e.title === "Calendar design review"))
      .join("") + teamBar(2)
  mid +=
    dayHead(3) +
    tasksBlock(3) +
    `<div style="height:4px"></div>` +
    evsOf(3)
      .map(e => evRow(e))
      .join("") +
    teamBar(3)
  mid +=
    dayHead(4) +
    tasksBlock(4) +
    `<div style="height:4px"></div>` +
    evsOf(4)
      .map(e => evRow(e))
      .join("")

  let o = abs(
    L,
    CY,
    MID,
    840 - CY,
    `padding:2px 30px 0 30px;overflow:hidden;border-right:1px solid ${S.s200}`,
    mid,
  )
  o += abs(L, 800, MID, 40, `background:linear-gradient(rgba(255,255,255,0), #fff)`)
  const ppl = [
    ["Herb Caudill", "Organizer", true],
    ["Leslie Sage", "Accepted", true],
    ["Shane Kunkle", "Accepted", true],
    ["Brent Keller", "Maybe", false],
  ] as const
  const R = L + MID
  o += abs(
    R,
    CY,
    1280 - R,
    840 - CY,
    `background:${S.s50};padding:24px 32px`,
    `<div style="background:#fff;border:1px solid ${S.s200};border-radius:10px;padding:22px 24px;box-shadow:0 1px 3px rgba(28,25,23,.05)">
       <div style="display:flex;align-items:center;gap:7px;font-size:12px;color:${S.s500}">${dot(CAL.work, 8)}Herb<span style="flex:1"></span>${kbd("E")} edit ${kbd("Esc")} close</div>
       <div style="font-size:21px;font-weight:600;margin-top:12px">Calendar design review</div>
       <div style="font-size:13.5px;color:${S.s500};margin-top:4px">Wednesday 2 December · 17:00–18:00</div>
       <div style="display:flex;flex-direction:column;gap:12px;margin-top:20px;font-size:13px">
         <div style="display:flex;gap:10px;align-items:center">${svg(P.video, 16, S.s500)}<span style="color:${S.s900};text-decoration:underline;text-underline-offset:2px;text-decoration-color:${S.s300}">Join Zoom meeting</span>${kbd("⌘J")}</div>
         <div style="display:flex;gap:10px;align-items:flex-start">${svg(P.users, 16, S.s500)}<div style="flex:1">${ppl
           .map(
             ([n, s, ok]) =>
               `<div style="display:flex;align-items:center;gap:8px;margin-bottom:6px">${svg(ok ? P.check : P.circle, 13, ok ? S.s900 : S.s400)}<span style="flex:1">${n}</span><span style="font-size:12px;color:${S.s500}">${s}</span></div>`,
           )
           .join("")}</div></div>
       </div>
       <div style="margin-top:16px;font-size:12px;font-weight:600;color:${S.s500}">Notes</div>
       <div style="margin-top:6px;font-size:13px;line-height:1.6;color:${S.s700}">
         <p style="margin:0 0 6px 0">Walk through the week, month and agenda views. Pick a weather strip treatment.</p>
         <ul style="margin:0;padding-left:18px">
           <li>Edge strips, header strips or labeled spine?</li>
           <li>Is the snoozed-task row enough?</li>
         </ul>
       </div>
       <div style="display:flex;gap:16px;margin-top:20px;padding-top:14px;border-top:1px solid ${S.s100};font-size:12px;color:${S.s500}">
         <span>${kbd("D")} duplicate</span><span>${kbd("⌫")} delete</span><span>${kbd("R")} RSVP</span>
       </div>
     </div>`,
  )
  return chrome("Agenda", "Agenda", "", o)
}

// ---------- Assemble ----------

const OPTIONS = [
  {
    name: "A1 · Week, edge strips",
    why: "Two thin strips run down the left edge of each day, conditions then temperature, lined up with the hours they describe; the high and low get a small tag at the hour they happen.",
    tradeoff:
      "The strips are narrow enough that partly cloudy and cloudy are hard to tell apart without hovering.",
    html: weekView("edge"),
  },
  {
    name: "A2 · Week, header strips",
    why: "Each day header carries the two strips as horizontal 24-hour bars, so the grid stays clean and you can compare days at a glance across the top.",
    tradeoff:
      "The bars don't line up with the grid's hours, so you can't read the weather for a specific meeting directly.",
    html: weekView("header"),
  },
  {
    name: "A3 · Week, labeled spine",
    why: "A wider temperature strip forms a spine on each day, with the high and low written inside it, next to a conditions strip whose patterns are big enough to read.",
    tradeoff: "The spine takes about a fifth of each day's width from events.",
    html: weekView("spine"),
  },
  {
    name: "C · Endless month",
    why: "Continuous vertical scrolling by week, with snoozed tasks inline and a thin team-availability bar at the bottom of each day; no weather here.",
    tradeoff: "Planning only: durations and gaps aren't visible.",
    html: monthView(),
  },
  {
    name: "D · Agenda and detail",
    why: "Days as a list with snoozed tasks at the top of each day and a detail card for the selected event; no weather here.",
    tradeoff: "Free time has to be read rather than seen.",
    html: agendaView(),
  },
]

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;")
const tpl = readFileSync(join(homedir(), ".claude/skills/mockup-browser/template.html"), "utf8")
const out = tpl
  .replaceAll("{{TITLE}}", "Calendar UI directions, round 2")
  .replace(
    "{{SUBTITLE}}",
    "Week, month and agenda views in the tasks app's monochrome style, with three experiments for hourly weather strips in the week view. Same fictional week as round 1: 30 Nov – 6 Dec 2026, today Wednesday at 10:40.",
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
        <div class="frame-wrap" style="--w: 1280; --h: 840">
          <iframe title="${op.name}" width="1280" height="840" loading="lazy" srcdoc="${esc(op.html)}"></iframe>
        </div>
      </section>`,
    ).join("\n      "),
  )
writeFileSync(join(here, "ui-directions.html"), out)
// Standalone pages for screenshots, when asked: node build.ts --pages
if (process.argv.includes("--pages"))
  OPTIONS.forEach((op, i) => writeFileSync(join(here, `r2-${i}.html`), op.html))
console.log("wrote ui-directions.html")
