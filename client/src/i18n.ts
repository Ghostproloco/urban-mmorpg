// Languages: Spanish, English, Portuguese and French.
// The game's screens were written in Spanish and English. Instead of touching every string, a small translator walks the
// page text (and placeholders / aria-labels) and swaps every known phrase for the chosen language. Add a phrase by adding
// a row [es, en, pt, fr] to ROWS: it can be matched from either the Spanish or the English wording, and "{}" stands for a
// number or a name that is kept as it is. Phrases that are not in ROWS stay as they were written (never broken).
export type Lang = "es" | "en" | "pt" | "fr";
export const LANGS: [Lang, string][] = [["es", "Español"], ["en", "English"], ["pt", "Português"], ["fr", "Français"]];
const KEY = "urban.lang";
const IDX: Record<Lang, number> = { es: 0, en: 1, pt: 2, fr: 3 };

type Row = [string, string, string, string];
const ROWS: Row[] = [
  // ---- weapon shop and abilities
  ["Toca un arma para comprarla", "Tap a weapon to buy it", "Toca numa arma para a comprar", "Touche une arme pour l'acheter"],
  ["En la mano", "In hand", "Na mão", "En main"],
  ["Tuya", "Owned", "Tua", "À toi"],
  ["Equipar", "Equip", "Equipar", "Équiper"],
  ["Agotada", "Sold out", "Esgotada", "Épuisée"],
  ["AGOTADA", "SOLD OUT", "ESGOTADA", "ÉPUISÉE"],
  ["LIMITADA", "LIMITED", "LIMITADA", "LIMITÉE"],
  ["Comprar · {}", "Buy · {}", "Comprar · {}", "Acheter · {}"],
  // ---- login screen
  ["Vive las calles. Únete a una pandilla. Domina la ciudad.", "Live the streets. Run with a gang. Own the city.", "Vive as ruas. Entra numa gangue. Domina a cidade.", "Vis la rue. Rejoins un gang. Possède la ville."],
  ["Pandillas y territorio", "Gangs & turf", "Gangues e território", "Gangs et territoire"],
  ["Tu propia casa", "Your own home", "A tua própria casa", "Ta propre maison"],
  ["Trabajos y tiendas", "Jobs & shops", "Trabalhos e lojas", "Jobs et boutiques"],
  ["Recompensas PK", "PK rewards", "Recompensas PK", "Récompenses PK"],
  ["Comprobando el servidor…", "Checking server…", "A verificar o servidor…", "Vérification du serveur…"],
  ["Iniciar sesión", "Log in", "Entrar", "Se connecter"],
  ["Cuenta nueva", "New account", "Conta nova", "Nouveau compte"],
  ["Usuario", "Username", "Utilizador", "Nom d'utilisateur"],
  ["Contraseña (8+ caracteres)", "Password (8+ characters)", "Palavra-passe (8+ caracteres)", "Mot de passe (8+ caractères)"],
  ["Crear cuenta y jugar", "Create account & play", "Criar conta e jogar", "Créer un compte et jouer"],
  ["o", "or", "ou", "ou"],
  ["Jugar como invitado", "Play as guest", "Jogar como convidado", "Jouer en invité"],
  ["Entrando en la ciudad…", "Entering the city…", "A entrar na cidade…", "Entrée dans la ville…"],
  ["Gira el teléfono", "Rotate your phone", "Roda o telemóvel", "Tourne ton téléphone"],
  ["Este juego se juega en horizontal", "This game is played in landscape", "Este jogo joga-se na horizontal", "Ce jeu se joue en mode paysage"],
  // ---- first mission (Nico)
  ["Misión {}/{}", "Mission {}/{}", "Missão {}/{}", "Mission {}/{}"],
  ["Saltar misión", "Skip mission", "Saltar missão", "Passer la mission"],
  ["Sí, saltarla", "Yes, skip it", "Sim, saltar", "Oui, la passer"],
  ["Seguir", "Keep going", "Continuar", "Continuer"],
  ["Vale", "Got it", "Está bem", "D'accord"],
  ["Más tarde", "Later", "Mais tarde", "Plus tard"],
  ["Ver bandas", "See gangs", "Ver gangues", "Voir les gangs"],
  ["Crea una cuenta para guardar tu progreso y cobrar la misión.", "Create an account to save your progress and get paid for the mission.", "Cria uma conta para guardar o teu progresso e receber a recompensa.", "Crée un compte pour garder ta progression et toucher la récompense."],
  ["Habla con Nico", "Talk to Nico", "Fala com o Nico", "Parle à Nico"],
  ["Está en la plaza. Sigue la flecha.", "He is in the plaza. Follow the arrow.", "Está na praça. Segue a seta.", "Il est sur la place. Suis la flèche."],
  ["Reparte una pizza", "Deliver a pizza", "Entrega uma pizza", "Livre une pizza"],
  ["Entra en el Restaurant, pide trabajo y entrégala a tiempo.", "Go into the Restaurant, ask for a job and deliver it in time.", "Entra no Restaurant, pede trabalho e entrega-a a tempo.", "Entre au Restaurant, demande du travail et livre-la à temps."],
  ["Compra tu primera arma", "Buy your first weapon", "Compra a tua primeira arma", "Achète ta première arme"],
  ["En la Gun Shop hay desde $80.", "The Gun Shop has some from $80.", "Na Gun Shop há desde $80.", "Au Gun Shop, il y en a dès $80."],
  ["Vence a un matón", "Beat a thug", "Vence um capanga", "Bats un voyou"],
  ["Entra en la Combat Zone y derrota a uno.", "Enter the Combat Zone and beat one.", "Entra na Combat Zone e derrota um.", "Entre dans la Combat Zone et bats-en un."],
  ["Rompe una puerta de la base", "Break a gate at the base", "Parte uma porta da base", "Casse une porte de la base"],
  ["Industrial Base: ataca una puerta hasta que caiga.", "Industrial Base: attack a gate until it falls.", "Industrial Base: ataca uma porta até cair.", "Industrial Base : attaque une porte jusqu'à ce qu'elle tombe."],
  ["Únete a una banda", "Join a gang", "Junta-te a uma gangue", "Rejoins un gang"],
  ["Crea la tuya o acepta una invitación.", "Create your own or accept an invite.", "Cria a tua ou aceita um convite.", "Crée le tien ou accepte une invitation."],
  ["Vuelve con Nico", "Go back to Nico", "Volta ao Nico", "Retourne voir Nico"],
  ["Te espera en la plaza.", "He is waiting in the plaza.", "Está à tua espera na praça.", "Il t'attend sur la place."],
  ["¡Ey! Cara nueva en el barrio. Soy Nico. Aquí todo cuesta dinero, así que empieza por un trabajo: en el Restaurant buscan repartidores.", "Hey! New face in the neighbourhood. I'm Nico. Everything costs money here, so start with a job: the Restaurant needs couriers.", "Ei! Cara nova no bairro. Sou o Nico. Aqui tudo custa dinheiro, por isso começa por um trabalho: o Restaurant procura estafetas.", "Hé ! Une nouvelle tête dans le quartier. Moi, c'est Nico. Ici tout coûte de l'argent, alors commence par un boulot : le Restaurant cherche des livreurs."],
  ["¡Buen reparto! Pero estas calles no son un juego. Pásate por la Gun Shop y compra algo mejor que un cuchillo.", "Nice delivery! But these streets are no joke. Drop by the Gun Shop and buy something better than a knife.", "Boa entrega! Mas estas ruas não são brincadeira. Passa pela Gun Shop e compra algo melhor do que uma faca.", "Belle livraison ! Mais ces rues ne rigolent pas. Passe au Gun Shop et achète mieux qu'un couteau."],
  ["Eso ya impone más. Pruébala en la Combat Zone: con tumbar a un matón me vale. Si caes, vuelves a intentarlo.", "Now that means business. Try it in the Combat Zone: beating one thug is enough. If you go down, try again.", "Isso já impõe respeito. Experimenta-a na Combat Zone: basta derrubares um capanga. Se caíres, tentas outra vez.", "Ça en impose déjà plus. Essaie-la dans la Combat Zone : un seul voyou suffit. Si tu tombes, recommence."],
  ["¡Menudo golpe! Ahora lo serio: la Industrial Base. Las bandas pelean por su caja fuerte. Entra y echa abajo una puerta.", "What a hit! Now the serious part: the Industrial Base. Gangs fight over its safe. Get in and take down a gate.", "Que golpe! Agora a sério: a Industrial Base. As gangues lutam pelo cofre. Entra e deita abaixo uma porta.", "Quel coup ! Passons aux choses sérieuses : l'Industrial Base. Les gangs se battent pour son coffre. Entre et démolis une porte."],
  ["¡Puerta abajo! Para quedarte la caja fuerte necesitas una banda. Crea la tuya, únete a una o déjalo para otro día.", "Gate down! To keep the safe you need a gang. Create one, join one or leave it for another day.", "Porta abaixo! Para ficares com o cofre precisas de uma gangue. Cria a tua, junta-te a uma ou deixa para outro dia.", "La porte est tombée ! Pour garder le coffre, il te faut un gang. Crée le tien, rejoins-en un ou garde ça pour un autre jour."],
  ["Ya sabes moverte por aquí. Pásate por la plaza, que te debo una.", "You know your way around now. Come by the plaza, I owe you one.", "Já sabes mexer-te por aqui. Passa pela praça, que te devo uma.", "Tu sais te débrouiller maintenant. Passe sur la place, je te dois quelque chose."],
  ["Ya eres del barrio. Cuando quieras más, mira Misiones en el móvil. ¡Nos vemos por la calle!", "You belong here now. When you want more, check Missions on your phone. See you around!", "Já és do bairro. Quando quiseres mais, vê Missões no telemóvel. Vemo-nos por aí!", "Tu es du quartier maintenant. Si tu en veux plus, regarde Missions sur ton téléphone. À bientôt !"],
  ["¿Todo bien? En el móvil, en Misiones, hay encargos nuevos cada día.", "All good? There are new jobs every day under Missions on your phone.", "Tudo bem? No telemóvel, em Missões, há trabalhos novos todos os dias.", "Tout va bien ? Sur ton téléphone, dans Missions, il y a de nouveaux contrats chaque jour."],
  ["E · Hablar con Nico", "E · Talk to Nico", "E · Falar com o Nico", "E · Parler à Nico"],
  // ---- HUD / prompts
  ["ZONA SEGURA", "SAFE ZONE", "ZONA SEGURA", "ZONE SÛRE"],
  ["Abrir chat", "Open chat", "Abrir chat", "Ouvrir le chat"],
  ["Enviar", "Send", "Enviar", "Envoyer"],
  ["Pulsa Enter para chatear", "Press Enter to chat", "Prime Enter para conversar", "Appuie sur Entrée pour discuter"],
  ["Mensaje a tu pandilla", "Message your gang", "Mensagem à tua gangue", "Message à ton gang"],
  ["Emotes", "Emotes", "Emotes", "Émotes"],
  ["Cerrar", "Close", "Fechar", "Fermer"],
  ["Cancelar", "Cancel", "Cancelar", "Annuler"],
  ["Guardar", "Save", "Guardar", "Enregistrer"],
  ["Entrar", "Enter", "Entrar", "Entrer"],
  ["Subir al coche", "Get in", "Entrar no carro", "Monter dans la voiture"],
  ["Hablar", "Talk", "Falar", "Parler"],
  ["Sentarse en el banco", "Sit on bench", "Sentar no banco", "S'asseoir sur le banc"],
  ["Sit on bench", "Sit on bench", "Sentar no banco", "S'asseoir sur le banc"],
  ["Levantarse", "Stand up", "Levantar-se", "Se lever"],
  ["Entregar la pizza", "Deliver the pizza", "Entregar a pizza", "Livrer la pizza"],
  ["Desconectado. Recarga la página para volver.", "Disconnected. Reload the page to come back.", "Desligado. Recarrega a página para voltar.", "Déconnecté. Recharge la page pour revenir."],
  ["Te han noqueado. Reapareciendo...", "You were knocked out. Respawning...", "Foste nocauteado. A reaparecer...", "Tu as été mis KO. Réapparition..."],
  ["Escribe @nombre mensaje para iniciar un chat privado.", "Write @name message to start a private chat.", "Escreve @nome mensagem para iniciar um chat privado.", "Écris @nom message pour démarrer un chat privé."],
  ["Conectado como {}.", "Connected as {}.", "Ligado como {}.", "Connecté en tant que {}."],
  ["Llegaste: {}", "Arrived: {}", "Chegaste: {}", "Arrivé : {}"],
  // ---- touch controls / weapon dock
  ["Atacar", "Attack", "Atacar", "Attaquer"],
  ["Interactuar", "Interact", "Interagir", "Interagir"],
  ["USAR", "USE", "USAR", "UTILISER"],
  ["Correr", "Run", "Correr", "Courir"],
  ["Armas rápidas", "Quick weapons", "Armas rápidas", "Armes rapides"],
  ["Elegir arma", "Choose weapon", "Escolher arma", "Choisir l'arme"],
  ["Recargar arma", "Reload weapon", "Recarregar arma", "Recharger l'arme"],
  ["Puños", "Fists", "Punhos", "Poings"],
  ["Cuchillo", "Knife", "Faca", "Couteau"],
  // ---- menu
  ["Menú", "Menu", "Menu", "Menu"],
  ["Móvil de Urban City", "City phone", "Telemóvel Urban City", "Téléphone Urban City"],
  ["Mapa", "Map", "Mapa", "Carte"],
  ["Misiones", "Contracts", "Missões", "Missions"],
  ["Contracts", "Contracts", "Missões", "Missions"],
  ["Garaje", "Garage", "Garagem", "Garage"],
  ["Mercado", "Market", "Mercado", "Marché"],
  ["Vivienda", "Housing", "Habitação", "Logement"],
  ["Inventario", "Inventory", "Inventário", "Inventaire"],
  ["Amigos", "Friends", "Amigos", "Amis"],
  ["Pandillas", "Gangs", "Gangues", "Gangs"],
  ["Récords", "Leaderboard", "Recordes", "Classements"],
  ["Noticias", "News", "Notícias", "Actualités"],
  ["Noticias · NUEVO", "News · NEW", "Notícias · NOVO", "Actualités · NOUVEAU"],
  ["Mensajes", "Messages", "Mensagens", "Messages"],
  ["Cuenta", "Account", "Conta", "Compte"],
  ["Acerca de", "About", "Sobre", "À propos"],
  ["Ayuda", "Help", "Ajuda", "Aide"],
  ["Configuración", "Settings", "Definições", "Paramètres"],
  ["Mi perfil", "My profile", "O meu perfil", "Mon profil"],
  ["Ciudadanos", "Citizens", "Cidadãos", "Citoyens"],
  ["Nivel y habilidades", "Level and skills", "Nível e habilidades", "Niveau et compétences"],
  ["Administración", "Administration", "Administração", "Administration"],
  ["Cerrar sesión", "Log out", "Terminar sessão", "Se déconnecter"],
  ["¿Cerrar la sesión en este dispositivo?", "Log out on this device?", "Terminar a sessão neste dispositivo?", "Se déconnecter sur cet appareil ?"],
  ["Mostrar nombres de jugadores", "Show player names", "Mostrar nomes dos jogadores", "Afficher les noms des joueurs"],
  ["Show player names", "Show player names", "Mostrar nomes dos jogadores", "Afficher les noms des joueurs"],
  ["Mostrar minimapa", "Show minimap", "Mostrar minimapa", "Afficher la minicarte"],
  ["Show minimap", "Show minimap", "Mostrar minimapa", "Afficher la minicarte"],
  ["Mostrar chat", "Show chat", "Mostrar chat", "Afficher le chat"],
  ["Show chat", "Show chat", "Mostrar chat", "Afficher le chat"],
  ["Luz de día y de noche", "Day / night lighting", "Luz de dia e de noite", "Lumière jour / nuit"],
  ["Day / night lighting", "Day / night lighting", "Luz de dia e de noite", "Lumière jour / nuit"],
  ["Efectos de sonido y ambiente", "Sound effects & ambience", "Efeitos sonoros e ambiente", "Effets sonores et ambiance"],
  ["Sound effects & ambience", "Sound effects & ambience", "Efeitos sonoros e ambiente", "Effets sonores et ambiance"],
  ["Controles", "Controls", "Controlos", "Commandes"],
  ["Idioma", "Language", "Idioma", "Langue"],
  ["Tamaño de los botones", "Button size", "Tamanho dos botões", "Taille des boutons"],
  ["Transparencia de los botones", "Button opacity", "Transparência dos botões", "Opacité des boutons"],
  ["Modo zurdo (botones al revés)", "Left-handed (swap sides)", "Modo canhoto (trocar lados)", "Mode gaucher (inverser)"],
  ["Cómo jugar", "How to play", "Como jogar", "Comment jouer"],
  ["How to play", "How to play", "Como jogar", "Comment jouer"],
  ["Entendido", "Got it", "Percebi", "Compris"],
  ["Got it", "Got it", "Percebi", "Compris"],
  ["Nadie a tu alrededor ahora mismo.", "Nobody around you right now.", "Ninguém à tua volta agora.", "Personne autour de toi."],
  ["Jugadores cerca de ti", "Players near you", "Jogadores perto de ti", "Joueurs près de toi"],
  ["Players near you", "Players near you", "Jogadores perto de ti", "Joueurs près de toi"],
  ["Nobody around you right now.", "Nobody around you right now.", "Ninguém à tua volta agora.", "Personne autour de toi."],
  ["Amigos ({})", "Friends ({})", "Amigos ({})", "Amis ({})"],
  ["Miembros ({})", "Members ({})", "Membros ({})", "Membres ({})"],
  ["Añadir amigo", "Add friend", "Adicionar amigo", "Ajouter un ami"],
  ["Add friend", "Add friend", "Adicionar amigo", "Ajouter un ami"],
  ["Invitar", "Invite", "Convidar", "Inviter"],
  ["Invite", "Invite", "Convidar", "Inviter"],
  ["Abandonar la pandilla", "Leave gang", "Sair da gangue", "Quitter le gang"],
  ["Leave gang", "Leave gang", "Sair da gangue", "Quitter le gang"],
  ["Crear tu propia pandilla", "Create your own gang", "Cria a tua gangue", "Crée ton propre gang"],
  ["Create your own gang", "Create your own gang", "Cria a tua gangue", "Crée ton propre gang"],
  ["Reclamar recompensa", "Claim reward", "Reclamar recompensa", "Récupérer la récompense"],
  ["Claim reward", "Claim reward", "Reclamar recompensa", "Récupérer la récompense"],
  ["Reclamado", "Claimed", "Reclamado", "Récupéré"],
  ["Claimed", "Claimed", "Reclamado", "Récupéré"],
  ["Registrar", "Register", "Registar", "S'inscrire"],
  ["Register", "Register", "Registar", "S'inscrire"],
  ["Equipar", "Equip", "Equipar", "Équiper"],
  ["Equip", "Equip", "Equipar", "Équiper"],
  ["Equipado", "Equipped", "Equipado", "Équipé"],
  ["Equipped", "Equipped", "Equipado", "Équipé"],
  ["Ponerse", "Wear", "Vestir", "Porter"],
  ["Wear", "Wear", "Vestir", "Porter"],
  ["Quitar", "Take off", "Tirar", "Retirer"],
  ["Take off", "Take off", "Tirar", "Retirer"],
  ["Comprar", "Buy", "Comprar", "Acheter"],
  ["Vender", "Sell", "Vender", "Vendre"],
  ["Sell", "Sell", "Vender", "Vendre"],
  ["Iniciar", "Start", "Começar", "Démarrer"],
  ["Start", "Start", "Começar", "Démarrer"],
  ["Tienda de ropa", "Clothing Store", "Loja de roupa", "Boutique de vêtements"],
  ["Clothing Store", "Clothing Store", "Loja de roupa", "Boutique de vêtements"],
  ["Concesionario", "Car Dealership", "Stand de carros", "Concessionnaire"],
  ["CAR DEALERSHIP", "CAR DEALERSHIP", "STAND DE CARROS", "CONCESSIONNAIRE"],
  ["Car Dealership", "Car Dealership", "Stand de carros", "Concessionnaire"],
  ["PK REWARDS", "PK REWARDS", "RECOMPENSAS PK", "RÉCOMPENSES PK"],
  ["Plaza Central", "Central Plaza", "Praça Central", "Place Centrale"],
  ["Central Plaza", "Central Plaza", "Praça Central", "Place Centrale"],
  ["Hospital", "Hospital", "Hospital", "Hôpital"],
  ["Casa de Eventos", "Events Hall", "Casa de Eventos", "Salle des événements"],
  ["Events Hall", "Events Hall", "Casa de Eventos", "Salle des événements"],
  ["Casa de Admins", "Admin House", "Casa de Admins", "Maison des admins"],
  ["Admin House", "Admin House", "Casa de Admins", "Maison des admins"],
  ["Back to the city", "Back to the city", "Voltar à cidade", "Retour à la ville"],
  ["Salir a la calle", "Back to the street", "Sair para a rua", "Retour à la rue"],
  ["Volver al distrito", "Back to the district", "Voltar ao distrito", "Retour au quartier"],
  ["Solo los admins pueden entrar aquí.", "Only admins can enter here.", "Só os admins podem entrar aqui.", "Seuls les admins peuvent entrer ici."],
  ["Solo los admins pueden entrar aquí", "Only admins can enter here", "Só os admins podem entrar aqui", "Seuls les admins peuvent entrer ici"],
  // ---- profile
  ["Ficha", "Profile", "Ficha", "Fiche"],
  ["Combate", "Combat", "Combate", "Combat"],
  ["Logros", "Achievements", "Conquistas", "Succès"],
  ["Estado", "Status", "Estado", "Statut"],
  ["Información", "Information", "Informação", "Informations"],
  ["Estadísticas", "Statistics", "Estatísticas", "Statistiques"],
  ["Tiempo", "Time played", "Tempo", "Temps de jeu"],
  ["Conexión", "Connection", "Ligação", "Connexion"],
  ["En línea", "Online", "Online", "En ligne"],
  ["Desconectado", "Offline", "Offline", "Hors ligne"],
  ["Invitado", "Guest", "Convidado", "Invité"],
  ["Ciudadano", "Citizen", "Cidadão", "Citoyen"],
  ["Pandilla", "Gang", "Gangue", "Gang"],
  ["Sin pandilla", "No gang", "Sem gangue", "Sans gang"],
  ["Dinero", "Money", "Dinheiro", "Argent"],
  ["Salud", "Health", "Saúde", "Santé"],
  ["Desde", "Since", "Desde", "Depuis"],
  ["Nivel", "Level", "Nível", "Niveau"],
  ["Nivel {}", "Level {}", "Nível {}", "Niveau {}"],
  ["Nivel máximo", "Max level", "Nível máximo", "Niveau max"],
  ["Bajas", "Kills", "Abates", "Éliminations"],
  ["Bajas NPC", "NPC kills", "Abates NPC", "Éliminations PNJ"],
  ["Muertes", "Deaths", "Mortes", "Morts"],
  ["Editar", "Edit", "Editar", "Modifier"],
  ["Editar personaje", "Edit character", "Editar personagem", "Modifier le personnage"],
  ["Cambiar estado", "Change status", "Mudar estado", "Changer le statut"],
  ["Mensaje", "Message", "Mensagem", "Message"],
  ["Anterior", "Previous", "Anterior", "Précédent"],
  ["Siguiente", "Next", "Seguinte", "Suivant"],
  ["Atrás", "Back", "Voltar", "Retour"],
  ["Mostrar botones", "Show buttons", "Mostrar botões", "Afficher les boutons"],
  ["Ocultar botones", "Hide buttons", "Ocultar botões", "Masquer les boutons"],
  ["Sin sombrero", "No hat", "Sem chapéu", "Pas de chapeau"],
  ["Cara", "Face", "Cara", "Visage"],
  ["Ropa", "Outfit", "Roupa", "Tenue"],
  ["ADMIN", "ADMIN", "ADMIN", "ADMIN"],
  // ---- news / system messages
  ["Hoy ya cobraste la recompensa diaria.", "Today's reward has already been claimed.", "Já recebeste a recompensa de hoje.", "La récompense du jour est déjà récupérée."],
  ["Today's reward has already been claimed.", "Today's reward has already been claimed.", "Já recebeste a recompensa de hoje.", "La récompense du jour est déjà récupérée."],
  ["Unknown command.", "Unknown command.", "Comando desconhecido.", "Commande inconnue."],
  ["You are muted.", "You are muted.", "Estás silenciado.", "Tu es muet."],
  ["Get out of the car first (hand button).", "Get out of the car first (hand button).", "Sai primeiro do carro (botão da mão).", "Sors d'abord de la voiture (bouton main)."],
  ["Sal primero del coche (botón USAR).", "Get out of the car first (USE button).", "Sai primeiro do carro (botão USAR).", "Sors d'abord de la voiture (bouton UTILISER)."],
  ["You were removed by an admin.", "You were removed by an admin.", "Foste removido por um admin.", "Tu as été expulsé par un admin."],
  ["Únete a una pandilla para conquistar bases.", "Join a gang to conquer bases.", "Entra numa gangue para conquistar bases.", "Rejoins un gang pour conquérir des bases."],
];

