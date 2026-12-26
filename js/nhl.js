// The three best players of each NHL team in the career. Each: number, name, first name, position, style, shoots left, [speed, hands, passing, shot, defence].
// Who they are is from this season's public scoring numbers, December 2026 (data/nhl.txt says which and from where); the skill numbers are this game's own estimates from them.
// NHLTable: the 32 teams in the order of the standings after the games of 23 December 2026, by the share of points won.
// Built by data/nhl.py. Do not edit by hand.
(typeof window !== 'undefined' ? window : globalThis).NHLStars = {
"CAR": [
  [20, "Aho", "Sebastian", "C", "Playmaker", 1, 1.186, 1.205, 1.215, 1.167, 1.145],
  [53, "Blake", "Jackson", "W", "Playmaker", 0, 1.17, 1.193, 1.208, 1.138, 1.132],
  [52, "Kochetkov", "Pyotr", "G", "Goalie", 1, 1, 1, 1, 1, 1.168]],
"EDM": [
  [97, "McDavid", "Connor", "C", "Playmaker", 1, 1.229, 1.249, 1.27, 1.189, 1.182],
  [29, "Draisaitl", "Leon", "C", "Shooter", 1, 1.211, 1.203, 1.182, 1.256, 1.181],
  [2, "Bouchard", "Evan", "D", "Mover", 0, 1.212, 1.216, 1.228, 1.211, 1.198]],
"COL": [
  [8, "Makar", "Cale", "D", "Mover", 0, 1.191, 1.208, 1.219, 1.201, 1.186],
  [29, "MacKinnon", "Nathan", "C", "Playmaker", 0, 1.2, 1.21, 1.218, 1.156, 1.162],
  [62, "Lehkonen", "Artturi", "W", "Shooter", 1, 1.169, 1.175, 1.146, 1.203, 1.124]],
"MTL": [
  [14, "Suzuki", "Nick", "C", "Playmaker", 0, 1.176, 1.2, 1.203, 1.144, 1.129],
  [48, "Hutson", "Lane", "D", "Mover", 1, 1.185, 1.19, 1.213, 1.183, 1.168],
  [13, "Caufield", "Cole", "W", "Shooter", 0, 1.165, 1.154, 1.125, 1.197, 1.12]],
"FLA": [
  [19, "Matthew Tkachuk", "Matthew", "W", "Playmaker", 1, 1.181, 1.201, 1.22, 1.156, 1.14],
  [3, "Jones", "Seth", "D", "Mover", 0, 1.185, 1.192, 1.223, 1.193, 1.162],
  [8, "Brady Tkachuk", "Brady", "W", "Shooter", 1, 1.18, 1.166, 1.148, 1.206, 1.126]],
"NYR": [
  [23, "Fox", "Adam", "D", "Mover", 0, 1.184, 1.188, 1.221, 1.19, 1.17],
  [13, "Lafrenière", "Alexis", "W", "Shooter", 1, 1.171, 1.168, 1.147, 1.211, 1.143],
  [93, "Zibanejad", "Mika", "C", "Playmaker", 0, 1.164, 1.189, 1.197, 1.13, 1.127]],
"TOR": [
  [34, "Matthews", "Auston", "C", "Shooter", 1, 1.175, 1.174, 1.144, 1.213, 1.137],
  [88, "Nylander", "William", "W", "Shooter", 0, 1.153, 1.163, 1.141, 1.196, 1.119],
  [41, "Stolarz", "Anthony", "G", "Goalie", 1, 1, 1, 1, 1, 1.164]],
"VAN": [
  [40, "Pettersson", "Elias", "C", "Playmaker", 1, 1.171, 1.177, 1.204, 1.136, 1.117],
  [17, "Hronek", "Filip", "D", "Mover", 0, 1.176, 1.188, 1.204, 1.167, 1.145],
  [6, "Boeser", "Brock", "W", "Playmaker", 0, 1.155, 1.179, 1.196, 1.138, 1.121]],
"NJD": [
  [86, "Jack Hughes", "Jack", "C", "Playmaker", 1, 1.184, 1.201, 1.221, 1.167, 1.151],
  [43, "Luke Hughes", "Luke", "D", "Mover", 1, 1.174, 1.183, 1.197, 1.178, 1.161],
  [13, "Hischier", "Nico", "C", "Shooter", 1, 1.162, 1.166, 1.139, 1.212, 1.141]],
"MIN": [
  [43, "Hughes", "Quinn", "D", "Mover", 1, 1.201, 1.202, 1.228, 1.194, 1.188],
  [97, "Kaprizov", "Kirill", "W", "Playmaker", 1, 1.204, 1.219, 1.227, 1.163, 1.156],
  [12, "Boldy", "Matt", "W", "Playmaker", 1, 1.182, 1.194, 1.203, 1.149, 1.13]],
"OTT": [
  [35, "Ullmark", "Linus", "G", "Goalie", 1, 1, 1, 1, 1, 1.183],
  [18, "Stützle", "Tim", "C", "Shooter", 1, 1.17, 1.187, 1.158, 1.217, 1.137],
  [85, "Sanderson", "Jake", "D", "Mover", 1, 1.168, 1.17, 1.198, 1.166, 1.152]],
"VGK": [
  [93, "Marner", "Mitch", "W", "Playmaker", 0, 1.185, 1.206, 1.212, 1.15, 1.126],
  [9, "Eichel", "Jack", "C", "Playmaker", 0, 1.173, 1.205, 1.22, 1.153, 1.127],
  [61, "Stone", "Mark", "W", "Shooter", 0, 1.172, 1.166, 1.15, 1.206, 1.117]],
"DAL": [
  [21, "Robertson", "Jason", "W", "Shooter", 1, 1.188, 1.179, 1.163, 1.228, 1.137],
  [96, "Rantanen", "Mikko", "W", "Playmaker", 1, 1.19, 1.198, 1.207, 1.154, 1.142],
  [53, "Johnston", "Wyatt", "C", "Shooter", 0, 1.179, 1.189, 1.146, 1.227, 1.136]],
"NSH": [
  [59, "Josi", "Roman", "D", "Mover", 1, 1.193, 1.202, 1.208, 1.192, 1.17],
  [9, "Forsberg", "Filip", "W", "Playmaker", 0, 1.176, 1.195, 1.206, 1.152, 1.142],
  [91, "Stamkos", "Steven", "C", "Shooter", 0, 1.177, 1.18, 1.149, 1.215, 1.146]],
"TBL": [
  [86, "Kucherov", "Nikita", "W", "Playmaker", 1, 1.175, 1.206, 1.225, 1.156, 1.144],
  [74, "Carlson", "John", "D", "Mover", 0, 1.184, 1.178, 1.202, 1.184, 1.149],
  [59, "Guentzel", "Jake", "W", "Shooter", 1, 1.177, 1.175, 1.148, 1.22, 1.125]],
"STL": [
  [30, "Hofer", "Joel", "G", "Goalie", 1, 1, 1, 1, 1, 1.179],
  [18, "Thomas", "Robert", "C", "Playmaker", 0, 1.171, 1.186, 1.217, 1.147, 1.145],
  [6, "Broberg", "Philip", "D", "Mover", 1, 1.166, 1.184, 1.198, 1.18, 1.153]],
"BUF": [
  [26, "Dahlin", "Rasmus", "D", "Mover", 1, 1.185, 1.188, 1.214, 1.181, 1.171],
  [6, "Benson", "Zach", "W", "Playmaker", 1, 1.172, 1.202, 1.207, 1.143, 1.138],
  [72, "Thompson", "Tage", "C", "Shooter", 0, 1.187, 1.172, 1.146, 1.217, 1.133]],
"NYI": [
  [48, "Schaefer", "Matthew", "D", "Mover", 1, 1.191, 1.188, 1.21, 1.175, 1.169],
  [30, "Sorokin", "Ilya", "G", "Goalie", 1, 1, 1, 1, 1, 1.177],
  [14, "Horvat", "Bo", "C", "Shooter", 1, 1.159, 1.154, 1.146, 1.209, 1.12]],
"UTA": [
  [98, "Sergachev", "Mikhail", "D", "Mover", 1, 1.179, 1.186, 1.2, 1.183, 1.167],
  [92, "Cooley", "Logan", "C", "Shooter", 1, 1.176, 1.181, 1.16, 1.22, 1.131],
  [9, "Keller", "Clayton", "W", "Playmaker", 1, 1.173, 1.193, 1.208, 1.142, 1.123]],
"WSH": [
  [44, "Hutson", "Cole", "D", "Mover", 1, 1.183, 1.191, 1.217, 1.181, 1.169],
  [6, "Chychrun", "Jakob", "D", "Mover", 1, 1.174, 1.173, 1.197, 1.174, 1.149],
  [9, "Leonard", "Ryan", "W", "Shooter", 0, 1.171, 1.163, 1.145, 1.204, 1.116]],
"WPG": [
  [81, "Connor", "Kyle", "W", "Shooter", 1, 1.174, 1.188, 1.156, 1.223, 1.152],
  [55, "Scheifele", "Mark", "C", "Playmaker", 0, 1.181, 1.187, 1.204, 1.151, 1.142],
  [44, "Morrissey", "Josh", "D", "Mover", 1, 1.169, 1.182, 1.188, 1.173, 1.148]],
"BOS": [
  [88, "Pastrnak", "David", "W", "Playmaker", 0, 1.182, 1.203, 1.214, 1.141, 1.127],
  [73, "McAvoy", "Charlie", "D", "Mover", 0, 1.173, 1.19, 1.199, 1.176, 1.153],
  [39, "Geekie", "Morgan", "C", "Playmaker", 0, 1.177, 1.18, 1.204, 1.126, 1.116]],
"CBJ": [
  [8, "Werenski", "Zach", "D", "Mover", 1, 1.194, 1.2, 1.206, 1.181, 1.163],
  [91, "Johnson", "Kent", "C", "Playmaker", 1, 1.164, 1.187, 1.191, 1.13, 1.128],
  [3, "Coyle", "Charlie", "C", "Shooter", 0, 1.145, 1.161, 1.137, 1.196, 1.119]],
"SEA": [
  [62, "Montour", "Brandon", "D", "Mover", 0, 1.179, 1.18, 1.207, 1.171, 1.161],
  [7, "Eberle", "Jordan", "W", "Shooter", 0, 1.158, 1.161, 1.144, 1.203, 1.129],
  [10, "Beniers", "Matty", "C", "Shooter", 1, 1.164, 1.151, 1.137, 1.207, 1.126]],
"SJS": [
  [71, "Celebrini", "Macklin", "C", "Playmaker", 1, 1.193, 1.208, 1.235, 1.159, 1.144],
  [9, "Orlov", "Dmitry", "D", "Mover", 1, 1.17, 1.164, 1.185, 1.164, 1.151],
  [41, "Stenberg", "Ivar", "W", "Shooter", 1, 1.164, 1.163, 1.136, 1.204, 1.12]],
"ANA": [
  [2, "LaCombe", "Jackson", "D", "Mover", 1, 1.178, 1.191, 1.222, 1.185, 1.174],
  [61, "Gauthier", "Cutter", "W", "Shooter", 1, 1.187, 1.171, 1.162, 1.224, 1.138],
  [45, "Sennecke", "Beckett", "W", "Shooter", 0, 1.181, 1.177, 1.161, 1.21, 1.143]],
"PHI": [
  [9, "Drysdale", "Jamie", "D", "Mover", 0, 1.168, 1.172, 1.188, 1.175, 1.145],
  [39, "Michkov", "Matvei", "W", "Shooter", 1, 1.158, 1.159, 1.132, 1.205, 1.113],
  [86, "Barkey", "Denver", "C", "Playmaker", 1, 1.157, 1.175, 1.188, 1.12, 1.112]],
"LAK": [
  [10, "Panarin", "Artemi", "W", "Playmaker", 0, 1.196, 1.201, 1.217, 1.163, 1.138],
  [14, "Laferriere", "Alex", "W", "Shooter", 0, 1.167, 1.169, 1.152, 1.215, 1.132],
  [9, "Kempe", "Adrian", "W", "Playmaker", 1, 1.172, 1.19, 1.197, 1.132, 1.125]],
"DET": [
  [23, "Raymond", "Lucas", "W", "Playmaker", 0, 1.172, 1.189, 1.203, 1.14, 1.128],
  [53, "Seider", "Moritz", "D", "Mover", 0, 1.163, 1.173, 1.201, 1.159, 1.15],
  [93, "DeBrincat", "Alex", "W", "Shooter", 0, 1.167, 1.153, 1.13, 1.196, 1.13]],
"PIT": [
  [65, "Karlsson", "Erik", "D", "Mover", 0, 1.177, 1.185, 1.207, 1.179, 1.171],
  [71, "Malkin", "Evgeni", "C", "Playmaker", 1, 1.167, 1.192, 1.212, 1.131, 1.126],
  [87, "Crosby", "Sidney", "C", "Shooter", 1, 1.147, 1.158, 1.127, 1.198, 1.123]],
"CGY": [
  [71, "Nemec", "Simon", "D", "Stopper", 0, 1.14, 1.141, 1.143, 1.163, 1.187],
  [86, "Farabee", "Joel", "W", "Shooter", 1, 1.149, 1.166, 1.139, 1.205, 1.111],
  [27, "Coronato", "Matt", "W", "Playmaker", 0, 1.146, 1.178, 1.177, 1.125, 1.105]],
"CHI": [
  [98, "Bedard", "Connor", "C", "Playmaker", 0, 1.172, 1.191, 1.21, 1.145, 1.13],
  [6, "Rinzel", "Sam", "D", "Mover", 0, 1.171, 1.177, 1.2, 1.159, 1.149],
  [80, "Kantserov", "Roman", "W", "Shooter", 1, 1.155, 1.161, 1.13, 1.194, 1.113]]
};
(typeof window !== 'undefined' ? window : globalThis).NHLTable = 'CAR EDM NJD MIN COL OTT VGK DAL FLA NSH TBL STL BUF NYI MTL UTA WSH WPG NYR BOS CBJ SEA SJS ANA PHI LAK DET PIT CGY CHI TOR VAN'.split(' ');
