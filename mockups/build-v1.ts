// Builds ui-directions.html: a tabbed mockup browser of calendar UI directions.
// Run with: node build.ts
import { readFileSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { homedir } from "node:os"

const here = dirname(fileURLToPath(import.meta.url))

// ---------- Shared fictional data: week of 30 Nov – 6 Dec 2026, today Wed 2 Dec 10:40 ----------

type Cal = "work" | "personal" | "holiday"
type Ev = { d: number; s: number; e: number; title: string; cal: Cal; where?: string }
type Wx = { icon: Icon; hi: number; lo: number; rain?: [number, number] }
type Icon = "sun" | "partly" | "cloud" | "rain"

const DAYS = [
  { dow: "Mon", name: "Monday", n: 30, mon: "Nov" },
  { dow: "Tue", name: "Tuesday", n: 1, mon: "Dec" },
  { dow: "Wed", name: "Wednesday", n: 2, mon: "Dec" },
  { dow: "Thu", name: "Thursday", n: 3, mon: "Dec" },
  { dow: "Fri", name: "Friday", n: 4, mon: "Dec" },
  { dow: "Sat", name: "Saturday", n: 5, mon: "Dec" },
  { dow: "Sun", name: "Sunday", n: 6, mon: "Dec" },
  { dow: "Mon", name: "Monday", n: 7, mon: "Dec" },
]
const TODAY = 2
const NOW = 10 + 40 / 60
const SUNRISE = 8 + 6 / 60
const SUNSET = 17 + 22 / 60

const standups: Ev[] = [0, 1, 2, 3, 4, 7].map(d => ({
  d,
  s: 16,
  e: 16.25,
  title: "Standup",
  cal: "work",
}))
const EVENTS: Ev[] = [
  ...standups,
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
// Merged busy time for the DevResults team group (US-based, so Barcelona afternoons/evenings)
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
const WX: Wx[] = [
  { icon: "sun", hi: 15, lo: 8 },
  { icon: "partly", hi: 14, lo: 9 },
  { icon: "rain", hi: 12, lo: 9, rain: [14, 18] },
  { icon: "partly", hi: 13, lo: 7 },
  { icon: "sun", hi: 15, lo: 8 },
  { icon: "sun", hi: 16, lo: 9 },
  { icon: "cloud", hi: 14, lo: 10 },
  { icon: "sun", hi: 14, lo: 7 },
]
const tempAt = (d: number, h: number) => {
  const w = WX[d]
  const f = (1 + Math.cos(((h - 15) / 12) * Math.PI)) / 2
  return Math.round(w.lo + (w.hi - w.lo) * f)
}
const isRain = (d: number, h: number) => {
  const r = WX[d].rain
  return !!r && h >= r[0] && h < r[1]
}

const pad = (n: number) => String(n).padStart(2, "0")
const hm = (h: number) => `${Math.floor(h)}:${pad(Math.round((h % 1) * 60))}`
const range = (s: number, e: number) => `${hm(s)}–${hm(e)}`

// ---------- Icons (Tabler-style) ----------

const svg = (paths: string, size: number, color: string, sw = 2) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" style="display:inline-block;vertical-align:middle;flex:none">${paths}</svg>`

const P = {
  sun: `<circle cx="12" cy="12" r="4"/><path d="M3 12h1m8-9v1m8 8h1m-9 8v1M5.6 5.6l.7.7m12.1-.7l-.7.7m0 11.4l.7.7m-12.1-.7l-.7.7"/>`,
  cloud: `<path d="M6.657 18C4.085 18 2 15.993 2 13.517c0-2.475 2.085-4.482 4.657-4.482c.393-1.762 1.794-3.2 3.675-3.773c1.88-.572 3.956-.193 5.444 1c1.488 1.19 2.162 3.007 1.77 4.769h.99c1.913 0 3.464 1.56 3.464 3.486c0 1.927-1.551 3.487-3.465 3.487h-11.878"/>`,
  rain: `<path d="M7 18a4.6 4.4 0 0 1 0-9a5 4.5 0 0 1 11 2h1a3.5 3.5 0 0 1 0 7"/><path d="M11 13v2m0 3v2m4-5v2m0 3v2"/>`,
  partlySun: `<path d="M6.5 3v1M2.4 5.6l.7.7M1.5 10h1"/><path d="M4.3 12.2A4 4 0 0 1 11 7.5"/>`,
  partlyCloud: `<path d="M9 20a4 4 0 0 1 0-8a4.5 4 0 0 1 8.5 1.5h.5a3.25 3.25 0 0 1 0 6.5z"/>`,
  moon: `<path d="M12 3c.132 0 .263 0 .393 0a7.5 7.5 0 0 0 7.92 12.446a9 9 0 1 1-8.313-12.454z"/>`,
  left: `<path d="M15 6l-6 6l6 6"/>`,
  right: `<path d="M9 6l6 6l-6 6"/>`,
  down: `<path d="M6 9l6 6l6-6"/>`,
  search: `<circle cx="10" cy="10" r="7"/><path d="M21 21l-6-6"/>`,
  eye: `<circle cx="12" cy="12" r="2"/><path d="M22 12c-2.667 4.667-6 7-10 7s-7.333-2.333-10-7c2.667-4.667 6-7 10-7s7.333 2.333 10 7"/>`,
  eyeOff: `<path d="M10.585 10.587a2 2 0 0 0 2.829 2.828"/><path d="M16.681 16.673a8.717 8.717 0 0 1-4.681 1.327c-3.6 0-6.6-2-9-6c1.272-2.12 2.712-3.678 4.32-4.674m2.86-1.146a9.055 9.055 0 0 1 1.82-.18c3.6 0 6.6 2 9 6c-.666 1.11-1.379 2.067-2.138 2.87"/><path d="M3 3l18 18"/>`,
  stripe: `<path d="M12 4v16"/><path d="M7 7v4m0 3v3" stroke-opacity=".5"/>`,
  circle: `<circle cx="12" cy="12" r="8"/>`,
  check: `<path d="M5 12l5 5l10-10"/>`,
  keyboard: `<rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 10h0m4 0h0m4 0h0m4 0h0M6 14h0m12 0h0M9 14h6"/>`,
  video: `<path d="M15 10l4.553-2.276A1 1 0 0 1 21 8.618v6.764a1 1 0 0 1-1.447.894L15 14v-4z"/><rect x="3" y="6" width="12" height="12" rx="2"/>`,
  pin: `<circle cx="12" cy="11" r="3"/><path d="M17.657 16.657L13.414 20.9a2 2 0 0 1-2.827 0l-4.244-4.243a8 8 0 1 1 11.314 0z"/>`,
  users: `<circle cx="9" cy="7" r="4"/><path d="M3 21v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2"/><path d="M16 3.13a4 4 0 0 1 0 7.75M21 21v-2a4 4 0 0 0-3-3.85"/>`,
  note: `<path d="M5 4h14v16H5z"/><path d="M9 8h6M9 12h6M9 16h3"/>`,
  sunrise: `<path d="M3 17h1m16 0h1M5.6 10.6l.7.7m12.1-.7l-.7.7M8 17a4 4 0 0 1 8 0M3 21h18M12 3v6l3-3M9 6l3 3"/>`,
  sunset: `<path d="M3 17h1m16 0h1M5.6 10.6l.7.7m12.1-.7l-.7.7M8 17a4 4 0 0 1 8 0M3 21h18M12 9V3l3 3M9 6l3-3"/>`,
  layers: `<path d="M12 4L4 8l8 4l8-4l-8-4"/><path d="M4 12l8 4l8-4"/><path d="M4 16l8 4l8-4"/>`,
}

const WXC = { sun: "#e8a317", cloud: "#8b95a5", rain: "#3b82c4" }
const wxIcon = (icon: Icon, size: number, colors = WXC) => {
  if (icon === "partly")
    return (
      svg(P.partlySun, size, colors.sun).replace("</svg>", "") +
      P.partlyCloud.replace("<path", `<path stroke="${colors.cloud}"`) +
      "</svg>"
    )
  return svg(
    P[icon],
    size,
    icon === "sun" ? colors.sun : icon === "rain" ? colors.rain : colors.cloud,
  )
}

// ---------- Page helpers ----------

const page = (inner: string, bg: string, fonts = "IBM+Plex+Sans:wght@400;500;600") =>
  `<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=${fonts}&display=swap"><style>body{margin:0;background:${bg}}*{box-sizing:border-box}</style></head><body>${inner}</body></html>`

const abs = (x: number, y: number, w: number, h: number, style: string, inner = "") =>
  `<div style="position:absolute;left:${x}px;top:${y}px;width:${w}px;height:${h}px;${style}">${inner}</div>`

const kbd = (s: string, bg: string, fg: string) =>
  `<span style="display:inline-block;min-width:17px;padding:0 4px;border-radius:4px;font-size:10.5px;line-height:17px;text-align:center;background:${bg};color:${fg};font-weight:500">${s}</span>`

const ellipsis = "white-space:nowrap;overflow:hidden;text-overflow:ellipsis"

// ======================================================================
// A · Familiar week
// ======================================================================

function optionA() {
  const C = {
    bg: "#ffffff",
    side: "#f6f7f9",
    line: "#e7e9ee",
    lineSoft: "#f0f2f5",
    text: "#1c2230",
    muted: "#6b7385",
    accent: "#2f5fd0",
    kbdBg: "#e9ecf1",
    work: { bg: "#e7eefc", bar: "#3b6fd8", fg: "#1d3f8a" },
    personal: { bg: "#e3f4ea", bar: "#2f9e6b", fg: "#195c3d" },
    holiday: { bg: "#fdf1d8", bar: "#d99a1e", fg: "#7a5208" },
    team: "#8b5cf6",
  }
  const SIDE = 236,
    TOP = 54,
    HEAD = 58,
    ALL = 52,
    GUT = 54,
    COL = 132,
    HR = 51,
    H0 = 8
  const gridTop = TOP + HEAD + ALL
  const y = (h: number) => gridTop + (h - H0) * HR
  const x = (d: number) => SIDE + GUT + d * COL
  let o = ""

  // Sidebar
  o += abs(0, 0, SIDE, 840, `background:${C.side};border-right:1px solid ${C.line}`)
  // Mini month
  o += abs(
    18,
    18,
    200,
    20,
    `display:flex;align-items:center;justify-content:space-between;font-size:13px;font-weight:600;color:${C.text}`,
    `<span>December 2026</span><span style="display:flex;gap:6px">${svg(P.left, 15, C.muted)}${svg(P.right, 15, C.muted)}</span>`,
  )
  const dows = ["M", "T", "W", "T", "F", "S", "S"]
  const mm = [
    [30, 1, 2, 3, 4, 5, 6],
    [7, 8, 9, 10, 11, 12, 13],
    [14, 15, 16, 17, 18, 19, 20],
    [21, 22, 23, 24, 25, 26, 27],
    [28, 29, 30, 31, 1, 2, 3],
  ]
  dows.forEach(
    (d, i) =>
      (o += abs(18 + i * 28.5, 46, 28, 16, `font-size:10px;color:${C.muted};text-align:center`, d)),
  )
  o += abs(16, 66, 204, 22, `background:#e4eaf7;border-radius:6px`)
  mm.forEach((row, r) =>
    row.forEach((n, i) => {
      const dim = (r === 0 && i === 0) || (r === 4 && i > 3)
      const today = r === 0 && n === 2
      o += abs(
        18 + i * 28.5,
        66 + r * 24,
        28,
        22,
        `font-size:11px;line-height:22px;text-align:center;color:${today ? "#fff" : dim ? "#b2b8c4" : C.text};${today ? `background:${C.accent};border-radius:11px;width:22px;margin-left:3px;font-weight:600` : ""}`,
        String(n),
      )
    }),
  )

  // Mode control: hidden / busy / detailed
  const modes = (active: 0 | 1 | 2) => {
    const icons = [P.eyeOff, P.stripe, P.eye]
    return `<span style="display:flex;background:#e6e9ef;border-radius:6px;padding:2px;gap:1px">${icons
      .map(
        (p, i) =>
          `<span style="width:22px;height:18px;display:flex;align-items:center;justify-content:center;border-radius:4px;${i === active ? "background:#fff;box-shadow:0 1px 2px rgba(0,0,0,.12)" : ""}">${svg(p, 13, i === active ? C.text : "#9aa2b1")}</span>`,
      )
      .join("")}</span>`
  }
  const row = (
    yy: number,
    color: string,
    name: string,
    sub: string,
    mode: 0 | 1 | 2,
    square = false,
  ) =>
    abs(
      18,
      yy,
      202,
      26,
      `display:flex;align-items:center;gap:8px;font-size:12.5px;color:${C.text}`,
      `<span style="width:10px;height:10px;border-radius:${square ? 3 : 5}px;background:${color};flex:none;${mode === 0 ? "opacity:.35" : ""}"></span><span style="flex:1;${ellipsis};${mode === 0 ? `color:${C.muted}` : ""}">${name}${sub ? ` <span style="color:${C.muted}">${sub}</span>` : ""}</span>${modes(mode)}`,
    )
  const head = (yy: number, t: string) =>
    abs(
      18,
      yy,
      200,
      16,
      `font-size:10.5px;font-weight:600;letter-spacing:.04em;color:${C.muted};text-transform:uppercase`,
      t,
    )
  o += head(208, "Calendars")
  o += row(228, C.work.bar, "Herb", "", 2)
  o += row(256, C.personal.bar, "Personal", "", 2)
  o += row(284, C.holiday.bar, "Holidays in Spain", "", 2)
  o += row(312, "#9aa2b1", "Holidays in US", "", 0)
  o += head(354, "Groups")
  o += row(374, C.team, "DevResults team", "", 1, true)
  o += row(402, "#e07a5f", "Family", "", 0, true)
  o += abs(18, 434, 200, 18, `font-size:11.5px;color:${C.muted}`, `+ New group`)
  o += head(474, "Layers")
  const toggle = (yy: number, icon: string, name: string, sub: string) =>
    abs(
      18,
      yy,
      202,
      26,
      `display:flex;align-items:center;gap:8px;font-size:12.5px;color:${C.text}`,
      `${icon}<span style="flex:1">${name} <span style="color:${C.muted}">${sub}</span></span><span style="width:28px;height:16px;border-radius:8px;background:${C.accent};position:relative"><span style="position:absolute;right:2px;top:2px;width:12px;height:12px;border-radius:6px;background:#fff"></span></span>`,
    )
  o += toggle(494, svg(P.circle, 14, C.muted), "Snoozed tasks", "5")
  o += toggle(522, wxIcon("partly", 15), "Weather", "Barcelona")
  o += abs(
    18,
    800,
    200,
    20,
    `display:flex;align-items:center;gap:8px;font-size:12px;color:${C.muted}`,
    `${svg(P.keyboard, 15, C.muted)}<span style="flex:1">Keyboard shortcuts</span>${kbd("?", C.kbdBg, C.muted)}`,
  )

  // Toolbar
  o += abs(
    SIDE,
    0,
    1280 - SIDE,
    TOP,
    `border-bottom:1px solid ${C.line};display:flex;align-items:center;padding:0 16px;gap:12px;color:${C.text}`,
    `<span style="font-size:18px;font-weight:600">December 2026</span><span style="font-size:12.5px;color:${C.muted}">Week 49</span>
     <span style="flex:1"></span>
     <span style="display:flex;align-items:center;gap:6px;border:1px solid ${C.line};border-radius:7px;padding:4px 8px;font-size:12.5px">Today ${kbd("T", C.kbdBg, C.muted)}</span>
     <span style="display:flex;gap:2px">${svg(P.left, 18, C.muted)}${svg(P.right, 18, C.muted)}</span>
     <span style="display:flex;background:#eef0f4;border-radius:8px;padding:3px;font-size:12.5px">
       ${[
         ["Day", "D"],
         ["Week", "W"],
         ["Month", "M"],
       ]
         .map(
           ([l, k], i) =>
             `<span style="display:flex;gap:6px;align-items:center;padding:3px 10px;border-radius:6px;${i === 1 ? "background:#fff;box-shadow:0 1px 2px rgba(0,0,0,.1);font-weight:500" : `color:${C.muted}`}">${l} ${kbd(k, i === 1 ? C.kbdBg : "#e3e6ec", C.muted)}</span>`,
         )
         .join("")}
     </span>
     <span style="display:flex;align-items:center;gap:8px;width:190px;border:1px solid ${C.line};border-radius:7px;padding:5px 8px;font-size:12.5px;color:${C.muted}">${svg(P.search, 14, C.muted)}<span style="flex:1">Search</span>${kbd("⌘K", C.kbdBg, C.muted)}</span>`,
  )

  // Day headers + all-day
  for (let d = 0; d < 8; d++) {
    const today = d === TODAY
    const w = WX[d]
    o += abs(
      x(d),
      TOP,
      COL,
      HEAD,
      `border-left:1px solid ${C.lineSoft};padding:9px 10px;display:flex;justify-content:space-between;${d > 4 && d < 7 ? "background:#fbfbfc" : ""}`,
      `<div><div style="font-size:11px;color:${today ? C.accent : C.muted};font-weight:500">${DAYS[d].dow}</div>
        <div style="margin-top:2px;font-size:20px;font-weight:${today ? 600 : 500};${today ? `color:#fff;background:${C.accent};border-radius:15px;width:30px;height:30px;line-height:30px;text-align:center;margin-left:-4px;font-size:16px` : `color:${C.text}`}">${DAYS[d].n}</div></div>
       <div style="text-align:right;padding-top:2px">${wxIcon(w.icon, 18)}<div style="font-size:11.5px;margin-top:3px;color:${C.text}"><b style="font-weight:600">${w.hi}°</b> <span style="color:${C.muted}">${w.lo}°</span></div></div>`,
    )
    o += abs(
      x(d),
      TOP + HEAD,
      COL,
      ALL,
      `border-left:1px solid ${C.lineSoft};border-top:1px solid ${C.line};border-bottom:1px solid ${C.line};${d > 4 && d < 7 ? "background:#fbfbfc" : ""}`,
    )
  }
  o += abs(
    SIDE,
    TOP + HEAD,
    GUT,
    ALL,
    `border-top:1px solid ${C.line};border-bottom:1px solid ${C.line};font-size:10px;color:${C.muted};padding:6px 0 0 10px`,
    "All day",
  )
  ALLDAY.forEach(
    a =>
      (o += abs(
        x(a.d) + 4,
        TOP + HEAD + 5,
        COL - 8,
        20,
        `background:${C.holiday.bg};color:${C.holiday.fg};border-radius:4px;font-size:11px;font-weight:500;padding:2px 6px;${ellipsis}`,
        a.title,
      )),
  )
  const perDay: Record<number, number> = {}
  TASKS.forEach(t => {
    const i = (perDay[t.d] = (perDay[t.d] ?? -1) + 1)
    o += abs(
      x(t.d) + 4,
      TOP + HEAD + 5 + i * 22,
      COL - 8,
      20,
      `border:1px dashed #b9c0cc;color:${C.text};border-radius:4px;font-size:11px;padding:1px 5px;display:flex;align-items:center;gap:4px;background:#fff`,
      `${svg(P.circle, 11, "#98a1b0")}<span style="${ellipsis}">${t.title}</span>`,
    )
  })

  // Grid
  for (let h = H0; h <= 21; h++) {
    o += abs(SIDE + GUT, y(h), 1280 - SIDE - GUT, 1, `background:${C.lineSoft}`)
    if (h > H0)
      o += abs(
        SIDE,
        y(h) - 7,
        GUT - 8,
        14,
        `font-size:10px;color:${C.muted};text-align:right`,
        `${h}:00`,
      )
  }
  for (let d = 0; d < 8; d++) {
    o += abs(x(d), gridTop, 1, 840 - gridTop, `background:${C.lineSoft}`)
    // Evening shading after sunset
    o += abs(
      x(d) + 1,
      y(SUNSET),
      COL - 1,
      840 - y(SUNSET),
      `background:linear-gradient(#f7f8fb, #f1f3f8 40px)`,
    )
  }
  // Sunset marker in the gutter
  o += abs(
    SIDE + 6,
    y(SUNSET) - 7,
    GUT - 10,
    14,
    `font-size:9.5px;color:#d0801a;display:flex;align-items:center;gap:2px;justify-content:flex-end`,
    `${svg(P.sunset, 11, "#d0801a")}17:22`,
  )
  // Rain on Wednesday afternoon
  const r = WX[2].rain!
  o += abs(
    x(2) + 1,
    y(r[0]),
    COL - 1,
    (r[1] - r[0]) * HR,
    `background:repeating-linear-gradient(135deg, rgba(59,130,196,.07) 0 6px, rgba(59,130,196,0) 6px 12px)`,
    `<div style="position:absolute;left:5px;top:3px;font-size:9.5px;color:#3b82c4;display:flex;align-items:center;gap:2px">${svg(P.rain, 11, "#3b82c4")}Rain</div>`,
  )

  // Team stripes
  TEAM.forEach(
    ([d, s, e]) =>
      (o += abs(
        x(d) + COL - 6,
        y(s) + 1,
        4,
        (e - s) * HR - 2,
        `background:${C.team};opacity:.7;border-radius:2px`,
      )),
  )

  // Events
  EVENTS.forEach(ev => {
    const c = C[ev.cal]
    const h = (ev.e - ev.s) * HR - 2
    const short = h < 30
    o += abs(
      x(ev.d) + 3,
      y(ev.s) + 1,
      COL - 13,
      h,
      `background:${c.bg};border-left:3px solid ${c.bar};border-radius:4px;color:${c.fg};padding:${short ? "0 5px" : "3px 6px"};overflow:hidden;${short ? "display:flex;align-items:center;gap:5px" : ""}`,
      short
        ? `<span style="font-size:10px;font-weight:600;line-height:10px">${ev.title}</span><span style="font-size:9.5px;line-height:10px;opacity:.75">${hm(ev.s)}</span>`
        : `<div style="font-size:11.5px;font-weight:600;line-height:14px">${ev.title}</div><div style="font-size:10.5px;opacity:.8;line-height:14px">${range(ev.s, ev.e)}${ev.where ? ` · ${ev.where}` : ""}</div>`,
    )
  })

  // Now line
  o += abs(x(TODAY) - 4, y(NOW) - 4, 8, 8, `background:#e5484d;border-radius:4px`)
  o += abs(x(TODAY), y(NOW) - 1, COL, 2, `background:#e5484d`)
  o += abs(
    SIDE,
    y(NOW) - 7,
    GUT - 8,
    14,
    `font-size:10px;color:#e5484d;text-align:right;font-weight:600;background:#fff`,
    "10:40",
  )

  // Hover card on Wednesday's team stripe
  o += abs(
    x(0) + COL + 2,
    y(19) - 6,
    224,
    76,
    `background:#fff;border-radius:8px;box-shadow:0 6px 24px rgba(20,25,40,.16),0 0 0 1px rgba(20,25,40,.06);padding:9px 11px;font-size:11.5px;color:${C.text}`,
    `<div style="display:flex;align-items:center;gap:6px;font-weight:600"><span style="width:8px;height:8px;border-radius:2px;background:${C.team}"></span>DevResults team · busy</div>
     <div style="color:${C.muted};margin-top:3px">19:00–20:00 · Brent, Ritika</div>
     <div style="color:${C.muted};margin-top:2px">Click to show details · ${kbd("G", C.kbdBg, C.muted)} cycles group</div>`,
  )

  // Right-edge fade to hint continuous horizontal scrolling
  o += abs(
    1236,
    TOP,
    44,
    840 - TOP,
    `background:linear-gradient(90deg, rgba(255,255,255,0), rgba(255,255,255,.85))`,
  )

  return page(
    `<div style="width:1280px;height:840px;position:relative;overflow:hidden;font-family:'IBM Plex Sans',sans-serif;background:${C.bg}">${o}</div>`,
    C.bg,
  )
}

