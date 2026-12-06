# Cómo funciona y guía

## Enviar una sugerencia o comunicar un error

Pulsa **Sugerencias y errores** en la barra superior. Elige **Sugerencia**, **Propuesta de cambio** o **Error**, escribe el mensaje y pulsa **Enviar**. El texto bajo el mensaje cambia con la opción que elijas. La aplicación confirma el tipo de aviso enviado cuando el servicio lo acepta. Si falla la conexión, conserva el texto mientras siga abierta y puedes reintentarlo. El aviso incluye tu mensaje, la categoría seleccionada y la versión de Turnos Bell.

## Preparar el primer cuadrante

1. Abre **TurnosBell.exe**. En **Archivos de restaurante**, elige **Crear restaurante** para seleccionar la carpeta y el nombre del archivo JSON. Si ya tienes una copia, pulsa **Abrir archivo**, selecciónala y confirma el restaurante. Puedes explorar «Probar con un ejemplo» antes de introducir el equipo.
2. Escribe el nombre del restaurante, cuántas personas trabajan allí y la semana de partida. En el siguiente paso abre **Gestionar puestos** para añadir los que necesites. Después indica el nombre y el contrato de cada persona y elige su puesto en el desplegable.
3. En «Tipos de turno» ajusta las horas de apertura, intermedio y cierre. Puedes crear turnos partidos y turnos que terminan al día siguiente. Libre y Vacaciones se registran sin franja de trabajo.

## Tipos de puestos

El menú **Tipos de puestos** mantiene la lista del restaurante. Empiezas con Gerencia y Equipo. Puedes añadir, por ejemplo, Caja o Cocina y usarlos también en Cobertura y Eventos. Al retirar un puesto, los cuadrantes ya guardados conservan sus asignaciones. Si actualizas de una versión anterior, se recuperan los nombres que ya utilizabas.

En **Tipos de puestos → Editar**, elige la posición de cada puesto y su color. La posición 1 aparece arriba. El color se aplica a la fila completa en el cuadrante. Al imprimir o exportar, el fondo se aclara para facilitar la lectura.

## Aperturas, intermedios y cierres con distintos horarios

En **Tipos de turno**, asigna a cada horario un grupo y marca los puestos que pueden hacerlo. Puedes dejarlo disponible para todos. Por ejemplo, crea dos aperturas y permite la de las 08:00 a Gerencia y la de las 09:00 a Equipo. En una regla personal puedes elegir **Apertura · cualquier horario compatible** o un horario concreto.

En **Mínimos por turno → Mínimos compartidos por grupo**, marca el grupo y escribe cuántas personas hacen falta cada día. Con un mínimo compartido de 1, cualquiera de las aperturas compatibles cuenta. Si necesitas personal en ambas, indica sus mínimos individuales. Puedes combinar un mínimo conjunto con una dotación específica por puesto. Para garantizar la atención desde una hora concreta, fija el horario de servicio del día.

## Reglas generales y personales

En **Equipo y reglas → Reglas generales** puedes poner una condición para cada miembro de la plantilla, por ejemplo, un mínimo de dos días libres. También se aplica a personas que añadas después. Las reglas personales se suman a las generales. Si dos condiciones obligatorias chocan, la propuesta identifica a quién afectan para que puedas corregirlas.

Para añadir una condición a varios empleados, marca sus casillas en **Equipo y reglas** y pulsa **Añadir regla a la selección**. Revisa los nombres y confirma con **Aplicar a…**. Cada empleado marcado recibe una regla personal que después puedes modificar o quitar por separado.

En **Equipo y reglas**, abre las reglas de una persona y pulsa «Añadir regla» por cada condición. Para alguien que solo hace apertura, trabaja siempre los lunes y martes y libra dos días, añade estas tres reglas.

| Regla | Configuración |
| --- | --- |
| Solo este turno al trabajar | Apertura, todos los días |
| Turno fijo | Apertura, lunes y martes |
| Días libres | Exactamente 2 en la semana |

