#ifndef TURNOS_CANAL_H
#define TURNOS_CANAL_H
#include "version.h"

typedef struct { unsigned int major, minor, patch; } Version;
typedef struct { Version version; unsigned int bytes; unsigned char digest[32]; } Release;
#define MAX_PACKAGE (40u * 1024u * 1024u)
#define VERSION_TEXT_CAP 19
static const Version compiled_version = {TB_MAJOR, TB_MINOR, TB_PATCH};

/* Formato canónico y estrictamente numérico tanto en el canal como en el
   puntero local. Nunca se interpretan rutas ni órdenes del manifiesto. */
static int parse_number(const char **cursor, unsigned int limit, unsigned int *value) {
    const char *p = *cursor;
    unsigned int n = 0;
    if (*p < '0' || *p > '9' || (*p == '0' && p[1] >= '0' && p[1] <= '9')) return 0;
    do {
        unsigned int digit = (unsigned int)(*p++ - '0');
        if (n > (limit - digit) / 10) return 0;
        n = n * 10 + digit;
    } while (*p >= '0' && *p <= '9');
    *cursor = p;
    *value = n;
    return 1;
}
static int parse_version(const char **p, Version *v) {
    return parse_number(p, 65535, &v->major) && *(*p)++ == '.' &&
           parse_number(p, 65535, &v->minor) && *(*p)++ == '.' &&
           parse_number(p, 65535, &v->patch);
}
static int compare_version(Version a, Version b) {
    if (a.major != b.major) return a.major > b.major ? 1 : -1;
    if (a.minor != b.minor) return a.minor > b.minor ? 1 : -1;
    return (a.patch > b.patch) - (a.patch < b.patch);
}
static char *write_number(char *p, unsigned int n) {
    char reversed[10]; int i = 0;
    do { reversed[i++] = (char)('0' + n % 10); n /= 10; } while(n);
    while(i) *p++ = reversed[--i];
    return p;
}
static void format_version(Version v, char text[VERSION_TEXT_CAP]) {
    char *p = write_number(text, v.major); *p++ = '.';
    p = write_number(p, v.minor); *p++ = '.';
    p = write_number(p, v.patch); *p = 0;
}
static int take(const char **p, const char *word) {
    while (*word) if (*(*p)++ != *word++) return 0;
    return 1;
}
static int hex_digit(int c) {
    if (c >= '0' && c <= '9') return c - '0';
    if (c >= 'a' && c <= 'f') return 10 + c - 'a';
    return -1;
}
static int parse_release(const char *text, unsigned int len, Release *r) {
    if (!text || len < 95 || len > 200 || text[len] != 0) return 0;
    for (unsigned int i = 0; i < len; i++) if (text[i] == 0) return 0;
    const char *p = text;
    if (!take(&p, "TurnosBell/1\nversion=") || !parse_version(&p, &r->version) ||
        !take(&p, "\nsize=") || !parse_number(&p, MAX_PACKAGE, &r->bytes) || !r->bytes ||
        !take(&p, "\nsha256=")) return 0;
    for (int i = 0; i < 32; i++) {
        int a = hex_digit(*p++);
        if (a < 0) return 0;
        int b = hex_digit(*p++);
        if (b < 0) return 0;
        r->digest[i] = (unsigned char)((a << 4) | b);
    }
    return *p++ == '\n' && p == text + len;
}
#endif
