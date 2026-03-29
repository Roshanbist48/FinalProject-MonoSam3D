import React, { useRef, useMemo, useState, Suspense } from 'react'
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

// ── Depth Visualization ────────────────────────────────────────────────────
function DepthVisualization({ depthMap, width, height }) {
  const canvas = useRef(null)
  
  React.useEffect(() => {
    if (!canvas.current || !depthMap || depthMap.length === 0) return
    
    try {
      const ctx = canvas.current.getContext('2d')
      
      // Flatten if 2D array
      let flatDepth = depthMap
      if (depthMap[0] && Array.isArray(depthMap[0])) {
        flatDepth = depthMap.flat()
      }
      
      const h = depthMap.length || height
      const w = flatDepth.length / h || width
      
      // Create image for grayscale visualization
      const imageData = ctx.createImageData(w, h)
      const data = imageData.data
      
      const depthMin = Math.min(...flatDepth)
      const depthMax = Math.max(...flatDepth)
      const range = depthMax - depthMin + 1e-8
      
      for (let i = 0; i < flatDepth.length; i++) {
        const normalized = (flatDepth[i] - depthMin) / range
        const value = Math.floor(normalized * 255)
        data[i * 4]     = value      // R
        data[i * 4 + 1] = value      // G
        data[i * 4 + 2] = value      // B
        data[i * 4 + 3] = 255        // A
      }
      
      ctx.putImageData(imageData, 0, 0)
    } catch (e) {
      console.error('Depth visualization error:', e)
    }
  }, [depthMap, width, height])

  // Calculate canvas size based on depth map dimensions
  const h = depthMap?.length || height || 100
  const flatDepth = depthMap?.[0]?.length !== undefined ? depthMap[0].length : depthMap?.length || 100
  
  return (
    <div className="w-full h-full flex items-center justify-center">
      <canvas ref={canvas} width={flatDepth} height={h} className="max-w-full max-h-full" />
    </div>
  )
}

// ── RLE Decoder ────────────────────────────────────────────────────────────
function decodeRLE(rle, width, height) {
  const mask = new Uint8Array(width * height)
  let idx = 0
  let pixelVal = 0
  
  for (let i = 0; i < rle.length; i++) {
    const count = rle[i]
    for (let j = 0; j < count; j++) {
      mask[idx++] = pixelVal
    }
    pixelVal = pixelVal === 1 ? 0 : 1
  }
  
  return mask
}

function getColor(i, total) {
  const colors = [
    { r: 201, g: 180, b: 154 },
    { r: 154, g: 171, b: 158 },
    { r: 168, g: 184, b: 196 },
    { r: 196, g: 132, b: 106 },
    { r: 180, g: 160, b: 200 },
  ]
  return colors[i % colors.length]
}

// ── Mask Overlay Visualization ────────────────────────────────────────────
function MaskVisualization({ imageData, masks }) {
  const canvas = useRef(null)

  React.useEffect(() => {
    if (!canvas.current || !imageData || !masks || masks.length === 0) return
    
    try {
      const ctx = canvas.current.getContext('2d')
      const img = new Image()
      img.src = imageData
      img.onload = () => {
        // Set canvas size to image size
        canvas.current.width = img.naturalWidth
        canvas.current.height = img.naturalHeight
        
        // Draw base image
        ctx.drawImage(img, 0, 0)
        
        // Draw segmentation masks for each object
        masks.forEach((mask, i) => {
          const { r, g, b } = mask.color || getColor(i, masks.length)
          
          /* ---- If backend returns RLE encoded masks ---- */
          if (mask.maskRLE) {
            const decodedMask = decodeRLE(mask.maskRLE, mask.width, mask.height)
            
            // Create imageData with MASK dimensions
            const maskImageData = ctx.createImageData(mask.width, mask.height)
            
            for (let j = 0; j < decodedMask.length; j++) {
              if (decodedMask[j] > 0) {
                const idx = j * 4
                maskImageData.data[idx] = r
                maskImageData.data[idx + 1] = g
                maskImageData.data[idx + 2] = b
                maskImageData.data[idx + 3] = 120  // Semi-transparent
              }
            }
            
            // Put data on temporary canvas and scale to main canvas
            const tempCanvas = document.createElement('canvas')
            tempCanvas.width = mask.width
            tempCanvas.height = mask.height
            const tempCtx = tempCanvas.getContext('2d')
            tempCtx.putImageData(maskImageData, 0, 0)
            
            // Draw scaled to the main canvas
            ctx.drawImage(tempCanvas, 0, 0, mask.width, mask.height, 0, 0, canvas.current.width, canvas.current.height)
          }
          
          /* ---- If backend returns pixel masks ---- */
          else if (mask.pixels) {
            const maskCanvas = document.createElement('canvas')
            maskCanvas.width = canvas.current.width
            maskCanvas.height = canvas.current.height
            
            const maskCtx = maskCanvas.getContext('2d')
            const maskImageData = maskCtx.createImageData(canvas.current.width, canvas.current.height)
            
            for (let j = 0; j < mask.pixels.length; j++) {
              if (mask.pixels[j] > 0) {
                const idx = j * 4
                maskImageData.data[idx] = r
                maskImageData.data[idx + 1] = g
                maskImageData.data[idx + 2] = b
                maskImageData.data[idx + 3] = 120  // Semi-transparent
              }
            }
            
            maskCtx.putImageData(maskImageData, 0, 0)
            ctx.drawImage(maskCanvas, 0, 0)
          }
          
          /* ---- If backend only returns bounding boxes ---- */
          else if (mask.bbox) {
            const { x, y, w, h } = mask.bbox
            
            ctx.strokeStyle = `rgba(${r},${g},${b},1)`
            ctx.lineWidth = 2
            ctx.strokeRect(x, y, w, h)
          }
        })
      }
      img.onerror = () => console.error('Could not load image')
    } catch (e) {
      console.error('Mask visualization error:', e)
    }
  }, [imageData, masks])

  return <canvas ref={canvas} className="w-full h-full block" style={{ objectFit: 'contain' }} />
}

