# Continuar CorreoDiario

## 0.8.12 · 29/11/2026

- CorreoDiario espera el cuerpo al abrir la hoja de Outlook y coteja los párrafos de cada respuesta en orden. Comprueba las cifras completas, las listas numeradas y las imágenes visibles.
- Si la hoja omite párrafos, puede usar el cuerpo completo de la tarjeta del mensaje junto a su cabecera impresa. Comprueba el remitente, la fecha con hora, el asunto y el contenido que ambas vistas tienen en común. Los mensajes con datos contradictorios quedan pendientes.
- **Copiar diagnóstico** muestra cuántos bloques de texto o imágenes se pudieron comprobar. Tras una cancelación, **Ver pendientes** identifica los elementos de la selección que quedaron sin terminar.

En Windows se superaron 65 pruebas del archivo de mensajes y 189 del escritorio. Un hilo de dos respuestas de ejemplo generó dos carpetas, dos PDF y un adjunto. Se verificaron el contenido del último párrafo, la numeración de una lista, las imágenes y los bytes del archivo adjunto. En una prueba con un cuerpo ajeno y con una cifra cambiada, ambos mensajes quedaron pendientes. La prueba de 106 mensajes también se completó. Queda pendiente confirmar la exportación de los dos correos del buzón real.

## 0.8.11 · 29/11/2026

- CorreoDiario coteja el asunto completo con la cabecera impresa, incluso si empieza por «De» o contiene «de». Una respuesta que solo lleva texto citado conserva la cita en el PDF.
- Cuando Outlook vuelve a dibujar una conversación, CorreoDiario vuelve a identificar cada mensaje y comprueba su contenido antes de imprimirlo. El diagnóstico distingue los fallos de asunto, fecha, cuerpo y conversación.
- Los adjuntos que Outlook presenta como miniaturas se descargan desde la opción **Descargar** de cada imagen. La ventana de trabajo conserva el foco y el cursor físico.

En Windows se superaron 65 comprobaciones de lectura y archivo y 181 de escritorio. Seis filas de ejemplo produjeron ocho carpetas con ocho PDF y cuatro adjuntos. Se comprobó el contenido de los tres PDF de una conversación cuyas tarjetas cambiaron de orden, una respuesta con solo una cita y los bytes de una imagen descargada desde su miniatura. Durante el lote otra ventana conservó el foco y el cursor físico. Una segunda selección de 106 mensajes produjo 106 PDF. En Outlook web real se inspeccionaron las tarjetas de una conversación y el menú de la miniatura. La exportación completa del buzón con esta versión queda pendiente de confirmación.

## 0.8.10 · 29/11/2026

- **Exportar selección web** reconoce el botón **Más acciones** cuando Outlook lo identifica en inglés y la opción **Imprimir** contiene un icono antes del texto.
- La aplicación busca el asunto en la cabecera de la conversación que contiene los mensajes seleccionados. Outlook puede colocar el asunto encima del panel donde muestra el cuerpo y los adjuntos.
- **Copiar diagnóstico** indica cuántos menús de mensaje ha detectado, si pudo relacionar el asunto con la fila y si el menú ofrecía **Imprimir**.

En Windows se superaron 65 comprobaciones de lectura y archivo y 174 de escritorio. La prueba con la disposición bilingüe produjo ocho PDF y cuatro adjuntos a partir de seis filas. En una lista con solo once filas visibles se guardaron los 106 PDF y los cuatro adjuntos. Se comprobó que otra ventana conservaba el foco y el ratón. En Outlook web real se comprobaron seis asuntos y ocho menús con la opción Imprimir habilitada. Una de las seis filas contenía tres mensajes. En una tarjeta de adjunto se comprobó también que Outlook habilitaba Descargar. La exportación completa del buzón con esta versión está pendiente de confirmación.

## 0.8.9 · 29/11/2026

- **Exportar selección web** utiliza la opción **Imprimir** del propio mensaje cuando Outlook la ofrece en su cabecera. Genera `Correo.pdf` en segundo plano y toma el asunto, la dirección del remitente y la hora de la hoja de Outlook.
- Cada carpeta contiene el PDF y los archivos descargados desde sus tarjetas de adjunto. La aplicación coteja los nombres y el número de archivos con la hoja impresa antes de publicar la carpeta.
- Una conversación puede tener varios mensajes con su propio menú de impresión. CorreoDiario coteja sus cabeceras con el total anunciado y comprueba la parte del texto que pertenece a cada uno.
- En listas que solo dibujan unas pocas filas a la vez, CorreoDiario vuelve a localizar el mismo correo si Edge sustituye la fila al desplazarla. Si Outlook anuncia más mensajes que los disponibles, la conversación queda en **Ver pendientes**.
- **Ver selección en Edge** puede consultar directamente la ventana de exportación aunque Windows no muestre su documento en la inspección de accesibilidad.

En Windows se superaron 65 comprobaciones de lectura y archivo y 173 de escritorio. La prueba de impresión con seis filas ficticias produjo ocho PDF y cuatro adjuntos. Incluía una conversación de tres mensajes, citas, un documento de varias páginas e imágenes. Se comprobó el foco y la posición del ratón durante el lote. Un segundo lote de 106 mensajes con once filas visibles guardó sus 106 PDF y sus cuatro adjuntos. Cinco casos con datos incoherentes o impresión bloqueada quedaron pendientes. Falta confirmar la exportación en el buzón corporativo.

