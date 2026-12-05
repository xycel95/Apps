/* Ensaya el ciclo de vida del escritorio con ventanas Win32 simuladas. */
#include "../windows/escritorio.h"
#include <assert.h>
#include <stdio.h>
#include <string.h>

static const char **routes;
static const char *states;
static int launches, released, posted, foreground, occupied, shutting, position, refused;
static char modes[16];
static W marker[17];
static H current;
static const W *names[]={L"",L"Turnos Bell · Cuadrantes",L"Turnos Bell · Confirmar salida",L"Turnos Bell · Salida confirmada"};
static void reset(const char **sequences) {
    routes=sequences; states=""; launches=released=posted=foreground=occupied=shutting=position=refused=0;
    current=0; marker[0]=0; modes[0]=0;
}
static void step(void) {
    if(states[position]) position++;
    if(!states[position]) current=0;
}
B equalw(const W *a,const W *b) {while(*a && *a==*b) {a++;b++;}return *a==*b;}
H lock_named(const W *name,D timeout) {(void)name;assert(!timeout);return occupied?0:(H)7;}
void unlock(H mutex) {assert(mutex==(H)7);released++;}
D GetCurrentProcessId(void) {return 100;}
void GetSystemTimeAsFileTime(FileTime *t) {t->low=100;t->high=88;}
B launch_editor(B registered,B question,const W *session) {
    assert(registered && launches<8 && routes[launches]);
    modes[launches]=question?'Q':'E';modes[launches+1]=0;
    memcpy(marker,session,17*sizeof(W));states=routes[launches];position=0;current=(H)(UP)(++launches+100);
    return 1;
}
B EnumWindows(B (*cb)(H,I64),I64 ref) {if(current)cb(current,ref);return 1;}
int GetClassNameW(H h,W *out,int n) {(void)n;if(h!=current)return 0;memcpy(out,L"Chrome_WidgetWin_1",sizeof(L"Chrome_WidgetWin_1"));return 18;}
int GetWindowTextW(H h,W *out,int n) {
    (void)n;if(!h || h!=current)return 0;
    const W *t=names[states[position]=='E'?1:states[position]=='Q'?2:3];
    int i=0;while(*t)out[i++]=*t++;
    if(marker[0]) {out[i++]=' ';out[i++]='[';for(int j=0;j<16;j++)out[i++]=marker[j];out[i++]=']';}
    out[i]=0;return i;
}
B IsWindow(H h) {return h && h==current;}
B IsIconic(H h) {return h==current;}
B ShowWindow(H h,int command) {assert(h==current && command==9);return 1;}
B SetForegroundWindow(H h) {assert(h==current);foreground++;return 1;}
B PostMessageW(H h,D message,UP a,I64 b) {assert(h==current && message==0x10 && !a && !b);posted++;if(!refused)current=0;refused=0;return 1;}
int GetSystemMetrics(int index) {assert(index==0x2000);return shutting;}
void Sleep(D ms) {if(ms==150 && current)step();}

int main(void) {
    const char *normal[]={"EQF",0};reset(normal);
    assert(desktop_session(1,0) && !strcmp(modes,"E") && released==1 && posted==1);
    const char *cross[]={"E","QF",0};reset(cross);
    assert(desktop_session(1,0) && !strcmp(modes,"EQ") && posted==1);
    const char *resume[]={"E","QEE","QF",0};reset(resume);
    assert(desktop_session(1,0) && !strcmp(modes,"EQQ") && posted==1);
    const char *cancelQuestion[]={"E","Q","EQF",0};reset(cancelQuestion);
    assert(desktop_session(1,0) && !strcmp(modes,"EQE") && posted==1);
    reset(normal);assert(desktop_session(1,1) && launches==0 && released==1);
    reset(normal);occupied=1;current=(H)123;states="E";
    assert(desktop_session(1,0) && !launches && foreground==1 && !released);
    puts("OK salida confirmada, X, vuelta al horario, cierre de la pregunta, actualización y segunda instancia");
    return 0;
}
