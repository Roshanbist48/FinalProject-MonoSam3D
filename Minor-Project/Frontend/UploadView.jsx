import React, { useState, useRef, useCallback } from 'react'
import { PrimaryButton, ArrowRight } from './ui.jsx'

export default function UploadView({ imageData, onImageUpload, onRunSegmentation, loading }) {
  const [dragging, setDragging] = useState(false)
  const fileRef = useRef()

  const loadFile = useCallback((file) => {
    if (!file || !file.type.startsWith('image/')) return
    const preview = URL.createObjectURL(file)
    onImageUpload({ file, preview, name: file.name, size: file.size })
  }, [onImageUpload])

  const onDrop = (e) => {
    e.preventDefault(); setDragging(false)
    loadFile(e.dataTransfer.files[0])
  }

  const fmtSize = (b) => b < 1048576 ? `${Math.round(b / 1024)} KB` : `${(b / 1048576).toFixed(1)} MB`

  return (
    <div className="flex flex-col items-center justify-center h-full px-8 animate-fade-up">
      {/* Header */}
      <div className="text-center mb-10">
        <h2 className="font-display text-5xl font-light text-stone-800 leading-none tracking-tight">Input Image</h2>
        <p className="font-mono-dm text-[10px] tracking-[0.2em] uppercase text-stone-400 mt-2">step 01 — source</p>
      </div>

      {!imageData ? (
        /* ── Drop zone ── */
        <>
          <div
            onDrop={onDrop}
            onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
            onDragLeave={() => setDragging(false)}
            onClick={() => fileRef.current.click()}
            className={`relative w-full max-w-2xl aspect-video rounded-2xl border flex flex-col items-center justify-center
              transition-all duration-300 overflow-hidden cursor-pointer group
              ${dragging ? 'border-stone-400 bg-stone-100 scale-[1.01]' : 'border-stone-200 bg-stone-50 hover:border-stone-300 hover:bg-white'}`}
          >
            {/* Grid background */}
            <svg className="absolute inset-0 w-full h-full opacity-30 pointer-events-none" xmlns="http://www.w3.org/2000/svg">
              <defs>
                <pattern id="grid" width="32" height="32" patternUnits="userSpaceOnUse">
                  <path d="M 32 0 L 0 0 0 32" fill="none" stroke="#d6d3d1" strokeWidth="0.5" />
                </pattern>
              </defs>
              <rect width="100%" height="100%" fill="url(#grid)" />
            </svg>

            <div className="relative z-10 flex flex-col items-center gap-4">
              <div className={`w-[52px] h-[52px] rounded-full border flex items-center justify-center bg-white
                transition-all duration-300
                ${dragging ? 'border-stone-400' : 'border-stone-200 group-hover:border-stone-300'}`}>
                <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
                  <path d="M9 3v10M4 8l5-5 5 5" stroke="#78716c" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round" />
                  <path d="M2 14h14" stroke="#78716c" strokeWidth="1" strokeLinecap="round" />
                </svg>
              </div>
              <div className="text-center">
                <p className="text-stone-500 text-sm mb-1">
                  {dragging ? 'Release to upload' : 'Drag & drop or click to upload'}
                </p>
                <p className="font-mono-dm text-[11px] text-stone-400">PNG · JPG · WEBP</p>
              </div>
            </div>

            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => loadFile(e.target.files[0])} />
          </div>
          <p className="font-mono-dm text-[10px] text-stone-300 tracking-wider mt-6">
            supports any photographic or synthetic image
          </p>
        </>
      ) : (
        /* ── Preview ── */
        <div className="w-full max-w-2xl animate-fade-up">
          <div className="relative rounded-2xl overflow-hidden bg-stone-100 aspect-video">
            <img src={imageData.preview} alt="Uploaded" className="w-full h-full object-contain" />
            <button
              onClick={() => onImageUpload(null)}
              className="absolute top-3 right-3 w-8 h-8 rounded-full bg-white/85 backdrop-blur-sm border border-stone-200
                flex items-center justify-center hover:bg-white transition-all duration-200 shadow-sm cursor-pointer"
            >
              <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
                <path d="M1 1l8 8M9 1L1 9" stroke="#78716c" strokeWidth="1.2" strokeLinecap="round" />
              </svg>
            </button>
          </div>

          {/* Meta */}
          <div className="flex items-center justify-between mt-3 px-1">
            <div className="flex items-center gap-2.5">
              <div className="w-1.5 h-1.5 rounded-full bg-[#9aab9e]" />
              <span className="font-mono-dm text-[11px] text-stone-500 truncate max-w-xs">{imageData.name}</span>
            </div>
            <span className="font-mono-dm text-[11px] text-stone-400">{fmtSize(imageData.size)}</span>
          </div>

          {/* Action */}
          <div className="flex justify-center mt-8">
            <PrimaryButton onClick={onRunSegmentation} loading={loading} loadingText="Processing…">
              <span>Run Segmentation</span>
              <ArrowRight />
            </PrimaryButton>
          </div>
        </div>
      )}
    </div>
  )
}
