# Comprobaciones de Turnos Bell 1.7.0

- Se abrió en WebKit sobre Linux la interfaz extraída del ejecutable. Con una versión posterior simulada apareció el aviso superior. Cambiar de vista y recargar respetó la decisión de cerrarlo. Un arranque nuevo volvió a consultar. Buscar a mano tras cerrar el aviso recuperó la oferta. El manejador de Windows se invocó únicamente al pulsar «Actualizar».
- Con el canal al día, una versión anterior, una respuesta inválida, un error HTTP, una conexión fallida y una consulta que agotó su tiempo, el inicio quedó en silencio. Sin conexión se abrió un cuadrante de ejemplo y se comprobó que la aplicación hizo cero solicitudes de actualización. Con el manejador desactivado se comprobó la oferta de descarga directa del ejecutable.
- Pasaron las cinco pruebas de los avisos, las 30 del motor y los ensayos del actualizador y del cierre de sesión. La ejecución nativa de Windows con Edge queda pendiente.

## Comprobaciones de Turnos Bell 1.6.1

Se abrió la interfaz extraída del ejecutable en WebKit sobre Linux. Se revisó el texto de cada categoría al abrir el formulario, cambiar el selector y recuperar un borrador. Las tres confirmaciones identificaron el tipo de aviso. Se comprobó que la ventana conserva el mensaje al cambiar de categoría y al perder la conexión. La prueba utilizó respuestas de correo simuladas.

Pasaron las 30 pruebas del modelo y el generador y los ensayos del actualizador y de salida. Se comprobó la versión del ejecutable x64. La ejecución nativa en Windows con Edge queda pendiente.

## Comprobaciones de Turnos Bell 1.6.0

- Se compiló el ejecutable Windows x64 y se probó en WebKit sobre Linux la interfaz extraída del propio archivo. El formulario se abrió desde el primer inicio y desde un cuadrante de prueba.
- Con el servicio de correo simulado se verificaron los tres tipos de aviso, el rechazo de texto vacío, la conservación del borrador, los fallos de conexión y los reintentos con la misma referencia. La ventana solo confirmó un acuse con el origen, el marco y los identificadores esperados.
- Se envió un aviso anónimo al despliegue real de Google desde la interfaz extraída del EXE. La ventana mostró «Mensaje enviado» y en el buzón de destino apareció el texto con el asunto «[Turnos Bell 1.6.0] Sugerencia». Un reintento con la misma referencia produjo otro acuse y un único mensaje en Recibidos.
- Pasaron las 30 pruebas del modelo y el generador y los ensayos del actualizador y de salida. La prueba nativa de Windows con Edge queda pendiente.

## Comprobaciones de Turnos Bell 1.5.0

- Pasaron 30 pruebas del modelo y del generador. Se probaron aperturas alternativas, permisos por puesto, reglas de turno fijo, mínimos individuales y de grupo, jornadas partidas, ajustes de tiempo y recuperación de fichas.
- Se generaron ocho semanas consecutivas para ocho empleados, con un fin de semana libre cada cuatro semanas y un cupo de dos. Las cinco ventanas consecutivas de cuatro semanas incluyeron a las ocho personas. Los casos con cupo insuficiente o un sábado bloqueado mostraron sus avisos.
- En WebKit sobre Linux se abrió una copia con la estructura anterior y se cambió la posición y el color de un puesto. Se modificó una salida de 17:30 a 18:00 desde la casilla y el ajuste sobrevivió a la generación. El equipo semanal permitió retirar y recuperar dos fichas con el mismo nombre y diferentes identidades.
- Se recorrieron los formularios de puestos permitidos, mínimos compartidos y rotación. Se comprobó el horario efectivo en la preparación de la impresión, en el Excel generado y leído de nuevo, en la copia JSON y en los datos guardados en IndexedDB.
- Se compiló el ejecutable Windows x64 y se comprobó que contiene la interfaz ensayada y el recurso de versión 1.5.0. Pasaron los ensayos del actualizador con el ejecutable y los servicios simulados, y los de cierre de la aplicación.

