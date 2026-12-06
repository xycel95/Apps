# Turnos Bell

El ejecutable abre la interfaz local en una ventana de Microsoft Edge con un perfil dedicado. La aplicación guarda el estado y la revisión anterior en IndexedDB mediante una transacción. Cada semana conserva las fichas y los turnos vigentes en su cuadrante. La copia JSON incluye todo el histórico.

## Código

- `app/model.js` define las semanas, los intervalos, el cómputo de horas y las comprobaciones.
- `app/solver.js` construye combinaciones semanales válidas por persona y ajusta la cobertura del conjunto. La búsqueda se ejecuta en un trabajador independiente. Las propuestas se vuelven a comprobar antes de mostrarse.
- `app/ui.js` gestiona el alta inicial, el guardado local y el cuadrante. `config.js` contiene las fichas y los formularios.
- `app/excel.js` lee y escribe libros Office Open XML. `files.js` implementa las equivalencias de importación, las copias, las imágenes y la impresión.
- `windows/inicio.c` instala la interfaz en la carpeta local del usuario e inicia la ventana de la aplicación.
- `app/theme.js` aplica el tema al cargar y al cambiar la preferencia. `app/desktop.js` comprueba el canal al abrir y al pulsar «Buscar actualizaciones». Compara los tres componentes de versión y recuerda el cierre del aviso en la sesión del lanzador. «Actualizar» abre el manejador de Windows y muestra el progreso.
- `app/sugerencias.js` gestiona el formulario de avisos y la confirmación por el servicio de correo. `actualizaciones/sugerencias.txt` identifica el despliegue público de Google Apps Script. Usa únicamente el identificador de un despliegue comprobado con el buzón de destino. El ejecutable construye la dirección en el dominio fijo de Google.
- `windows/actualizar.c` consulta el canal por HTTPS mediante WinHTTP y verifica el binario con BCrypt y el recurso de versión PE. El canal y la carpeta de los binarios están fijados en el programa.

## Compilación

En Windows, abre una consola de herramientas de desarrollo de Visual Studio para x64 con el SDK de Windows y Python 3. Compila desde esta carpeta con el siguiente comando.

```
python windows/build_msvc.py TurnosBell.exe
```

El paquete distribuido se ha compilado en Linux con Python 3, GCC, GNU binutils con el destino i386pep y libLLVM-19.

```
python3 windows/build.py TurnosBell.exe
```

Las herramientas de compilación se utilizan únicamente para modificar y reconstruir el ejecutable.

## Preparar una versión

El número de versión se define en `windows/version.h`. Con el proyecto completo en su carpeta del repositorio, compila el ejecutable de la nueva versión y actualiza la guía y las notas. Desde `Codigo`, prepara el ZIP, el manifiesto JSON, los hashes y el canal de actualización con la fecha de publicación.

```
python windows/paquete.py TurnosBell.exe --fecha 2026-12-05
```

El script comprueba la arquitectura, el nombre del producto y la versión del ejecutable. El ZIP incluye el programa, la guía y el código fuente. Publica el ZIP, el binario por versión y el canal en el mismo commit de la rama. Los clientes existentes consultan `actualizaciones/estable.txt` y descargan `descargas/versiones/<versión>/TurnosBell.exe`.

## Pruebas

El aviso de inicio y la búsqueda manual se prueban con `node --test pruebas/avisos.cjs`. Se comprueba cuándo se consulta el canal, cuándo se llama al instalador y qué se recuerda al volver de la confirmación de salida.

Las pruebas del motor se ejecutan con Node 22 o posterior mediante `node pruebas/motor.cjs`. En Linux con GCC y la biblioteca de desarrollo de OpenSSL, el siguiente ensayo recorre el actualizador con un archivo PE real y respuestas de Windows y de red controladas.

```sh
gcc -std=c11 -O2 -fshort-wchar pruebas/actualizador.c windows/actualizar.c -lcrypto -o prueba-actualizador
./prueba-actualizador TurnosBell.exe
```

El archivo `app/backup.js` mantiene el destino de copia, el cambio de restaurante y la confirmación de salida. Usa un archivo elegido por el usuario y recuerda su identificador en IndexedDB. El proceso `windows/salida.c` mantiene abierta la sesión de escritorio cuando se cierra la vista de Edge. Para comprobar sus decisiones con ventanas simuladas en Linux:

```sh
gcc -std=c11 -O2 -fshort-wchar pruebas/salida.c windows/salida.c -o prueba-salida
./prueba-salida
```

## Identidad visual

El símbolo de la campana de Taco Bell procede de Simple Icons (CC0). Taco Bell es una marca de sus titulares. [Fuente de la imagen](https://motionsites.org/icons/simple-icons/tacobell)

