import type { JSONFieldServerProps } from 'payload'

/** Plain list instead of a code editor: the owner should never see JSON. */
export function LeadAnswers({ data, path, field }: JSONFieldServerProps & { path?: string }) {
  const answers = (data as Record<string, unknown> | undefined)?.[path ?? field.name]
  const entries = answers && typeof answers === 'object' ? Object.entries(answers) : []
  if (!entries.length) return null
  return (
    <div className="field-type">
      <strong>Other answers from the form</strong>
      <dl>
        {entries.map(([label, value]) => (
          <div key={label}>
            <dt style={{ opacity: 0.7 }}>{label}</dt>
            <dd style={{ margin: '0 0 8px', whiteSpace: 'pre-wrap' }}>{String(value)}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}
