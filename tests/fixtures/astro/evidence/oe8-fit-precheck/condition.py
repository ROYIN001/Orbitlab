"""The unit-column condition of the linear problems as the fixture draws them, over the condition asked: 40 seeds of the 48 kinds."""
import numpy as np, linear
worst = {}
for seed in range(40):
    rng = np.random.default_rng(seed)
    for n in (6, 7, 8):
        for m in (n, n + 1, 18, 40):
            for k in (1, 1e3, 1e6, 1e8):
                A, b = linear.make(rng, m, n, k, 4, 1, 1e6)
                B = A / np.sqrt((A * A).sum(0)); s = np.linalg.svd(B, compute_uv=False)
                r = (s[0] / s[-1]) / k
                lo, hi = worst.get(k, (1e9, 0)); worst[k] = (min(lo, r), max(hi, r))
print(worst)
