// ============================================================================
//  СТРУКТУРА ГАЛЕРЕИ: какие картины в каких залах, форма рамы, сторона.
//
//  ТЕКСТЫ (названия, описания, заставка, подписи) лежат в словарях языков:
//     src/i18n/lang-ru.js   — русский
//     src/i18n/lang-uk.js   — украинский
//     src/i18n/lang-en.js   — английский
//  Порядок картин и залов в словарях такой же, как здесь.
//
//  Файлы картин — в папке  public/art/  (замените файл с тем же именем).
//
//  frame: 'rect' — прямоугольная золотая рама, 'oval' — барочный овал
//  side:  'left'  — картина сдвигается влево, текст справа
//         'right' — картина сдвигается вправо, текст слева
//  wall:  картинка стены зала (public/textures). Зал II — цвет #5E0000.
// ============================================================================
import { dict } from '../i18n/i18n.js';

export const ROOMS = [
  {
    id: 'room1',
    numeral: 'I',
    wall: 'textures/wall-room1.jpg',
    velvet: 0x4a101c,
    floorTint: 0x0d1410,
    artworks: [
      { image: 'art/r1-p1-toast.jpg', frame: 'rect', side: 'left' },
      { image: 'art/r1-p2-bubblegum.jpg', frame: 'oval', side: 'right' },
      { image: 'art/r1-p3-cloud.jpg', frame: 'rect', side: 'left' },
    ],
  },
  {
    id: 'room2',
    numeral: 'II',
    wall: 'textures/wall-room2.jpg', // #5E0000
    velvet: 0x1d3a2a,
    floorTint: 0x160b0b,
    artworks: [
      { image: 'art/r2-p1-algorithm.jpg', frame: 'oval', side: 'right' },
      { image: 'art/r2-p2-espresso.jpg', frame: 'rect', side: 'left' },
      { image: 'art/r2-p3-bubbletea.jpg', frame: 'oval', side: 'right' },
    ],
  },
  {
    id: 'room3',
    numeral: 'III',
    wall: 'textures/wall-room3.jpg',
    velvet: 0x24402f,
    floorTint: 0x14110d,
    artworks: [
      { image: 'art/r3-p1-firefly.jpg', frame: 'rect', side: 'left' },
      { image: 'art/r3-p2-money.jpg', frame: 'oval', side: 'right' },
      { image: 'art/r3-p3-illusion.jpg', frame: 'rect', side: 'left' },
    ],
  },
];

/** Тексты галереи на текущем языке + структура (для интерфейса поверх 3D). */
export function getContent() {
  const g = dict().gallery;
  const rooms = ROOMS.map((room, k) => ({
    ...room,
    name: g.rooms[k].name,
    title: g.rooms[k].title,
    artworks: room.artworks.map((a, i) => ({ ...a, ...g.rooms[k].artworks[i] })),
  }));
  const all = rooms.flatMap((room, roomIndex) =>
    room.artworks.map((art, i) => ({
      ...art,
      roomIndex,
      indexInRoom: i,
      roomName: room.name,
      roomNumeral: room.numeral,
    }))
  );
  return { hero: g.hero, outro: g.outro, halls: g.halls, rooms, all };
}
