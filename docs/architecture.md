# ร่างสถาปัตยกรรม — ระบบ POS ร้านนวด (React + Go)

> ร่างที่ 1 — 07/12/2026 · อ้างอิงผลสำรวจ ThaiHand POS ใน `thaihandpos-survey.md` (รอบ 1–10)
> เป้าหมาย: ได้ความสามารถครบเท่าต้นแบบ แต่แก้จุดที่ต้นแบบสับสน (สถานะ, ป้าย, การลบ, เวลาชำระ, สิทธิ์)

---

## 1. สมมติฐานที่ใช้ร่าง (แก้ได้ — ดูข้อ 12)

| เรื่อง | สมมติฐาน |
|---|---|
| ผู้ใช้งาน | **ร้านเดียว (ยืนยัน 08/12)** — ยังคงใส่ `store_id` ทุกตาราง (ต้นทุนแทบศูนย์) เผื่อขยายสาขาทีหลังโดยไม่ต้องย้ายข้อมูล; ไม่ทำ UI สลับร้าน/รายงานรวมสาขา |
| อุปกรณ์ | Desktop/แท็บเล็ตหน้าร้าน (เบราว์เซอร์), เครื่องพิมพ์ใบเสร็จ 80 มม. ผ่าน print ของเบราว์เซอร์ |
| ภาษา | UI ไทย/อังกฤษ (i18n), ใบเสร็จ/ใบค่ามือ TH/EN |
| เวลา | โซนเวลาร้าน `Asia/Bangkok`, เก็บเป็น `timestamptz` + คอลัมน์ `business_date` สำหรับ query ตามวัน |
| เงิน | จำนวนเต็มหน่วย **สตางค์** (`BIGINT` / `int64`) ไม่ใช้ float |
| ภาษี | VAT 7% แบบรวมใน (inclusive) เปิด/ปิดได้ต่อร้าน |
| เชื่อมภายนอก | ยังไม่เชื่อม Payment Gateway / เอเจนซี่ (เก็บแค่ช่องทาง + ราคาเอเจนซี่ + รหัสอ้างอิง) |
| Online booking | ยังไม่ทำ (โครง API รองรับไว้) |

---

## 2. ภาพรวมระบบ

```
┌──────────────────────── Browser (หน้าร้าน) ────────────────────────┐
│ React SPA (Vite + TS)                                               │
│  ├─ TanStack Query (cache/fetch)   ├─ SSE client (อัปเดตสด)         │
│  ├─ หน้าจอ: ตารางคิว, จอง, ชำระเงิน, แคชเชียร์, เข้างาน, ค่ามือ ... │
│  └─ หน้าพิมพ์ (ใบเสร็จ/ใบงาน/ใบค่ามือ) ใช้ CSS @page               │
└───────────────┬───────────────────────────────▲─────────────────────┘
                │ HTTPS JSON (REST /api/v1)     │ SSE /api/v1/events
┌───────────────▼───────────────────────────────┴─────────────────────┐
│ Go API — modular monolith (binary เดียว)                             │
│  chi router → middleware (auth, store scope, role, audit, logging)  │
│  modules: identity · store · catalog · resource · staff · customer  │
│           booking/order · payment · wallet(แพ็กเกจ/วอเชอร์)          │
│           promotion · cashier · wage · report · audit · export      │
└───────┬──────────────────────────────┬──────────────────────────────┘
        │ pgx + sqlc                   │ S3-compatible
┌───────▼────────┐             ┌───────▼────────────┐
│ PostgreSQL 16  │             │ Object storage      │
│ (+ btree_gist) │             │ รูปหมอ/สินค้า/สลิป  │
│ LISTEN/NOTIFY  │             └────────────────────┘
└────────────────┘
```

**ทำไมเป็น modular monolith:** ทีมเล็ก, transaction ข้ามโมดูลบ่อย (ชำระเงิน → ตัดแพ็กเกจ → เงินเข้าแคชเชียร์ → ค่ามือ ต้องสำเร็จพร้อมกันใน DB transaction เดียว) — แยกเป็น microservice จะยากโดยไม่ได้อะไร
**ไม่ใช้ Redis ตอนแรก:** realtime ใช้ SSE + Postgres `LISTEN/NOTIFY` (รองรับหลาย instance ได้), cache ไม่จำเป็นที่ขนาดร้านเดียว

---

## 3. Backend (Go)

### 3.1 ไลบรารี
| งาน | เลือก | เหตุผล |
|---|---|---|
| HTTP router | `go-chi/chi/v5` | เบา ใช้ `net/http` มาตรฐาน |
| DB driver | `jackc/pgx/v5` | เร็ว รองรับ type ของ Postgres ครบ |
| Query | `sqlc` | เขียน SQL ตรง ๆ ได้ type-safe Go — รายงานเยอะเหมาะกับ SQL มากกว่า ORM |
| Migration | `pressly/goose` | ไฟล์ SQL ล้วน |
| Auth | `golang-jwt/jwt/v5` + `x/crypto/bcrypt` (รหัสผ่าน/PIN) | |
| Validate | `go-playground/validator/v10` | |
| Excel export | `xuri/excelize/v2` | export ฝั่ง server (ต้นแบบทำฝั่ง client → ไฟล์ใหญ่ช้า/บาง browser ไม่เซฟ) |
| Log | `log/slog` (stdlib) | |
| Test | `testing` + `testcontainers-go` (Postgres จริง) | |

