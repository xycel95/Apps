"""Prepara una publicación local. No contacta con GitHub."""
import argparse
import hashlib
import json
from datetime import date
from pathlib import Path
import shutil
import struct
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

from build import version_parts

ROOT = Path(__file__).resolve().parents[2]
PREFIX = 'apps/turnos-bell/'
RAW = 'https://raw.githubusercontent.com/xycel95/Apps/turnos-bell/' + PREFIX


def pe_version(data):
    """Lee el número de versión y el nombre del producto de los recursos PE32+."""
    def u16(p):
        return struct.unpack_from('<H', data, p)[0]

    def u32(p):
        return struct.unpack_from('<I', data, p)[0]

    pe = u32(60)
    if data[:2] != b'MZ' or data[pe:pe+4] != b'PE\0\0' or u16(pe+4) != 0x8664 or u16(pe+24) != 0x20b:
        raise ValueError('Se esperaba un ejecutable PE32+ para Windows x64')
    optional = pe+24
    sections = optional+u16(pe+20)

    def offset(rva):
        for i in range(u16(pe+6)):
            section = sections+40*i
            virtual, size, raw = struct.unpack_from('<III', data, section+12)
            if virtual <= rva < virtual+size:
                return raw+rva-virtual
        raise ValueError('Recurso fuera del archivo')

    root = offset(u32(optional+112+16))
    directory = root
    for wanted in (16, 1, None):
        count = u16(directory+12)+u16(directory+14)
        for i in range(count):
            entry = directory+16+i*8
            if wanted is None or u32(entry)==wanted:
                child = u32(entry+4)
                directory = root+(child & 0x7fffffff)
                break
        else:
            raise ValueError('No se encontró el recurso de versión')
    resource = offset(u32(directory))
    end = resource+u16(resource)

    def block(pos):
        length, size, kind = struct.unpack_from('<HHH', data, pos)
        key_end = pos+6
        while key_end < pos+length and u16(key_end):
            key_end += 2
        key = data[pos+6:key_end].decode('utf-16le')
        value = (key_end+2+3)&~3
        value_end = value+size*(2 if kind else 1)
        if not length or pos+length>end or value_end>pos+length:
            raise ValueError('Estructura de versión no válida')
        children = {}
        cursor = (value_end+3)&~3
        while cursor+6 <= pos+length:
            name, content, cursor = block(cursor)
            children[name] = content
        return key, (data[value:value_end], children), (pos+length+3)&~3

    name, (value, children), _ = block(resource)
    signature, _, ms, ls = struct.unpack_from('<4I', value)
    if name!='VS_VERSION_INFO' or signature!=0xfeef04bd or ls&65535:
        raise ValueError('Versión del ejecutable no válida')
    product = children['StringFileInfo'][1]['0c0a04b0'][1]['ProductName'][0].decode('utf-16le').rstrip('\0')
    if product!='Turnos Bell':
        raise ValueError('El ejecutable pertenece a otro producto')
    return ms>>16, ms&65535, ls>>16


def info(path):
    relative = path.relative_to(ROOT).as_posix()
    return dict(available=True, filename=path.name, path=PREFIX+relative, url=RAW+relative,
                sha256=hashlib.sha256(path.read_bytes()).hexdigest(), size_bytes=path.stat().st_size,
                integrity_url=RAW+'descargas/SHA256SUMS.txt')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('ejecutable', type=Path)
    parser.add_argument('--fecha', type=date.fromisoformat, required=True)
    args = parser.parse_args()
    raw = args.ejecutable.read_bytes()
    parts = version_parts()
    if pe_version(raw)!=parts or not 0<len(raw)<=40*1024*1024:
        raise ValueError('Revisa la versión de version.h y el tamaño del ejecutable')
    version = '.'.join(map(str,parts))
    binary = ROOT/'descargas/versiones'/version/'TurnosBell.exe'
    if binary.exists() and binary.read_bytes()!=raw:
        raise ValueError('Esta versión ya tiene un ejecutable distinto. Asigna un nuevo número de versión.')
    binary.parent.mkdir(parents=True, exist_ok=True)
    if not binary.exists():
        shutil.copyfile(args.ejecutable, binary)
    download = ROOT/'descargas'/f'TurnosBell_{version}_Windows.zip'
    allowed = {'.c','.cjs','.h','.ico','.js','.html','.md','.xml','.svg','.rc','.py','.css'}
    sources = [(p, 'Proyecto/'+p.relative_to(ROOT/'Codigo').as_posix()) for p in sorted((ROOT/'Codigo').rglob('*'))
               if p.is_file() and p.suffix in allowed and not any(s.startswith('.') for s in p.relative_to(ROOT/'Codigo').parts)]
    build_date = args.fecha.timetuple()[:3]+(0,0,0)
    with ZipFile(download, 'w', compression=ZIP_DEFLATED) as archive:
        for path, name in [(binary,'TurnosBell.exe'),(ROOT/'docs/Guia-rapida.txt','Guia-rapida.txt'),*sources]:
            member = ZipInfo(name,build_date)
            member.compress_type=ZIP_DEFLATED
            archive.writestr(member,path.read_bytes())
    package, exe = info(download), info(binary)
    checksum = f"{package['sha256']}  {download.name}\n{exe['sha256']}  versiones/{version}/TurnosBell.exe\n"
    (ROOT/'descargas/SHA256SUMS.txt').write_bytes(checksum.encode('ascii'))
    channel = f"TurnosBell/1\nversion={version}\nsize={len(raw)}\nsha256={exe['sha256']}\n"
    (ROOT/'actualizaciones').mkdir(exist_ok=True)
    (ROOT/'actualizaciones/estable.txt').write_bytes(channel.encode('ascii'))
    manifest_file = ROOT/'app.json'
    app = json.loads(manifest_file.read_text(encoding='utf-8'))
    app.update(version=version, release_date=args.fecha.isoformat(), download=package, executable=exe)
    manifest_file.write_bytes((json.dumps(app, ensure_ascii=False, indent=2)+'\n').encode('utf-8'))
    print(download.name, package['sha256'])
    print(binary.name, exe['sha256'])


if __name__ == '__main__':
    main()
