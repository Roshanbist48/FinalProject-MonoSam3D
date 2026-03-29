import React, { useEffect, useRef } from 'react'

const STAGES = [
  { key: 'segmenting', label: 'Encoding image patches' },
  { key: 'depth',      label: 'Running Depth-Anything-V2' },
  { key: 'reconstruct',label: 'Lifting pixels to 3D space' },
]

export function LoadingOverlay({ visible, title = 'Processing', stage }) {
  const fillRef = useRef()

  useEffect(() => {
    if (visible && fillRef.current) {
      fillRef.current.style.width = '0%'
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          if (fillRef.current) fillRef.current.style.width = '85%'
        })
      })
    }
  }, [visible])

  if (!visible) return null

  const activeIdx = STAGES.findIndex(s => s.key === stage)

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-stone-50/88 backdrop-blur-[10px] animate-fade-up">
      {/* Dual ring spinner */}
      <div className="relative w-14 h-14 mb-7">
        <div className="absolute inset-0 rounded-full border border-stone-200" />
        <div className="absolute inset-0 rounded-full border border-transparent border-t-stone-700 animate-spin-cw" />
        <div className="absolute inset-2 rounded-full border border-stone-100" />
        <div className="absolute inset-2 rounded-full border border-transparent border-t-stone-400 animate-spin-ccw" />
      </div>

      <p className="font-display text-[28px] font-light text-stone-700 mb-1.5">{title}</p>
      <p className="font-mono-dm text-[10px] tracking-[0.2em] uppercase text-stone-400 mb-7">please wait</p>

      {/* Progress bar */}
      <div className="w-40 h-px bg-stone-100 rounded-full overflow-hidden">
        <div
          ref={fillRef}
          className="h-full bg-stone-600 rounded-full"
          style={{ width: '0%', transition: 'width 2.5s cubic-bezier(0.16,1,0.3,1)' }}
        />
      </div>

      {/* Stage dots */}
      <div className="flex items-center gap-3 mt-7">
        {STAGES.map((s, i) => (
          <React.Fragment key={s.key}>
            <div className={`w-1.5 h-1.5 rounded-full transition-all duration-400
              ${i === activeIdx ? 'bg-stone-700 scale-125' : 'bg-stone-200'}`} />
            {i < STAGES.length - 1 && <div className="w-7 h-px bg-stone-100" />}
          </React.Fragment>
        ))}
      </div>
      <p className="font-mono-dm text-[10px] text-stone-400 mt-2.5 h-4">
        {STAGES[activeIdx]?.label ?? ''}
      </p>
    </div>
  )
}

export function ErrorToast({ error, onDismiss }) {
  useEffect(() => {
    if (!error) return
    const t = setTimeout(onDismiss, 4500)
    return () => clearTimeout(t)
  }, [error, onDismiss])

  if (!error) return null

  return (
    <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 animate-fade-up">
      <div className="flex items-center gap-3.5 px-4 py-3 bg-white border border-stone-200 rounded-2xl shadow-lg shadow-stone-100/80 min-w-[280px]">
        <div className="w-6 h-6 rounded-full bg-rose-50 flex items-center justify-center flex-shrink-0 text-[11px]">⚠</div>
        <div className="min-w-0">
          <p className="text-stone-700 text-xs font-medium">Error</p>
          <p className="font-mono-dm text-[10px] text-stone-400 truncate">{error}</p>
        </div>
        <button onClick={onDismiss} className="ml-auto text-stone-300 hover:text-stone-500 transition-colors text-base leading-none cursor-pointer">×</button>
      </div>
    </div>
  )
}