// ── Main CombinedView Component ────────────────────────────────────────────
export default function CombinedView({ combinedData, onReset }) {
  const [segColors, setSegColors] = useState(false)
  
  if (!combinedData) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center">
          <div className="text-stone-400 text-lg mb-4">No combined analysis data</div>
          <button
            onClick={onReset}
            className="px-4 py-2 bg-stone-800 text-white rounded-lg hover:bg-stone-700 transition-colors"
          >
            Start Over
          </button>
        </div>
      </div>
    )
  }

  const masks = combinedData.segmentation?.masks ?? []
  const depth = combinedData.depth ?? {}
  const pointCloud = combinedData.pointCloud?.points ?? []
  const stats = combinedData.pointCloud?.stats ?? {}

  return (
    <div className="flex flex-col h-full bg-stone-50">
      
      {/* Header */}
      <div className="flex items-center justify-between px-8 py-4 border-b border-stone-100 flex-shrink-0">
        <div>
          <h2 className="font-display text-[30px] font-light text-stone-800 leading-none tracking-tight">
            Complete Analysis
          </h2>
          <p className="font-mono-dm text-[10px] tracking-[0.2em] uppercase text-stone-400 mt-1.5">
            step 05 — all outputs
          </p>
        </div>

        <div className="flex items-center gap-4">
          <button
            onClick={onReset}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-stone-200
              font-mono-dm text-[11px] text-stone-500 hover:border-stone-300 hover:text-stone-700
              transition-all duration-200 cursor-pointer bg-white"
          >
            reset
          </button>
        </div>
      </div>

      {/* Content Grid - 2x2 Layout */}
      <div className="flex-1 overflow-auto p-6">
        <div className="grid grid-cols-2 gap-6 h-full">
          
          {/* Top Left: Upload Image */}
          <div className="bg-white rounded-lg shadow-sm border border-stone-200 overflow-hidden flex flex-col">
            <div className="px-4 py-3 border-b border-stone-100 flex-shrink-0">
              <h3 className="font-mono-dm text-[11px] text-stone-500 tracking-[0.1em] uppercase">
                Original Image
              </h3>
            </div>
            <div className="flex-1 flex items-center justify-center bg-stone-50 overflow-hidden">
              {combinedData.imageUrl ? (
                <img src={combinedData.imageUrl} alt="Original" className="w-full h-full object-contain" />
              ) : (
                <span className="text-stone-400">No image data</span>
              )}
            </div>
          </div>

          {/* Top Right: Segmentation Masks with Visualization */}
          <div className="bg-white rounded-lg shadow-sm border border-stone-200 overflow-hidden flex flex-col">
            <div className="px-4 py-3 border-b border-stone-100 flex-shrink-0">
              <div className="flex items-center justify-between">
                <h3 className="font-mono-dm text-[11px] text-stone-500 tracking-[0.1em] uppercase">
                  Segmentation ({masks.length} objects)
                </h3>
                <span className="font-mono-dm text-[10px] text-stone-400">
                  {masks.length > 0 ? `${(masks[0]?.confidence * 100).toFixed(0)}% avg` : ''}
                </span>
              </div>
            </div>
            <div className="flex-1 bg-stone-50 overflow-hidden flex flex-col">
              {masks.length > 0 && combinedData.imageUrl ? (
                <>
                  <div className="flex-1 overflow-hidden">
                    <MaskVisualization 
                      imageData={combinedData.imageUrl} 
                      masks={masks} 
                    />
                  </div>
                  <div className="px-3 py-2 border-t border-stone-100 bg-white max-h-[80px] overflow-y-auto">
                    <div className="space-y-1 text-xs">
                      {masks.map((mask, idx) => (
                        <div key={mask.id} className="flex items-center gap-2">
                          <div
                            className="w-2 h-2 rounded-full flex-shrink-0"
                            style={{
                              backgroundColor: `hsl(${(idx * 72) % 360}, 70%, 60%)`
                            }}
                          />
                          <span className="text-stone-700 flex-1 truncate">{mask.label}</span>
                          <span className="text-stone-400 font-mono flex-shrink-0">
                            {(mask.confidence * 100).toFixed(0)}%
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              ) : masks.length > 0 ? (
                <div className="flex-1 p-3">
                  <div className="space-y-1">
                    {masks.map((mask, idx) => (
                      <div
                        key={mask.id}
                        className="flex items-center gap-2 px-2 py-1.5 bg-white rounded border border-stone-100 text-xs"
                      >
                        <div
                          className="w-3 h-3 rounded-full border border-stone-300"
                          style={{
                            backgroundColor: `hsl(${(idx * 72) % 360}, 70%, 60%)`
                          }}
                        />
                        <span className="text-stone-700 flex-1">{mask.label}</span>
                        <span className="text-stone-400 font-mono">
                          {(mask.confidence * 100).toFixed(0)}%
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-center h-full text-stone-400">
                  No masks detected
                </div>
              )}
            </div>
          </div>

          {/* Bottom Left: Depth Map */}
          <div className="bg-white rounded-lg shadow-sm border border-stone-200 overflow-hidden flex flex-col">
            <div className="px-4 py-3 border-b border-stone-100 flex-shrink-0">
              <div className="flex items-center justify-between">
                <h3 className="font-mono-dm text-[11px] text-stone-500 tracking-[0.1em] uppercase">
                  Depth Map
                </h3>
                <span className="font-mono-dm text-[10px] text-stone-400">
                  {depth.mean_depth ? `${depth.mean_depth.toFixed(2)}m avg` : ''}
                </span>
              </div>
            </div>
            <div className="flex-1 bg-stone-50 overflow-hidden flex items-center justify-center">
              {depth.depth_map && depth.depth_map.length > 0 ? (
                <DepthVisualization
                  depthMap={depth.depth_map}
                  width={depth.resolution?.width || 100}
                  height={depth.resolution?.height || 100}
                />
              ) : (
                <span className="text-stone-400">No depth data</span>
              )}
            </div>
          </div>

          {/* Bottom Right: 3D Point Cloud */}
          <div className="bg-white rounded-lg shadow-sm border border-stone-200 overflow-hidden flex flex-col">
            <div className="px-4 py-3 border-b border-stone-100 flex-shrink-0">
              <div className="flex items-center justify-between">
                <h3 className="font-mono-dm text-[11px] text-stone-500 tracking-[0.1em] uppercase">
                  3D Point Cloud
                </h3>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <span className="font-mono-dm text-[10px] text-stone-400">
                    {stats.num_points ? `${stats.num_points} pts` : ''}
                  </span>
                  <span className="font-mono-dm text-[11px] text-stone-400">|</span>
                  <span className="font-mono-dm text-[10px] text-stone-400 cursor-pointer">
                    seg.
                  </span>
                  <Toggle on={segColors} onClick={() => setSegColors(v => !v)} size="sm" />
                </div>
              </div>
            </div>
            <div className="flex-1 bg-stone-50">
              {pointCloud.length > 0 ? (
                <Suspense fallback={<div className="flex items-center justify-center h-full text-stone-400">Loading 3D...</div>}>
                  <Canvas>
                    <PerspectiveCamera makeDefault position={[0, 0, 2.5]} />
                    <OrbitControls />
                    <Grid args={[10, 10]} fadeDistance={30} fadeStrength={1} />
                    <PointCloud points={pointCloud} segColors={segColors} />
                  </Canvas>
                </Suspense>
              ) : (
                <div className="flex items-center justify-center h-full text-stone-400">
                  No 3D data
                </div>
              )}
            </div>
          </div>

        </div>
      </div>

      {/* Stats Footer */}
      <div className="px-6 py-3 border-t border-stone-100 bg-white flex-shrink-0">
        <div className="grid grid-cols-5 gap-4">
          <div>
            <div className="font-mono-dm text-[10px] text-stone-400">Masks</div>
            <div className="font-mono-dm text-[12px] font-semibold text-stone-800">
              {masks.length}
            </div>
          </div>
          <div>
            <div className="font-mono-dm text-[10px] text-stone-400">Depth Range</div>
            <div className="font-mono-dm text-[12px] font-semibold text-stone-800">
              {depth.min_depth && depth.max_depth
                ? `${depth.min_depth.toFixed(2)}-${depth.max_depth.toFixed(2)}cm`
                : '—'}
            </div>
          </div>
          <div>
            <div className="font-mono-dm text-[10px] text-stone-400">Points</div>
            <div className="font-mono-dm text-[12px] font-semibold text-stone-800">
              {stats.num_points?.toLocaleString() ?? '0'}
            </div>
          </div>
          <div>
            <div className="font-mono-dm text-[10px] text-stone-400">Model</div>
            <div className="font-mono-dm text-[12px] font-semibold text-stone-800">
              best_model.pth
            </div>
          </div>
          <div>
            <div className="font-mono-dm text-[10px] text-stone-400">Resolution</div>
            <div className="font-mono-dm text-[12px] font-semibold text-stone-800">
              {depth.resolution ? `${depth.resolution.width}×${depth.resolution.height}` : '—'}
            </div>
          </div>
        </div>
      </div>

    </div>
  )
}