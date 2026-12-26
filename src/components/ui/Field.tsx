import type { ComponentProps, ReactNode } from 'react'
import { cn } from '@/lib/cn'

export type ControlProps = { id: string; 'aria-describedby'?: string; 'aria-invalid'?: true; required?: boolean }

export const errorId = (id: string) => `${id}-error`
const helpId = (id: string) => `${id}-help`

/** What a control needs so that its help and error are read out with it. */
export const controlProps = (id: string, o: { help?: ReactNode; error?: string; required?: boolean }): ControlProps => ({
  id,
  'aria-describedby': cn(o.error && errorId(id), o.help ? helpId(id) : '') || undefined,
  'aria-invalid': o.error ? true : undefined,
  required: o.required || undefined,
})

export function FieldError({ id, children }: { id: string; children?: string }) {
  return children ? (
    <p id={errorId(id)} className="mt-1.5 text-small font-semibold text-error">
      {children}
    </p>
  ) : null
}

export function FieldHelp({ id, children }: { id: string; children?: ReactNode }) {
  return children ? (
    <p id={helpId(id)} className="mt-1.5 text-small text-muted">
      {children}
    </p>
  ) : null
}

/** The star on a required question, never alone on a line. Screen readers hear it from the control itself. */
export const Star = () => <span aria-hidden="true" className="text-error">{'\u00a0*'}</span>

export const StarNote = ({ className, children }: { className?: string; children?: ReactNode }) => (
  <p className={cn('text-small text-muted', className)}>
    <span className="font-semibold text-error">*</span> {children ?? 'means you must fill it in.'}
  </p>
)

type FieldProps = {
  id: string
  label: ReactNode
  help?: ReactNode
  error?: string
  required?: boolean
  className?: string
  children: (control: ControlProps) => ReactNode
}

/** Label, control, help and error in one place. The control comes from the function you pass. */
export function Field({ id, label, help, error, required, className, children }: FieldProps) {
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block font-semibold text-deep">
        {label}
        {required && <Star />}
      </label>
      {children(controlProps(id, { help, error, required }))}
      <FieldError id={id}>{error}</FieldError>
      <FieldHelp id={id}>{help}</FieldHelp>
    </div>
  )
}

export const Input = ({ className, ...rest }: ComponentProps<'input'>) => (
  <input className={cn('control', className)} {...rest} />
)

export const Textarea = ({ className, ...rest }: ComponentProps<'textarea'>) => (
  <textarea className={cn('control', className)} rows={4} {...rest} />
)
