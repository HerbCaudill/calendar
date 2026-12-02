import { EditingContext } from "@/components/EditingContext"
import { useContext } from "react"

/** Get the editing actions the app provides. */
export function useEditing() {
  return useContext(EditingContext)
}