## 0.8.8

CorreoDiario abre el menú del mensaje y su submenú **Ver** en la ventana de exportación. Cuando Outlook anuncia un solo mensaje y divide su contenido entre el texto principal y una cita, el programa comprueba el asunto de los detalles oficiales, la fila seleccionada y ambos cuerpos antes de crear la carpeta. El remitente y la fecha proceden de la cabecera del correo. Una conversación desplegada puede mostrar sus mensajes como controles individuales y anunciar el total junto al asunto del panel.

**Copiar diagnóstico** incluye un esquema de los controles y la fase alcanzada al consultar los detalles. El esquema usa etiquetas fijas y omite asuntos, direcciones y contenido.

Las cinco descargas públicas de 0.8.8 se verificaron por tamaño y SHA-256. En Windows pasaron 65 pruebas de archivo y 157 de escritorio. En una comparación con el lector nativo de 0.8.7, la misma muestra pasó de cero a ocho mensajes de seis filas, con sus cuatro adjuntos. Se conserva la distinción entre comprobación con muestras y validación en un buzón real.

## 0.8.7

El lector asocia una cabecera externa con el primer cuerpo cuando Outlook garantiza que el panel contiene un solo mensaje y una cita contigua. Las identidades incompatibles, los remitentes sin verificar y los hilos incompletos siguen pendientes. El grupo de miembros puede estar ligado a la fila por su nombre accesible. Las tarjetas de adjuntos se vinculan durante la lectura, su orden puede variar y se comprueban el nombre, la identidad y el tamaño antes de publicar.

La muestra MailboxLayout contiene tres respuestas con citas, una conversación de tres miembros, dos adjuntos que intercambian su posición y una ficha de contacto incrustada. La lectura de la versión 0.8.6 sobre esos datos ficticios dio los cuatro motivos del diagnóstico y verificó cero de seis filas. La prueba separada de casos ambiguos comprueba que la aplicación evita crear carpetas incompletas.

Las cinco descargas públicas de 0.8.7 se verificaron por tamaño y SHA-256. En Windows pasaron 65 pruebas de archivo y 140 de escritorio. En una comparación con el lector nativo de 0.8.6, la misma muestra pasó de cero a ocho mensajes de seis filas, con sus cuatro adjuntos. Se conserva la distinción entre comprobación con muestras y validación en un buzón real.

## 0.8.6

El lector comprueba qué panel de correo identifica Outlook como activo. Para unir una cita con acciones propias verifica la cabecera original, el recuento de la conversación o el contenedor de mensaje común, y descarta indicios de otro remitente, mensaje o adjunto. Las partes de un cuerpo pueden compartir un contenedor propio verificable. Las identidades que se contradicen y las conversaciones que anuncian miembros sin mostrar continúan pendientes.

Al descargar un archivo, el lector puede seguir verificando la misma fila y los mismos cuerpos ya identificados aunque el menú haya recibido el foco. Si cambia la fila activa o el contenido, descarta la carpeta en preparación. El remitente se obtiene también desde los detalles oficiales de Outlook cuando la fecha con hora ya está en la tarjeta, o desde el campo de correo principal de su ficha de contacto. El diagnóstico señala la fase y el campo que difiere.

Las cinco descargas públicas de 0.8.6 se verificaron por tamaño y SHA-256. En Windows pasaron 65 pruebas de archivo y 123 de escritorio. Las pruebas de Windows verificaron un lote ficticio de seis correos con cuatro adjuntos y, por separado, los paneles montados en segundo plano, los cuerpos en varias partes y los casos de identidad contradictoria.

## 0.8.5

La identificación de filas admite cambios en el estado de lectura cuando coinciden el identificador estable de Outlook y el asunto de las dos lecturas con el del panel. El lector distingue secciones citadas contiguas y tarjetas con cabeceras, y comprueba el número y la identidad de los miembros antes y después de guardar cada correo. Las identidades ambiguas, las conversaciones incompletas y los cambios de contenido siguen pendientes.

La dirección puede proceder del campo De en los detalles desplegables de la cabecera. Copiar diagnóstico examina la estructura del correo abierto en la sesión dedicada cuando está en reposo. El informe conserva una muestra por motivo de incidencia con cantidades y códigos fijos. Las pruebas de escritorio cubren las dos disposiciones del panel, los cambios de fila y del archivo adjunto, la lectura del remitente y la privacidad del diagnóstico.

Las cinco descargas públicas de 0.8.5 se verificaron por tamaño y SHA-256. En Windows pasaron 65 pruebas de archivo y 107 de escritorio. Las pruebas con mensajes ficticios comprobaron los PDF, sus adjuntos, la conservación del foco y el cursor, y los nuevos casos de lectura y diagnóstico.

## 0.8.4

La aplicación de escritorio utiliza la sesión de Edge de la ventana de exportación. Se retiraron el diálogo de carpetas de Microsoft 365, el cliente de autenticación de la aplicación y la entrada de correos mediante portapapeles. Archivos locales se abre a petición del usuario y permite elegir EML o MSG. Copiar diagnóstico sigue disponible.

