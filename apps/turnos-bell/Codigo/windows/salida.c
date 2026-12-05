/* El proceso de escritorio conserva la sesión hasta resolver la pregunta de salida.
   Edge mantiene el mismo perfil y la misma base de datos en ambas ventanas. */
#include "escritorio.h"

enum WindowState { OTHER, EDITING, ASKING, FINISHED };
static const W browser_class[] = L"Chrome_WidgetWin_1";
static const W editing[] = L"Turnos Bell · Cuadrantes";
static const W asking[] = L"Turnos Bell · Confirmar salida";
static const W finished[] = L"Turnos Bell · Salida confirmada";
static const W session_lock[] = L"Local\\XyceL.TurnosBell.Ventana";
static W session_id[17];
static void identify_session(void) {
    FileTime time; GetSystemTimeAsFileTime(&time);
    D a=time.low,b=time.high^GetCurrentProcessId();
    const W hex[]=L"0123456789abcdef";
    for(D i=0;i<8;i++) { session_id[i]=hex[a&15]; session_id[8+i]=hex[b&15]; a>>=4; b>>=4; }
}

static B title_matches(const W *text,const W *name) {
    while(*name && *text==*name) { text++; name++; }
    return !*name && (!*text || *text==' ' || *text==0x200e);
}
static enum WindowState window_state(H window) {
    W title[256],type[64];
    if(!GetClassNameW(window,type,64) || !equalw(type,browser_class) || !GetWindowTextW(window,title,256)) return OTHER;
    if(title_matches(title,finished)) return FINISHED;
    if(title_matches(title,asking)) return ASKING;
    return title_matches(title,editing) ? EDITING : OTHER;
}
typedef struct {H window; B own;} Search;
static B match_window(H window,I64 param) {
    Search *search=(Search*)(UP)param;
    if(window_state(window)==OTHER) return 1;
    if(search->own) {
        W title[256]; GetWindowTextW(window,title,256);
        const W *p=title; while(*p && *p!='[') p++;
        if(!*p) return 1;
        p++;
        for(D i=0;i<16;i++) if(!p[i] || p[i]!=session_id[i]) return 1;
        if(p[16]!=']') return 1;
    }
    search->window=window;
    return 0;
}
static H find_window(B own) {
    Search search={0,own};
    EnumWindows(match_window,(I64)(UP)&search);
    return search.window;
}
static H wait_window(void) {
    for(D i=0;i<600;i++) {
        H found=find_window(1);
        if(found) return found;
        if(GetSystemMetrics(0x2000)) break;
        Sleep(100);
    }
    return 0;
}
B desktop_session(B registered,B attach) {
    H lock=lock_named(session_lock,0);
    if(!lock) {
        H active=find_window(0);
        if(active && !attach) { if(IsIconic(active)) ShowWindow(active,9); SetForegroundWindow(active); }
        return 1;
    }
    identify_session();
    H window=attach?find_window(0):0;
    B ok=1;
    if(!window && !attach) ok=launch_editor(registered,0,session_id) && (window=wait_window())!=0;
    while(window && !GetSystemMetrics(0x2000)) {
        enum WindowState last=EDITING;
        while(IsWindow(window) && !GetSystemMetrics(0x2000)) {
            enum WindowState state=window_state(window);
            if(state==FINISHED) {
                if(PostMessageW(window,0x0010,0,0)) {
                    for(D i=0;i<40 && IsWindow(window);i++) Sleep(100);
                    if(!IsWindow(window)) { unlock(lock); return 1; }
                }
            }
            if(state==ASKING || state==EDITING) last=state;
            Sleep(150);
        }
        if(GetSystemMetrics(0x2000)) break;
        /* La X o Alt+F4 cierra la vista de Edge. La aplicación sigue abierta
           hasta confirmar. Cerrar la pregunta equivale a volver al horario. */
        ok=launch_editor(registered,last!=ASKING,session_id) && (window=wait_window())!=0;
        if(!ok) break;
    }
    unlock(lock);
    return ok;
}
