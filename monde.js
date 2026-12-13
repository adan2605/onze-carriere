// ===== Onze Carrière : le monde (22 pays, 3 divisions chacun) =====
// Tous les clubs et joueurs sont inventés. Les noms suivent les sonorités de chaque pays,
// et le niveau moyen de chaque championnat suit la hiérarchie réelle des ligues.
// base = niveau moyen de la 1re division (la Division Élite française d'origine vaut ~70).
const PAYS = [
  { code: 'FR', nom: 'France', nat: 'France', base: 70, sel: [85, '#1e3a8a', '#ffffff'],
    pre: ['Lucas', 'Hugo', 'Théo', 'Enzo', 'Nathan', 'Mathis', 'Louis', 'Yanis', 'Rayan', 'Kylian', 'Adam', 'Noah', 'Malik', 'Sacha', 'Nolan', 'Bilal', 'Moussa', 'Evan'],
    fam: ['Moreau', 'Garnier', 'Lambert', 'Rousseau', 'Marchal', 'Leroy', 'Fontaine', 'Mercier', 'Aubert', 'Perrin', 'Delmas', 'Girard', 'Bonnet', 'Chevalier', 'Diallo', 'Traoré', 'Benali', 'Camara', 'Robin', 'Gautier'],
    v1: ['Beau', 'Mont', 'Val', 'Roche', 'Ville', 'Saint-Ar', 'Bel', 'Fon', 'Mar', 'Cha', 'Ver', 'Clair'], v2: ['fort', 'lac', 'mont', 'bonne', 'vaux', 'mier', 'lieu', 'sac', 'tange', 'nay', 'brune', 'court'],
    f: ['FC {v}', 'AS {v}', 'Stade {v}', 'Olympique {v}', 'US {v}', 'SC {v}', 'Racing {v}', 'AC {v}', 'Entente {v}', 'Avenir {v}'] },
  { code: 'EN', nom: 'Angleterre', nat: 'Angleterre', base: 75, sel: [86, '#ffffff', '#1e3a8a'],
    pre: ['Jack', 'Harry', 'Oliver', 'George', 'Charlie', 'Alfie', 'Jamie', 'Callum', 'Reece', 'Mason', 'Kieran', 'Tyler', 'Liam', 'Ethan', 'Dominic', 'Marcus', 'Kai', 'Ben'],
    fam: ['Walker', 'Thompson', 'Bennett', 'Hughes', 'Clarke', 'Fletcher', 'Turner', 'Harper', 'Cooper', 'Ward', 'Morgan', 'Brooks', 'Lawson', 'Pearce', 'Hartley', 'Ashworth', 'Barnes', 'Kirby', 'Okoye', 'Shaw'],
    v1: ['Ash', 'Brack', 'Mill', 'Hawks', 'Stan', 'Wex', 'Thorn', 'Kings', 'Hal', 'Dun', 'Elm', 'Fair'], v2: ['bury', 'ford', 'ton', 'wick', 'ley', 'field', 'mouth', 'bridge', 'stead', 'ham', 'gate', 'combe'],
    f: ['{v} United', '{v} City', '{v} Town', '{v} Rovers', '{v} Athletic', '{v} Albion', '{v} Wanderers', 'AFC {v}', '{v} Borough', '{v} County'] },
  { code: 'ES', nom: 'Espagne', nat: 'Espagne', base: 74, sel: [86, '#b91c1c', '#facc15'],
    pre: ['Pablo', 'Álvaro', 'Sergio', 'Iker', 'Javier', 'Hugo', 'Mario', 'Adrián', 'Diego', 'Marcos', 'Rubén', 'Unai', 'Aitor', 'Raúl', 'Dani', 'Carlos', 'Gonzalo', 'Nico'],
    fam: ['García', 'Ortega', 'Navarro', 'Molina', 'Castillo', 'Romero', 'Herrera', 'Iglesias', 'Medina', 'Garrido', 'Cortés', 'Lozano', 'Vidal', 'Prieto', 'Santana', 'Aranda', 'Etxeberria', 'Pascual', 'Bermejo', 'Rubio'],
    v1: ['Villa', 'Monte', 'Torre', 'Sierra', 'Valde', 'Puerto', 'Castro', 'Río', 'Alba', 'Casa', 'Peña', 'Lomas'], v2: ['rreal', 'dorada', 'lucena', 'blanca', 'nueva', 'mora', 'verde', 'sol', 'cedro', 'alta', 'franca', 'mar'],
    f: ['Real {v}', 'Atlético {v}', 'CD {v}', 'UD {v}', 'Deportivo {v}', 'Racing {v}', 'SD {v}', 'CF {v}', 'Unión {v}', 'Sporting {v}'] },
  { code: 'IT', nom: 'Italie', nat: 'Italie', base: 73, sel: [84, '#1d4ed8', '#ffffff'],
    pre: ['Lorenzo', 'Matteo', 'Federico', 'Alessandro', 'Davide', 'Riccardo', 'Gianluca', 'Nicolò', 'Andrea', 'Marco', 'Simone', 'Tommaso', 'Leonardo', 'Filippo', 'Giacomo', 'Samuele', 'Pietro', 'Manuel'],
    fam: ['Rossetti', 'Bianchini', 'Ferraro', 'Esposti', 'Colombo', 'Ricci', 'Marini', 'Greco', 'Bruno', 'Galli', 'Conti', 'Mancuso', 'Lombardi', 'Barbieri', 'Fontana', 'Serra', 'Vitale', 'Caruso', 'Pellegrini', 'Moretti'],
    v1: ['Monte', 'Castel', 'Porto', 'Val', 'Borgo', 'Rocca', 'Villa', 'San ', 'Torre', 'Pietra', 'Campo', 'Fiume'], v2: ['bruno', 'verde', 'franco', 'lago', 'santo', 'nera', 'mare', 'chiaro', 'sole', 'rosa', 'alto', 'dolce'],
    f: ['AC {v}', 'US {v}', 'Calcio {v}', 'AS {v}', 'Sporting {v}', 'Virtus {v}', 'Pro {v}', 'FC {v}', 'Unione {v}', 'Real {v}'] },
  { code: 'DE', nom: 'Allemagne', nat: 'Allemagne', base: 73, sel: [85, '#ffffff', '#111111'],
    pre: ['Lukas', 'Leon', 'Jonas', 'Felix', 'Niklas', 'Tim', 'Maximilian', 'Paul', 'Jannik', 'Florian', 'Kevin', 'Julian', 'Moritz', 'Fabian', 'Tobias', 'Emre', 'Luca', 'Malik'],
    fam: ['Schröder', 'Hoffmann', 'Wagner', 'Becker', 'Krause', 'Brandt', 'Lehmann', 'Vogel', 'Hartmann', 'Weber', 'Kessler', 'Lorenz', 'Brenner', 'Fuchs', 'Seidel', 'Winkler', 'Albrecht', 'Kaya', 'Neumann', 'Busch'],
    v1: ['Wald', 'Stein', 'Hohen', 'Rosen', 'Linden', 'Neu', 'Berg', 'Eich', 'Kalten', 'Grün', 'Weiß', 'Falken'], v2: ['dorf', 'berg', 'hausen', 'stadt', 'heim', 'burg', 'feld', 'tal', 'bach', 'brück', 'au', 'hagen'],
    f: ['FC {v}', 'SV {v}', 'VfB {v}', 'TSV {v}', '1. FC {v}', 'Germania {v}', 'SpVgg {v}', 'Viktoria {v}', 'Union {v}', 'VfL {v}'] },
  { code: 'PT', nom: 'Portugal', nat: 'Portugal', base: 68, sel: [84, '#991b1b', '#15803d'],
    pre: ['João', 'Rafael', 'Diogo', 'Gonçalo', 'Tiago', 'Rúben', 'André', 'Bruno', 'Pedro', 'Nuno', 'Ricardo', 'Vitor', 'Francisco', 'Martim', 'Rodrigo', 'Fábio', 'Hugo', 'Duarte'],
    fam: ['Silveira', 'Ferreira', 'Mendes', 'Carvalho', 'Pinto', 'Moreira', 'Teixeira', 'Correia', 'Lopes', 'Azevedo', 'Sousa', 'Ribeiro', 'Gomes', 'Barros', 'Neves', 'Rocha', 'Antunes', 'Faria', 'Matos', 'Quaresma'],
    v1: ['Vila', 'Porto', 'Santa ', 'Monte', 'Rio', 'Torre', 'Ponte', 'Alto', 'Vale', 'Serra', 'Beira', 'Lagoa'], v2: ['nova', 'mar', 'clara', 'verde', 'real', 'branco', 'seca', 'formosa', 'alegre', 'fria', 'linda', 'grande'],
    f: ['SC {v}', 'Sporting {v}', 'FC {v}', 'CD {v}', 'GD {v}', 'Académica {v}', 'União {v}', 'Desportivo {v}', 'CF {v}', 'Atlético {v}'] },
  { code: 'NL', nom: 'Pays-Bas', nat: 'Pays-Bas', base: 67, sel: [83, '#f97316', '#ffffff'],
    pre: ['Daan', 'Sem', 'Thijs', 'Lars', 'Jesse', 'Ruben', 'Bram', 'Stijn', 'Joris', 'Milan', 'Luuk', 'Niels', 'Teun', 'Sven', 'Jurriën', 'Noa', 'Ryan', 'Justin'],
    fam: ['de Vries', 'van Dijkman', 'Jansen', 'Bakker', 'Visser', 'Smit', 'Mulder', 'de Boer', 'Bos', 'Vos', 'Peters', 'Hendriks', 'van Leeuwen', 'Dekker', 'Brouwer', 'de Wit', 'Koster', 'Willems', 'van Beek', 'Verhoeven'],
    v1: ['Zwan', 'Leeu', 'Dor', 'Hoorn', 'Wester', 'Amstel', 'Groen', 'Velde', 'Brede', 'Marken', 'Hol', 'Zuider'], v2: ['dam', 'wijk', 'veen', 'hoven', 'drecht', 'burg', 'land', 'meer', 'horst', 'zand', 'kerk', 'stein'],
    f: ['{v} FC', 'SC {v}', 'FC {v}', 'VV {v}', 'SBV {v}', 'Vitesse {v}', '{v} Boys', 'Quick {v}', 'Achilles {v}'] },
  { code: 'BE', nom: 'Belgique', nat: 'Belgique', base: 66, sel: [82, '#dc2626', '#facc15'],
    pre: ['Arthur', 'Louis', 'Jules', 'Victor', 'Wout', 'Lars', 'Arne', 'Mathéo', 'Siebe', 'Thibault', 'Romain', 'Youri', 'Hans', 'Dries', 'Noah', 'Amadou', 'Cedric', 'Jens'],
    fam: ['Peeters', 'Janssens', 'Maes', 'Claes', 'Wouters', 'Goossens', 'De Smet', 'Lemaire', 'Dubois', 'Mertens', 'Willems', 'Hermans', 'Lambrecht', 'Vandamme', 'Leclercq', 'Coppens', 'Vermeulen', 'Dupont', 'Bastin', 'Michiels'],
    v1: ['Ber', 'Mal', 'Tour', 'Ster', 'Wal', 'Lier', 'Hasse', 'Ro', 'Ost', 'Dein', 'Char', 'Mou'], v2: ['gem', 'linde', 'nai', 'ke', 'hout', 'selt', 'baix', 'mont', 'ende', 'velde', 'roi', 'scron'],
    f: ['KV {v}', 'RSC {v}', 'Royal {v}', 'KAA {v}', 'Sporting {v}', 'RFC {v}', 'KRC {v}', 'Union {v}', 'Olympic {v}', 'Excelsior {v}'] },
  { code: 'TR', nom: 'Turquie', nat: 'Turquie', base: 65, sel: [80, '#dc2626', '#ffffff'],
    pre: ['Emre', 'Burak', 'Arda', 'Kerem', 'Mert', 'Yusuf', 'Ozan', 'Cengiz', 'Hakan', 'Kaan', 'Ferdi', 'Barış', 'Oğuz', 'Semih', 'Efe', 'Doruk', 'Can', 'Umut'],
    fam: ['Yılmaz', 'Demirel', 'Kaya', 'Şahin', 'Çelik', 'Aydın', 'Öztürk', 'Arslan', 'Doğan', 'Koç', 'Kurt', 'Özdemir', 'Polat', 'Erdem', 'Aksoy', 'Tekin', 'Güler', 'Korkmaz', 'Bulut', 'Kılıç'],
    v1: ['Kara', 'Ak', 'Yeşil', 'Deniz', 'Gül', 'Altın', 'Kızıl', 'Bey', 'Taş', 'Ova', 'Çam', 'Gök'], v2: ['köy', 'tepe', 'dere', 'kent', 'pınar', 'yalı', 'ova', 'su', 'kaya', 'han', 'ırmak', 'bağ'],
    f: ['{v}spor', '{v} SK', '{v} FK', '{v} Belediyespor', '{v} Gençlik', '{v} İdman Yurdu', 'İstanbul {v}', '{v}gücü', '{v} Ankaraspor', '{v} Anadolu'] },
  { code: 'SC', nom: 'Écosse', nat: 'Écosse', base: 61, sel: [76, '#1e3a8a', '#ffffff'],
    pre: ['Callum', 'Fraser', 'Ewan', 'Ross', 'Lewis', 'Craig', 'Euan', 'Kenny', 'Scott', 'Rory', 'Finlay', 'Stuart', 'Lachlan', 'Gregor', 'Murray', 'Ryan', 'Kyle', 'Jamie'],
    fam: ['MacLeod', 'Campbell', 'Stewart', 'Robertson', 'Fraser', 'McKenzie', 'Murray', 'Henderson', 'Paterson', 'Ross', 'MacDonald', 'Kerr', 'Burns', 'Docherty', 'McGregor', 'Sinclair', 'Mackay', 'Gillespie', 'Baird', 'Wallace'],
    v1: ['Kil', 'Dun', 'Inver', 'Strath', 'Glen', 'Aber', 'Loch', 'Bal', 'Kirk', 'Craig', 'Ard', 'Mel'], v2: ['marnie', 'lochy', 'veth', 'more', 'garry', 'brae', 'ford', 'loan', 'caldy', 'ross', 'mond', 'haven'],
    f: ['{v} FC', '{v} Thistle', '{v} Athletic', '{v} United', '{v} Rovers', '{v} Academicals', '{v} Albion', '{v} Star', '{v} Victoria'] },
  { code: 'CH', nom: 'Suisse', nat: 'Suisse', base: 61, sel: [78, '#dc2626', '#ffffff'],
    pre: ['Noah', 'Luca', 'Jan', 'Fabian', 'Silvan', 'Kevin', 'Yann', 'Nico', 'Remo', 'Cédric', 'Ardon', 'Dimitri', 'Leandro', 'Gian', 'Marco', 'Loris', 'Denis', 'Elia'],
    fam: ['Müller', 'Keller', 'Frei', 'Meier', 'Huber', 'Steiner', 'Gerber', 'Baumann', 'Zbinden', 'Rochat', 'Favre', 'Bachmann', 'Brunner', 'Widmer', 'Graf', 'Imhof', 'Morel', 'Berisha', 'Xhemaili', 'Ruch'],
    v1: ['Alp', 'Lau', 'Bern', 'Wil', 'Thun', 'Sion', 'Glarn', 'Neuen', 'Rhein', 'Schön', 'Wein', 'Ober'], v2: ['egg', 'ach', 'wil', 'see', 'tal', 'berg', 'au', 'ingen', 'matt', 'horn', 'hof', 'kon'],
    f: ['FC {v}', 'BSC {v}', 'FC {v} Sport', 'SC {v}', 'Young Boys {v}', 'AC {v}', 'FC Stade {v}', 'Etoile {v}'] },
  { code: 'BR', nom: 'Brésil', nat: 'Brésil', base: 68, sel: [86, '#facc15', '#15803d'],
    pre: ['Gabriel', 'Lucas', 'Matheus', 'Vinícius', 'Rodrygo', 'Thiago', 'Endrick', 'Igor', 'Caio', 'Wesley', 'Raphael', 'Danilo', 'Éder', 'Murilo', 'Douglas', 'Kauã', 'Renan', 'Felipe'],
    fam: ['Oliveira', 'Santos', 'Pereira', 'Almeida', 'Nascimento', 'Lima', 'Araújo', 'Barbosa', 'Cardoso', 'Monteiro', 'Rezende', 'Fagundes', 'Batista', 'Moraes', 'Teixeira', 'Freitas', 'Vieira', 'Campos', 'Cunha', 'Dantas'],
    v1: ['São ', 'Porto ', 'Nova ', 'Campo ', 'Vila ', 'Santa ', 'Bela ', 'Rio ', 'Boa ', 'Ilha ', 'Serra ', 'Mar '], v2: ['Esperança', 'Alegre', 'Verde', 'Dourado', 'Bonito', 'Grande', 'Formoso', 'Azul', 'Claro', 'Vista', 'Real', 'Feliz'],
    f: ['EC {v}', 'SE {v}', 'Atlético {v}', 'Sport {v}', 'América {v}', 'CR {v}', 'Clube {v}', 'Esporte {v}', 'Ferroviário {v}', 'AA {v}'] },
  { code: 'AR', nom: 'Argentine', nat: 'Argentine', base: 66, sel: [87, '#7dd3fc', '#ffffff'],
    pre: ['Lautaro', 'Julián', 'Enzo', 'Thiago', 'Nahuel', 'Facundo', 'Agustín', 'Valentín', 'Franco', 'Santiago', 'Exequiel', 'Gonzalo', 'Leandro', 'Matías', 'Rodrigo', 'Tomás', 'Ezequiel', 'Alexis'],
    fam: ['Fernández', 'Gómez', 'Acosta', 'Sosa', 'Benítez', 'Ledesma', 'Paredes', 'Romero', 'Domínguez', 'Ojeda', 'Medina', 'Villalba', 'Correa', 'Ríos', 'Giménez', 'Ferreyra', 'Quiroga', 'Maidana', 'Aguirre', 'Carrizo'],
    v1: ['Villa ', 'San ', 'Puerto ', 'Lomas ', 'Monte ', 'Río ', 'General ', 'Colonia ', 'Santa ', 'Bella ', 'Campo ', 'Paso '], v2: ['Alegre', 'Hermosa', 'Grande', 'Nueva', 'del Sur', 'Verde', 'Linda', 'Florida', 'Esperanza', 'Unida', 'Serena', 'Alta'],
    f: ['Club Atlético {v}', 'Deportivo {v}', 'Sportivo {v}', 'Racing {v}', 'Unión {v}', 'Atlético {v}', 'Defensores {v}', 'Juventud {v}', 'Ferro {v}'] },
  { code: 'SA', nom: 'Arabie saoudite', nat: 'Arabie saoudite', base: 64, sel: [74, '#15803d', '#ffffff'],
    pre: ['Salem', 'Fahad', 'Saud', 'Abdullah', 'Nawaf', 'Hattan', 'Firas', 'Mohammed', 'Khalid', 'Yasser', 'Ali', 'Sultan', 'Turki', 'Hassan', 'Faisal', 'Ayman', 'Majed', 'Rakan'],
    fam: ['Al-Harbi', 'Al-Qahtani', 'Al-Ghamdi', 'Al-Shehri', 'Al-Dawsari', 'Al-Otaibi', 'Al-Zahrani', 'Al-Malki', 'Al-Mutairi', 'Al-Shammari', 'Al-Anazi', 'Al-Subaie', 'Al-Juhani', 'Al-Amri', 'Al-Faraj', 'Al-Rashidi', 'Al-Buraik', 'Al-Hamdan', 'Al-Saleh', 'Al-Najjar'],
    v1: ['Al-'], v2: ['Nakheel', 'Wadi', 'Sahel', 'Rimal', 'Qamar', 'Najm', 'Saqr', 'Falah', 'Majd', 'Rawdha', 'Thuraya', 'Waha', 'Shurooq', 'Ufuq', 'Diriyah Sands', 'Bahr'],
    f: ['{v} FC', '{v} Club', '{v} SC', '{v} United'] },
  { code: 'MX', nom: 'Mexique', nat: 'Mexique', base: 64, sel: [79, '#15803d', '#ffffff'],
    pre: ['Hirving', 'Edson', 'Santiago', 'Raúl', 'Luis', 'César', 'Uriel', 'Jesús', 'Orbelín', 'Érick', 'Alexis', 'Diego', 'Héctor', 'Jorge', 'Roberto', 'Fernando', 'Iván', 'Gael'],
    fam: ['Hernández', 'Ramírez', 'Guzmán', 'Ochoa', 'Vázquez', 'Reyes', 'Salcedo', 'Aguilar', 'Montes', 'Pineda', 'Corona', 'Márquez', 'Lozada', 'Esquivel', 'Arteaga', 'Gallardo', 'Zamora', 'Cervantes', 'Robles', 'Treviño'],
    v1: ['Tla', 'Mon', 'Cuer', 'Oax', 'Sal', 'Ixt', 'Tuz', 'Ago', 'Chi', 'Tama', 'Zaca', 'Coa'], v2: ['loca', 'terra', 'nava', 'tepec', 'tillo', 'lán', 'pango', 'huacán', 'zatlán', 'tlán', 'milco', 'yuca'],
    f: ['Club {v}', 'Deportivo {v}', 'Atlético {v}', 'Real {v}', '{v} FC', 'Tiburones {v}', 'Leones {v}', 'Águilas {v}', 'Halcones {v}', 'Potros {v}'] },
  { code: 'US', nom: 'États-Unis', nat: 'États-Unis', base: 63, sel: [78, '#ffffff', '#1e3a8a'],
    pre: ['Tyler', 'Brandon', 'Jordan', 'Chris', 'Cole', 'Gio', 'Josh', 'Matt', 'Caden', 'Malik', 'Jalen', 'Austin', 'Ryan', 'Diego', 'Owen', 'Hunter', 'Luca', 'Zack'],
    fam: ['Johnson', 'Miller', 'Davis', 'Anderson', 'Mitchell', 'Carter', 'Reynolds', 'Parker', 'Collins', 'Foster', 'Hayes', 'Jenkins', 'Russell', 'Sullivan', 'Bryant', 'Gibbs', 'Coleman', 'Weston', 'Dalton', 'Price'],
    v1: ['Red ', 'Silver ', 'Clear', 'Cedar ', 'Bay ', 'Lake ', 'Iron ', 'Pine ', 'Granite ', 'Sun ', 'Coast ', 'Liberty '], v2: ['Rock', 'Springs', 'water', 'Falls', 'Harbor', 'Valley', 'Ridge', 'Point', 'Hills', 'Mesa', 'Port', 'Grove'],
    f: ['{v} FC', '{v} SC', '{v} United', 'Real {v}', '{v} City', 'Sporting {v}', '{v} Rush', '{v} Stars', '{v} Surge', '{v} Comets'] },
  { code: 'CA', nom: 'Canada', nat: 'Canada', base: 53, sel: [74, '#dc2626', '#ffffff'],
    pre: ['Liam', 'Jonathan', 'Alphonso', 'Cyle', 'Ismaël', 'Tajon', 'Stephen', 'Mathieu', 'Jacob', 'Samuel', 'Kamal', 'Richie', 'Noah', 'Dayne', 'Ali', 'Olivier', 'Theo', 'Jayden'],
    fam: ['Tremblay', 'MacKinnon', 'Gagnon', 'Roy', 'Côté', 'Bouchard', 'Fraser', 'Larin', 'Osorio', 'Hutchison', 'Bélanger', 'Kennedy', 'Morin', 'Lavoie', 'Henry', 'Bernier', 'Boucher', 'Leblanc', 'Grant', 'Pelletier'],
    v1: ['Maple ', 'North ', 'Port ', 'Lake ', 'Fort ', 'Pacific ', 'Prairie ', 'Saint-', 'Grand ', 'Cape ', 'Bay ', 'Ridge '], v2: ['Valley', 'Shore', 'Harbour', 'Plains', 'Laurent', 'Falls', 'Creek', 'Woods', 'Rapids', 'Point', 'Bluff', 'Landing'],
    f: ['{v} FC', '{v} SC', '{v} United', 'Atlético {v}', '{v} City', 'CF {v}', '{v} Athletic', '{v} Wanderers'] },
  { code: 'JP', nom: 'Japon', nat: 'Japon', base: 62, sel: [80, '#1e3a8a', '#ffffff'],
    pre: ['Takumi', 'Kaoru', 'Daichi', 'Ritsu', 'Wataru', 'Ao', 'Junya', 'Hiroki', 'Ko', 'Yuki', 'Kento', 'Shota', 'Ayase', 'Reo', 'Sota', 'Haruki', 'Kaito', 'Ren'],
    fam: ['Tanaka', 'Suzuki', 'Watanabe', 'Kobayashi', 'Yamamoto', 'Nakamura', 'Ito', 'Sato', 'Morita', 'Hayashi', 'Kimura', 'Fujita', 'Okada', 'Endo', 'Ishikawa', 'Matsuda', 'Ueda', 'Kubota', 'Nishimura', 'Hasegawa'],
    v1: ['Kita', 'Minami', 'Shin', 'Aka', 'Kawa', 'Yama', 'Hoshi', 'Matsu', 'Sakura', 'Mizu', 'Taka', 'Asa'], v2: ['hama', 'gawa', 'shima', 'mura', 'saki', 'oka', 'zawa', 'yama', 'kura', 'tani', 'hara', 'no'],
    f: ['{v} FC', '{v} SC', 'FC {v}', '{v} United', '{v} Blitz', '{v} Phoenix', '{v} Sakura', '{v} Kaze'] },
  { code: 'KR', nom: 'Corée du Sud', nat: 'Corée du Sud', base: 61, sel: [79, '#dc2626', '#ffffff'],
    pre: ['Min-jae', 'Heung-min', 'Kang-in', 'Hee-chan', 'Gue-sung', 'Woo-yeong', 'Jae-sung', 'Seung-ho', 'Ji-sung', 'In-beom', 'Young-gwon', 'Tae-hwan', 'Hyun-woo', 'Jun-ho', 'Dong-gyeong', 'Sang-ho', 'Do-hyun', 'Ye-jun'],
    fam: ['Kim', 'Lee', 'Park', 'Choi', 'Jung', 'Kang', 'Cho', 'Yoon', 'Jang', 'Lim', 'Han', 'Oh', 'Seo', 'Shin', 'Kwon', 'Hwang', 'Ahn', 'Song', 'Yoo', 'Hong'],
    v1: ['Han', 'Seo', 'Dae', 'Gwang', 'Nam', 'Cheon', 'Pyeong', 'Haean', 'Sin', 'Bu', 'Gang', 'Jeon'], v2: ['san', 'won', 'ju', 'cheon', 'pyeong', 'do', 'gang', 'yang', 'hae', 'dong', 'ri', 'seong'],
    f: ['{v} FC', '{v} United', '{v} Mariners', '{v} Citizen', '{v} Tigers', '{v} Dragons', 'FC {v}', '{v} Stars'] },
  { code: 'CN', nom: 'Chine', nat: 'Chine', base: 58, sel: [70, '#dc2626', '#facc15'],
    pre: ['Wei', 'Lei', 'Hao', 'Jun', 'Xin', 'Peng', 'Yang', 'Bin', 'Kai', 'Tao', 'Long', 'Chen', 'Ming', 'Rui', 'Zhen', 'Yu', 'Bo', 'Jie'],
    fam: ['Zhang', 'Wang', 'Li', 'Liu', 'Chen', 'Yang', 'Huang', 'Zhao', 'Wu', 'Zhou', 'Xu', 'Sun', 'Ma', 'Zhu', 'Hu', 'Guo', 'He', 'Gao', 'Lin', 'Luo'],
    v1: ['Jin', 'Hai', 'Long', 'Shan', 'He', 'Xin', 'Tian', 'Bei', 'Nan', 'Dong', 'Hua', 'Yun'], v2: ['jiang', 'kou', 'yang', 'zhou', 'shan', 'du', 'ning', 'hai', 'men', 'quan', 'ling', 'cheng'],
    f: ['{v} FC', '{v} Dragons', '{v} Tigers', '{v} Lions', '{v} Ocean', '{v} Star', '{v} Phoenix', '{v} Pandas'] },
  { code: 'EG', nom: 'Égypte', nat: 'Égypte', base: 58, sel: [76, '#dc2626', '#111111'],
    pre: ['Mostafa', 'Omar', 'Ahmed', 'Mahmoud', 'Karim', 'Tarek', 'Hossam', 'Amr', 'Ramadan', 'Emam', 'Ziad', 'Yasser', 'Hamdi', 'Akram', 'Marwan', 'Nabil', 'Sherif', 'Khaled'],
    fam: ['Hegazy', 'Fathy', 'Elneny', 'Soliman', 'Gaber', 'Abdelaziz', 'Hamdy', 'Kamal', 'Shehata', 'Ashour', 'Mansour', 'Fawzy', 'Said', 'Ragab', 'Tawfik', 'Morsi', 'Zaki', 'Hussein', 'Galal', 'Nasser'],
    v1: ['Wadi ', 'Nile ', 'Port ', 'Delta ', 'Red Sea ', 'Al-', 'Sahara ', 'Oasis ', 'Pharos ', 'Luxor ', 'Sinai ', 'Desert '], v2: ['Stars', 'Eagles', 'Falcons', 'Arrows', 'Sports', 'Petroleum', 'Club', 'Union', 'Pyramids', 'Lions', 'Waves', 'Gate'],
    f: ['{v}', '{v} FC', '{v} SC', '{v} Athletic'] },
  { code: 'IL', nom: 'Israël', nat: 'Israël', base: 57, sel: [72, '#1d4ed8', '#ffffff'],
    pre: ['Eran', 'Dor', 'Manor', 'Shon', 'Oscar', 'Liel', 'Gavriel', 'Eli', 'Omer', 'Itay', 'Yonatan', 'Ido', 'Roy', 'Tomer', 'Neta', 'Ofir', 'Mohammad', 'Dia'],
    fam: ['Cohen', 'Levi', 'Mizrahi', 'Peretz', 'Biton', 'Dahan', 'Avraham', 'Friedman', 'Azulay', 'Shapira', 'Katz', 'Ben-David', 'Ohana', 'Yosef', 'Hadad', 'Gabay', 'Amar', 'Tal', 'Sabag', 'Nachmias'],
    v1: ['Hapoel ', 'Maccabi ', 'Beitar ', 'Bnei ', 'Ironi ', 'Hapoel ', 'Maccabi ', 'Ironi ', 'Ironi ', 'Bnei ', 'Hakoah ', 'Maccabi '], v2: ['Galim', 'Har Tavor', 'Neve Shalom', 'Emek Zahav', 'Kiryat Oranim', 'Ramat Hadas', 'Givat Dekel', 'Nahal Ein', 'Migdal Yam', 'Tel Arava', 'Kfar Tamar', 'Rosh Gefen'],
    f: ['{v}'] },
  { code: 'ZA', nom: 'Afrique du Sud', nat: 'Afrique du Sud', base: 56, sel: [72, '#facc15', '#15803d'],
    pre: ['Teboho', 'Themba', 'Percy', 'Lyle', 'Ronwen', 'Sipho', 'Thabo', 'Mihlali', 'Bongani', 'Evidence', 'Siyabonga', 'Keagan', 'Aubrey', 'Lebo', 'Khuliso', 'Elias', 'Grant', 'Zakhele'],
    fam: ['Mokoena', 'Zungu', 'Tau', 'Foster', 'Williams', 'Dlamini', 'Nkosi', 'Mthethwa', 'Ndlovu', 'Khumalo', 'Mabunda', 'Sithole', 'Mayambela', 'Botha', 'Van Wyk', 'Hlongwane', 'Modiba', 'Mudau', 'Shabalala', 'Rayners'],
    v1: ['Mabo', 'Thula', 'Kwena', 'Highveld ', 'Umzi', 'Karoo ', 'Langa', 'Ndaba', 'Bushveld ', 'Sedi', 'Tsala', 'Mpu'], v2: ['nga', 'ville', 'bosch', 'kop', 'drift', 'fontein', 'Valley', 'mane', 'lo', 'dorp', 'Bay', 'rand'],
    f: ['{v} FC', '{v} United', '{v} City', '{v} Stars', '{v} Leopards', '{v} Hawks'] },
];
const DIV_OFFS = [0, -7, -12];
const LIGUE_NOMS = ['Élite', 'Division 2', 'Division 3'];
const COULEURS = [['#dc2626', '#ffffff'], ['#1d4ed8', '#ffffff'], ['#111827', '#ffffff'], ['#15803d', '#ffffff'], ['#facc15', '#111827'], ['#7c3aed', '#ffffff'], ['#f97316', '#111827'],
  ['#0ea5e9', '#ffffff'], ['#991b1b', '#93c5fd'], ['#ffffff', '#1e3a8a'], ['#be185d', '#ffffff'], ['#0f766e', '#facc15'], ['#1e3a8a', '#facc15'], ['#ffffff', '#dc2626'], ['#78350f', '#fde68a'],
  ['#065f46', '#ffffff'], ['#4338ca', '#f472b6'], ['#e11d48', '#111827'], ['#fde047', '#1d4ed8'], ['#334155', '#f97316']];
