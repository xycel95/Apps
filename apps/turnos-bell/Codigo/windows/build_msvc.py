"""Compila desde la consola x64 de herramientas de Visual Studio en Windows."""
import subprocess
import sys
import tempfile
import shutil
from pathlib import Path

from build import bundle, manifest_bytes


def main():
    directory = Path(__file__).resolve().parent
    target = Path(sys.argv[1] if len(sys.argv) > 1 else 'TurnosBell.exe').resolve()
    target.parent.mkdir(parents=True, exist_ok=True)
    data = bundle().encode('utf-8')
    with tempfile.TemporaryDirectory() as working:
        temp = Path(working)
        values = ',\n'.join(','.join(str(b) for b in data[i:i+32]) for i in range(0, len(data), 32))
        (temp / 'document.c').write_text(
            'const unsigned char document_start[] = {\n' + values +
            '\n};\nconst unsigned int document_size = sizeof(document_start);\n', encoding='ascii')
        for filename in ('version.rc', 'version.h', 'icon.ico'):
            shutil.copyfile(directory / filename, temp / filename)
        (temp / 'manifest.xml').write_bytes(manifest_bytes())
        subprocess.run(['rc', '/nologo', '/fo', str(temp / 'version.res'), 'version.rc'],
                       cwd=temp, check=True)
        for source in [directory / 'inicio.c', directory / 'actualizar.c', directory / 'salida.c', temp / 'document.c']:
            subprocess.run(['cl', '/nologo', '/c', '/utf-8', '/std:c11', '/O1', '/GS-', '/MT',
                            str(source), '/Fo' + str(temp / (source.stem + '.obj'))],
                           cwd=temp, check=True)
        subprocess.run(['link', '/nologo', '/SUBSYSTEM:WINDOWS', '/ENTRY:entry',
                        '/DYNAMICBASE', '/NXCOMPAT', '/MACHINE:X64', '/MANIFEST:NO',
                        'inicio.obj', 'actualizar.obj', 'salida.obj', 'document.obj', 'version.res', 'kernel32.lib', 'user32.lib',
                        'shell32.lib', 'version.lib', 'advapi32.lib', 'winhttp.lib', 'bcrypt.lib',
                        '/OUT:' + str(target)], cwd=temp, check=True)


if __name__ == '__main__':
    main()
