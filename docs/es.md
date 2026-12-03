# Catlink

Controle sus areneros autolimpiables, comederos y fuentes de agua Catlink desde Gladys Assistant. La integración pasa por la nube de Catlink, como la aplicación móvil Catlink: se necesita una conexión a Internet.

## Dispositivos compatibles

| Dispositivo                            | En Gladys                                                                                                                     |
| -------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Scooper SE / Pro (`SCOOPER`)           | estado, limpieza (encendido/apagado), modo, días de arena y de desodorante restantes, limpiezas, alerta, temperatura, humedad |
| Scooper C1 (`LITTER_BOX_599`)          | estado, limpieza (encendido/apagado), modo, días de arena y de desodorante restantes, limpiezas, alerta                       |
| Open-X / C08 (`C08`)                   | estado, limpieza (encendido/apagado), modo, días de arena y de desodorante restantes, limpiezas, alerta                       |
| Scooper Pro Ultra (`VISUAL_PRO_ULTRA`) | solo lectura: días de arena y de desodorante restantes, limpiezas, alerta                                                     |
| Comederos (`FEEDER`)                   | estado, interruptor «dispensar una porción», alerta; comida restante en el cuenco en el widget                                |
| Fuente PurePro (`PUREPRO`)             | estado, modo (continuo, eco, inteligente), nivel de agua, vida del filtro, temperatura del agua, alerta                       |

Los demás dispositivos Catlink se ignoran (los registros indican su tipo): abra una issue para solicitarlos.

## Instalación

1. En Gladys, abra **Integraciones** y luego la tienda de integraciones externas.
2. Busque **Catlink** y haga clic en **Instalar**.
3. Espere a que arranque el contenedor: la integración aparece en la lista.

## Configuración

Catlink **solo mantiene una sesión por cuenta**: cada inicio de sesión desde Gladys cierra la sesión de la aplicación móvil, y viceversa. Cree una segunda cuenta Catlink, compártale sus dispositivos desde la aplicación (ajustes del dispositivo → compartir) y use esta segunda cuenta en Gladys.

En la pestaña **Configuración** de la integración:

- **Prefijo telefónico del país**: solo dígitos, por ejemplo `34` para España, `52` para México, `54` para Argentina.
- **Número de teléfono**: el número de la cuenta Catlink, sin el prefijo del país (`612345678`).
- **Contraseña**: la contraseña de la cuenta Catlink. Se envía cifrada y nunca se escribe en los registros.
- **Región del servidor**: déjela en **Automático**, la integración encuentra el servidor de su cuenta.
- **Intervalo de actualización**: frecuencia de lectura de los dispositivos, en segundos (120 por defecto, 60 como mínimo).

Guarde y haga clic en **Probar la conexión**: el mensaje indica el número de dispositivos encontrados. Los dispositivos aparecen entonces en la pestaña **Descubrimiento**: añada los que quiera. El token de sesión se conserva en el volumen de la integración, por lo que un reinicio no vuelve a iniciar sesión.

## Uso

Las funciones de los dispositivos llevan su nombre en inglés en Gladys.

- El interruptor **Cleaning** (limpieza) de un arenero inicia (encendido) o pausa (apagado) un ciclo de limpieza.
- La lista **Modo** cambia el modo de un arenero (automático, manual, programado…) o de una fuente.
- El interruptor **Dispense a portion** (dispensar una porción) de un comedero dispensa una porción y luego vuelve solo a apagado.
- La función **Alert** (alerta) muestra la alerta actual del dispositivo (cubo lleno, atasco, falta de comida…), o `OK`.
- La insignia de conexión de cada dispositivo indica **nube**, o **inaccesible** cuando el dispositivo o la nube de Catlink está desconectado.

## Escenas y paneles

**Disparadores** (editor de escenas → «Catlink»), cada uno puede limitarse a un dispositivo:

- **Nueva actividad Catlink**: una nueva entrada en el historial de un dispositivo (visita de un gato, limpieza, comida, bebida…). Variables: `event`, `time`, `details` (por ejemplo el nombre y el peso del gato).
- **Alerta Catlink**: un dispositivo informa de una nueva alerta. Variable: `message`.
- **Dispositivo Catlink desconectado o de vuelta**: filtro en «Sin conexión» o «De nuevo en línea». Variable: `state` (`offline` u `online`).

No se dispara nada por lo que ya existía al arrancar la integración.

**Acciones**:

- **Limpiar el arenero**: inicia o pausa la limpieza. Salida: `success`.
- **Dispensar comida**: de 1 a 10 porciones de un comedero. Salida: `portions`.
- **Actualizar los dispositivos Catlink**: lee ahora todos los dispositivos, por ejemplo antes de una condición. Salidas: `device_count`, `alert_count`.

**Widget de panel «Dispositivos Catlink»**: sin dispositivo elegido, una línea por dispositivo (estado, alerta, desconectado en rojo) y un botón de actualización. Con un dispositivo elegido en los ajustes del widget: sus valores en directo (días de arena y de desodorante, limpiezas, o nivel de agua, filtro y temperatura, o comida restante), su estado, modo, alerta y conexión, y los atajos **Limpiar** / **Pausa** o **Alimentar**.

## Ayuda

¿Una pregunta o un problema? Pregunte en el [foro de la comunidad Gladys](https://community.gladysassistant.com) o abra una issue en el [repositorio de GitHub](https://github.com/prohand/gladys-catlink/issues). Esta integración no está afiliada a Catlink.