Las cinco descargas públicas de 0.8.4 se verificaron por tamaño y SHA-256. En Windows pasaron 65 pruebas de archivo y 97 de escritorio. Se comprobó en el ejecutable la vista inicial centrada en el navegador, el selector de archivos opcional y la conservación del foco y el cursor durante la exportación de mensajes ficticios.

## 0.8.3

Las exportaciones de la interfaz nativa publican cada carpeta terminada directamente en el destino. MessageFolders aplica el formato de fecha y hora, remitente y asunto, reserva nombres ante colisiones y publica mediante cambio de nombre. Las incidencias web quedan en memoria para Ver pendientes. FolderArchive guarda su estado de reanudación fuera del destino.

El lector web asocia los cuerpos, citas y adjuntos a la tarjeta del mensaje. Cuando Outlook permite desglosar una conversación por el panel de lectura, coteja dos lecturas de las identidades antes de abrir sus miembros. Los datos del remitente y hora proceden de la cabecera, de la ficha del remitente o de los detalles oficiales del propio mensaje. El diagnóstico registra contadores y motivos técnicos.

Las cinco descargas públicas de 0.8.3 se verificaron por tamaño y SHA-256. En Windows se completaron 65 comprobaciones de archivo y 106 de escritorio con mensajes ficticios.

## 0.8.2

El lector web admite el panel normal con asunto separado de la tarjeta de lectura, cabeceras de texto y adjuntos con menú y tamaño. Compara cada mensaje con la fila elegida y comprueba el contenido antes de publicar su carpeta. Las conversaciones se desglosan solo cuando el número esperado, las identidades y dos lecturas de sus miembros coinciden. Una incidencia local queda en Pendientes.txt y el lote continúa. Un cambio de origen o de lista interrumpe el lote. Los diagnósticos del panel contienen únicamente contadores y motivos fijos.

Las cinco descargas públicas de 0.8.2 se verificaron por tamaño y SHA-256. En Windows pasaron 65 pruebas de archivo y 94 de escritorio. El panel ordinario, los adjuntos y el aislamiento de fallos se comprobaron con mensajes ficticios.

## 0.8.1

La selección múltiple se coteja con las filas marcadas del listado. SelectedRows.cs y OutlookRows.js se limitan a la interfaz visible del buzón. Las identidades de las filas se mantienen en memoria durante el lote. Las filas no verificables y los hilos agrupados quedan pendientes. El borrador se conserva como alternativa cuando la lista no expone todas las identidades. El diagnóstico distingue una entrega vacía de un recuento parcial. Consultar los informes de Windows y de publicación de esta versión para las comprobaciones realizadas.

Se verificaron las cinco descargas públicas y sus huellas SHA-256. El ejecutable pasó 65 comprobaciones de lectura y archivo y 85 de escritorio en Windows. Se comprobó la correspondencia de cada PDF y adjunto con las 106 filas ficticias seleccionadas entre 123.

## 0.8.0

El modo de selección entra por Windows/Browser/WebButtons.cs y conserva los modos anteriores. El código en OutlookPage.js trabaja con la interfaz web de la ventana temporal de Edge. WindowsChecks/WebChecks.cs cubre el flujo con correo ficticio, PDF, adjuntos homónimos, una selección virtualizada y casos incompletos. La sesión y la autorización corporativas se comprueban en cada equipo. La publicación de app.json se realiza después de verificar los archivos públicos de la release.

En Windows pasaron 65 comprobaciones de lectura y archivo y 74 de escritorio. El botón exportó los 106 mensajes de prueba y sus 107 adjuntos mientras otra ventana conservaba el foco y el cursor. Las cinco descargas públicas se verificaron por tamaño y SHA-256. Los informes están en `docs/VALIDACION-WINDOWS.json` y `docs/VALIDACION-PUBLICACION.json`.

## 0.7.1

El actualizador consulta app.json de la rama permanente. Publicar el ejecutable estable y verificar tamaño y SHA-256 antes de actualizar el manifiesto. La instalación requiere permiso de escritura en la carpeta del ejecutable. WindowsChecks comprueba el reemplazo de una copia en ejecución y su arranque.

## 0.7.0 para Edge

En Windows se ejecutaron 65 comprobaciones de lectura y archivo y 59 de escritorio. Se verificaron un lote de 30 correos sintéticos con PDF y adjuntos, la reanudación, la interfaz nativa de carpetas y la conservación del foco y del cursor al exportar con la ventana minimizada. Queda pendiente la prueba con un buzón real de Outlook.

Entrada principal en Windows/FolderWindow.cs. Windows/MicrosoftMailbox.cs usa MSAL con navegador del sistema y un registro de escritorio de la organización. Solo se persisten identificadores de configuración y preferencias por cuenta. Core/GraphMailbox.cs pagina el buzón mediante operaciones GET de Microsoft Graph, coteja identidades y versiones e intenta recuperar por ID los archivos que falten en la representación MIME. Core/FolderArchive.cs escribe en destino mediante directorios de preparación y recibos con hashes. El diagnóstico compartido incluye fases y códigos. Se conserva la entrada anterior por archivos completos. Las pruebas de esta rama usan datos sintéticos. La autorización y la exportación con un buzón corporativo concreto requieren su entorno.

