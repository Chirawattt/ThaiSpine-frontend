# ThaiSpine — Frontend

React + Vite + TypeScript + Tailwind v4 + shadcn/ui · ระบบ POS ร้านนวด (ออกแบบ: [docs/architecture.md](docs/architecture.md), สำรวจระบบเดิม: [docs/thaihandpos-survey.md](docs/thaihandpos-survey.md) · งานที่ยังไม่ได้ทำ: [docs/backlog.md](docs/backlog.md))

```
npm install
npm run dev      # http://localhost:5173
npm run build
```

ตอนนี้ใช้ข้อมูลจำลองใน `src/mock/` (รีเฟรชแล้วรีเซ็ต) — จะเปลี่ยนเป็น API เมื่อทำ `../ThaiSpine-backend`

| หน้า | ไฟล์ |
|---|---|
| ตารางคิว + รายละเอียดออเดอร์ | `src/features/board/` |
| จองคิว | `src/features/booking/BookingModal.tsx` |
| ชำระเงิน | `src/features/payment/PaymentModal.tsx` |
| แคชเชียร์: กะปัจจุบัน (เงินเข้า/ออก), ปิดกะ, ประวัติกะ | `src/features/cashier/` |
| ค่ามือ: ค้างจ่ายรายคน/รายวัน (ประกันมือ), เคลียร์เป็นรอบ, ประวัติการเคลียร์, พิมพ์/คัดลอกใบค่ามือ (ไทย/อังกฤษ) | `src/features/wages/`, `src/lib/wage.ts` |
| ตั้งค่า: ทั่วไป (เวลาชำระ, มุมมองตารางคิว, บังคับเพศ) · ข้อมูลร้าน + เวลาเปิด/ปิด (ยังไม่ผูกกับตารางคิว) · บริการ (3 แท็บ: บริการ [กลุ่ม, ช่วงเวลา × ราคา/ต้นทุน/ค่ามือ, เปิด/ปิด, เรียงลำดับ] · บริการเสริม · สินค้า — บริการเสริมเลือกได้ตอนจองและเพิ่ม/ลบจากใบสั่งก่อนรับเงิน (บวกยอด/ค่ามือ/รายงาน) · สินค้าขายได้จากปุ่ม "ขายสินค้า" ที่ตารางคิว: ตัดสต็อก + เงินสดเข้าลิ้นชัก + นับในรายงาน, ยังไม่มีคืนสินค้า/ยกเลิกบิลขาย) · โปรโมชั่น (ส่วนลด %/฿ + ช่วงวันที่ เลือกใช้ตอนชำระเงิน ทั้งบิลบริการและขายสินค้า) — แคตตาล็อกบริการอยู่ใน store ทุกหน้าอ่านจากที่เดียว | `src/features/settings/` |
| รายงาน: รายรับ/เงินเข้า/ต้นทุน, บริการยอดนิยม, ช่วงเวลา, ช่องทาง, สถิติลูกค้า, ดาวน์โหลด CSV | `src/features/reports/`, `src/lib/report.ts` |
| เข้างาน / ลำดับคิว | `src/features/attendance/AttendancePage.tsx` |
| ประวัติออเดอร์ (เรียง/ซ่อนคอลัมน์ได้) + ดาวน์โหลด Excel (CSV) | `src/features/history/` |
| ลูกค้า: รายชื่อ, สร้าง/แก้ไข, หน้ารายละเอียด (สถิติ, ความต้องการพิเศษ, ประวัติออเดอร์ และแพ็กเกจ) | `src/features/customers/` |

## ธีม (ตรวจกับ UI/UX Pro Max: App shell + Minimalism, density สูง)
สีอยู่ใน `src/index.css` (`@theme`) ใช้ชื่อตามความหมาย ห้ามใส่ hex ตรงในคอมโพเนนต์
| token | ใช้กับ |
|---|---|
| `wood-900` #33241A | แถบเมนูซ้าย |
| `wood-800` #6B4A30 | ปุ่มหลัก, ปุ่มที่เลือกอยู่, เลขคิว |
| `wood-100/200` | การ์ดจองแล้ว, เส้นขอบ |
| `honey-*` | กำลังนวด |
| `danger` | เส้นเวลาตอนนี้, ยกเลิก |
| `leaf-*` | เสร็จสิ้น, ชำระแล้ว |
ปุ่ม/ชิป/ช่องกรอกสูงขั้นต่ำ 40px (ใช้นิ้วบนแท็บเล็ตได้) · ฟอนต์ Anuphan

## shadcn/ui
คอมโพเนนต์อยู่ใน `src/components/ui/` (เพิ่มด้วย `npx shadcn@latest add <ชื่อ>`) ตัวแปรของ shadcn (`--primary`, `--border`, `--ring` …) ใน `:root` ของ `src/index.css` ผูกกับสีไม้ข้างบนแล้ว
`Modal` → Dialog · รายละเอียดออเดอร์ → Sheet · ฟอร์มใช้ `Field` + `Input` / `Select` (ไม่ระบุ = ค่า `none`) · ชิปเลือกใช้ `ToggleGroup variant="chip"` · ขนาดปุ่ม/ช่องกรอกปรับเป็น 40px ใน `ui/` แล้ว · แจ้งเตือน → Sonner (`toast()`) · ปฏิทิน → Popover + Calendar (ปี พ.ศ.)
