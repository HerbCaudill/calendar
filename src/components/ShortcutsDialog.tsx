import { shortcuts } from "@/lib/shortcuts"
import { Kbd } from "./Kbd"
import { Modal } from "./Modal"

/** The keyboard reference. */
export function ShortcutsDialog(
  /** Component props. */
  { onClose }: Props,
) {
  return (
    <Modal title="Keyboard shortcuts" onClose={onClose} className="w-[420px]">
      {shortcuts.map(group => (
        <section key={group.name}>
          <h3 className="text-xs font-semibold text-stone-500">{group.name}</h3>
          <dl className="mt-1.5 flex flex-col gap-1.5 text-[13px]">
            {group.items.map(item => (
              <div key={item.label} className="flex items-center gap-3">
                <dt className="flex w-20 flex-none gap-1">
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
    </Modal>
  )
}

type Props = {
  /** Called when it closes. */
  onClose: () => void
}