// ======================================================================
// B · Day strips
// ======================================================================

function optionB() {
  const C = {
    bg: "#fbfcfe",
    line: "#e3e8ef",
    text: "#16202e",
    muted: "#6a7689",
    night: "#e9eef6",
    accent: "#0f766e",
    kbdBg: "#e6ebf2",
    work: { bg: "#dde8fb", bar: "#2f66d6", fg: "#183f8c" },
    personal: { bg: "#d9f1e4", bar: "#24935f", fg: "#14573a" },
    holiday: { bg: "#fbeccb", bar: "#d4941a", fg: "#734d06" },
    team: "#7c4fe0",
  }
  const TOP = 50,
    AXIS = 26,
    GUT = 210,
    H0 = 8,
    HR = 76,
    ROW = 100
  const x = (h: number) => GUT + (h - H0) * HR
  const rowY = (d: number) => TOP + AXIS + d * ROW
  let o = ""

  // Top bar
  const chip = (color: string, name: string, mode: string) =>
    `<span style="display:flex;align-items:center;gap:5px;padding:3px 8px;border-radius:12px;background:#fff;border:1px solid ${C.line};font-size:11.5px;${mode === "hidden" ? `color:${C.muted}` : ""}"><span style="width:8px;height:8px;border-radius:2px;background:${color};${mode === "hidden" ? "opacity:.35" : ""}"></span>${name}${mode !== "detailed" ? `<span style="color:${C.muted}">· ${mode}</span>` : ""}</span>`
  o += abs(
    0,
    0,
    1280,
    TOP,
    `border-bottom:1px solid ${C.line};display:flex;align-items:center;gap:10px;padding:0 16px;color:${C.text};background:#fff`,
    `<span style="font-size:17px;font-weight:600">30 Nov – 6 Dec</span><span style="font-size:12.5px;color:${C.muted}">2026</span>
     <span style="width:12px"></span>
     ${chip(C.work.bar, "Herb", "detailed")}${chip(C.personal.bar, "Personal", "detailed")}${chip(C.holiday.bar, "Holidays", "detailed")}${chip(C.team, "DevResults team", "busy")}${chip("#e07a5f", "Family", "hidden")}
     <span style="flex:1"></span>
     <span style="font-size:11.5px;color:${C.muted};display:flex;gap:5px;align-items:center">${kbd("J", C.kbdBg, C.muted)}${kbd("K", C.kbdBg, C.muted)} day ${kbd("T", C.kbdBg, C.muted)} today ${kbd("C", C.kbdBg, C.muted)} calendars ${kbd("?", C.kbdBg, C.muted)}</span>`,
  )

  // Axis
  o += abs(0, TOP, 1280, AXIS, `background:#fff;border-bottom:1px solid ${C.line}`)
  for (let h = 9; h <= 21; h++)
    o += abs(
      x(h) - 20,
      TOP + 6,
      40,
      14,
      `font-size:10px;color:${C.muted};text-align:center`,
      `${h}:00`,
    )

  for (let d = 0; d < 8; d++) {
    const top = rowY(d)
    const today = d === TODAY
    const w = WX[d]
    // Daylight background: night tint before sunrise and after sunset, with twilight fades
    o += abs(
      GUT,
      top,
      1280 - GUT,
      ROW,
      `background:linear-gradient(90deg, ${C.night} ${x(SUNRISE - 0.4) - GUT}px, #fff ${x(SUNRISE + 0.4) - GUT}px, #fff ${x(SUNSET - 0.4) - GUT}px, ${C.night} ${x(SUNSET + 0.4) - GUT}px);border-bottom:1px solid ${C.line}`,
    )
    for (let h = 8; h <= 22; h++) o += abs(x(h), top, 1, ROW, `background:rgba(140,155,180,.13)`)
    // Gutter
    o += abs(
      0,
      top,
      GUT,
      ROW,
      `background:${today ? "#f0f8f7" : "#fff"};border-bottom:1px solid ${C.line};border-right:1px solid ${C.line};padding:10px 12px 0 16px;${today ? `box-shadow:inset 3px 0 0 ${C.accent}` : ""}`,
      `<div style="display:flex;justify-content:space-between;align-items:flex-start">
         <div><span style="font-size:13.5px;font-weight:600;color:${today ? C.accent : C.text}">${DAYS[d].name}</span> <span style="font-size:12px;color:${C.muted}">${DAYS[d].n} ${DAYS[d].mon}</span></div>
         <div style="display:flex;align-items:center;gap:4px;font-size:11.5px;color:${C.text}">${wxIcon(w.icon, 16)}<b style="font-weight:600">${w.hi}°</b><span style="color:${C.muted}">${w.lo}°</span></div>
       </div>
       ${ALLDAY.filter(a => a.d === d)
         .map(
           a =>
             `<div style="margin-top:6px;display:inline-block;background:${C.holiday.bg};color:${C.holiday.fg};border-radius:4px;font-size:11px;font-weight:500;padding:1px 6px">${a.title}</div>`,
         )
         .join("")}
       ${TASKS.filter(t => t.d === d)
         .map(
           t =>
             `<div style="margin-top:5px;display:flex;align-items:center;gap:5px;font-size:11.5px;color:${C.text}">${svg(P.circle, 11, "#9aa4b4")}<span style="${ellipsis}">${t.title}</span></div>`,
         )
         .join("")}`,
    )
    // Hourly temperatures
    for (let h = 8; h <= 21; h++) {
      const rain = isRain(d, h)
      o += abs(
        x(h + 0.5) - 18,
        top + 5,
        36,
        14,
        `font-size:10px;text-align:center;color:${rain ? "#2f77b8" : "#7d889a"};display:flex;align-items:center;justify-content:center;gap:1px`,
        `${rain ? svg(`<path d="M12 4l4 6a4.5 4.5 0 1 1-8 0z"/>`, 9, "#3b82c4") : ""}${tempAt(d, h)}°`,
      )
    }
    if (WX[d].rain) {
      const [a, b] = WX[d].rain!
      o += abs(
        x(a),
        top + 1,
        (b - a) * HR,
        ROW - 2,
        `background:repeating-linear-gradient(135deg, rgba(59,130,196,.08) 0 6px, rgba(59,130,196,0) 6px 12px)`,
      )
    }
    // Team lane
    o += abs(x(8), top + 84, x(22) - x(8), 5, `background:rgba(124,79,224,.08);border-radius:3px`)
    TEAM.filter(t => t[0] === d).forEach(
      ([, s, e]) =>
        (o += abs(
          x(s),
          top + 84,
          (e - s) * HR,
          5,
          `background:${C.team};opacity:.75;border-radius:3px`,
        )),
    )
  }
  // Events
  const evs = EVENTS.filter(e => e.d < 8)
  evs.forEach(ev => {
    const c = C[ev.cal]
    const top = rowY(ev.d) + 24
    const wpx = (ev.e - ev.s) * HR
    const narrow = wpx < 40
    o += abs(
      x(ev.s) + 1,
      top,
      wpx - 2,
      52,
      `background:${c.bg};border-top:3px solid ${c.bar};border-radius:4px;color:${c.fg};padding:${narrow ? "0" : "4px 7px"};overflow:hidden`,
      narrow
        ? ""
        : `<div style="font-size:11.5px;font-weight:600;line-height:14px;${wpx < 110 ? "" : ellipsis}">${ev.title}</div><div style="font-size:10.5px;opacity:.8;line-height:14px;${ellipsis}">${range(ev.s, ev.e)}${ev.where && wpx > 120 ? ` · ${ev.where}` : ""}</div>`,
    )
    if (narrow) {
      const next = evs.filter(e => e.d === ev.d && e.s >= ev.e).sort((a, b) => a.s - b.s)[0]
      if (!next || next.s - ev.e >= 0.7)
        o += abs(
          x(ev.e) + 3,
          top + 6,
          60,
          40,
          `font-size:10.5px;line-height:13px;color:${c.fg}`,
          `<b style="font-weight:600">${ev.title}</b><br><span style="opacity:.75">${hm(ev.s)}</span>`,
        )
    }
  })
  // Now line
  o += abs(x(NOW) - 1, rowY(TODAY), 2, ROW, `background:#e5484d`)
  o += abs(x(NOW) - 4, rowY(TODAY) - 3, 8, 8, `background:#e5484d;border-radius:4px`)
  // Legend for the team lane, on today's row
  // Bottom fade to hint continuous vertical scroll
  o += abs(
    0,
    790,
    1280,
    50,
    `background:linear-gradient(rgba(251,252,254,0), rgba(251,252,254,.9))`,
  )

  return page(
    `<div style="width:1280px;height:840px;position:relative;overflow:hidden;font-family:'IBM Plex Sans',sans-serif;background:${C.bg}">${o}</div>`,
    C.bg,
  )
}

