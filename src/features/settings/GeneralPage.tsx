import { useState } from 'react'
import { useStore } from '@/mock/store'
import { Card, Choice, Section, SettingsShell, Tabs } from './SettingsShell'
import { useDraft } from './useDraft'

type Tab = 'payment' | 'display' | 'system'

export function GeneralPage() {
  const { settings, saveSettings } = useStore()
  const d = useDraft(settings, saveSettings)
  const [tab, setTab] = useState<Tab>('payment')
  const set = (patch: Partial<typeof settings>) => d.setDraft((s) => ({ ...s, ...patch }))

  return (
    <SettingsShell title="ทั่วไป" dirty={d.dirty} onSave={d.save} onReset={d.reset}>
      <Tabs value={tab} onChange={setTab} tabs={[{ value: 'payment', label: 'ชำระเงิน' }, { value: 'display', label: 'การแสดงผล' }, { value: 'system', label: 'ระบบ' }]} />
      <Card>
        {tab === 'payment' && (
          <Section title="เวลาชำระเงินเริ่มต้น" hint="ใช้บันทึกเวลาในรายการชำระเงินและรายการเงินสดของแคชเชียร์">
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
          </Section>
        )}
        {tab === 'display' && (
          <>
            <Section title="มุมมองเริ่มต้นของตารางคิว" hint="เลือกว่าเปิดหน้าตารางคิวแล้วเห็นแบบไหนก่อน (สลับได้เองในหน้านั้น)">
              <Choice label="มุมมองตารางคิว" value={d.draft.boardView} onChange={(boardView) => set({ boardView })} options={[{ value: 'staff', label: 'ตามหมอ' }, { value: 'bed', label: 'ตามเตียง' }]} />
            </Section>
            <Section title="บังคับให้ระบุเพศของลูกค้า" hint="เมื่อบังคับ จะบันทึกลูกค้าใหม่หรือแก้ไขลูกค้าไม่ได้ถ้ายังไม่เลือกเพศ">
              <Choice
                label="บังคับระบุเพศ"
                value={d.draft.requireGender ? 'on' : 'off'}
                onChange={(v) => set({ requireGender: v === 'on' })}
                options={[{ value: 'off', label: 'ไม่บังคับ' }, { value: 'on', label: 'บังคับ' }]}
              />
            </Section>
          </>
        )}
        {tab === 'system' && (
          <Section title="เวอร์ชัน">
            <p className="text-sm">ThaiSpine (ต้นแบบหน้าจอ) · ข้อมูลทั้งหมดเป็นข้อมูลตัวอย่างในหน่วยความจำ รีเฟรชแล้วกลับเป็นค่าเริ่มต้น</p>
          </Section>
        )}
      </Card>
    </SettingsShell>
  )
}