const paysDe = code => PAYS.find(p => p.code === code);
function nomPays(code) { const P = paysDe(code) || PAYS[0]; return P.pre[Math.random() * P.pre.length | 0] + ' ' + P.fam[Math.random() * P.fam.length | 0]; }
function ligueNom(code, div) { const P = paysDe(code); return LIGUE_NOMS[div] + ' ' + (P ? P.nom : ''); }
// Génère tous les clubs du monde. La 1re division française reprend les clubs d'origine (ids 0 à 17).
function genererMonde(baseFR) {
  const clubs = {}, ligues = {}, R = Math.random;
  let id = 1000;
  const vus = new Set(baseFR.map(t => t.nom));
  const TAC = ['Possession', 'Pressing haut', 'Contre-attaque', 'Bloc bas', 'Jeu sur les ailes', 'Jeu direct'];
  const OFFS = [11, 8, 6, 4, 3, 2, 1, 0, 0, -1, -2, -2, -3, -4, -4, -5, -6, -7];
  for (const P of PAYS) {
    ligues[P.code] = [];
    for (let d = 0; d < 3; d++) {
      if (P.code === 'FR' && d === 0) { baseFR.forEach(t => { t.pays = 'FR'; t.div = 0; clubs[t.id] = t; }); ligues.FR.push(baseFR.map(t => t.id)); continue; }
      const base = P.base + DIV_OFFS[d], ids = [], courts = new Set();
      for (let i = 0; i < 18; i++) {
        let nom, v, essais = 0;
        do { v = P.v1[R() * P.v1.length | 0] + P.v2[R() * P.v2.length | 0]; nom = P.f[R() * P.f.length | 0].replace('{v}', v); } while (vus.has(nom) && ++essais < 40);
        vus.add(nom);
        let court = v.normalize('NFD').replace(/[^A-Za-z]/g, '').toUpperCase(); court = (court.slice(0, 3) || 'CLB'); let k = 0; while (courts.has(court) && k < 20) court = court.slice(0, 2) + 'ABCDEFGHJKLMNPRSTUVWXYZ'[k++]; courts.add(court);
        const niv = base + OFFS[i] * (d ? .8 : 1) + (R() - .5) * 3, sp = (R() - .5) * 4, col = COULEURS[R() * COULEURS.length | 0];
        const atk = Math.round((niv + sp) * 10) / 10, def = Math.round((niv - sp) * 10) / 10;
        const c = { id, nom, court, c1: col[0], c2: col[1], atk, def, tac: TAC[R() * TAC.length | 0], gf: Math.round(34 * 1.33 * Math.pow(atk / base, 2.1)), ga: Math.round(34 * 1.33 * Math.pow(base / def, 2.1)),
          pb: 100 + (R() * 30 | 0), budget: Math.round(20 * Math.exp((niv - 60) / 9)), pays: P.code, div: d };
        clubs[id] = c; ids.push(id); id++;
      }
      ligues[P.code].push(ids);
    }
  }
  return { clubs, ligues };
}

// sélections nationales et nationalités des nouveaux pays
for (const P of PAYS) if (!SELECTIONS[P.nat]) SELECTIONS[P.nat] = P.sel;
for (const P of PAYS) if (!NATIONS.includes(P.nat)) NATIONS.splice(NATIONS.indexOf('Autre'), 0, P.nat);
