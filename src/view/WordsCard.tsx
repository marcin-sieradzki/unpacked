import { Button } from '@ui-sdk/react/button'
import { useState } from 'react'
import { words } from '../copy.ts'
import { cn } from './cn.ts'

export function WordsCard() {
  const [picked, setPicked] = useState(0)
  const word = words.list[picked] ?? words.list[0]!
  return (
    <section
      aria-labelledby="words"
      className="bg-card rounded-[22px] border border-line px-3.5 py-4 shadow-card backdrop-blur-[16px] md:px-5 md:pt-[18px] md:pb-5"
    >
      <h2 id="words" className="m-0 font-figure text-xl font-semibold tracking-[-0.01em]">
        {words.title}
      </h2>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {words.list.map((entry, index) => (
          <Button
            key={entry.word}
            aria-pressed={index === picked}
            onClick={() => setPicked(index)}
            className={cn(
              'min-h-11 rounded-full border px-3.5 text-[13.5px] font-semibold',
              index === picked
                ? 'border-accent bg-accent-soft text-accent-text'
                : 'border-line-2 bg-transparent text-text',
            )}
          >
            {entry.word}
          </Button>
        ))}
      </div>
      <p
        aria-live="polite"
        className="mt-3 mb-0 rounded-2xl border border-line bg-well px-4 py-3.5 text-[15px] leading-[1.55]"
      >
        <span className="font-semibold">{word.word}.</span> {word.text}
      </p>
    </section>
  )
}
