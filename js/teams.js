// Two made-up clubs named after Finnish lakes. Edit names, numbers and ratings freely: 1.0 is an average pro.
(function (root) {
'use strict';
const P = (num, name, speed, hand, pass, shot, def, left) => ({ num, name, speed, hand, pass, shot, def, left: !!left });
root.HockeyTeams = [
  {
    name: 'Saimaa', short: 'SAI', color: '#8a1738', dark: '#4a0a1d', trim: '#a9dcee', kit: { body: '#8a1738', dark: '#5a0d23', trim: '#a9dcee', light: '#ffffff', num: '#ffffff', pants: '#2b0a14', helmet: '#6d102b', glove: '#3a0a18' },
    lines: [
      [P(19, 'Hautala', 1.05, 1.06, 1.05, 1.05, 0.95, 1), P(8, 'Korpela', 1.03, 1.08, 1.1, 1.03, 1.02, 1), P(27, 'Vesterinen', 1.02, 1.03, 1.02, 1.09, 0.95)],
      [P(14, 'Lammi', 1.03, 1.0, 1.0, 1.02, 1.0, 1), P(21, 'Pesola', 1.0, 1.03, 1.04, 0.98, 1.05, 1), P(88, 'Tervonen', 1.04, 1.02, 0.99, 1.02, 0.96)],
      [P(41, 'Rannikko', 0.99, 0.97, 0.97, 0.98, 1.05, 1), P(13, 'Kettula', 0.98, 0.98, 1.0, 0.97, 1.07), P(36, 'Suominen', 1.0, 0.96, 0.96, 1.0, 1.03)]
    ],
    pairs: [[P(5, 'Heikura', 1.0, 1.0, 1.05, 1.02, 1.07, 1), P(44, 'Järvelä', 1.01, 1.02, 1.06, 1.05, 1.02)], [P(3, 'Moilala', 0.97, 0.96, 0.99, 1.0, 1.08, 1), P(24, 'Tuomela', 0.98, 0.98, 1.01, 1.0, 1.04)], [P(7, 'Aittola', 0.96, 0.95, 0.98, 0.98, 1.05, 1), P(55, 'Kuusela', 0.97, 0.97, 0.98, 1.03, 1.02)]],
    goalie: P(31, 'Ojanen', 1.02, 1, 1, 1, 1.03, 1)
  },
  {
    name: 'Inari', short: 'INA', color: '#1d6f8f', dark: '#124b62', trim: '#ffffff', kit: { white: true, body: '#f3f5f7', dark: '#b9c4ce', trim: '#1d6f8f', light: '#16324a', num: '#16324a', pants: '#16324a', helmet: '#eef1f4', glove: '#16324a' },
    lines: [
      [P(11, 'Morottaja', 1.05, 1.05, 1.03, 1.06, 0.96, 1), P(9, 'Aikio-Lehto', 1.04, 1.07, 1.08, 1.02, 1.0, 1), P(72, 'Kiviniitty', 1.02, 1.02, 1.03, 1.07, 0.97)],
      [P(16, 'Sarre', 1.02, 1.01, 1.0, 1.0, 1.01, 1), P(25, 'Palojärvi', 1.01, 1.02, 1.03, 0.99, 1.04, 1), P(18, 'Mattus', 1.05, 1.0, 0.98, 1.02, 0.97)],
      [P(33, 'Hietajoki', 0.98, 0.97, 0.98, 0.98, 1.05, 1), P(20, 'Seppänen', 0.99, 0.98, 1.0, 0.97, 1.06), P(28, 'Lohiniva', 1.0, 0.96, 0.97, 1.01, 1.02)]
    ],
    pairs: [[P(4, 'Valle', 1.01, 1.0, 1.04, 1.01, 1.06, 1), P(47, 'Riutula', 1.0, 1.01, 1.05, 1.04, 1.03)], [P(6, 'Angeli', 0.98, 0.97, 1.0, 1.0, 1.06, 1), P(23, 'Kaamanen', 0.97, 0.97, 1.0, 1.01, 1.05)], [P(2, 'Partakko', 0.96, 0.96, 0.98, 0.99, 1.06, 1), P(58, 'Nellimö', 0.97, 0.96, 0.98, 1.02, 1.02)]],
    goalie: P(35, 'Nuorgam', 1.01, 1, 1, 1, 1.02, 1)
  }
];
})(typeof window !== 'undefined' ? window : globalThis);
