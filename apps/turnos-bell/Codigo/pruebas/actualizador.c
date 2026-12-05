/* Ensaya el código de producción con el ejecutable real como respuesta de red.
   Las llamadas a Windows se sustituyen por un entorno de prueba local. */
#include "../windows/escritorio.h"
#include <assert.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <openssl/evp.h>

static const W token[]=L"0123456789abcdef0123456789abcdef";
W root_dir[MAXPATH]=L"R",program_dir[MAXPATH],self_path[MAXPATH];
static const W channel[]=L"/xycel95/Apps/turnos-bell/apps/turnos-bell/actualizaciones/estable.txt";
static const W payload_path[]=L"/xycel95/Apps/turnos-bell/apps/turnos-bell/descargas/versiones/";
static const Version previous={1,0,9};
static Version active,package;
static const char *scenario;
static Byte *payload;static D bytes;
static char manifest[256],status[256],digest[65];
static D offset,written;static int is_channel,binary_requests,staged,moves,spawns,rollbacks;
static int is(const char *name){return strcmp(scenario,name)==0;}
D wlen(const W *s){D n=0;while(s[n])n++;return n;}
B equalw(const W *a,const W *b){return wlen(a)==wlen(b)&&memcmp(a,b,(wlen(a)+1)*sizeof(*a))==0;}
B appendw(W *out,const W *value){D n=wlen(out),m=wlen(value);assert(n+m<MAXPATH);memcpy(out+n,value,(m+1)*sizeof(W));return 1;}
B joinw(W *out,const W *a,const W *b){if(out!=a){out[0]=0;appendw(out,a);}return appendw(out,b);}
B append_ascii(W *out,const char *s){D n=wlen(out);while(*s)out[n++]=(Byte)*s++;out[n]=0;return 1;}
B installed_version(Version *v){*v=active;return 1;}
B executable_for(Version v,W *dir,W *exe){char txt[VERSION_TEXT_CAP];format_version(v,txt);joinw(dir,L"R",L"/Programa/");append_ascii(dir,txt);return joinw(exe,dir,L"/TurnosBell.exe");}
B directory(const W *path){return !is("disco");}
B temporary(W *out,const W *p){return joinw(out,p,L".tmp");}
B binary_version(const W *p,Version *v){
    if(wlen(p)>4&&equalw(p+wlen(p)-4,L".tmp")){assert(staged);*v=package;return !is("identidad");}
    *v=active;return 1;
}
B atomic_write(const W *path,const void *data,D len){
    assert(equalw(path,L"R\\turnos-update-0123456789abcdef0123456789abcdef.css")&&len<sizeof(status));
    memcpy(status,data,len);status[len]=0;assert(strstr(status,"--tb-solicitud:t0123456789abcdef0123456789abcdef;"));return 1;
}
H lock_named(const W *name,D timeout){assert(equalw(name,UPDATE_LOCK));return is("ocupado")?NULL:(H)1;}
void unlock(H h){assert(h==(H)1);}
H FindFirstFileW(const W *p,FindData *f){return INVALID;}
B FindNextFileW(H h,FindData *f){return 0;}
B FindClose(H h){return 1;}
void GetSystemTimeAsFileTime(FileTime *f){f->low=f->high=0;}
H WinHttpOpen(const W *agent,D access,const W *pr,const W *exclude,D flags){assert(access==4);return is("sin red")?NULL:(H)2;}
B WinHttpSetTimeouts(H h,int a,int b,int c,int d){assert(h==(H)2&&a>0&&d>0);return 1;}
H WinHttpConnect(H h,const W *host,unsigned short port,D reserved){assert(h==(H)2&&equalw(host,L"raw.githubusercontent.com")&&port==443);return(H)3;}
H WinHttpOpenRequest(H h,const W *method,const W *path,const W *v,const W *ref,const W *const *accept,D flags){
    assert(h==(H)3&&equalw(method,L"GET")&&flags==0x00800000);offset=0;is_channel=equalw(path,channel);
    if(!is_channel){static W expected[MAXPATH];char ver[VERSION_TEXT_CAP];format_version(package,ver);joinw(expected,payload_path,L"");append_ascii(expected,ver);appendw(expected,L"/TurnosBell.exe");assert(equalw(path,expected));binary_requests++;}return(H)4;
}
B WinHttpSetOption(H h,D option,void *v,D size){assert(h==(H)4&&option==63&&size==4&&*(D*)v==2);return 1;}
B WinHttpSendRequest(H h,const W *headers,D len,void *body,D b,D total,UP ctx){return 1;}
B WinHttpReceiveResponse(H h,void *reserved){return 1;}
B WinHttpQueryHeaders(H h,D q,const W *n,void *status_code,D *z,D *i){*(D*)status_code=is("error HTTP")?404:200;return 1;}
B WinHttpReadData(H h,void *out,D cap,D *got){
    const Byte *source=is_channel?(Byte*)manifest:payload;
    if(!is_channel && is("interrumpida")&&offset>0)return 0;
    D length=is_channel?(D)strlen(manifest):bytes-(is("truncada")?1:0),n=length-offset;
    if(n>4093)n=4093;if(n>cap)n=cap;memcpy(out,source+offset,n);
    if(n&&!is_channel&&is("corrupta")&&offset==0)((Byte*)out)[0]^=1;
    offset+=n;*got=n;return 1;
}
B WinHttpCloseHandle(H h){return 1;}
int BCryptOpenAlgorithmProvider(H *h,const W *alg,const W *p,D f){assert(equalw(alg,L"SHA256"));*h=(H)5;return 0;}
int BCryptCreateHash(H alg,H *hash,Byte *o,D size,Byte *k,D ks,D flags){*hash=EVP_MD_CTX_new();assert(*hash&&EVP_DigestInit_ex(*hash,EVP_sha256(),NULL));return 0;}
int BCryptHashData(H ctx,Byte *data,D size,D opt){return EVP_DigestUpdate(ctx,data,size)?0:-1;}
int BCryptFinishHash(H ctx,Byte *out,D size,D opt){unsigned n=0;return EVP_DigestFinal_ex(ctx,out,&n)&&n==size?0:-1;}
int BCryptDestroyHash(H h){EVP_MD_CTX_free(h);return 0;}
int BCryptCloseAlgorithmProvider(H h,D f){return 0;}
H CreateFileW(const W *path,D a,D share,void *res,D disp,D attr,H t){assert(disp==2&&a==0x40000000);staged=1;written=0;return(H)6;}
B WriteFile(H f,const void *p,D n,D *out,void *unused){assert(f==(H)6&&staged);written+=n;*out=n;return !is("sin espacio");}
B FlushFileBuffers(H f){assert(f==(H)6);return 1;}
B CloseHandle(H f){return 1;}
B DeleteFileW(const W *p){staged=0;return 1;}
B MoveFileExW(const W *a,const W *b,D flags){assert(staged&&written==bytes&&flags==9);staged=0;moves++;return 1;}
B spawn(const W *path,const W *arg,B wait){
    assert(equalw(arg,L"--preparar")&&wait);static W dir[MAXPATH],old[MAXPATH];executable_for(previous,dir,old);
    if(equalw(path,old)){active=previous;rollbacks++;return 1;}
    assert(moves==1);spawns++;if(is("fallo al activar"))return 0;active=package;return 1;
}
static void run(const char *name,const char *state,int downloads,int moved,int starts,int reverted){
    scenario=name;active=is("al día")?compiled_version:previous;package=compiled_version;
    if(is("versión anterior"))active=(Version){compiled_version.major+1,0,0};
    const Version before=active;char version[VERSION_TEXT_CAP];format_version(package,version);
    snprintf(manifest,sizeof(manifest),"TurnosBell/1\nversion=%s\nsize=%u\nsha256=%s\n",version,bytes,digest);
    if(is("manifiesto inválido"))manifest[0]='?';
    offset=written=0;binary_requests=staged=moves=spawns=rollbacks=0;status[0]=0;
    D result=update_from_github(token);char marker[60];snprintf(marker,sizeof(marker),"--tb-estado:%s;",state);
    assert(strstr(status,marker)&&!staged&&binary_requests==downloads&&moves==moved&&spawns==starts&&rollbacks==reverted);
    assert((result==0)==(strcmp(state,"aldia")==0||strcmp(state,"listo")==0));
    assert(!compare_version(active,strcmp(state,"listo")==0?package:before));printf("OK %s\n",name);
}
int main(int argc,char **argv){
    assert(argc==2);FILE *f=fopen(argv[1],"rb");assert(f);fseek(f,0,SEEK_END);bytes=(D)ftell(f);rewind(f);
    assert(bytes>32768&&bytes<MAX_PACKAGE);payload=malloc(bytes);assert(payload&&fread(payload,1,bytes,f)==bytes);fclose(f);assert(payload[0]=='M'&&payload[1]=='Z');
    Byte sha[32];unsigned n=0;assert(EVP_Digest(payload,bytes,sha,&n,EVP_sha256(),NULL)&&n==32);
    for(int i=0;i<32;i++)snprintf(digest+i*2,3,"%02x",sha[i]);
    run("al día","aldia",0,0,0,0);run("versión anterior","aldia",0,0,0,0);run("nueva versión","listo",1,1,1,0);
    run("sin red","red",0,0,0,0);run("error HTTP","red",0,0,0,0);run("manifiesto inválido","canal",0,0,0,0);
    run("interrumpida","red",1,0,0,0);run("truncada","integridad",1,0,0,0);run("corrupta","integridad",1,0,0,0);
    run("identidad","integridad",1,0,0,0);run("disco","disco",0,0,0,0);run("sin espacio","disco",1,0,0,0);
    run("fallo al activar","instalacion",1,1,1,1);run("ocupado","ocupado",0,0,0,0);
    assert(token_valid(token)&&!token_valid(L"123")&&!token_valid(L"0123456789abcdef0123456789abcdeZ"));
    const char *invalid="65536.0.0";Version v;assert(!parse_version(&invalid,&v));invalid="1.01.0";assert(!parse_version(&invalid,&v));
    puts("OK identificadores y versiones no válidos");free(payload);return 0;
}
