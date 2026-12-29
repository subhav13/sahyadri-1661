"""Stable actor appearance. Formation order here is rank, then file."""
import random

# Horizontal thirds of ColumnFace_D used by the rig exports.
SOURCE = {'Guard': 0, 'Captain': 1, 'Scout': 2}
FACES = {'columnface', 'tearcolumnface'}
QUILT = ('333d43', '263849', '36302a', '51412e', '353c32', '393340')
BAND = ('913e25', '722a1c', '895527', '875732', '712622', '56402e')
HAIR = ('211712', '130f0d', '2c241e', '47392f', '201c19', '1b1612')


def linear(hex_value, shade=1.):
    def convert(channel):
        value = shade * channel / 255.
        return value / 12.92 if value <= .04045 else ((value + .055) / 1.055) ** 2.4
    return tuple(convert(c) for c in bytes.fromhex(hex_value))


DYES = {
    'indigoquilt': tuple(map(linear, QUILT)),
    'maddersilk': tuple(map(linear, BAND)),
    'maddershadow': tuple(linear(band, .69) for band in BAND),
    'hair': tuple(map(linear, HAIR)),
    'hairchestnut': tuple(map(linear, HAIR)),
}


def costumes(formation):
    # A private random stream preserves all spawn points and tree placement.
    rng = random.Random(411661)
    faces = []
    remaining = {}
    for i, (role, _, _) in enumerate(formation):
        choices = [0, 1, 2]
        if i % 7:
            choices.remove(faces[-1])
        if i >= 7 and faces[i - 7] in choices:
            choices.remove(faces[i - 7])
        face = rng.choice(choices)
        faces.append(face)
        row, file = divmod(i, 7)
        dye = (file + 3 * row + row // 2) % len(QUILT)
        palette = remaining.setdefault((face, dye), [])
        if not palette:
            palette.extend(range(len(HAIR)))
            rng.shuffle(palette)
        hair = palette.pop()
        width = rng.uniform(.961, 1.04)
        stature = rng.uniform(.97, 1.03)
        yield face - SOURCE[role], dye, hair, (width, width, stature)
