"""Cloth: a small simulation of threads. It folds, hangs, drapes and lies on itself."""
import numpy as np

from .chance import chance, noise, noise3
from .ops import tree
from .shape import Shape, join, rotation, unit, vec
from .solids import tidy


class Cloth:
    """A sheet that can be folded, pinned, dropped and draped, and then turned into a Shape.

        rag = Cloth(.3, .3).fold('x').fold('z', .4).drop(on=tray)
        shape = rag.shape().material('weave', 'rag_red')

    It starts lying flat around the origin, `w` along x and `d` along z. `points` go along its
    longer side; below 25 it's stiff, above 50 slow.
    """

    def __init__(self, w: float, d: float, points=34, thick=None, seed=None):
        self.rng = chance('cloth', w, d, points, seed=seed)
        self.step = max(w, d) / points
        self.thick = thick or min(self.step * 0.35, 0.003)
        nx, nz = max(4, round(w / self.step)) + 1, max(4, round(d / self.step)) + 1
        x, z = np.meshgrid(np.linspace(-w / 2, w / 2, nx), np.linspace(-d / 2, d / 2, nz), indexing='ij')
        self.flat = np.stack([x, z], -1)
        self.p = np.stack([x, np.zeros_like(x), z], -1)
        # A cloth nobody ironed is never quite flat, and this is what makes folds fall differently.
        self.p[..., 1] += self._waves(self.p, max(w, d) * 0.22) * self.step * 0.4
        self.free = np.ones((nx, nz, 1))

    def _waves(self, p, size: float) -> np.ndarray:
        return noise(p.reshape(-1, 3), size, int(self.rng.integers(1 << 30)), 2).reshape(p.shape[:2])

    # --- handling -------------------------------------------------------------------------------

    def move(self, *by) -> 'Cloth':
        self.p = self.p + vec(*by)
        return self

    def turn(self, x=0.0, y=0.0, z=0.0) -> 'Cloth':
        self.p = self.p @ rotation(x, y, z).T
        return self

    def fold(self, axis='x', at=0.5) -> 'Cloth':
        """Lays the low side over the high side. `at` is where the crease goes, 0 to 1 along the axis."""
        a = {'x': 0, 'z': 2}[axis]
        q, y = self.p[..., a], self.p[..., 1]
        line = q.min() + np.ptp(q) * at
        r = np.ptp(y) / 2 + self.step * 0.42
        top, run = y.max() + r, np.pi * r
        d, h = line - q, top - y                     # how far past the crease, how far below its middle
        turn = np.clip(d / run, 0, 1) * np.pi
        slip = noise3(self.p.reshape(-1, 3), np.ptp(self.flat) * 0.3, int(self.rng.integers(1 << 30))).reshape(self.p.shape)
        over = d > 0
        self.p[..., a] = np.where(over, np.where(d < run, line - h * np.sin(turn), line + d - run), q)
        self.p[..., 1] = np.where(over, top - h * np.cos(turn), y)
        self.p += slip * [1, 0, 1] * (over[..., None] * self.step * 0.4)
        return self

    def pin(self, *places, r=0.0) -> 'Cloth':
        """Holds the points nearest to these places where they are: a nail, a hook, a line."""
        for q in places:
            d = np.linalg.norm(self.p - vec(q), axis=2)
            self.free[d <= max(d.min() + 1e-9, r)] = 0
        return self

    def pinch(self, at, to, r=None) -> 'Cloth':
        """Takes hold of the cloth at one place and carries it to another."""
        at, to = vec(at), vec(to)
        d = np.linalg.norm(self.p - at, axis=2, keepdims=True)
        self.p = self.p + np.exp(-(d / (r or self.step * 3)) ** 2) * (to - at)
        return self

    def crumple(self, amount=0.08, size=None) -> 'Cloth':
        """Pushes the cloth together by this share, unevenly, so it has to make creases as it falls."""
        middle = self.p.mean((0, 1))
        pull = 1 - amount * (1 + 0.8 * self._waves(self.p, size or self.step * 9))[..., None] * [1, 0, 1]
        lift = self._waves(self.p, size or self.step * 6)[..., None] * [0, 1, 0]
        self.p = middle + (self.p - middle) * pull + lift * self.step * 0.8
        return self

    # --- falling --------------------------------------------------------------------------------

    def drop(self, on=None, ground=0.0, steps=240, stiff=0.4) -> 'Cloth':
        """Lets go. It falls on `on` (one Shape or several), on the ground and on itself; pinned
        points stay. `stiff` 0 is a wet rag, 1 is new canvas. `ground=None` for nothing below."""
        body = _Solid(on, self.thick * 0.7, self.step, self.p) if on is not None else None
        speed = np.zeros_like(self.p)
        fall = self.step * 0.02
        apart = self.step * 0.75
        near = _Itself(apart, self.flat, self.step)
        leash = self._leash()
        for i in range(steps):
            before = self.p.copy()
            self.p = self.p + (speed - [0, fall, 0]) * self.free
            for turn in range(4):
                self._pull(stiff * 0.35 if turn % 2 == 0 else 0.0)
            if leash is not None:
                at, reach = leash
                away = self.p - at
                far = np.linalg.norm(away, axis=2, keepdims=True)
                self.p = np.where(far > reach, at + away * (reach / np.maximum(far, 1e-9)), self.p)
            touching = near.part(self.p, self.free)
            if body is not None:
                touching |= body.push_out(self.p, self.free)
            flat = self.p.reshape(-1, 3)
            held = self.free.reshape(-1) == 0
            if ground is not None:
                low = (flat[:, 1] < ground + self.thick * 0.6) & ~held
                flat[low, 1] = ground + self.thick * 0.6
                touching |= low
            speed = (self.p - before) * (0.985 if i < steps * 0.6 else 0.9)
            speed[touching.reshape(speed.shape[:2])] *= 0.4  # cloth lying on something hardly slides
            fast = np.linalg.norm(speed, axis=2, keepdims=True)
            speed *= np.minimum(1, self.step * 0.14 / np.maximum(fast, 1e-9))  # or layers would fall through each other
        return self

    def _pull(self, bend: float) -> None:
        """Threads keep their length. Each group moves pairs that share no point, so it can be done
        in one go, in place."""
        p, w = self.p, self.free
        nx, nz = p.shape[:2]
        dx, dz = self.flat[1, 0, 0] - self.flat[0, 0, 0], self.flat[0, 1, 1] - self.flat[0, 0, 1]
        cross = np.hypot(dx, dz)
        for s in (0, 1):
            _pair(p[s:nx - 1:2], p[s + 1::2], w[s:nx - 1:2], w[s + 1::2], dx, 1.0)
            _pair(p[:, s:nz - 1:2], p[:, s + 1::2], w[:, s:nz - 1:2], w[:, s + 1::2], dz, 1.0)
            _pair(p[s:nx - 1:2, :-1], p[s + 1::2, 1:], w[s:nx - 1:2, :-1], w[s + 1::2, 1:], cross, 0.35)
            _pair(p[s:nx - 1:2, 1:], p[s + 1::2, :-1], w[s:nx - 1:2, 1:], w[s + 1::2, :-1], cross, 0.35)
        if bend > 0:
            for s in range(4):
                a, b = p[s:nx - 2:4], p[s + 2::4]
                _pair(a, b, w[s:nx - 2:4], w[s + 2::4], dx * 2, bend)
                a, b = p[:, s:nz - 2:4], p[:, s + 2::4]
                _pair(a, b, w[:, s:nz - 2:4], w[:, s + 2::4], dz * 2, bend)

    def _leash(self):
        """No point gets further from the nearest pin than the cloth is long."""
        pins = np.argwhere(self.free[..., 0] == 0)
        if not len(pins):
            return None
        d = np.stack([np.linalg.norm(self.flat - self.flat[i, j], axis=2) for i, j in pins])
        nearest = d.argmin(0)
        at = self.p[pins[:, 0], pins[:, 1]][nearest]
        return at, d.min(0)[..., None] * 1.02 + 1e-6

    # --- result ----------------------------------------------------------------------------------

    def shape(self, hem=0.0, fray=0.0) -> Shape:
        """The cloth with its thickness and a rounded edge. `hem` makes a thicker rim that wide,
        `fray` an uneven edge."""
        p = self.p.copy()
        nx, nz = p.shape[:2]
        p[1:-1, 1:-1] = p[1:-1, 1:-1] * 0.5 + (p[:-2, 1:-1] + p[2:, 1:-1] + p[1:-1, :-2] + p[1:-1, 2:]) / 8
        edge = np.zeros((nx, nz), bool)
        edge[[0, -1]], edge[:, [0, -1]] = True, True
        if fray > 0:
            p[edge] += noise3(p[edge], self.step * 2.4, int(self.rng.integers(1 << 30))) * fray
        n = unit(np.cross(np.gradient(p, axis=1), np.gradient(p, axis=0)))
        half = np.full((nx, nz), self.thick / 2)
        if hem > 0:
            i, j = np.indices((nx, nz))
            half[np.minimum(np.minimum(i, nx - 1 - i), np.minimum(j, nz - 1 - j)) * self.step < hem] *= 1.7
        half[edge] *= 0.35
        up, down = p + n * half[..., None], p - n * half[..., None]
        top = Shape.grid(up.transpose(1, 0, 2), uv=self.flat.transpose(1, 0, 2))
        under = Shape.grid(down, uv=self.flat)
        ids = np.arange(nx * nz).reshape(nx, nz)
        loop = np.concatenate([ids[:, 0], ids[-1, 1:], ids[-2::-1, -1], ids[0, -2:0:-1]])
        rim = Shape.grid(np.stack([up.reshape(-1, 3)[loop], down.reshape(-1, 3)[loop]], 1), True, False)
        return tidy(join(top, under, rim)).smooth(75).wear(bare=0.25)  # threads fluff, they don't shine