La ejecución completa en un equipo Windows con Microsoft Edge sigue pendiente.

## Comprobaciones de Turnos Bell 1.4.0

Se reprodujo un horario con turnos vacíos en la 1.3.0 y se probó la corrección con el código incorporado al ejecutable de Windows.

| Comprobación | Resultado |
| --- | --- |
| Mínimos de partida | Con cinco contratos de 40 horas, el generador asignó personal a apertura, intermedio y cierre los siete días sin horas extra. Se probaron veinte fechas de inicio para equipos de tres, cuatro, cinco y seis personas con los turnos iniciales. |
| Cobertura real | Se comprobaron cantidades diferentes por día, mínimos por puesto, turnos opcionales con 0, horas fijas, turnos partidos, relevos, jornadas contiguas y cierres después de medianoche. Pasaron 23 pruebas del modelo y del generador. |
| Interfaz | En WebKit se editaron las cifras y las horas, se generó una propuesta y se detectó una franja sin personal entre las 06:30 y las 07:30. Se probó aplicar el borrador, impedir su cierre, corregir la franja, guardar el definitivo y recuperar sus mínimos al reiniciar y al crear otra semana. |
| Datos de la versión anterior | Se abrió una base de la 1.3.0 con tres intermedios el lunes. La nueva propuesta cubrió los tres turnos y respetó un bloqueo, el mínimo de cero del domingo y el definitivo de la semana anterior. |
| Descarga | Se comprobaron el ejecutable PE32+ x64, la interfaz integrada, el contenido del ZIP y su guía, el tamaño, los SHA-256 y el canal. El actualizador de la 1.3.0 se probó con el ejecutable 1.4.0 y servicios de Windows y red simulados. |

El recorrido gráfico se ejecutó en Linux con datos ficticios. La prueba de extremo a extremo con Edge en Windows real sigue pendiente.

## Comprobaciones de Turnos Bell 1.3.0

Se probó en WebKit la interfaz extraída del ejecutable. Las pruebas usaron datos ficticios, IndexedDB y archivos JSON escritos en disco. Un adaptador de prueba sustituyó el selector y los permisos de Edge. Un reloj controlado permitió comprobar el intervalo de 300 000 milisegundos.

| Comprobación | Resultado |
| --- | --- |
| Empleados seleccionados | Se marcaron dos de tres personas, con dos nombres iguales. Se comprobaron la selección de toda la tabla, la cancelación, la validación de días, las copias personales independientes y la propagación a otra semana. Pasaron 17 pruebas del modelo y del generador. |
| Auto y manual | El archivo se creó al terminar el alta. El temporizador respetó el intervalo y guardó los mismos datos que el archivo local activo, incluidas las dos semanas, el evento, los contratos y las reglas. El botón manual actualizó el nombre modificado de un empleado. |
| Varias tiendas | Se crearon dos restaurantes y se alternó entre sus archivos. Se comprobaron guardar antes de cambiar, cambiar sin actualizar la copia, cancelar y volver a abrir. Una escritura fallida mantuvo la tienda abierta y el JSON anterior intacto. |
| Cambiar de ordenador | Un perfil vacío abrió una copia con dos semanas. Se probaron un archivo ilegible, la denegación del permiso, su recuperación y la elección de otra ubicación. |
| Salida | Se recorrieron guardar, salir sin escribir y cancelar, también con un fallo de disco. Se verificó el retorno al horario desde la vista que abre la X. La prueba del proceso de escritorio usó ventanas y mensajes Win32 simulados. |
| Actualización | La interfaz abrió una base creada con la 1.2.0 y la primera copia coincidió con los datos anteriores. El actualizador de esa versión recibió el ejecutable y manifiesto 1.3.0 en una prueba con servicios Windows y red simulados. Se comprobaron la descarga correcta, interrupción, alteración y fallo de activación. |

Se verificaron el recurso de versión PE32+ x64, la interfaz incorporada, el ZIP, su guía y sus fuentes, las huellas SHA-256 y el canal de actualización. Queda pendiente comprobar el selector de archivos de Edge y el ciclo completo de cierre en Windows real. El ejecutable se distribuye sin firma Authenticode.

