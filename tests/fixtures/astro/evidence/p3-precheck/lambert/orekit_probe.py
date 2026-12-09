import os
import orekit_jpype, jpype
orekit_jpype.initVM()
from java.io import File
from org.orekit.data import DataContext, ZipJarCrawler
mgr = DataContext.getDefault().getDataProvidersManager()
mgr.addProvider(ZipJarCrawler(File(os.path.abspath(os.environ['P3_DATA']))))
from pathlib import Path
def jar_of(name):
    return str(jpype.JClass(name).class_.getProtectionDomain().getCodeSource().getLocation().getPath())
j = jar_of('org.orekit.estimation.iod.IodLambert'); print(j)
import zipfile
z = zipfile.ZipFile(j)
names = [n for n in z.namelist() if 'ambert' in n and n.endswith('.class') and 'package-info' not in n]
print(names)
for n in names:
    cn = n[:-6].replace('/', '.')
    if '$' in cn: continue
    c = jpype.JClass(cn)
    print('==', cn)
    for ctor in c.class_.getConstructors(): print('  ctor', ctor)
    for m in c.class_.getDeclaredMethods(): print('  ', m)
import glob, os
print(glob.glob(os.path.dirname(j) + '/*source*'))
