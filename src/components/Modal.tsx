import { cn } from "@/lib/utils"
import { useEffect, useId, useRef, type ReactNode, type RefObject } from "react"

/** A modal dialog that opens when mounted, closes on Esc or a backdrop click, and returns focus. */
export function Modal(
  /** Component props. */
  { title, onClose, className, children, initialFocus, dismissible = true }: Props,
) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  useEffect(() => {
    const dialog = ref.current
    if (dialog && !dialog.open) {
      dialog.showModal()
      initialFocus?.current?.focus()
    }
  }, [initialFocus])
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onCancel={event => {
        if (!dismissible) event.preventDefault()
      }}
      onClick={event => dismissible && event.target === ref.current && onClose()}
      aria-labelledby={titleId}
      className={cn(
        "m-auto rounded-xl border border-stone-200 p-0 text-stone-900 shadow-xl backdrop:bg-stone-900/20",
        className,
      )}
    >
      <div className="flex flex-col gap-4 p-5">
        <h2 id={titleId} className="text-[15px] font-semibold">
          {title}
        </h2>
        {children}
      </div>
    </dialog>
  )
}

type Props = {
  /** Heading, which also names the dialog. */
  title: string
  /** Called when the dialog closes for any reason. */
  onClose: () => void
  /** Width and other classes. */
  className?: string
  /** Content. */
  children: ReactNode
  /** Take focus when the dialog opens. */
  initialFocus?: RefObject<HTMLElement | null>
  /** Prevent dismissal during an operation that needs the dialog to remain open. */
  dismissible?: boolean
}
