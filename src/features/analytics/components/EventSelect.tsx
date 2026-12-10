import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { eventLabel, type EventDefinition } from "../api"

/** A picker over the event dictionary, labelled in Vietnamese with the event name beside it. */
export function EventSelect({ catalog, value, onChange, exclude }: {
  catalog: EventDefinition[] | undefined
  value: string
  onChange: (name: string) => void
  exclude?: string
}) {
  return (
    <Select value={value} onValueChange={(name) => onChange(name ?? "")}>
      <SelectTrigger className="w-full"><SelectValue placeholder="Chọn sự kiện" /></SelectTrigger>
      <SelectContent>
        {(catalog ?? []).filter((e) => e.name !== exclude).map((e) => (
          <SelectItem key={e.name} value={e.name}>
            {eventLabel(e.name)} <span className="ml-1 font-mono text-xs text-muted-foreground">{e.name}</span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
