import { useStore } from '../../mock/store'
import { ShiftCountModal } from './ShiftCountModal'

export function OpenShiftModal() {
  const { lastClose, openShift, cancelShiftPrompt } = useStore()
  return <ShiftCountModal mode="open" expected={lastClose} onConfirm={openShift} onClose={cancelShiftPrompt} />
}