def _pair(a, b, wa, wb, rest: float, k: float) -> None:
    d = b - a
    length = np.sqrt((d * d).sum(2, keepdims=True)) + 1e-12
    d *= (1 - rest / length) * k / np.maximum(wa + wb, 1e-9)
    a += d * wa
    b -= d * wb


class _Itself:
    """Keeps a cloth from passing through itself: its points and the middles of its squares push
    each other apart, unless they are neighbours in the cloth."""

    def __init__(self, apart: float, flat, step: float):
        self.apart, self.near = apart, (step * 2.1) ** 2
        self.flat = np.concatenate([flat.reshape(-1, 2), _middles(flat).reshape(-1, 2)])
        cells = np.stack(np.meshgrid(*[[-1, 0, 1]] * 3, indexing='ij'), -1).reshape(-1, 3)
        self.half = cells[13:]  # the cell itself and one of each pair of opposite neighbours

    def part(self, p, free) -> np.ndarray:
        q = np.concatenate([p.reshape(-1, 3), _middles(p).reshape(-1, 3)])
        cell = np.floor(q / self.apart).astype(np.int64)
        cell -= cell.min(0) - 1
        size = cell.max(0) + 2
        key = (cell[:, 0] * size[1] + cell[:, 1]) * size[2] + cell[:, 2]
        order = np.argsort(key, kind='stable')
        ordered = key[order]
        found_a, found_b = [], []
        for dx, dy, dz in self.half:
            wanted = key + (dx * size[1] + dy) * size[2] + dz
            first = np.searchsorted(ordered, wanted)
            count = np.searchsorted(ordered, wanted, 'right') - first
            total = int(count.sum())
            if total:
                found_a.append(np.repeat(np.arange(len(q)), count))
                found_b.append(order[np.arange(total) - np.repeat(np.cumsum(count) - count, count) + np.repeat(first, count)])
        a, b = np.concatenate(found_a), np.concatenate(found_b)
        gap = self.flat[a] - self.flat[b]
        ok = (gap * gap).sum(1) > self.near
        a, b = a[ok], b[ok]
        d = q[a] - q[b]
        length = np.linalg.norm(d, axis=1)
        ok = length < self.apart
        a, b, d, length = a[ok], b[ok], d[ok], length[ok]
        push = d * ((self.apart - length) / np.maximum(length, 1e-9) * 0.5)[:, None]
        push[length < 1e-9] = [0, self.apart / 2, 0]
        total = np.stack([np.bincount(a, push[:, i], len(q)) - np.bincount(b, push[:, i], len(q)) for i in range(3)], 1)
        count = np.bincount(a, minlength=len(q)) + np.bincount(b, minlength=len(q))
        nx, nz = p.shape[:2]
        points, middles = total[:nx * nz].reshape(nx, nz, 3).copy(), total[nx * nz:].reshape(nx - 1, nz - 1, 3)
        n = count[:nx * nz].reshape(nx, nz).astype(float)
        m = count[nx * nz:].reshape(nx - 1, nz - 1)
        for i in (0, 1):  # a middle hands its push on to its four corners
            for j in (0, 1):
                points[i:nx - 1 + i, j:nz - 1 + j] += middles
                n[i:nx - 1 + i, j:nz - 1 + j] += m
        p += points / np.maximum(n, 1)[..., None] * free * 1.4
        return n.reshape(-1) > 0


