import React, { useRef, useMemo, useState, Suspense, useEffect } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { OrbitControls, PerspectiveCamera, Grid } from '@react-three/drei'
import * as THREE from 'three'
import { Toggle } from './ui.jsx'

// ── Point Cloud mesh ────────────────────────────────────────────────────────
function PointCloud({ points, segColors }) {
  const ref = useRef()

  const { positions, colors } = useMemo(() => {
    if (!points?.length) return { positions: new Float32Array(0), colors: new Float32Array(0) }
    const pos = new Float32Array(points.length * 3)
    const col = new Float32Array(points.length * 3)
    points.forEach((p, i) => {
      pos[i * 3]     = p.x
      pos[i * 3 + 1] = p.y
      pos[i * 3 + 2] = p.z
      col[i * 3]     = segColors ? p.sr : p.dr
      col[i * 3 + 1] = segColors ? p.sg : p.dg
      col[i * 3 + 2] = segColors ? p.sb : p.db
    })
    return { positions: pos, colors: col }
  }, [points, segColors])

  useFrame(({ clock }) => {
    if (ref.current) ref.current.rotation.y = Math.sin(clock.elapsedTime * 0.1) * 0.04
  })

  if (!points?.length) return null

  return (
    <points ref={ref}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
        <bufferAttribute attach="attributes-color"    args={[colors, 3]} />
      </bufferGeometry>
      <pointsMaterial size={0.028} vertexColors sizeAttenuation transparent opacity={0.93} />
    </points>
  )
}

// ── Main component ──────────────────────────────────────────────────────────
export default function Model3DView({ reconstructionData, onReset, onRunCombined }) {
  const [segColors, setSegColors] = useState(false)
  const points = reconstructionData?.pointCloud ?? []
  const stats  = reconstructionData?.stats

  return (
    <div className="flex flex-col h-full animate-fade-up">

      {/* Top bar */}
      <div className="flex items-center justify-between px-8 py-4 border-b border-stone-100 flex-shrink-0">
        <div>
          <h2 className="font-display text-[30px] font-light text-stone-800 leading-none tracking-tight">
            3D Reconstruction
          </h2>
          <p className="font-mono-dm text-[10px] tracking-[0.2em] uppercase text-stone-400 mt-1.5">
            step 04 — point cloud
          </p>
        </div>

        <div className="flex items-center gap-4">
          {/* Seg colours toggle */}
          <div className="flex items-center gap-2.5">
            <span className="font-mono-dm text-[11px] text-stone-400">seg. colors</span>
            <Toggle on={segColors} onClick={() => setSegColors(v => !v)} size="sm" />
          </div>

          {/* Point count badge */}
          {stats && (
            <div className="font-mono-dm text-[11px] text-stone-400 bg-stone-50 px-3 py-1 rounded-full">
              {stats.num_points.toLocaleString()} pts
            </div>
          )}

          {/* Reset */}
          <button
            onClick={onReset}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-stone-200
              font-mono-dm text-[11px] text-stone-500 hover:border-stone-300 hover:text-stone-700
              transition-all duration-200 cursor-pointer bg-white"
          >
            <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
              <path d="M5 1C2.8 1 1 2.8 1 5s1.8 4 4 4 4-1.8 4-4" stroke="currentColor" strokeWidth="1" strokeLinecap="round" />
              <path d="M7 1l1.5 1.5L7 4" stroke="currentColor" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            reset
          </button>

          {/* Combined Analysis */}
          <button
            onClick={onRunCombined}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-stone-800 text-white
              font-mono-dm text-[11px] hover:bg-stone-700 transition-all duration-200 cursor-pointer"
          >
            <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
              <path d="M1 5h8M5 1v8" stroke="currentColor" strokeWidth="1" strokeLinecap="round" />
            </svg>
            combined
          </button>
        </div>
      </div>

      {/* 3-D Viewport */}
      <div className="flex-1 relative bg-stone-50">

        {/* Axis legend */}
        <div className="absolute top-4 left-4 z-10 flex flex-col gap-1.5 pointer-events-none">
          {[['#c4846a','X'],['#9aab9e','Y'],['#a8b8c4','Z']].map(([color, label]) => (
            <div key={label} className="flex items-center gap-1.5">
              <div className="w-3.5 h-px" style={{ background: color }} />
              <span className="font-mono-dm text-[10px]" style={{ color }}>{label}</span>
            </div>
          ))}
        </div>

        {/* Interaction hints */}
        <div className="absolute bottom-5 left-1/2 -translate-x-1/2 z-10 flex items-center gap-4
          px-5 py-2.5 bg-white/85 backdrop-blur-md rounded-full border border-stone-100 shadow-sm">
          {[['↺','drag to rotate'],['⊕','scroll to zoom'],['⊹','right click to pan']].map(([icon, label], i) => (
            <React.Fragment key={label}>
              {i > 0 && <div className="w-px h-3 bg-stone-200" />}
              <div className="flex items-center gap-1.5">
                <span className="text-stone-500 text-sm leading-none">{icon}</span>
                <span className="font-mono-dm text-[10px] text-stone-400">{label}</span>
              </div>
            </React.Fragment>
          ))}
        </div>

        <Canvas
          style={{ width: '100%', height: '100%' }}
          dpr={[1, 2]}
          onCreated={({ gl }) => gl.setClearColor('#fafaf9')}
        >
          <PerspectiveCamera makeDefault position={[0, 0, 6]} fov={45} />
          <OrbitControls
            enablePan
            enableZoom
            enableRotate
            mouseButtons={{ LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN }}
            minDistance={1.5}
            maxDistance={14}
          />
          <ambientLight intensity={0.7} />
          <directionalLight position={[5, 5, 5]} intensity={0.4} />
          <Suspense fallback={null}>
            <PointCloud points={points} segColors={segColors} />
          </Suspense>
          <gridHelper args={[8, 20, '#e7e5e4', '#f5f5f4']} position={[0, -1.8, 0]} />
        </Canvas>
      </div>
    </div>
  )
}
