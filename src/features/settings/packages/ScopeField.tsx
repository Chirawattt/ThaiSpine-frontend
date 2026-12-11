import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import type { Scope } from '@/types'
import { Choice } from '../SettingsShell'

export interface ScopeGroup {
  id: string
  name: string
  items: { id: string; name: string }[]
}

const modeLabel: Record<Scope['mode'], string> = { all: 'ทั้งหมด', some: 'เฉพาะที่เลือก', none: 'ใช้ไม่ได้' }

/** เลือกขอบเขต (ทั้งหมด / เฉพาะที่เลือก / ใช้ไม่ได้) — เลือกเฉพาะแล้วขึ้นรายการให้ติ๊กตามกลุ่ม */
export function ScopeField({ label, modes, groups, value, onChange, error }: { label: string; modes: Scope['mode'][]; groups: ScopeGroup[]; value: Scope; onChange: (s: Scope) => void; error?: string }) {
  return (
    <Field data-invalid={!!error}>
      <FieldLabel>{label}</FieldLabel>
      <Choice label={label} value={value.mode} onChange={(mode) => onChange({ ...value, mode })} options={modes.map((m) => ({ value: m, label: modeLabel[m] }))} />
      {value.mode === 'some' && (
        <div className="space-y-2 rounded-lg border border-wood-100 p-3">
          {groups.filter((g) => g.items.length).map((g) => (
            <div key={g.id}>
              <p className="mb-1 text-sm text-ink/70">{g.name}</p>
              <ToggleGroup type="multiple" variant="chip" className="flex-wrap" aria-label={`${label} ${g.name}`} value={value.ids} onValueChange={(ids) => onChange({ ...value, ids: [...value.ids.filter((id) => !g.items.some((i) => i.id === id)), ...ids.filter((id) => g.items.some((i) => i.id === id))] })}>
                {g.items.map((i) => <ToggleGroupItem key={i.id} value={i.id}>{i.name}</ToggleGroupItem>)}
              </ToggleGroup>
            </div>
          ))}
        </div>
      )}
      {error && <FieldError>{error}</FieldError>}
    </Field>
  )
}
