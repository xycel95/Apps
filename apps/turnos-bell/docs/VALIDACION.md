# Comprobaciones de Turnos Bell 1.2.0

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