### 3.2 โครงโฟลเดอร์
```
backend/
  cmd/api/main.go                 # wiring, config, start server
  internal/
    platform/                     # ของกลาง ไม่มี business logic
      config/ db/ (pgx pool, tx helper) httpx/ (error, json, paging)
      auth/ (jwt, middleware, role guard) sse/ (hub + LISTEN/NOTIFY)
      clock/ money/ (สตางค์, VAT) codegen/ (เลขรัน)
    identity/    # users, store_members, login, PIN, invite
    store/       # stores, settings, เวลาเปิดปิด, master data (สัญชาติ/อาชีพ/เหตุผล/ช่องทาง)
    catalog/     # กลุ่มบริการ, บริการ, ช่วงเวลา-ราคา, บริการเสริม, สินค้า, สต๊อก
    resource/    # ชั้น/ห้อง/เตียง, resource blocks
    staff/       # หมอ, ประเภทหมอ, ทักษะ, ตารางลงงาน, เข้างาน, คิว, อัตราค่ามือ
    customer/    # ลูกค้า, ความต้องการพิเศษ, สถิติ
    booking/     # order, guest, item, assignment, state machine, conflict check
    payment/     # payments, receipts, refund
    wallet/      # แผนแพ็กเกจ/วอเชอร์, แพ็กเกจของลูกค้า, ledger, โค้ดวอเชอร์
    promotion/
    cashier/     # กะ, รายการเงินสด, หมวดหมู่
    wage/        # ค่ามือรายวัน, ปรับพิเศษ, รอบเคลียร์
    report/      # dashboard queries, export workbook
    audit/
  db/
    migrations/  # goose *.sql
    queries/     # sqlc *.sql แยกตามโมดูล
  sqlc.yaml
```
แต่ละโมดูล: `handler.go` (HTTP) → `service.go` (กติกาธุรกิจ, เปิด tx) → `store.go` (เรียก sqlc) — โมดูลอื่นเรียกกันผ่าน service interface เท่านั้น ไม่ข้ามไปเรียก query ของกันตรง ๆ

### 3.3 กติกาข้ามโมดูลที่ต้องอยู่ใน transaction เดียว
| เหตุการณ์ | สิ่งที่เกิดพร้อมกัน |
|---|---|
| ชำระเงิน (`POST /orders/{id}/payments`) | สร้าง payment → ถ้าเงินสด: `cash_entries` เข้ากะที่เปิด → ถ้ามีทิป: `cash_entries` ทิปออกจากลิ้นชัก → ถ้าแพ็กเกจ/วอเชอร์: เขียน `wallet_ledger` / ใช้โค้ด → อัปเดต `payment_status` → ถ้าครบ: ออกเลขใบเสร็จ → snapshot ค่ามือใน assignment → ถ้าเป็นการซื้อแพ็กเกจ: สร้าง `customer_packages` |
| ยกเลิกออเดอร์ | เปลี่ยนสถานะ + เหตุผล → คืนเงิน (ถ้าจ่ายแล้ว) เป็น payment ติดลบ / cash_entry ออก → คืนยอดแพ็กเกจ (ledger +) → ปล่อยหมอ/เตียง |
| เริ่มงานหมอ | attendance → ต่อท้ายคิว → แจ้ง SSE |
| เคลียร์ค่ามือ | ล็อก `wage_days` ถึงวันที่เลือก → สร้าง `wage_clear_batches` (ยกเลิกรอบได้) |

### 3.4 การกันจองชนกัน (หมอ/เตียง)
ใช้ **exclusion constraint** ของ Postgres แทนการเช็กในโค้ดอย่างเดียว:
```sql
CREATE EXTENSION IF NOT EXISTS btree_gist;
ALTER TABLE item_assignments ADD CONSTRAINT no_staff_overlap
  EXCLUDE USING gist (staff_id WITH =, during WITH &&) WHERE (active AND staff_id IS NOT NULL);
ALTER TABLE item_assignments ADD CONSTRAINT no_bed_overlap
  EXCLUDE USING gist (bed_id WITH =, during WITH &&) WHERE (active AND bed_id IS NOT NULL);
```
`during = tstzrange(start - prep_before, end + prep_after)` → เวลาเตรียมห้องถูกนับรวม (แถบเทาข้างการ์ดในต้นแบบ) · ชนกันแล้ว DB ปฏิเสธ → API ตอบ `409 CONFLICT` พร้อมบอกว่าชนกับออเดอร์ไหน

### 3.5 Realtime
- `GET /api/v1/events` (SSE) ต่อร้าน — event: `order.changed`, `attendance.changed`, `queue.changed`, `cashier.changed`
- service ทำงานเสร็จ → `pg_notify('store_<id>', payload)` หลัง commit → hub ทุก instance ส่งต่อให้ client → client สั่ง `invalidateQueries` ของ key ที่เกี่ยว (payload ส่งแค่ id ไม่ส่งข้อมูลเต็ม)

### 3.6 Auth & สิทธิ์
- `users` เป็นบัญชีกลาง (1 คนอยู่ได้หลายร้าน — แบบ "ชวนผู้มีสิทธิ์" ของต้นแบบ), `store_members` เก็บ role + PIN ต่อร้าน
- Login → access token (JWT 15 นาที) + refresh token (httpOnly cookie, เก็บ hash ใน DB, เพิกถอนได้)
- **PIN**: สลับผู้ใช้บนเครื่องหน้าร้านโดยไม่ต้อง logout — `POST /auth/pin` คืน token ของคนนั้น (ทุกการกระทำจึงมี "ใครทำ" ที่ถูกต้องสำหรับ audit)
- สิทธิ์เป็น **permission แบบละเอียดผูกกับ role** (ต้นแบบมีแค่ 3 ข้อแต่มีกฎซ่อน เช่น ผู้จัดการแก้รายการแคชเชียร์ไม่ได้) — เก็บเป็นค่าคงที่ในโค้ด:

| permission | owner | manager | staff |
|---|---|---|---|
| booking.create / edit / cancel | ✔ | ✔ | ✔ |
| payment.take | ✔ | ✔ | ✔ |
| payment.edit_price / edit_commission | ✔ | ✔ | ✗ |
| cashier.open_close / in_out | ✔ | ✔ | ✔ |
| cashier.edit_entry | ✔ | ✗ | ✗ |
| wage.view / clear | ✔ | ✔ / ✗ | ✗ |
| report.view | ✔ | ✔ | ✗ |
| settings.edit | ✔ | ✔ | ✗ |
| members.manage | ✔ | ✗ | ✗ |
> ตารางนี้เป็นค่าเริ่มต้นที่เสนอ — ต้องยืนยัน (ข้อ 12)

