  import React, { useState, useCallback, useRef } from 'react'
import UploadView       from '/UploadView.jsx'
import SegmentationView from '/SegmentationView.jsx'
import DepthView        from '/DepthView.jsx'
import Model3DView      from '/Model3DView.jsx'
import CombinedView     from '/CombinedView.jsx'
import { LoadingOverlay, ErrorToast } from '/LoadingOverlay.jsx'
import { LogoMark }     from '/ui.jsx'
import { segmentImage, estimateDepth, generate3D, runCombinedAnalysis } from '/api.js'

// ── Nav config ─────────────────────────────────────────────────────────────
const VIEWS = [
  { key: 'upload', step: '01', label: 'Upload'        },
  { key: 'seg',    step: '02', label: 'Segmentation'  },
  { key: 'depth',  step: '03', label: 'Depth'         },
  { key: '3d',     step: '04', label: '3D'            },
  { key: 'all',    step: '05', label: 'All'           },
]

const API_LABELS = {
  seg:   'POST /api/segment',
  depth: 'POST /api/depth',
  '3d':  'POST /api/reconstruct',
  'all': 'POST /api/combined',
}

// ── App ─────────────────────────────────────────────────────────────────────
export default function App() {
  const [view, setView]       = useState('upload')
  const [fading, setFading]   = useState(false)
  const [nextView, setNextView] = useState(null)

  const [imageData,        setImageData]        = useState(null)
  const [segmentationData, setSegmentationData] = useState(null)
  const [depthData,        setDepthData]        = useState(null)
  const [reconstructionData, setReconstructionData] = useState(null)
  const [combinedData,     setCombinedData]     = useState(null)

  const [loading,     setLoading]     = useState(false)
  const [loadStage,   setLoadStage]   = useState(null)
  const [loadTitle,   setLoadTitle]   = useState('')
  const [error,       setError]       = useState(null)

  // Unlock gates
  const unlocked = {
    upload: true,
    seg:    !!imageData,
    depth:  !!segmentationData,
    '3d':   !!depthData,
    'all':  !!reconstructionData,
  }

  // Animated navigation
  const navigate = useCallback((target) => {
    if (target === view || fading || !unlocked[target]) return
    setFading(true)
    setNextView(target)
    setTimeout(() => {
      setView(target)
      setFading(false)
      setNextView(null)
    }, 220)
  }, [view, fading, unlocked])

  // ── Pipeline actions ──────────────────────────────────────────────────────
  const runSegmentation = useCallback(async () => {
    if (!imageData?.file) return
    setLoading(true); setLoadStage('segmenting'); setLoadTitle('Running SAM Segmentation'); setError(null)
    try {
      const res = await segmentImage(imageData.file)
      setSegmentationData(res)
      navigate('seg')
    } catch (e) { setError(e.message ?? 'Segmentation failed') }
    finally     { setLoading(false); setLoadStage(null) }
  }, [imageData, navigate])

  const runDepth = useCallback(async () => {
    if (!imageData?.file) return
    setLoading(true); setLoadStage('depth'); setLoadTitle('Estimating Depth'); setError(null)
    try {
      const res = await estimateDepth(imageData.file)
      setDepthData(res)
      navigate('depth')
    } catch (e) { setError(e.message ?? 'Depth estimation failed') }
    finally     { setLoading(false); setLoadStage(null) }
  }, [imageData, navigate])

  const runReconstruct = useCallback(async () => {
    if (!imageData?.file) return
    setLoading(true); setLoadStage('reconstruct'); setLoadTitle('Building 3D Model'); setError(null)
    try {
      const res = await generate3D(imageData.file)
      setReconstructionData(res)
      navigate('3d')
    } catch (e) { setError(e.message ?? '3D reconstruction failed') }
    finally     { setLoading(false); setLoadStage(null) }
  }, [imageData, navigate])

  const runCombined = useCallback(async () => {
    if (!imageData?.file) return
    setLoading(true); setLoadStage('combined'); setLoadTitle('Running Combined Analysis'); setError(null)
    try {
      const res = await runCombinedAnalysis(imageData.file)
      setCombinedData(res)
      navigate('all')
    } catch (e) { setError(e.message ?? 'Combined analysis failed') }
    finally     { setLoading(false); setLoadStage(null) }
  }, [imageData, navigate])

  const resetAll = useCallback(() => {
    setImageData(null); setSegmentationData(null); setDepthData(null); setReconstructionData(null); setCombinedData(null); setError(null)
    setView('upload')
  }, [])

  // Image reset also clears downstream
  const handleImageUpload = useCallback((data) => {
    setImageData(data)
    if (!data) { setSegmentationData(null); setDepthData(null); setReconstructionData(null); setCombinedData(null) }
  }, [])

  return (
    <div className="flex flex-col h-full bg-stone-50">

      {/* ── Navigation bar ── */}
      <nav className="flex items-center justify-between px-8 py-3.5 border-b border-stone-200
        bg-white/70 backdrop-blur-sm z-40 flex-shrink-0">

        {/* Logo */}
        <div className="flex items-center gap-3">
          <LogoMark />
          <span className="font-mono-dm text-[12px] font-medium text-stone-800 tracking-[0.15em]">MONO-SAM3D</span>
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-1">
          {VIEWS.map((v, i) => {
            const accessible = unlocked[v.key]
            const isActive   = view === v.key
            return (
              <React.Fragment key={v.key}>
                {i > 0 && (
                  <div className={`w-5 h-px mx-1 transition-colors duration-500
                    ${unlocked[VIEWS[i].key] ? 'bg-stone-300' : 'bg-stone-100'}`} />
                )}
                <button
                  onClick={() => navigate(v.key)}
                  disabled={!accessible}
                  className={`flex items-center gap-2 px-3.5 py-1.5 rounded-full font-mono-dm text-[11px]
                    tracking-[0.08em] transition-all duration-200 border-none outline-none
                    ${isActive
                      ? 'bg-stone-800 text-white cursor-pointer'
                      : accessible
                        ? 'text-stone-400 hover:text-stone-700 hover:bg-stone-100 cursor-pointer bg-transparent'
                        : 'text-stone-200 cursor-not-allowed bg-transparent'
                    }`}
                >
                  <span className={`text-[10px] ${isActive ? 'text-white/40' : 'text-stone-300'}`}>{v.step}</span>
                  {v.label}
                </button>
              </React.Fragment>
            )
          })}
        </div>

        {/* Right */}
        <div className="flex items-center gap-3">
          {imageData && (
            <button onClick={resetAll}
              className="font-mono-dm text-[11px] text-stone-300 hover:text-stone-500 transition-colors cursor-pointer bg-none border-none">
              reset
            </button>
          )}
          <div className="w-[7px] h-[7px] rounded-full bg-[#9aab9e] animate-pulse-slow" />
          <span className="font-mono-dm text-[11px] text-stone-300">demo mode</span>
        </div>
      </nav>

      {/* ── View content ── */}
      <div
        className="flex-1 relative overflow-hidden"
        style={{
          opacity:    fading ? 0 : 1,
          transform:  fading ? 'translateY(7px)' : 'translateY(0)',
          transition: fading
            ? 'opacity 220ms ease-in, transform 220ms ease-in'
            : 'opacity 420ms cubic-bezier(0.16,1,0.3,1), transform 420ms cubic-bezier(0.16,1,0.3,1)',
        }}
      >
        {view === 'upload' && (
          <UploadView
            imageData={imageData}
            onImageUpload={handleImageUpload}
            onRunSegmentation={runSegmentation}
            loading={loading}
          />
        )}
        {view === 'seg' && (
          <SegmentationView
            imageData={imageData}
            segmentationData={segmentationData}
            onRunDepth={runDepth}
            loading={loading}
          />
        )}
        {view === 'depth' && (
          <DepthView
            imageData={imageData}
            depthData={depthData}
            onGenerate3D={runReconstruct}
            loading={loading}
          />
        )}
        {view === '3d' && (
          <Model3DView
            reconstructionData={reconstructionData}
            onReset={resetAll}
            onRunCombined={runCombined}
          />
        )}
        {view === 'all' && (
          <CombinedView
            combinedData={{
              ...combinedData,
              imageUrl: imageData?.preview
            }}
            onReset={resetAll}
          />
        )}
      </div>

      {/* ── Status bar ── */}
      <div className="flex items-center justify-between px-8 py-2 border-t border-stone-100 bg-white/50 flex-shrink-0">
        <span className="font-mono-dm text-[10px] text-stone-300">
          SAM + Depth-Anything-V2 + MonoDepth3D
        </span>
        <div className="flex items-center gap-5">
          {Object.entries(API_LABELS).map(([k, label]) => (
            <div key={k} className={`flex items-center gap-1.5 transition-opacity duration-400 ${view === k ? 'opacity-100' : 'opacity-20'}`}>
              <div className="w-[5px] h-[5px] rounded-full bg-[#9aab9e]" />
              <span className="font-mono-dm text-[10px] text-stone-400">{label}</span>
            </div>
          ))}
        </div>
      </div>

      {/* ── Overlays ── */}
      <LoadingOverlay visible={loading} title={loadTitle} stage={loadStage} />
      <ErrorToast error={error} onDismiss={() => setError(null)} />
    </div>
  )
}
