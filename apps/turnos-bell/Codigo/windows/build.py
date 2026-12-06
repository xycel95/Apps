"""Empaquetado Win64 en Linux con GCC, LLVM 19 y GNU binutils."""
from pathlib import Path
import ctypes as c, subprocess as sp, re, tempfile, struct, os, sys
BASE=Path(__file__).resolve().parents[1]
def version_parts():
    header = (BASE/'windows/version.h').read_text(encoding='ascii')
    return tuple(int(re.search(r'^#define TB_' + k + r' (\d+)$', header, re.M)[1])
                 for k in ('MAJOR', 'MINOR', 'PATCH'))

def manifest_bytes():
    template = (BASE/'windows/manifest.xml').read_bytes()
    value = '.'.join(map(str, (*version_parts(), 0))).encode('ascii')
    return template.replace(b'@ASSEMBLY_VERSION@', value)

def bundle():
    app=BASE/'app'
    html=(app/'index.html').read_text(encoding='utf-8')
    for f in ('theme','model','solver','excel','ui','desktop','sugerencias','config','files','backup'):
        html=html.replace('/* '+f+'.js */',(app/(f+'.js')).read_text(encoding='utf-8'))
    html=html.replace('/* style.css */',(app/'style.css').read_text(encoding='utf-8'))
    import base64
    logo=(app/'bell.svg').read_bytes()
    report_logo = (b'<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 48 48">'
                   b'<rect width="48" height="48" rx="9" fill="#6c3196"/>'
                   + logo.replace(b'<svg ', b'<svg x="6" y="6" width="36" height="36" ', 1) + b'</svg>')
    def image_uri(svg):
        return 'data:image/svg+xml;base64,' + base64.b64encode(svg).decode('ascii')
    return (html.replace('@VERSION@','.'.join(map(str,version_parts())))
            .replace('@BELL@',image_uri(logo)).replace('@EXPORT_BELL@',image_uri(report_logo)))
