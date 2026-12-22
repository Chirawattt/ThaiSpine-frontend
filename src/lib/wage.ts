import type { Item, Service } from '../types'

export const rateKey = (serviceId: string, duration: number, targetId: string) => `${serviceId}|${duration}|${targetId}`

export const itemName = (i: Pick<Item, 'serviceId' | 'duration'>, services: Service[], lang: 'th' | 'en' = 'th') => {
  const s = services.find((x) => x.id === i.serviceId)
  return `${(lang === 'th' ? s?.name : s?.nameEn) ?? i.serviceId} ${i.duration} ${lang === 'th' ? 'นาที' : 'min'}`
}