let lang: Lang = "es";
const exact = new Map<string, Row>();
const patterns: { re: RegExp; row: Row; srcIdx: number }[] = [];
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const norm = (s: string) => s.replace(/\s+/g, " ").trim();
for (const row of ROWS) {
  for (const i of [0, 1]) {
    const src = norm(row[i]);
    if (src.includes("{}")) patterns.push({ re: new RegExp("^" + src.split("{}").map(esc).join("(.+?)") + "$"), row, srcIdx: i });
    else if (!exact.has(src)) exact.set(src, row);
  }
}

function translate(text: string): string {
  const core = norm(text);
  if (core.length < 2) return text;
  let out: string | undefined;
  const row = exact.get(core);
  if (row) out = row[IDX[lang]];
  else for (const p of patterns) {
    const m = p.re.exec(core); if (!m) continue;
    let k = 1; out = p.row[IDX[lang]].replace(/\{\}/g, () => m[k++] ?? "");
    break;
  }
  if (out === undefined || out === core) return text;
  const lead = /^\s*/.exec(text)![0], trail = /\s*$/.exec(text)![0];
  return lead + out + trail;
}

export function t(es: string): string { return translate(es); }
export function getLang(): Lang { return lang; }

function detect(): Lang {
  try { const s = localStorage.getItem(KEY) as Lang | null; if (s && s in IDX) return s; } catch { /* storage unavailable */ }
  const n = (navigator.language || "es").slice(0, 2).toLowerCase();
  return n === "es" ? "es" : n === "pt" ? "pt" : n === "fr" ? "fr" : "en";
}