Puedes limitar una regla a una fecha o un intervalo. Decide si es obligatoria o una preferencia. Antes de aplicar un cambio a otras semanas, revisa el alcance que muestra el formulario.

## Ajustar la dotación y los eventos

Desde el **Cuadrante** o desde **Cobertura**, pulsa **Mínimos por turno**. Cada turno de trabajo empieza con un mínimo de una persona los siete días. Puedes pedir, por ejemplo, dos aperturas el lunes, un intermedio y dos cierres el viernes. Pon 0 en los días en que un turno sea opcional. **Libre** y **Vacaciones** quedan fuera del cálculo. Los mínimos por puesto se añaden en **Cobertura** y cuentan dentro del total de ese turno.

La aplicación comprueba la presencia desde el comienzo del primer turno requerido hasta el final del último, también después de medianoche. En **Horario de servicio por día** puedes indicar la hora exacta de inicio y fin de cada jornada. Si todos los mínimos son 0, puedes fijar igualmente una franja de servicio. El cuadro **Personal por turno y día** muestra cuántas personas hay y cuántas hacen falta. Una franja sin personal aparece con sus horas exactas.

En **Eventos** introduce la fecha y la franja. Por ejemplo, si normalmente necesitas cuatro personas y esperas un 50 % más de ventas por un concierto, la app propone seis personas. Puedes corregir el objetivo antes de guardar. El generador comprueba la presencia durante toda la franja y muestra los tramos pendientes.

## Generar, revisar y guardar

Pulsa **Generar horario**, revisa la propuesta y pulsa **Aplicar propuesta**. Los candados protegen las casillas que fijes manualmente. El generador busca primero una propuesta dentro de los contratos. Si falta cobertura o un bloqueo o una regla obligatoria exige más horas, puede proponer extras. Verás el total de horas extra y quién queda por encima o por debajo antes de aplicar el horario. En **Cobertura → Descanso y contrato** puedes dejar el contrato como tope estricto y probar las extras de forma puntual cuando falte personal. Si falta personal en un turno requerido o hay un hueco durante el servicio, puedes **Aplicar como borrador**. Para guardar el horario como definitivo, completa la cobertura o corrige los mínimos. Los refuerzos previstos por eventos aparecen aparte en la revisión.

Usa **Nueva semana** para partir de otra existente. Puedes copiar sus asignaciones o empezar con el cuadrante en blanco. Los cambios se guardan al trabajar. El **Histórico** reúne las semanas por año y mes. Pulsa **Guardar como definitivo** en la parte superior del cuadrante y confirma. Si eliges **Seguir en borrador**, podrás continuar editándolo. Un horario definitivo queda marcado en la pantalla, el histórico y las exportaciones. Usa **Reabrir horario** para volver a editarlo.

## Rotación y fines de semana

Pulsa **Rotación** en el cuadrante o en **Equipo y reglas**. El historial inicial es de ocho semanas y puedes elegir entre una y 52. El generador mira los cuadrantes anteriores de esa tienda, presta más atención a los recientes e intenta alternar las aperturas, intermedios, cierres y días libres de cada persona. Volver a generar la semana abierta cuenta como una sola semana.

Activa **Repartir fines de semana completos de descanso** y elige la frecuencia. Un fin de semana completo cuenta cuando la misma persona tiene asignado un turno de tipo Libre tanto el sábado como el domingo. Puedes indicar un máximo de personas a la vez o dejarlo vacío para que se calcule. Con ocho personas y un plazo de cuatro semanas, el objetivo es que dos personas diferentes libren cada fin de semana. La revisión identifica a quién le falta el descanso o si se supera el cupo. Los días fijos, los bloqueos, el descanso entre jornadas y la cobertura condicionan el reparto.

## Cambios desde el cuadrante

