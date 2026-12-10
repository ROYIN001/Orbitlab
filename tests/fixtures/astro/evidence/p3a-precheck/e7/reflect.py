"""Point 1 (first half) and point 5: the reference reader's own lists, by reflection (its source is not here).
The Key enums are the reader's keywords; the processing-state methods of the parsers give the section order."""
import zipfile, re
from e7ok import *
J = jpype.JClass
P = 'org.orekit.files.ccsds.'
print('Orekit', J('org.orekit.utils.OrekitConfiguration').getOrekitVersion() if hasattr(J('org.orekit.utils.OrekitConfiguration'), 'getOrekitVersion') else '?')
for name in ('section.HeaderKey', 'section.KvnStructureKey', 'section.MetadataKey', 'ndm.odm.OdmHeaderKey' if False else 'ndm.odm.OdmMetadataKey',
             'ndm.odm.CommonMetadataKey', 'ndm.odm.StateVectorKey', 'ndm.odm.KeplerianElementsKey', 'ndm.odm.SpacecraftParametersKey',
             'ndm.odm.CartesianCovarianceKey', 'ndm.odm.opm.ManeuverKey', 'ndm.odm.oem.OemMetadataKey', 'ndm.odm.oem.OemDataSubStructureKey',
             'ndm.odm.oem.InterpolationMethod', 'ndm.ParsedUnitsBehavior', 'utils.lexical.TokenType', 'definitions.TimeSystem',
             'definitions.CelestialBodyFrame', 'definitions.OrbitRelativeFrame', 'definitions.CenterName'):
    c = J(P + name)
    vals = [str(v) for v in c.values()]
    print(f'{name} ({len(vals)}): {" ".join(vals)}')
for name in ('ndm.odm.opm.OpmParser', 'ndm.odm.oem.OemParser', 'ndm.odm.OdmParser', 'utils.parsing.AbstractConstituentParser', 'utils.lexical.KvnLexicalAnalyzer',
             'utils.lexical.ParseToken', 'ndm.ParserBuilder', 'ndm.AbstractBuilder', 'ndm.WriterBuilder', 'utils.generation.KvnGenerator',
             'utils.generation.AbstractGenerator', 'ndm.odm.oem.OemWriter', 'ndm.odm.opm.OpmWriter', 'ndm.odm.opm.OpmData', 'ndm.odm.oem.OemMetadata',
             'ndm.odm.OdmHeader', 'section.Header', 'ndm.odm.oem.OemSegment', 'ndm.odm.oem.OemData', 'utils.generation.AbstractMessageWriter', 'utils.parsing.AbstractMessageParser'):
    c = J(P + name).class_
    print(f'\n== {name}')
    for f in c.getDeclaredFields():
        s = str(f.toGenericString()).replace('org.orekit.files.ccsds.', '').replace('java.lang.', '').replace('java.util.', '')
        extra = ''
        mod = f.getModifiers()
        if (mod & 8) and (mod & 16):       # static final: show the value of strings, numbers and patterns
            try:
                f.setAccessible(True); v = f.get(None)
                if v is not None and str(f.getType().getName()) in ('java.lang.String', 'java.util.regex.Pattern', 'double', 'int', 'java.util.regex.Pattern'):
                    extra = f'  = {str(v)!r}'
            except Exception as ex:
                extra = f'  (value not readable: {type(ex).__name__})'
        print('   F', s, extra)
    for m in sorted(str(m.toGenericString()).replace('org.orekit.files.ccsds.', '').replace('java.lang.', '').replace('java.util.', '') for m in c.getDeclaredMethods()):
        if 'lambda$' not in m: print('   M', m)
with zipfile.ZipFile(str(J(P + 'ndm.ParserBuilder').class_.getProtectionDomain().getCodeSource().getLocation().getPath())) as z:
    msgs = z.read('assets/org/orekit/localization/OrekitMessages_en.utf8').decode()
print('\n== messages of the reference that name CCSDS, a keyword, a unit or a date (English file of the jar)')
for line in msgs.splitlines():
    if re.search(r'CCSDS|KEYWORD|KEY_|UNIT|UNABLE_TO_PARSE|NON_CHRONOLOGICAL|UNSUPPORTED_FILE_FORMAT|UNINITIALIZED|UNEXPECTED|OUT_OF_RANGE_DATE|NON_EXISTENT|UNKNOWN_TIME|LEAP', line.split('=')[0]):
        print('  ', line[:230])
