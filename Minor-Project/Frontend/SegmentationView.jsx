
import React, { useState, useRef, useEffect } from 'react'
import { ViewHeader, Sidebar, StatPill, Toggle, PrimaryButton, ArrowRight } from './ui.jsx'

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

export default function SegmentationView({ imageData, segmentationData, onRunDepth, loading }) {

  const [masksVisible, setMasksVisible] = useState(true)
  const [selectedMask, setSelectedMask] = useState(-1)
  const canvasRef = useRef()

  const masks = segmentationData?.masks ?? []

  useEffect(() => {

    const canvas = canvasRef.current
    if (!canvas || !imageData?.preview) return

    const ctx = canvas.getContext('2d')
    const img = new Image()

    img.onload = () => {

      canvas.width = img.naturalWidth
      canvas.height = img.naturalHeight

      ctx.clearRect(0, 0, canvas.width, canvas.height)
      ctx.drawImage(img, 0, 0)

      if (!masksVisible || !masks.length) return

      masks.forEach((mask, i) => {

        const { r, g, b } = mask.color || getColor(i, masks.length)
        const sel = selectedMask === i

        /* ---- If backend returns RLE encoded masks ---- */

        if (mask.maskRLE) {

          const decodedMask = decodeRLE(mask.maskRLE, mask.width, mask.height)
          
          // Create imageData with MASK dimensions, not canvas dimensions
          const maskImageData = ctx.createImageData(mask.width, mask.height)

          for (let j = 0; j < decodedMask.length; j++) {

            if (decodedMask[j] > 0) {

              const idx = j * 4
              maskImageData.data[idx] = r
              maskImageData.data[idx + 1] = g
              maskImageData.data[idx + 2] = b
              maskImageData.data[idx + 3] = sel ? 180 : 120

            }

          }

          // Put data on a temporary canvas at mask resolution
          const tempCanvas = document.createElement('canvas')
          tempCanvas.width = mask.width
          tempCanvas.height = mask.height
          const tempCtx = tempCanvas.getContext('2d')
          tempCtx.putImageData(maskImageData, 0, 0)
          
          // Draw scaled to the main canvas
          ctx.drawImage(tempCanvas, 0, 0, mask.width, mask.height, 0, 0, canvas.width, canvas.height)

        }

        /* ---- If backend returns pixel masks ---- */

        else if (mask.pixels) {

          const maskCanvas = document.createElement('canvas')
          maskCanvas.width = canvas.width
          maskCanvas.height = canvas.height

          const maskCtx = maskCanvas.getContext('2d')
          const maskImageData = maskCtx.createImageData(canvas.width, canvas.height)

          for (let j = 0; j < mask.pixels.length; j++) {

            if (mask.pixels[j] > 0) {

              const idx = j * 4
              maskImageData.data[idx] = r
              maskImageData.data[idx + 1] = g
              maskImageData.data[idx + 2] = b
              maskImageData.data[idx + 3] = sel ? 180 : 120

            }

          }

          maskCtx.putImageData(maskImageData, 0, 0)
          ctx.drawImage(maskCanvas, 0, 0)

        }

        /* ---- If backend only returns bounding boxes ---- */

        else if (mask.bbox) {

          const { x, y, w, h } = mask.bbox

          ctx.strokeStyle = `rgba(${r},${g},${b},1)`
          ctx.lineWidth = sel ? 4 : 2
          ctx.strokeRect(x, y, w, h)

        }

      })

    }

    img.src = imageData.preview

  }, [imageData, masksVisible, selectedMask, masks])

  return (

    <div className="flex h-full animate-fade-up">

      {/* Main */}

      <div className="flex-1 flex flex-col items-center justify-center px-8 py-7 min-w-0">

        <div className="w-full max-w-[700px]">

          <ViewHeader
            title="Segmentation"
            subtitle="step 02 — SAM masks"
            controls={
              <div className="flex items-center gap-2.5">
                <span className="font-mono-dm text-[11px] text-stone-400">masks</span>
                <Toggle on={masksVisible} onClick={() => setMasksVisible(v => !v)} />
              </div>
            }
          />

          {/* Canvas */}

          <div className="rounded-[18px] overflow-hidden bg-gradient-to-b from-stone-50 to-stone-100 mt-6 shadow-sm">

            <div className="flex items-center justify-center" style={{ minHeight: '360px' }}>
              <canvas
                ref={canvasRef}
                className="w-full h-auto block max-w-full"
                style={{ maxHeight: 'calc(100vh - 400px)', objectFit: 'contain' }}
              />
            </div>

          </div>

          {/* Stats */}

          {segmentationData?.stats && (

            <div className="flex items-center gap-5 mt-3 px-0.5">

              <StatPill label="objects" value={segmentationData.stats.num_objects} />
              <StatPill label="model" value={segmentationData.stats.model} />
              <StatPill label="time" value={`${segmentationData.stats.processing_time_ms}ms`} />

            </div>

          )}

          {/* Button */}

          <div className="flex justify-center mt-7">

            <PrimaryButton
              onClick={onRunDepth}
              loading={loading}
              loadingText="Estimating depth…"
            >

              <span>Estimate Depth</span>
              <ArrowRight />

            </PrimaryButton>

          </div>

        </div>

      </div>

      {/* Sidebar */}

      <Sidebar title="Objects">

        {masks.map((mask, i) => {

          const { r = 255, g = 255, b = 255 } = mask.color || {}

          return (

            <button
              key={mask.id}
              onClick={() => setSelectedMask(selectedMask === i ? -1 : i)}
              className={`flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left w-full border-none outline-none
              transition-colors duration-150 cursor-pointer
              ${selectedMask === i ? 'bg-stone-100' : 'bg-transparent hover:bg-stone-50'}`}
            >

              <div
                className="w-[11px] h-[11px] rounded-[3px] flex-shrink-0"
                style={{ background: `rgb(${r},${g},${b})` }}
              />

              <div className="min-w-0">

                <p className="text-stone-700 text-[11px] truncate">
                  {mask.label || `Object ${i + 1}`}
                </p>

                <p className="font-mono-dm text-[10px] text-stone-400">
                  {(mask.confidence * 100).toFixed(0)}%
                </p>

              </div>

            </button>

          )

        })}

        {masks.length === 0 && (
          <p className="text-stone-300 text-[11px]">No masks detected</p>
        )}

      </Sidebar>

    </div>

  )

}
