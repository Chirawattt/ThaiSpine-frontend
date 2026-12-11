import { ChevronDown, MoreHorizontal, Pencil, Plus, Power, Search, Trash2 } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { toast } from 'sonner'
import { Modal } from '@/components/Modal'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { baht, toSatang } from '@/lib/format'
import { useStore } from '@/mock/store'
import type { Product, ProductGroup } from '@/types'
import { ConfirmDelete } from './ConfirmDelete'

const cols = 'minmax(12rem,1fr) 7rem 5rem 5rem 2.5rem'

export function ProductsTab({ lead }: { lead: ReactNode }) {
  const { products, productGroups, saveProduct, deleteProduct, deleteProductGroup } = useStore()
  const [q, setQ] = useState('')
  const [closed, setClosed] = useState<Record<string, boolean>>({})
  const [dlg, setDlg] = useState<{ product?: Product; groupId?: string } | null>(null)
  const [groupDlg, setGroupDlg] = useState<{ group?: ProductGroup } | null>(null)
  const [del, setDel] = useState<{ title: string; run: () => string | null | void } | null>(null)
  const needle = q.trim().toLowerCase()
  const match = (p: Product) => !needle || `${p.name} ${p.barcode}`.toLowerCase().includes(needle)

  return (
    <div className="h-full overflow-auto p-5">
      <header className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2">
        {lead}
        <div className="ml-auto flex flex-wrap items-center gap-2">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink/50" aria-hidden />
          <Input className="w-56 pl-9" aria-label="ค้นหาสินค้า" placeholder="ค้นหาสินค้า" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button><Plus /> สร้าง <ChevronDown /></Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-44">
            <DropdownMenuItem disabled={!productGroups.length} onSelect={() => setDlg({})}>สินค้า</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => setGroupDlg({})}>กลุ่มสินค้า</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        </div>
      </header>

      <div className="space-y-4">
        {!productGroups.length && <p className="text-ink/70">ยังไม่มีกลุ่มสินค้า กด “สร้าง” แล้วเลือกกลุ่มสินค้าเพื่อเริ่มต้น</p>}
        {productGroups.map((g) => {
          const all = products.filter((p) => p.groupId === g.id)
          const list = all.filter(match)
          if (needle && !list.length) return null
          const open = !!needle || !closed[g.id]
          return (
            <section key={g.id} aria-label={g.name} className="rounded-xl border border-wood-100 bg-white">
              <div className="flex items-center gap-2 px-3 py-2">
                <button type="button" className="flex min-h-10 min-w-0 flex-1 items-center gap-2 rounded-lg px-1 text-left hover:bg-wood-50" aria-expanded={open} onClick={() => setClosed((c) => ({ ...c, [g.id]: open }))}>
                  <ChevronDown className={`size-4 shrink-0 text-ink/60 transition-transform duration-150 ${open ? '' : '-rotate-90'}`} aria-hidden />
                  <span className="truncate text-lg font-semibold">{g.name}</span>
                  <span className="shrink-0 text-sm text-ink/70">({all.length} สินค้า)</span>
                </button>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" aria-label={`เมนูกลุ่ม ${g.name}`}><MoreHorizontal /></Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-48">
                    <DropdownMenuItem onSelect={() => setDlg({ groupId: g.id })}><Plus /> เพิ่มสินค้าในกลุ่ม</DropdownMenuItem>
                    <DropdownMenuItem onSelect={() => setGroupDlg({ group: g })}><Pencil /> แก้ไขกลุ่ม</DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem variant="destructive" onSelect={() => setDel({ title: `ลบกลุ่ม ${g.name}?`, run: () => deleteProductGroup(g.id) })}><Trash2 /> ลบกลุ่ม</DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
              {open && (
                <div className="overflow-x-auto border-t border-wood-100">
                  {!all.length ? (
                    <div className="flex items-center gap-3 px-4 py-4 text-ink/70">
                      ยังไม่มีสินค้าในกลุ่มนี้ <Button variant="outline" size="sm" onClick={() => setDlg({ groupId: g.id })}><Plus /> เพิ่มสินค้า</Button>
                    </div>
                  ) : (
                    <div className="min-w-max">
                      <div className="grid items-center gap-x-2 px-4 py-1.5 text-sm text-ink/70" style={{ gridTemplateColumns: cols }} aria-hidden>
                        <span>สินค้า</span><span className="text-right">คงเหลือ</span><span className="text-right">ราคา</span><span className="text-right">ต้นทุน</span><span />
                      </div>
                      {list.map((p) => (
                        <div key={p.id} className={`grid items-center gap-x-2 border-t border-wood-100 px-4 py-2 ${p.active ? '' : 'bg-wood-50/60 text-ink/60'}`} style={{ gridTemplateColumns: cols }}>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="truncate font-medium">{p.name}</span>
                              {!p.active && <span className="shrink-0 rounded-full bg-wood-100 px-2 py-0.5 text-xs text-ink/70">ปิดใช้งาน</span>}
                            </div>
                            {p.barcode && <div className="truncate text-sm text-ink/70">{p.barcode}</div>}
                          </div>
                          <span className={`text-right tabular-nums ${p.stock === 0 ? 'font-medium text-danger' : ''}`}>{p.stock}</span>
                          <span className="text-right tabular-nums">{baht(p.price)}</span>
                          <span className="text-right tabular-nums">{baht(p.cost)}</span>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon" aria-label={`เมนู ${p.name}`}><MoreHorizontal /></Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-44">
                              <DropdownMenuItem onSelect={() => setDlg({ product: p })}><Pencil /> แก้ไข</DropdownMenuItem>
                              <DropdownMenuItem onSelect={() => { saveProduct({ ...p, active: !p.active }); toast.success(p.active ? `ปิดใช้งาน ${p.name} แล้ว` : `เปิดใช้งาน ${p.name} แล้ว`) }}><Power /> {p.active ? 'ปิดใช้งาน' : 'เปิดใช้งาน'}</DropdownMenuItem>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem variant="destructive" onSelect={() => setDel({ title: `ลบ ${p.name}?`, run: () => deleteProduct(p.id) })}><Trash2 /> ลบ</DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </section>
          )
        })}
        {needle && !products.some(match) && <p className="text-ink/70">ไม่พบสินค้าที่ตรงกับ “{q}”</p>}
      </div>

      {dlg && <ProductDialog key={dlg.product?.id ?? `new-${dlg.groupId ?? ''}`} product={dlg.product} groupId={dlg.groupId} onClose={() => setDlg(null)} />}
      {groupDlg && <ProductGroupDialog key={groupDlg.group?.id ?? 'new'} group={groupDlg.group} onClose={() => setGroupDlg(null)} />}
      {del && <ConfirmDelete title={del.title} onConfirm={del.run} onClose={() => setDel(null)} />}
    </div>
  )
}

function ProductDialog({ product, groupId, onClose }: { product?: Product; groupId?: string; onClose: () => void }) {
  const { productGroups, products, saveProduct } = useStore()
  const [name, setName] = useState(product?.name ?? '')
  const [group, setGroup] = useState(product?.groupId ?? groupId ?? productGroups[0]?.id ?? '')
  const [price, setPrice] = useState(product ? String(product.price / 100) : '')
  const [cost, setCost] = useState(product ? String(product.cost / 100) : '')
  const [barcode, setBarcode] = useState(product?.barcode ?? '')
  const [stock, setStock] = useState(String(product?.stock ?? 0))
  const [active, setActive] = useState(product?.active ?? true)
  const [tried, setTried] = useState(false)

  const e = {
    name: name.trim() ? '' : 'ใส่ชื่อสินค้า',
    price: toSatang(price) > 0 ? '' : 'ใส่ราคามากกว่า 0',
    cost: toSatang(cost) >= 0 ? '' : 'ใส่ตัวเลขตั้งแต่ 0 ขึ้นไป',
    barcode: barcode.trim() && products.some((p) => p.id !== product?.id && p.barcode === barcode.trim()) ? 'บาร์โค้ดนี้ใช้กับสินค้าอื่นแล้ว' : '',
    stock: /^\d+$/.test(stock.trim()) ? '' : 'ใส่จำนวนเต็มตั้งแต่ 0 ขึ้นไป',
  }
  const show = (m: string) => tried && m
  const save = () => {
    setTried(true)
    if (Object.values(e).some(Boolean) || !group) return
    saveProduct({ id: product?.id ?? `p${Date.now()}`, groupId: group, name: name.trim(), barcode: barcode.trim(), price: toSatang(price), cost: toSatang(cost), stock: Number(stock), active })
    toast.success(product ? 'บันทึกสินค้าแล้ว' : 'สร้างสินค้าแล้ว')
    onClose()
  }
  const err = (k: keyof typeof e) => (show(e[k]) ? { 'aria-invalid': true as const } : {})

  return (
    <Modal title={product ? `แก้ไข ${product.name}` : 'สร้างสินค้า'} onClose={onClose}>
      <form className="space-y-4 px-5 py-4" onSubmit={(ev) => { ev.preventDefault(); save() }}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field data-invalid={!!show(e.name)}>
            <FieldLabel htmlFor="pd-name">ชื่อสินค้า <span className="text-danger">*</span></FieldLabel>
            <Input id="pd-name" autoFocus value={name} onChange={(ev) => setName(ev.target.value)} {...err('name')} />
            {show(e.name) && <FieldError>{e.name}</FieldError>}
          </Field>
          <Field>
            <FieldLabel htmlFor="pd-group">กลุ่มสินค้า</FieldLabel>
            <Select value={group} onValueChange={setGroup}>
              <SelectTrigger id="pd-group" className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>{productGroups.map((g) => <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>)}</SelectContent>
            </Select>
          </Field>
          <Field data-invalid={!!show(e.price)}>
            <FieldLabel htmlFor="pd-price">ราคา (บาท) <span className="text-danger">*</span></FieldLabel>
            <Input id="pd-price" inputMode="decimal" value={price} onChange={(ev) => setPrice(ev.target.value)} {...err('price')} />
            {show(e.price) && <FieldError>{e.price}</FieldError>}
          </Field>
          <Field data-invalid={!!show(e.cost)}>
            <FieldLabel htmlFor="pd-cost">ต้นทุน (บาท)</FieldLabel>
            <Input id="pd-cost" inputMode="decimal" placeholder="0" value={cost} onChange={(ev) => setCost(ev.target.value)} {...err('cost')} />
            {show(e.cost) && <FieldError>{e.cost}</FieldError>}
          </Field>
          <Field data-invalid={!!show(e.stock)}>
            <FieldLabel htmlFor="pd-stock">จำนวนคงเหลือ</FieldLabel>
            <Input id="pd-stock" inputMode="numeric" value={stock} onChange={(ev) => setStock(ev.target.value)} {...err('stock')} />
            {show(e.stock) && <FieldError>{e.stock}</FieldError>}
          </Field>
          <Field data-invalid={!!show(e.barcode)}>
            <FieldLabel htmlFor="pd-barcode">บาร์โค้ด</FieldLabel>
            <Input id="pd-barcode" value={barcode} onChange={(ev) => setBarcode(ev.target.value)} {...err('barcode')} />
            {show(e.barcode) && <FieldError>{e.barcode}</FieldError>}
          </Field>
        </div>
        <label className="flex items-center justify-between gap-4 rounded-lg border border-wood-100 p-3">
          <span>
            <span className="block font-medium">เปิดใช้งาน</span>
            <span className="block text-sm text-ink/70">ปิดแล้วจะไม่โผล่ตอนขาย</span>
          </span>
          <Switch checked={active} onCheckedChange={setActive} aria-label="เปิดใช้งาน" />
        </label>
        <div className="flex justify-end gap-3">
          <Button type="button" variant="outline" onClick={onClose}>ยกเลิก</Button>
          <Button type="submit">บันทึก</Button>
        </div>
      </form>
    </Modal>
  )
}

function ProductGroupDialog({ group, onClose }: { group?: ProductGroup; onClose: () => void }) {
  const { saveProductGroup } = useStore()
  const [name, setName] = useState(group?.name ?? '')
  const [error, setError] = useState('')
  return (
    <Modal title={group ? 'แก้ไขกลุ่มสินค้า' : 'สร้างกลุ่มสินค้า'} onClose={onClose}>
      <form
        className="space-y-4 px-5 py-4"
        onSubmit={(ev) => {
          ev.preventDefault()
          const err = saveProductGroup({ id: group?.id ?? `pg${Date.now()}`, name: name.trim() })
          if (err) return setError(err)
          toast.success(group ? 'บันทึกกลุ่มแล้ว' : 'สร้างกลุ่มแล้ว')
          onClose()
        }}
      >
        <Field data-invalid={!!error}>
          <FieldLabel htmlFor="pg-name">ชื่อกลุ่มสินค้า <span className="text-danger">*</span></FieldLabel>
          <Input id="pg-name" autoFocus maxLength={20} value={name} onChange={(ev) => { setName(ev.target.value); setError('') }} aria-invalid={!!error} />
          {error && <FieldError>{error}</FieldError>}
        </Field>
        <div className="flex justify-end gap-3">
          <Button type="button" variant="outline" onClick={onClose}>ยกเลิก</Button>
          <Button type="submit">บันทึก</Button>
        </div>
      </form>
    </Modal>
  )
}
