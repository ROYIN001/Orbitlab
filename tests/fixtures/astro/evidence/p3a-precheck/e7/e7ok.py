"""Shared set-up of the E-7 pre-check scripts: the reference tool as the project sets it up (ok.py of the p3-precheck
folder), the CCSDS classes, and small helpers. Paths come from P3_REPO, P3_OUT, P3_DATA only."""
import os, sys
from pathlib import Path
HERE = Path(__file__).resolve().parent
REPO = Path(os.environ['P3_REPO']).resolve()
sys.path.insert(0, str(REPO / 'tests/fixtures/astro/evidence/p3-precheck'))
from ok import *            # noqa: starts the JVM, gives gcrf, utc, t0, GM, orbit(), propagator(), pv6() ...
from java.io import StringWriter
from java.lang import Double as JDouble
from org.orekit.data import DataSource
from org.orekit.files.ccsds.ndm import ParserBuilder, WriterBuilder
from org.orekit.files.ccsds.utils.generation import KvnGenerator
from org.orekit.files.ccsds.definitions import TimeSystem, FrameFacade, BodyFacade
from org.orekit.files.ccsds.ndm.odm import OdmHeader
from org.orekit.files.ccsds.ndm.odm.oem import OemMetadata, StreamingOemWriter, InterpolationMethod
from org.orekit.errors import OrekitException
SAMPLES = HERE / 'samples'
SEED = 20261209


def bits(x):
    import struct
    return struct.unpack('<Q', struct.pack('<d', float(x)))[0]


def ulps(a, b):
    """distance of two finite doubles in units in the last place (0 = same bits; +0 and -0 count as different)"""
    ia, ib = bits(a), bits(b)
    if ia == ib: return 0
    sa = -(ia & (2**63 - 1)) if ia >> 63 else ia
    sb = -(ib & (2**63 - 1)) if ib >> 63 else ib
    return abs(sa - sb) if sa != sb else 1


def reaction(fn):
    """run fn(); return ('ok', value) or ('throws', exception class and message, one line)"""
    try:
        return 'ok', fn()
    except jpype.JException as ex:
        msg = str(ex.getMessage() if hasattr(ex, 'getMessage') else ex)
        return 'throws', f'{ex.getClass().getSimpleName()}: {" ".join(msg.split())}'


def parse_opm(path_or_text, pb=None, name='x.opm'):
    pb = pb or ParserBuilder().withMu(GM)
    return pb.buildOpmParser().parseMessage(src(path_or_text, name))


def parse_oem(path_or_text, pb=None, name='x.oem'):
    pb = pb or ParserBuilder().withMu(GM)
    return pb.buildOemParser().parseMessage(src(path_or_text, name))


def src(path_or_text, name):
    """a DataSource of a file (Path) or of bytes/text held in memory (no temporary file)"""
    if isinstance(path_or_text, Path): return DataSource(str(path_or_text))
    data = path_or_text if isinstance(path_or_text, bytes) else path_or_text.encode('utf-8')
    from java.io import ByteArrayInputStream
    Opener = jpype.JClass('org.orekit.data.DataSource$StreamOpener')
    return DataSource(name, jpype.JProxy(Opener, dict={'openOnce': lambda: ByteArrayInputStream(data)}))
