import { ScenarioId } from '../types/game';

export interface FamilyRelativeDef {
  name: string;
  age: number;
  gender: 'male' | 'female';
  isAlive?: boolean;
  role?: 'heir' | 'civilian' | 'general' | 'minister';
}

export interface RealLeaderFamilyDef {
  spouse?: FamilyRelativeDef;
  father?: FamilyRelativeDef;
  mother?: FamilyRelativeDef;
  paternalGrandfather?: FamilyRelativeDef;
  paternalGrandmother?: FamilyRelativeDef;
  maternalGrandfather?: FamilyRelativeDef;
  maternalGrandmother?: FamilyRelativeDef;
  children?: FamilyRelativeDef[];
}

export const REAL_LEADER_FAMILIES_BY_NAME: Record<string, RealLeaderFamilyDef> = {
  // === 2026 MODERN WORLD LEADERS ===
  'Recep Tayyip Erdoğan': {
    spouse: { name: 'Emine Erdoğan', age: 70, gender: 'female', isAlive: true },
    father: { name: 'Ahmet Erdoğan', age: 83, gender: 'male', isAlive: false },
    mother: { name: 'Tenzile Erdoğan', age: 87, gender: 'female', isAlive: false },
    paternalGrandfather: { name: 'Tayyip Bakatlı', age: 74, gender: 'male', isAlive: false },
    paternalGrandmother: { name: 'Havva Erdoğan', age: 72, gender: 'female', isAlive: false },
    children: [
      { name: 'Ahmet Burak Erdoğan', age: 46, gender: 'male', role: 'heir' },
      { name: 'Necmettin Bilal Erdoğan', age: 44, gender: 'male', role: 'civilian' },
      { name: 'Esra Erdoğan', age: 42, gender: 'female', role: 'civilian' },
      { name: 'Sümeyye Erdoğan', age: 40, gender: 'female', role: 'civilian' },
    ],
  },
  'Özgür Özel': {
    spouse: { name: 'Didem Özel', age: 51, gender: 'female', isAlive: true },
    father: { name: 'Talat Özel', age: 79, gender: 'male', isAlive: true },
    mother: { name: 'Şükran Özel', age: 76, gender: 'female', isAlive: true },
    children: [{ name: 'İpek Özel', age: 24, gender: 'female', role: 'heir' }],
  },
  'Donald Trump': {
    spouse: { name: 'Melania Trump', age: 55, gender: 'female', isAlive: true },
    father: { name: 'Fred Trump', age: 93, gender: 'male', isAlive: false },
    mother: { name: 'Mary Anne MacLeod', age: 88, gender: 'female', isAlive: false },
    paternalGrandfather: { name: 'Frederick Trump', age: 49, gender: 'male', isAlive: false },
    paternalGrandmother: { name: 'Elizabeth Christ Trump', age: 85, gender: 'female', isAlive: false },
    children: [
      { name: 'Donald Trump Jr.', age: 48, gender: 'male', role: 'heir' },
      { name: 'Ivanka Trump', age: 44, gender: 'female', role: 'minister' },
      { name: 'Eric Trump', age: 42, gender: 'male', role: 'civilian' },
      { name: 'Barron Trump', age: 19, gender: 'male', role: 'civilian' },
    ],
  },
  'Kamala Harris': {
    spouse: { name: 'Doug Emhoff', age: 61, gender: 'male', isAlive: true },
    father: { name: 'Donald J. Harris', age: 87, gender: 'male', isAlive: true },
    mother: { name: 'Shyamala Gopalan', age: 70, gender: 'female', isAlive: false },
    children: [
      { name: 'Cole Emhoff', age: 31, gender: 'male', role: 'civilian' },
      { name: 'Ella Emhoff', age: 26, gender: 'female', role: 'civilian' },
    ],
  },
  'Vladimir Putin': {
    father: { name: 'Vladimir Spiridonovich Putin', age: 88, gender: 'male', isAlive: false },
    mother: { name: 'Maria Ivanovna Shelomova', age: 87, gender: 'female', isAlive: false },
    paternalGrandfather: { name: 'Spiridon Putin', age: 86, gender: 'male', isAlive: false },
    children: [
      { name: 'Maria Vorontsova', age: 40, gender: 'female', role: 'heir' },
      { name: 'Katerina Tikhonova', age: 39, gender: 'female', role: 'civilian' },
    ],
  },
  'Dmitri Medvedev': {
    spouse: { name: 'Svetlana Medvedeva', age: 60, gender: 'female', isAlive: true },
    father: { name: 'Anatoly Medvedev', age: 78, gender: 'male', isAlive: false },
    mother: { name: 'Yulia Medvedeva', age: 86, gender: 'female', isAlive: true },
    children: [{ name: 'Ilya Medvedev', age: 30, gender: 'male', role: 'heir' }],
  },
  'Xi Jinping': {
    spouse: { name: 'Peng Liyuan', age: 63, gender: 'female', isAlive: true },
    father: { name: 'Xi Zhongxun', age: 88, gender: 'male', isAlive: false },
    mother: { name: 'Qi Xin', age: 99, gender: 'female', isAlive: true },
    children: [{ name: 'Xi Mingze', age: 33, gender: 'female', role: 'heir' }],
  },
  'Keir Starmer': {
    spouse: { name: 'Victoria Starmer', age: 52, gender: 'female', isAlive: true },
    father: { name: 'Rodney Starmer', age: 84, gender: 'male', isAlive: false },
    mother: { name: 'Josephine Baker', age: 74, gender: 'female', isAlive: false },
    children: [
      { name: 'Toby Starmer', age: 17, gender: 'male', role: 'heir' },
      { name: 'Nora Starmer', age: 15, gender: 'female', role: 'civilian' },
    ],
  },
  'Emmanuel Macron': {
    spouse: { name: 'Brigitte Macron', age: 72, gender: 'female', isAlive: true },
    father: { name: 'Jean-Michel Macron', age: 75, gender: 'male', isAlive: true },
    mother: { name: 'Françoise Noguès', age: 75, gender: 'female', isAlive: true },
  },
  'Friedrich Merz': {
    spouse: { name: 'Charlotte Merz', age: 64, gender: 'female', isAlive: true },
    father: { name: 'Joachim Merz', age: 100, gender: 'male', isAlive: true },
    mother: { name: 'Paula Sauvigny', age: 97, gender: 'female', isAlive: true },
    children: [
      { name: 'Philippe Merz', age: 44, gender: 'male', role: 'heir' },
      { name: 'Constanze Merz', age: 42, gender: 'female', role: 'civilian' },
      { name: 'Carola Merz', age: 40, gender: 'female', role: 'civilian' },
    ],
  },
  'Olaf Scholz': {
    spouse: { name: 'Britta Ernst', age: 64, gender: 'female', isAlive: true },
    father: { name: 'Gerhard Scholz', age: 92, gender: 'male', isAlive: true },
    mother: { name: 'Christel Scholz', age: 90, gender: 'female', isAlive: true },
  },
  'Giorgia Meloni': {
    father: { name: 'Francesco Meloni', age: 74, gender: 'male', isAlive: false },
    mother: { name: 'Anna Paratore', age: 73, gender: 'female', isAlive: true },
    children: [{ name: 'Ginevra Giambruno', age: 9, gender: 'female', role: 'heir' }],
  },
  'Pedro Sánchez': {
    spouse: { name: 'Begoña Gómez', age: 51, gender: 'female', isAlive: true },
    father: { name: 'Pedro Sánchez Fernández', age: 82, gender: 'male', isAlive: true },
    mother: { name: 'Magdalena Pérez-Castejón', age: 80, gender: 'female', isAlive: true },
    children: [
      { name: 'Ainhoa Sánchez', age: 20, gender: 'female', role: 'heir' },
      { name: 'Carlota Sánchez', age: 18, gender: 'female', role: 'civilian' },
    ],
  },
  'Volodymyr Zelenskyy': {
    spouse: { name: 'Olena Zelenska', age: 47, gender: 'female', isAlive: true },
    father: { name: 'Oleksandr Zelenskyy', age: 78, gender: 'male', isAlive: true },
    mother: { name: 'Rimma Zelenska', age: 75, gender: 'female', isAlive: true },
    children: [
      { name: 'Oleksandra Zelenska', age: 21, gender: 'female', role: 'heir' },
      { name: 'Kyrylo Zelenskyy', age: 13, gender: 'male', role: 'civilian' },
    ],
  },
  'Luiz Inácio Lula da Silva': {
    spouse: { name: 'Rosângela Lula da Silva', age: 59, gender: 'female', isAlive: true },
    father: { name: 'Aristides Inácio da Silva', age: 67, gender: 'male', isAlive: false },
    mother: { name: 'Eurídice Ferreira de Mello', age: 64, gender: 'female', isAlive: false },
    children: [
      { name: 'Marcos Cláudio Lula da Silva', age: 54, gender: 'male', role: 'heir' },
      { name: 'Lurian Cordeiro Lula da Silva', age: 51, gender: 'female', role: 'civilian' },
      { name: 'Fábio Luís Lula da Silva', age: 50, gender: 'male', role: 'civilian' },
      { name: 'Luís Cláudio Lula da Silva', age: 40, gender: 'male', role: 'civilian' },
    ],
  },
  'Narendra Modi': {
    spouse: { name: 'Jashodaben Modi', age: 74, gender: 'female', isAlive: true },
    father: { name: 'Damodardas Mulchand Modi', age: 74, gender: 'male', isAlive: false },
    mother: { name: 'Hiraben Modi', age: 99, gender: 'female', isAlive: false },
  },
  'Shigeru Ishiba': {
    spouse: { name: 'Yoshiko Ishiba', age: 69, gender: 'female', isAlive: true },
    father: { name: 'Jiro Ishiba', age: 73, gender: 'male', isAlive: false },
    mother: { name: 'Kazuko Ishiba', age: 88, gender: 'female', isAlive: false },
  },
  'Mark Carney': {
    spouse: { name: 'Diana Fox Carney', age: 60, gender: 'female', isAlive: true },
    father: { name: 'Robert Carney', age: 75, gender: 'male', isAlive: false },
    mother: { name: 'Verlie Carney', age: 82, gender: 'female', isAlive: false },
    children: [
      { name: 'Cleo Carney', age: 29, gender: 'female', role: 'heir' },
      { name: 'Tess Carney', age: 27, gender: 'female', role: 'civilian' },
      { name: 'Amelia Carney', age: 25, gender: 'female', role: 'civilian' },
      { name: 'Sasha Carney', age: 23, gender: 'female', role: 'civilian' },
    ],
  },
  'Anthony Albanese': {
    spouse: { name: 'Jodie Haydon', age: 47, gender: 'female', isAlive: true },
    father: { name: 'Carlo Albanese', age: 75, gender: 'male', isAlive: false },
    mother: { name: 'Maryanne Ellery', age: 65, gender: 'female', isAlive: false },
    children: [{ name: 'Nathan Albanese', age: 25, gender: 'male', role: 'heir' }],
  },
  'Claudia Sheinbaum': {
    spouse: { name: 'Jesús María Tarriba', age: 63, gender: 'male', isAlive: true },
    father: { name: 'Carlos Sheinbaum Yoselevitz', age: 80, gender: 'male', isAlive: false },
    mother: { name: 'Annie Pardo Cemo', age: 85, gender: 'female', isAlive: true },
    children: [
      { name: 'Mariana Imaz Sheinbaum', age: 37, gender: 'female', role: 'heir' },
      { name: 'Rodrigo Imaz Alarcón', age: 43, gender: 'male', role: 'civilian' },
    ],
  },
  'Javier Milei': {
    father: { name: 'Norberto Milei', age: 83, gender: 'male', isAlive: true },
    mother: { name: 'Alicia Lucich', age: 79, gender: 'female', isAlive: true },
  },
  'İlham Aliyev': {
    spouse: { name: 'Mehriban Aliyeva', age: 61, gender: 'female', isAlive: true },
    father: { name: 'Heydar Aliyev', age: 80, gender: 'male', isAlive: false },
    mother: { name: 'Zarifa Aliyeva', age: 61, gender: 'female', isAlive: false },
    children: [
      { name: 'Leyla Aliyeva', age: 40, gender: 'female', role: 'civilian' },
      { name: 'Arzu Aliyeva', age: 36, gender: 'female', role: 'civilian' },
      { name: 'Heydar Aliyev Jr.', age: 28, gender: 'male', role: 'heir' },
    ],
  },
  'Benjamin Netanyahu': {
    spouse: { name: 'Sara Netanyahu', age: 67, gender: 'female', isAlive: true },
    father: { name: 'Benzion Netanyahu', age: 102, gender: 'male', isAlive: false },
    mother: { name: 'Cela Segal', age: 88, gender: 'female', isAlive: false },
    children: [
      { name: 'Noa Netanyahu-Roth', age: 47, gender: 'female', role: 'civilian' },
      { name: 'Yair Netanyahu', age: 34, gender: 'male', role: 'heir' },
      { name: 'Avner Netanyahu', age: 31, gender: 'male', role: 'civilian' },
    ],
  },
  'Viktor Orbán': {
    spouse: { name: 'Anikó Lévai', age: 62, gender: 'female', isAlive: true },
    father: { name: 'Győző Orbán', age: 85, gender: 'male', isAlive: true },
    mother: { name: 'Erzsébet Sípos', age: 82, gender: 'female', isAlive: true },
    children: [
      { name: 'Ráhel Orbán', age: 36, gender: 'female', role: 'civilian' },
      { name: 'Gáspár Orbán', age: 34, gender: 'male', role: 'heir' },
      { name: 'Sára Orbán', age: 31, gender: 'female', role: 'civilian' },
      { name: 'Róza Orbán', age: 25, gender: 'female', role: 'civilian' },
    ],
  },
  'Donald Tusk': {
    spouse: { name: 'Małgorzata Tusk', age: 68, gender: 'female', isAlive: true },
    father: { name: 'Donald Tusk Sr.', age: 42, gender: 'male', isAlive: false },
    mother: { name: 'Ewa Tusk', age: 75, gender: 'female', isAlive: false },
    children: [
      { name: 'Michał Tusk', age: 43, gender: 'male', role: 'heir' },
      { name: 'Katarzyna Tusk', age: 38, gender: 'female', role: 'civilian' },
    ],
  },
  'Abdel Fattah el-Sisi': {
    spouse: { name: 'Entissar Amer', age: 69, gender: 'female', isAlive: true },
    father: { name: 'Saeed Hussein el-Sisi', age: 78, gender: 'male', isAlive: false },
    mother: { name: 'Soad Ibrahim Mohamed', age: 81, gender: 'female', isAlive: false },
    children: [
      { name: 'Mahmoud el-Sisi', age: 43, gender: 'male', role: 'heir' },
      { name: 'Mostafa el-Sisi', age: 41, gender: 'male', role: 'civilian' },
      { name: 'Hassan el-Sisi', age: 38, gender: 'male', role: 'civilian' },
      { name: 'Aya el-Sisi', age: 35, gender: 'female', role: 'civilian' },
    ],
  },
  'Mohammed bin Salman': {
    spouse: { name: 'Sara bint Mashoor Al Saud', age: 40, gender: 'female', isAlive: true },
    father: { name: 'Salman bin Abdulaziz Al Saud', age: 90, gender: 'male', isAlive: true },
    mother: { name: 'Fahda bint Falah Al Hithlain', age: 60, gender: 'female', isAlive: true },
    paternalGrandfather: { name: 'Abdulaziz Al Saud', age: 78, gender: 'male', isAlive: false },
    children: [
      { name: 'Salman bin Mohammed Al Saud', age: 17, gender: 'male', role: 'heir' },
      { name: 'Mashoor bin Mohammed Al Saud', age: 15, gender: 'male', role: 'civilian' },
      { name: 'Fahda bint Mohammed Al Saud', age: 13, gender: 'female', role: 'civilian' },
      { name: 'Noura bint Mohammed Al Saud', age: 11, gender: 'female', role: 'civilian' },
    ],
  },
  'Tamim bin Hamad Al Thani': {
    spouse: { name: 'Jawaher bint Hamad Al Thani', age: 41, gender: 'female', isAlive: true },
    father: { name: 'Hamad bin Khalifa Al Thani', age: 74, gender: 'male', isAlive: true },
    mother: { name: 'Moza bint Nasser', age: 66, gender: 'female', isAlive: true },
    children: [
      { name: 'Al Mayassa bint Tamim', age: 20, gender: 'female', role: 'civilian' },
      { name: 'Hamad bin Tamim Al Thani', age: 17, gender: 'male', role: 'heir' },
      { name: 'Aisha bint Tamim', age: 15, gender: 'female', role: 'civilian' },
      { name: 'Jassim bin Tamim Al Thani', age: 13, gender: 'male', role: 'civilian' },
    ],
  },
  'Mohamed bin Zayed Al Nahyan': {
    spouse: { name: 'Salama bint Hamdan Al Nahyan', age: 58, gender: 'female', isAlive: true },
    father: { name: 'Zayed bin Sultan Al Nahyan', age: 86, gender: 'male', isAlive: false },
    mother: { name: 'Fatima bint Mubarak Al Ketbi', age: 84, gender: 'female', isAlive: true },
    children: [
      { name: 'Khalid bin Mohamed Al Nahyan', age: 44, gender: 'male', role: 'heir' },
      { name: 'Theyab bin Mohamed Al Nahyan', age: 38, gender: 'male', role: 'minister' },
      { name: 'Mariam bint Mohamed Al Nahyan', age: 42, gender: 'female', role: 'civilian' },
      { name: 'Shamsa bint Mohamed Al Nahyan', age: 40, gender: 'female', role: 'civilian' },
    ],
  },
  'Ferdinand Marcos Jr.': {
    spouse: { name: 'Liza Araneta Marcos', age: 66, gender: 'female', isAlive: true },
    father: { name: 'Ferdinand Marcos', age: 72, gender: 'male', isAlive: false },
    mother: { name: 'Imelda Marcos', age: 96, gender: 'female', isAlive: true },
    children: [
      { name: 'Sandro Marcos', age: 31, gender: 'male', role: 'heir' },
      { name: 'Simon Marcos', age: 30, gender: 'male', role: 'civilian' },
      { name: 'Vincent Marcos', age: 28, gender: 'male', role: 'civilian' },
    ],
  },
  'Prabowo Subianto': {
    father: { name: 'Sumitro Djojohadikusumo', age: 83, gender: 'male', isAlive: false },
    mother: { name: 'Dora Marie Sigar', age: 87, gender: 'female', isAlive: false },
    children: [{ name: 'Didit Hediprasetyo', age: 41, gender: 'male', role: 'heir' }],
  },
  'Shehbaz Sharif': {
    spouse: { name: 'Nusrat Shehbaz', age: 68, gender: 'female', isAlive: true },
    father: { name: 'Muhammad Sharif', age: 85, gender: 'male', isAlive: false },
    mother: { name: 'Shamim Akhtar', age: 90, gender: 'female', isAlive: false },
    children: [
      { name: 'Hamza Shehbaz', age: 51, gender: 'male', role: 'heir' },
      { name: 'Suleman Shehbaz', age: 43, gender: 'male', role: 'civilian' },
      { name: 'Javeria Shehbaz', age: 45, gender: 'female', role: 'civilian' },
      { name: 'Rabia Imran', age: 41, gender: 'female', role: 'civilian' },
    ],
  },
  'Cyril Ramaphosa': {
    spouse: { name: 'Tshepo Motsepe', age: 72, gender: 'female', isAlive: true },
    father: { name: 'Samuel Ramaphosa', age: 70, gender: 'male', isAlive: false },
    mother: { name: 'Erdmuth Ramaphosa', age: 85, gender: 'female', isAlive: false },
    children: [
      { name: 'Andile Ramaphosa', age: 43, gender: 'male', role: 'heir' },
      { name: 'Tumelo Ramaphosa', age: 35, gender: 'male', role: 'civilian' },
      { name: 'Keneilwe Ramaphosa', age: 33, gender: 'female', role: 'civilian' },
      { name: 'Mashudu Ramaphosa', age: 30, gender: 'female', role: 'civilian' },
    ],
  },
  'Lee Jae-myung': {
    spouse: { name: 'Kim Hye-kyung', age: 59, gender: 'female', isAlive: true },
    father: { name: 'Lee Kyung-hee', age: 59, gender: 'male', isAlive: false },
    mother: { name: 'Koo Ho-myung', age: 88, gender: 'female', isAlive: false },
    children: [
      { name: 'Lee Dong-ho', age: 33, gender: 'male', role: 'heir' },
      { name: 'Lee Yoon-ho', age: 32, gender: 'male', role: 'civilian' },
    ],
  },
  'Kyriakos Mitsotakis': {
    spouse: { name: 'Mareva Grabowski', age: 58, gender: 'female', isAlive: true },
    father: { name: 'Konstantinos Mitsotakis', age: 98, gender: 'male', isAlive: false },
    mother: { name: 'Marika Giannoukou', age: 81, gender: 'female', isAlive: false },
    children: [
      { name: 'Sofia Mitsotaki', age: 28, gender: 'female', role: 'civilian' },
      { name: 'Konstantinos Mitsotakis Jr.', age: 27, gender: 'male', role: 'heir' },
      { name: 'Daphne Mitsotaki', age: 22, gender: 'female', role: 'civilian' },
    ],
  },
  'Aleksandar Vučić': {
    spouse: { name: 'Tamara Đukanović', age: 44, gender: 'female', isAlive: true },
    father: { name: 'Anđelko Vučić', age: 84, gender: 'male', isAlive: true },
    mother: { name: 'Angelina Vučić', age: 81, gender: 'female', isAlive: true },
    children: [
      { name: 'Danilo Vučić', age: 28, gender: 'male', role: 'heir' },
      { name: 'Milica Vučić', age: 23, gender: 'female', role: 'civilian' },
      { name: 'Vukan Vučić', age: 8, gender: 'male', role: 'civilian' },
    ],
  },
  'Ulf Kristersson': {
    spouse: { name: 'Birgitta Ed', age: 57, gender: 'female', isAlive: true },
    father: { name: 'Lars Kristersson', age: 75, gender: 'male', isAlive: false },
    mother: { name: 'Karin Kristersson', age: 81, gender: 'female', isAlive: false },
    children: [
      { name: 'Siri Kristersson', age: 25, gender: 'female', role: 'heir' },
      { name: 'Signe Kristersson', age: 22, gender: 'female', role: 'civilian' },
      { name: 'Ellen Kristersson', age: 22, gender: 'female', role: 'civilian' },
    ],
  },
  'Mette Frederiksen': {
    spouse: { name: 'Bo Tengberg', age: 61, gender: 'male', isAlive: true },
    father: { name: 'Flemming Frederiksen', age: 76, gender: 'male', isAlive: true },
    mother: { name: 'Anette Frederiksen', age: 62, gender: 'female', isAlive: false },
    children: [
      { name: 'Ida Feline', age: 23, gender: 'female', role: 'heir' },
      { name: 'Magne Frederiksen', age: 19, gender: 'male', role: 'civilian' },
    ],
  },
  'Jonas Gahr Støre': {
    spouse: { name: 'Marit Slagsvold', age: 63, gender: 'female', isAlive: true },
    father: { name: 'Ulf Jonas Støre', age: 91, gender: 'male', isAlive: false },
    mother: { name: 'Unni Gahr', age: 88, gender: 'female', isAlive: false },
    children: [
      { name: 'Vetle Støre', age: 36, gender: 'male', role: 'heir' },
      { name: 'Magnus Støre', age: 34, gender: 'male', role: 'civilian' },
      { name: 'Gullik Støre', age: 30, gender: 'male', role: 'civilian' },
    ],
  },
  'Kim Jong-un': {
    spouse: { name: 'Ri Sol-ju', age: 36, gender: 'female', isAlive: true },
    father: { name: 'Kim Jong-il', age: 70, gender: 'male', isAlive: false },
    mother: { name: 'Ko Yong-hui', age: 51, gender: 'female', isAlive: false },
    paternalGrandfather: { name: 'Kim Il-sung', age: 82, gender: 'male', isAlive: false },
    paternalGrandmother: { name: 'Kim Jong-suk', age: 31, gender: 'female', isAlive: false },
    children: [{ name: 'Kim Ju-ae', age: 13, gender: 'female', role: 'heir' }],
  },
  'Ahmed al-Sharaa': {
    spouse: { name: 'Latifa al-Droubi', age: 40, gender: 'female', isAlive: true },
    father: { name: 'Hussein al-Sharaa', age: 80, gender: 'male', isAlive: true },
  },
  'Nikol Pashinyan': {
    spouse: { name: 'Anna Hakobyan', age: 47, gender: 'female', isAlive: true },
    father: { name: 'Vova Pashinyan', age: 80, gender: 'male', isAlive: false },
    mother: { name: 'Svetlana Pashinyan', age: 78, gender: 'female', isAlive: false },
    children: [
      { name: 'Mariam Pashinyan', age: 27, gender: 'female', role: 'civilian' },
      { name: 'Ashot Pashinyan', age: 25, gender: 'male', role: 'heir' },
      { name: 'Shushan Pashinyan', age: 18, gender: 'female', role: 'civilian' },
      { name: 'Arpi Pashinyan', age: 10, gender: 'female', role: 'civilian' },
    ],
  },
  'Kassym-Jomart Tokayev': {
    father: { name: 'Kemel Tokayev', age: 63, gender: 'male', isAlive: false },
    mother: { name: 'Turar Shabarbayeva', age: 67, gender: 'female', isAlive: false },
    children: [{ name: 'Timur Tokayev', age: 41, gender: 'male', role: 'heir' }],
  },
  'Shavkat Mirziyoyev': {
    spouse: { name: 'Ziroatkhon Hoshimova', age: 68, gender: 'female', isAlive: true },
    father: { name: 'Miromon Mirziyoyev', age: 80, gender: 'male', isAlive: false },
    mother: { name: 'Marifat Mirziyoyeva', age: 75, gender: 'female', isAlive: false },
    children: [
      { name: 'Saida Mirziyoyeva', age: 41, gender: 'female', role: 'minister' },
      { name: 'Shahnoza Mirziyoyeva', age: 39, gender: 'female', role: 'civilian' },
      { name: 'Miralisher Mirziyoyev', age: 16, gender: 'male', role: 'heir' },
    ],
  },
  'Anwar Ibrahim': {
    spouse: { name: 'Wan Azizah Wan Ismail', age: 73, gender: 'female', isAlive: true },
    father: { name: 'Ibrahim Abdul Rahman', age: 95, gender: 'male', isAlive: false },
    mother: { name: 'Che Yan Hamid Hussein', age: 76, gender: 'female', isAlive: false },
    children: [
      { name: 'Nurul Izzah Anwar', age: 45, gender: 'female', role: 'heir' },
      { name: 'Nurul Nuha Anwar', age: 42, gender: 'female', role: 'civilian' },
      { name: 'Ehsan Anwar', age: 39, gender: 'male', role: 'civilian' },
      { name: 'Nurul Ilham Anwar', age: 38, gender: 'female', role: 'civilian' },
    ],
  },
  'Gustavo Petro': {
    spouse: { name: 'Verónica Alcocer', age: 49, gender: 'female', isAlive: true },
    father: { name: 'Gustavo Petro Sierra', age: 82, gender: 'male', isAlive: true },
    mother: { name: 'Clara Nubia Urrego', age: 80, gender: 'female', isAlive: true },
    children: [
      { name: 'Nicolás Petro Burgos', age: 39, gender: 'male', role: 'civilian' },
      { name: 'Andrea Petro', age: 34, gender: 'female', role: 'civilian' },
      { name: 'Sofía Petro', age: 23, gender: 'female', role: 'heir' },
      { name: 'Antonella Petro', age: 17, gender: 'female', role: 'civilian' },
    ],
  },
  'Bola Tinubu': {
    spouse: { name: 'Oluremi Tinubu', age: 65, gender: 'female', isAlive: true },
    mother: { name: 'Abibatu Mogaji', age: 96, gender: 'female', isAlive: false },
    children: [
      { name: 'Folashade Tinubu-Ojo', age: 49, gender: 'female', role: 'civilian' },
      { name: 'Seyi Tinubu', age: 40, gender: 'male', role: 'heir' },
      { name: 'Zainab Tinubu', age: 37, gender: 'female', role: 'civilian' },
    ],
  },
  'William Ruto': {
    spouse: { name: 'Rachel Ruto', age: 57, gender: 'female', isAlive: true },
    father: { name: 'Daniel Cheruiyot', age: 72, gender: 'male', isAlive: false },
    mother: { name: 'Sarah Cheruiyot', age: 78, gender: 'female', isAlive: true },
    children: [
      { name: 'Nick Ruto', age: 34, gender: 'male', role: 'heir' },
      { name: 'June Ruto', age: 32, gender: 'female', role: 'civilian' },
      { name: 'Charlene Ruto', age: 32, gender: 'female', role: 'civilian' },
      { name: 'George Ruto', age: 28, gender: 'male', role: 'civilian' },
    ],
  },
  'Paul Kagame': {
    spouse: { name: 'Jeannette Kagame', age: 63, gender: 'female', isAlive: true },
    father: { name: 'Deogratias Rutagambwa', age: 52, gender: 'male', isAlive: false },
    mother: { name: 'Asteria Bisinda', age: 84, gender: 'female', isAlive: false },
    children: [
      { name: 'Ivan Cyomoro Kagame', age: 35, gender: 'male', role: 'heir' },
      { name: 'Ange Kagame', age: 32, gender: 'female', role: 'civilian' },
      { name: 'Ian Kagame', age: 29, gender: 'male', role: 'general' },
      { name: 'Brian Kagame', age: 27, gender: 'male', role: 'civilian' },
    ],
  },
  'Yoweri Museveni': {
    spouse: { name: 'Janet Museveni', age: 77, gender: 'female', isAlive: true },
    father: { name: 'Amos Kaguta', age: 96, gender: 'male', isAlive: false },
    mother: { name: 'Esteri Kokundeka', age: 85, gender: 'female', isAlive: false },
    children: [
      { name: 'Muhoozi Kainerugaba', age: 51, gender: 'male', role: 'heir' },
      { name: 'Natasha Karugire', age: 49, gender: 'female', role: 'civilian' },
      { name: 'Patience Rwabwogo', age: 47, gender: 'female', role: 'civilian' },
      { name: 'Diana Kamuntu', age: 45, gender: 'female', role: 'civilian' },
    ],
  },
  'Hassanal Bolkiah': {
    spouse: { name: 'Saleha Mohamed Alam', age: 79, gender: 'female', isAlive: true },
    father: { name: 'Omar Ali Saifuddien III', age: 71, gender: 'male', isAlive: false },
    mother: { name: 'Damit Abdul Rahman', age: 55, gender: 'female', isAlive: false },
    children: [
      { name: 'Al-Muhtadee Billah', age: 51, gender: 'male', role: 'heir' },
      { name: 'Abdul Malik Bolkiah', age: 42, gender: 'male', role: 'civilian' },
      { name: 'Abdul Mateen Bolkiah', age: 34, gender: 'male', role: 'general' },
      { name: 'Rashidah Sa’adatul Bolkiah', age: 56, gender: 'female', role: 'civilian' },
    ],
  },

  // === HISTORICAL LEADERS (1914 / 1920 / 1939) ===
  'Sultan V. Mehmed': {
    spouse: { name: 'Kamures Başkadınefendi', age: 59, gender: 'female', isAlive: true },
    father: { name: 'Sultan Abdülmecid I', age: 38, gender: 'male', isAlive: false },
    mother: { name: 'Gülcemal Kadınefendi', age: 25, gender: 'female', isAlive: false },
    children: [
      { name: 'Şehzade Mehmed Ziyaeddin', age: 40, gender: 'male', role: 'heir' },
      { name: 'Şehzade Necmeddin', age: 36, gender: 'male', role: 'civilian' },
      { name: 'Şehzade Ömer Hilmi', age: 28, gender: 'male', role: 'general' },
    ],
  },
  'İmparator I. Franz Joseph': {
    spouse: { name: 'İmparatoriçe Elisabeth (Sisi)', age: 60, gender: 'female', isAlive: false },
    father: { name: 'Arşidük Franz Karl', age: 75, gender: 'male', isAlive: false },
    mother: { name: 'Prenses Sophie (Bavyera)', age: 67, gender: 'female', isAlive: false },
    children: [
      { name: 'Arşidüşes Gisela', age: 58, gender: 'female', role: 'civilian' },
      { name: 'Arşidüşes Marie Valerie', age: 46, gender: 'female', role: 'civilian' },
    ],
  },
  'İmparator Taishō': {
    spouse: { name: 'İmparatoriçe Teimei', age: 30, gender: 'female', isAlive: true },
    father: { name: 'İmparator Meiji', age: 59, gender: 'male', isAlive: false },
    mother: { name: 'Yanagihara Naruko', age: 55, gender: 'female', isAlive: true },
    children: [
      { name: 'Veliaht Prens Hirohito', age: 13, gender: 'male', role: 'heir' },
      { name: 'Prens Chichibu', age: 12, gender: 'male', role: 'civilian' },
    ],
  },
  'İmparator Hirohito': {
    spouse: { name: 'İmparatoriçe Kōjun (Nagako)', age: 36, gender: 'female', isAlive: true },
    father: { name: 'İmparator Taishō', age: 47, gender: 'male', isAlive: false },
    mother: { name: 'İmparatoriçe Teimei', age: 55, gender: 'female', isAlive: true },
    children: [
      { name: 'Veliaht Prens Akihito', age: 5, gender: 'male', role: 'heir' },
      { name: 'Prens Masahito', age: 3, gender: 'male', role: 'civilian' },
    ],
  },
  'Enver Paşa': {
    spouse: { name: 'Naciye Sultan', age: 18, gender: 'female', isAlive: true },
    father: { name: 'Hacı Ahmet Paşa', age: 54, gender: 'male', isAlive: true },
    mother: { name: 'Ayşe Dilara Hanım', age: 50, gender: 'female', isAlive: true },
  },
  'Mustafa Kemal Paşa': {
    father: { name: 'Ali Rıza Efendi', age: 49, gender: 'male', isAlive: false },
    mother: { name: 'Zübeyde Hanım', age: 63, gender: 'female', isAlive: true },
    paternalGrandfather: { name: 'Kızıl Hafız Ahmet Efendi', age: 65, gender: 'male', isAlive: false },
    paternalGrandmother: { name: 'Ayşe Hanım', age: 68, gender: 'female', isAlive: false },
    maternalGrandfather: { name: 'Sofuzade Feyzullah Ağa', age: 70, gender: 'male', isAlive: false },
    maternalGrandmother: { name: 'Ayşe Molla', age: 66, gender: 'female', isAlive: false },
  },
  'Mustafa Kemal Atatürk': {
    father: { name: 'Ali Rıza Efendi', age: 49, gender: 'male', isAlive: false },
    mother: { name: 'Zübeyde Hanım', age: 63, gender: 'female', isAlive: true },
  },
  'İsmet İnönü': {
    spouse: { name: 'Mevhibe İnönü', age: 42, gender: 'female', isAlive: true },
    father: { name: 'Hacı Reşid Bey', age: 66, gender: 'male', isAlive: false },
    mother: { name: 'Cevriye Hanım', age: 74, gender: 'female', isAlive: true },
    children: [
      { name: 'Ömer İnönü', age: 15, gender: 'male', role: 'heir' },
      { name: 'Erdal İnönü', age: 13, gender: 'male', role: 'civilian' },
      { name: 'Özden Toker', age: 9, gender: 'female', role: 'civilian' },
    ],
  },
  'Kaiser Wilhelm II': {
    spouse: { name: 'Auguste Viktoria von Schleswig-Holstein', age: 55, gender: 'female', isAlive: true },
    father: { name: 'Kaiser Friedrich III', age: 56, gender: 'male', isAlive: false },
    mother: { name: 'Victoria (Prenses Royal)', age: 60, gender: 'female', isAlive: false },
    paternalGrandfather: { name: 'Kaiser Wilhelm I', age: 90, gender: 'male', isAlive: false },
    maternalGrandmother: { name: 'Kraliçe Victoria', age: 81, gender: 'female', isAlive: false },
    children: [
      { name: 'Prens Wilhelm', age: 32, gender: 'male', role: 'heir' },
      { name: 'Prens Eitel Friedrich', age: 31, gender: 'male', role: 'general' },
      { name: 'Prens Adalbert', age: 30, gender: 'male', role: 'civilian' },
      { name: 'Prenses Viktoria Luise', age: 21, gender: 'female', role: 'civilian' },
    ],
  },
  'Çar II. Nikolay': {
    spouse: { name: 'Çariçe Alexandra Feodorovna', age: 42, gender: 'female', isAlive: true },
    father: { name: 'Çar III. Aleksandr', age: 49, gender: 'male', isAlive: false },
    mother: { name: 'Maria Feodorovna (Dagmar)', age: 66, gender: 'female', isAlive: true },
    children: [
      { name: 'Büyük Düşes Olga', age: 18, gender: 'female', role: 'civilian' },
      { name: 'Büyük Düşes Tatiana', age: 17, gender: 'female', role: 'civilian' },
      { name: 'Büyük Düşes Maria', age: 15, gender: 'female', role: 'civilian' },
      { name: 'Tsarevich Alexei Nikolaevich', age: 9, gender: 'male', role: 'heir' },
    ],
  },
  'David Lloyd George': {
    spouse: { name: 'Margaret Owen', age: 55, gender: 'female', isAlive: true },
    father: { name: 'William George', age: 44, gender: 'male', isAlive: false },
    mother: { name: 'Elizabeth Lloyd', age: 68, gender: 'female', isAlive: false },
    children: [
      { name: 'Richard Lloyd George', age: 31, gender: 'male', role: 'heir' },
      { name: 'Gwilym Lloyd George', age: 25, gender: 'male', role: 'minister' },
      { name: 'Megan Lloyd George', age: 18, gender: 'female', role: 'civilian' },
    ],
  },
  'Winston Churchill': {
    spouse: { name: 'Clementine Hozier', age: 54, gender: 'female', isAlive: true },
    father: { name: 'Lord Randolph Churchill', age: 45, gender: 'male', isAlive: false },
    mother: { name: 'Jennie Jerome', age: 67, gender: 'female', isAlive: false },
    paternalGrandfather: { name: 'John Spencer-Churchill (7. Marlborough Dükü)', age: 61, gender: 'male', isAlive: false },
    children: [
      { name: 'Diana Churchill', age: 30, gender: 'female', role: 'civilian' },
      { name: 'Randolph Churchill', age: 28, gender: 'male', role: 'heir' },
      { name: 'Sarah Churchill', age: 24, gender: 'female', role: 'civilian' },
      { name: 'Mary Churchill', age: 17, gender: 'female', role: 'civilian' },
    ],
  },
  'Franklin D. Roosevelt': {
    spouse: { name: 'Eleanor Roosevelt', age: 54, gender: 'female', isAlive: true },
    father: { name: 'James Roosevelt', age: 72, gender: 'male', isAlive: false },
    mother: { name: 'Sara Delano', age: 84, gender: 'female', isAlive: true },
    children: [
      { name: 'Anna Roosevelt', age: 33, gender: 'female', role: 'civilian' },
      { name: 'James Roosevelt Jr.', age: 31, gender: 'male', role: 'heir' },
      { name: 'Elliott Roosevelt', age: 28, gender: 'male', role: 'general' },
      { name: 'Franklin D. Roosevelt Jr.', age: 25, gender: 'male', role: 'civilian' },
    ],
  },
  'Joseph Stalin': {
    spouse: { name: 'Nadezhda Alliluyeva', age: 31, gender: 'female', isAlive: false },
    father: { name: 'Besarion Jughashvili', age: 59, gender: 'male', isAlive: false },
    mother: { name: 'Keke Geladze', age: 79, gender: 'female', isAlive: false },
    children: [
      { name: 'Yakov Dzhugashvili', age: 32, gender: 'male', role: 'general' },
      { name: 'Vasily Stalin', age: 18, gender: 'male', role: 'heir' },
      { name: 'Svetlana Alliluyeva', age: 13, gender: 'female', role: 'civilian' },
    ],
  },
  'Josef Stalin': {
    spouse: { name: 'Nadezhda Alliluyeva', age: 31, gender: 'female', isAlive: false },
    father: { name: 'Besarion Jughashvili', age: 59, gender: 'male', isAlive: false },
    mother: { name: 'Keke Geladze', age: 79, gender: 'female', isAlive: false },
    children: [
      { name: 'Yakov Dzhugashvili', age: 32, gender: 'male', role: 'general' },
      { name: 'Vasily Stalin', age: 18, gender: 'male', role: 'heir' },
      { name: 'Svetlana Alliluyeva', age: 13, gender: 'female', role: 'civilian' },
    ],
  },
  'Adolf Hitler': {
    spouse: { name: 'Eva Braun', age: 27, gender: 'female', isAlive: true },
    father: { name: 'Alois Hitler', age: 65, gender: 'male', isAlive: false },
    mother: { name: 'Klara Pölzl', age: 47, gender: 'female', isAlive: false },
  },
  'Benito Mussolini': {
    spouse: { name: 'Rachele Guidi', age: 49, gender: 'female', isAlive: true },
    father: { name: 'Alessandro Mussolini', age: 56, gender: 'male', isAlive: false },
    mother: { name: 'Rosa Maltoni', age: 46, gender: 'female', isAlive: false },
    children: [
      { name: 'Edda Mussolini', age: 29, gender: 'female', role: 'civilian' },
      { name: 'Vittorio Mussolini', age: 22, gender: 'male', role: 'heir' },
      { name: 'Bruno Mussolini', age: 21, gender: 'male', role: 'general' },
      { name: 'Romano Mussolini', age: 11, gender: 'male', role: 'civilian' },
    ],
  },
  'Woodrow Wilson': {
    spouse: { name: 'Edith Bolling Galt Wilson', age: 47, gender: 'female', isAlive: true },
    father: { name: 'Joseph Ruggles Wilson', age: 80, gender: 'male', isAlive: false },
    mother: { name: 'Janet Woodrow', age: 61, gender: 'female', isAlive: false },
    children: [
      { name: 'Margaret Woodrow Wilson', age: 33, gender: 'female', role: 'heir' },
      { name: 'Jessie Woodrow Wilson', age: 32, gender: 'female', role: 'civilian' },
      { name: 'Eleanor Wilson McAdoo', age: 30, gender: 'female', role: 'civilian' },
    ],
  },
  'Vladimir Lenin': {
    spouse: { name: 'Nadezhda Krupskaya', age: 51, gender: 'female', isAlive: true },
    father: { name: 'Ilya Ulyanov', age: 54, gender: 'male', isAlive: false },
    mother: { name: 'Maria Alexandrovna Ulyanova', age: 81, gender: 'female', isAlive: false },
  },
  'H. H. Asquith': {
    spouse: { name: 'Margot Asquith', age: 50, gender: 'female', isAlive: true },
    children: [
      { name: 'Raymond Asquith', age: 35, gender: 'male', role: 'heir' },
      { name: 'Herbert Asquith', age: 33, gender: 'male', role: 'civilian' },
      { name: 'Violet Bonham Carter', age: 27, gender: 'female', role: 'civilian' },
      { name: 'Anthony Asquith', age: 11, gender: 'male', role: 'civilian' },
    ],
  },
  'Raymond Poincaré': {
    spouse: { name: 'Henriette Benucci', age: 55, gender: 'female', isAlive: true },
    father: { name: 'Nicolas Antonin Poincaré', age: 85, gender: 'male', isAlive: false },
  },
  'Neville Chamberlain': {
    spouse: { name: 'Anne Vere Cole', age: 56, gender: 'female', isAlive: true },
    father: { name: 'Joseph Chamberlain', age: 78, gender: 'male', isAlive: false },
    mother: { name: 'Florence Kenrick', age: 27, gender: 'female', isAlive: false },
    children: [
      { name: 'Dorothy Chamberlain', age: 28, gender: 'female', role: 'civilian' },
      { name: 'Frank Chamberlain', age: 25, gender: 'male', role: 'heir' },
    ],
  },
  'Fumimaro Konoe': {
    spouse: { name: 'Chiyoko Mori', age: 43, gender: 'female', isAlive: true },
    father: { name: 'Atsumaro Konoe', age: 40, gender: 'male', isAlive: false },
    children: [
      { name: 'Fumitaka Konoe', age: 24, gender: 'male', role: 'heir' },
      { name: 'Michitaka Konoe', age: 17, gender: 'male', role: 'civilian' },
    ],
  },
};

export function getRealLeaderFamily(leaderName?: string, _scenarioId?: ScenarioId): RealLeaderFamilyDef | null {
  if (!leaderName) return null;
  const trimmed = leaderName.trim();
  if (REAL_LEADER_FAMILIES_BY_NAME[trimmed]) {
    return REAL_LEADER_FAMILIES_BY_NAME[trimmed];
  }
  const lower = trimmed.toLowerCase();
  for (const [k, v] of Object.entries(REAL_LEADER_FAMILIES_BY_NAME)) {
    if (k.toLowerCase() === lower) return v;
  }
  return null;
}