## 0.6.0 para Edge

En Windows se ejecutaron 43 comprobaciones de EML y MSG y 46 de escritorio. La prueba de Windows cubrió la detección de Edge sin conexión, la entrega de dos correos virtuales, PDF y adjuntos, y la conservación del foco y del cursor al exportar. Queda pendiente la prueba con un buzón real de Outlook.

La edición estable utiliza el código de exportación de la 0.6.0 beta 2. La versión de producto en Windows y la versión que se copia en el diagnóstico son 0.6.0.

## 0.6.0 beta 2 para Edge

En Windows se ejecutaron 43 comprobaciones de EML y MSG y 45 de escritorio. La prueba de Windows cubrió la detección de Edge sin conexión, la entrega de dos correos virtuales, PDF y adjuntos, y la conservación del foco y del cursor al exportar. Queda pendiente la prueba con un buzón real de Outlook.

La detección de la ventana y de las filas visibles es informativa. La cola contiene únicamente mensajes completos recibidos por portapapeles, arrastre o selección explícita de archivos. No se ejecutan acciones en Outlook. `Windows/MailTransfer.cs` recibe descriptores de archivos virtuales y su contenido por índice, mensajes MIME y archivos de Windows. Rechaza las entregas incompletas y las que solo contienen texto o enlaces. `Core/Mail.cs` abre un flujo de memoria o un archivo de solo lectura y comprueba su huella antes de generar el PDF y extraer los adjuntos. Se conservan las relaciones de los mensajes efectivamente recibidos. La disponibilidad de datos virtuales depende del origen y de las políticas del equipo.

## 0.5.1 beta para Edge

En Windows se ejecutaron 37 comprobaciones de EML y MSG y 26 de detección y diagnóstico. La prueba de escritorio utilizó Microsoft Edge sin conexión, la ventana del ejecutable y el portapapeles real. Queda pendiente la prueba con un buzón real de Outlook.

`EdgeDetection.cs` enumera ventanas nativas de `msedge` y confirma su origen mediante la barra del navegador o la URL del único documento superior visible. `DiagnosticLog.cs` conserva durante la sesión datos técnicos de detección, selección y exportación. Las excepciones aportan su tipo, HRESULT y método. Los mensajes de las excepciones, los datos de la ventana y el contenido del correo se reservan para la interfaz o el archivo local correspondiente. `WindowsChecks` prueba el ejecutable y el portapapeles en un escritorio de Windows con Edge sin conexión.

## 0.5.0 beta para Edge

El ejecutable distribuido abrió su ventana en Windows y superó la comprobación de arranque. El motor pasó 37 comprobaciones con mensajes sintéticos EML y MSG. La captura desde un buzón real de Outlook sigue pendiente de prueba. Las cinco descargas públicas se comprobaron por tamaño y SHA-256.

La fuente de esta edición está en `Codigo/Edge`. El paquete original contiene el ejecutable Windows x64, las fuentes y las licencias. `Windows/Capture.cs` y `Windows/EdgeWindow.cs` controlan la descarga que ofrece Outlook mediante la accesibilidad de la ventana. `Core/Archive.cs` crea una carpeta por correo. `Core/Threads.cs` agrupa respuestas a partir de sus cabeceras. `Checks/Program.cs` genera originales sintéticos EML y MSG y comprueba el resultado en el disco.

Esta edición guarda copias sin mover mensajes a Eliminados. La conexión a un buzón real depende de la vista de Outlook y de sus controles de accesibilidad. Las verificaciones de la línea 0.4.8 se conservan en `docs/historico/0.4.8`. La funcionalidad de esa línea se describe a continuación.

Rama permanente `correo-diario`; carpeta `apps/correo-diario/`.

## Diagnóstico 0.4.8: evidencia CID y reintento de pendientes

El diagnóstico real confirma content-id-not-found pese a adjuntos con CID.
Las longitudes no revelan los valores ni permiten corregirlos con certeza.
NO cambiar el comparador CID con normalizaciones especulativas o nombres.
Esta versión recoge evidencia; el caso real queda pendiente de recibir la
copia explícita. No subir esa copia ni el informe real al repositorio.

InlineImageFailure.IdentifierDetails conserva en memoria referencias fallidas
con originales/normalizados e índices y Content-ID de adjuntos. JsonIgnore
impide incluirlos en informes habituales o registros. BuildImageIdentifiers
es una acción explícita separada. El diálogo advierte de direcciones internas.
Sin cuerpo, asunto, nombres de archivo, IDs de adjuntos o datos de sesión.
Ver error reabre el aviso durante la sesión. Copiar último error no cambia.

PendingSelection.FromReceipt admite registros 0.4.7: SavedCopiesVerified,
IDs pendientes únicos y cero movimientos confirmados/en curso. Match exige
TODOS los IDs en la búsqueda antes de cambiar casillas. SelectPending desmarca
el borrado. La importación no inicia exportaciones ni movimientos. El motor
solo ofrece IDs de reintento al finalizar con copias globalmente verificadas;
un fallo de verificación conserva la selección completa. El siguiente intento
es otro lote sujeto a la misma verificación; no borra copias de lotes anteriores.

