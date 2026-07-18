import { useState } from 'react'
import { Panel } from '../ui/Panel'
import { useStore } from '../../store/useStore'
import { pc } from '../../db/pc'
import { C, F } from '../../theme'

// Directive 1.13 — the operator's one-tap approve/dismiss for a verified self-update
// that is waiting to be committed. Shown only while a run is pending; commit result
// arrives back over the bus and clears it (see liveBus.ts).
function SelfUpdateApproval() {
  const pending = useStore((s) => s.selfUpdate)
  const setSelfUpdate = useStore((s) => s.setSelfUpdate)
  const emit = useStore((s) => s.emit)
  const [busy, setBusy] = useState(false)
  if (!pending) return null

  const approve = async () => {
    setBusy(true)
    try {
      const r = await pc.selfUpdateCommit(pending.runId)
      // liveBus also clears on the bus echo; clear locally too in case the bus is offline.
      if (r.committed) { emit('agent', `self-update committed · ${r.commit ?? ''} (not pushed)`); setSelfUpdate(null) }
      else emit('agent', `commit refused · ${String(r.error ?? '').slice(0, 80)}`)
    } catch (e) {
      emit('agent', `commit failed · ${(e as Error).message.slice(0, 80)}`)
    } finally { setBusy(false) }
  }
  const dismiss = () => { setSelfUpdate(null); emit('agent', `self-update kept staged · not committed`) }

  return (
    <div style={{ border: `1px solid ${C.gold}`, borderRadius: 3, padding: '3px 4px', marginBottom: 3, background: 'rgba(201,168,76,0.06)' }}>
      <div style={{ fontFamily: F.mono, fontSize: 8, color: C.gold, lineHeight: 1.3 }}>
        SELF-UPDATE VERIFIED · commit? <span style={{ opacity: 0.7 }}>{pending.changed.length} file(s)</span>
      </div>
      <div style={{ fontFamily: F.mono, fontSize: 8, color: C.goldDim, lineHeight: 1.3, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
        {pending.summary}
      </div>
      <div style={{ display: 'flex', gap: 4, marginTop: 2 }}>
        <button onClick={approve} disabled={busy}
          style={{ flex: 1, cursor: busy ? 'wait' : 'pointer', fontFamily: F.mono, fontSize: 8, padding: '2px 0',
            color: C.green, background: 'transparent', border: `1px solid ${C.green}`, borderRadius: 2 }}>
          {busy ? 'COMMITTING…' : 'APPROVE + COMMIT'}
        </button>
        <button onClick={dismiss} disabled={busy}
          style={{ flex: 1, cursor: 'pointer', fontFamily: F.mono, fontSize: 8, padding: '2px 0',
            color: C.goldDim, background: 'transparent', border: `1px solid ${C.goldDim}`, borderRadius: 2 }}>
          KEEP STAGED
        </button>
      </div>
    </div>
  )
}

export function OutputPanel() {
  const output = useStore((s) => s.output)
  const hasPending = useStore((s) => s.selfUpdate !== null)
  return (
    <Panel title="Output Panel" coord="Y−180" style={{ width: 300, height: 108 }}
      right={<span style={{ fontFamily: F.mono, fontSize: 8, color: C.cyan }}>brain events · cyan</span>}>
      <div style={{ height: 66, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 2 }}>
        {hasPending && <SelfUpdateApproval />}
        {output.map((e) => (
          <div key={e.id} style={{ fontFamily: F.mono, fontSize: 8.5, color: e.kind === 'brain' ? C.cyan : C.goldDim, lineHeight: 1.3 }}>
            <span style={{ opacity: 0.6 }}>{new Date(e.t).toLocaleTimeString().slice(0, 8)} </span>{e.text}
          </div>
        ))}
      </div>
    </Panel>
  )
}
