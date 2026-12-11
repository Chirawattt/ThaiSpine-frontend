import { FieldLegend, FieldSet } from '@/components/ui/field'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { baht } from '../../lib/format'
import type { AddonSelection } from '../../lib/addon'
import type { Addon } from '../../types'

export function AddonPicker({ list, value, onChange }: { list: Addon[]; value: AddonSelection; onChange: (v: AddonSelection) => void }) {
  return (
    <>
      {list.map((a) => (
        <FieldSet key={a.id}>
          <FieldLegend variant="label">{a.name} (ไม่บังคับ)</FieldLegend>
          <ToggleGroup type="single" variant="chip" className="flex-wrap" aria-label={a.name} value={value[a.id] ?? ''} onValueChange={(v) => onChange({ ...value, [a.id]: v })}>
            {a.options.map((o) => <ToggleGroupItem key={o.id} value={o.id}>{o.name} +฿{baht(o.price)}</ToggleGroupItem>)}
          </ToggleGroup>
        </FieldSet>
      ))}
    </>
  )
}