131 pruebas, con negativos de registros incoherentes, coincidencia parcial,
caracteres invisibles y privacidad de los informes comunes. WindowsChecks enlaza
MainForm real para comprobar casillas y controles al tamaño mínimo, y prueba
ambos botones de copia con el portapapeles aislado de CI. Conserva el flujo real
PDF/adjuntos con imágenes pendientes y cero movimientos. Datos sintéticos.
Validaciones anteriores en docs/historico/0.4.7.

## Corrección 0.4.7: identidad de imágenes y lote incompleto

El informe real de 0.4.6 supera el fallo FE0F y se detiene posteriormente por
imagen CID sin correspondencia. No se conoce el CID ni el correo; no afirmar
que necesariamente existe una imagen recuperable. No inventarla ni omitirla
silenciosamente para permitir el borrado. No subir el informe real al repo.

IAttachmentDownloadSource devuelve bytes y ContentId/ContentType de la descarga.
OwaSource conserva esos campos de GetAttachment, antes descartados. ExportEngine
completa únicamente los datos para renderizar, sin mutar snapshots. Verifica
también que los metadatos de descarga sean estables en la segunda lectura.
Un CID declarado contradictorio es error de integridad y no se ignora.
Referencia primaria: https://learn.microsoft.com/en-us/exchange/client-developer/web-service-reference/getattachment

InlineImages centraliza la resolución: percent-decode del URL una sola vez,
después retirar espacios/corchetes. No decodificar ContentId como si fuera URL,
no convertir '+' en espacio ni adivinar por nombre. Coincidencia exacta primero;
se conserva compatibilidad con mayúsculas si no hay coincidencia exacta. Varios
candidatos requieren MIME/bytes idénticos; si no, quedan ambiguos. El saneador
entrega referencias a .NET y solo después inserta data URI de bytes descargados.
Referencia: https://www.rfc-editor.org/rfc/rfc2392

Solo los errores de imagen tipados con InlineImages.FailureDataKey permiten
continuar al siguiente correo. No se escriben PDF/adjuntos incompletos como
copias válidas. PendingMessages recoge los pendientes en el registro local.
Se revisan origen, adjuntos y disco de TODAS las copias guardadas; SavedCopiesVerified
solo se activa al superar esa fase. Si hay pendientes, se lanza ExportException
ANTES de cualquier movimiento. Errores de red, disco, texto o identidad siguen
siendo fatales. No cambiar este bloqueo global por un borrado de las copias buenas.

ImageFailure en el informe copiable contiene índices, longitudes, cantidades
y motivos, nunca el CID, URL, cuerpo o bytes. El registro local de pendientes
sí contiene identidad/asunto como el registro de copias; no publicarlo entero.
FailedMessageNumber también se informa para fallos generales de EXPORTANDO.

119 pruebas: normalización CID, metadatos completos, ambigüedades, bytes iguales
con identidad cambiada, lotes parciales con/sin borrado y cambios de origen.
InlineImagePdfCheck usa el motor real: imágenes de descargas con CID ausente en
el resumen, referencias codificadas, un CID inexistente y una imagen dañada;
dos PDF con imagen y adjuntos releídos, dos pendientes, cero movimientos.
La cuenta real y la imagen concreta siguen pendientes de comprobación.
Validaciones previas en docs/historico/0.4.6.

## Corrección 0.4.6: presentación emoji FE0F confirmada por diagnóstico

El usuario entrega un diagnóstico de 0.4.5: ambos cotejos tienen DifferenceKind
missing-code-point y ExpectedCodePoint U+FE0F. Es un selector de presentación
emoji, no una letra/cifra. No copiar el informe real, rutas ni correos al repo.
Referencia primaria: https://unicode.org/reports/tr51/#def_emoji_presentation_selector
FE0E solicita presentación textual y FE0F presentación emoji.

Words excluye únicamente FE0E y FE0F de ambos textos antes de normalizar y
tokenizar. No elimina categorías completas de marcas ni acepta porcentajes
de similitud. El HTML, los bytes originales y la composición de imágenes
se conservan. PdfTextCheck cuenta Expected/ExtractedPresentationSelectorsIgnored.
La regla se aplica también a la secuencia completa del formato simplificado.
Mantener los negativos de letras, cifras, acentos y otros selectores FE00.

100 pruebas: cuatro fallan antes de la corrección (96/100) y pasan después.
El antiguo test diagnóstico con FE0F se sustituye por un acento combinado real
omitido, que debe seguir fallando. Prueba de continuación y verificación global
antes de movimientos con la excepción limitada a presentación. EmojiPdfCheck
compone PDF reales con FE0E/FE0F en Windows, comprueba la secuencia y recuentos,
y rechaza una cifra cambiada. Si el runtime omite el selector, también demuestra
el rechazo del comparador anterior; si lo conserva, ambos lados se normalizan.

Se ha identificado y corregido el mecanismo del fallo reportado. No afirmar
que se ha probado toda la ejecución con la cuenta real; queda confirmarla.
Validaciones anteriores en docs/historico/0.4.5.

