import { useSyncExternalStore } from "react"

/** Keep the phone controls in landscape and when a desktop window gets narrow. */
export function usePhoneLayout() {
  return useSyncExternalStore(subscribe, () => query?.matches ?? false)
}

/** Track rotations and resizes without listening to every change in pixels. */
function subscribe(
  /** Notify React when the layout changes. */
  listener: () => void,
) {
  query?.addEventListener("change", listener)
  return () => query?.removeEventListener("change", listener)
}

const query = window.matchMedia?.("(max-width: 899px), (pointer: coarse) and (max-width: 1023px)")
