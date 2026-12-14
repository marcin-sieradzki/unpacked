import { Button } from '@ui-sdk/react/button'
import { Field, FieldError, FieldLabel } from '@ui-sdk/react/field'
import { Input } from '@ui-sdk/react/input'
import { useState, type FormEvent } from 'react'
import { field } from '../copy.ts'
import { cn } from './cn.ts'
import { Icon } from './icons.tsx'

type Variant = 'hero' | 'header' | 'bar'

const SIZES: Record<Variant, { input: string; icon: string; iconSize: number }> = {
  hero: {
    input: 'h-14 rounded-[18px] pl-[46px] pr-[58px] text-base md:pr-[112px]',
    icon: 'left-[17px] top-[19px]',
    iconSize: 18,
  },
  header: {
    input: 'h-11 rounded-[22px] pl-10 pr-3.5 text-sm',
    icon: 'left-[15px] top-[14px]',
    iconSize: 16,
  },
  bar: { input: 'h-12 rounded-3xl pl-[42px] pr-3.5 text-base', icon: 'left-4 top-4', iconSize: 16 },
}

/** The wallet address field: Look it up in the hero, a compact field once a Wallet is loaded. */
export function AddressField({
  variant,
  initial = '',
  invalid = false,
  error = field.invalid,
  onLookUp,
  className,
}: {
  variant: Variant
  initial?: string
  invalid?: boolean
  /** What to say when it is invalid; that it is not an address unless told otherwise. */
  error?: string
  onLookUp: (input: string) => void
  className?: string
}) {
  const [value, setValue] = useState(initial)
  const size = SIZES[variant]
  const filled = value.trim().length > 0
  const hero = variant === 'hero'

  function submit(event: FormEvent) {
    event.preventDefault()
    if (filled) onLookUp(value)
  }

  return (
    <form onSubmit={submit} className={cn('w-full', className)} role="search">
      <Field invalid={invalid} className="flex flex-col">
        <FieldLabel
          className={cn(hero ? 'mb-1.5 ml-0.5 text-[13.5px] font-semibold text-text' : 'sr-only')}
        >
          {field.label}
        </FieldLabel>
        <div className={cn('relative w-full', hero && 'max-w-[560px]')}>
          <Icon
            name="search"
            size={size.iconSize}
            strokeWidth={2.2}
            className={cn('pointer-events-none absolute text-muted', size.icon)}
          />
          <Input
            value={value}
            onValueChange={setValue}
            placeholder={field.placeholder}
            autoComplete="off"
            spellCheck={false}
            className={cn(
              'w-full border border-field bg-well font-text text-text placeholder:text-muted',
              'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
              size.input,
            )}
          />
          {hero && (
            <Button
              type="submit"
              disabled={!filled}
              aria-label={field.lookUp}
              className={cn(
                'absolute right-1.5 top-1.5 grid h-11 min-w-11 place-items-center rounded-[13px] border px-0 text-sm font-semibold md:px-4',
                filled
                  ? 'cursor-pointer border-accent bg-accent-soft text-accent-text'
                  : 'cursor-not-allowed border-transparent bg-off text-off-ink',
              )}
            >
              <span className="hidden md:inline">{field.lookUp}</span>
              <Icon name="arrow" strokeWidth={2.4} className="md:hidden" />
            </Button>
          )}
        </div>
        <FieldError match={invalid} className="mt-2 ml-0.5 text-[13.5px] font-semibold text-neg">
          {error}
        </FieldError>
      </Field>
    </form>
  )
}
