# Estado del proyecto

La versión 1.1.0 publica el planificador para Windows x64, el selector de tema y la actualización manual con descarga e instalación automáticas. La interfaz se ejecuta en una ventana de Edge con un perfil dedicado. El equipo, las reglas, los eventos y los cuadrantes se guardan en IndexedDB bajo el usuario de Windows.

El botón inicia el manejador por usuario `xycel-turnosbell`. Este consulta el canal por HTTPS y verifica el tamaño, SHA-256, la identidad y la versión del ejecutable. Comunica el progreso a la ventana mediante un identificador aleatorio de cada petición y un archivo CSS local de estado. El programa guarda los binarios por versión y conserva la anterior durante la activación.

La rama principal del repositorio enlaza esta rama. El proyecto no necesita un servidor para trabajar con horarios. Para continuar, consulta [el código y la compilación](Codigo/PROYECTO.md) y [las comprobaciones de esta versión](docs/VALIDACION.md).
