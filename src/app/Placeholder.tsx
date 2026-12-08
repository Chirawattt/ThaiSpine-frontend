export function Placeholder({ title, plan }: { title: string; plan: string[] }) {
  return (
    <div className="mx-auto max-w-2xl px-6 py-10">
      <h1 className="text-2xl font-semibold">{title}</h1>
      <p className="mt-2 text-ink/60">หน้านี้ยังไม่ได้ออกแบบในรอบนี้ สิ่งที่จะมี:</p>
      <ul className="mt-4 list-disc space-y-1 pl-5 text-ink/80">
        {plan.map((p) => (
          <li key={p}>{p}</li>
        ))}
      </ul>
    </div>
  )
}
