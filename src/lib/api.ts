// เรียก backend (vite proxy /api → Go) — session อยู่ใน cookie httpOnly
export class ApiError extends Error {
  status: number
  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

const offline = 'เชื่อมต่อเซิร์ฟเวอร์ไม่ได้'

export async function api<T = void>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(`/api/v1${path}`, {
    method,
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  }).catch(() => {
    throw new ApiError(offline, 0)
  })
  if (res.status === 204) return undefined as T
  const data = await res.json().catch(() => null)
  if (!res.ok || data === null) throw new ApiError(data?.error?.message ?? offline, res.status)
  return data as T
}

export const errorText = (e: unknown) => (e instanceof ApiError ? e.message : offline)
