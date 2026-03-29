import cv2
import numpy as np


def preprocess_image(image):

    img = cv2.cvtColor(image, cv2.COLOR_BGR2RGB)

    img = cv2.resize(img, (256, 256))

    img = img.astype("float32") / 255.0

    img = np.transpose(img, (2, 0, 1))

    return img