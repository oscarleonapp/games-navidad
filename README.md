# OSCARLEON Games
Incluye seis juegos: **Lotería** (54 cartas ilustradas, cartón 4×4), **Bingo** (75 bolas B-I-N-G-O, cartón 5×5 con casilla libre), **Basta** (palabras por letra), **Parchís** (por equipos de color), **¡Última!** (cartas de colores) y **21** (con fichas). El anfitrión elige el juego antes de empezar cada ronda; salas, premios, rifas, pantalla TV y el botón de "gana quien presione primero" funcionan igual en ambos.

Juego web con 54 cartas de figuras tradicionales de lotería, rimas e ilustraciones originales, 6 patrones, narrador del navegador y servidor LAN sin dependencias externas.

## Jugar con otros (sala con PIN, sin servidor)
1. Abra https://oscarleonapp.github.io/games-navidad/ en la computadora del anfitrión (Chrome o Edge recomendado).
2. Pulse **👥 Jugar con otros** → **Crear sala**. Aparecen un **PIN de 6 dígitos** y un **código QR**.
3. Cada jugador escanea el QR con su celular, o abre la página y escribe el PIN. Cada quien usa su propio internet (WiFi o datos).
En la laptop, pulse **🎛 MODO ANFITRIÓN**: un panel con el cantor (sacar, automático), la sala con PIN y QR, la tabla de jugadores (a cuántas cartas o bolas está cada uno de ganar, marcadas, premios y lo ganado), el juego y el patrón, la bolsa, los premios con su botón **Rifar**, la pantalla TV y nueva ronda. En modo anfitrión, el anfitrión **no juega** (no tiene cartón ni paga cuota). Si quiere jugar también, marque **«El anfitrión también juega»**; la laptop recuerda la elección y se aplica al empezar cada ronda.

Antes de empezar la ronda, el anfitrión puede pulsar **🗳 Que voten**: cada jugador elige Lotería o Bingo en su celular, el conteo se ve en vivo (también en la TV), la votación dura **1 minuto** (o se cierra antes si votaron todos), gana el juego con más votos (un empate se sortea; si nadie vota, sigue el juego actual) y la ronda empieza sola en modo automático 5 segundos después.

**Pausar y finalizar.** En el panel, **⏸ Pausar juego** detiene cartas, rifas y el botón para cantar y muestra el aviso (con un mensaje opcional) en todos los celulares y la TV; **▶ Reanudar** sigue donde quedó. **🏁 Finalizar juego** muestra a todos el resumen de la noche (ganadores, premios y lo ganado por cada uno); lo que no se entregó se guarda en la laptop como **acumulado** y se suma a la siguiente sala que se cree.

4. Pulse **📺** para la pantalla de la TV. Lo más fácil: abra la dirección que muestra (`tv.html?sala=PIN`) en el **navegador de la TV** o en otra computadora conectada a la TV; se une a la sala como espectador. Desde Chrome o Edge en una computadora también puede enviarla por **Chromecast** (Android y iPhone no permiten enviar páginas al Chromecast; en Android use *Transmitir pantalla*). La TV muestra el PIN y el QR para que otros entren.

La partida corre en la pestaña del anfitrión: manténgala abierta y la computadora sin suspender. Si se recarga, la sala se recupera con el mismo PIN y los jugadores se reconectan solos. La conexión entre dispositivos es directa (WebRTC); el servicio gratuito de PeerJS solo se usa para presentarlos. Con datos móviles, algunas operadoras bloquean conexiones directas: si un celular no logra entrar, que se conecte al WiFi.

La página se puede **instalar como app** (PWA) desde el menú del navegador.

## Clave de la familia
Para que nadie ajeno pueda entrar ni cortar un juego, el juego pide una **clave**.

- **La clave no se publica.** En la versión publicada se guarda como secreto de GitHub Actions; al publicar solo se incluye una huella (PBKDF2 con sal) para la pantalla «Escriba la clave».
- **La sala exige la clave.** La laptop del anfitrión le pide a cada celular o TV que demuestre que conoce la clave (desafío con HMAC); la clave nunca viaja por la red. Aunque alguien lea el código de la página, no puede entrar a una sala sin la clave.
- Use una clave de **al menos 10 caracteres** y difícil de adivinar.

**Configurar o cambiar la clave de la versión publicada** (pide la clave sin mostrarla en pantalla):
```bash
gh secret set GAME_KEY --repo oscarleonapp/games-navidad
gh workflow run "Deploy GitHub Pages" --repo oscarleonapp/games-navidad
```
**Servidor LAN:** copie `.env.example` a `.env` y escriba la clave en `GAME_KEY=`. El archivo `.env` nunca se sube a GitHub.

