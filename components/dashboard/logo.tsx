export function LogoMark({ className = 'size-9' }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`relative flex shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground ${className}`}
    >
      <svg viewBox="0 0 24 24" className="size-5" fill="none">
        <circle cx="12" cy="12" r="7.5" stroke="currentColor" strokeOpacity="0.35" strokeWidth="2" />
        <path d="M12 4.5a7.5 7.5 0 0 1 7.5 7.5" stroke="var(--gold)" strokeWidth="2.25" strokeLinecap="round" />
        <circle cx="12" cy="12" r="2.25" fill="currentColor" />
      </svg>
    </span>
  )
}

export function Logo() {
  return (
    <div className="flex items-center gap-3">
      <LogoMark />
      <div className="flex flex-col leading-tight">
        <span className="text-[15px] font-bold tracking-tight text-foreground">
          BizOS <span className="text-gold">360</span>
        </span>
        <span className="text-[11px] font-medium text-muted-foreground">Business Operating System</span>
      </div>
    </div>
  )
}