### 3.7 รหัสต่าง ๆ (ต้นแบบมี 2 ชุดซ้อนกัน — เราใช้ชุดเดียว)
| รหัส | รูปแบบ | วิธีสร้าง |
|---|---|---|
| id ภายใน | `BIGINT` identity | DB |
| เลขออเดอร์ (คนใช้) | `YYMMDD-NNN` เช่น `261207-014` | ตาราง `counters` ต่อร้านต่อวัน (`SELECT … FOR UPDATE`) — สร้าง **ตอนบันทึก** ไม่จองล่วงหน้าแบบต้นแบบ |
| เลขใบเสร็จ | `R<YY><NNNNNNN>` เรียงต่อเนื่องไม่ข้าม (ข้อกำหนดใบกำกับภาษี) | counter ต่อร้านต่อปี ออกเมื่อชำระครบ; ยกเลิก = void ไม่ลบ |
| รหัสสมาชิก | `<storeCode>-<YYYY><NNNN>` | counter ต่อร้านต่อปี |
| รหัสกะแคชเชียร์ | `YYYYMMDD-n` | counter ต่อร้านต่อวัน |

### 3.8 API (REST, `/api/v1`, store มาจาก token)
```
POST   /auth/login | /auth/refresh | /auth/pin | /auth/logout
GET    /me

# master / settings
GET|PUT /settings              GET|PUT /store-hours
CRUD   /service-groups /services /services/{id}/variants /addons /products
CRUD   /zones /rooms /beds     CRUD /staff-types /staff /commission-rules
CRUD   /nationalities /occupations /reasons /booking-channels /payment-methods
CRUD   /promotions /package-plans /voucher-campaigns
CRUD   /members  POST /members/invite

# หน้าร้าน
GET    /board?date=             # ตารางคิว: หมอ+เตียง+assignment ของวัน (endpoint เดียวพอให้วาดหน้าแรก)
GET    /availability?start=&service_variant_id=   # หมอ/เตียงว่าง + หมอแนะนำตามคิว
CRUD   /orders                  GET /orders?from=&to=&status=&pay_status=&q=   (หน้าประวัติ)
POST   /orders/{id}/start | /complete | /cancel | /reorder
POST   /orders/{id}/payments    POST /payments/{id}/refund
GET    /orders/{id}/print/{invoice|receipt|worksheet}?lang=
POST   /rejections

GET    /attendance?date=        POST /attendance/{staffId}/start|end   PUT /attendance/queue (ลำดับใหม่)
GET|PUT /schedules?from=&to=

GET    /customers?q=&filters    CRUD /customers   GET /customers/{id}/summary
GET    /customers/{id}/packages | /vouchers | /orders
POST   /customer-packages/{id}/adjust            # แก้ยอด/อายุ + บันทึก ledger

GET    /cashier/current  POST /cashier/open | /close | /entries   PUT /cashier/entries/{id}
GET    /cashier/shifts?from=&to=

GET    /wages/outstanding?until=   GET /wages/history?from=&to=
POST   /wages/adjustments          POST /wages/clear   POST /wages/clear/{batchId}/void

GET    /reports/dashboard?from=&to=   GET /exports/{report|orders|cashier|customers}.xlsx?...
GET    /events   (SSE)
```
รูปแบบ error เดียวกันทุก endpoint: `{ "error": { "code": "BED_CONFLICT", "message": "...", "details": {...} } }` · ใช้ `If-Match`/`version` กันสองเครื่องแก้ออเดอร์เดียวกันทับกัน

---

## 4. Frontend (React)

### 4.1 ไลบรารี
| งาน | เลือก |
|---|---|
| Build | Vite + TypeScript |
| Routing | React Router |
| ข้อมูลจาก server | TanStack Query (ไม่ใช้ Redux — state ส่วนใหญ่อยู่ฝั่ง server) |
| State ฝั่ง client | Zustand เฉพาะ session/ผู้ใช้ปัจจุบัน/ตะกร้าจองที่ยังไม่บันทึก |
| ฟอร์ม | react-hook-form + zod |
| UI | Tailwind + shadcn/ui, TanStack Table (ตารางประวัติ/ลูกค้า: คอลัมน์ซ่อน/เรียง/virtual scroll) |
| Drag & drop | dnd-kit (ตารางคิว, ลำดับคิวหมอ, เรียงกลุ่มบริการ) |
| วันที่ | date-fns + react-day-picker |
| i18n | i18next (`th`, `en`) |
| กราฟรายงาน | Recharts |
| Type API | สร้างจาก OpenAPI ของ backend (`oapi-codegen` ฝั่ง Go, `openapi-typescript` ฝั่ง React) → type ตรงกันสองฝั่ง |

### 4.2 โครงโฟลเดอร์
```
frontend/src/
  app/          # router, providers, layout (sidebar, header, store switcher)
  api/          # client (fetch + token refresh), generated types, query keys, sse
  features/
    board/        # ตารางคิว (มุมมองหมอ/เตียง), การ์ด, drawer รายละเอียด
    booking/      # modal จองเลย, หน้าจอง 3 ขั้น (บริการ→หมอ→เตียง)
    payment/      # หน้าชำระเงิน, keypad, แบ่งจ่าย
    history/ cashier/ attendance/ wage/ report/ customer/ settings/
    print/        # หน้าพิมพ์ ใบเสร็จ/ใบแจ้งหนี้/ใบงาน/ใบค่ามือ
  components/   # ปุ่ม/badge สถานะ/ช่องเงิน/ช่องเบอร์ ที่ใช้ร่วม
  lib/          # money (สตางค์↔บาท), date, permissions
  i18n/th.json en.json
```

### 4.3 หน้าจอหลัก ↔ ข้อมูล
| หน้า | endpoint หลัก | หมายเหตุ |
|---|---|---|
| ตารางคิว `/` | `GET /board?date=` + SSE | grid เวลา 30 นาที (CSS grid ทำเอง), ลากย้าย = `PATCH /orders/{id}` แล้วรอ 409 |
| จอง | `/availability`, `POST /orders` | เลือกบริการแล้วเติมหมอตามคิวให้อัตโนมัติ ให้แก้ได้ |
| ชำระเงิน | `POST /orders/{id}/payments` | หลายช่องทาง/แบ่งจ่าย, เงินทอน, ทิป, ส่วนลด, ตัดแพ็กเกจ/วอเชอร์ |
| แคชเชียร์ | `/cashier/*` | modal เปิด/ปิดกะเป็น component เดียวกัน (นับเงิน → ส่วนต่าง → ยืนยัน 2 ชั้น) |
| เข้างาน | `/attendance`, `/schedules` | 3 คอลัมน์ วันนี้+2 วัน, ลากเรียงคิว, ปุ่มเริ่ม/เลิกงานชัด + confirm |
| ค่ามือ | `/wages/*` | 3 คอลัมน์ + พิมพ์/คัดลอกข้อความ |
| รายงาน | `/reports/dashboard` | การ์ด + กราฟ + export ฝั่ง server |

