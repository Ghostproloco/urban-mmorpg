// "What's new": newest first. Add an entry at the TOP for every visible update (bump the id: the game shows the news
// window once to every player who has not seen that id yet, and the phone shows a NEW badge until they open it).
export interface NewsEntry { id: string; date: string; title: string; items: string[] }

export const NEWS: NewsEntry[] = [
  { id: "2026-12-25-nico", date: "25 Dec 2026", title: "Nueva misión: Nico, el del barrio", items: [
    "Si acabas de llegar, busca a Nico en Central Plaza: te guía por tu primer trabajo, tu primera arma, una pelea y la base. Una flecha te lleva a cada sitio.",
    "Con cuenta registrada ganas $500 en total y la medalla «Del barrio». Puedes saltarla cuando quieras.",
    "Ciudad renovada: aceras, césped, playa e interiores nuevos, y la noche vuelve a oscurecer.",
  ] },
  { id: "2026-12-10-homeparty", date: "10 Dec 2026", title: "Fiestas en casa", items: [
    "En Móvil > Vivienda pulsa «Montar una fiesta en casa»: durante 15 minutos tu casa tiene luces y música, y toda la ciudad está invitada.",
    "Para ir a una fiesta: Móvil > Vivienda > Fiestas > Ir. Si bailas allí ganas XP.",
    "Nueva medalla: Anfitrión (3 invitados a la vez en tu fiesta).",
  ] },
  { id: "2026-12-10-marketitems", date: "10 Dec 2026", title: "Vende peces y comida en el mercado", items: [
    "En Móvil > Mercado ahora puedes vender peces, comida, bebidas, botiquines y comida de mascota a otros jugadores, al precio que tú pongas.",
    "Elige cuántos vendes. Si no estás conectado cuando alguien compra, cobras al volver.",
  ] },
  { id: "2026-12-10-skate", date: "10 Dec 2026", title: "Trucos y colores sobre ruedas", items: [
    "Montado en el Skatepark, pulsa E para hacer trucos: ollie, kickflip y 360. Encadénalos para multiplicar los puntos; un combo de 3 o más da dinero.",
    "Pinta tu bici o monopatín de 8 colores en Wheels & Boards ($150). Míralo en Móvil > Bici y monopatín.",
    "Nueva medalla: Skater (combo de 300 puntos).",
  ] },
  { id: "2026-12-10-petcare", date: "10 Dec 2026", title: "Cuida a tu mascota", items: [
    "Nueva app Mascota en el móvil: dale de comer y pídele trucos (sentado, salta, da una vuelta). Todos lo ven.",
    "Con comida (Pet Corner, $25) está contenta 12 horas y, mientras paseáis, encuentra monedas cada pocos minutos.",
  ] },
  { id: "2026-12-10-weekly", date: "10 Dec 2026", title: "Récords de la semana", items: [
    "Nuevo cartel en Central Plaza (y en Móvil > Récords de la semana): quién pesca más, abre más cofres, rescata más bañistas y gana más carreras esta semana.",
    "Cada lunes los tres primeros de cada récord ganan $3000, $1500 y $750. Si no estás conectado, lo cobras al entrar.",
  ] },
  { id: "2026-12-10-medals", date: "10 Dec 2026", title: "Logros y títulos", items: [
    "Nueva app Logros en el móvil: gana medallas pescando, buscando tesoros, rescatando bañistas, bailando, pinchando y corriendo.",
    "Cada medalla es un título: elige uno en Móvil > Logros y todos lo verán en dorado bajo tu nombre.",
  ] },
  { id: "2026-12-10-tourney", date: "10 Dec 2026", title: "Torneo de pesca", items: [
    "De vez en cuando empieza un torneo de pesca de 10 minutos. Gana quien saque el pez más caro.",
    "Premios: $1500, $800 y $400 para los tres primeros. Arriba verás quién va ganando.",
  ] },
  { id: "2026-12-10-wheelrace", date: "10 Dec 2026", title: "Carreras de bici y monopatín", items: [
    "Cada rato se abre una carrera sobre ruedas en el Skatepark. Entra en el círculo rosa montado en tu bici o monopatín.",
    "Pasa por los controles azules y vuelve a la salida. El primero se lleva el bote.",
    "Si corres solo es contrarreloj: intenta batir el récord de la ciudad.",
  ] },
  { id: "2026-12-10-events", date: "10 Dec 2026", title: "Eventos sorpresa", items: [
    "Cada pocos minutos pasa algo en la ciudad, y te avisamos en el chat. Lo encuentras en Móvil > Mapa > EVENTO.",
    "Cofre dorado: el primero que lo pise se lleva entre $1000 y $2500.",
    "Camión de helados: helado gratis para todos (recupera vida).",
    "Concierto en la plaza: baila cerca del escenario y te darán propinas.",
  ] },
  { id: "2026-12-10-weather", date: "10 Dec 2026", title: "Tormentas y niebla", items: [
    "Ahora hay tormentas con rayos y truenos, días de niebla y charcos en las calles cuando llueve.",
    "Con lluvia los peces raros pican mucho más, y con tormenta todavía más. ¡Al muelle!",
    "Cuando llueve casi nadie va a la playa.",
  ] },
  { id: "2026-12-10-ride", date: "10 Dec 2026", title: "Monopatín y bici", items: [
    "Nuevo puesto Wheels & Boards en el Skatepark: monopatín y bici.",
    "Úsalos desde la mochila para montarte: vas mucho más rápido que corriendo. Vuelve a usarlo para bajarte.",
    "Dentro de los edificios y en el agua se va a pie.",
  ] },
  { id: "2026-12-10-treasure", date: "10 Dec 2026", title: "Tesoros escondidos", items: [
    "Hay 20 cofres escondidos por toda la ciudad, junto a árboles, cajas y contenedores. Busca un destello dorado.",
    "Pasa por encima para abrirlo: +$150, y un bonus cada 5 que encuentres.",
    "Encuentra los 20 y ganas $5000 y la medalla de Explorador en tu perfil.",
  ] },
  { id: "2026-12-10-selfie", date: "10 Dec 2026", title: "Selfies", items: [
    "Nueva app Selfie en el móvil (o tecla P): sonríe, flash y foto con el marco de Urban City, tu nombre, el sitio y la fecha.",
    "Pulsa Guardar para guardarla en tus fotos o mandarla por WhatsApp.",
  ] },
  { id: "2026-12-10-pets", date: "10 Dec 2026", title: "Mascotas", items: [
    "Nuevo puesto Pet Corner en Sunset Park: perro canela, husky, gato naranja y gato negro.",
    "Úsala desde la mochila y te seguirá por toda la ciudad; cuando te paras, se sienta. Úsala otra vez para dejarla en casa.",
    "Los demás jugadores ven tu mascota, y vuelve contigo la próxima vez que entres.",
  ] },
  { id: "2026-12-10-party", date: "10 Dec 2026", title: "Fiesta en el Neon Club", items: [
    "¡A bailar! Abre los emotes (o pulsa B) y elige Saltar, Paso lateral, Giro o Groove. Todos bailan al mismo ritmo, así que podéis hacer coreografías juntos.",
    "Dentro del Neon Club suena música y hay luces de colores. De noche se llena de gente bailando.",
    "Ponte en la cabina del DJ y pulsa E para soltar el ritmo: confeti, destellos y luces a tope para todos.",
  ] },
  { id: "2026-12-10-fishing", date: "10 Dec 2026", title: "¡A pescar!", items: [
    "Ponte en la orilla de la playa o en el muelle mirando al agua y pulsa E para lanzar la caña.",
    "Cuando el corcho se hunda y salga «¡PICA!», pulsa E rápido. Si te adelantas o tardas, el pez se escapa.",
    "Hay 12 capturas: sardinas, pulpos, mantarrayas (solo de noche), peces globo (solo de día)… y un Leviatán dorado legendario que se anuncia a toda la ciudad.",
    "Vende el pescado en el Fish Market (zona del puerto) y completa tu álbum de pesca.",
  ] },
  { id: "2026-12-10-doors", date: "10 Dec 2026", title: "Puertas automáticas", items: [
    "Ya no hace falta pulsar E para entrar o salir: camina hacia la puerta (tiendas, casas, escaleras…) y pasas solo.",
    "Si pasas de lado por delante de un edificio no entras; solo al ir hacia la puerta.",
  ] },
  { id: "2026-12-10-lifeguard", date: "10 Dec 2026", title: "Nuevo trabajo: socorrista", items: [
    "Ve a la torre de socorrista de la playa y pulsa E para empezar un turno (solo de día, mientras la playa está abierta).",
    "Cuando un bañista grite «¡Socorro!», nada hasta él, cógelo y tráelo nadando a la arena: cobras por cada rescate.",
    "Si tardas demasiado, vuelve solo a la orilla y no cobras. Pulsa E en la torre para terminar el turno.",
  ] },
  { id: "2026-12-10-walkers", date: "10 Dec 2026", title: "Vecinos por la ciudad", items: [
    "Ahora hay vecinos paseando por las aceras y la plaza: de día hay mucha gente y de noche quedan pocos.",
    "Se sientan en los bancos, toman el sol en la playa por el día y de noche se van de fiesta a Nightlife.",
    "Son pacíficos: no se les puede atacar ni robar.",
  ] },
  { id: "2026-12-10-night", date: "10 Dec 2026", title: "La ciudad de noche", items: [
    "Al anochecer las ventanas se van encendiendo poco a poco; de madrugada algunos vecinos se van a dormir y apagan la luz, y de vez en cuando alguien la enciende o la apaga.",
    "Limpieza de playa: parte de la basura del trabajo de recogida aparece ahora en la arena.",
  ] },
  { id: "2026-12-10-anims", date: "10 Dec 2026", title: "Animaciones con más vida", items: [
    "Al caer se levanta una nube de polvo y, mientras estás noqueado, te dan vueltas estrellitas sobre la cabeza.",
    "Al revivir te levantas de un salto y, al correr, vas dejando polvo en el suelo.",
  ] },
  { id: "2026-12-10-stairs", date: "10 Dec 2026", title: "Escaleras: primera planta", items: [
    "Los Apartamentos, la Tienda de ropa, el Restaurante, el Banco, el Hospital y el Neon Club tienen escaleras: ponte encima y pulsa E para subir a la primera planta.",
    "Arriba hay dormitorios, más ropa, una terraza, oficinas, habitaciones de hospital y una zona VIP. Para bajar, pulsa E junto a la barandilla.",
  ] },
  { id: "2026-12-10-playstore", date: "10 Dec 2026", title: "Tu cuenta, tus datos", items: [
    "Ya puedes borrar tu cuenta y todos tus datos desde el teléfono: Cuenta → Borrar mi cuenta (te pedirá tu nombre para confirmar).",
    "Nueva política de privacidad (en Acerca de): no hay anuncios, no se venden datos y no hay compras con dinero real.",
  ] },
  { id: "2026-12-10-powers", date: "10 Dec 2026", title: "Poderes de admin y protección al revivir", items: [
    "Al levantarte tras caer tienes 3 segundos de protección (una burbuja brillante): nadie puede hacerte daño.",
    "Los admins tienen poderes nuevos con efectos: fuegos artificiales, confeti, rayo del cielo, curación con brillo y teletransporte con humo y destellos.",
  ] },
  { id: "2026-12-10-death", date: "10 Dec 2026", title: "Reapareces donde caes", items: [
    "Cuando te noquean ya no vas al hospital: te levantas en el mismo sitio donde caíste.",
    "Nuevo sonido al caer: un quejido y una melodía retro descendente (se oye también cuando cae alguien cerca).",
  ] },
  { id: "2026-12-10-blend", date: "10 Dec 2026", title: "Mar y aceras más bonitos", items: [
    "El mar ya no tiene franjas: es del mismo color en toda la orilla y se oscurece poco a poco mar adentro.",
    "Las baldosas sueltas de las aceras se funden con las de alrededor y las alcantarillas ya no llevan un cuadro de fondo.",
  ] },
  { id: "2026-12-10-jail", date: "10 Dec 2026", title: "La cárcel", items: [
    "Los admins ya no echan del juego: quien se porte mal va a la CÁRCEL, una celda cerrada sin puertas, durante el tiempo que decida el admin.",
    "Arriba verás el tiempo que te queda y el motivo. Al terminar sales solo a la ciudad.",
  ] },
  { id: "2026-12-10-nopolice", date: "10 Dec 2026", title: "Sin policía por ahora", items: [
    "La policía y las estrellas de búsqueda están desactivadas de momento: los atracos siguen pagando, pero nadie viene a por ti.",
  ] },
  { id: "2026-12-10-arrest", date: "10 Dec 2026", title: "Roba coches, entrégate a la policía y véndelos", items: [
    "Hay coches aparcados por toda la ciudad: acércate y pulsa E para robarlos (sube 1 estrella). Es tu coche activo mientras lo uses.",
    "Llévalo al Scrapyard y aparca para venderlo (12 % de su precio, menos si está dañado).",
    "Con 1–3 estrellas y un agente cerca puedes entregarte (toca el cartel WANTED o escribe /entregarse): pagas una multa, se borra tu historial y esperas unos segundos en la comisaría.",
  ] },
  { id: "2026-12-09-beach", date: "9 Dec 2026", title: "Playa, calles y parque renovados", items: [
    "La playa ya no está vacía: sombrillas, tumbonas, toallas, tablas de surf, red de vóley, caseta de socorrista, bar tiki, puestos, castillos de arena, mantas de pícnic y palmeras variadas. En el mar hay veleros, kayak, moto de agua y boyas.",
    "Las calles son menos repetitivas: aceras con distinto adoquinado, alcantarillas y desagües, hidrantes, cabinas, kioscos, buzones, bancos, jardineras y máquinas expendedoras repartidos al azar.",
    "El Sunset Park tiene parque infantil, balancín, mesa de pícnic, barbacoa, canasta y un pozo.",
  ] },
  { id: "2026-12-09-garages", date: "9 Dec 2026", title: "Aparcamientos con arte nuevo", items: [
    "Los edificios de aparcamiento de los barrios tienen una fachada nueva de varias plantas con el cartel P.",
  ] },
  { id: "2026-12-09-robbery", date: "9 Dec 2026", title: "Atraca las cajas de las tiendas y más contratos", items: [
    "Con un arma en la mano, entra en una tienda, acércate a la caja y pulsa E para atracarla: dinero rápido, 2 estrellas y la policía entra por la puerta. Cada caja tarda 4 minutos en llenarse otra vez.",
    "Dos contratos diarios nuevos: «Street hustle» (atraca 3 veces) y «Big score» (atraco al City Bank, 600 $).",
    "Con 4 o 5 estrellas llegan agentes blindados con el doble de vida.",
  ] },
  { id: "2026-12-08-safes", date: "8 Dec 2026", title: "Cajas fuertes nuevas y más detalles de escondites", items: [
    "Las cajas fuertes del banco y de las bases tienen arte nuevo (cerrada, abierta y echando humo), además de sacos de arena, la mesa de mapas y palmeras.",
  ] },
  { id: "2026-12-08-services-in", date: "8 Dec 2026", title: "Hospital, gimnasio, club y más por dentro", items: [
    "Camas de hospital, desfibrilador, cintas de correr, bancos de pesas, mancuernas, cabina de DJ, barra del club, escenario, sofá, bola de discoteca, taquillas, vitrina de trofeos y estantería de biblioteca tienen arte nuevo.",
  ] },
  { id: "2026-12-08-shops-in", date: "8 Dec 2026", title: "Tiendas y banco por dentro: mostradores nuevos", items: [
    "Mostrador del banco, recepción, cajas registradoras, percheros, maniquíes, vitrina, estanterías, cajas y la puerta de la cámara acorazada tienen arte nuevo.",
  ] },
  { id: "2026-12-08-homes", date: "8 Dec 2026", title: "Casas por dentro: muebles nuevos", items: [
    "Sofás, sillones, camas, armarios, cocina, nevera, baño, bañera, ducha, plantas, alfombras, cuadros y cortinas de las casas tienen arte nuevo.",
  ] },
  { id: "2026-12-08-props", date: "8 Dec 2026", title: "Calles más vivas: farolas, árboles, bancos y fuentes nuevos", items: [
    "Farolas, bancos, papeleras, contenedores, máquinas expendedoras, puestos de mercado, árboles, arbustos, jardineras, vallas, setos, grafitis, la fuente y la estatua tienen arte nuevo.",
  ] },
  { id: "2026-12-08-towers", date: "8 Dec 2026", title: "Apartamentos, almacén y torre de oficinas con arte nuevo", items: [
    "Los bloques de apartamentos de ladrillo con escaleras de incendios y balcones, el Depot (almacén industrial) y la torre de oficinas con cristalera ya tienen su propia fachada.",
  ] },
  { id: "2026-12-08-houses", date: "8 Dec 2026", title: "Casas nuevas: ladrillo, madera, moderna y piedra", items: [
    "Las casas de los barrios residenciales tienen 4 estilos nuevos con jardín, ventanas encendidas y puerta en su sitio: casa de ladrillo, de madera con porche, moderna con garaje y cabaña de piedra.",
  ] },
  { id: "2026-12-08-fronts", date: "8 Dec 2026", title: "Tiendas y edificios con fachadas nuevas", items: [
    "Las tiendas de ropa, cafetería, restaurante, sombreros, armas y coches, el banco, la comisaría y el hospital estrenan fachada con escaparates, toldos, farolas y carteles.",
    "Las puertas están donde se ven en la fachada. El mapa guardado se renueva: la copia anterior queda de seguridad en el servidor.",
  ] },
  { id: "2026-12-07-crime", date: "7 Dec 2026", title: "Atracos: ciudadanos y el banco", items: [
    "La ciudad tiene ciudadanos paseando por las calles. Con un arma en la mano (no puños), acércate y pulsa E / USAR para atracarlos: te dan dinero una sola vez, salen corriendo y sube 1 estrella de búsqueda. Si los matas, 2 estrellas y sin recompensa.",
    "Atraco al banco: entra en el City Bank con un arma, acércate a una caja fuerte y pulsa E. Aguanta 45 s dentro mientras la policía irrumpe por la puerta (3 estrellas al empezar). Si sigues vivo y dentro, cobras $2.500-$4.000. Solo uno a la vez y el banco queda vacío 6 min.",
  ] },
  { id: "2026-12-07-outfits", date: "7 Dec 2026", title: "34 trajes nuevos en la tienda de ropa", items: [
    "34 trajes nuevos: policía, mensajero, camarero, turista, estudiante, abuela, corredor, millonario, pandillas (roja, azul, verde, morada y amarilla), barista, cartero, mecánico, pescador, ejecutiva, matón, DJ, boxeador, músico, atleta, jardinero, paramédico, piloto, marinero, profesor, científico, artista, sicario, juez, monje y contrabandista.",
    "Combínalos con cualquiera de las 47 cabezas en la tienda de ropa.",
  ] },
  { id: "2026-12-06-looks", date: "6 Dec 2026", title: "30 cabezas y 9 trajes nuevos", items: [
    "30 cabezas nuevas (peinados, barbas, trenzas, crestas...) y 9 trajes nuevos (oficinista, guardia, cocinero, obrero, skater, enfermera, bombero, médico, vendedor) en la tienda de ropa.",
    "Los vendedores de las tiendas ya tienen su propia cara y uniforme.",
    "Suelos renovados: hierba, tierra, agua, aceras, adoquines, plazas y asfalto con más detalle.",
  ] },
  { id: "2026-12-06-nocturna2", date: "6 Dec 2026", title: "NOCTURNA: francotirador tumbado, silenciador visible y más efectos", items: [
    "Tumbado (botón F) el cuerpo y la cabeza quedan detrás del rifle, que apunta a la altura de la cabeza. Ahora dispara en AUTOMÁTICO (mantén pulsado), con menos daño por bala, más alcance y balas que perforan.",
    "El silenciador (botón R) se ve: se enrosca en la boca del cañón con animación, sonido y humo, y se queda puesto.",
    "El rifle respira en tu mano con su animación viva (venas rojas, ojo, murciélagos) al estar quieto y al andar.",
    "Más efectos: murciélagos que salen del rifle, anillos de sangre, humo carmesí, destello al disparar y vignette roja con Mordisco de sangre.",
  ] },
  { id: "2026-12-06-nocturna", date: "6 Dec 2026", title: "NOCTURNA: el rifle vampiro (edición limitada)", items: [
    "Nuevo rifle francotirador limitado en la Armería: NOCTURNA, 75 copias numeradas, $2.000.000. Está vivo: el ojo late, hay chispas rojas y niebla de sangre al andar.",
    "4 botones: Q Colmillos (cambia a las 2 pistolas gemelas), R Silenciador, F Francotirador (te tiras al suelo, miras por la mira, más daño y las balas perforan) y G Mordisco de sangre (la bala te cura la mitad del daño).",
    "La tarjeta de la tienda tiene animación y el arma tiene sonidos propios.",
  ] },
  { id: "2026-12-06-trade", date: "6 Dec 2026", title: "Tutorial e intercambio de espadas", items: [
    "Nuevo tutorial de primeros pasos (tarjeta bajo el botón CIUDAD). Al completarlo con una cuenta registrada cobras $150.",
    "Intercambio entre jugadores: abre la ficha de alguien cercano y pulsa «Intercambiar espada». Solo se pueden intercambiar espadas, por dinero y/o por otra espada; las ediciones limitadas conservan su número de serie.",
  ] },
  { id: "2026-12-06-shops", date: "6 Dec 2026", title: "Tiendas con vendedores en su sitio", items: [
    "Los vendedores ya están detrás de su mostrador, barra o recepción, mirando al cliente.",
    "Tiendas con decoración propia: la Armería de las pistolas (Gun Shop) con mostrador, vitrinas y munición; el concesionario con mesas de venta y sofás; y PK Rewards con trofeos y estatuas.",
  ] },
  { id: "2026-12-06-city2", date: "6 Dec 2026", title: "Ciudad nueva y vitrinas de la Armería", items: [
    "Mapa rediseñado: manzanas más llenas (comercios, fábrica, parque con lago, plaza de mercado, puerto con pescadería) y calles con árboles.",
    "La Armería tiene vitrinas con todas las armas a la venta: toca una (o ponte al lado y pulsa USAR) y se abre su ficha para comprarla.",
    "Por ahora hay una sola base de banda: la Base Industrial.",
    "Aviso: el mapa anterior se guardó como copia de seguridad y se reinician los puntos de la ciudad.",
    "El GPS del móvil ya no repite nombres (Casa, Apartamentos...) y te guía a la más cercana.",
  ] },
  { id: "2026-12-06-rc", date: "6 Dec 2026", title: "REMOTE CONTROL para admins", items: [
    "Nueva ventana de control para el personal: ADMIN > Remote Control.",
    "Lista de jugadores en vivo con su ficha (nivel, vida, dinero, zona, arma, partidas), avisos privados, teletransportar, silenciar, congelar, expulsar y banear.",
    "Consola con entradas, salidas, comandos de admin, chat y mensajes entre admins; lista de baneados.",
  ] },
  { id: "2026-12-05-tempest3", date: "5 Dec 2026", title: "TEMPESTAD: poses que se mueven", items: [
    "La TEMPESTAD ahora se inclina como la espada: parada la llevas al pecho respirando, andando va más baja y corriendo la llevas cruzada con el cañón arriba y balanceándose.",
    "Al disparar vuelve a apuntar recta.",
  ] },
  { id: "2026-12-05-tempest2", date: "5 Dec 2026", title: "TEMPESTAD más grande y con pose", items: [
    "La TEMPESTAD se ve más grande en la mano.",
    "Animación al sacarla (sube a las manos con un giro) y poses de parado (respira), andando (baja un poco) y corriendo (pegada al cuerpo y rebotando). ECLIPSE también se desenvaina con la misma animación.",
  ] },
  { id: "2026-12-05-eclipse4", date: "5 Dec 2026", title: "ECLIPSE a dos manos", items: [
    "ECLIPSE se agarra con las dos manos de verdad: el otro brazo llega a la empuñadura.",
    "Poses nuevas: parado, guardia con la hoja en alto; andando, la espada baja hacia delante; corriendo, la hoja va echada hacia atrás.",
  ] },
  { id: "2026-12-05-eclipse3", date: "5 Dec 2026", title: "ECLIPSE: maldición, Círculo y show; TEMPESTAD: Tormenta", items: [
    "ECLIPSE ahora pega 10 pero mucho más rápido, y se agarra con las dos manos.",
    "Los golpes de ECLIPSE dejan MALDITOS a jugadores y NPC: llamas moradas encima y caminan flojos (más lentos) durante 2,5 s.",
    "Nuevo botón CÍRCULO MALDITO (G): un círculo de runas en el suelo que maldice, ralentiza y te roba vida.",
    "El botón ECLIPSE (F) ahora es un show: tiras la espada girando, se clava en el suelo y estalla el eclipse.",
    "TEMPESTAD tiene un tercer botón: TORMENTA (F), una lluvia de rayos sobre la zona de delante.",
  ] },
  { id: "2026-12-05-eclipse2", date: "5 Dec 2026", title: "ECLIPSE más bestia y robo de vida", items: [
    "ECLIPSE es más grande, se sujeta en alto y ahora es automática: mantén el botón de ataque.",
    "Maldición: cada golpe de ECLIPSE (a jugadores y NPC) lanza llamas y cintas moradas sobre la víctima y te roba vida. La TEMPESTAD también roba vida, con efecto azul.",
    "CORTE LUNAR cambia: pulsa el botón y tienes 3 dashes en 6 s. Cada vez que ATACAS te lanzas hacia donde mires.",
  ] },
  { id: "2026-12-05-eclipse", date: "5 Dec 2026", title: "ECLIPSE, botones nuevos y vida 50", items: [
    "Nueva espada limitada en la Armería: ECLIPSE. Solo 100 copias numeradas, por $1.000.000. Su ataque normal lanza una media luna gigante y suena brutal.",
    "ECLIPSE tiene 3 botones: CORTE LUNAR (Q, te lanzas cortando a todos), MEDIA LUNA (R, onda que atraviesa) y ECLIPSE (F, giras con la espada y estalla un eclipse a tu alrededor).",
    "La TEMPESTAD ahora tiene 2 botones: SOBRECARGA (Q) y RIEL (R), un rayo larguísimo que atraviesa a todos.",
    "Botones de habilidad nuevos: redondos y con el efecto de cada poder dentro.",
    "La vida máxima baja de 100 a 50 y el daño de armas, bichos y coches se ha ajustado a la mitad: los combates duran lo mismo.",
  ] },
  { id: "2026-12-04-breach-and-burn", date: "4 Dec 2026", title: "Asalta, flanquea y quema", items: [
    "Las cinco bases tienen paredes, dos accesos de asalto y una puerta interior antes de la caja fuerte. Rompe las puertas de 60 HP con tus armas; se reconstruyen tras 45 segundos cuando el paso está libre. Si la base es de tu pandilla, USAR abre sus puertas durante 5 segundos.",
    "Los lanzagranadas trazan una parábola sobre las paredes bajas, las puertas y la cobertura. La explosión sigue respetando paredes: la granada debe caer del otro lado para alcanzar a quienes se esconden allí. Los muros exteriores y las zonas seguras siguen bloqueando el tiro.",
    "BRASA F-40: más alcance, combustible y cadencia, con quemadura de 3 segundos sobre jugadores y NPC de combate. Las quemaduras se renuevan sin acumularse y se apagan en el agua o en zona segura.",
    "Lanzallamas, lanzagranadas, fusiles y escopetas seleccionados se ven más grandes, con manos y boca de fuego alineadas. Las cajas fuertes muestran su deterioro al perder vida.",
  ] },
  { id: "2026-12-04-tempest", date: "4 Dec 2026", title: "TEMPESTAD: arma limitada con habilidad", items: [
    "Nueva arma de edición limitada en la Armería: la TEMPESTAD, carabina de riel eléctrica. Solo 250 copias numeradas, por $1.500.000.",
    "Botón de habilidad SOBRECARGA (tecla Q): 3 s de ráfagas rápidas que perforan y saltan en cadena, munición gratis, tormenta de rayos y onda de choque final. Recarga 20 s.",
    "Efectos nuevos de rayos, aura eléctrica y sonidos propios.",
    "Las armas se compran en una cuadrícula: toca la que quieras y te sale su tarjeta para comprarla.",
    "Ahora puedes llevar un arma colgada a la espalda: la que no tienes en la mano en tus dos ranuras rápidas.",
  ] },
  { id: "2026-12-06-staff-halls-lang", date: "6 Dec 2026", title: "Casa de Eventos, Admin y más idiomas", items: [
    "Idiomas: español, inglés, portugués y francés. Cámbialo en Menú > Configuración > Idioma.",
    "Nueva CASA DE EVENTOS cerca de la plaza: los admins organizan concursos y reparten premios. También hay una CASA DE ADMINS (solo staff).",
    "En los perfiles, los admins llevan ADMIN en rojo y el título MANAGER en dorado.",
    "Botones táctiles: tamaño, transparencia y modo zurdo en Configuración. Ya no sale el aviso de salir del coche ni el texto de la carrera en pantalla.",
    "Las armas rápidas (puños, cuchillo, subfusiles) solo te frenan un poco al atacar; las pesadas te plantan del todo.",
  ] },
  { id: "2026-12-04-safehouse-bases", date: "4 Dec 2026", title: "Bases: conquista la caja fuerte", items: [
    "Cinco bases en Industrial, Eastside, Skatepark, Nightlife y Harbor Front. Busca sus entradas en el GPS del móvil; Eastside usa la entrada de Gang HQ.",
    "Entra con tu pandilla y ataca la caja fuerte con espada o disparos: tiene 50 HP y cada ataque que impacta quita 1. El último golpe conquista la base para tu pandilla y restaura la caja a 50 HP para defenderla.",
    "El fuego aliado no daña la caja. Se conservan los dueños anteriores, las horas de control y las rentas de los distritos. La vida y el dueño se guardan al salir.",
  ] },
  { id: "2026-12-05-combat-zone", date: "5 Dec 2026", title: "Combat Zone and swimming", items: [
    "The street fighters (thugs, enforcers, bosses) no longer roam the city. They live in the new COMBAT ZONE, a walled wasteland at the far east of the map. The gate is on the Industrial Zone road (press the hand button at 'Enter the Combat Zone'); just inside there is a safe rest area.",
    "You can SWIM now: walk into the sea. You move slower, you cannot fight from the water, and cars and fighters stay out of it. Handy for escaping the police.",
    "VOICES in the city (in Spanish): the police dispatcher on the radio when your wanted level rises or the search ends, officers shouting \"¡Alto! ¡Policía!\" when they reach you, and the city announcer for street races and gang raids.",
  ] },
  { id: "2026-12-04-skills", date: "4 Dec 2026", title: "Levels and skills, planted shooters, sharper guns", items: [
    "NEW: level and skills (phone > Nivel). Earn XP by fighting, driving, finishing missions and winning races; every level gives a point for Aim (more gun damage, less plant time), Toughness (less damage taken) or Speed (faster on foot).",
    "Shooting now PLANTS you: after every shot or swing you cannot walk for a moment (you can still turn). Heavy guns plant longer; automatic guns barely let go.",
    "Every gun and melee weapon was redrawn at higher resolution.",
    "12 new heads in the Clothing Store, your outfit comes back when you log in, and the daily reward grows with a login streak.",
    "The ADMIN button is back at the top for admin accounts.",
    "NEW SOUNDS: real recorded sound effects for every gun, melee weapon, explosions, car doors, crashes and engines (the engine pitch follows your speed), plus a siren when the police come for you and a level-up jingle.",
  ] },
  { id: "2026-12-03-urban-field", date: "3 Dec 2026", title: "Urban field interface and the special arsenal", items: [
    "New compact field interface: health at the top, two quick weapons below, and a folded map. Fits the visible Safari viewport when browser bars change.",
    "City Central and citizen dossiers use Urban City's own terminal design. Admin tools are inside Account instead of floating over the health bar.",
    "Five new Armory weapons: BRASA F-40, VÍBORA A-12, ARCO T-24, MGL-6 and CERO K-20. Each has cardinal sprites, its own projectiles, impact art, ammunition indicator and original sound.",
    "Conventional guns now have familiar model-style names. Weapon shortcuts keep their buttons stable while ammunition updates.",
  ] },
  { id: "2026-12-03-profile-phone", date: "3 Dec 2026", title: "Full-screen profiles and city phone", items: [
    "Open the phone to see a full-screen grid of city apps with the streets visible behind it.",
    "Player profiles now have a larger animated character and four pages: information, combat stats, achievements and status.",
    "Open your inventory from your profile, edit your character, and hide or show the game buttons while viewing a profile.",
    "Health, equipped weapon, play time and combat totals come from the server. Your own profile also shows your money.",
  ] },
  { id: "2026-12-03-controls", date: "3 Dec 2026", title: "Four-way attack pad and weapon shortcuts", items: [
    "Move with the left pad. Hold and slide the right attack pad to aim north, south, east or west, independently of movement.",
    "Two weapon shortcuts stay on screen. Tap to equip, or tap the dots to choose from weapons you own. Gun ammunition and reload are beside them.",
    "Chat, friends, map and phone are grouped away from the action. Touch controls release when a menu opens or you leave the game.",
  ] },
  { id: "2026-12-03", date: "3 Dec 2026", title: "Planted shooters, sharper guns, news and streaks", items: [
    "Shooting now PLANTS you: after every shot or swing you cannot walk for a moment (you can still turn). Heavy guns plant longer, automatic guns almost never let go. The shop shows each weapon's plant time.",
    "Every gun and melee weapon was redrawn at higher resolution: they look much sharper in your hands.",
    "12 new heads in the Clothing Store ($250 each, yours forever).",
    "Your outfit, hat and head are restored when you log back in, and your profile shows what you are wearing.",
    "New: this News window, and a daily login STREAK: the longer you keep coming back, the bigger the daily reward (up to day 7).",
  ] },
  { id: "2026-12-02", date: "2 Dec 2026", title: "Gangs, police, races and the market", items: [
    "Gang territory: take 4 districts and the Industrial Base. The leaderboard shows how many hours each gang has held them.",
    "Police: hurt or run over players and you get wanted stars; officers hunt you outside the safe zones.",
    "Street races, the player market (sell weapons and cars), profile badges and shared rain.",
    "10 new cars with spinning rims and engine sounds, and every weapon has its own sound.",
  ] },
];
export const LATEST_NEWS = NEWS[0].id;
