# main.py
import io
import numpy as np
from PIL import Image
import torch
from fastapi import FastAPI, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware

from model import load_model, load_3d_model
from inference import run_segmentation, run_depth_estimation, run_inference, generate_point_cloud

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Lazy-loaded models (load only when first used)
model = None
model_3d = None

def get_model():
    """Lazy load the fusion model"""
    global model
    if model is None:
        print("Loading fusion model...")
        model = load_model()
    return model

def get_3d_model():
    """Lazy load the 3D model"""
    global model_3d
    if model_3d is None:
        print("Loading 3D model (best_model.pth)...")
        model_3d = load_3d_model()
    return model_3d

def encode_mask_rle(mask):
    """Encode binary mask using Run-Length Encoding for efficient transfer"""
    mask_flat = mask.flatten().astype(np.uint8)
    runs = []
    current_val = 0
    count = 0
    
    for val in mask_flat:
        if val == current_val:
            count += 1
        else:
            runs.append(count)
            current_val = val
            count = 1
    runs.append(count)
    
    return runs

@app.get("/")
def home():
    return {"message": "Fusion Model API Running"}

@app.post("/segment")
async def segment(file: UploadFile = File(...)):
    try:
        contents = await file.read()
        image = Image.open(io.BytesIO(contents)).convert("RGB")
        image = np.array(image)

        masks = run_segmentation(image)
        objects = []

        for i, mask_dict in enumerate(masks):
            mask = mask_dict['segmentation']
            ys, xs = np.where(mask)

            if len(xs) == 0:
                continue

            x1, x2 = xs.min(), xs.max()
            y1, y2 = ys.min(), ys.max()

            h, w = mask.shape

            # Encode mask as RLE for efficient transfer
            mask_rle = encode_mask_rle(mask)

            objects.append({
                "id": i + 1,
                "label": f"Object {i+1}",
                "confidence": float(mask_dict.get('predicted_iou', 0.8)),
                "bbox": {
                    "x": float(x1 / w * 100),
                    "y": float(y1 / h * 100),
                    "w": float((x2-x1) / w * 100),
                    "h": float((y2-y1) / h * 100)
                },
                "width": w,
                "height": h,
                "maskRLE": mask_rle
            })

        print(f"✓ Segment: {len(objects)} masks detected")
        return {
            "success": True,
            "masks": objects,
            "stats": {
                "num_objects": len(objects),
                "model": "SAM ViT-H",
                "processing_time_ms": 0
            }
        }
    except Exception as e:
        print(f"Error in segment endpoint: {str(e)}")
        import traceback
        traceback.print_exc()
        return {"success": False, "error": str(e), "masks": []}

@app.post("/depth")
async def depth(file: UploadFile = File(...)):
    try:
        contents = await file.read()
        image = Image.open(io.BytesIO(contents)).convert("RGB")
        image = np.array(image)

        depth = run_depth_estimation(image)
        depth_np = depth.squeeze()
        
        # Downsample depth map for visualization (max 100x100)
        h, w = depth_np.shape
        scale = max(1, int(max(h, w) / 100))
        depth_downsampled = depth_np[::scale, ::scale].tolist()

        print(f"✓ Depth: range {float(depth_np.min()):.3f}-{float(depth_np.max()):.3f}m")
        return {
            "success": True,
            "min_depth": float(depth_np.min()),
            "max_depth": float(depth_np.max()),
            "mean_depth": float(depth_np.mean()),
            "resolution": {
                "width": depth_np.shape[1],
                "height": depth_np.shape[0]
            },
            "depth_map": depth_downsampled
        }
    except Exception as e:
        print(f"Error in depth endpoint: {str(e)}")
        import traceback
        traceback.print_exc()
        return {"success": False, "error": str(e), "min_depth": 0, "max_depth": 0, "mean_depth": 0, "resolution": {}, "depth_map": []}