// ---- the DOM translator
const ATTRS = ["placeholder", "aria-label", "title", "alt"];
const seen = new WeakMap<Node, { src: string; out: string }>();
const seenAttr = new WeakMap<Element, Record<string, { src: string; out: string }>>();
let observer: MutationObserver | null = null;

function fixText(n: Text) {
  const rec = seen.get(n);
  const src = rec && n.data === rec.out ? rec.src : n.data;
  const out = translate(src);
  if (out === n.data) { if (rec && out === src) seen.delete(n); return; }
  seen.set(n, { src, out }); n.data = out;
}
function fixAttrs(el: Element) {
  for (const a of ATTRS) {
    const v = el.getAttribute(a); if (!v) continue;
    const m = seenAttr.get(el) ?? {}, rec = m[a];
    const src = rec && v === rec.out ? rec.src : v, out = translate(src);
    if (out === v) continue;
    m[a] = { src, out }; seenAttr.set(el, m); el.setAttribute(a, out);
  }
}
function walk(root: Node) {
  if (root.nodeType === Node.TEXT_NODE) { fixText(root as Text); return; }
  if (root.nodeType !== Node.ELEMENT_NODE) return;
  const el = root as Element;
  if (/^(SCRIPT|STYLE|CANVAS|INPUT|TEXTAREA)$/.test(el.tagName)) { if (el.tagName === "INPUT" || el.tagName === "TEXTAREA") fixAttrs(el); return; }
  fixAttrs(el);
  for (const c of Array.from(el.childNodes)) walk(c);
}

export function setLang(l: Lang) {
  lang = l;
  try { localStorage.setItem(KEY, l); } catch { /* storage unavailable */ }
  document.documentElement.lang = l;
  walk(document.body);
}

export function initI18n() {
  lang = detect(); document.documentElement.lang = lang;
  walk(document.body);
  observer?.disconnect();
  observer = new MutationObserver((list) => {
    for (const m of list) {
      if (m.type === "characterData") walk(m.target);
      else if (m.type === "attributes") fixAttrs(m.target as Element);
      else for (const n of Array.from(m.addedNodes)) walk(n);
    }
  });
  observer.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
}