## Comprobaciones de Turnos Bell 1.2.0

El ejecutable para Windows x64 se compiló en Linux. Se verificaron el recurso de versión 1.2.0, el nombre Turnos Bell, la interfaz incorporada y la coincidencia del ejecutable con el ZIP y con el tamaño y SHA-256 del canal de actualización.

| Comprobación | Resultado |
| --- | --- |
| Puestos | En WebKit se creó un puesto durante el alta, se rechazó un duplicado y se mantuvo la selección al volver atrás. El desplegable apareció en la ficha posterior, Cobertura y Eventos. Retirar un puesto conservó la asignación del cuadrante definitivo. |
| Reglas | El generador combinó reglas generales y personales, aplicó condiciones a una nueva incorporación y detectó un conflicto con nombre y día. En la interfaz se comprobó la propagación a otra semana y la consulta de las reglas heredadas. |
| Horas | Se comprobaron un refuerzo cubierto sin extras al disponer de plantilla, un refuerzo con exceso de 60 minutos, la posibilidad de quedar por debajo y la conservación del tope estricto. El conjunto de 14 pruebas del motor pasó. |
| Estado | Se probaron guardar, cancelar, cerrar y abrir de nuevo la aplicación, recuperar el horario marcado como definitivo y reabrirlo como borrador. |
| Exportaciones | Se verificaron las cabeceras en las tres vistas. Se renderizó un PDF A4 con el nombre, Definitivo y el logo visible. En los PNG semanal, diario e individual se comprobaron el logo y el texto renderizado del restaurante y del estado. También se recorrió la exportación e importación de Excel. |
| Migración y actualización | La interfaz 1.2.0 abrió una base guardada por la 1.1.0, recuperó los puestos y conservó las semanas originales, la casilla bloqueada y el cierre. El actualizador de la 1.1.0 se probó con el nuevo ejecutable y manifiesto, SHA-256 real y servicios de Windows y red simulados. Pasaron la instalación simulada y los casos de descarga interrumpida, alterada y fallo de activación. |

La ejecución completa con Edge y los servicios reales de Windows queda pendiente de prueba en una instalación nativa. El ejecutable se distribuye sin firma Authenticode.

## Comprobaciones de Turnos Bell 1.1.0

El ejecutable distribuido se compiló para Windows x64 en Linux. Se comprobó que contiene un recurso de versión 1.1.0, el nombre de producto Turnos Bell, la interfaz completa y los módulos de Windows necesarios para iniciar la aplicación, consultar GitHub y verificar el archivo descargado.

| Comprobación | Resultado |
| --- | --- |
| Programa y datos de la versión anterior | La interfaz 1.1.0 abrió una base de prueba guardada con la 1.0.0. Conservó dos semanas, seis reglas y la misma revisión de los datos. |
| Tema | En WebKit se comprobaron los tres modos, la persistencia, las siete vistas del programa y la conservación del formulario al recargar la ventana. |
| Botón de actualización | Con respuestas locales de prueba se verificaron los estados de búsqueda, descarga, instalación, versión al día y fallo de red, y la reapertura del formulario tras instalar. |
| Motor de actualización | El código C se ejercitó con el ejecutable distribuido, SHA-256 real y servicios de Windows y red simulados. Se comprobaron una versión nueva, igual o anterior, errores de red y HTTP, datos inválidos, descarga truncada o alterada, identidad incorrecta, problemas de escritura, recuperación tras fallo de activación y comprobaciones concurrentes. |
| Planificación | Diez pruebas del motor y un recorrido por el alta, reglas acumulables, eventos, generación, Excel, impresión y copias. Un lector independiente abrió el Excel exportado. |
| Impresión en modo oscuro | Se generó un PDF diario A4 apaisado de una página, con fondo blanco, nombres, turnos y horas. |

La prueba de extremo a extremo con Microsoft Edge, el registro del protocolo y los servicios reales de Windows queda pendiente en una instalación nativa de Windows 10 u 11. El ejecutable se distribuye sin firma Authenticode.
