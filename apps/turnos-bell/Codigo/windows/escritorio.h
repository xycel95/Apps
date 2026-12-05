#ifndef TURNOS_ESCRITORIO_H
#define TURNOS_ESCRITORIO_H
#include "canal.h"
typedef unsigned short W;
typedef unsigned int D;
typedef int B;
typedef void *H;
typedef unsigned long long UP;
typedef long long I64;
typedef unsigned char Byte;
#define INVALID ((H)(UP)-1)
#define MAXPATH 32000
#define FILE_NOT_FOUND 0xffffffffu
#define SYNC_REPLACE 9
#define LOCAL_LOCK L"Local\\XyceL.TurnosBell.Activacion"
#define UPDATE_LOCK L"Local\\XyceL.TurnosBell.Actualizacion"
typedef struct {D cb; W *reserved,*desktop,*title; D x,y,xSize,ySize,xChars,yChars,fill,flags; W show,cbRes; Byte *reserved2; H in,out,err;} START;
typedef struct {H process,thread; D pid,tid;} PROCESS;
typedef struct {D low,high;} FileTime;
typedef struct {D attributes; FileTime creation,access,write; D high,low,reserved[2]; W name[260],shortName[14];} FindData;
typedef struct {D signature,structure,versionMS,versionLS,productMS,productLS,mask,flags,os,type,subtype,dateMS,dateLS;} FixedInfo;

extern D GetEnvironmentVariableW(const W*,W*,D);
extern D GetFileAttributesW(const W*);
extern B CreateDirectoryW(const W*,void*);
extern H CreateFileW(const W*,D,D,void*,D,D,H);
extern B WriteFile(H,const void*,D,D*,void*);
extern B ReadFile(H,void*,D,D*,void*);
extern B FlushFileBuffers(H);
extern B CloseHandle(H);
extern D GetCurrentProcessId(void);
extern B MoveFileExW(const W*,const W*,D);
extern B DeleteFileW(const W*);
extern B CopyFileW(const W*,const W*,B);
extern B CreateProcessW(const W*,W*,void*,void*,B,D,void*,const W*,START*,PROCESS*);
extern int MessageBoxW(H,const W*,const W*,D);
extern B EnumWindows(B (*)(H,I64),I64);
extern int GetClassNameW(H,W*,int);
extern int GetWindowTextW(H,W*,int);
extern B IsWindow(H);
extern B IsIconic(H);
extern B ShowWindow(H,int);
extern B SetForegroundWindow(H);
extern B PostMessageW(H,D,UP,I64);
extern int GetSystemMetrics(int);
extern void Sleep(D);
extern void ExitProcess(D);
extern int WideCharToMultiByte(D,D,const W*,int,char*,int,const char*,B*);
extern D GetModuleFileNameW(H,W*,D);
extern W *GetCommandLineW(void);
extern W **CommandLineToArgvW(const W*,int*);
extern H LocalFree(H);
extern H CreateMutexW(void*,B,const W*);
extern B ReleaseMutex(H);
extern D WaitForSingleObject(H,D);
extern B GetExitCodeProcess(H,D*);
extern D GetFileVersionInfoSizeW(const W*,D*);
extern B GetFileVersionInfoW(const W*,D,D,void*);
extern B VerQueryValueW(const void*,const W*,void**,D*);
extern int RegCreateKeyExW(H,const W*,D,W*,D,D,void*,H*,D*);
extern int RegSetValueExW(H,const W*,D,D,const Byte*,D);
extern int RegCloseKey(H);
extern H FindFirstFileW(const W*,FindData*);
extern B FindNextFileW(H,FindData*);
extern B FindClose(H);
extern void GetSystemTimeAsFileTime(FileTime*);

extern H WinHttpOpen(const W*,D,const W*,const W*,D);
extern B WinHttpSetTimeouts(H,int,int,int,int);
extern H WinHttpConnect(H,const W*,unsigned short,D);
extern H WinHttpOpenRequest(H,const W*,const W*,const W*,const W*,const W*const*,D);
extern B WinHttpSetOption(H,D,void*,D);
extern B WinHttpSendRequest(H,const W*,D,void*,D,D,UP);
extern B WinHttpReceiveResponse(H,void*);
extern B WinHttpQueryHeaders(H,D,const W*,void*,D*,D*);
extern B WinHttpReadData(H,void*,D,D*);
extern B WinHttpCloseHandle(H);
extern int BCryptOpenAlgorithmProvider(H*,const W*,const W*,D);
extern int BCryptCreateHash(H,H*,Byte*,D,Byte*,D,D);
extern int BCryptHashData(H,Byte*,D,D);
extern int BCryptFinishHash(H,Byte*,D,D);
extern int BCryptDestroyHash(H);
extern int BCryptCloseAlgorithmProvider(H,D);

extern const Byte document_start[];
extern const D document_size;
extern W root_dir[MAXPATH], program_dir[MAXPATH], self_path[MAXPATH];
D wlen(const W *s);
B equalw(const W *a,const W *b);
B appendw(W *out,const W *part);
B joinw(W *out,const W *a,const W *b);
B append_ascii(W *out,const char *s);
B directory(const W *path);
B temporary(W *out,const W *dest);
B atomic_write(const W *path,const void *data,D len);
B read_small(const W *path,char *data,D cap,D *len);
B binary_version(const W *path,Version *version);
B installed_version(Version *v);
B executable_for(Version version,W *directory_path,W *file_path);
B spawn(const W *exe,const W *arg,B wait);
H lock_named(const W *name,D timeout);
void unlock(H mutex);
B token_valid(const W *token);
D update_from_github(const W *token);
B launch_editor(B registered,B exit_question,const W *session);
B desktop_session(B registered,B attach);
#endif
