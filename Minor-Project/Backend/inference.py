import torch
import torch.nn.functional as F
import numpy as np
import cv2

from segment_anything import sam_model_registry, SamPredictor
from transformers import AutoModelForDepthEstimation, AutoImageProcessor
from model import DEVICE


# -----------------------------
# Load SAM for Segmentation
# -----------------------------
sam = sam_model_registry["vit_h"](checkpoint="sam_vit_h_4b8939.pth")
sam.to(DEVICE)
sam.eval()

# -----------------------------
# Load Depth Anything for Depth
# -----------------------------
depth_processor = AutoImageProcessor.from_pretrained("LiheYoung/depth-anything-large-hf")
depth_model = AutoModelForDepthEstimation.from_pretrained("LiheYoung/depth-anything-large-hf")
depth_model.to(DEVICE)
depth_model.eval()


# -----------------------------
# Extract SAM Features
# -----------------------------
def extract_sam_features(image):
    img = cv2.resize(image, (1024, 1024))
    img = img.astype("float32")
    img = torch.tensor(img).permute(2,0,1).unsqueeze(0).to(DEVICE)

    with torch.no_grad():
        sam_feat = sam.image_encoder(img)

    return sam_feat


# -----------------------------
# Extract Depth Features
# -----------------------------
def extract_depth(image):
    # Depth Anything expects RGB image
    inputs = depth_processor(images=image, return_tensors="pt")
    inputs = {k: v.to(DEVICE) for k, v in inputs.items()}
    
    with torch.no_grad():
        outputs = depth_model(**inputs)
        depth = outputs.predicted_depth
    
    # Interpolate to original size
    depth = torch.nn.functional.interpolate(
        depth.unsqueeze(1),
        size=(image.shape[0], image.shape[1]),
        mode="bicubic",
        align_corners=False,
    ).squeeze()
    
    return depth.cpu().numpy()


# -----------------------------
# Main Inference Pipeline
# -----------------------------
def run_inference(model, image):
    sam_feat = extract_sam_features(image)

    # temporary depth feature
    depth_feat = F.interpolate(
        sam_feat,
        size=(37,37),
        mode="bilinear"
    )

    with torch.no_grad():
        _, _, pred_depth = model(sam_feat, depth_feat)

        depth_small = F.interpolate(
            pred_depth,
            size=(256,256),
            mode="bilinear"
        )

        depth_np = depth_small.squeeze().cpu().numpy()

        y, x = np.unravel_index(depth_np.argmin(), depth_np.shape)

        point_coords = torch.tensor([[[x,y]]], dtype=torch.float32).to(DEVICE)
        point_labels = torch.tensor([[1]], dtype=torch.int).to(DEVICE)

        mask, iou, depth = model(
            sam_feat,
            depth_feat,
            point_coords,
            point_labels
        )

    mask = (torch.sigmoid(mask) > 0.3).float()

    return mask.cpu().numpy(), depth.cpu().numpy()


# -----------------------------
# Segmentation only
# -----------------------------
def run_segmentation(image):
    predictor = SamPredictor(sam)
    predictor.set_image(image)
    
    # For automatic segmentation, we need to use SamAutomaticMaskGenerator
    from segment_anything import SamAutomaticMaskGenerator
    mask_generator = SamAutomaticMaskGenerator(sam)
    masks = mask_generator.generate(image)
    
    return masks


# -----------------------------
# Depth only
# -----------------------------
def run_depth_estimation(image):
    depth = extract_depth(image)
    return depth


# -----------------------------
# Generate 3D Point Cloud from Depth
# -----------------------------
def generate_point_cloud(image, depth_map, model=None, use_colors=True):
    """
    Generate 3D point cloud from depth map
    
    Args:
        image: Input image (H, W, 3)
        depth_map: Depth map (H, W)
        model: Optional model for feature extraction
        use_colors: Whether to use image colors or default colors
    
    Returns:
        Point cloud list with point objects
    """
    H, W = depth_map.shape
    
    # Normalize depth map to 0-1 range
    depth_min = depth_map.min()
    depth_max = depth_map.max()
    depth_normalized = (depth_map - depth_min) / (depth_max - depth_min + 1e-8)
    
    # Simplified camera intrinsics (can be calibrated for better results)
    fx = W / 2
    fy = H / 2
    cx = W / 2
    cy = H / 2
    
    # Sampling rate to reduce point count (every Nth pixel)
    step = max(1, H // 80)  # Target ~80 points height
    
    points = []
    
    for y in range(0, H, step):
        for x in range(0, W, step):
            # Get depth value
            z = depth_normalized[y, x]
            
            # Skip very small depth values
            if z < 0.02:
                continue
            
            # Calculate 3D coordinates using camera model
            # Normalized coordinates
            nx = (x - cx) / fx
            ny = (y - cy) / fy
            
            # 3D position (scale by depth for perspective)
            px = nx * z * 2.0
            py = ny * z * 2.0
            pz = z * 1.6
            
            # Get color from image or use depth-based coloring
            if use_colors and len(image.shape) == 3:
                # Sample image color
                img_y = min(y, image.shape[0] - 1)
                img_x = min(x, image.shape[1] - 1)
                color = image[img_y, img_x].astype(np.float32) / 255.0
                sr, sg, sb = color[0], color[1], color[2]
            else:
                # Use depth-based coloring (from MASK_COLORS pattern in frontend)
                colors_list = [
                    (201/255, 180/255, 154/255),  # tan
                    (154/255, 171/255, 158/255),  # sage
                    (168/255, 184/255, 196/255),  # blue-gray
                    (196/255, 132/255, 106/255),  # coral
                    (180/255, 160/255, 200/255),  # lavender
                ]
                ci = min(4, int(z * 5))
                sr, sg, sb = colors_list[ci % len(colors_list)]
            
            # Depth-based colors (for depth visualization)
            t = max(0, min(1, (z + 0.5) / 2.5))
            dr = 0.2 + t * 0.7
            dg = 0.3 + np.sin(t * np.pi) * 0.4
            db = 0.8 - t * 0.6
            
            points.append({
                "x": float(px),
                "y": float(-py),  # Negate Y for correct orientation
                "z": float(pz),
                "sr": float(sr),  # Segmentation color - red
                "sg": float(sg),  # Segmentation color - green
                "sb": float(sb),  # Segmentation color - blue
                "dr": float(dr),  # Depth color - red
                "dg": float(dg),  # Depth color - green
                "db": float(db),  # Depth color - blue
            })
    
    return points