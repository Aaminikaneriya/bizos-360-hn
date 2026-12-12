'use client'

import { useState } from 'react'
import { UserPlus } from 'lucide-react'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { clientTypes, leadStatuses, managers, type Client, type ClientType, type LeadStatus, type ManagerId } from '@/lib/crm-data'
import { StatusDot } from './status-badge'

export type ClientFormValues = {
  name: string
  company: string
  email: string
  phone: string
  address: string
  type: ClientType
  status: LeadStatus
  managerId: ManagerId
  notes: string
}

const emptyValues: ClientFormValues = {
  name: '',
  company: '',
  email: '',
  phone: '',
  address: '',
  type: 'SMB',
  status: 'New',
  managerId: 'ao',
  notes: '',
}

type ClientFormDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  editing: Client | null
  onSubmit: (values: ClientFormValues) => void
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const inputClass =
  'h-10 w-full rounded-lg border border-border bg-card px-3 text-sm text-foreground transition-all placeholder:text-muted-foreground focus:border-primary/40 focus:ring-4 focus:ring-secondary focus:outline-none aria-invalid:border-destructive aria-invalid:ring-destructive/10'
const selectClass = 'h-10! w-full rounded-lg border-border bg-card px-3 text-sm'

function Field({
  id,
  label,
  required,
  error,
  className,
  children,
}: {
  id: string
  label: string
  required?: boolean
  error?: string
  className?: string
  children: React.ReactNode
}) {
  return (
    <div className={`flex flex-col gap-1.5 ${className ?? ''}`}>
      <label htmlFor={id} className="text-[13px] font-medium text-foreground">
        {label}
        {required ? (
          <span className="ml-0.5 text-gold-foreground" aria-hidden="true">
            *
          </span>
        ) : null}
      </label>
      {children}
      {error ? (
        <p id={`${id}-error`} className="text-xs text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  )
}

function ClientForm({ editing, onSubmit, onCancel }: { editing: Client | null; onSubmit: (v: ClientFormValues) => void; onCancel: () => void }) {
  const [values, setValues] = useState<ClientFormValues>(() =>
    editing
      ? {
          name: editing.name,
          company: editing.company,
          email: editing.email,
          phone: editing.phone,
          address: editing.address,
          type: editing.type,
          status: editing.status,
          managerId: editing.managerId,
          notes: editing.notes,
        }
      : emptyValues,
  )
  const [errors, setErrors] = useState<Partial<Record<keyof ClientFormValues, string>>>({})

  const set = <K extends keyof ClientFormValues>(key: K, value: ClientFormValues[K]) => {
    setValues((v) => ({ ...v, [key]: value }))
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }))
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const next: typeof errors = {}
    if (values.name.trim().length < 2) next.name = 'Enter the client’s full name.'
    if (!values.company.trim()) next.company = 'Enter a company name.'
    if (!EMAIL_PATTERN.test(values.email.trim())) next.email = 'Enter a valid email address.'
    if (values.phone && !/^[+()\d\s.-]{7,}$/.test(values.phone)) next.phone = 'Enter a valid phone number.'
    setErrors(next)
    if (Object.keys(next).length > 0) {
      document.getElementById(`client-${Object.keys(next)[0]}`)?.focus()
      return
    }
    onSubmit({
      ...values,
      name: values.name.trim(),
      company: values.company.trim(),
      email: values.email.trim().toLowerCase(),
      phone: values.phone.trim(),
      address: values.address.trim(),
      notes: values.notes.trim(),
    })
  }

  const textInput = (key: 'name' | 'company' | 'email' | 'phone' | 'address', props: React.InputHTMLAttributes<HTMLInputElement>) => (
    <input
      id={`client-${key}`}
      value={values[key]}
      onChange={(e) => set(key, e.target.value)}
      aria-invalid={errors[key] ? true : undefined}
      aria-describedby={errors[key] ? `client-${key}-error` : undefined}
      className={inputClass}
      {...props}
    />
  )

  return (
    <form onSubmit={handleSubmit} noValidate className="flex min-h-0 flex-1 flex-col">
      <div className="scrollbar-thin grid flex-1 grid-cols-1 gap-x-4 gap-y-4 overflow-y-auto px-6 py-5 sm:grid-cols-2">
        <p className="font-mono text-[10px] tracking-[0.14em] text-muted-foreground uppercase sm:col-span-2">Contact</p>
        <Field id="client-name" label="Full name" required error={errors.name}>
          {textInput('name', { placeholder: 'e.g. Naledi Dube', autoComplete: 'name', required: true })}
        </Field>
        <Field id="client-company" label="Company name" required error={errors.company}>
          {textInput('company', { placeholder: 'e.g. Brightwater Health', autoComplete: 'organization', required: true })}
        </Field>
        <Field id="client-email" label="Email" required error={errors.email}>
          {textInput('email', { type: 'email', placeholder: 'name@company.com', autoComplete: 'email', required: true })}
        </Field>
        <Field id="client-phone" label="Phone" error={errors.phone}>
          {textInput('phone', { type: 'tel', placeholder: '+1 (415) 555-0100', autoComplete: 'tel' })}
        </Field>
        <Field id="client-address" label="Address" className="sm:col-span-2">
          {textInput('address', { placeholder: 'Street, city, country', autoComplete: 'street-address' })}
        </Field>

        <p className="mt-2 font-mono text-[10px] tracking-[0.14em] text-muted-foreground uppercase sm:col-span-2">
          Pipeline
        </p>
        <Field id="client-type" label="Client type">
          <Select value={values.type} onValueChange={(v) => v && set('type', v as ClientType)}>
            <SelectTrigger id="client-type" className={selectClass}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {clientTypes.map((t) => (
                <SelectItem key={t} value={t}>
                  {t}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field id="client-status" label="Lead status">
          <Select value={values.status} onValueChange={(v) => v && set('status', v as LeadStatus)}>
            <SelectTrigger id="client-status" className={selectClass}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {leadStatuses.map((s) => (
                <SelectItem key={s} value={s}>
                  <StatusDot status={s} />
                  {s}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field id="client-manager" label="Assigned manager" className="sm:col-span-2">
          <Select
            items={Object.fromEntries(managers.map((m) => [m.id, m.name]))}
            value={values.managerId}
            onValueChange={(v) => v && set('managerId', v as ManagerId)}
          >
            <SelectTrigger id="client-manager" className={selectClass}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {managers.map((m) => (
                <SelectItem key={m.id} value={m.id}>
                  {m.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field id="client-notes" label="Notes" className="sm:col-span-2">
          <textarea
            id="client-notes"
            rows={3}
            value={values.notes}
            onChange={(e) => set('notes', e.target.value)}
            maxLength={1000}
            placeholder="Context, preferences, next steps…"
            className={`${inputClass} h-auto resize-none py-2.5 leading-relaxed`}
          />
        </Field>
      </div>

      <div className="flex flex-col-reverse gap-2 border-t border-border bg-muted/50 px-6 py-4 sm:flex-row sm:justify-end">
        <button
          type="button"
          onClick={onCancel}
          className="inline-flex h-10 items-center justify-center rounded-lg border border-border bg-card px-4 text-sm font-medium text-foreground transition-colors hover:bg-muted"
        >
          Cancel
        </button>
        <button
          type="submit"
          className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-(--shadow-lift) transition-all hover:bg-primary/90"
        >
          {editing ? 'Save Changes' : 'Save Client'}
        </button>
      </div>
    </form>
  )
}

export function ClientFormDialog({ open, onOpenChange, editing, onSubmit }: ClientFormDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[min(92dvh,760px)] flex-col gap-0 overflow-hidden rounded-2xl p-0 ring-border sm:max-w-2xl">
        <DialogHeader className="flex-row items-start gap-4 border-b border-border px-6 pt-6 pb-5">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary">
            <UserPlus className="size-5" strokeWidth={1.75} aria-hidden="true" />
          </span>
          <div className="flex flex-col gap-1">
            <DialogTitle className="text-lg font-semibold tracking-tight">
              {editing ? `Edit ${editing.name}` : 'Add new client'}
            </DialogTitle>
            <DialogDescription className="text-sm leading-relaxed text-muted-foreground">
              {editing ? 'Update contact details and pipeline status.' : 'Create a client record and assign an account manager.'}
            </DialogDescription>
          </div>
        </DialogHeader>
        {open ? <ClientForm key={editing?.id ?? 'new'} editing={editing} onSubmit={onSubmit} onCancel={() => onOpenChange(false)} /> : null}
      </DialogContent>
    </Dialog>
  )
}
