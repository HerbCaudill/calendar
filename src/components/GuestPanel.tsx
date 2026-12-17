import type { Attendee, Contact } from "@/data/types"
import { useGuestSuggestions, type GuestLookup } from "@/hooks/useGuestSuggestions"
import { Combobox } from "@base-ui/react/combobox"
import { IconCheck, IconClock, IconMinus, IconQuestionMark, IconX } from "@tabler/icons-react"
import { useId, useRef, useState } from "react"
import { eventFieldClass } from "./constants"
import { useHoldUpdates } from "./useHoldUpdates"

/** Select guests by name or address and show their replies in the event editor. */
export function GuestPanel(
  /** Component props. */
  { attendees, store, onChange }: Props,
) {
  const [input, setInput] = useState("")
  const panel = useRef<HTMLElement>(null)
  const inputId = useId()
  const query = input.trim()
  // A half-typed guest is not worth a prompt when closing the tab, but an update must not erase it.
  useHoldUpdates(query !== "", "Finish adding the guest, then try again.")
  const { suggestions, pending, notice, prepare } = useGuestSuggestions(store, query, attendees)

  /** Add a new guest to the draft and clear the search. */
  const add = (contact: Contact | null) => {
    if (!contact) return
    onChange([
      ...attendees,
      { name: contact.name ?? contact.email, email: contact.email, response: "needsAction" },
    ])
    setInput("")
  }

  return (
    <section
      ref={panel}
      aria-label="Guests"
      className="min-w-0 border-t border-stone-200 pt-4 sm:border-t-0 sm:border-l sm:pt-0 sm:pl-5"
    >
      <Combobox.Root<Contact>
        items={suggestions}
        filter={null}
        value={null}
        onValueChange={add}
        inputValue={input}
        onInputValueChange={(value, details) => {
          if (details.reason === "input-change") setInput(value)
        }}
        itemToStringLabel={item => item.name ?? item.email}
        autoHighlight
      >
        <label htmlFor={inputId} className="mb-1 block text-xs font-semibold text-stone-500">
          Add guests
        </label>
        <Combobox.Input
          id={inputId}
          placeholder="Name or email"
          maxLength={320}
          onFocus={prepare}
          onKeyDown={event => {
            if (event.key === "Enter" && query && !suggestions.length) event.preventDefault()
          }}
          className={eventFieldClass}
        />
        <Combobox.Portal container={panel}>
          <Combobox.Positioner
            sideOffset={4}
            positionMethod="fixed"
            className="z-10 w-[var(--anchor-width)]"
          >
            <Combobox.Popup className="max-h-[min(16rem,var(--available-height))] overflow-auto rounded-md border border-stone-200 bg-white py-1 shadow-lg">
              <Combobox.List aria-label="Guest suggestions">
                {(contact: Contact) => (
                  <Combobox.Item
                    key={contact.email}
                    value={contact}
                    className="cursor-default px-2 py-1.5 text-[13px] data-highlighted:bg-stone-100"
                  >
                    <span className="block truncate">{contact.name ?? contact.email}</span>
                    {contact.name && (
                      <span className="block truncate text-xs text-stone-500">{contact.email}</span>
                    )}
                  </Combobox.Item>
                )}
              </Combobox.List>
              <Combobox.Status className="px-2 py-1.5 text-xs text-stone-500 empty:hidden">
                {pending ? "Searching Google Contacts…" : notice}
              </Combobox.Status>
              <Combobox.Empty className="px-2 py-1.5 text-xs text-stone-500 empty:hidden">
                {!pending && !notice && (query ? "No guests found" : "Type a name or email")}
              </Combobox.Empty>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>

      {attendees.length > 0 && (
        <ul aria-label="Guests and RSVP status" className="mt-3 divide-y divide-stone-100">
          {attendees.map((attendee, index) => {
            const { name, email, organizer, response, self } = attendee
            const [StatusIcon, status, color] = RSVP[response]
            return (
              <li key={email ?? `${name}-${index}`} className="flex items-center gap-2 py-1.5">
                <StatusIcon size={16} aria-hidden className={color} />
                <div className="min-w-0 flex-1">
                  <span className="block truncate text-[13px]" title={email}>
                    {name}
                  </span>
                  <span className="block text-xs text-stone-500">
                    {organizer ? `Organizer · ${status}` : status}
                  </span>
                </div>
                {email && !organizer && !self && (
                  <button
                    type="button"
                    aria-label={`Remove ${name}`}
                    onClick={() => onChange(attendees.filter(guest => guest !== attendee))}
                    className="flex size-8 shrink-0 items-center justify-center rounded-md text-stone-500 hover:bg-stone-100 hover:text-stone-900"
                  >
                    <IconX size={15} aria-hidden />
                  </button>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

const RSVP = {
  accepted: [IconCheck, "Yes", "shrink-0 text-emerald-700"],
  declined: [IconMinus, "No", "shrink-0 text-red-700"],
  tentative: [IconQuestionMark, "Maybe", "shrink-0 text-amber-700"],
  needsAction: [IconClock, "Waiting", "shrink-0 text-stone-500"],
} as const

type Props = {
  /** Draft guest list. */
  attendees: Attendee[]
  /** Data source for guest searches. */
  store: GuestLookup
  /** Apply a guest list change to the editor draft. */
  onChange: (attendees: Attendee[]) => void
}
