"""W-L pre-check A, bound 2: Vallado et al. (AIAA 2006-6753, Appendix C) TEME -> ITRF by ERFA alone, to say whether
the 78 mm that the base's framesAt leaves against the paper is the base's or the published values'.
UTC 2004-04-06 07:51:28.386 by dtf2d, UT1 by utcut1 with dUT1 = -0.439961 s, gmst82, pom00(xp, yp, 0).
Run:  python -I vallado_erfa.py
"""
import numpy as np, erfa, math
AS = math.pi / (180 * 3600)
u1, u2 = erfa.dtf2d('UTC', 2004, 4, 6, 7, 51, 28.386)
ut1 = erfa.utcut1(u1, u2, -0.439961)
teme = np.array([5094.18010720, 6127.64470520, 6380.34453270])
itrf = np.array([-1033.47938300, 7901.29527540, 6380.35659580])
pef_paper = np.array([-1033.4750313, 7901.3055856, 6380.3445328])
g = erfa.gmst82(*ut1)
pef = erfa.rxp(erfa.rz(g, erfa.ir()), teme)
r = erfa.rxp(erfa.pom00(-0.140682 * AS, 0.333309 * AS, 0.0), pef)
print('ERFA route: ITRF off the paper by %.6f m (PEF off by %.6f m)' % (np.linalg.norm(r - itrf) * 1000, np.linalg.norm(pef - pef_paper) * 1000))
# the angle about z that would put the PEF on the paper's
dang = math.atan2(pef_paper[1], pef_paper[0]) - math.atan2(pef[1], pef[0])
print('the paper\'s PEF is turned %.3e rad (%.5f arcsec, %.3f ms of UT1) about z from ERFA\'s' % (dang, dang / AS, -dang / 7.2921159e-5 * 1000))
