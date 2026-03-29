import axios from 'axios'

const api = axios.create({
  baseURL: 'http://localhost:8000', // <--- FastAPI port
  timeout: 1000000
})

const delay = (ms) => new Promise((r) => setTimeout(r, ms))

export const MASK_COLORS = [
  { r: 201, g: 180, b: 154 },
  { r: 154, g: 171, b: 158 },
  { r: 168, g: 184, b: 196 },
  { r: 196, g: 132, b: 106 },
  { r: 180, g: 160, b: 200 },
]

function generateMasks(count) {
  return Array.from({ length: count }, (_, i) => ({
    id: i,
    label: `Object ${i + 1}`,
    color: MASK_COLORS[i % MASK_COLORS.length],
    confidence: 0.72 + Math.random() * 0.27,
    bbox: {
      x: 8 + Math.random() * 18,
      y: 8 + Math.random() * 18,
      w: 18 + Math.random() * 38,
      h: 18 + Math.random() * 38,
    },
  }))
}

/**
 * POST /api/segment
 */
export async function segmentImage(imageFile) {

  const formData = new FormData()
  formData.append("file", imageFile)

  const { data } = await api.post("/segment", formData)

  return data
}

/**
 * POST /api/depth
 */
export async function estimateDepth(imageFile) {

  const formData = new FormData()
  formData.append("file", imageFile)

  const { data } = await api.post("/depth", formData)

  return data
}

/**
 * POST /api/reconstruct
 */
export async function generate3D(imageFile) {
  const formData = new FormData()
  formData.append("file", imageFile)

  const { data } = await api.post('/reconstruct', formData)
  return data
}

/**
 * POST /api/combined
 */
export async function runCombinedAnalysis(imageFile) {
  const formData = new FormData()
  formData.append("file", imageFile)

  const { data } = await api.post("/combined", formData)

  return data
}

export default api
