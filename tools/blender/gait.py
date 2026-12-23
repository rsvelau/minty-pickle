"""Midnight Shift: the investigators' Walk and Run (Blender 5.3), used by make_test_anims.py. The monsters' are
monster_gait.py's, on the same foot paths.

The gait starts from the feet, as a person's does. Each foot follows a path: it lands (on the heel, at a walk), rolls
flat, rides the ground back at exactly the speed the figure moves, peels off the ball with the toes left bent on the
ground, and swings through. The pelvis moves over those feet, and the legs are solved between the two (two-bone IK), so
the knees bend because of what the body does and a planted foot can't slide. Then the parts above answer:

  pelvis     over the standing foot at mid-stance (not as the foot lands), its free side dropping; turned so the hip
             on the side of the leading leg is forward
  shoulders  turned against the pelvis, a little late, and level; the collarbones reach with the arms
  arms       swing from the shoulder against the legs; the forearm and the hand trail
  head       steady: the neck takes out what the chest does

Until 2026-12-23 both clips were sines on the joints: the pelvis turned the wrong way for the leading leg, the women's
sway peaked as the foot landed and carried the head 15 cm from side to side, the men's hips didn't shift at all, and
planted feet slid 1-3 cm a frame.

Same 25 bones, same clip names, same flashlight arm. Phase 0 is the left foot landing, 0.5 the right.
"""

import math

from mathutils import Euler, Matrix, Quaternion, Vector

TAU = 2 * math.pi

# Metres are for the 1.75 m rig (hips at 0.95 m) and scale with the figure. Angles are in degrees.
#   T, stride     seconds and metres a cycle              stance  part of the cycle a foot is on the ground
#   ahead         how far in front of the hip the ankle lands     width   half the distance between the feet's lines
#   out           toes turned out
#   strike        toes up as it lands                     flat    when the sole is down (part of the stance)
#   peel          when the heel leaves (part of the stance)       push    heel up as the toes leave
#   lift, skew    extra height of the swinging ankle; how early it peaks (1 = middle, more = earlier)
#   reach         how straight the straightest leg gets (1 = locked);
#                 the hips ride as high as that allows, so less is a crouch
#   bob, sway     hips up and down, side to side: half the range          bob_at  the phase they are lowest
#   drop, turn    the pelvis: its free side dropping, turning with the leading leg
#   chest         the shoulders turning against it        lean    forward lean, over spine and chest
#   arm, arm0     upper arm's swing either way, and where it is centred (+ forward)
#   bend, flex    the elbow's bend, and how much more as the arm comes forward
#   flare, cross  the elbow away from the ribs; the forearm in towards the middle
#   clav          the collarbone's reach                  light   the flashlight arm's share of the swing
# The timing and the feet were fitted (2026-12-23) so the knee follows a normal walk's or jog's curve through the cycle
# (within 1-5 degrees); the tactical ones a bent-kneed version of it. Run is paced for the game's 3.2 m/s jog.
STYLES = {
    ("male", "Walk"): dict(
        T=1.0, stride=1.34, stance=0.614, ahead=0.332, width=0.068, out=7, strike=19, flat=0.107, peel=0.65, push=58,
        lift=0.083, skew=1.9, reach=0.999, bob=0.018, bob_at=0.019, sway=0.017, drop=2.8, turn=5, chest=5, lean=3.5,
        arm=19, arm0=-1, bend=20, flex=9, flare=0.27, cross=0.05, clav=3.5, light=0.3),
    ("female", "Walk"): dict(
        T=0.917, stride=1.24, stance=0.6, ahead=0.311, width=0.045, out=4, strike=17, flat=0.122, peel=0.65, push=42,
        lift=0.054, skew=1.9, reach=0.999, bob=0.013, bob_at=0.03, sway=0.013, drop=4.2, turn=7, chest=5.5, lean=1.5,
        arm=20, arm0=-2, bend=20, flex=9, flare=0.19, cross=0.09, clav=3, light=0.3),
    ("tactical", "Walk"): dict(
        T=0.917, stride=1.15, stance=0.562, ahead=0.268, width=0.085, out=7, strike=9, flat=0.143, peel=0.65, push=36,
        lift=0.028, skew=1.9, reach=0.982, bob=0.007, bob_at=0.03, sway=0.012, drop=1.5, turn=4, chest=2, lean=7,
        arm=0, arm0=0, bend=0, flex=0, flare=0, cross=0, clav=1, light=0),
    ("male", "Run"): dict(
        T=0.625, stride=1.9, stance=0.402, ahead=0.258, width=0.045, out=5, strike=9, flat=0.1, peel=0.639, push=49,
        lift=0.152, skew=1.15, reach=0.998, bob=0.015, bob_at=0.24, sway=0.007, drop=3, turn=7, chest=9, lean=9,
        arm=33, arm0=-9, bend=82, flex=12, flare=0.3, cross=0.16, clav=5, light=0.28),
    ("female", "Run"): dict(
        T=0.583, stride=1.8, stance=0.406, ahead=0.242, width=0.03, out=3, strike=7, flat=0.1, peel=0.626, push=46,
        lift=0.143, skew=1.17, reach=0.998, bob=0.017, bob_at=0.223, sway=0.006, drop=4, turn=9, chest=10, lean=7,
        arm=32, arm0=-10, bend=86, flex=12, flare=0.22, cross=0.2, clav=5, light=0.28),
    ("tactical", "Run"): dict(
        T=0.542, stride=1.6, stance=0.42, ahead=0.236, width=0.07, out=6, strike=5, flat=0.1, peel=0.58, push=37,
        lift=0.076, skew=1.23, reach=0.98, bob=0.01, bob_at=0.192, sway=0.008, drop=2, turn=5, chest=2, lean=11,
        arm=0, arm0=0, bend=0, flex=0, flare=0, cross=0, clav=1, light=0),
}