@app.post("/combined")
async def combined(file: UploadFile = File(...)):
    """
    Complete analysis: Segmentation + Depth + 3D Point Cloud
    Returns all data in optimized format
    """
    try:
        contents = await file.read()
        image = Image.open(io.BytesIO(contents)).convert("RGB")
        image = np.array(image)

        print("Starting combined analysis...")

        # ---- Segmentation ----
        print("Running segmentation...")
        masks = run_segmentation(image)
        objects = []
        for i, mask_dict in enumerate(masks):
            mask = mask_dict['segmentation']
            ys, xs = np.where(mask)
            if len(xs) == 0:
                continue
            x1, x2 = xs.min(), xs.max()
            y1, y2 = ys.min(), ys.max()
            h, w = mask.shape

            # Encode mask as RLE for efficient transfer
            mask_rle = encode_mask_rle(mask)

            objects.append({
                "id": i + 1,
                "label": f"Object {i + 1}",
                "confidence": float(mask_dict.get('predicted_iou', 0.8)),
                "bbox": {
                    "x": float(x1 / w * 100),
                    "y": float(y1 / h * 100),
                    "w": float((x2 - x1) / w * 100),
                    "h": float((y2 - y1) / h * 100)
                },
                "width": w,
                "height": h,
                "maskRLE": mask_rle
            })
        print(f"✓ Segmentation: {len(objects)} objects detected")

        # ---- Depth Estimation ----
        print("Estimating depth...")
        depth = run_depth_estimation(image)
        depth_np = depth.squeeze()
        
        # Create downsampled depth map for visualization (max 100x100)
        h, w = depth_np.shape
        scale = max(1, int(max(h, w) / 100))
        depth_downsampled = depth_np[::scale, ::scale].tolist()

        depth_info = {
            "min_depth": float(depth_np.min()),
            "max_depth": float(depth_np.max()),
            "mean_depth": float(depth_np.mean()),
            "resolution": {"width": depth_np.shape[1], "height": depth_np.shape[0]},
            "depth_map": depth_downsampled
        }
        print(f"✓ Depth: range {depth_info['min_depth']:.3f}-{depth_info['max_depth']:.3f}m")

        # ---- 3D Point Cloud ----
        print("Generating 3D point cloud...")
        model_3d = get_3d_model()
        point_cloud = generate_point_cloud(image, depth_np, model_3d, use_colors=True)
        print(f"✓ Point Cloud: {len(point_cloud)} points")

        response = {
            "success": True,
            "segmentation": {"masks": objects},
            "depth": depth_info,
            "pointCloud": {
                "points": point_cloud,
                "stats": {
                    "num_points": len(point_cloud),
                    "model": "best_model.pth"
                }
            }
        }
        
        print("✓ Combined analysis complete!")
        return response
        
    except Exception as e:
        print(f"Error in combined endpoint: {str(e)}")
        import traceback
        traceback.print_exc()
        return {
            "success": False,
            "error": str(e),
            "segmentation": {"masks": []},
            "depth": {"min_depth": 0, "max_depth": 0, "mean_depth": 0, "resolution": {}, "depth_map": []},
            "pointCloud": {"points": [], "stats": {"num_points": 0}}
        }


@app.post("/reconstruct")
async def reconstruct_3d(file: UploadFile = File(...)):
    """
    Generate 3D point cloud from image using best_model.pth
    Returns point cloud data suitable for Three.js visualization
    """
    try:
        contents = await file.read()
        image = Image.open(io.BytesIO(contents)).convert("RGB")
        image = np.array(image)
        
        # Get depth estimation
        print("Estimating depth...")
        depth = run_depth_estimation(image)
        depth_np = depth.squeeze()
        
        # Generate 3D point cloud from depth
        print("Generating 3D point cloud...")
        model_3d = get_3d_model()
        point_cloud = generate_point_cloud(image, depth_np, model_3d, use_colors=True)
        
        print(f"✓ Reconstruct: {len(point_cloud)} point cloud generated")
        return {
            "success": True,
            "pointCloud": point_cloud,
            "stats": {
                "num_points": len(point_cloud),
                "processing_time_ms": 0,
                "model": "best_model.pth"
            }
        }
    except Exception as e:
        print(f"Error in reconstruct endpoint: {str(e)}")
        import traceback
        traceback.print_exc()
        return {
            "success": False,
            "error": str(e),
            "pointCloud": [],
            "stats": {"num_points": 0}
        }