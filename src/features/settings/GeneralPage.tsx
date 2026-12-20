import type { ReactNode } from 'react'
import { Info, Monitor, Wallet } from 'lucide-react'
import { useStore } from '@/mock/store'
import { Choice, Group, SettingsShell } from './SettingsShell'
import { useDraft } from './useDraft'

export function GeneralPage() {
  const { settings, saveSettings } = useStore()
  const d = useDraft(settings, saveSettings)
  const set = (patch: Partial<typeof settings>) => d.setDraft((s) => ({ ...s, ...patch }))

  return (
    <SettingsShell title="ทั่วไป" dirty={d.dirty} onSave={d.save} onReset={d.reset}>
      <div className="grid gap-4 xl:grid-cols-2">
        <Group title="ชำระเงิน" icon={Wallet}>
          <Item title="เวลาชำระเงินเริ่มต้น" hint="ใช้บันทึกเวลาในรายการชำระเงินและรายการเงินสดของแคชเชียร์">
            <Choice
              label="เวลาชำระเงิน"
              value={d.draft.paymentTime}
              onChange={(paymentTime) => set({ paymentTime })}
              options={[{ value: 'actual', label: 'ตามเวลาที่ชำระจริง' }, { value: 'booking', label: 'ปรับตามเวลาจองอัตโนมัติ' }]}
            />
            <p className="text-sm text-ink/70">
              {d.draft.paymentTime === 'actual'
                ? 'บันทึกเวลาที่กดชำระจริงเสมอ'
                : 'ชำระก่อนเวลาจองใช้เวลาจริง ถ้าชำระหลังเวลาจองแล้วจะบันทึกเป็นเวลาเริ่มบริการแทน'}
            </p>
          </Item>
        </Group>

        <Group title="การแสดงผล" icon={Monitor}>
          <Item title="มุมมองเริ่มต้นของตารางคิว" hint="เลือกว่าเปิดหน้าตารางคิวแล้วเห็นแบบไหนก่อน (สลับได้เองในหน้านั้น)">
            <Choice label="มุมมองตารางคิว" value={d.draft.boardView} onChange={(boardView) => set({ boardView })} options={[{ value: 'staff', label: 'ตามหมอ' }, { value: 'bed', label: 'ตามเตียง' }]} />
          </Item>
          <Item title="บังคับให้ระบุเพศของลูกค้า" hint="เมื่อบังคับ จะบันทึกลูกค้าใหม่หรือแก้ไขลูกค้าไม่ได้ถ้ายังไม่เลือกเพศ">
            <Choice
              label="บังคับระบุเพศ"
              value={d.draft.requireGender ? 'on' : 'off'}
              onChange={(v) => set({ requireGender: v === 'on' })}
              options={[{ value: 'off', label: 'ไม่บังคับ' }, { value: 'on', label: 'บังคับ' }]}
            />
          </Item>
        </Group>

        <Group title="ระบบ" icon={Info} className="xl:col-span-2">
          <Item title="เวอร์ชัน" hint="ThaiSpine (ต้นแบบหน้าจอ) · ข้อมูลทั้งหมดเป็นข้อมูลตัวอย่างในหน่วยความจำ รีเฟรชแล้วกลับเป็นค่าเริ่มต้น" />
        </Group>
      </div>
    </SettingsShell>
  )
}

function Item({ title, hint, children }: { title: string; hint: string; children?: ReactNode }) {
  return (
    <div className="space-y-2.5 py-4">
      <div>
        <h3 className="font-medium">{title}</h3>
        <p className="text-sm text-ink/70">{hint}</p>
      </div>
      {children}
    </div>
  )
}
