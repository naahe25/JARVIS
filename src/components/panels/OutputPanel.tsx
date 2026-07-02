import { Panel } from '../ui/Panel'
import { useStore } from '../../store/useStore'
import { C, F } from '../../theme'

export function OutputPanel() {
  const output = useStore((s) => s.output)
  return (
    <Panel title="Output Panel" coord="Y−180" style={{ width: 300, height: 108 }}
      right={<span style={{ fontFamily: F.mono, fontSize: 8, color: C.cyan }}>brain events · cyan</span>}>
      <div style={{ height: 66, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 2 }}>
        {output.map((e) => (
          <div key={e.id} style={{ fontFamily: F.mono, fontSize: 8.5, color: e.kind === 'brain' ? C.cyan : C.goldDim, lineHeight: 1.3 }}>
            <span style={{ opacity: 0.6 }}>{new Date(e.t).toLocaleTimeString().slice(0, 8)} </span>{e.text}
          </div>
        ))}
      </div>
    </Panel>
  )
}
