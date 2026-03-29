# MONO-SAM3D

Research visualization interface — 2D image → SAM segmentation → depth estimation → 3D point cloud.

## Quick start

```bash
npm install
npm run dev
# → http://localhost:5173
```

## Stack
- **Vite** + **React 18**
- **React Three Fiber** + **@react-three/drei**
- **TailwindCSS** (DM Sans / DM Mono / Cormorant Garamond)
- **Axios**

## File structure

```
src/
  components/
    ui.jsx               # Shared primitives (Toggle, PrimaryButton, StatPill …)
    LoadingOverlay.jsx   # Spinner overlay + error toast
    UploadView.jsx       # Step 01 – drag & drop upload
    SegmentationView.jsx # Step 02 – SAM mask overlay
    DepthView.jsx        # Step 03 – depth map (turbo / grayscale)
    Model3DView.jsx      # Step 04 – R3F point cloud
  services/
    api.js               # Stub functions → replace with real endpoints
  App.jsx                # Navigation + pipeline state
```

## Connecting real backends

Edit `src/services/api.js`:

| Function | Endpoint |
|---|---|
| `segmentImage(file)` | `POST /api/segment` multipart/form-data |
| `estimateDepth(file)` | `POST /api/depth` multipart/form-data |
| `generate3D(payload)` | `POST /api/reconstruct` JSON |
| `fetchModel3D()` | `GET /api/model3d` |

## Mouse controls (3D view)
| Gesture | Action |
|---|---|
| Left drag | Rotate |
| Scroll | Zoom |
| Right drag | Pan |