## Versión 0.4.5: copiar el error sin depender del registro

La captura de 0.4.4 avanza hasta un correo intermedio y falla con diferencia
de longitud de un carácter. Se pidieron los datos PdfFailure, pero el usuario
había borrado el registro. Petición explícita: botón para copiar el error.
No afirmar la causa del carácter perdido ni quitar la verificación sin datos.

ErrorDialog sustituye los avisos de SafeAsync y ThreadException. Muestra el
informe completo en un TextBox de solo lectura, con Copiar error y feedback.
MainForm conserva únicamente el último informe en memoria y añade Copiar
último error. Disponible hasta cerrar el programa; no requiere leer el JSON
ni crea un archivo adicional. Si falla el portapapeles, permite seleccionar
y copiar manualmente. No transmite informes automáticamente.

ErrorReport.Build incluye versión/sistema, mensaje mostrado y exclusivamente
ExportErrorContext/PdfRenderFailure/PdfTextCheck de las excepciones. No volcar
Exception.Data completo, stack ni mensajes arbitrarios de excepciones internas.
El aviso puede incluir rutas de destino y nombres de archivo ya presentes en
el error; no incluye el cuerpo del correo ni cabeceras de sesión.

PdfTextCheck añade códigos Unicode aislados, categoría y tipo de primera
diferencia sobre la secuencia normalizada, sin palabras ni fragmentos del
cuerpo. Distingue omisión, añadido, cambio y diferencia más extensa. NO modifica
la normalización ni la aceptación del PDF. Un selector de variante omitido
se diagnostica y sigue fallando; no usarlo para dar por probado el caso real.

92 pruebas; reporte disponible después de borrar su registro, lista cerrada
de datos copiados, código invisible y cifra cambiada. CopyErrorCheck compila
el diálogo real y pulsa su botón, comprobando todo el texto Unicode en el
portapapeles del escritorio CI; exige GITHUB_ACTIONS=true. El arranque del EXE
comprueba Copiar último error deshabilitado antes del primer fallo. Consultar
VALIDACION-WINDOWS.json para el commit y resultado. Históricos en docs/historico/0.4.4.

## Corrección 0.4.4: segunda composición verificada y diagnóstico

Nueva captura de 0.4.3: persiste el rechazo del texto, cero movimientos. No
se dispone del correo real ni del PDF que falla. No afirmar su causa exacta
ni dar el caso por resuelto por pasar pruebas sintéticas.

IVerifiedPdfRenderer devuelve bytes y verificación. PdfRenderer intenta primero
el formato habitual. Solo ante discrepancia de texto genera una segunda
composición a partir del MISMO documento local: texto codificado como literal
y las imágenes incluidas al final, sin reutilizar el PDF rechazado. Materializa
los números de las listas antes de capturar el texto para no perderlos al
pasar a texto sencillo. Indica el formato simplificado en el PDF y en el aviso
de finalización. No usa el PDF para construir el texto esperado.

La segunda composición exige igualdad de TODA la secuencia normalizada de
letras, marcas combinadas y cifras. No se acepta por porcentaje ni por una
bolsa de caracteres. Si vuelve a fallar, no comienza ningún movimiento.
Los adjuntos siguen sujetos a la segunda lectura y SHA-256 y todos los archivos
quedan directamente en el destino con nombres sin sobrescritura.

PdfVerifier conserva InvalidDataException y adjunta PdfTextCheck en Data ante
discrepancias. Son recuentos y posición de primera diferencia; no copia palabras
ni fragmentos del cuerpo. ExportReceipt incluye PdfFailure y FailedMessageNumber
si falla, y SavedMessage.Pdf si se completa. El registro habitual sigue incluyendo
los identificadores/asuntos de las copias: no subir un registro real completo
al repositorio público. PdfFailure por sí solo contiene únicamente números/flags.

88 pruebas. PdfReflowCheck usa el renderizador real y ExportEngine: reproduce
un rechazo restante de 0.4.3 (palabra partida junto con marcadores de lista),
compone y coteja 60 registros en varias páginas, listas romanas/alfabéticas,
imagen CID, fichero adjunto dos veces, registro y cero movimientos. También
rechaza una cifra cambiada. Consultar VALIDACION-WINDOWS.json para resultado
y commit de publicación. Validaciones previas en docs/historico/0.4.3.

## Corrección 0.4.3: cotejo del PDF

La captura de 0.4.2 muestra un rechazo del texto del PDF, con cero movimientos.
No se dispone del correo/PDF original. Se reproduce el mismo rechazo con
palabras completas que la extracción del PDF parte en líneas o páginas.
El cotejo anterior comparaba solo bolsas de palabras. Se conserva ese cotejo
y, cuando falla, se admite exclusivamente la igualdad de toda la secuencia
de letras/cifras normalizadas, en orden y cantidad. No introducir porcentajes
de similitud, tolerancias de caracteres ni desactivar la verificación.

