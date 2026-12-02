import { shortcuts } from "@/lib/shortcuts"
import { IconX } from "@tabler/icons-react"
import { useEffect, useRef } from "react"
import { Kbd } from "./Kbd"

/** The keyboard reference, as a modal dialog that returns focus when it closes. */
export function ShortcutsDialog(
  /** Component props. */
  { open, onClose }: Props,
) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal?.()
    if (!open && dialog.open) dialog.close()
  }, [open])

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={event => event.target === ref.current && onClose()}
      aria-labelledby="shortcuts-title"
      className="m-auto w-[420px] rounded-xl border border-stone-200 p-0 text-stone-900 shadow-xl backdrop:bg-stone-900/20"
    >
      <div className="p-5">
        <div className="flex items-center justify-between">
          <h2 id="shortcuts-title" className="text-[15px] font-semibold">
            Keyboard shortcuts
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-md p-1 text-stone-500 hover:bg-stone-100 focus-visible:outline-2 focus-visible:outline-stone-400"
          >
            <IconX size={16} />
          </button>
        </div>
        {shortcuts.map(group => (
          <section key={group.name} className="mt-4">
            <h3 className="text-xs font-semibold text-stone-500">{group.name}</h3>
            <dl className="mt-1.5 flex flex-col gap-1.5 text-[13px]">
              {group.items.map(item => (
                <div key={item.label} className="flex items-center gap-3">
                  <dt className="flex w-16 flex-none gap-1">
                    {item.keys.map(key => (
                      <Kbd key={key}>{key}</Kbd>
                    ))}
                  </dt>
                  <dd>{item.label}</dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>
    </dialog>
  )
}

type Props = {
  /** Whether the dialog is showing. */
  open: boolean
  /** Called when it closes. */
  onClose: () => void
}
