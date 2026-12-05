# Estado del proyecto

La versión 1.2.0 incorpora tipos de puestos, reglas generales, horas extra excepcionales y el guardado visible del horario definitivo. PDF y PNG muestran el distintivo de Taco Bell, el restaurante y el estado del horario. La interfaz se ejecuta en una ventana de Edge con un perfil dedicado. El equipo, las reglas, los eventos y los cuadrantes se guardan en IndexedDB bajo el usuario de Windows.

El catálogo de puestos pertenece al restaurante. Las asignaciones conservan el nombre guardado en cada semana. En las copias anteriores se deduce el catálogo de las fichas, la cobertura y los eventos. Las reglas generales se guardan por semana y se combinan con las personales al generar y revisar. El estado definitivo reutiliza el cierre de semana, de modo que un cuadrante cerrado anteriormente aparece como definitivo.

El botón de actualización inicia el manejador por usuario `xycel-turnosbell`. Este consulta el canal por HTTPS y verifica el tamaño, SHA-256, la identidad y la versión del ejecutable. Comunica el progreso a la ventana mediante un identificador aleatorio de cada petición y un archivo CSS local de estado. El programa guarda los binarios por versión y conserva la anterior durante la activación.

La rama principal del repositorio enlaza esta rama. El proyecto no necesita un servidor para trabajar con horarios. Para continuar, consulta [el código y la compilación](Codigo/PROYECTO.md) y [las comprobaciones de esta versión](docs/VALIDACION.md).
