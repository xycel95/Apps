#include "escritorio.h"

/* El único origen y la rama son parte del programa. El canal proporciona
   versión, tamaño y SHA-256; jamás una URL o una línea de órdenes. */
#define RAW_PREFIX L"/xycel95/Apps/turnos-bell/apps/turnos-bell/"
static const W *const stable_path=RAW_PREFIX L"actualizaciones/estable.txt";
typedef struct {H session,connection,request;} Http;
typedef struct {H algorithm,hash;} Hash;
static W status_path[MAXPATH], new_dir[MAXPATH], new_exe[MAXPATH], staging[MAXPATH];
static Byte block[32768];

B token_valid(const W *s) {
    for(int i=0;i<32;i++) if(s[i]>127 || hex_digit(s[i])<0) return 0;
    return s[32]==0;
}
static char *cat(char *p,const char *s) {while(*s) *p++=*s++;return p;}
static void report(const W *token,const char *state,const Version *version) {
    char css[240];char *p=cat(css,":root{--tb-solicitud:t");
    for(int i=0;i<32;i++) *p++=(char)token[i];
    p=cat(p,";--tb-estado:");p=cat(p,state);p=cat(p,";--tb-version:v");
    char number[VERSION_TEXT_CAP];format_version(version?*version:compiled_version,number);
    /* Un solo identificador CSS evita que el navegador separe los decimales. */
    for(const char *v=number;*v;v++) *p++=(*v=='.'?'_':*v);
    p=cat(p,";}\n");atomic_write(status_path,css,(D)(p-css));
}
static void clean_old_status(void) {
    static W pattern[MAXPATH],path[MAXPATH];
    if(!joinw(pattern,root_dir,L"\\turnos-update-*.css")) return;
    FindData item;H scan=FindFirstFileW(pattern,&item);
    if(scan==INVALID) return;
    FileTime now;GetSystemTimeAsFileTime(&now);
    UP current=((UP)now.high<<32)|now.low;
    do {
        const W *name=item.name,*prefix=L"turnos-update-";
        while(*prefix && *name==*prefix) {prefix++;name++;}
        if(*prefix || wlen(name)!=36 || !equalw(name+32,L".css") || (item.attributes&(16|1024))) continue;
        int valid=1;for(int i=0;i<32;i++) if(name[i]>127 || hex_digit(name[i])<0) valid=0;
        UP time=((UP)item.write.high<<32)|item.write.low;
        if(valid && current>time && current-time>864000000000ull && joinw(path,root_dir,L"\\") && appendw(path,item.name)) DeleteFileW(path);
    } while(FindNextFileW(scan,&item));
    FindClose(scan);
}
static void http_close(Http *h) {
    if(h->request) WinHttpCloseHandle(h->request);
    if(h->connection) WinHttpCloseHandle(h->connection);
    if(h->session) WinHttpCloseHandle(h->session);
}
static B http_open(Http *h,const W *path) {
    h->session=WinHttpOpen(L"TurnosBell-Actualizador/1",4,0,0,0);
    if(!h->session || !WinHttpSetTimeouts(h->session,5000,10000,10000,15000)) return 0;
    h->connection=WinHttpConnect(h->session,L"raw.githubusercontent.com",443,0);
    if(!h->connection) return 0;
    h->request=WinHttpOpenRequest(h->connection,L"GET",path,0,0,0,0x00800000);
    D disable_redirects=2;
    if(!h->request || !WinHttpSetOption(h->request,63,&disable_redirects,sizeof(disable_redirects)) ||
       !WinHttpSendRequest(h->request,L"Cache-Control: no-cache\r\n",(D)-1,0,0,0,0) ||
       !WinHttpReceiveResponse(h->request,0)) return 0;
    D code=0,len=sizeof(code);
    return WinHttpQueryHeaders(h->request,19|0x20000000,0,&code,&len,0) && code==200;
}
static const char *get_release(Release *release) {
    Http h={0};char file[250];D n=0;const char *error="red";
    if(http_open(&h,stable_path)) {
        for(;;) {
            D got=0;
            if(!WinHttpReadData(h.request,file+n,sizeof(file)-1-n,&got)) break;
            n+=got;
            if(n>=sizeof(file)-1) {error="canal";break;}
            if(!got) {file[n]=0;error=parse_release(file,n,release)?0:"canal";break;}
        }
    }
    http_close(&h);return error;
}
static const char *download_binary(const Release *r) {
    static W url[MAXPATH];
    char version[VERSION_TEXT_CAP];format_version(r->version,version);
    if(!joinw(url,RAW_PREFIX,L"descargas/versiones/") || !append_ascii(url,version) || !appendw(url,L"/TurnosBell.exe")) return "canal";
    Http h={0};Hash hash={0};H f=INVALID;const char *error="red";D n=0;
    if(!http_open(&h,url)) goto done;
    error="integridad";
    if(BCryptOpenAlgorithmProvider(&hash.algorithm,L"SHA256",0,0)<0 ||
       BCryptCreateHash(hash.algorithm,&hash.hash,0,0,0,0,0)<0) goto done;
    error="disco";
    f=CreateFileW(staging,0x40000000,0,0,2,0x80,0);
    if(f==INVALID) goto done;
    for(;;) {
        D got=0,written=0;error="red";
        if(!WinHttpReadData(h.request,block,sizeof(block),&got)) goto done;
        if(!got) break;
        error="integridad";
        if(got>r->bytes-n || BCryptHashData(hash.hash,block,got,0)<0) goto done;
        error="disco";
        if(!WriteFile(f,block,got,&written,0) || written!=got) goto done;
        n+=got;
    }
    error="integridad";
    Byte actual[32];
    if(n!=r->bytes || BCryptFinishHash(hash.hash,actual,sizeof(actual),0)<0) goto done;
    for(int i=0;i<32;i++) if(actual[i]!=r->digest[i]) goto done;
    error=FlushFileBuffers(f)?0:"disco";
done:
    if(f!=INVALID) CloseHandle(f);
    if(hash.hash) BCryptDestroyHash(hash.hash);
    if(hash.algorithm) BCryptCloseAlgorithmProvider(hash.algorithm,0);
    http_close(&h);return error;
}
B confirmed_active(Version *active) {
    static W location[MAXPATH],exe[MAXPATH];Version real;
    return installed_version(active) && executable_for(*active,location,exe) &&
           binary_version(exe,&real) && compare_version(real,*active)==0;
}
static const char *check_and_apply(const W *token,Version *shown) {
    Version previous;
    if(!confirmed_active(&previous)) return "instalacion";
    *shown=previous;Release release;
    const char *error=get_release(&release);
    if(error) return error;
    if(compare_version(release.version,previous)<=0) return "aldia";
    *shown=release.version;
    if(!executable_for(release.version,new_dir,new_exe) || !directory(new_dir) || !temporary(staging,new_exe)) return "disco";
    report(token,"descargando",shown);
    error=download_binary(&release);
    if(error) { DeleteFileW(staging);return error; }
    Version actual;
    if(!binary_version(staging,&actual) || compare_version(actual,release.version)!=0) {
        DeleteFileW(staging);return "integridad";
    }
    if(!MoveFileExW(staging,new_exe,SYNC_REPLACE)) { DeleteFileW(staging);return "disco"; }
    report(token,"instalando",shown);
    if(!spawn(new_exe,L"--preparar",1) || !confirmed_active(&actual) || compare_version(actual,release.version)<0) {
        /* El ejecutable anterior se conserva. Si la escritura del puntero falló,
           vuelve a preparar la ventana con la versión que estaba activa. */
        static W old_dir[MAXPATH],old_exe[MAXPATH];
        if(executable_for(previous,old_dir,old_exe)) spawn(old_exe,L"--preparar",1);
        return "instalacion";
    }
    *shown=actual;return "listo";
}
D update_from_github(const W *token) {
    if(!token_valid(token) || !joinw(status_path,root_dir,L"\\turnos-update-") ||
       !appendw(status_path,token) || !appendw(status_path,L".css")) return 1;
    Version shown=compiled_version;report(token,"buscando",&shown);
    H m=lock_named(UPDATE_LOCK,1500);
    if(!m) {report(token,"ocupado",&shown);return 1;}
    clean_old_status();
    const char *result=check_and_apply(token,&shown);
    report(token,result,&shown);
    unlock(m);
    return result[0]=='a' || result[0]=='l' ? 0 : 1;
}
