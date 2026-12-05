/* Lanzador Windows. El perfil y la URL local son los mismos que en 1.0.0. */
#include "escritorio.h"
W root_dir[MAXPATH], program_dir[MAXPATH], self_path[MAXPATH];
static W active_path[MAXPATH], html_path[MAXPATH], edge[MAXPATH], profile[MAXPATH];
static W procedure_cmd[MAXPATH], edge_cmd[MAXPATH], uri[MAXPATH];
static char utf8[MAXPATH * 3];
static Byte version_info[65536];

D wlen(const W *s) { D n=0; while(s[n]) n++; return n; }
B equalw(const W *a,const W *b) {
    while(*a && *a==*b) { a++; b++; }
    return *a==*b;
}
B appendw(W *out,const W *part) {
    D n=wlen(out), k=wlen(part);
    if(n+k>=MAXPATH) return 0;
    for(D i=0;i<=k;i++) out[n+i]=part[i];
    return 1;
}
B joinw(W *out,const W *a,const W *b) {
    if(out!=a) { out[0]=0; if(!appendw(out,a)) return 0; }
    return appendw(out,b);
}
B append_ascii(W *out,const char *s) {
    D n=wlen(out);
    while(*s) { if(n+1>=MAXPATH) return 0; out[n++]=(Byte)*s++; }
    out[n]=0; return 1;
}
B directory(const W *path) {
    if(CreateDirectoryW(path,0)) return 1;
    D attr=GetFileAttributesW(path);
    return attr!=FILE_NOT_FOUND && (attr&16);
}
B temporary(W *out,const W *dest) {
    char pid[12]; char *end=write_number(pid,GetCurrentProcessId()); *end=0;
    return joinw(out,dest,L".tmp-") && append_ascii(out,pid);
}
B atomic_write(const W *path,const void *data,D len) {
    static W tmp[MAXPATH]; D count=0;
    if(!temporary(tmp,path)) return 0;
    H f=CreateFileW(tmp,0x40000000,0,0,2,0x80,0);
    if(f==INVALID) return 0;
    B ok=WriteFile(f,data,len,&count,0) && count==len && FlushFileBuffers(f);
    CloseHandle(f);
    if(ok && MoveFileExW(tmp,path,SYNC_REPLACE)) return 1;
    DeleteFileW(tmp); return 0;
}
B read_small(const W *path,char *data,D cap,D *len) {
    H f=CreateFileW(path,0x80000000,1|4,0,3,0x80,0);
    if(f==INVALID) return 0;
    B ok=ReadFile(f,data,cap,len,0) && *len<cap;
    CloseHandle(f); if(ok) data[*len]=0;
    return ok;
}
B binary_version(const W *path,Version *version) {
    D ignored=0,n=GetFileVersionInfoSizeW(path,&ignored);
    if(!n || n>sizeof(version_info) || !GetFileVersionInfoW(path,0,n,version_info)) return 0;
    void *info=0; D size=0;
    if(!VerQueryValueW(version_info,L"\\StringFileInfo\\0c0a04b0\\ProductName",&info,&size) ||
       size<12 || !equalw((const W*)info,L"Turnos Bell")) return 0;
    if(!VerQueryValueW(version_info,L"\\",&info,&size) || size<sizeof(FixedInfo)) return 0;
    const FixedInfo *fixed=(const FixedInfo*)info;
    if(fixed->signature!=0xFEEF04BD || fixed->type!=1 || (fixed->versionLS&65535)) return 0;
    version->major=fixed->versionMS>>16; version->minor=fixed->versionMS&65535; version->patch=fixed->versionLS>>16;
    return 1;
}
B installed_version(Version *v) {
    char record[VERSION_TEXT_CAP+2]; D n=0;
    if(!read_small(active_path,record,sizeof(record),&n)) return 0;
    const char *p=record;
    return parse_version(&p,v) && *p++=='\n' && p==record+n;
}
B executable_for(Version version,W *directory_path,W *file_path) {
    char number[VERSION_TEXT_CAP]; format_version(version,number);
    return joinw(directory_path,program_dir,L"\\") && append_ascii(directory_path,number) &&
           joinw(file_path,directory_path,L"\\TurnosBell.exe");
}
H lock_named(const W *name,D timeout) {
    H m=CreateMutexW(0,0,name); if(!m) return 0;
    D result=WaitForSingleObject(m,timeout);
    if(result==0 || result==0x80) return m;
    CloseHandle(m);return 0;
}
void unlock(H mutex) { ReleaseMutex(mutex); CloseHandle(mutex); }
static B launch(const W *exe,W *command,B wait) {
    START startup={0}; PROCESS process={0}; startup.cb=sizeof(startup);
    if(!CreateProcessW(exe,command,0,0,0,0,0,root_dir,&startup,&process)) return 0;
    CloseHandle(process.thread);
    D code=1; B ok=!wait || (WaitForSingleObject(process.process,60000)==0 && GetExitCodeProcess(process.process,&code) && code==0);
    CloseHandle(process.process);return ok;
}
B spawn(const W *exe,const W *arg,B wait) {
    procedure_cmd[0]=0;
    if(!appendw(procedure_cmd,L"\"") || !appendw(procedure_cmd,exe) || !appendw(procedure_cmd,L"\"")) return 0;
    if(arg && (!appendw(procedure_cmd,L" ") || !appendw(procedure_cmd,arg))) return 0;
    return launch(exe,procedure_cmd,wait);
}
static B registry_value(const W *path,const W *name,const W *value) {
    H key=0; D created=0;
    H hkcu=(H)(UP)(I64)-2147483647;
    if(RegCreateKeyExW(hkcu,path,0,0,0,2,0,&key,&created)!=0) return 0;
    int result=RegSetValueExW(key,name,0,1,(const Byte*)value,(wlen(value)+1)*sizeof(W));
    RegCloseKey(key);return result==0;
}
static B register_button(const W *binary) {
    static W command[MAXPATH];
    if(!joinw(command,L"\"",binary) || !appendw(command,L"\" \"%1\"")) return 0;
    const W *root=L"Software\\Classes\\xycel-turnosbell";
    return registry_value(root,0,L"URL:Turnos Bell") && registry_value(root,L"URL Protocol",L"") &&
           registry_value(L"Software\\Classes\\xycel-turnosbell\\shell\\open\\command",0,command);
}
static B locate_edge(const W *var) {
    D count=GetEnvironmentVariableW(var,edge,MAXPATH);
    if(!count || count>=MAXPATH || !appendw(edge,L"\\Microsoft\\Edge\\Application\\msedge.exe")) return 0;
    D attr=GetFileAttributesW(edge);return attr!=FILE_NOT_FOUND && !(attr&16);
}
B launch_editor(B registered,B exit_question,const W *session) {
    if(!locate_edge(L"ProgramFiles(x86)") && !locate_edge(L"ProgramW6432") &&
       !locate_edge(L"ProgramFiles") && !locate_edge(L"LOCALAPPDATA")) {
        MessageBoxW(0,L"Turnos Bell necesita Microsoft Edge instalado en este equipo.",L"Turnos Bell",0x10);return 0;
    }
    const W hex[]=L"0123456789ABCDEF";
    int n=WideCharToMultiByte(65001,0,html_path,-1,utf8,sizeof(utf8),0,0);
    if(!n) return 0;
    uri[0]=0;appendw(uri,utf8[0]=='\\'&&utf8[1]=='\\'?L"file:":L"file:///");
    D k=wlen(uri);
    for(int i=0;i<n-1;i++) {
        Byte c=(Byte)utf8[i]; if(k+4>=MAXPATH) return 0;
        if(c=='\\') uri[k++]='/';
        else if((c>='a'&&c<='z')||(c>='A'&&c<='Z')||(c>='0'&&c<='9')||c==':'||c=='-'||c=='_'||c=='.'||c=='~'||c=='/') uri[k++]=c;
        else { uri[k++]='%';uri[k++]=hex[c>>4];uri[k++]=hex[c&15]; }
    }
    uri[k]=0;
    if(!appendw(uri,registered?L"#escritorio":L"#sin-actualizador") || (exit_question && !appendw(uri,L"-salida")) ||
       !appendw(uri,L"?ventana=") || !appendw(uri,session) || !joinw(edge_cmd,L"\"",edge) ||
       !appendw(edge_cmd,L"\" --no-first-run --no-default-browser-check --start-maximized --user-data-dir=\"") ||
       !appendw(edge_cmd,profile) || !appendw(edge_cmd,L"\" --app=\"") || !appendw(edge_cmd,uri) || !appendw(edge_cmd,L"\"")) return 0;
    return launch(edge,edge_cmd,0);
}
static B initialize_paths(void) {
    D n=GetEnvironmentVariableW(L"LOCALAPPDATA",root_dir,MAXPATH);
    if(!n || n>=MAXPATH || !appendw(root_dir,L"\\TurnosBell") || !directory(root_dir)) return 0;
    D m=GetModuleFileNameW(0,self_path,MAXPATH);
    return m && m<MAXPATH && joinw(program_dir,root_dir,L"\\Programa") && directory(program_dir) &&
        joinw(active_path,program_dir,L"\\activa.txt") && joinw(html_path,root_dir,L"\\Cuadrante.html") &&
        joinw(profile,root_dir,L"\\Perfil");
}
static B install_local(const W *dest,const W *dir) {
    Version disk;
    if(binary_version(dest,&disk) && compare_version(disk,compiled_version)==0) return 1;
    static W tmp[MAXPATH];
    if(!directory(dir) || !temporary(tmp,dest) || !CopyFileW(self_path,tmp,0)) return 0;
    if(MoveFileExW(tmp,dest,SYNC_REPLACE)) return 1;
    DeleteFileW(tmp);return 0;
}
static B run_application(B prepare_only) {
    static W dir[MAXPATH], binary[MAXPATH];
    H lock=lock_named(LOCAL_LOCK,30000); if(!lock) return 0;
    Version current,on_disk;
    if(installed_version(&current) && compare_version(current,compiled_version)>0 &&
       executable_for(current,dir,binary) && binary_version(binary,&on_disk) && compare_version(current,on_disk)==0) {
        unlock(lock);
        return prepare_only ? 1 : spawn(binary,0,0);
    }
    B ok=executable_for(compiled_version,dir,binary) && install_local(binary,dir);
    B registered=ok && register_button(binary);
    if(prepare_only && !registered) ok=0;
    if(ok) ok=atomic_write(html_path,document_start,document_size);
    char record[VERSION_TEXT_CAP+2];format_version(compiled_version,record);
    D n=0;while(record[n]) n++;record[n++]='\n';
    if(ok) ok=atomic_write(active_path,record,n);
    unlock(lock);
    if(!ok) return 0;
    if(prepare_only) return spawn(binary,L"--vigilar",0);
    return desktop_session(registered,0);
}
void entry(void) {
    if(!initialize_paths()) {
        MessageBoxW(0,L"No se ha podido abrir la carpeta local de Turnos Bell.",L"Turnos Bell",0x10);ExitProcess(1);return;
    }
    int count=0;W **args=CommandLineToArgvW(GetCommandLineW(),&count);
    if(!args) { ExitProcess(1);return; }
    D result=1;
    if(count==1) {
        result=run_application(0)?0:1;
        if(result) MessageBoxW(0,L"No se ha podido abrir Turnos Bell. Comprueba el espacio disponible y los permisos de la carpeta local.",L"Turnos Bell",0x10);
    } else if(count==2 && equalw(args[1],L"--preparar")) result=run_application(1)?0:1;
    else if(count==2 && equalw(args[1],L"--vigilar")) result=desktop_session(1,1)?0:1;
    else if(count==2) {
        const W *prefix=L"xycel-turnosbell://actualizar/", *arg=args[1];
        while(*prefix && *prefix==*arg) {prefix++;arg++;}
        if(!*prefix && token_valid(arg)) result=update_from_github(arg);
    }
    LocalFree(args);ExitProcess(result);
}