### 4.4 การพิมพ์
หน้า `/print/...` แยก layout ไม่มี sidebar, `@page { size: 80mm auto }` สำหรับใบเสร็จ, A4 สำหรับใบค่ามือ — เปิดใน iframe/แท็บใหม่แล้ว `window.print()` (ไม่บล็อกหน้าหลัก)

---

## 5. โมเดลข้อมูล (PostgreSQL)

แบบแผนร่วม: ทุกตารางธุรกิจมี `id BIGINT GENERATED ALWAYS AS IDENTITY`, `store_id`, `created_at/by`, `updated_at/by`; master data ใช้ `status` (`active`/`inactive`) + `archived_at` (**ไม่ลบจริง** เมื่อมีการอ้างอิง — แก้ปัญหาต้นแบบที่บางอย่างลบได้ บางอย่างลบไม่ได้ และบริการที่ปิดหายจากหน้าจอ) · เงิน = `BIGINT` สตางค์ · ข้อความชื่อที่ต้องแปล = `jsonb {"th":..,"en":..}`

### 5.1 แผนภาพความสัมพันธ์ (ย่อ)
```
organizations 1─N stores 1─N (ทุกอย่างด้านล่าง)
users N─N stores  (store_members: role, pin)

zones 1─N rooms 1─N beds
service_groups 1─N services 1─N service_variants 1─N service_agency_prices
services N─N beds (service_beds)          services N─N staff (staff_skills)
service_groups N─N addons ; addons 1─N addon_options
product_groups 1─N products 1─N stock_movements

staff_types 1─N staff 1─N staff_schedules / attendance
commission_rules → service_variants (+ staff_type | staff)

customers 1─N customer_packages 1─N wallet_ledger
voucher_campaigns 1─N vouchers

orders 1─N order_guests 1─N order_items 1─N item_assignments (staff, bed, ช่วงเวลา)
orders 1─N payments ; orders 1─N receipts
cashier_shifts 1─N cash_entries (← payments เงินสด)
wage_days N─1 wage_clear_batches ; wage_adjustments
audit_log (ทุก entity)
```

### 5.2 ร้าน ผู้ใช้ สิทธิ์
```sql
organizations(id, name)
stores(id, org_id, code TEXT UNIQUE,            -- 2727
       name, branch_name, email, phone, facebook, line_id, address,
       lat, lng, logo_url, timezone DEFAULT 'Asia/Bangkok',
       settings JSONB NOT NULL)                 -- ดู 5.2.1
store_hours(store_id, weekday SMALLINT, is_open BOOL, open_time TIME, close_time TIME,
            PRIMARY KEY(store_id, weekday))
users(id, username UNIQUE, email UNIQUE, phone UNIQUE, password_hash, first_name, last_name,
      avatar_url, status)
store_members(store_id, user_id, role TEXT CHECK (role IN ('owner','manager','staff')),
              pin_hash, status, PRIMARY KEY(store_id, user_id))
refresh_tokens(id, user_id, token_hash, expires_at, revoked_at)
counters(store_id, key TEXT, value BIGINT, PRIMARY KEY(store_id, key))  -- key เช่น 'order:261207'
```
#### 5.2.1 `stores.settings` (JSONB ตรวจด้วย struct ใน Go)
`payment_time_mode` (actual|booking) · `service_charge_pct` · `vat_mode` (inclusive|exclusive|none) · `board_default_view` (staff|bed) · `board_show` {rounds,hours,requests} · `card_color_by` (status|service) · `require_customer_gender` · `show_custom_id` · `receipt` {type, lang, group_by, show_* …}
> ตัดออกตามที่ตกลง: `queue_mode` (คิว = ลำดับเข้างานอย่างเดียว), `wage_guarantee_rule` (ได้เต็มวันเสมอ), `tip_from_cashier` (จ่ายจากลิ้นชักเสมอ)

### 5.3 Master data
```sql
nationalities(id, store_id, name JSONB, status, sort)
occupations(id, store_id, name JSONB, status, sort)
reasons(id, store_id, kind TEXT CHECK (kind IN ('cancel','reject')), text, status)
booking_channels(id, store_id, kind TEXT CHECK (kind IN ('booking','agency','walkin')),
                 name, require_ref BOOL, status, sort)
payment_methods(id, store_id,
                kind TEXT CHECK (kind IN ('cash','card','transfer','ewallet','agency')),
                name, bank_code, account_name, account_no, promptpay, fee_pct NUMERIC(5,2),
                icon_url, status, sort)
cash_categories(id, store_id, direction TEXT CHECK (direction IN ('in','out')), name,
                is_system BOOL, status)
```

### 5.4 ห้อง/เตียง
```sql
zones(id, store_id, name, sort)                            -- ชั้น
rooms(id, store_id, zone_id, name, short_code, status, sort)
beds(id, store_id, room_id, name, short_code, kind TEXT ('bed','chair'), status, sort)
resource_blocks(id, store_id, bed_id NULL, staff_id NULL, during TSTZRANGE, reason)
```

### 5.5 บริการ สินค้า
```sql
service_groups(id, store_id, name JSONB, sort, status)
services(id, store_id, group_id, name JSONB, description JSONB, caution JSONB, image_url, color,
         kind TEXT CHECK (kind IN ('single','combo','four_hands')),
         pax SMALLINT CHECK (pax IN (1,2)),
         all_staff BOOL,                        -- false = เฉพาะหมอใน staff_skills
         allow_price_edit BOOL, prep_before_min INT, prep_after_min INT,
         status, sort)
service_variants(id, service_id, duration_min INT, price BIGINT, cost BIGINT, status, sort,
                 UNIQUE(service_id, duration_min))
service_agency_prices(variant_id, channel_id, price BIGINT, PRIMARY KEY(variant_id, channel_id))
service_beds(service_id, bed_id, PRIMARY KEY(service_id, bed_id))
addons(id, store_id, name JSONB, status)
addon_options(id, addon_id, name, price BIGINT, commission BIGINT)
service_group_addons(group_id, addon_id)

product_groups(id, store_id, name, sort)
products(id, store_id, group_id, name, barcode, image_url, price BIGINT, cost BIGINT,
         track_stock BOOL, stock_qty INT, status)           -- stock_qty = cache
stock_movements(id, store_id, product_id,
                kind TEXT CHECK (kind IN ('sale','restock','adjust','withdraw','return')),
                qty INT,              -- + เข้า / − ออก
                order_item_id NULL, note, created_by, created_at)
```