PdfRenderer elimina anchos/alturas/overflow restrictivos del cuerpo, adapta
tablas a A4 y fuerza el formato de impresión antes de recoger innerText.
La composición es fluida; no es una réplica visual del HTML de Outlook.
83 pruebas de lógica (dos regresiones fallan antes de la corrección). El
WindowsCheck usa el mismo PdfRenderer.cs: debe demostrar el falso rechazo del
algoritmo anterior con un PDF real, luego conservar tablas anchas de 90 filas,
texto final, Unicode, listas e imágenes CID. También rechaza contenido omitido.
No afirmar que se ha verificado el correo concreto de la captura.
La publicación solo se genera si las pruebas nativas terminan correctamente;
consultar VALIDACION-WINDOWS.json para su resultado y commit de origen.
Validaciones anteriores conservadas en docs/historico/0.4.2.

## Versión 0.4.2: todos los archivos juntos

El usuario indica que 0.4.1 parece funcionar. Las tres carpetas que muestra
corresponden a ejecuciones distintas; la aplicación creaba una por intento.
Requisito vigente: guardar todos los PDF y adjuntos directamente en el destino
elegido, sin subcarpetas por ejecución. No volver a introducir ese agrupamiento.

ExportEngine usa el destino directo y reserva un nombre común por mensaje.
Comprueba archivos anteriores, incluidas copias parciales con solo adjuntos.
Reserva PDF con CreateNew y añade sufijo numérico si ya existe. Los adjuntos
usan CreateNew, conservando cualquier archivo de una carrera posterior.
Los registros son Comprobacion_fecha_hora_id.json, independientes por intento,
reservados sin sobrescribir y con temporales propios. ReceiptPath está en el
resultado y en errores; no buscar un único Comprobacion.json por directorio.

75 pruebas; incluye repetición en un mismo destino, conservación de bytes y
registros, adjuntos previos sin PDF y dos ejecuciones simultáneas. El flujo
Windows con cinco PDF/cinco adjuntos comprueba destino directo sin subcarpetas.
No se han movido ni eliminado las carpetas que el usuario ya tenía en su PC.
Se mantiene verificación de contenido, rango y borrado opcional desmarcado.
Validación de 0.4.1 conservada en docs/historico/0.4.1.

## Corrección 0.4.1: tamaño de almacén frente a contenido

La captura de 0.4 muestra que GetAttachment ya responde; se detiene porque
el motor comparaba AttachmentInfo.Size con los bytes descargados. Microsoft
documenta PidTagAttachSize como contenido más propiedades del objeto. No
introducir tolerancias de tamaño ni tratar esa cifra como longitud exacta.
OWA y clásico etiquetan Size como OutlookStoreBytes; ContentBytes conserva
la igualdad estricta para fuentes que realmente proporcionen longitud de fichero.

El motor conserva cada copia, repite lectura del origen para todos los adjuntos
y exige longitud y SHA-256 iguales antes de movimientos. También conserva
la revisión de snapshots y de todos los bytes en disco. No reintenta movimientos.
SavedAttachment registra tamaños informado/real, semántica, SHA y resultado de
la segunda lectura. Content ausente falla; Content vacío explícito puede
representar un fichero de cero bytes aunque su objeto tenga propiedades.

71 comprobaciones. El fixture reproduce tamaño de almacén 344 frente a 8 bytes
de contenido y exige diez lecturas para cinco adjuntos, cinco PDF reales y cero
movimientos. Pruebas de cambios de misma longitud, truncado, contenido vacío
y falta de Content. Las cuentas reales y el perfil clásico siguen pendientes.
Se conserva Desde/Hasta de 0.4 y sus comprobaciones. Informes de 0.4 archivados.
No subir las capturas ni datos personales o de correos al repositorio público.

## Versión 0.4: adjuntos e intervalos

El usuario confirma por captura que 0.3.1 busca correos reales. Falla GetAttachment
con 400 antes de exportar; el aviso indica cero movimientos. AttachmentShape
omitía BaseShape, requerido por ResponseShape. Se añade AllProperties y se
mantienen IncludeMimeContent e identificadores originales. No cambiar de nuevo
la sesión del navegador ni pedir al usuario contraseñas o datos de sesión.
OwaAttachmentContract es un lector independiente del contrato; rechaza el formato
antiguo. El servidor de prueba también lo exige, además del contrato de búsqueda.

Requisito nuevo: Desde/Hasta, ambos días completos. MailDateRange centraliza
validación, medianoches UTC y pertenencia para OWA y Outlook clásico. Hoy pone
ambas fechas actuales. Fecha y hora en la tabla, con DateTime para ordenar;
cambiar fechas limpia selección y desmarca borrado. No exportar datos de una
consulta anterior cuando cambien las fechas. No se limita artificialmente el rango.

65 comprobaciones; incluye intervalos invertidos, límites, cambios de hora,
contrato de adjuntos e identificador con caracteres especiales. Flujo Windows
con Edge y servicio HTTPS sintético: dos días, cinco PDF reales de WebView2,
cinco adjuntos y cero movimientos. Distinguir de exportación en el servidor real,
que sigue pendiente. La interfaz nativa comprueba Desde/Hasta y dos calendarios.
Conservar validaciones de 0.3.1 en docs/historico/0.3.1.

## Corrección 0.3.1: error 400 al buscar correos

