"""Phase 3 pre-check: the reference tool's readers and writers of CCSDS orbit messages, tried once.
(1) an OPM written here by hand as KVN is read by the reference; (2) the reference writes it back as KVN and as XML
and reads both again: the state must come back bit for bit; (3) the reference writes an OEM of a propagated
ephemeris (KVN and XML), reads it back, and interpolates it; (4) what versions, frames and time systems it names."""
import numpy as np
from ok import *
from java.io import StringWriter, File as JFile
from org.orekit.data import DataSource
from org.orekit.files.ccsds.ndm import ParserBuilder, WriterBuilder
from org.orekit.files.ccsds.utils.generation import KvnGenerator, XmlGenerator
from org.orekit.files.ccsds.definitions import TimeSystem, FrameFacade, BodyFacade, CenterName
from org.orekit.files.ccsds.ndm.odm.oem import OemMetadata, StreamingOemWriter, InterpolationMethod
from org.orekit.files.ccsds.ndm.odm import OdmHeader
from org.orekit.files.ccsds.utils import FileFormat

HERE = OUT
name, a, e, inc, raan, argp, nu, days = ORBITS[0]
o = orbit(a, e, inc, raan, argp, nu)
y0 = pv6(SpacecraftState(o))
opm = f"""CCSDS_OPM_VERS = 3.0
CREATION_DATE = 2026-12-09T00:00:00
ORIGINATOR = PRECHECK
OBJECT_NAME = STATION
OBJECT_ID = 2024-999A
CENTER_NAME = EARTH
REF_FRAME = GCRF
TIME_SYSTEM = UTC
EPOCH = 2024-03-20T12:00:00.000000
X = {y0[0] / 1000!r} [km]
Y = {y0[1] / 1000!r} [km]
Z = {y0[2] / 1000!r} [km]
X_DOT = {y0[3] / 1000!r} [km/s]
Y_DOT = {y0[4] / 1000!r} [km/s]
Z_DOT = {y0[5] / 1000!r} [km/s]
MASS = 1000.0 [kg]
SOLAR_RAD_AREA = 10.0 [m**2]
SOLAR_RAD_COEFF = 1.5
DRAG_AREA = 10.0 [m**2]
DRAG_COEFF = 2.2
"""
(HERE / 'hand.opm').write_text(opm)
pb, wb = ParserBuilder().withMu(GM), WriterBuilder()


def state_of(m):
    pv = m.getPVCoordinates(); q, w = pv.getPosition(), pv.getVelocity()
    return [float(q.getX()), float(q.getY()), float(q.getZ()), float(w.getX()), float(w.getY()), float(w.getZ())], pv.getDate()


m = pb.buildOpmParser().parseMessage(DataSource(str(HERE / 'hand.opm')))
got, ep = state_of(m)
print('OPM written by hand, read by the reference: version', float(m.getHeader().getFormatVersion()), 'frame', str(m.getMetadata().getReferenceFrame().getName()),
      'time system', str(m.getMetadata().getTimeSystem()), '; state against what was written (m, m/s):', max(abs(g - w) for g, w in zip(got, y0)),
      '; epoch off', float(ep.durationFrom(t0)), 's; mass', float(m.getData().getMass()))
for fmt, ext in ((FileFormat.KVN, 'kvn'), (FileFormat.XML, 'xml')):
    path = HERE / f'reference.opm.{ext}'
    sw = StringWriter()
    gen = KvnGenerator(sw, 25, str(path.name), 1.0, 60) if ext == 'kvn' else XmlGenerator(sw, 2, str(path.name), 1.0, True, None)
    wb.buildOpmWriter().writeMessage(gen, m)
    path.write_text(str(sw.toString()))
    back, ep2 = state_of(pb.buildOpmParser().parseMessage(DataSource(str(path))))
    print(f'   written by the reference as {ext} and read again: state off {max(abs(g - w) for g, w in zip(back, y0)):.3e}, epoch off {float(ep2.durationFrom(t0))} s; {len(path.read_text().splitlines())} lines')
print('   the X line as the reference writes it:', [l for l in (HERE / 'reference.opm.kvn').read_text().splitlines() if l.startswith('X ')][0], '; as written by hand:', opm.splitlines()[9])

# ---- OEM
forces = dict(levels(name))['D']
for fmt, ext in ((FileFormat.KVN, 'kvn'), (FileFormat.XML, 'xml')):
    path = HERE / f'reference.oem.{ext}'
    sw = StringWriter()
    gen = KvnGenerator(sw, 25, str(path.name), 1.0, 60) if ext == 'kvn' else XmlGenerator(sw, 2, str(path.name), 1.0, True, None)
    header = OdmHeader(); header.setOriginator('PRECHECK'); header.setFormatVersion(3.0)
    md = OemMetadata(7)
    md.setObjectName('STATION'); md.setObjectID('2024-999A'); md.setTimeSystem(TimeSystem.UTC)
    md.setCenter(BodyFacade('EARTH', CelestialBodyFactory.getEarth())); md.setReferenceFrame(FrameFacade.map(gcrf))
    md.setInterpolationMethod(InterpolationMethod.LAGRANGE); md.setInterpolationDegree(7)
    w = StreamingOemWriter(gen, wb.buildOemWriter(), header, md)
    p = propagator(o, forces, 1e-9)
    p.setStepHandler(60.0, w.newSegment())
    p.propagate(t0.shiftedBy(6 * 3600.0)); w.close()
    path.write_text(str(sw.toString()))
    oem = pb.buildOemParser().parseMessage(DataSource(str(path)))
    seg = list(oem.getSegments())
    n = sum(len(list(s.getCoordinates())) for s in seg)
    # the file's states against the propagator's own at the same instants, and interpolated between them
    eph = oem.getSatellites().get('2024-999A').getPropagator()
    p2 = propagator(o, forces, 1e-9)
    worst_node, worst_mid = 0.0, 0.0
    for k in range(10, 350, 17):
        for dt_, is_node in ((k * 60.0, True), (k * 60.0 + 30.0, False)):
            d = t0.shiftedBy(dt_)
            a_, b_ = np.array(pv6(eph.propagate(d))), np.array(pv6(p2.propagate(d)))
            err = np.linalg.norm(a_[:3] - b_[:3])
            if is_node: worst_node = max(worst_node, err)
            else: worst_mid = max(worst_mid, err)
    print(f'OEM written by the reference as {ext} ({len(path.read_text().splitlines())} lines, {len(seg)} segment, {n} states), read again: at the stored instants off {worst_node:.2e} m; '
          f'half way between them, interpolated by the reference at degree 7, off {worst_mid:.2e} m')
lines = (HERE / 'reference.oem.kvn').read_text().splitlines()
print('   the first lines:'); print('\n'.join('      ' + l for l in lines[:22]))