### 5.6 หมอ เข้างาน คิว ค่ามือ
```sql
staff_types(id, store_id, name, request_fee BIGINT, daily_guarantee BIGINT, sort)
staff(id, store_id, type_id, nickname, first_name, last_name, phone, email, gender,
      avatar_url, work_days SMALLINT,          -- bitmask จ=1 … อา=64
      request_fee_override BIGINT NULL, guarantee_override BIGINT NULL,
      status, archived_at, sort)               -- ลบ = archived (ค่ามือค้างยังเคลียร์ได้)
staff_skills(staff_id, service_id, PRIMARY KEY(staff_id, service_id))
commission_rules(id, store_id, variant_id,
                 scope TEXT CHECK (scope IN ('all','staff_type','staff')),
                 staff_type_id NULL, staff_id NULL,
                 mode TEXT CHECK (mode IN ('amount','pct_price','pct_net')),
                 value BIGINT)                 -- สตางค์ หรือ basis point (1% = 100)
-- ลำดับเลือกกฎ: staff > staff_type > all

staff_schedules(store_id, business_date DATE, staff_id, sort INT,
                PRIMARY KEY(store_id, business_date, staff_id))   -- ลงงานล่วงหน้า
attendance(id, store_id, business_date, staff_id,
           status TEXT CHECK (status IN ('working','off')),
           queue_pos INT NULL, started_at, ended_at,
           UNIQUE(store_id, business_date, staff_id))
attendance_events(id, attendance_id, action ('start','end','reorder'), actor, at)  -- audit
```
**คิว (ตกลงแล้ว):** ลำดับ = ลำดับการกดเริ่มงาน — เริ่มงาน → `queue_pos = max+1` · คนจัดคิวลากเรียงเองได้ → อัปเดตทั้งชุดใน tx · ระบบ**ไม่**หมุนคิวอัตโนมัติเมื่อหมอรับงาน (หมอแนะนำตอนจอง = คนแรกในคิวที่ว่างช่วงนั้น) · เลิกงาน → `queue_pos = NULL`
**ประกันมือ (ตกลงแล้ว):** มีแถว `attendance` ของวันนั้น = ได้ประกันมือเต็มวัน · กดเริ่มงานผิด → owner/manager กด "ยกเลิกการเข้างาน" (ลบแถว + ลง `attendance_events`) ได้เฉพาะเมื่อยังไม่มีงานและค่ามือวันนั้นยังไม่ถูกเคลียร์

### 5.7 ลูกค้า
```sql
customers(id, store_id, member_code UNIQUE, custom_id, nickname, first_name, last_name,
          phone, email, birthday DATE, gender, age_range, nationality_id, occupation_id,
          tax_id, address, line_id,
          first_visit_at, last_visit_at, visit_count INT, total_spent BIGINT,   -- cache
          status, archived_at,
          UNIQUE(store_id, phone))             -- กันลูกค้าซ้ำ (ต้นแบบไม่กัน)
customer_notes(id, customer_id, kind ('special_need'), text, order_id NULL, created_at, created_by)
```
หมอประจำ/บริการประจำ = query จาก `item_assignments` (ไม่ต้องเก็บ)

### 5.8 ออเดอร์ (หัวใจของระบบ)
```sql
orders(id, store_id, order_no TEXT,            -- 261207-014
       kind TEXT CHECK (kind IN ('service','product','package','voucher')),
       channel_id, agency_ref,
       booker_customer_id NULL,                -- ผู้จอง
       booked_start TIMESTAMPTZ NULL, business_date DATE,
       status TEXT,                            -- ดู state machine 6.1
       payment_status TEXT CHECK (payment_status IN ('unpaid','partial','paid','refunded')),
       cancel_reason_id NULL, cancel_note, cancelled_at, cancelled_by,
       reorder_of_id NULL,                     -- "ทำรายการอีกครั้ง"
       note, payment_note,
       -- ยอด snapshot (คำนวณใหม่ทุกครั้งที่แก้ แล้วเก็บ)
       subtotal, item_discount, bill_discount, promotion_id NULL, promotion_discount,
       service_charge, tip_total, agency_commission, vat_amount, net_total BIGINT,
       version INT NOT NULL DEFAULT 1,
       created_by, created_at, updated_by, updated_at,
       UNIQUE(store_id, order_no))
order_guests(id, order_id, seq SMALLINT, customer_id NULL,   -- ลูกค้าหลายคนในออเดอร์
             display_name, phone, gender, age_range, nationality_id, note)
order_items(id, order_id, guest_id NULL,
            item_type TEXT CHECK (item_type IN ('service','addon','product','package','voucher')),
            variant_id NULL, addon_option_id NULL, product_id NULL,
            package_plan_id NULL, voucher_campaign_id NULL,
            name_snapshot JSONB, duration_min INT NULL,
            unit_price BIGINT, qty INT, price_overridden BOOL,
            discount_kind ('pct','amount') NULL, discount_value BIGINT, line_total BIGINT,
            planned_start, planned_end, actual_start, actual_end,
            status TEXT ('active','cancelled'))
item_assignments(id, order_item_id, staff_id NULL, bed_id NULL,
                 is_request BOOL,
                 during TSTZRANGE,             -- รวมเวลาเตรียม (ข้อ 3.4)
                 active BOOL,
                 commission BIGINT, request_fee BIGINT, tip BIGINT,   -- snapshot ตอนชำระ/จบ
                 commission_overridden BOOL)
-- 4 Hands = 1 order_item มี 2 assignment (หมอ 2 คน เตียงเดียว)
-- ค่ามือ 4 Hands (ตกลงแล้ว): กฎค่ามือของ variant นั้นคือ "ต่อหมอ 1 คน"
--   หมอแต่ละคนได้เต็มจำนวน → ร้านตั้งค่ามือของบริการ 4 Hands เอง ; ถ้าเป็น % จะคิดจากราคาครึ่งหนึ่งต่อคน
rejections(id, store_id, at, wanted_start, channel_id, pax, reason_id, name, phone, note, created_by)
```

