"""One-time offline analysis of our existing portraits. Requires mediapipe 0.10.21."""

import json
from pathlib import Path
import cv2
import mediapipe as mp
import numpy as np

here = Path(__file__).resolve().parent
source = here.parents[1] / "Unreal/Import"
gallery = {"Officer": cv2.imread(str(source / "OfficerFace_D.jpg"))}
atlas = cv2.imread(str(source / "ColumnFace_D.jpg"))
gallery.update(zip(("Guard", "Captain", "Scout"), np.split(atlas, 3, 1)))
result = {}
with mp.solutions.face_mesh.FaceMesh(
    static_image_mode=True, max_num_faces=1, refine_landmarks=True, min_detection_confidence=0.35
) as detector:
    for name, portrait in gallery.items():
        margin = portrait.shape[0] // 5
        frame = np.pad(portrait, ((margin, margin), (margin, margin), (0, 0)), constant_values=20)
        mesh = detector.process(cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)).multi_face_landmarks[0]
        coords = [(p.x, p.y, p.z) for p in mesh.landmark]
        pts = (np.asarray(coords) * frame.shape[0] - [margin, margin, 0]) / portrait.shape[0]
        result[name] = pts.round(6).tolist()
        print(name, pts[[1, 10, 152, 234, 468, 473]].round(3))

# Build an independent triangulation of the measured surface in portrait space.
from scipy.spatial import Delaunay

for name, samples in list(result.items()):
    triangulation = Delaunay(np.asarray(samples)[:468, :2])
    result[name] = {"points": samples, "cells": triangulation.simplices.tolist()}
(here / "landmarks.json").write_text(json.dumps(result, separators=(",", ":")) + "\n")
