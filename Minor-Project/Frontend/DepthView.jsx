import React, { useState, useRef, useEffect } from 'react'
import { ViewHeader, Sidebar, StatPill, PrimaryButton, ArrowRight } from './ui.jsx'

// Turbo colormap approximation
function turbo(t) {
  const clamp = (v) => Math.max(0, Math.min(255, Math.floor(v)))
  return [
    clamp(34.61 + t * (1172.33 - t * (10793.56 - t * (33300.12 - t * (38394.49 - t * 14825.05))))),
    clamp(23.31 + t * (557.33  + t * (1225.33  - t * (3574.96  - t * (1073.77  + t * 707.56))))),
    clamp(27.2  + t * (3211.1  - t * (15327.97 - t * (27814    - t * (22569.18 - t * 6838.66))))),
  ]
}

const TURBO_GRADIENT = 'linear-gradient(90deg,#30123b,#4145ab,#4675ed,#39a2fc,#1bcfd4,#24eca6,#61fc6c,#aef05a,#e2dd37,#f3903f,#e95428,#c92b05)'

export default function DepthView({ imageData, depthData, onGenerate3D, loading }) {
  const [colormap, setColormap]     = useState('turbo')
  const [showOriginal, setShowOrig] = useState(false)
  const canvasRef = useRef()

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !imageData?.preview) return
    const ctx = canvas.getContext('2d')

    if (showOriginal) {
      const img = new Image()
      img.onload = () => { canvas.width = img.naturalWidth; canvas.height = img.naturalHeight; ctx.drawImage(img, 0, 0) }
      img.src = imageData.preview
      return
    }

    if (!depthData?.depth_map) return

    const depthMap = depthData.depth_map
    const H = depthMap.length
    const W = depthMap[0].length
    canvas.width = W; canvas.height = H
    const id = ctx.createImageData(W, H)
    
    // Normalize depth values
    const minDepth = depthData.min_depth
    const maxDepth = depthData.max_depth
    const range = maxDepth - minDepth
    
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const depthValue = depthMap[y][x]
        const t = Math.max(0, Math.min(1, (depthValue - minDepth) / range))
        const idx = (y * W + x) * 4
        if (colormap === 'grayscale') {
          const v = Math.floor(t * 255)
          id.data[idx] = v; id.data[idx + 1] = v; id.data[idx + 2] = v
        } else {
          const [r, g, b] = turbo(t)
          id.data[idx] = r; id.data[idx + 1] = g; id.data[idx + 2] = b
        }
        id.data[idx + 3] = 255
      }
    }
    ctx.putImageData(id, 0, 0)
  }, [imageData, depthData, colormap, showOriginal])

  const dd = depthData?.depthData
  const stats = depthData?.stats

  return (
    <div className="flex h-full animate-fade-up">
      {/* ── Main ── */}
      <div className="flex-1 flex flex-col items-center justify-center px-8 py-7 min-w-0">
        <div className="w-full max-w-[700px]">
          <ViewHeader
            title="Depth Map"
            subtitle="step 03 — metric depth"
            controls={
              <div className="flex items-center gap-3">
                {/* Colormap switcher */}
                <div className="flex bg-stone-100 rounded-full p-[3px] gap-0.5">
                  {['turbo', 'grayscale'].map((m) => (
                    <button key={m} onClick={() => setColormap(m)}
                      className={`px-3 py-1 rounded-full font-mono-dm text-[11px] transition-all duration-200 border-none cursor-pointer
                        ${colormap === m ? 'bg-white text-stone-700 shadow-sm' : 'text-stone-400 hover:text-stone-600 bg-transparent'}`}>
                      {m}
                    </button>
                  ))}
                </div>
                {/* Original toggle */}
                <button onClick={() => setShowOrig(v => !v)}
                  className={`flex items-center gap-2 px-3 py-1 rounded-full border font-mono-dm text-[11px]
                    transition-all duration-200 cursor-pointer
                    ${showOriginal ? 'border-stone-400 text-stone-600 bg-stone-50' : 'border-stone-200 text-stone-400 hover:border-stone-300 bg-transparent'}`}>
                  <div className={`w-1.5 h-1.5 rounded-full ${showOriginal ? 'bg-stone-500' : 'bg-stone-300'}`} />
                  original
                </button>
              </div>
            }
          />

          {/* Canvas */}
          <div className="rounded-[18px] overflow-hidden bg-stone-900">
            <canvas ref={canvasRef} className="w-full h-auto block" style={{ maxHeight: '50vh' }} />
          </div>

          {/* Depth scale bar */}
          {!showOriginal && dd && (
            <div className="flex items-center gap-2.5 mt-3 px-0.5">
              <span className="font-mono-dm text-[10px] text-stone-400">{dd.min_depth.toFixed(2)}m</span>
              <div className="flex-1 h-[5px] rounded-full"
                style={{ background: colormap === 'turbo' ? TURBO_GRADIENT : 'linear-gradient(90deg,#000,#fff)' }} />
              <span className="font-mono-dm text-[10px] text-stone-400">{dd.max_depth.toFixed(2)}m</span>
            </div>
          )}

          {/* Stats */}
          {stats && (
            <div className="flex items-center gap-5 mt-3 px-0.5">
              <StatPill label="model" value={stats.model} />
              {dd && <StatPill label="mean"  value={`${dd.mean_depth.toFixed(2)}m`} />}
              <StatPill label="time"  value={`${stats.processing_time_ms}ms`} />
            </div>
          )}

          {/* CTA */}
          <div className="flex justify-center mt-7">
            <PrimaryButton onClick={onGenerate3D} loading={loading} loadingText="Reconstructing…">
              <span>Generate 3D</span>
              <ArrowRight />
            </PrimaryButton>
          </div>
        </div>
      </div>

      {/* ── Sidebar ── */}
      <Sidebar title="Depth Stats">
        {dd && (
          <div className="flex flex-col gap-3 mb-6">
            {[
              { label: 'min',  value: `${dd.min_depth}m`,  pct: 5 },
              { label: 'mean', value: `${dd.mean_depth}m`, pct: 45 },
              { label: 'max',  value: `${dd.max_depth}m`,  pct: 100 },
            ].map(({ label, value, pct }) => (
              <div key={label}>
                <div className="flex justify-between mb-1">
                  <span className="font-mono-dm text-[10px] text-stone-400">{label}</span>
                  <span className="font-mono-dm text-[10px] text-stone-600">{value}</span>
                </div>
                <div className="h-[2px] bg-stone-100 rounded-full">
                  <div className="h-full bg-stone-400 rounded-full transition-all duration-700" style={{ width: `${pct}%` }} />
                </div>
              </div>
            ))}
          </div>
        )}

        <p className="font-mono-dm text-[10px] uppercase tracking-[0.18em] text-stone-400 mb-2 mt-2">Resolution</p>
        {dd?.resolution && (
          <span className="font-mono-dm text-[11px] text-stone-600">
            {dd.resolution.width} × {dd.resolution.height}
          </span>
        )}
      </Sidebar>
    </div>
  )
}
