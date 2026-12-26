'use client'
import { DateTimeField, FieldLabel, SelectField, useDocumentInfo, useField } from '@payloadcms/ui'
import type { DateFieldClientProps, SelectFieldClientProps } from 'payload'
import type { TeamMember } from '@/lib/crm/team'

export function StageOnCreate(props: SelectFieldClientProps) {
  return useDocumentInfo().id ? null : <SelectField {...props} />
}

export function FollowUpOnCreate(props: DateFieldClientProps) {
  return useDocumentInfo().id ? null : <DateTimeField {...props} />
}

export function AssigneeSelect({ path, team }: { path: string; team: TeamMember[] }) {
  const { value, setValue } = useField<number | null>({ path })
  return (
    <div className="field-type mf-field">
      <FieldLabel htmlFor="field-assignedTo" label="Given to" />
      <select id="field-assignedTo" value={value ?? ''} onChange={(e) => setValue(Number(e.target.value) || null)}>
        <option value="">Nobody yet</option>
        {team.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
      </select>
    </div>
  )
}
