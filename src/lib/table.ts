import { useState, type ReactNode } from 'react'

export const ALL = 'all'

export interface Column<R> {
  key: string
  label: string
  sort: (r: R) => string | number
  csv: (r: R) => string | number
  cell: (r: R) => ReactNode
  /** หัวคอลัมน์ในไฟล์ Excel ถ้าต่างจาก label */
  csvLabel?: string
  className?: string
  right?: boolean
  /** ซ่อนไม่ได้ */
  fixed?: boolean
}

const cmp = (x: string | number, y: string | number) => (typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'th'))

/** เรียง + ซ่อนคอลัมน์ (จำคอลัมน์ที่ซ่อนไว้ในเครื่องด้วย storageKey) */
export function useDataTable<R>(columns: Column<R>[], rows: R[], opts: { storageKey: string; sortKey: string; dir?: 1 | -1; defaultHidden?: string[]; tieKey?: string }) {
  const [sort, setSort] = useState<{ key: string; dir: 1 | -1 }>({ key: opts.sortKey, dir: opts.dir ?? 1 })
  const [hidden, setHidden] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(opts.storageKey) ?? 'null') ?? opts.defaultHidden ?? []
    } catch {
      return opts.defaultHidden ?? []
    }
  })
  const toggle = (key: string) => {
    const next = hidden.includes(key) ? hidden.filter((k) => k !== key) : [...hidden, key]
    setHidden(next)
    localStorage.setItem(opts.storageKey, JSON.stringify(next))
  }
  const sortBy = (key: string) => setSort((s) => ({ key, dir: s.key === key ? (-s.dir as 1 | -1) : 1 }))
  const col = columns.find((c) => c.key === sort.key)!
  const tie = columns.find((c) => c.key === (opts.tieKey ?? opts.sortKey))!
  const sorted = [...rows].sort((a, b) => sort.dir * cmp(col.sort(a), col.sort(b)) || cmp(tie.sort(a), tie.sort(b)))
  return { columns, shown: columns.filter((c) => !hidden.includes(c.key)), rows: sorted, sort, sortBy, hidden, toggle }
}
export type DataTableState<R> = ReturnType<typeof useDataTable<R>>

/** ไฟล์ CSV เปิดใน Excel ได้ (มี BOM ให้อ่านภาษาไทย) — เฉพาะคอลัมน์ที่แสดงอยู่ ตามลำดับในตาราง */
export function downloadCsv<R>(filename: string, t: DataTableState<R>) {
  // ขึ้นต้นด้วย = + - @ → Excel อาจตีเป็นสูตร จึงเติม ' นำหน้า
  const cell = (v: string | number) => {
    const s = String(v)
    return `"${(/^[=+\-@]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`
  }
  const lines = [t.shown.map((c) => c.csvLabel ?? c.label), ...t.rows.map((r) => t.shown.map((c) => c.csv(r)))]
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob(['﻿' + lines.map((l) => l.map(cell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' }))
  a.download = filename
  a.click()
  URL.revokeObjectURL(a.href)
}