// ======================================================================
// C · Endless month
// ======================================================================

type MDay = { y: number; m: number; d: number }
function optionC() {
  const C = {
    bg: "#faf7f2",
    cell: "#fffdf9",
    past: "#f3eee6",
    line: "#e6ddd0",
    text: "#2b2620",
    muted: "#8b8174",
    accent: "#c2410c",
    kbdBg: "#ece5da",
    work: "#3b5bab",
    personal: "#3f7d4e",
    holiday: "#b7791f",
    team: "#7c5aa6",
  }
  const TOP = 56,
    DOW = 28,
    GUT = 54,
    COL = 175,
    ROW = 146
  // Weeks starting Mon 23 Nov 2026
  const start = new Date(Date.UTC(2026, 10, 23))
  const dayAt = (i: number): MDay => {
    const t = new Date(start.getTime() + i * 86400000)
    return { y: t.getUTCFullYear(), m: t.getUTCMonth(), d: t.getUTCDate() }
  }
  // Index 7 = Mon 30 Nov = DAYS[0]
  const weekIdx = (i: number) => i - 7
  const extra: Record<string, { s?: number; title: string; cal: Cal | "holiday" }[]> = {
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
  const futureWx: Wx[] = [
    { icon: "partly", hi: 13, lo: 8 },
    { icon: "rain", hi: 11, lo: 8 },
    { icon: "cloud", hi: 12, lo: 7 },
    { icon: "sun", hi: 14, lo: 7 },
    { icon: "sun", hi: 15, lo: 8 },
    { icon: "partly", hi: 14, lo: 9 },
    { icon: "partly", hi: 13, lo: 8 },
    { icon: "sun", hi: 13, lo: 6 },
    { icon: "sun", hi: 14, lo: 7 },
    { icon: "cloud", hi: 13, lo: 8 },
  ]
  let o = ""

  // Top bar
  o += abs(
    0,
    0,
    1280,
    TOP,
    `display:flex;align-items:center;gap:12px;padding:0 20px;border-bottom:1px solid ${C.line};color:${C.text}`,
    `<span style="font-size:22px;font-weight:600;letter-spacing:-.01em">December</span><span style="font-size:22px;color:${C.muted};font-weight:400">2026</span>
     <span style="flex:1"></span>
     ${[
       ["Herb", C.work, ""],
       ["Personal", C.personal, ""],
       ["Holidays", C.holiday, ""],
       ["DevResults team", C.team, "busy"],
       ["Family", "#c9b8a6", "hidden"],
     ]
       .map(
         ([n, c, m]) =>
           `<span style="display:flex;align-items:center;gap:5px;font-size:12px;${m === "hidden" ? `color:${C.muted}` : ""}"><span style="width:8px;height:8px;border-radius:${m ? 2 : 4}px;background:${c}"></span>${n}${m ? `<span style="color:${C.muted}"> · ${m}</span>` : ""}</span>`,
       )
       .join("")}
     <span style="width:8px"></span>
     <span style="font-size:11.5px;color:${C.muted};display:flex;gap:5px;align-items:center">${kbd("↑", C.kbdBg, C.muted)}${kbd("↓", C.kbdBg, C.muted)} week ${kbd("T", C.kbdBg, C.muted)} today ${kbd("W", C.kbdBg, C.muted)} week view ${kbd("?", C.kbdBg, C.muted)}</span>`,
  )
  // DOW header
  ;["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].forEach(
    (d, i) =>
      (o += abs(
        GUT + i * COL,
        TOP,
        COL,
        DOW,
        `font-size:11px;color:${C.muted};padding:7px 10px;font-weight:500`,
        d,
      )),
  )
  o += abs(0, TOP + DOW - 1, 1280, 1, `background:${C.line}`)

  for (let w = 0; w < 6; w++) {
    const top = TOP + DOW + w * ROW
    for (let i = 0; i < 7; i++) {
      const idx = w * 7 + i
      const md = dayAt(idx)
      const key = `${md.m}-${md.d}`
      const isNov = md.m === 10
      const isToday = md.m === 11 && md.d === 2
      const wi = weekIdx(idx)
      const inWeek = wi >= 0 && wi < 7
      const left = GUT + i * COL
      // Weather: this week from WX, then forecast to 17 Dec
      let wx: Wx | undefined
      if (inWeek) wx = WX[wi]
      else if (md.m === 11 && md.d >= 7 && md.d <= 16) wx = futureWx[md.d - 7]
      // Items
      type Item = { kind: "ev" | "task" | "hol"; s?: number; title: string; color: string }
      const items: Item[] = []
      if (inWeek) {
        ALLDAY.filter(a => a.d === wi).forEach(a =>
          items.push({ kind: "hol", title: a.title, color: C.holiday }),
        )
        TASKS.filter(t => t.d === wi).forEach(t =>
          items.push({ kind: "task", title: t.title, color: C.muted }),
        )
        EVENTS.filter(e => e.d === wi)
          .sort((a, b) => a.s - b.s)
          .forEach(e => items.push({ kind: "ev", s: e.s, title: e.title, color: C[e.cal] }))
      } else {
        ;(extra[key] ?? [])
          .filter(e => e.cal === "holiday")
          .forEach(e => items.push({ kind: "hol", title: e.title, color: C.holiday }))
        const evs: Item[] = (extra[key] ?? [])
          .filter(e => e.cal !== "holiday")
          .map(e => ({ kind: "ev", s: e.s, title: e.title, color: C[e.cal as Cal] }))
        if (i < 5 && !noStandup.has(key))
          evs.push({ kind: "ev", s: 16, title: "Standup", color: C.work })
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
        left,
        top,
        COL,
        ROW,
        `background:${isNov ? C.past : C.cell};border-right:1px solid ${C.line};border-bottom:1px solid ${C.line};padding:7px 9px`,
        `<div style="display:flex;justify-content:space-between;align-items:center;height:20px">
           <span style="font-size:12.5px;font-weight:${md.d === 1 || isToday ? 600 : 500};color:${isToday ? "#fff" : md.d === 1 ? C.accent : isNov ? C.muted : C.text};${isToday ? `background:${C.accent};border-radius:10px;padding:0 7px;line-height:20px` : ""}">${md.d === 1 ? `1 ${["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][md.m]}` : md.d}</span>
           ${wx ? `<span style="display:flex;align-items:center;gap:3px;font-size:11px;color:${C.text}">${wxIcon(wx.icon, 14)}<b style="font-weight:600">${wx.hi}°</b><span style="color:${C.muted}">${wx.lo}°</span></span>` : ""}
         </div>
         <div style="margin-top:4px">${items
           .slice(0, 6)
           .map(it =>
             it.kind === "hol"
               ? `<div style="font-size:11px;line-height:16px;background:#f7e6c6;color:#6f4708;border-radius:3px;padding:0 5px;margin-bottom:2px;${ellipsis}">${it.title}</div>`
               : it.kind === "task"
                 ? `<div style="display:flex;align-items:center;gap:4px;font-size:11px;line-height:16px;color:${C.text};${ellipsis}">${svg(P.circle, 10, "#a89d8e")}<span style="${ellipsis}">${it.title}</span></div>`
                 : `<div style="display:flex;align-items:center;gap:5px;font-size:11px;line-height:16px;color:${C.text};${ellipsis}"><span style="width:6px;height:6px;border-radius:3px;background:${it.color};flex:none"></span><span style="color:${C.muted};font-variant-numeric:tabular-nums">${it.s !== undefined ? hm(it.s) : ""}</span><span style="${ellipsis}">${it.title}</span></div>`,
           )
           .join("")}</div>
         ${team.length ? `<div style="position:absolute;left:9px;right:9px;bottom:8px;height:4px;border-radius:2px;background:rgba(124,90,166,.1)">${team.map(([, s, e]) => `<div style="position:absolute;left:${((s - 8) / 13) * 100}%;width:${((e - s) / 13) * 100}%;top:0;bottom:0;border-radius:2px;background:${C.team};opacity:.7"></div>`).join("")}</div>` : ""}`,
      )
    }
    // Month labels in the gutter
    const first = dayAt(w * 7)
    const label = w === 0 ? "November" : w === 1 ? "December" : ""
    o += abs(
      0,
      top,
      GUT,
      ROW,
      `border-right:1px solid ${C.line};border-bottom:1px solid ${C.line};background:${C.bg}`,
      label
        ? `<div style="position:absolute;left:16px;top:10px;writing-mode:vertical-rl;transform:rotate(180deg);font-size:13px;font-weight:600;color:${w === 1 ? C.accent : C.muted};letter-spacing:.02em;height:120px;text-align:right">${label}</div>`
        : `<div style="font-size:10px;color:${C.muted};padding:10px 0 0 10px">W${48 + w}</div>`,
    )
    void first
  }
  // Week number for current week rows already labeled; highlight current week edge
  o += abs(GUT - 3, TOP + DOW + ROW, 3, ROW, `background:${C.accent}`)
  // Bottom fade
  o += abs(
    0,
    790,
    1280,
    50,
    `background:linear-gradient(rgba(250,247,242,0), rgba(250,247,242,.92))`,
  )

  return page(
    `<div style="width:1280px;height:840px;position:relative;overflow:hidden;font-family:'IBM Plex Sans',sans-serif;background:${C.bg}">${o}</div>`,
    C.bg,
  )
}

// ======================================================================
// D · Agenda and detail
// ======================================================================

function optionD() {
  const C = {
    bg: "#fbfaf7",
    rail: "#f3f1ea",
    paper: "#ffffff",
    line: "#e4e0d6",
    text: "#1c1b19",
    muted: "#76716a",
    accent: "#9a3412",
    kbdBg: "#ebe7de",
    work: "#2f55b5",
    personal: "#2f7a4e",
    holiday: "#b7791f",
    team: "#7652b8",
    sel: "#fdf3ea",
  }
  const serif = "'IBM Plex Serif',serif"
  let o = ""
  const RAIL = 220,
    MID = 560
  // Rail
  o += abs(
    0,
    0,
    RAIL,
    840,
    `background:${C.rail};border-right:1px solid ${C.line};padding:18px 18px`,
    `<div style="display:flex;align-items:center;gap:8px;border:1px solid ${C.line};background:#fff;border-radius:7px;padding:6px 9px;font-size:12.5px;color:${C.muted}">${svg(P.search, 14, C.muted)}<span style="flex:1">Search</span>${kbd("/", C.kbdBg, C.muted)}</div>
     <div style="margin-top:22px;font-size:10.5px;font-weight:600;letter-spacing:.05em;color:${C.muted};text-transform:uppercase">Calendars</div>
     ${[
       ["Herb", C.work, "Detailed"],
       ["Personal", C.personal, "Detailed"],
       ["Holidays in Spain", C.holiday, "Detailed"],
       ["Holidays in US", "#b8b2a8", "Hidden"],
     ]
       .map(
         ([n, c, m]) =>
           `<div style="display:flex;align-items:center;gap:8px;margin-top:10px;font-size:12.5px;color:${m === "Hidden" ? C.muted : C.text}"><span style="width:9px;height:9px;border-radius:5px;background:${c}"></span><span style="flex:1">${n}</span><span style="font-size:11px;color:${C.muted};display:flex;align-items:center;gap:1px">${m}${svg(P.down, 11, C.muted)}</span></div>`,
       )
       .join("")}
     <div style="margin-top:22px;font-size:10.5px;font-weight:600;letter-spacing:.05em;color:${C.muted};text-transform:uppercase">Groups</div>
     ${[
       ["DevResults team", C.team, "Busy only", "Brent, Shane, Leslie +4"],
       ["Family", "#d08a6a", "Hidden", "Lynne, Calvin, Ashe"],
     ]
       .map(
         ([n, c, m, who]) =>
           `<div style="margin-top:10px"><div style="display:flex;align-items:center;gap:8px;font-size:12.5px;color:${m === "Hidden" ? C.muted : C.text}"><span style="width:9px;height:9px;border-radius:2px;background:${c}"></span><span style="flex:1">${n}</span><span style="font-size:11px;color:${C.muted};display:flex;align-items:center;gap:1px">${m}${svg(P.down, 11, C.muted)}</span></div><div style="font-size:11px;color:${C.muted};margin:2px 0 0 17px">${who}</div></div>`,
       )
       .join("")}
     <div style="margin-top:22px;font-size:10.5px;font-weight:600;letter-spacing:.05em;color:${C.muted};text-transform:uppercase">Also showing</div>
     <div style="display:flex;align-items:center;gap:8px;margin-top:10px;font-size:12.5px;color:${C.text}">${svg(P.circle, 12, C.muted)}Snoozed tasks</div>
     <div style="display:flex;align-items:center;gap:8px;margin-top:10px;font-size:12.5px;color:${C.text}">${wxIcon("partly", 14)}Weather · Barcelona</div>
     <div style="position:absolute;bottom:18px;left:18px;right:18px;font-size:11.5px;color:${C.muted};line-height:22px">
       <div style="display:flex;justify-content:space-between"><span>Next / previous</span><span>${kbd("J", C.kbdBg, C.muted)} ${kbd("K", C.kbdBg, C.muted)}</span></div>
       <div style="display:flex;justify-content:space-between"><span>Today</span>${kbd("T", C.kbdBg, C.muted)}</div>
       <div style="display:flex;justify-content:space-between"><span>Week view</span>${kbd("W", C.kbdBg, C.muted)}</div>
       <div style="display:flex;justify-content:space-between"><span>All shortcuts</span>${kbd("?", C.kbdBg, C.muted)}</div>
     </div>`,
  )

  // Agenda column
  const teamBar = (d: number) =>
    `<div style="display:flex;align-items:center;gap:10px;margin:10px 0 0 0;font-size:11.5px;color:${C.muted}">
       <span style="width:96px;flex:none;display:flex;align-items:center;gap:6px"><span style="width:8px;height:8px;border-radius:2px;background:${C.team}"></span>Team</span>
       <span style="position:relative;flex:1;height:6px;border-radius:3px;background:rgba(118,82,184,.1)">${TEAM.filter(
         t => t[0] === d,
       )
         .map(
           ([, s, e]) =>
             `<span style="position:absolute;left:${((s - 8) / 14) * 100}%;width:${((e - s) / 14) * 100}%;top:0;bottom:0;border-radius:3px;background:${C.team};opacity:.75"></span>`,
         )
         .join("")}</span>
       <span style="width:150px;flex:none;text-align:right">free until ${hm(TEAM.filter(t => t[0] === d)[0][1])}</span>
     </div>`
  const dayHead = (d: number, extraTag = "") => {
    const w = WX[d]
    return `<div style="display:flex;align-items:baseline;gap:10px;margin-top:26px;padding-bottom:8px;border-bottom:1px solid ${C.line}">
      <span style="white-space:nowrap;font-family:${serif};font-size:23px;font-weight:500;color:${C.text}">${DAYS[d].name} ${DAYS[d].n} ${DAYS[d].mon === "Dec" ? "December" : "November"}</span>${extraTag}
      <span style="flex:1"></span>
      <span style="display:flex;align-items:center;gap:5px;font-size:12px;color:${C.text}">${wxIcon(w.icon, 16)}<b style="font-weight:600">${w.hi}°</b><span style="color:${C.muted}">${w.lo}°</span></span>
    </div>${w.rain ? `<div style="display:flex;justify-content:flex-end;margin-top:4px;font-size:11.5px;color:#2f6fae">Rain 14:00–18:00</div>` : ""}`
  }
  const tasksBlock = (d: number) => {
    const ts = TASKS.filter(t => t.d === d)
    if (!ts.length) return ""
    return `<div style="margin-top:10px;font-size:11px;color:${C.muted};font-weight:600">Back today</div>${ts
      .map(
        t =>
          `<div style="display:flex;align-items:center;gap:8px;margin-top:5px;font-size:13px;color:${C.text}">${svg(P.circle, 13, "#aaa397")}<span style="flex:1">${t.title}</span><span style="font-size:11px;color:${C.muted}">snoozed ${t.snoozed}</span></div>`,
      )
      .join("")}`
  }
  const evRow = (ev: Ev, selected = false, past = false) =>
    `<div style="display:flex;gap:10px;padding:7px 10px;margin:4px -10px 0 -10px;border-radius:7px;${selected ? `background:${C.sel};box-shadow:inset 3px 0 0 ${C.accent}` : ""};${past ? "opacity:.5" : ""}">
       <span style="width:96px;flex:none;font-size:12.5px;color:${C.muted};font-variant-numeric:tabular-nums;padding-top:1px">${range(ev.s, ev.e)}</span>
       <span style="width:8px;height:8px;border-radius:4px;background:${C[ev.cal]};margin-top:6px;flex:none"></span>
       <span style="flex:1"><div style="font-size:14px;color:${C.text};font-weight:500">${ev.title}</div>${ev.where ? `<div style="font-size:12px;color:${C.muted};margin-top:1px">${ev.where}</div>` : ""}</span>
     </div>`
  const evsOf = (d: number) => EVENTS.filter(e => e.d === d).sort((a, b) => a.s - b.s)

  let mid = ""
  // Tail of Tuesday (scrolled past)
  mid += `<div style="opacity:.55">${evRow(
    EVENTS.find(e => e.d === 1 && e.title.startsWith("Client"))!,
    false,
  )}</div>`
  mid += dayHead(
    2,
    `<span style="font-size:11px;font-weight:600;color:#fff;background:${C.accent};border-radius:4px;padding:1px 6px;position:relative;top:-3px">Today</span>`,
  )
  mid += tasksBlock(2)
  mid += `<div style="margin-top:12px;display:flex;align-items:center;gap:8px;font-size:11px;color:#d9363e;font-weight:600"><span>10:40</span><span style="flex:1;height:1.5px;background:#e5484d"></span></div>`
  mid += evsOf(2)
    .map(e => evRow(e, e.title === "Calendar design review"))
    .join("")
  mid += teamBar(2)
  mid += dayHead(3)
  mid += tasksBlock(3)
  mid +=
    `<div style="height:6px"></div>` +
    evsOf(3)
      .map(e => evRow(e))
      .join("")
  mid += teamBar(3)
  mid += dayHead(4)
  mid += tasksBlock(4)
  mid +=
    `<div style="height:6px"></div>` +
    evsOf(4)
      .map(e => evRow(e))
      .join("")

  o += abs(
    RAIL,
    0,
    MID,
    840,
    `background:${C.bg};padding:4px 34px 0 34px;overflow:hidden;border-right:1px solid ${C.line}`,
    mid,
  )
  o += abs(RAIL, 790, MID, 50, `background:linear-gradient(rgba(251,250,247,0), ${C.bg})`)

  // Detail pane
  const L = RAIL + MID
  const ppl = [
    ["Herb Caudill", "Organizer", true],
    ["Leslie Sage", "Accepted", true],
    ["Shane Kunkle", "Accepted", true],
    ["Brent Keller", "Maybe", false],
  ] as const
  o += abs(
    L,
    0,
    1280 - L,
    840,
    `background:${C.paper};padding:28px 36px;color:${C.text}`,
    `<div style="display:flex;align-items:center;gap:8px;font-size:11.5px;color:${C.muted}"><span style="width:8px;height:8px;border-radius:4px;background:${C.work}"></span>Herb<span style="flex:1"></span>${kbd("E", C.kbdBg, C.muted)} edit ${kbd("Esc", C.kbdBg, C.muted)} close</div>
     <div style="font-family:${serif};font-size:28px;font-weight:500;margin-top:14px;line-height:1.2">Calendar design review</div>
     <div style="font-size:14px;color:${C.muted};margin-top:6px">Wednesday 2 December · 17:00–18:00</div>
     <div style="display:flex;flex-direction:column;gap:12px;margin-top:24px;font-size:13px">
       <div style="display:flex;gap:10px;align-items:center">${svg(P.video, 16, C.muted)}<span style="color:${C.work};text-decoration:underline;text-underline-offset:2px">Join Zoom meeting</span><span style="color:${C.muted}">${kbd("⌘J", C.kbdBg, C.muted)}</span></div>
       <div style="display:flex;gap:10px;align-items:center">${wxIcon("rain", 16)}<span>11° in Barcelona, rain ending around 18:00</span></div>
       <div style="display:flex;gap:10px;align-items:flex-start">${svg(P.users, 16, C.muted)}<div style="flex:1">${ppl
         .map(
           ([n, s, ok]) =>
             `<div style="display:flex;align-items:center;gap:8px;margin-bottom:6px">${svg(ok ? P.check : P.circle, 13, ok ? "#2f7a4e" : "#b3aca0")}<span style="flex:1">${n}</span><span style="font-size:12px;color:${C.muted}">${s}</span></div>`,
         )
         .join("")}</div></div>
     </div>
     <div style="margin-top:22px;font-size:11px;font-weight:600;color:${C.muted};letter-spacing:.05em;text-transform:uppercase">Notes</div>
     <div style="margin-top:8px;font-size:13.5px;line-height:1.6;color:#33312d">
       <p style="margin:0 0 8px 0">Walk through the five directions. Decide which one to build first.</p>
       <p style="margin:0 0 4px 0">Open questions:</p>
       <ul style="margin:0;padding-left:18px">
         <li>Should groups show one merged stripe or one stripe per person?</li>
         <li>Is the snoozed-task strip enough, or do tasks need their own view?</li>
         <li>Week view: how many days fit before scrolling?</li>
       </ul>
     </div>
     <div style="position:absolute;left:36px;right:36px;bottom:26px;display:flex;gap:16px;font-size:12px;color:${C.muted}">
       <span>${kbd("D", C.kbdBg, C.muted)} duplicate</span><span>${kbd("⌫", C.kbdBg, C.muted)} delete</span><span>${kbd("R", C.kbdBg, C.muted)} RSVP</span>
     </div>`,
  )

  return page(
    `<div style="width:1280px;height:840px;position:relative;overflow:hidden;font-family:'IBM Plex Sans',sans-serif;background:${C.bg}">${o}</div>`,
    C.bg,
    "IBM+Plex+Sans:wght@400;500;600&family=IBM+Plex+Serif:wght@400;500",
  )
}

// ======================================================================
// E · Daylight (dark)
// ======================================================================

function optionE() {
  const C = {
    bg: "#0d1220",
    bar: "#121829",
    line: "#20283c",
    text: "#e7eaf3",
    muted: "#8590a8",
    kbdBg: "#232c42",
    night: "#0b0f1b",
    day: "#1b2440",
    accent: "#7aa2ff",
    work: { bg: "rgba(91,140,255,.22)", bar: "#6d97ff", fg: "#dbe5ff" },
    personal: { bg: "rgba(60,207,145,.2)", bar: "#43d29a", fg: "#d6f7e9" },
    holiday: { bg: "rgba(245,184,75,.2)", bar: "#f5b84b", fg: "#ffe9c2" },
    team: "#b48cff",
  }
  const TOP = 48,
    HEAD = 62,
    ALL = 44,
    GUT = 56,
    COL = 174.8,
    H0 = 7,
    HR = 45.5
  const gridTop = TOP + HEAD + ALL
  const y = (h: number) => gridTop + (h - H0) * HR
  const x = (d: number) => GUT + d * COL
  const DC = { sun: "#ffc145", cloud: "#9aa6bf", rain: "#6fb1ff" }
  let o = ""

  o += abs(
    0,
    0,
    1280,
    TOP,
    `background:${C.bar};border-bottom:1px solid ${C.line};display:flex;align-items:center;gap:12px;padding:0 16px;color:${C.text}`,
    `<span style="font-size:16px;font-weight:600">30 Nov – 6 Dec</span><span style="font-size:12px;color:${C.muted}">Week 49 · Barcelona</span>
     <span style="flex:1"></span>
     <span style="display:flex;align-items:center;gap:6px;font-size:12px;color:${C.muted}">${svg(P.layers, 15, C.muted)}Herb, Personal, Holidays · Team busy · Family hidden ${kbd("S", C.kbdBg, C.muted)}</span>
     <span style="width:6px"></span>
     <span style="font-size:11.5px;color:${C.muted};display:flex;gap:5px;align-items:center">${kbd("←", C.kbdBg, C.muted)}${kbd("→", C.kbdBg, C.muted)} scroll ${kbd("T", C.kbdBg, C.muted)} today ${kbd("?", C.kbdBg, C.muted)}</span>`,
  )

  for (let d = 0; d < 7; d++) {
    const today = d === TODAY
    const w = WX[d]
    o += abs(
      x(d),
      TOP,
      COL,
      HEAD,
      `border-left:1px solid ${C.line};padding:10px 12px;display:flex;justify-content:space-between;background:${C.bg}`,
      `<div><div style="font-size:11px;color:${today ? C.accent : C.muted};font-weight:500">${DAYS[d].dow}</div><div style="font-size:21px;font-weight:${today ? 600 : 400};color:${today ? C.accent : C.text};margin-top:1px">${DAYS[d].n}</div></div>
       <div style="text-align:right">${wxIcon(w.icon, 20, DC)}<div style="font-size:12px;color:${C.text};margin-top:2px"><b style="font-weight:600">${w.hi}°</b> <span style="color:${C.muted}">${w.lo}°</span></div></div>`,
    )
    o += abs(
      x(d),
      TOP + HEAD,
      COL,
      ALL,
      `border-left:1px solid ${C.line};border-top:1px solid ${C.line};background:${C.bg};padding:5px 5px 0 5px;display:flex;flex-direction:column;gap:3px`,
      ALLDAY.filter(a => a.d === d)
        .map(
          a =>
            `<div style="background:${C.holiday.bg};color:${C.holiday.fg};border-radius:4px;font-size:11px;padding:1px 6px;${ellipsis}">${a.title}</div>`,
        )
        .join("") +
        TASKS.filter(t => t.d === d)
          .map(
            t =>
              `<div style="display:flex;align-items:center;gap:4px;border:1px dashed #3a4560;border-radius:4px;font-size:10.5px;line-height:15px;padding:0 5px;color:#c9d0e0">${svg(P.circle, 10, "#7c88a3")}<span style="${ellipsis}">${t.title}</span></div>`,
          )
          .join(""),
    )
    // Daylight column
    const g = (h: number) => y(h) - gridTop
    o += abs(
      x(d),
      gridTop,
      COL,
      840 - gridTop,
      `border-left:1px solid ${C.line};background:linear-gradient(180deg, ${C.night} ${g(SUNRISE - 0.6)}px, #3a3550 ${g(SUNRISE)}px, ${C.day} ${g(SUNRISE + 0.7)}px, ${C.day} ${g(SUNSET - 0.7)}px, #4a3550 ${g(SUNSET)}px, ${C.night} ${g(SUNSET + 0.7)}px)`,
    )
    // Hourly temps column
    for (let h = H0; h < 22; h++) {
      const dark = h < SUNRISE || h >= SUNSET
      const rain = isRain(d, h)
      o += abs(
        x(d) + 4,
        y(h) + 3,
        26,
        14,
        `font-size:9.5px;font-family:'IBM Plex Mono',monospace;color:${rain ? "#7db8ff" : dark ? "#5d6883" : "#aab3c8"};text-align:left`,
        `${tempAt(d, h)}°`,
      )
    }
    if (w.rain) {
      const [a, b] = w.rain
      o += abs(
        x(d) + 1,
        y(a),
        COL - 1,
        (b - a) * HR,
        `background:repeating-linear-gradient(115deg, rgba(111,177,255,.13) 0 2px, rgba(111,177,255,0) 2px 9px)`,
      )
    }
  }
  for (let h = H0 + 1; h <= 22; h++) {
    o += abs(GUT, y(h), 1280 - GUT, 1, `background:rgba(255,255,255,.05)`)
    if (h !== 8)
      o += abs(
        0,
        y(h) - 7,
        GUT - 8,
        14,
        `font-size:10px;color:${C.muted};text-align:right;font-family:'IBM Plex Mono',monospace`,
        `${pad(h)}:00`,
      )
  }
  o += abs(0, gridTop, GUT, 840 - gridTop, `border-top:1px solid ${C.line}`)
  o += abs(
    4,
    y(SUNRISE) - 7,
    GUT - 10,
    14,
    `font-size:9.5px;color:#ffc145;display:flex;align-items:center;justify-content:flex-end;gap:2px;font-family:'IBM Plex Mono',monospace;background:${C.bg}`,
    `${svg(P.sunrise, 11, "#ffc145")}08:06`,
  )
  o += abs(
    4,
    y(SUNSET) - 7,
    GUT - 10,
    14,
    `font-size:9.5px;color:#ff9f6b;display:flex;align-items:center;justify-content:flex-end;gap:2px;font-family:'IBM Plex Mono',monospace;background:${C.bg}`,
    `${svg(P.sunset, 11, "#ff9f6b")}17:22`,
  )

  TEAM.filter(t => t[0] < 7).forEach(
    ([d, s, e]) =>
      (o += abs(
        x(d) + COL - 7,
        y(s) + 1,
        4,
        (e - s) * HR - 2,
        `background:${C.team};opacity:.8;border-radius:2px;box-shadow:0 0 8px rgba(180,140,255,.4)`,
      )),
  )
  EVENTS.filter(e => e.d < 7).forEach(ev => {
    const c = C[ev.cal]
    const h = (ev.e - ev.s) * HR - 2
    const short = h < 30
    o += abs(
      x(ev.d) + 32,
      y(ev.s) + 1,
      COL - 44,
      h,
      `background:${c.bg};border-left:3px solid ${c.bar};border-radius:4px;color:${c.fg};padding:${short ? "0 6px" : "3px 7px"};overflow:hidden;backdrop-filter:blur(2px);${short ? "display:flex;align-items:center;gap:5px" : ""}`,
      short
        ? `<span style="font-size:10px;font-weight:600;line-height:10px">${ev.title}</span><span style="font-size:9.5px;line-height:10px;opacity:.7">${hm(ev.s)}</span>`
        : `<div style="font-size:11.5px;font-weight:600;line-height:14px">${ev.title}</div><div style="font-size:10.5px;opacity:.75;line-height:14px">${range(ev.s, ev.e)}${ev.where ? ` · ${ev.where}` : ""}</div>`,
    )
  })
  o += abs(x(TODAY), y(NOW) - 1, COL, 2, `background:#ff5c63;box-shadow:0 0 8px rgba(255,92,99,.6)`)
  o += abs(x(TODAY) - 4, y(NOW) - 4, 8, 8, `background:#ff5c63;border-radius:4px`)

  return page(
    `<div style="width:1280px;height:840px;position:relative;overflow:hidden;font-family:'IBM Plex Sans',sans-serif;background:${C.bg}">${o}</div>`,
    C.bg,
    "IBM+Plex+Sans:wght@400;500;600&family=IBM+Plex+Mono:wght@400",
  )
}

// ---------- Assemble ----------

const OPTIONS = [
  {
    name: "A · Familiar week",
    why: "Keeps the Google Calendar week you already read without thinking, and puts each new layer where that grid has room: weather in the day headers, snoozed tasks in the all-day row, the team as a thin stripe on each day's edge.",
    tradeoff:
      "It looks like every other calendar, so the extras read as add-ons rather than a new way of seeing your week.",
    html: optionA(),
  },
  {
    name: "B · Day strips",
    why: "Each day is a horizontal strip, so the calendar scrolls down like a document and each day reads left to right in one line: temperature, daylight, meetings, then team availability underneath.",
    tradeoff:
      "Time running sideways is unfamiliar, and 15-minute events shrink to slivers you have to hover to read.",
    html: optionB(),
  },
  {
    name: "C · Endless month",
    why: "A month view that scrolls continuously by week, so the next few weeks are always in view, each day carrying its weather, snoozed tasks and a small bar of team availability.",
    tradeoff:
      "It's for looking ahead, not scheduling: durations and gaps aren't visible, so you'd still switch to a week view to place things.",
    html: optionC(),
  },
  {
    name: "D · Agenda and detail",
    why: 'Reads your days as a list with a detail pane, so notes, attendees and the weather for the selected event get real space, and snoozed tasks appear as "back today".',
    tradeoff:
      "You lose the picture of free time: finding an open hour means reading rather than seeing.",
    html: optionD(),
  },
  {
    name: "E · Daylight",
    why: "A dark week grid shaded by real sunrise and sunset, with hourly temperatures and rain drawn into each day, so you can see what each day will be like outside.",
    tradeoff:
      "Most atmosphere and least density: the temperature column and shading take width from events, and it only works as a dark theme.",
    html: optionE(),
  },
]

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;")
const tpl = readFileSync(join(homedir(), ".claude/skills/mockup-browser/template.html"), "utf8")
const out = tpl
  .replaceAll("{{TITLE}}", "Calendar UI directions")
  .replace(
    "{{SUBTITLE}}",
    "Five directions for a Google Calendar client with weather, snoozed tasks, continuous scrolling and calendar groups, all showing the same fictional week (30 Nov – 6 Dec 2026, today Wednesday at 10:40, DevResults team set to busy, Family hidden). Compare shape, not content.",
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
writeFileSync(join(here, "ui-directions-v1.html"), out)
// Also write each option standalone, for screenshots (delete after use)
OPTIONS.forEach((op, i) => writeFileSync(join(here, `option-${"abcde"[i]}.html`), op.html))
console.log("wrote ui-directions.html")