### 5.9 การชำระเงิน ใบเสร็จ
```sql
payments(id, store_id, order_id, method_id NULL,
         source TEXT CHECK (source IN ('money','package','voucher')),
         customer_package_id NULL, voucher_id NULL,
         amount BIGINT,                         -- ติดลบ = คืนเงิน
         fee BIGINT,                            -- ค่าธรรมเนียมบัตร/อีวอลเล็ต
         received BIGINT NULL, change BIGINT NULL,  -- เงินสด: รับมา/ทอน
         ref_no, slip_url, card_brand,
         paid_at TIMESTAMPTZ,                   -- เวลาที่ใช้ในรายงาน "เงินเข้าบัญชี"
         recorded_at TIMESTAMPTZ DEFAULT now(), -- เวลาที่กดจริง (ต้นแบบไม่มี → สับสน)
         cashier_shift_id NULL, refund_of_id NULL, created_by)
receipts(id, store_id, receipt_no UNIQUE, order_id,
         kind ('receipt','abb_tax_invoice'), lang, issued_at, voided_at, void_reason)
```
`payment_status`: ผลรวม payments ≥ net_total → `paid`; >0 → `partial`; คืนครบ → `refunded`

### 5.10 แพ็กเกจ วอเชอร์ (wallet)
```sql
package_plans(id, store_id, name,
              kind TEXT CHECK (kind IN ('cash_value','count','minutes','discount_pct')),
              price BIGINT, value BIGINT,       -- มูลค่าเงิน / จำนวนครั้ง / นาที / % (bp)
              validity_days INT, all_services BOOL, all_branches BOOL, status)
package_plan_services(plan_id, service_id)
customer_packages(id, store_id, customer_id, plan_id, plan_snapshot JSONB,
                  balance BIGINT,               -- cache = SUM(wallet_ledger.delta)
                  starts_at, expires_at, status ('active','inactive','expired','cancelled'),
                  source_order_item_id)
wallet_ledger(id, customer_package_id, delta BIGINT,
              reason TEXT CHECK (reason IN ('purchase','redeem','adjust','refund','expire')),
              order_id NULL, payment_id NULL, note, created_by, created_at)
-- "ประวัติการแก้ไข" ของต้นแบบ = ledger reason='adjust' + การเปลี่ยน expires_at ใน audit_log

voucher_campaigns(id, store_id, name, purpose ('sale','giveaway'),
                  kind ('cash_value','count','discount_pct'), value BIGINT,
                  code_prefix VARCHAR(5), codes_per_sale INT, price BIGINT NULL,
                  validity_days INT NULL, starts_at NULL, ends_at NULL, quota INT NULL,
                  service_scope ('all','some','none'), product_scope ('all','some','none'),
                  status)
voucher_campaign_items(campaign_id, service_id NULL, product_id NULL)
vouchers(id, campaign_id, code UNIQUE, customer_id NULL, sold_order_item_id NULL,
         remaining BIGINT, expires_at, status ('active','used','expired','cancelled'))
```
การตัดยอด (ตกลงแล้ว): `minutes` ตัดเท่ากับ `duration_min` ของรายการ · `count` ตัด 1 ครั้งต่อรายการ ใช้ได้ทุกระยะเวลาของบริการที่อยู่ในแพ็กเกจ · `cash_value` ตัดตามยอดเงิน · `discount_pct` ไม่มียอด แค่ให้ส่วนลด
ใช้แพ็กเกจจ่าย = `payments(source='package')` + `wallet_ledger(redeem, -x)` ใน tx เดียว → รายงานแยก "เงินจริง" กับ "ยอดตัดแพ็กเกจ" ได้ตรง ๆ

### 5.11 โปรโมชั่น
```sql
promotions(id, store_id, name, discount_kind ('pct','amount'), value BIGINT,
           starts_at, ends_at, status,
           -- เพิ่มจากต้นแบบ (ต้นแบบใส่เงื่อนไขไว้ในชื่อ):
           weekdays SMALLINT NULL, time_from TIME NULL, time_to TIME NULL,
           min_spend BIGINT NULL)
promotion_services(promotion_id, service_id)    -- ว่าง = ทุกบริการ
```

### 5.12 แคชเชียร์
```sql
cashier_shifts(id, store_id, shift_no TEXT,     -- 20261207-1
               opened_by, opened_at, open_expected BIGINT, open_counted BIGINT, open_note,
               closed_by NULL, closed_at NULL, close_expected NULL, close_counted NULL, close_note,
               UNIQUE(store_id, shift_no))
-- 1 ร้านเปิดได้ 1 กะ: CREATE UNIQUE INDEX ON cashier_shifts(store_id) WHERE closed_at IS NULL;
cash_entries(id, shift_id, kind TEXT CHECK (kind IN ('open','in','out','close','order','refund','tip_payout')),
             category_id NULL, amount BIGINT,   -- + เข้า / − ออก
             note VARCHAR(100), payment_id NULL,
             created_by, created_at, updated_by, updated_at)
```
ยอดคาดหวัง = `open_counted + SUM(amount)` (ไม่เก็บ running balance) · ส่วนต่าง = counted − expected · กะถัดไป `open_expected` = `close_counted` ของกะก่อน
**ทิป (ตกลงแล้ว):** จ่ายหมอจากลิ้นชักทันทีตอนชำระ → สร้าง `cash_entries(kind='tip_payout', amount=−ทิป)` อัตโนมัติ ไม่ว่าลูกค้าจ่ายทิปด้วยเงินสด/โอน/บัตร · ทิปจึง**ไม่**รวมในค่ามือตอนเคลียร์ (แต่ยังแสดงในรายงานค่ามือเพื่อดูเฉย ๆ)
**ต้องเปิดกะก่อนทำรายการขาย/รับเงิน (ตกลงแล้ว):** ถ้ายังไม่มีกะเปิด API ปฏิเสธ (`409 NO_OPEN_SHIFT`): การชำระเงินทุกช่องทาง, การคืนเงิน, รายการเงินเข้า/ออก, และการสร้างออเดอร์ขาย `kind` = product/package/voucher (ขายแล้วรับเงินทันที) · **ทำได้โดยไม่ต้องเปิดกะ:** รับจอง/แก้/ย้าย/ยกเลิกการจองบริการที่ยังไม่มีการชำระ, เริ่ม/จบบริการ, เข้างาน, ดูข้อมูล/รายงาน (ยกเลิกออเดอร์ที่ชำระแล้ว = มีคืนเงิน → ต้องเปิดกะ) · ทำเป็น middleware `requireOpenShift` ครอบ route เงิน + เช็ก `kind` ใน `POST /orders` · หน้าบ้าน: กดชำระเงินตอนไม่มีกะเปิด → แสดง modal เปิดกะก่อน แล้วไปต่อหน้าชำระเงิน

