import torch
import torch.nn as nn

DEVICE = "cuda" if torch.cuda.is_available() else "cpu"


class DepthFusionModel(nn.Module):

    def __init__(self):
        super().__init__()
        # Replace these with your real architecture
        self.depth_head = nn.Conv2d(256, 1, 1)
        self.mask_head = nn.Conv2d(256, 1, 1)

    def forward(self, sam_feat, depth_feat, point_coords=None, point_labels=None):
        x = sam_feat
        depth = self.depth_head(x)
        mask = self.mask_head(x)
        iou = torch.tensor([0.85])
        return mask, iou, depth


def load_model():
    model = DepthFusionModel()

    ckpt = torch.load("checkpoint_latest.pth", map_location=DEVICE)

    # Load only matching keys and ignore missing/unexpected keys
    missing_keys, unexpected_keys = model.load_state_dict(
        ckpt["model_state_dict"], strict=False
    )
    if missing_keys:
        print("Missing keys (randomly initialized):", missing_keys)
    if unexpected_keys:
        print("Unexpected keys (ignored):", len(unexpected_keys), "keys")

    model.to(DEVICE)
    model.eval()

    return model


def load_3d_model():
    """Load the best model for 3D reconstruction"""
    model = DepthFusionModel()
    
    try:
        ckpt = torch.load("best_model.pth", map_location=DEVICE)
        
        # If the checkpoint contains model_state_dict, use it
        if "model_state_dict" in ckpt:
            model.load_state_dict(ckpt["model_state_dict"], strict=False)
        else:
            # Otherwise, assume the checkpoint is the state_dict directly
            model.load_state_dict(ckpt, strict=False)
        
        print("✓ Loaded best_model.pth for 3D reconstruction")
    except Exception as e:
        print(f"Warning: Could not load best_model.pth: {e}")
        print("Using checkpoint_latest.pth instead")
        ckpt = torch.load("checkpoint_latest.pth", map_location=DEVICE)
        if "model_state_dict" in ckpt:
            model.load_state_dict(ckpt["model_state_dict"], strict=False)
        else:
            model.load_state_dict(ckpt, strict=False)
    
    model.to(DEVICE)
    model.eval()
    
    return model