def _middles(p) -> np.ndarray:
    return (p[:-1, :-1] + p[1:, :-1] + p[:-1, 1:] + p[1:, 1:]) / 4


class _Solid:
    """Keeps points outside shapes, by way of a grid of distances around them."""

    def __init__(self, shapes, thick: float, step: float, cloth: np.ndarray):
        body = join(shapes) if isinstance(shapes, (list, tuple)) else shapes
        pad = max(step * 1.5, thick * 4)
        # Only where the cloth can get to: it may be a small rag on a big car.
        low, high = cloth.min((0, 1)), cloth.max((0, 1))
        around = (high - low).max() * 0.4 * np.array([1, 0, 1]) + pad
        self.low = np.maximum(body.low - pad, low - around - [0, np.inf, 0])
        span = np.maximum(np.minimum(body.high + pad, high + around) - self.low, pad)
        self.cell = max(span.max() / 90, step * 0.3)
        self.n = np.ceil(span / self.cell).astype(int) + 1
        axes = [self.low[i] + np.arange(self.n[i]) * self.cell for i in range(3)]
        grid = np.stack(np.meshgrid(*axes, indexing='ij'), -1).reshape(-1, 3)
        bvh = tree(body)
        find, thin = bvh.find_nearest, self.cell * 2.2
        out = np.zeros((len(grid), 4))
        for i, q in enumerate(grid.tolist()):
            at, normal, _, d = find(q)
            away = (q[0] - at[0], q[1] - at[1], q[2] - at[2])
            side = 1.0 if away[0] * normal[0] + away[1] * normal[1] + away[2] * normal[2] >= 0 else -1.0
            out[i] = (away[0] * side / d, away[1] * side / d, away[2] * side / d, side * d) if d > 1e-9 else (*normal, 0.0)
            # A sheet of metal is thinner than this grid can tell. What gets under it by less than
            # that goes back up.
            if normal[1] < -0.3 and d < thin:
                top, up, _, _ = bvh.ray_cast(q, (0, 1, 0), thin)
                if top is not None and up[1] < 0:
                    top, up, _, _ = bvh.ray_cast((q[0], top[1] + 1e-5, q[2]), (0, 1, 0), thin)
                if top is not None and up[1] > 0 and top[1] - q[1] < thin:
                    out[i] = (0, 1, 0, q[1] - top[1])
        self.grid, self.thick = out.reshape(*self.n, 4), thick

    def _depths(self, p: np.ndarray) -> np.ndarray:
        """How far each point has to move to be outside."""
        q = (p.reshape(-1, 3) - self.low) / self.cell
        c = np.floor(q).astype(int)
        good = np.flatnonzero(((c >= 0) & (c < self.n - 1)).all(1))
        move = np.zeros((len(q), 3))
        f, c = (q - c)[good], c[good]
        value = np.zeros((len(good), 4))
        for dx in (0, 1):
            for dy in (0, 1):
                for dz in (0, 1):
                    w = (f[:, 0] if dx else 1 - f[:, 0]) * (f[:, 1] if dy else 1 - f[:, 1]) * (f[:, 2] if dz else 1 - f[:, 2])
                    value += w[:, None] * self.grid[c[:, 0] + dx, c[:, 1] + dy, c[:, 2] + dz]
        deep = np.maximum(self.thick - value[:, 3], 0)
        move[good] = unit(value[:, :3]) * deep[:, None]
        return move.reshape(p.shape)

    def push_out(self, p: np.ndarray, free: np.ndarray) -> np.ndarray:
        """Moves a cloth's points out, and also what lies half way between them, or a sharp corner
        would poke through the threads."""
        move = self._depths(p)
        p += move * free
        touching = move.any(2)
        for a, b in ((p[:-1], p[1:]), (p[:, :-1], p[:, 1:]), (p[:-1, :-1], p[1:, 1:]), (p[1:, :-1], p[:-1, 1:])):
            move = self._depths((a + b) / 2)
            a += move * 0.5
            b += move * 0.5
        return touching.reshape(-1)


def rag(w=0.26, d=0.22, on=None, folds=2, thick=None, points=34, steps=150, seed=None) -> Shape:
    """A cloth folded in a hurry and thrown down, corner turned over: ready to use. `on` is what it
    lands on; move that under the origin first, or move the rag's landing place with `Cloth`."""
    rng = chance('rag', w, d, folds, seed=seed)
    cloth = Cloth(w, d, points, thick, seed=int(rng.integers(1 << 30)))
    for i in range(folds):
        cloth.fold('xz'[i % 2], 0.5 + rng.uniform(-0.08, 0.08))
        cloth.p -= cloth.p.mean((0, 1)) * [1, 0, 1]
    height = join(on).high[1] if on is not None else 0.0
    corner = cloth.p.reshape(-1, 3)[np.argmax(cloth.p.reshape(-1, 3) @ [1, 0.3, 1])]
    cloth.pinch(corner, corner * [0.45, 1, 0.5] + [0, w * 0.12, 0], w * 0.11)
    cloth.crumple(0.07).move(0, height + cloth.step - cloth.p[..., 1].min(), 0).drop(on, steps=steps, stiff=0.3)
    return cloth.shape(fray=cloth.step * 0.4).material('weave', 'rag_red')