### 5.13 ค่ามือ
```sql
wage_days(store_id, staff_id, business_date,
          guarantee BIGINT, commission BIGINT, guarantee_topup BIGINT,  -- max(0, guarantee−commission)
          request_fee BIGINT, bonus BIGINT, deduction BIGINT,
          payable BIGINT,                       -- commission+topup+request+bonus−deduction
          clear_batch_id NULL,
          PRIMARY KEY(store_id, staff_id, business_date))
wage_adjustments(id, store_id, staff_id, business_date, kind ('bonus','deduction'),
                 amount BIGINT, note, created_by, created_at)
wage_clear_batches(id, store_id, until_date, scope ('all','staff'), staff_id NULL,
                   total BIGINT, payment_method_id NULL, note,
                   cleared_by, cleared_at, voided_by NULL, voided_at NULL)
```
`wage_days` คำนวณใหม่ (upsert) เมื่อ attendance / assignment / adjustment ของวันนั้นเปลี่ยน — **แถวที่มี `clear_batch_id` ห้ามแก้** (ต้อง void รอบก่อน) · มี attendance = ได้ `guarantee` เต็ม (ตกลงแล้ว; กดผิดให้ "ยกเลิกการเข้างาน" ดู 5.6) · ทิปไม่อยู่ในตารางนี้ (จ่ายจากลิ้นชักไปแล้ว)

### 5.14 Audit
```sql
audit_log(id, store_id, entity TEXT, entity_id BIGINT, action TEXT,
          actor_user_id, at TIMESTAMPTZ, diff JSONB)
CREATE INDEX ON audit_log(store_id, entity, entity_id, at DESC);
```
เขียนจาก service layer ทุกการเปลี่ยนแปลงสำคัญ (ออเดอร์, ราคา/ค่ามือที่ถูกแก้, แคชเชียร์, แพ็กเกจ, ตั้งค่า) — "สร้างโดย/แก้ไขโดย" ในหน้าประวัติอ่านจากตรงนี้ + คอลัมน์ `*_by`

### 5.15 Index หลัก
```sql
orders(store_id, business_date) ; orders(store_id, status, payment_status, business_date)
orders(store_id, booker_customer_id) ; order_items(order_id) ; item_assignments(staff_id) ; (bed_id)
payments(store_id, paid_at) ; payments(order_id)
customers(store_id, phone) ; customers USING gin (nickname gin_trgm_ops)   -- ค้นหาชื่อแบบพิมพ์บางส่วน
cash_entries(shift_id, created_at) ; wage_days(store_id, clear_batch_id)
```

---

## 6. กติกาธุรกิจหลัก

### 6.1 สถานะออเดอร์ (แยก 2 แกน — ต้นแบบใช้ป้าย "ชำระเงิน" ในความหมายตรงข้าม)
```
status:   booked ──start──▶ in_service ──complete──▶ completed
            │  └──no_show──▶ no_show                     
            └──cancel──▶ cancelled   (จากทุกสถานะก่อน completed; ต้องมีเหตุผล)
payment:  unpaid ──▶ partial ──▶ paid ──refund──▶ refunded
```
| ป้ายบน UI (ใช้คำเดียวกันทุกหน้า + export) | |
|---|---|
| status | จองแล้ว · กำลังนวด · เสร็จสิ้น · ไม่มา · ยกเลิก |
| payment | ยังไม่ชำระ · ชำระบางส่วน · ชำระแล้ว · คืนเงินแล้ว |
- `paid` + บริการจบเวลาแล้ว → ปิดเป็น `completed` อัตโนมัติ (ต้นแบบค้าง "ยืนยันการจอง" ทั้งที่จ่ายแล้ว)
- เมนูต่อสถานะ (เหมือนต้นแบบ): ยังไม่ชำระ → ใบแจ้งหนี้; ชำระแล้ว → ใบเสร็จ/ทำรายการอีกครั้ง; ยกเลิก → ดู/ทำรายการอีกครั้ง (แก้ไขไม่ได้)

### 6.2 การคำนวณยอด (ทำใน Go ที่เดียว `money` package + unit test)
```
line_total   = unit_price × qty − ส่วนลดรายการ
subtotal     = Σ line_total
after_disc   = subtotal − ส่วนลดบิล − ส่วนลดโปรโมชั่น
service_chg  = after_disc × service_charge_pct
net_total    = after_disc + service_chg + tip_total
vat (inclusive) = net_before_tip × 7/107   (แยกเก็บไว้ใช้ออกใบกำกับ)
agency_commission, payment fee → เป็น "ต้นทุน" ไม่ลด net_total ที่ลูกค้าจ่าย
```
**VAT (ตกลงใช้ค่าเริ่มต้นนี้):** `settings.vat_mode` ค่าเริ่มต้น `none` (ร้านไม่ได้จด VAT) · ถ้าเปิด `inclusive`: ฐาน VAT = ค่าบริการ + สินค้า + service charge, **ไม่รวมทิป** (ทิปเป็นเงินให้หมอโดยสมัครใจ) · ปัดเศษ VAT ระดับบิลครั้งเดียว — ตรวจกับนักบัญชีก่อนเปิดใช้ใบกำกับภาษีจริง; โครงข้อมูลไม่ต้องเปลี่ยนไม่ว่าคำตอบจะเป็นแบบไหน (`orders.vat_amount` มีอยู่แล้ว)

