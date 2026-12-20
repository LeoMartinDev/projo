export const backdropImages = [
  'night-road',
  'desert-road',
  'butte',
  'mountain-hut',
  'storm-coast',
  'snow-forest',
  'neon-street',
] as const

export type BackdropImage = (typeof backdropImages)[number]

type BackdropCredit = {
  author: string
  license: string
  source: string
}

export const backdropCredits = {
  'night-road': {
    author: 'Joshua Tree National Park (NPS)',
    license: 'Public domain',
    source:
      'https://commons.wikimedia.org/wiki/File:Headlights_of_cars_exiting_the_park_near_North_Entrance_(50822767262).jpg',
  },
  'desert-road': {
    author: 'Sylvain Kalache',
    license: 'CC BY 2.0',
    source: 'https://commons.wikimedia.org/wiki/File:Death_Valley_road_(31763207501).jpg',
  },
  butte: {
    author: 'Christian David',
    license: 'CC BY-SA 4.0',
    source:
      'https://commons.wikimedia.org/wiki/File:Agathla_Peak_with_dirt_road,_Navajo_Nation,_Arizona.jpg',
  },
  'mountain-hut': {
    author: 'Lluis tgn',
    license: 'CC BY-SA 4.0',
    source:
      'https://commons.wikimedia.org/wiki/File:Val_de_Chistau_and_Biad%C3%B3s_mountain_hut_2018.jpg',
  },
  'storm-coast': {
    author: 'Jacek Rużyczka',
    license: 'CC BY-SA 3.0',
    source: 'https://commons.wikimedia.org/w/index.php?curid=39357693',
  },
  'snow-forest': {
    author: 'Egor Plenkin',
    license: 'CC BY 4.0',
    source: 'https://commons.wikimedia.org/wiki/File:Snow-covered_forest_(55090538517).jpg',
  },
  'neon-street': {
    author: 'PattayaPatrol',
    license: 'CC BY-SA 4.0',
    source: 'https://commons.wikimedia.org/w/index.php?curid=195230196',
  },
} satisfies Record<BackdropImage, BackdropCredit>
