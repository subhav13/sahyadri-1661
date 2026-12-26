"""The FirstLight spawn order, shared by the level builder and the headless test."""
import random


def column(rng):
    entry = {2: (505, -220, 1), 4: (563, 235, 1), 1: (326, 12, 1)}
    for j in range(16):
        for k in range(7):
            role = 'Captain' if k == 3 and j % 5 == 0 else 'Scout' if (j + k) % 3 == 1 else 'Guard'
            position = (755 + j*171 + rng.uniform(-34, 34), (k-3)*119 + rng.uniform(-22, 22), 1)
            if j == 0 and k in entry:
                role = 'Guard' if k == 1 else 'Scout'
                position = entry[k]
            yield role, position, min(3, (j+2)//5)


if __name__ == '__main__':
    # Match the pawn's front-to-back order and convert centimetres to metres.
    for role, (x, y, _), squad in sorted(column(random.Random(1661)), key=lambda row: row[1]):
        print(role, x * .01, y * .01, squad)