- Pulsa una casilla de trabajo para editar la entrada o la salida. **Añadir 30 min a la salida** amplía el último tramo. Un cambio puntual queda fijado para esa persona y fecha. El total, la cobertura y las exportaciones usan las horas editadas. **Usar horario habitual** recupera los tramos del turno.
- Marca las casillas junto a los nombres y pulsa **Quitar de esta semana**. **Añadir a esta semana** recupera varias fichas de una vez con su identidad y sus reglas aplicables. También puedes crear una ficha. Las personas retiradas siguen disponibles al preparar otras semanas.

## Excel, corcho y cambio de ordenador

- Desde **Exportar** puedes guardar el cuadrante semanal o mensual como `.xlsx`.
- Desde **Archivos → Importar Excel**, elige una hoja con un empleado por fila. Asocia las columnas a los días y revisa las equivalencias de empleados y turnos antes de confirmar.
- Desde el icono de impresora, elige **Un día concreto**, la semana o una persona. Puedes imprimir, guardar un PDF con el diálogo de impresión o generar una imagen PNG para el corcho. Los tres formatos de horario llevan la campana de Taco Bell, el nombre del restaurante y la indicación Borrador o Definitivo.
- Para cambiar de ordenador, usa **Archivos → Guardar copia** y lleva el `.json` al otro equipo. Abre Turnos Bell, elige **Restaurar una copia** y revisa el contenido antes de confirmar. La copia incluye las semanas, las reglas, el equipo y los eventos.

## Archivos de restaurante y copias completas

**Guardar copia**, en la barra superior, actualiza el archivo del restaurante abierto. La aplicación también lo guarda cada cinco minutos mientras esté abierta. Incluye todos los años y semanas, la plantilla, puestos, contratos, turnos, reglas, eventos y horarios definitivos. **Copia cada 5 min** muestra el nombre del archivo, la hora del último guardado y la opción de cambiar su ubicación. Si la carpeta deja de estar disponible, la app indica cómo autorizar el archivo o elegir otra ubicación.

Para trabajar con otra tienda, pulsa **Abrir archivo**, selecciona su JSON y comprueba el nombre del restaurante. Si tienes cambios pendientes puedes guardar la tienda actual antes de cambiar, cambiar sin actualizar su copia o cancelar. Para dar de alta otra tienda, abre **Copia cada 5 min → Crear restaurante** y usa un nombre de archivo distinto.

Al cerrar Turnos Bell con la **X**, **Alt+F4** o el botón **Salir de Turnos Bell**, elige **Guardar y salir**, **Salir sin guardar copia** o **Volver al horario**. Si la escritura falla, puedes elegir otra ubicación antes de salir. Al abrir el programa de nuevo en el mismo ordenador se recupera el último restaurante activo. Para trasladarlo, guarda su copia y usa **Abrir archivo** en el otro ordenador.

## Tema y actualizaciones

El selector de la parte superior permite elegir **Tema oscuro**, **Tema claro** o **Tema del sistema**. El equipo recuerda la elección al volver a abrir la app. Las hojas para el corcho conservan el fondo claro.

Desde la versión 1.7.0, Turnos Bell comprueba una vez al abrir si hay una versión nueva. Si la encuentra, aparece un aviso arriba con el número de versión. Pulsa **Actualizar** para descargarla e instalarla, o pulsa la **×** para seguir con el cuadrante. Si sigue pendiente, volverás a verla al abrir de nuevo el programa. Sin conexión, el cuadrante se abre con normalidad.

Si cierras el aviso y luego quieres actualizar, pulsa **Buscar actualizaciones**. Cuando pulses **Actualizar**, Edge puede pedirte permiso para abrir Turnos Bell. Elige **Abrir** para continuar. La aplicación comprueba el ejecutable y vuelve a abrir el cuadrante con la nueva versión.

La versión 1.0.0 se actualiza una primera vez abriendo el nuevo ejecutable con el mismo usuario de Windows. La 1.1.0 y las posteriores ya incorporan el botón.
