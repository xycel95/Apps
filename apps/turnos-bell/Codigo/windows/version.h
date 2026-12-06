#ifndef TURNOS_VERSION_H
#define TURNOS_VERSION_H
#define TB_MAJOR 1
#define TB_MINOR 5
#define TB_PATCH 0
#define TB_STR1(x) #x
#define TB_STR(x) TB_STR1(x)
#define TB_VERSION_TEXT TB_STR(TB_MAJOR) "." TB_STR(TB_MINOR) "." TB_STR(TB_PATCH)
#endif
