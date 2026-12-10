"""The seeded sample of 1,000,000 doubles used by numtext.py and wrong.py: Python's random.Random(20261209) (Mersenne
Twister), in this order: 300,000 positions uniform in +-5e7 m; 200,000 velocities uniform in +-1.2e4 m/s; 100,000
accelerations uniform in +-10 m/s^2; 100,000 of magnitude 10**U(-12, 13) with a random sign; 100,000 'short' values
(a position rounded to 0..6 decimals); 200,000 raw bit patterns (struct, any finite double including subnormals)."""
import random, struct, math
SEED = 20261209


def doubles(n=1_000_000):
    rng = random.Random(SEED)
    out = [rng.uniform(-5e7, 5e7) for _ in range(n * 3 // 10)]
    out += [rng.uniform(-1.2e4, 1.2e4) for _ in range(n * 2 // 10)]
    out += [rng.uniform(-10, 10) for _ in range(n // 10)]
    out += [rng.choice((-1, 1)) * 10 ** rng.uniform(-12, 13) for _ in range(n // 10)]
    out += [round(rng.uniform(-5e7, 5e7), rng.randrange(7)) for _ in range(n // 10)]
    while len(out) < n:
        x = struct.unpack('<d', struct.pack('<Q', rng.getrandbits(64)))[0]
        if math.isfinite(x): out.append(x)
    return out


EDGES = [0.0, -0.0, 1e-7, 1.5e21, 1e21, 1e22, 9.999999999999999e20, 1e-6, 1e-5, 1e-4, 0.001, 0.0009999999999999998, 1.0, -1.0, 1000.0, 999.9999999999999,
         7000000.0, 42164170.0, 123456789012345680.0, 9007199254740992.0, 9007199254740994.0, 0.1, 0.3, 1 / 3, 5e-324, 2.2250738585072014e-308,
         2.225073858507201e-308, 1.7976931348623157e308, 4.9e-321, 1e-320, 0.0005, 0.00049999, 4.35e-4, 1e-3 * 1.0000000000000002, 6378137.0, -6778137.0,
         1935684.328945994, -7062.287242791492, 5e-7, 8.41e21, 2.0 ** 70, 2.0 ** -1074 * 1001, 1e300, -1e-300]