def _rx(deg):
    return Quaternion((1, 0, 0), math.radians(deg))


def _rz(deg):
    return Quaternion((0, 0, 1), math.radians(deg))


def _smooth(u):
    u = max(0.0, min(1.0, u))
    return u * u * (3 - 2 * u)


def _hermite(p0, v0, p1, v1, h, u):
    u2, u3 = u * u, u * u * u
    return (p0 * (2 * u3 - 3 * u2 + 1) + v0 * h * (u3 - 2 * u2 + u)
            + p1 * (-2 * u3 + 3 * u2) + v1 * h * (u3 - u2))


def _basis(axis, front):
    """Rotation matrix with columns: along the bone, its front (square to it), their cross."""
    x = axis.normalized()
    y = (front - front.dot(x) * x).normalized()
    return Matrix((x, y, x.cross(y))).transposed()


class Gait:
    """The feet and hips of one style's Walk or Run on one rig. `R` is make_test_anims.Rig."""

    def __init__(self, R, style, clip):
        self.R, self.g = R, STYLES[(style, clip)]
        self.style, self.k = style, R.k
        self.stride = round(self.g["stride"] * self.k, 3)
        b = R.rig.data.bones
        self.at = {n: b[n].head_local.copy() for n in R.names}
        self.tip = {s: b[f"toe_{s}"].tail_local.copy() for s in "LR"}
        self.legs = {s: ((self.at[f"shin_{s}"] - self.at[f"thigh_{s}"]).length,
                         (self.at[f"foot_{s}"] - self.at[f"shin_{s}"]).length) for s in "LR"}
        self.hip_z = 0.0
        self.hip_z = self._height()

    # ---- the feet

    def _stance(self, s, a):
        """The foot on the ground, `a` of the way through its stance: ankle, foot pitch and toe pitch (+ toes down)."""
        g, k = self.g, self.k
        ankle, ball = self.at[f"foot_{s}"], self.at[f"toe_{s}"]
        # What the sole turns on, on the ground: the back of the heel, then the ball.
        heel = Vector((ankle.x, ankle.y + 0.07 * k, 0))
        ball = Vector((ball.x, ball.y, 0))
        if a < g["flat"]:
            pitch, pivot = -g["strike"] * (1 - _smooth(a / g["flat"])), heel
        else:
            e = max(0.0, (a - g["peel"]) / (1 - g["peel"]))
            pitch, pivot = g["push"] * e ** 1.7, ball
        yaw = _rz((1 if s == "L" else -1) * g["out"])
        # Where the pivot is now: under the ankle's own line, carried back with the ground.
        line = -g["ahead"] * k + a * g["stance"] * self.stride
        p = pivot - Vector((ankle.x, ankle.y, 0))
        p = yaw @ p + yaw @ (_rx(pitch) @ (ankle - pivot))
        x = (1 if s == "L" else -1) * g["width"] * k
        return Vector((x + p.x, line + p.y, p.z)), pitch, min(pitch, 0.0)

    def foot(self, s, u):
        g = self.g
        u = u % 1.0
        d = g["stance"]
        if u <= d:
            return self._stance(s, u / d)
        e = 1e-3
        p0, a0, _ = self._stance(s, 1.0)
        p1, a1, _ = self._stance(s, 0.0)
        v0 = (p0 - self._stance(s, 1 - e)[0]) / (e * d)
        v1 = (self._stance(s, e)[0] - p1) / (e * d)
        w = (u - d) / (1 - d)
        p = _hermite(p0, v0, p1, v1, 1 - d, w)
        bump = math.sin(math.pi * w ** (1 / g["skew"])) ** 2
        p.z += g["lift"] * self.k * bump
        # The foot comes up to level by the middle of the swing, toes up for the landing by its end; the toes uncurl.
        da0 = (a0 - self._stance(s, 1 - e)[1]) / (e * d)
        mid, level = 0.6, g.get("level", -4.0)
        if w < mid:
            pitch = _hermite(a0, da0 * 0.5, level, (a1 - level) * 1.2, (1 - d) * mid, w / mid)
        else:
            pitch = _hermite(level, (a1 - level) * 1.2, a1, 0.0, (1 - d) * (1 - mid), (w - mid) / (1 - mid))
        return p, pitch, pitch * _smooth(w / 0.45)

    # ---- the hips

    def hips(self, u):
        """The hips' position and turn (world) at phase u."""
        g, k = self.g, self.k
        mid = TAU * (u - (g["stance"] - 0.5) / 2)              # 0 between the two stances' overlaps: +left at mid-stance
        pos = Vector((g["sway"] * k * math.sin(mid), 0.0,
                      self.hip_z - g["bob"] * k * math.cos(2 * TAU * (u - g["bob_at"]))))
        turn = Euler((math.radians(g["lean"] * 0.25),
                      math.radians(-g["drop"] * math.sin(mid + 0.35)),   # the free side hangs, most just after it leaves
                      math.radians(-g["turn"] * math.cos(TAU * u))), "XYZ").to_quaternion()
        return self.at["hips"] + pos, turn

    def _hip_joint(self, s, u):
        p, q = self.hips(u)
        return p + q @ (self.at[f"thigh_{s}"] - self.at["hips"])

    def _height(self):
        """How far the hips drop from rest so the straightest leg of the cycle is `reach` of its length."""
        drop = -1.0
        for s, off in (("L", 0.0), ("R", 0.5)):
            full = sum(self.legs[s]) * self.g["reach"]
            for i in range(96):
                u = i / 96
                h, a = self._hip_joint(s, u), self.foot(s, u + off)[0]
                flat = (h.x - a.x) ** 2 + (h.y - a.y) ** 2
                drop = max(drop, h.z - a.z - math.sqrt(max(0.0, full * full - flat)))
        return -drop

    # ---- a frame

    def _leg(self, s, u, world, out):
        ankle, pitch, toe = self.foot(s, u + (0.0 if s == "L" else 0.5))
        hip = self._hip_joint(s, u)
        l1, l2 = self.legs[s]
        to = ankle - hip
        r = min(to.length, (l1 + l2) * 0.9995)
        ax = to.normalized()
        yaw = _rz((1 if s == "L" else -1) * self.g["out"] * 0.6)
        front = yaw @ Vector((0, -1, 0))                       # the knee points where the foot does, nearly
        bend = (front - front.dot(ax) * ax).normalized()
        c = (l1 * l1 + r * r - l2 * l2) / (2 * r)
        knee = hip + ax * c + bend * math.sqrt(max(0.0, l1 * l1 - c * c))
        thigh, shin, foot = self.at[f"thigh_{s}"], self.at[f"shin_{s}"], self.at[f"foot_{s}"]
        fwd = Vector((0, -1, 0))
        f_yaw = _rz((1 if s == "L" else -1) * self.g["out"])
        world[f"thigh_{s}"] = (_basis(knee - hip, bend) @ _basis(shin - thigh, fwd).transposed()).to_quaternion()
        world[f"shin_{s}"] = (_basis(ankle - knee, bend) @ _basis(foot - shin, fwd).transposed()).to_quaternion()
        world[f"foot_{s}"] = f_yaw @ _rx(pitch)
        world[f"toe_{s}"] = f_yaw @ _rx(toe)
        parent = {"thigh": "hips", "shin": f"thigh_{s}", "foot": f"shin_{s}", "toe": f"foot_{s}"}
        for n, up in parent.items():
            b = f"{n}_{s}"
            rest = self.R.rest[b]
            out[b] = (rest.inverted() @ (world[up].inverted() @ world[b]) @ rest, None)

    def upper(self, u, base):
        """The pose (make_test_anims' spec) from the hips up."""
        g = self.g
        p = {n: v for n, v in base.items() if not n.startswith(("thigh", "shin", "foot", "toe"))}
        _, q = self.hips(u)
        e = q.to_euler("XYZ")
        tilt, yaw = math.degrees(e.y), math.degrees(e.z)
        p["hips"] = ("r", (g["lean"] * 0.25, tilt, yaw))
        turn = g["chest"] * math.cos(TAU * (u - 0.03))         # the chest in the world: against the pelvis, a little late
        nod = 0.8 * math.cos(2 * TAU * (u - 0.09))             # the trunk tips a touch as each foot takes the weight
        side = 0.25 * tilt                                     # the shoulders nearly level
        dz, dy = turn - yaw, -side - tilt
        lean = g["lean"] * 0.75
        p["spine"] = ("r", (lean * 0.55 + nod * 0.4, dy * 0.6, dz * 0.45))
        p["chest"] = ("r", (lean * 0.45 + nod * 0.6, dy * 0.4, dz * 0.55))
        up = g["lean"] * 0.8 + nod
        p["neck"] = ("r", (-up * 0.45, side * 0.5, -turn * 0.45))
        p["head"] = ("r", (-up * 0.55, side * 0.5, -turn * 0.5))
        for s, sx, ph in (("R", -1, u), ("L", 1, u + 0.5)):    # the right arm is forward with the left leg
            share = 1.0 if s == "R" else g["light"]
            c = math.cos(TAU * (ph - 0.03))
            p[f"shoulder_{s}"] = ("r", (0, sx * 0.25 * g["clav"] * math.cos(2 * TAU * (u - 0.1)), -sx * g["clav"] * c * share))
            if self.style == "tactical":
                continue                                       # low ready: the arms ride the chest
            late = math.cos(TAU * (ph - 0.085))
            a = math.radians(g["arm0"] * share + g["arm"] * share * c)
            if s == "R":
                b = a + math.radians(g["bend"] + g["flex"] * late)
                p["upperarm_R"] = ("a", (-g["flare"], -math.sin(a), -math.cos(a)))
                inward = g["cross"] * (0.5 + 0.5 * late)       # in front of the body as it comes forward, not behind it
                p["forearm_R"] = ("a", (-g["flare"] * 0.55 + inward, -math.sin(b), -math.cos(b)))
                p["hand_R"] = ("r", (7 * math.sin(TAU * (ph - 0.085)) - 4, 0, 0))   # trailing the forearm
            else:
                # The flashlight: the elbow swings a little, the beam stays ahead.
                p["upperarm_L"] = ("a", (0.26, -math.sin(a + 0.3), -math.cos(a + 0.3)))
                p["forearm_L"] = ("a", (-0.06, -1, 0.1 + 0.05 * late))
        return p

    def solve(self, u, base):
        """{bone: (local quaternion, location)} at phase u, as make_test_anims.Rig.solve gives it."""
        out = self.R.solve(self.upper(u, base))
        pos, q = self.hips(u)
        rest = self.R.rest["hips"]
        out["hips"] = (rest.inverted() @ q @ rest, rest.inverted() @ (pos - self.at["hips"]))
        world = {"hips": q}
        for s in "LR":
            self._leg(s, u, world, out)
        return out