### 6.3 แกนเวลาในรายงาน (จากต้นแบบ)
| ตัวเลข | อิงเวลา |
|---|---|
| รายรับ (บริการ/แพ็กเกจ/สินค้า) | `order_items.planned_start` (วันใช้บริการ) |
| เงินเข้าบัญชี | `payments.paid_at` |
| คืนเงิน | `payments.paid_at` ของแถวติดลบ (ต้นแบบอิง "วันยกเลิก" — ถ้าคืนวันเดียวกับยกเลิกผลเท่ากัน) |
| ยกเลิก | `orders.cancelled_at` |
### 6.4 ค่ามือต่อรายการ
`commission_rules` ที่ตรงที่สุด → คำนวณ amount / %ราคา / %ยอดสุทธิ → **snapshot ลง `item_assignments.commission`** เมื่อชำระ/จบบริการ (แก้กฎทีหลังไม่ย้อนกระทบ) · แก้มือได้ตามสิทธิ์ (`commission_overridden`)

---

## 7. รายงาน & Export
- Dashboard = SQL aggregate ตามช่วงวันที่ (ข้อมูลร้านเดียว ≈ หลักหมื่นบรรทัด/ปี → query สดได้สบาย) — ถ้าช้าค่อยทำ `daily_summary` materialized ทีหลัง
- Export ฝั่ง server ด้วย excelize: workbook หลายชีตเหมือนต้นแบบ (ภาพรวมต่อรายการ, ค่ามือ, ยอดเงิน, ยอดขายตามรายการ, สินค้า/สต๊อก, แคชเชียร์, ปฏิเสธ, ประวัติการจ่าย) + **export ตามตัวกรองที่ตั้งอยู่** + เพิ่มคอลัมน์ที่ต้นแบบขาด (เตียง, ทิป, ส่วนลด, เวลาชำระ, เลขใบเสร็จ, เหตุผลยกเลิก)

## 8. Deploy
- `docker compose`: `api` (Go binary ใน distroless), `web` (static build ผ่าน Caddy/Nginx + reverse proxy `/api`), `postgres`, (MinIO ถ้าไม่ใช้ S3)
- VPS เครื่องเดียวพอสำหรับเริ่ม · backup `pg_dump` รายวัน + เก็บนอกเครื่อง
- CI: `go test ./...`, `sqlc vet`, `golangci-lint`; frontend `tsc`, `vitest`, build

## 9. สิ่งที่ทำต่างจากต้นแบบ (สรุป)
1. ป้ายสถานะชัด 2 แกน ใช้คำเดียวกันทุกที่
2. เก็บ `recorded_at` แยกจาก `paid_at` (ต้นแบบเรียงรายการเงินสดผิด)
3. master data ทุกตัว archive ได้แบบเดียวกัน + มีตัวกรองดูรายการที่ปิด
4. DB กันหมอ/เตียงชนด้วย exclusion constraint
5. กันลูกค้าเบอร์ซ้ำ
6. เคลียร์ค่ามือมีหมายเหตุ/วิธีจ่าย/ยกเลิกรอบได้ + ยกเลิกการเข้างานที่กดผิดได้
7. โปรโมชั่นมีเงื่อนไขวัน/เวลา/บริการจริง
8. Export ฝั่ง server
9. PIN สลับผู้ใช้ + audit ทุกการกระทำ
10. permission ละเอียด แทน 3 ข้อ + กฎซ่อน

## 10. ลำดับการพัฒนา (MVP ก่อน)
| เฟส | ขอบเขต |
|---|---|
| 0 | โครงโปรเจกต์, auth/PIN, settings, master data (ห้อง/เตียง, บริการ, หมอ, ช่องทาง) |
| 1 | เข้างาน+คิว, ตารางคิว, จอง (ตรวจชน), ชำระเงิน เงินสด/โอน/บัตร, ใบเสร็จ, แคชเชียร์ |
| 2 | ลูกค้า, แพ็กเกจ (ซื้อ/ตัด/ปรับยอด), ประวัติ+export, ค่ามือ+เคลียร์ |
| 3 | รายงาน dashboard + workbook, โปรโมชั่น, สินค้า+สต๊อก |
| 4 | วอเชอร์, ปฏิเสธลูกค้า, ราคาเอเจนซี่, หลายสาขา, เว็บจองออนไลน์ |

## 11. ความเสี่ยงทางเทคนิค
- ตารางคิวลากวาง + realtime หลายเครื่อง → optimistic update + ย้อนกลับเมื่อ 409, ทดสอบกับ 2 เครื่องพร้อมกัน
- เลขใบเสร็จต้องเรียงต่อเนื่อง → counter ใน tx เดียวกับ payment; ห้ามออกเลขแล้ว rollback แบบเลขหาย (ออกตอนท้าย tx)
- การคำนวณเงิน/ค่ามือ → ต้องมี test ชุดใหญ่ (เทียบตัวเลขจากไฟล์ export ของต้นแบบได้ เช่น ค่ามือเพชร 35,625)

## 12. คำตอบที่ตกลงแล้ว (08/12/2026)
| # | เรื่อง | สถานะ |
|---|---|---|
| 1 | หลายสาขา | ✅ ร้านเดียว (เก็บ `store_id` ไว้เฉย ๆ) |
| 2 | คิวหมอ | ✅ ลำดับตามการเข้างาน + ลากจัดเอง ไม่หมุนอัตโนมัติ (5.6) |
| 3 | ประกันมือ | ✅ มีสถานะทำงาน = ได้เต็มวัน (5.6, 5.13) |
| 4 | ต้องเปิดกะก่อน | ✅ ไม่มีกะเปิด = ขาย/ชำระ/คืนเงิน/เงินเข้าออกไม่ได้ แต่รับจองได้ (5.12) |
| 5 | ทิป | ✅ จ่ายจากลิ้นชักทันที (5.12) |
| 6 | VAT | ✅ ตั้งค่าได้ เริ่มที่ `none`, ทิปไม่คิด VAT — ถามนักบัญชีก่อนออกใบกำกับภาษีจริง (6.2) |
| 7 | ตารางสิทธิ์ | ✅ ใช้ตามข้อ 3.6 ไปก่อน |
| 8 | การตัดแพ็กเกจ | ✅ นาที = ตามระยะเวลา, ครั้ง = ทุกระยะเวลา (5.10) |
| 9 | ค่ามือ 4 Hands | ✅ กฎค่ามือคือ "ต่อหมอ 1 คน" ได้เต็มทั้งคู่ (5.8) |
| 10 | มัดจำ | ✅ ยังไม่ทำ (ตัดออกจากเฟสแรก) |
