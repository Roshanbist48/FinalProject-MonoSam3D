import React, { useState, useCallback, useRef } from 'react'

export function LogoMark() {
  return (
    <div className="relative w-[22px] h-[22px] flex-shrink-0">
      <div className="absolute inset-0 rounded-full border border-stone-800" />
      <div className="absolute inset-[6px] rounded-full bg-stone-800" />
    </div>
  )
}

export function ArrowRight({ className = '' }) {
  return (
    <svg width="13" height="13" viewBox="0 0 13 13" fill="none" className={className}>
      <path d="M2 6.5h9M8 3l3.5 3.5L8 10" stroke="currentColor" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function Toggle({ on, onClick, size = 'md' }) {
  const w = size === 'sm' ? 'w-8' : 'w-10'
  const h = size === 'sm' ? 'h-4' : 'h-5'
  const tw = size === 'sm' ? 'w-[11px] h-[11px]' : 'w-[14px] h-[14px]'
  const onLeft = size === 'sm' ? 'left-[18px]' : 'left-[21px]'
  return (
    <button
      onClick={onClick}
      className={`relative ${w} ${h} rounded-full transition-colors duration-300 border-none outline-none
        ${on ? 'bg-stone-700' : 'bg-stone-200'}`}
    >
      <div className={`absolute top-[3px] ${tw} rounded-full bg-white shadow-sm transition-all duration-300
        ${on ? onLeft : 'left-[3px]'}`} />
    </button>
  )
}

export function PrimaryButton({ onClick, disabled, loading, loadingText, children }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled || loading}
      className={`flex items-center gap-3 px-7 py-3 rounded-full border text-sm tracking-wide transition-all duration-250 font-sans font-light
        ${loading || disabled
          ? 'border-stone-200 text-stone-400 bg-stone-50 cursor-not-allowed'
          : 'border-stone-800 text-stone-800 bg-white hover:bg-stone-800 hover:text-white active:scale-[0.98] cursor-pointer'
        }`}
    >
      {loading ? (
        <>
          <div className="w-3.5 h-3.5 border border-stone-300 border-t-stone-500 rounded-full animate-spin-cw" />
          <span>{loadingText ?? 'Processing…'}</span>
        </>
      ) : children}
    </button>
  )
}

export function StatPill({ label, value }) {
  return (
    <div className="flex items-center gap-2">
      <span className="font-mono-dm text-[10px] text-stone-400">{label}</span>
      <span className="font-mono-dm text-[10px] text-stone-600 bg-stone-100 px-2.5 py-0.5 rounded-full">{value}</span>
    </div>
  )
}

export function ViewHeader({ title, subtitle, controls }) {
  return (
    <div className="flex items-end justify-between w-full mb-5">
      <div>
        <h2 className="font-display text-[38px] font-light text-stone-800 leading-none tracking-tight">{title}</h2>
        <p className="font-mono-dm text-[10px] tracking-[0.2em] uppercase text-stone-400 mt-1.5">{subtitle}</p>
      </div>
      {controls && <div className="flex items-center gap-3">{controls}</div>}
    </div>
  )
}

export function Sidebar({ title, children }) {
  return (
    <div className="w-52 border-l border-stone-100 py-7 px-5 flex flex-col overflow-y-auto flex-shrink-0">
      <p className="font-mono-dm text-[10px] uppercase tracking-[0.18em] text-stone-400 mb-4">{title}</p>
      {children}
    </div>
  )
}
