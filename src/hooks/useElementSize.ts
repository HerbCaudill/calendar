import { useLayoutEffect, useState, type RefObject } from "react"

/** Track an element's inner size. */
export function useElementSize(
  /** The element to measure. */
  ref: RefObject<HTMLElement | null>,
) {
  const [size, setSize] = useState({ width: 0, height: 0 })
  useLayoutEffect(() => {
    const element = ref.current
    if (!element) return
    const measure = () => setSize({ width: element.clientWidth, height: element.clientHeight })
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [ref])
  return size
}