Sin clave configurada, el juego queda abierto.

## LAN sin internet (avanzado)
Si no hay internet, use el servidor propio en una computadora:
1. Instale Node.js 18 o posterior.
2. Extraiga el ZIP y abra una terminal en la carpeta.
3. Ejecute `node server.cjs`.
4. Conecte todos los dispositivos al mismo WiFi, abra la dirección LAN indicada en la terminal. El primero se convierte en anfitrión. Si el firewall bloquea el puerto TCP 8787, permita el acceso en la red privada.
5. Mantenga el servidor abierto. La sala se guarda en `.loteria-sala.json`: si reinicia el servidor, se conservan el anfitrión, los jugadores y la ronda. Para empezar una sala nueva desde cero, borre ese archivo con el servidor detenido.

Las voces dependen del dispositivo; para funcionamiento completamente offline, seleccione una voz local instalada. El servidor de desarrollo LAN es para redes de confianza, no para Internet.

## Basta
El anfitrión saca una **letra** y cada jugador escribe en su celular una palabra que empiece con esa letra para cada categoría (por defecto: Nombre, Apellido, Ciudad o país, Animal, Fruta o comida, Color, Cosa; se editan en el panel antes de empezar, junto con el número de letras y el tiempo por letra). El primero que llena todo presiona **¡BASTA!** y los demás tienen **5 segundos**; si nadie lo presiona, se cierra al acabar el tiempo. Luego todos ven las respuestas y **marcan las que no valen**: si más de la mitad marca una, vale 0. Puntaje: **100** respuesta única, **50** repetida, **0** vacía o inválida. Al terminar las letras, quien suma más puntos gana el 1er lugar de la bolsa; 2do y 3er lugar se rifan como en los otros juegos.

## Parchís
Al pulsar **Empezar partida**, los jugadores se reparten al azar en equipos de color (2 a 4 equipos). En cada turno le toca a un miembro del equipo, rotando: toca **🎲 Tirar dado** y luego la ficha resaltada. Reglas clásicas simplificadas: se sale de casa con 5; comer una ficha da +20 y llegar a la meta +10; un 6 repite tiro y tres 6 seguidos regresan la última ficha movida a casa; las casillas marcadas son seguras; la meta necesita el número exacto. Cada turno dura 45 s; si nadie juega, la laptop juega ese turno. El primer equipo con las 4 fichas en la meta gana el 1er lugar de la bolsa (se reparte entre sus miembros).

## ¡Última!
Juego de cartas propio con la mecánica tradicional de soltar cartas (como el Ocho Loco). Cada jugador recibe 7 cartas de 4 colores (números 0-9, **Salta**, **Reversa**, **+2**) y comodines (**cambia color** y **+4**). En su turno se juega una carta del mismo color o número; si no tiene, roba una y puede jugarla o pasar. Quien queda con una carta debe tocar **¡ÚLTIMA!**; si otro lo **atrapa** antes, roba 2. Gana quien se queda sin cartas (1er lugar de la bolsa). Con más de 10 jugadores se usan dos mazos. Turnos de 45 s.

## 21 (con fichas)
Cada jugador **compra fichas** (Q1 = 1 ficha, entregando el efectivo al anfitrión) y apuesta en cada mano entre el mínimo y el máximo (Q1–Q5 por defecto, configurable). La laptop es la banca: reparte, la banca pide hasta 17 y paga 1 a 1; **blackjack** paga 3 a 2 (redondeado hacia abajo); se puede **doblar** con las dos primeras cartas. Al terminar, la tabla de **Liquidación** del panel dice quién cobra y quién paga en efectivo. El 21 no usa la bolsa de premios.

## Modo Bebedor 🍺
El anfitrión lo activa en el panel y **cada jugador decide en su celular si se anota**; nadie está obligado y siempre puede decir «Paso» (agua o refresco también cuentan). Antes de cada ronda todos votan (30 s) quién toma:
- **Toma al que le sale**: la carta o número en su cartón; en Basta, quien deja categorías vacías; en Parchís, el equipo al que le comen una ficha.
- **Toman a los que no les sale**: cada 5 cartas, quienes no marcaron ninguna; en Basta, el de menos puntos en la letra; en Parchís, quien saca 1.
- **Toman el ganador y el último**: al final de la ronda (en Basta, el mejor y el peor de cada letra).
A quien le toca le aparece «¡Salud!» en su celular; en la TV y en los demás celulares se ve quién toma.

## Bolsa y premios (en sala)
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