La captura del usuario confirma que 0.3 conecta y lista las carpetas reales.
La búsqueda por fecha fallaba con 400: Restriction debe envolver la expresión
And en Item; el discriminador JSON de las constantes es Constant:#Exchange,
no ConstantValue:#Exchange. No cambiar de nuevo el mecanismo de autenticación.
FindItem devuelve resúmenes; se solicita DisplayTo y GetItem conserva el acceso
a los destinatarios completos durante la exportación.

59 comprobaciones, incluyendo contrato de búsqueda leído con el serializador
DataContractJsonSerializer independiente, formatos antiguos rechazados, días
locales de 23/24/25 horas, Enviados y carpetas adicionales. El servicio HTTPS
sintético reproduce 400, exige el contrato y fuerza paginación. WindowsChecks
compila el PdfRenderer.cs real y verifica cuatro PDF de WebView2 y cuatro
adjuntos; borrado desmarcado, cero movimientos. Diferenciar este flujo del
servidor y la cuenta real, cuya exportación sigue pendiente. No subir la captura,
nombres de carpetas reales ni otros datos personales al repositorio público.
La lista anterior se limpia antes de una búsqueda para evitar reutilizar una
selección si falla la nueva consulta. Los errores HTTP indican la operación.
Conservar informes anteriores en docs/historico/0.3.

## Corrección 0.3: error 401 reportado por el usuario

La versión 0.2 detectó la pestaña real, pero Outlook rechazó la lectura con 401.
El transporte usaba cookies/CSRF y no reutilizaba Authorization ni el contexto
real de servicio. No atribuir el fallo a una contraseña del usuario.

0.3 observa solicitudes OWA correctas exclusivamente de la sesión CDP y marco
principal elegidos. Reutiliza Authorization (Bearer/MSAuth1.0), cabeceras de
sesión permitidas y destino HTTPS observado; no persiste credenciales ni copia
bases del perfil. El permiso del navegador sigue siendo más amplio que la
pestaña. Una lectura puede reintentarse una vez tras autorización renovada;
MoveItem nunca se reintenta. La sesión se conserva tras un error de carga para
que Actualizar en Outlook permita repetir Usar esta pestaña. No forzar recargas.

50 comprobaciones de lógica y una regresión con Edge real/servicio HTTPS
sintético; distinguir de autenticación contra Microsoft, exportación y cuentas
reales, que siguen pendientes. Corregidos contraste de botones deshabilitados,
texto de casilla y espacio del subtítulo. Conservar informes históricos de 0.1/0.2.

## Requisito vigente desde 0.2

El usuario rechazó iniciar sesión dentro del programa. Quiere utilizar la
ventana de navegador que ya tiene abierta. No reintroducir la autenticación
integrada. La versión 0.2 conecta con Edge/Chrome usando el descriptor local
DevToolsActivePort y el permiso del navegador; no instala una extensión ni
abre un perfil nuevo. Selecciona una pestaña HTTPS de Outlook y comprueba su
identidad/origen antes de actuar. No lee las bases de cookies o contraseñas.
El permiso técnico es de sesión del navegador, aunque la aplicación solo opera
sobre la pestaña elegida; mantener esa explicación clara en la guía.
WebView2 queda únicamente para la composición local de PDF. Conservar el
modo clásico y las garantías del borrado opcional. Los servidores laborales
y el control del navegador real siguen pendientes hasta una prueba del usuario.

## Antecedentes de la primera beta
Leer este archivo, `app.json`, las notas y la revisión remota antes de editar.

El usuario pidió un EXE que pueda abrir desde una carpeta compartida para
guardar al final del día los mensajes y adjuntos. Quiere selección de carpetas,
incluido Enviados, PDF por mensaje y adjuntos originales separados. Los nombres
comparten fecha, hora, RECIBIDO/ENVIADO y dirección.

El borrado es opcional, con casilla desmarcada, y solo debe comenzar cuando
toda la exportación se haya completado y comprobado. La primera versión mueve
a Eliminados; no vacía la papelera. No prometer liberación inmediata de cuota.

El enlace del correo personal era de Outlook web. Se desconoce el servidor
laboral. Se añadieron conexión web configurable y conexión al Outlook clásico
instalado. No presentar cualquiera de esas conexiones como probada con las
cuentas del usuario. No registrar aplicaciones Entra ni cambiar el centro de
trabajo como parte de una publicación.

Código: .NET 10, WinForms, WebView2 y PdfPig. El acceso web usa JSON interno de
OWA en la sesión del usuario; puede fallar según la cuenta. El modo clásico
usa el modelo de objetos del perfil local y no controla el nuevo Outlook.

La entrega inicial pasó 23 comprobaciones en Linux y compiló para Windows.
Una prueba adicional de Chromium no pudo arrancar en ese entorno y no se
contabiliza como superada. Consulta `docs/VALIDACION-WINDOWS.json` para las
pruebas realizadas en la publicación, sin confundirlas con autenticación real
ni con impresión en el equipo de uso.

La publicación usa un flujo temporal que se retira al terminar. Los binarios
se distribuyen como archivos de la publicación, fuera del historial Git.
El catálogo de `main` enlaza esta rama; no fusionar el código de la aplicación
en `main`. No hay actualizador automático configurado.