def main():
    out=Path(sys.argv[1]).resolve();out.parent.mkdir(parents=True,exist_ok=True)
    lib=c.CDLL('libLLVM-19.so')
    def fn(name,rest,*args):
        f=getattr(lib,name);f.restype=rest;f.argtypes=list(args);return f
    v=c.c_void_p;s=c.c_char_p;i=c.c_int
    for name in ('TargetInfo','Target','TargetMC','AsmParser','AsmPrinter'):fn('LLVMInitializeX86'+name,None)()
    triple=b'x86_64-pc-windows-msvc';err=s();tgt=v()
    if fn('LLVMGetTargetFromTriple',i,s,c.POINTER(v),c.POINTER(s))(triple,c.byref(tgt),c.byref(err)):raise RuntimeError(err.value)
    mach=fn('LLVMCreateTargetMachine',v,v,s,s,s,i,i,i)(tgt,triple,b'x86-64',b'',2,0,0)
    def assemble(name,asm):
        mod=fn('LLVMModuleCreateWithName',v,s)(name.encode());fn('LLVMSetTarget',None,v,s)(mod,triple)
        a=asm.encode();fn('LLVMSetModuleInlineAsm2',None,v,s,c.c_size_t)(mod,a,len(a))
        if fn('LLVMTargetMachineEmitToFile',i,v,v,s,i,c.POINTER(s))(mach,mod,(name+'.obj').encode(),1,c.byref(err)):raise RuntimeError(err.value)
    with tempfile.TemporaryDirectory() as work:
        os.chdir(work)
        def run(*cmd):sp.run(cmd,check=True)
        Path('app.html').write_bytes(bundle().encode('utf-8'))
        for module in ('inicio','actualizar','salida'):
            run('gcc','-S','-Os','-std=c11','-ffreestanding','-fno-builtin','-fno-asynchronous-unwind-tables','-fno-unwind-tables','-fno-stack-protector','-fno-ident','-fpie','-mno-red-zone','-fshort-wchar','-mabi=ms','-mno-stack-arg-probe','-fno-jump-tables',str(BASE/'windows'/(module+'.c')),'-o','main.s')
            asm=Path('main.s').read_text();asm=re.sub(r'^\s*\.(?:file|type|size|local|ident)\s+.*$','',asm,flags=re.M)
            asm=re.sub(r'^\s*\.section\s+\.rodata[^\n]*',r'\n.section .rdata,"dr"',asm,flags=re.M)
            asm=re.sub(r'^\s*\.section\s+\.note[^\n]*','',asm,flags=re.M)
            asm=re.sub(r'^\s*\.comm\s+([\w.$]+),(\d+),(\d+)',lambda m:'\n.lcomm '+m[1]+','+m[2]+','+m[3],asm,flags=re.M)
            assemble(module,asm)
        assemble('doc','.section .rdata,"dr"\n.globl document_start,document_size\ndocument_start:\n.incbin "app.html"\ndocument_end:\n.balign 4\ndocument_size:\n.long document_end-document_start\n.balign 8\n.quad document_start\n')
        assemble('stub','.text\n.globl stub\nstub:\nret\n')
        dlls={
            'KERNEL32': ['GetEnvironmentVariableW','GetFileAttributesW','CreateDirectoryW','CreateFileW','WriteFile','ReadFile','FlushFileBuffers','CloseHandle','GetCurrentProcessId','MoveFileExW','DeleteFileW','CopyFileW','CreateProcessW','WideCharToMultiByte','ExitProcess','GetModuleFileNameW','GetCommandLineW','LocalFree','CreateMutexW','ReleaseMutex','WaitForSingleObject','GetExitCodeProcess','FindFirstFileW','FindNextFileW','FindClose','GetSystemTimeAsFileTime'],
            'USER32': ['MessageBoxW','EnumWindows','GetClassNameW','GetWindowTextW','IsWindow','IsIconic','ShowWindow','SetForegroundWindow','PostMessageW','GetSystemMetrics'],
            'SHELL32': ['CommandLineToArgvW'],
            'VERSION': ['GetFileVersionInfoSizeW','GetFileVersionInfoW','VerQueryValueW'],
            'ADVAPI32': ['RegCreateKeyExW','RegSetValueExW','RegCloseKey'],
            'WINHTTP': ['WinHttpOpen','WinHttpSetTimeouts','WinHttpConnect','WinHttpOpenRequest','WinHttpSetOption','WinHttpSendRequest','WinHttpReceiveResponse','WinHttpQueryHeaders','WinHttpReadData','WinHttpCloseHandle'],
            'BCRYPT': ['BCryptOpenAlgorithmProvider','BCryptCreateHash','BCryptHashData','BCryptFinishHash','BCryptDestroyHash','BCryptCloseAlgorithmProvider']
        }
        dlls['KERNEL32'].append('Sleep')
        for dll,funcs in dlls.items():
            Path(dll+'.def').write_text('LIBRARY '+dll+'.dll\nEXPORTS\n'+'\n'.join(f+'=stub' for f in funcs))
            run('ld','-mi386pep','--dll','--entry','stub','--out-implib',dll+'.a','-o',dll+'.dll','stub.obj',dll+'.def')
        # The resources are all Win32 data, never executed. Resource payload pointers are RVA relocations.
        ico=(BASE/'windows/icon.ico').read_bytes();count=struct.unpack_from('<H',ico,4)[0]
        group=bytearray(struct.pack('<HHH',0,1,count));nodes={3:{},14:{},24:{}}
        for j in range(count):
            w,h,n,res,planes,depth,size,offset=struct.unpack_from('<BBBBHHII',ico,6+j*16)
            group.extend(struct.pack('<BBBBHHIH',w,h,n,0,planes,depth,size,j+1));nodes[3][j+1]={0:ico[offset:offset+size]}
        nodes[14][1]={0:bytes(group)};nodes[24][1]={0:manifest_bytes()}
        def version_block(key, value=b'', *, string=False, children=()):
            def pad(b):
                return b + bytes(-len(b) % 4)
            header = pad(bytes(6) + (key + '\0').encode('utf-16le'))
            body = header + value
            for child in children:
                body = pad(body) + child
            size = len(value) // 2 if string else len(value)
            return struct.pack('<HHH', len(body), size, int(string)) + body[6:]
        major, minor, patch = version_parts()
        ver_ms,ver_ls = (major<<16)|minor, patch<<16
        ver = '.'.join(map(str,(major,minor,patch)))
        fixed = struct.pack('<13I', 0xFEEF04BD, 0x10000, ver_ms, ver_ls, ver_ms, ver_ls,
                            0x3f, 0, 0x40004, 1, 0, 0, 0)
        strings = {'FileDescription':'Planificador de horarios del restaurante',
                   'FileVersion':ver,'InternalName':'TurnosBell',
                   'OriginalFilename':'TurnosBell.exe','ProductName':'Turnos Bell','ProductVersion':ver}
        table = version_block('0c0a04b0', string=True, children=[
            version_block(k, (v+'\0').encode('utf-16le'), string=True) for k,v in strings.items()])
        translation = version_block('Translation', struct.pack('<HH', 0x0c0a, 1200))
        nodes[16] = {1:{0:version_block('VS_VERSION_INFO', fixed, children=[
            version_block('StringFileInfo', string=True, children=[table]),
            version_block('VarFileInfo', string=True, children=[translation])])}}
        sections=['.section .rsrc,"dr"','res_base:'];payload=[]
        def tree(dic,label):
            sections.extend([label+':','.long 0,0','.short 0,0,0,'+str(len(dic))])
            for k,val in sorted(dic.items()):
                child=label+'_'+str(k);sections.extend(['.long '+str(k),'.long '+child+'-res_base'+('+0x80000000' if isinstance(val,dict) else '')])
            for k,val in sorted(dic.items()):
                child=label+'_'+str(k)
                if isinstance(val,dict):tree(val,child)
                else:
                    f=child+'.bin';Path(f).write_bytes(val);sections.extend([child+':','.rva '+child+'_data','.long '+str(len(val))+',0,0']);payload.extend(['.balign 4',child+'_data:', '.incbin "'+f+'"'])
        tree(nodes,'root');assemble('res','\n'.join(sections+payload)+'\n')
        run('ld','-mi386pep','--subsystem','windows:6.2','--entry','entry','--image-base','0x140000000','--gc-sections','--dynamicbase','--nxcompat','--no-insert-timestamp','-s','-o',str(out),'inicio.obj','actualizar.obj','salida.obj','doc.obj','res.obj',*[k+'.a' for k in dlls])
if __name__=='__main__':main()
