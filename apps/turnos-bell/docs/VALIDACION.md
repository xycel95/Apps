# Comprobaciones de Turnos Bell 1.1.0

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
