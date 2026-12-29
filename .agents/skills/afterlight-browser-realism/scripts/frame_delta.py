"""Measure display RGB differences between two aligned captures. Requires Pillow."""
import argparse
import json
import math

from PIL import Image, ImageChops, ImageStat


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("left")
    parser.add_argument("right")
    parser.add_argument("--crop", nargs=4, type=int, metavar=("X", "Y", "W", "H"))
    parser.add_argument("--max-mean", type=float, help="Fail above this mean absolute RGB error (0–255)")
    args = parser.parse_args()
    if args.max_mean is not None and not 0 <= args.max_mean <= 255:
        parser.error("--max-mean must be in [0, 255]")
    with Image.open(args.left) as a, Image.open(args.right) as b:
        if a.size != b.size:
            parser.error("Frame dimensions differ. Recapture at the same resolution.")
        x, y, w, h = args.crop or (0, 0, *a.size)
        if min(x, y) < 0 or min(w, h) < 1 or x + w > a.width or y + h > a.height:
            parser.error("Crop must lie inside the frame and have positive dimensions.")
        box = (x, y, x + w, y + h)
        delta = ImageChops.difference(a.crop(box).convert("RGB"), b.crop(box).convert("RGB"))
    r, g, b = delta.split()
    histogram = ImageChops.lighter(ImageChops.lighter(r, g), b).histogram()
    mean = sum(ImageStat.Stat(delta).mean) / 3
    rank = math.ceil(w * h * 0.99)
    for level, count in enumerate(histogram):
        rank -= count
        if rank <= 0:
            break
    print(json.dumps({"crop_xywh": [x, y, w, h], "mean_abs_rgb": round(mean, 6),
                      "p99_max_channel": level, "changed_pixels": w * h - histogram[0]}))
    if args.max_mean is not None and mean > args.max_mean:
        raise SystemExit(1)


if __name__ == "__main__":
    main()
