# Lotería Latina
Juego web con 54 cartas de figuras tradicionales de lotería, rimas e ilustraciones originales, 6 patrones, narrador del navegador y servidor LAN sin dependencias externas.

## LAN
1. Instale Node.js 18 o posterior.
2. Extraiga el ZIP y abra una terminal en la carpeta.
3. Ejecute `node server.cjs`.
4. Conecte todos los dispositivos al mismo WiFi, abra la dirección LAN indicada en la terminal. El primero se convierte en anfitrión. Si el firewall bloquea el puerto TCP 8787, permita el acceso en la red privada.
5. Mantenga el servidor abierto. La sala se guarda en `.loteria-sala.json`: si reinicia el servidor, se conservan el anfitrión, los jugadores y la ronda. Para empezar una sala nueva desde cero, borre ese archivo con el servidor detenido.

Las voces dependen del dispositivo; para funcionamiento completamente offline, seleccione una voz local instalada. El servidor de desarrollo LAN es para redes de confianza, no para Internet.

## Bolsa y premios (solo LAN)
Cada jugador aporta una cuota (por defecto Q1). La bolsa se cierra al sacar la primera carta y se reparte así (configurable en **⚙ Configurar**):
- **1er lugar (90%)**: para quien presione **¡LOTERÍA!** primero. Cuando las cartas de su patrón ya salieron, aparece un botón gigante con confeti; si dos jugadores completan a la vez, gana solo el primero que lo presione. Marcar las cartas es opcional.
- **2do lugar (7%) y 3er lugar (3%)**: se rifan durante la partida con **🎁 Rifar premio**. Cada jugador escribe un número; al revelar, se sortea el número ganador y solo gana quien acierte exacto. Si varios aciertan, se reparten quetzales enteros; lo que no se pueda dividir pasa acumulado, y si el premio no alcanza para Q1 a cada uno, lo gana quien envió su número primero.

Todos los montos son **quetzales enteros** (sin monedas de vuelto): la cuota es de Q1 en adelante, los porcentajes se redondean al quetzal más cercano y, desde 3 jugadores, el 2do y 3er lugar valen al menos Q1 (se descuenta del 1er lugar).
- **Premios extra** (chocolates, juguetes…): se agregan en ⚙ Configurar y se rifan igual.

Lo que no se entrega en una ronda pasa **acumulado** a la siguiente: el dinero se suma al mismo lugar y los premios extra se vuelven a rifar. El anfitrión ve a cuántas cartas está cada jugador de ganar y recibe un aviso (y el modo automático se pausa) cuando alguien está a 2 cartas o menos y quedan rifas pendientes.

La aplicación solo lleva la cuenta: el dinero se recoge y entrega en persona.

## Web
Versión publicada (modo individual): https://oscarleonapp.github.io/games-navidad/

Abra dist/index.html desde un servidor HTTP estático. La versión alojada sin servidor LAN funciona en modo individual. Para una APK Android será necesario integrar el servidor nativo y empaquetar los recursos web.

## Edición ilustrada
Las 54 ilustraciones originales se entregan como archivos WebP individuales en dist/art/. Cada carta tiene nombre y número independientes en HTML para garantizar su lectura. No requiere Internet para mostrar las ilustraciones.

## Paquete LAN
Para regenerar `dist/loteria-lan.zip` tras cambiar el código, ejecute desde la carpeta raíz:
`node build-zip.cjs`
