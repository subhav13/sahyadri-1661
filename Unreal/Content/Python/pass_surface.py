"""Terrain in Blender coordinates, in metres."""
from math import cos, sin, exp


def smooth(a, b, x):
    t = min(1, max(0, (x-a)/(b-a)))
    return t*t*(3-2*t)


def surface(x, y):
    # In metres. Shallow wheel ruts converge toward the far end of the ravine.
    track = y - .48*sin(.29*x) - .31*sin(.59*x+.2)
    wear = exp(-((abs(track)-.85)/.48)**2)
    edge = smooth(4.5, 12, abs(y) + .42*sin(.91*x))
    bend = .55*sin(x*.42+y*.21) + .38*cos(x*.26-y*.87) + .18*sin(2*x+1.8*y)
    rises = smooth(45, 78, x) + smooth(10, 35, -x)
    base = .032*x + .11*sin(.31*x) + .045*sin(.91*x+.5*y) + .05*cos(.8*y+x*.53)
    pebbles = (sin(4*x-3*y)+sin(7*y+1.4*x)+cos(6.7*x+3.9*y))*.005
    z = base + pebbles - wear*.027 + edge*(2.2+bend*1.25) + rises*(8+2.7*bend)
    # R mixes compact mud with forest litter. G modulates wet patches across both.
    patch = .44*sin(x*1.33+y*.6) + .38*cos(y*1.97-.41*x) + .18*sin(x*4-y*3)
    mud = (1-smooth(1.15, 3.85, abs(track)-patch*.58)) * (.66+.3*wear+.24*patch)
    damp = .36+.25*wear+.27*bend+.18*patch
    return z, (min(1, max(.015, mud)), min(1, max(.02, damp)), 0., 1.)
