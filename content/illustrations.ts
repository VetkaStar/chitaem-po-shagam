// The original archive and additional word sets use relative paths for GitHub Pages.
import { nextIllustrations, nextWordIllustrations } from './next-illustrations';
import { pilotIllustrations, pilotWordIllustrations, pilotTextIllustrations } from './illustrations-pilot';
import { bankPictures, bankWordIllustrations } from './word-bank-illustrations';

type WordFrame = { src: string; alt: string };
type WordPictures = {
  target: string;
  main: WordFrame;
  alternate?: WordFrame;
  context?: WordFrame;
};
function wordPictures({ target, main, alternate, context }: WordPictures) {
  const frame = (picture: WordFrame) => ({ ...picture, width: 320, height: 320 });
  const primary = frame(main);
  // The gallery deduplicates by source. Context help can also show the single frame.
  return {
    target,
    variants: {
      main: primary,
      alternate: alternate ? frame(alternate) : primary,
      context: context ? frame(context) : primary,
    },
  };
}
const bankIllustrations = Object.fromEntries(
  Object.entries<WordPictures>(bankPictures).map(([id, word]) => [id, wordPictures(word)]),
) as Record<keyof typeof bankPictures, ReturnType<typeof wordPictures>>;

function lessonImage(target: string, file: string, alt: string) {
  const picture = { src: 'illustrations/lessons-v1/' + file + '.webp', width: 480, height: 480, alt };
  return { target, variants: { main: picture, alternate: picture, context: picture } };
}
const lessonIllustrations = {
  'lesson-call': lessonImage('ау', 'call', 'Девочка в лесу сложила ладони рупором и зовёт друзей.'),
  'lesson-moss': lessonImage('мох', 'moss', 'Кочка мягкого зелёного мха.'),
  'lesson-catfish': lessonImage('сомы', 'catfish', 'Два усатых сома.'),
  'lesson-wasps': lessonImage('осы', 'wasps', 'Две полосатые осы.'),
  'lesson-yogurt': lessonImage('йогурт', 'yogurt', 'Клубничный йогурт с ложкой.'),
  'lesson-pike': lessonImage('щука', 'pike', 'Длинная пятнистая щука.'),
  'lesson-entrance': lessonImage('подъезд', 'entrance', 'Ступеньки у двери в подъезд дома.'),
  'lesson-globe': lessonImage('мир', 'globe', 'Наша планета Земля.'),
  'lesson-noses': lessonImage('носы', 'noses', 'Дети показывают на свои носы.'),
  'lesson-scratch': lessonImage('рана', 'scratch', 'Маленькая ранка на колене и пластырь.'),
  'lesson-alone': lessonImage('сама', 'alone', 'Девочка сама завязывает шнурки.'),
  'lesson-girl': lessonImage('она', 'girl', 'Улыбающаяся девочка.'),
  'lesson-tight': lessonImage('малы', 'tight', 'Ноги не помещаются в маленькие туфли.'),
  'lesson-small': lessonImage('мала', 'small', 'Шапка мала мальчику.'),
  'lesson-few': lessonImage('мало', 'few', 'На большой тарелке всего три горошины.'),
};
export const pictureExamples: Record<string, string> = {
  МУ: 'Корова мычит «му-у».', АУ: 'Ау! Я здесь!', САМА: 'Я сама завяжу шнурки.',
  ОНА: 'Она улыбается.', МАЛЫ: 'Туфли малы.', МАЛА: 'Шапка мала.', МАЛО: 'Горошин мало.',
  МИР: 'Наш мир — планета Земля.', РАНА: 'На коленке рана.',
};
export const illustrations = {
  ...lessonIllustrations,
  ...nextIllustrations,
  ...pilotIllustrations,
  ...bankIllustrations,
  'picture-01': {
    target: 'дом',
    variants: {
      main: {
        src: 'illustrations/reviewed-120/picture-01-main.webp',
        alt: 'Дом с красной крышей, дверью, окнами и цветами на подоконниках.',
        width: 1024,
        height: 1024,
      },
      alternate: {
        src: 'illustrations/reviewed-120/picture-01-alternate.webp',
        alt: 'Дом с зелёной крышей, дверью и окнами, вид сбоку и спереди.',
        width: 1024,
        height: 1024,
      },
      context: {
        src: 'illustrations/reviewed-120/picture-01-context.webp',
        alt: 'Дом с дорожкой к двери, забором и садом; ребёнок идёт к дому.',
        width: 1024,
        height: 1024,
      },
    },
  },
  'picture-02': {
    target: 'кот',
    variants: {
      main: {
        src: 'illustrations/reviewed-120/picture-02-main.webp',
        alt: 'Рыжий кот сидит, видны лапы, хвост и усы.',
        width: 1024,
        height: 1024,
      },
      alternate: {
        src: 'illustrations/reviewed-120/picture-02-alternate.webp',
        alt: 'Рыжий кот стоит на зелёном овальном коврике.',
        width: 1024,
        height: 1024,
      },
      context: {
        src: 'illustrations/reviewed-120/picture-02-context.webp',
        alt: 'Рыжий кот пьёт из миски в кухне; рядом лежит клубок ниток.',
        width: 1024,
        height: 1024,
      },
    },
  },
  'picture-03': {
    target: 'луна',
    variants: {
      main: {
        src: 'illustrations/reviewed-120/picture-03-main.webp',
        alt: 'Круглая луна с кратерами и пятнами в ночном небе среди звёзд.',
        width: 1024,
        height: 1024,
      },
      alternate: {
        src: 'illustrations/reviewed-120/picture-03-alternate.webp',
        alt: 'Круглая луна над холмами и деревьями ночью.',
        width: 1024,
        height: 1024,
      },
      context: {
        src: 'illustrations/reviewed-120/picture-03-context.webp',
        alt: 'Большая луна в звёздном небе над ночной деревней; лунный свет отражается в пруду.',
        width: 1024,
        height: 1024,
      },
    },
  },
  'picture-04': {
    target: 'рыба',
    variants: {
      main: {
        src: 'illustrations/reviewed-120/picture-04-main.webp',
        alt: 'Оранжевая рыба с плавниками, хвостом и чешуёй.',
        width: 1024,
        height: 1024,
      },
      alternate: {
        src: 'illustrations/reviewed-120/picture-04-alternate.webp',
        alt: 'Оранжевая рыба плывёт в голубой воде.',
        width: 1024,
        height: 1024,
      },
      context: {
        src: 'illustrations/reviewed-120/picture-04-context.webp',
        alt: 'Оранжевая рыба плывёт в пруду среди водных растений; видны поверхность воды и камешки на дне.',
        width: 1024,
        height: 1024,
      },
    },
  },
  'picture-05': {
    target: 'сыр',
    variants: {
      main: {
        src: 'illustrations/reviewed-120/picture-05-main.webp',
        alt: 'Кусок жёлтого сыра с дырочками и корочкой на тарелке.',
        width: 1024,
        height: 1024,
      },
      alternate: {
        src: 'illustrations/reviewed-120/picture-05-alternate.webp',
        alt: 'Кусок жёлтого сыра с дырочками рядом с ломтиком хлеба.',
        width: 1024,
        height: 1024,
      },
      context: {
        src: 'illustrations/reviewed-120/picture-05-context.webp',
        alt: 'Кусок сыра на доске; рядом хлеб с ломтиком сыра, ребёнок тянется к бутерброду.',
        width: 1024,
        height: 1024,
      },
    },
  },
  'picture-06': {
    target: 'лиса',
    variants: {
      main: {
        src: 'illustrations/reviewed-120/picture-06-main.webp',
        alt: 'Рыжая лиса сидит, видны уши, лапы и пушистый хвост.',
        width: 1024,
        height: 1024,
      },
      alternate: {
        src: 'illustrations/reviewed-120/picture-06-alternate.webp',
        alt: 'Рыжая лиса стоит у леса.',
        width: 1024,
        height: 1024,
      },
      context: {
        src: 'illustrations/reviewed-120/picture-06-context.webp',
        alt: 'Рыжая лиса у норы под корнями дерева на лесной поляне.',
        width: 1024,
        height: 1024,
      },
    },
  },
  'picture-07': {
    target: 'лимон',
    variants: {
      main: {
        src: 'illustrations/reviewed-120/picture-07-main.webp',
        alt: 'Целый жёлтый лимон с зелёным листом.',
        width: 1024,
        height: 1024,
      },
      alternate: {
        src: 'illustrations/reviewed-120/picture-07-alternate.webp',
        alt: 'Целый лимон с листом рядом с лимонной долькой.',
        width: 1024,
        height: 1024,
      },
      context: {
        src: 'illustrations/reviewed-120/picture-07-context.webp',
        alt: 'Лимон и его половинка на столе; рука опускает дольку лимона в чашку чая.',
        width: 1024,
        height: 1024,
      },
    },
  },
  'picture-08': {
    target: 'банан',
    variants: {
      main: {
        src: 'illustrations/reviewed-120/picture-08-main.webp',
        alt: 'Целый неочищенный жёлтый банан.',
        width: 1024,
        height: 1024,
      },
      alternate: {
        src: 'illustrations/reviewed-120/picture-08-alternate.webp',
        alt: 'Частично очищенный банан: видны мякоть и отогнутые полоски кожуры.',
        width: 1024,
        height: 1024,
      },
      context: {
        src: 'illustrations/reviewed-120/picture-08-context.webp',
        alt: 'Ребёнок держит очищенный банан перед завтраком; рядом в миске лежит связка бананов.',
        width: 1024,
        height: 1024,
      },
    },
  },
  'picture-09': {
    target: 'яблоко',
    variants: {
      main: {
        src: 'illustrations/reviewed-120/picture-09-main.webp',
        alt: 'Красное яблоко с черенком и зелёным листом.',
        width: 1024,
        height: 1024,
      },
      alternate: {
        src: 'illustrations/reviewed-120/picture-09-alternate.webp',
        alt: 'Красное яблоко висит на ветке с зелёными листьями.',
        width: 1024,
        height: 1024,
      },
      context: {
        src: 'illustrations/reviewed-120/picture-09-context.webp',
        alt: 'Крупное красное яблоко соединено черенком с веткой; вокруг яблоневый сад, внизу корзина собранных яблок.',
        width: 1024,
        height: 1024,
      },
    },
  },
  'picture-10': {
    target: 'машина',
    variants: {
      main: {
        src: 'illustrations/reviewed-120/picture-10-main.webp',
        alt: 'Синяя легковая машина, вид спереди и сбоку.',
        width: 1024,
        height: 1024,
      },
      alternate: {
        src: 'illustrations/reviewed-120/picture-10-alternate.webp',
        alt: 'Синяя легковая машина на дороге, вид сбоку.',
        width: 1024,
        height: 1024,
      },
      context: {
        src: 'illustrations/reviewed-120/picture-10-context.webp',
        alt: 'Синяя машина с закрытыми дверями у дома; мама с ключом и ребёнок с рюкзаком стоят рядом.',
        width: 1024,
        height: 1024,
      },
    },
  },
  'picture-11': {
    target: 'дерево',
    variants: {
      main: {
        src: 'illustrations/reviewed-120/picture-11-main.webp',
        alt: 'Зелёное лиственное дерево с коричневым стволом и ветвями.',
        width: 1024,
        height: 1024,
      },
      alternate: {
        src: 'illustrations/reviewed-120/picture-11-alternate.webp',
        alt: 'Лиственное дерево с раскидистой кроной на траве.',
        width: 1024,
        height: 1024,
      },
      context: {
        src: 'illustrations/reviewed-120/picture-11-context.webp',
        alt: 'Большое лиственное дерево на опушке: впереди луг и тропинка, позади лес.',
        width: 1024,
        height: 1024,
      },
    },
  },
  'picture-12': {
    target: 'собака',
    variants: {
      main: {
        src: 'illustrations/reviewed-120/picture-12-main.webp',
        alt: 'Светло-коричневая собака сидит, видны лапы, хвост и висячие уши.',
        width: 1024,
        height: 1024,
      },
      alternate: {
        src: 'illustrations/reviewed-120/picture-12-alternate.webp',
        alt: 'Светло-коричневая собака стоит рядом с будкой.',
        width: 1024,
        height: 1024,
      },
      context: {
        src: 'illustrations/reviewed-120/picture-12-context.webp',
        alt: 'Собака у будки и миски; ребёнок предлагает ей мяч для игры.',
        width: 1024,
        height: 1024,
      },
    },
  },
  'word-01': {
    target: 'мама',
    variants: {
      main: {
        src: 'illustrations/reviewed-120/word-01-main.webp',
        alt: 'Мама обнимает ребёнка.',
        width: 1024,
        height: 1024,
      },
      alternate: {
        src: 'illustrations/reviewed-120/word-01-alternate.webp',
        alt: 'Мама сидит и держит ребёнка на коленях.',
        width: 1024,
        height: 1024,
      },
      context: {
        src: 'illustrations/reviewed-120/word-01-context.webp',
        alt: 'Мама укрывает ребёнка одеялом перед сном и держит его за руку.',
        width: 1024,
        height: 1024,
      },
    },
  },
  'word-02': {
    target: 'папа',
    variants: {
      main: {
        src: 'illustrations/reviewed-120/word-02-main.webp',
        alt: 'Папа обнимает ребёнка.',
        width: 1024,
        height: 1024,
      },
      alternate: {
        src: 'illustrations/reviewed-120/word-02-alternate.webp',
        alt: 'Папа присел и держит ребёнка за руку.',
        width: 1024,
        height: 1024,
      },
      context: {
        src: 'illustrations/reviewed-120/word-02-context.webp',
        alt: 'Папа помогает ребёнку застегнуть ботинок в прихожей перед прогулкой.',
        width: 1024,
        height: 1024,
      },
    },
  },
  'word-03': {
    target: 'муха',
    variants: {
      main: {
        src: 'illustrations/reviewed-120/word-03-main.webp',
        alt: 'Муха с серым телом, прозрачными крыльями и шестью лапками.',
        width: 1024,
        height: 1024,
      },
      alternate: {
        src: 'illustrations/reviewed-120/word-03-alternate.webp',
        alt: 'Муха сидит на зелёном листе.',
        width: 1024,
        height: 1024,
      },
      context: {
        src: 'illustrations/reviewed-120/word-03-context.webp',
        alt: 'Муха с шестью лапками на дольке яблока в тарелке; вид сверху, кухня на фоне.',
        width: 1024,
        height: 1024,
      },
    },
  },
  'word-04': {
    target: 'оса',
    variants: {
      main: {
        src: 'illustrations/reviewed-120/word-04-main.webp',
        alt: 'Жёлто-чёрная оса сверху: шесть лапок, два усика и сложенные крылья на светлом фоне.',
        width: 1024,
        height: 1024,
      },
      alternate: {
        src: 'illustrations/reviewed-120/word-04-alternate.webp',
        alt: 'Жёлто-чёрная оса в диагональном ракурсе сверху, шесть лапок на светлом фоне.',
        width: 1024,
        height: 1024,
      },
      context: {
        src: 'illustrations/reviewed-120/word-04-context.webp',
        alt: 'Полосатая оса с тонкой талией садится на разрезанную грушу на садовом столе.',
        width: 1024,
        height: 1024,
      },
    },
  },
  'word-05': {
    target: 'сосна',
    variants: {
      main: {
        src: 'illustrations/reviewed-120/word-05-main.webp',
        alt: 'Сосна с рыжевато-коричневым стволом и зелёными хвойными ветвями.',
        width: 1024,
        height: 1024,
      },
      alternate: {
        src: 'illustrations/reviewed-120/word-05-alternate.webp',
        alt: 'Сосна на небольшом участке земли, видны хвоя и шишка.',
        width: 1024,
        height: 1024,
      },
      context: {
        src: 'illustrations/reviewed-120/word-05-context.webp',
        alt: 'Сосна в хвойном лесу; на ближней ветке видны иголки и шишки, несколько шишек лежат под деревом.',
        width: 1024,
        height: 1024,
      },
    },
  },
  'word-06': {
    target: 'усы',
    variants: {
      main: {
        src: 'illustrations/reviewed-120/word-06-main.webp',
        alt: 'Коричневые усы над губами мужчины, крупный план.',
        width: 1024,
        height: 1024,
      },
      alternate: {
        src: 'illustrations/reviewed-120/word-06-alternate.webp',
        alt: 'Усы под носом мужчины, крупный план в три четверти.',
        width: 1024,
        height: 1024,
      },
      context: {
        src: 'illustrations/reviewed-120/word-06-context.webp',
        alt: 'Мужчина без бороды расчёсывает усы перед зеркалом; усы над верхней губой хорошо видны.',
        width: 1024,
        height: 1024,
      },
    },
  },
  'word-07': {
    target: 'нос',
    variants: {
      main: {
        src: 'illustrations/reviewed-120/word-07-main.webp',
        alt: 'Нос крупным планом, вид в три четверти.',
        width: 1024,
        height: 1024,
      },
      alternate: {
        src: 'illustrations/reviewed-120/word-07-alternate.webp',
        alt: 'Нос крупным планом, вид сбоку.',
        width: 1024,
        height: 1024,
      },
      context: {
        src: 'illustrations/reviewed-120/word-07-context.webp',
        alt: 'Ребёнок нюхает цветок; нос хорошо виден сбоку, цветок его не закрывает.',
        width: 1024,
        height: 1024,
      },
    },
  },
  'word-08': {
    target: 'сон',
    variants: {
      main: {
        src: 'illustrations/reviewed-120/word-08-main.webp',
        alt: 'Ребёнок спит в кровати под зелёным одеялом.',
        width: 1024,
        height: 1024,
      },
      alternate: {
        src: 'illustrations/reviewed-120/word-08-alternate.webp',
        alt: 'Спящий ребёнок на подушке, крупный план.',
        width: 1024,
        height: 1024,
      },
      context: {
        src: 'illustrations/reviewed-120/word-08-context.webp',
        alt: 'Ребёнок спит в кровати под одеялом; лампа погашена, за окном луна и звёзды.',
        width: 1024,
        height: 1024,
      },
    },
  },
  'word-09': {
    target: 'рама',
    variants: {
      main: {
        src: 'illustrations/reviewed-120/word-09-main.webp',
        alt: 'Деревянная оконная рама с перекладинами.',
        width: 1024,
        height: 1024,
      },
      alternate: {
        src: 'illustrations/reviewed-120/word-09-alternate.webp',
        alt: 'Деревянная оконная рама с открытой створкой.',
        width: 1024,
        height: 1024,
      },
      context: {
        src: 'illustrations/reviewed-120/word-09-context.webp',
        alt: 'Закрытая деревянная оконная рама с двумя створками, шторами и цветами на подоконнике; за стеклом сад.',
        width: 1024,
        height: 1024,
      },
    },
  },
  'word-10': {
    target: 'рука',
    variants: {
      main: {
        src: 'illustrations/reviewed-120/word-10-main.webp',
        alt: 'Рука ребёнка с раскрытой ладонью и пятью пальцами.',
        width: 1024,
        height: 1024,
      },
      alternate: {
        src: 'illustrations/reviewed-120/word-10-alternate.webp',
        alt: 'Рука ребёнка с пятью пальцами, вид с тыльной стороны.',
        width: 1024,
        height: 1024,
      },
      context: {
        src: 'illustrations/reviewed-120/word-10-context.webp',
        alt: 'Ребёнок машет рукой другу у калитки; открытая ладонь и пять пальцев хорошо видны.',
        width: 1024,
        height: 1024,
      },
    },
  },
  'word-11': {
    target: 'мак',
    variants: {
      main: {
        src: 'illustrations/reviewed-120/word-11-main.webp',
        alt: 'Красный мак с тёмной серединкой, зелёным стеблем и листом.',
        width: 1024,
        height: 1024,
      },
      alternate: {
        src: 'illustrations/reviewed-120/word-11-alternate.webp',
        alt: 'Красный мак рядом с закрытым бутоном.',
        width: 1024,
        height: 1024,
      },
      context: {
        src: 'illustrations/reviewed-120/word-11-context.webp',
        alt: 'Красный мак на краю пшеничного поля; рядом бутон и зелёная коробочка мака.',
        width: 1024,
        height: 1024,
      },
    },
  },
  'word-12': {
    target: 'лук',
    variants: {
      main: {
        src: 'illustrations/reviewed-120/word-12-main.webp',
        alt: 'Целая золотистая луковица с сухой шелухой и корешками.',
        width: 1024,
        height: 1024,
      },
      alternate: {
        src: 'illustrations/reviewed-120/word-12-alternate.webp',
        alt: 'Целая луковица рядом с половинкой, на срезе видны кольца.',
        width: 1024,
        height: 1024,
      },
      context: {
        src: 'illustrations/reviewed-120/word-12-context.webp',
        alt: 'Золотистую луковицу только что вытащили из грядки; видны корни и зелёные перья, рядом растёт ещё лук.',
        width: 1024,
        height: 1024,
      },
    },
  },
  'word-13': {
    target: 'сок',
    variants: {
      main: {
        src: 'illustrations/reviewed-120/word-13-main.webp',
        alt: 'Стакан оранжевого сока рядом с половинкой апельсина.',
        width: 1024,
        height: 1024,
      },
      alternate: {
        src: 'illustrations/reviewed-120/word-13-alternate.webp',
        alt: 'Кувшин и стакан оранжевого сока рядом с долькой апельсина.',
        width: 1024,
        height: 1024,
      },
      context: {
        src: 'illustrations/reviewed-120/word-13-context.webp',
        alt: 'Апельсиновый сок наливают из кувшина в стакан; рядом половинки апельсина и ручная соковыжималка.',
        width: 1024,
        height: 1024,
      },
    },
  },
  'word-14': {
    target: 'рот',
    variants: {
      main: {
        src: 'illustrations/reviewed-120/word-14-main.webp',
        alt: 'Улыбающийся рот ребёнка с губами и зубами, крупный план.',
        width: 1024,
        height: 1024,
      },
      alternate: {
        src: 'illustrations/reviewed-120/word-14-alternate.webp',
        alt: 'Приоткрытый рот ребёнка, видны губы и язык.',
        width: 1024,
        height: 1024,
      },
      context: {
        src: 'illustrations/reviewed-120/word-14-context.webp',
        alt: 'Ребёнок открыл рот, чтобы съесть кашу с ложки; губы и зубы видны, ложка не закрывает рот.',
        width: 1024,
        height: 1024,
      },
    },
  },
  'word-15': {
    target: 'торт',
    variants: {
      main: {
        src: 'illustrations/reviewed-120/word-15-main.webp',
        alt: 'Круглый торт с кремом и красными ягодами на тарелке.',
        width: 1024,
        height: 1024,
      },
      alternate: {
        src: 'illustrations/reviewed-120/word-15-alternate.webp',
        alt: 'Торт и отрезанный кусочек, видны слои бисквита и крема.',
        width: 1024,
        height: 1024,
      },
      context: {
        src: 'illustrations/reviewed-120/word-15-context.webp',
        alt: 'Торт с кремом, ягодами и свечами на праздничном столе; ребёнок собирается задуть свечи.',
        width: 1024,
        height: 1024,
      },
    },
  },
  'word-16': {
    target: 'крот',
    variants: {
      main: {
        src: 'illustrations/reviewed-120/word-16-main.webp',
        alt: 'Серый крот с розовым носом и широкими передними лапами.',
        width: 1024,
        height: 1024,
      },
      alternate: {
        src: 'illustrations/reviewed-120/word-16-alternate.webp',
        alt: 'Крот выглядывает из кучки земли.',
        width: 1024,
        height: 1024,
      },
      context: {
        src: 'illustrations/reviewed-120/word-16-context.webp',
        alt: 'Крот выглядывает из кучки земли; под ней в разрезе виден подземный ход.',
        width: 1024,
        height: 1024,
      },
    },
  },
  'word-17': {
    target: 'стол',
    variants: {
      main: {
        src: 'illustrations/reviewed-120/word-17-main.webp',
        alt: 'Пустой деревянный стол с прямоугольной столешницей и четырьмя ножками.',
        width: 1024,
        height: 1024,
      },
      alternate: {
        src: 'illustrations/reviewed-120/word-17-alternate.webp',
        alt: 'Деревянный стол, другой ракурс.',
        width: 1024,
        height: 1024,
      },
      context: {
        src: 'illustrations/reviewed-120/word-17-context.webp',
        alt: 'Деревянный стол в кухне: на столешнице посуда, ребёнок завтракает, видны четыре ножки.',
        width: 1024,
        height: 1024,
      },
    },
  },
  'word-18': {
    target: 'кит',
    variants: {
      main: {
        src: 'illustrations/reviewed-120/word-18-main.webp',
        alt: 'Синий кит с плавником и хвостом, вид сбоку.',
        width: 1024,
        height: 1024,
      },
      alternate: {
        src: 'illustrations/reviewed-120/word-18-alternate.webp',
        alt: 'Синий кит в воде, над головой небольшой фонтанчик.',
        width: 1024,
        height: 1024,
      },
      context: {
        src: 'illustrations/reviewed-120/word-18-context.webp',
        alt: 'Большой синий кит у поверхности океана выпускает фонтанчик; вдали маленькая парусная лодка показывает его размер.',
        width: 1024,
        height: 1024,
      },
    },
  },
  'word-19': {
    target: 'сани',
    variants: {
      main: {
        src: 'illustrations/reviewed-120/word-19-main.webp',
        alt: 'Детские сани с деревянным сиденьем, металлическими полозьями и верёвкой.',
        width: 1024,
        height: 1024,
      },
      alternate: {
        src: 'illustrations/reviewed-120/word-19-alternate.webp',
        alt: 'Детские сани на снегу, другой ракурс.',
        width: 1024,
        height: 1024,
      },
      context: {
        src: 'illustrations/reviewed-120/word-19-context.webp',
        alt: 'Ребёнок сидит на санях, взрослый тянет их за верёвку по снегу; за полозьями остаётся след.',
        width: 1024,
        height: 1024,
      },
    },
  },
  'word-20': {
    target: 'нитки',
    variants: {
      main: {
        src: 'illustrations/reviewed-120/word-20-main.webp',
        alt: 'Катушки с коралловыми и синими швейными нитками.',
        width: 1024,
        height: 1024,
      },
      alternate: {
        src: 'illustrations/reviewed-120/word-20-alternate.webp',
        alt: 'Катушка с синими нитками и свободным концом нити.',
        width: 1024,
        height: 1024,
      },
      context: {
        src: 'illustrations/reviewed-120/word-20-context.webp',
        alt: 'Катушки ниток на столе; синяя нитка проходит в иголку, взрослый шьёт ткань.',
        width: 1024,
        height: 1024,
      },
    },
  },
  'word-21': {
    target: 'пила',
    variants: {
      main: {
        src: 'illustrations/reviewed-120/word-21-main.webp',
        alt: 'Ручная пила с деревянной рукояткой и зубчатым полотном.',
        width: 1024,
        height: 1024,
      },
      alternate: {
        src: 'illustrations/reviewed-120/word-21-alternate.webp',
        alt: 'Ручная пила рядом с деревянной доской.',
        width: 1024,
        height: 1024,
      },
      context: {
        src: 'illustrations/reviewed-120/word-21-context.webp',
        alt: 'Ручной пилой пилят доску, закреплённую на верстаке; видны зубья, рукоятка и опилки.',
        width: 1024,
        height: 1024,
      },
    },
  },
  'word-22': {
    target: 'лапа',
    variants: {
      main: {
        src: 'illustrations/reviewed-120/word-22-main.webp',
        alt: 'Лапа собаки, крупный план.',
        width: 1024,
        height: 1024,
      },
      alternate: {
        src: 'illustrations/reviewed-120/word-22-alternate.webp',
        alt: 'Лапа собаки снизу, видны подушечки пальцев.',
        width: 1024,
        height: 1024,
      },
      context: {
        src: 'illustrations/reviewed-120/word-22-context.webp',
        alt: 'Собака подаёт лапу ребёнку; видно, как лапа соединяется с ногой, рядом на земле следы лап.',
        width: 1024,
        height: 1024,
      },
    },
  },
  'scene-01': {
    target: 'сюжет',
    variants: {
      main: {
        src: 'illustrations/reviewed-120/scene-01-main.webp',
        alt: 'Кот спит на зелёном коврике, ребёнок сидит рядом.',
        width: 1600,
        height: 900,
      },
      alternate: {
        src: 'illustrations/reviewed-120/scene-01-alternate.webp',
        alt: 'Спящий кот на коврике и сидящий рядом ребёнок, крупный план.',
        width: 1600,
        height: 900,
      },
      context: {
        src: 'illustrations/reviewed-120/scene-01-context.webp',
        alt: 'Кот спит на коврике, ребёнок сидит рядом и прикладывает палец к губам; мяч отложен, за окном вечер.',
        width: 1600,
        height: 900,
      },
    },
  },
  'scene-02': {
    target: 'сюжет',
    variants: {
      main: {
        src: 'illustrations/reviewed-120/scene-02-main.webp',
        alt: 'Ребёнок в жёлтом свитере пускает бумажную лодку в синий таз с водой; рядом наблюдает рыжий кот.',
        width: 1600,
        height: 900,
      },
      alternate: {
        src: 'illustrations/reviewed-120/scene-02-alternate.webp',
        alt: 'Рука ребёнка отпускает бумажную лодку в воду, крупный план.',
        width: 1600,
        height: 900,
      },
      context: {
        src: 'illustrations/reviewed-120/scene-02-context.webp',
        alt: 'Ребёнок пускает бумажную лодку в таз; рядом бумага, сложенный кораблик и полотенце.',
        width: 1600,
        height: 900,
      },
    },
  },
  'scene-03': {
    target: 'сюжет',
    variants: {
      main: {
        src: 'illustrations/reviewed-120/scene-03-main.webp',
        alt: 'Горшок с маленьким зелёным ростком стоит у окна.',
        width: 1600,
        height: 900,
      },
      alternate: {
        src: 'illustrations/reviewed-120/scene-03-alternate.webp',
        alt: 'Росток с двумя листьями в горшке у окна, крупный план.',
        width: 1600,
        height: 900,
      },
      context: {
        src: 'illustrations/reviewed-120/scene-03-context.webp',
        alt: 'Росток стоит на солнечном подоконнике; ребёнок поливает землю, рядом семена и маленький совок.',
        width: 1600,
        height: 900,
      },
    },
  },
  'scene-04': {
    target: 'сюжет',
    variants: {
      main: {
        src: 'illustrations/reviewed-120/scene-04-main.webp',
        alt: 'Рыжий кот сидит на подоконнике у солнечного окна; рядом горшок с зелёным растением, за окном деревья.',
        width: 1600,
        height: 900,
      },
      alternate: {
        src: 'illustrations/reviewed-120/scene-04-alternate.webp',
        alt: 'Рыжий кот свернулся на солнечном подоконнике с закрытыми глазами, рядом горшок с растением; крупный план.',
        width: 1600,
        height: 900,
      },
      context: {
        src: 'illustrations/reviewed-120/scene-04-context.webp',
        alt: 'Кот греется на подоконнике; шторы открыты, солнечное пятно падает на пол, за окном дерево с маленькой птицей.',
        width: 1600,
        height: 900,
      },
    },
  },
  'scene-05': {
    target: 'сюжет',
    variants: {
      main: {
        src: 'illustrations/reviewed-120/scene-05-main.webp',
        alt: 'Капли на оконном стекле после дождя, за окном зелень.',
        width: 1600,
        height: 900,
      },
      alternate: {
        src: 'illustrations/reviewed-120/scene-05-alternate.webp',
        alt: 'Капли воды на оконном стекле, крупный план.',
        width: 1600,
        height: 900,
      },
      context: {
        src: 'illustrations/reviewed-120/scene-05-context.webp',
        alt: 'На стекле капли, за окном лужи и проясняющееся небо; у окна мокрый зонтик и сапоги, ребёнок смотрит в сад.',
        width: 1600,
        height: 900,
      },
    },
  },
  'scene-06': {
    target: 'сюжет',
    variants: {
      main: {
        src: 'illustrations/reviewed-120/scene-06-main.webp',
        alt: 'Ребёнок в жёлтом свитере сидит на зелёном коврике и рассматривает книгу с картинками зайца, дерева и дома.',
        width: 1600,
        height: 900,
      },
      alternate: {
        src: 'illustrations/reviewed-120/scene-06-alternate.webp',
        alt: 'Ребёнок лежит на зелёном коврике и рассматривает книгу с картинками зайца и птицы; крупный план.',
        width: 1600,
        height: 900,
      },
      context: {
        src: 'illustrations/reviewed-120/scene-06-context.webp',
        alt: 'Ребёнок рассматривает книгу и показывает на картинку зайца; рядом игрушечный заяц, позади полка с книгами и лампа.',
        width: 1600,
        height: 900,
      },
    },
  },

  'word-23': {
    target: 'вода',
    variants: {
      main: {
        src: 'illustrations/words-23-46/word-23-main.webp',
        alt: 'Вода.',
        width: 320,
        height: 320,
      },
      alternate: {
        src: 'illustrations/words-23-46/word-23-alternate.webp',
        alt: 'Вода.',
        width: 320,
        height: 320,
      },
      context: {
        src: 'illustrations/words-23-46/word-23-context.webp',
        alt: 'Вода в окружении.',
        width: 320,
        height: 320,
      },
    },
  },
  'word-24': {
    target: 'сом',
    variants: {
      main: {
        src: 'illustrations/words-23-46/word-24-main.webp',
        alt: 'Сом.',
        width: 320,
        height: 320,
      },
      alternate: {
        src: 'illustrations/words-23-46/word-24-alternate.webp',
        alt: 'Сом.',
        width: 320,
        height: 320,
      },
      context: {
        src: 'illustrations/words-23-46/word-24-context.webp',
        alt: 'Сом в окружении.',
        width: 320,
        height: 320,
      },
    },
  },
  'word-25': {
    target: 'шар',
    variants: {
      main: {
        src: 'illustrations/words-23-46/word-25-main.webp',
        alt: 'Шар.',
        width: 320,
        height: 320,
      },
      alternate: {
        src: 'illustrations/words-23-46/word-25-alternate.webp',
        alt: 'Шар.',
        width: 320,
        height: 320,
      },
      context: {
        src: 'illustrations/words-23-46/word-25-context.webp',
        alt: 'Шар в окружении.',
        width: 320,
        height: 320,
      },
    },
  },
  'word-26': {
    target: 'дуб',
    variants: {
      main: {
        src: 'illustrations/words-23-46/word-26-main.webp',
        alt: 'Дуб.',
        width: 320,
        height: 320,
      },
      alternate: {
        src: 'illustrations/words-23-46/word-26-alternate.webp',
        alt: 'Дуб.',
        width: 320,
        height: 320,
      },
      context: {
        src: 'illustrations/words-23-46/word-26-context.webp',
        alt: 'Дуб в окружении.',
        width: 320,
        height: 320,
      },
    },
  },
  'word-27': {
    target: 'суп',
    variants: {
      main: {
        src: 'illustrations/words-23-46/word-27-main.webp',
        alt: 'Суп.',
        width: 320,
        height: 320,
      },
      alternate: {
        src: 'illustrations/words-23-46/word-27-alternate.webp',
        alt: 'Суп.',
        width: 320,
        height: 320,
      },
      context: {
        src: 'illustrations/words-23-46/word-27-context.webp',
        alt: 'Суп в окружении.',
        width: 320,
        height: 320,
      },
    },
  },
  'word-28': {
    target: 'мяч',
    variants: {
      main: {
        src: 'illustrations/words-23-46/word-28-main.webp',
        alt: 'Мяч.',
        width: 320,
        height: 320,
      },
      alternate: {
        src: 'illustrations/words-23-46/word-28-alternate.webp',
        alt: 'Мяч.',
        width: 320,
        height: 320,
      },
      context: {
        src: 'illustrations/words-23-46/word-28-context.webp',
        alt: 'Мяч в окружении.',
        width: 320,
        height: 320,
      },
    },
  },
  'word-29': {
    target: 'снег',
    variants: {
      main: {
        src: 'illustrations/words-23-46/word-29-main.webp',
        alt: 'Снег.',
        width: 320,
        height: 320,
      },
      alternate: {
        src: 'illustrations/words-23-46/word-29-alternate.webp',
        alt: 'Снег.',
        width: 320,
        height: 320,
      },
      context: {
        src: 'illustrations/words-23-46/word-29-context.webp',
        alt: 'Снег в окружении.',
        width: 320,
        height: 320,
      },
    },
  },
  'word-30': {
    target: 'лес',
    variants: {
      main: {
        src: 'illustrations/words-23-46/word-30-main.webp',
        alt: 'Лес.',
        width: 320,
        height: 320,
      },
      alternate: {
        src: 'illustrations/words-23-46/word-30-alternate.webp',
        alt: 'Лес.',
        width: 320,
        height: 320,
      },
      context: {
        src: 'illustrations/words-23-46/word-30-context.webp',
        alt: 'Лес в окружении.',
        width: 320,
        height: 320,
      },
    },
  },
  'word-31': {
    target: 'лист',
    variants: {
      main: {
        src: 'illustrations/words-23-46/word-31-main.webp',
        alt: 'Лист.',
        width: 320,
        height: 320,
      },
      alternate: {
        src: 'illustrations/words-23-46/word-31-alternate.webp',
        alt: 'Лист.',
        width: 320,
        height: 320,
      },
      context: {
        src: 'illustrations/words-23-46/word-31-context.webp',
        alt: 'Лист в окружении.',
        width: 320,
        height: 320,
      },
    },
  },
  'word-32': {
    target: 'мост',
    variants: {
      main: {
        src: 'illustrations/words-23-46/word-32-main.webp',
        alt: 'Мост.',
        width: 320,
        height: 320,
      },
      alternate: {
        src: 'illustrations/words-23-46/word-32-alternate.webp',
        alt: 'Мост.',
        width: 320,
        height: 320,
      },
      context: {
        src: 'illustrations/words-23-46/word-32-context.webp',
        alt: 'Мост в окружении.',
        width: 320,
        height: 320,
      },
    },
  },
  'word-33': {
    target: 'зонт',
    variants: {
      main: {
        src: 'illustrations/words-23-46/word-33-main.webp',
        alt: 'Зонт.',
        width: 320,
        height: 320,
      },
      alternate: {
        src: 'illustrations/words-23-46/word-33-alternate.webp',
        alt: 'Зонт.',
        width: 320,
        height: 320,
      },
      context: {
        src: 'illustrations/words-23-46/word-33-context.webp',
        alt: 'Зонт в окружении.',
        width: 320,
        height: 320,
      },
    },
  },
  'word-34': {
    target: 'хлеб',
    variants: {
      main: {
        src: 'illustrations/words-23-46/word-34-main.webp',
        alt: 'Хлеб.',
        width: 320,
        height: 320,
      },
      alternate: {
        src: 'illustrations/words-23-46/word-34-alternate.webp',
        alt: 'Хлеб.',
        width: 320,
        height: 320,
      },
      context: {
        src: 'illustrations/words-23-46/word-34-context.webp',
        alt: 'Хлеб в окружении.',
        width: 320,
        height: 320,
      },
    },
  },
  'word-35': {
    target: 'море',
    variants: {
      main: {
        src: 'illustrations/words-23-46/word-35-main.webp',
        alt: 'Море.',
        width: 320,
        height: 320,
      },
      alternate: {
        src: 'illustrations/words-23-46/word-35-alternate.webp',
        alt: 'Море.',
        width: 320,
        height: 320,
      },
      context: {
        src: 'illustrations/words-23-46/word-35-context.webp',
        alt: 'Море в окружении.',
        width: 320,
        height: 320,
      },
    },
  },
  'word-36': {
    target: 'гора',
    variants: {
      main: {
        src: 'illustrations/words-23-46/word-36-main.webp',
        alt: 'Гора.',
        width: 320,
        height: 320,
      },
      alternate: {
        src: 'illustrations/words-23-46/word-36-alternate.webp',
        alt: 'Гора.',
        width: 320,
        height: 320,
      },
      context: {
        src: 'illustrations/words-23-46/word-36-context.webp',
        alt: 'Гора в окружении.',
        width: 320,
        height: 320,
      },
    },
  },
  'word-37': {
    target: 'нога',
    variants: {
      main: {
        src: 'illustrations/words-23-46/word-37-main.webp',
        alt: 'Нога.',
        width: 320,
        height: 320,
      },
      alternate: {
        src: 'illustrations/words-23-46/word-37-alternate.webp',
        alt: 'Нога.',
        width: 320,
        height: 320,
      },
      context: {
        src: 'illustrations/words-23-46/word-37-context.webp',
        alt: 'Нога в окружении.',
        width: 320,
        height: 320,
      },
    },
  },
  'word-38': {
    target: 'роза',
    variants: {
      main: {
        src: 'illustrations/words-23-46/word-38-main.webp',
        alt: 'Роза.',
        width: 320,
        height: 320,
      },
      alternate: {
        src: 'illustrations/words-23-46/word-38-alternate.webp',
        alt: 'Роза.',
        width: 320,
        height: 320,
      },
      context: {
        src: 'illustrations/words-23-46/word-38-context.webp',
        alt: 'Роза в окружении.',
        width: 320,
        height: 320,
      },
    },
  },
  'word-39': {
    target: 'ваза',
    variants: {
      main: {
        src: 'illustrations/words-23-46/word-39-main.webp',
        alt: 'Ваза.',
        width: 320,
        height: 320,
      },
      alternate: {
        src: 'illustrations/words-23-46/word-39-alternate.webp',
        alt: 'Ваза.',
        width: 320,
        height: 320,
      },
      context: {
        src: 'illustrations/words-23-46/word-39-context.webp',
        alt: 'Ваза в окружении.',
        width: 320,
        height: 320,
      },
    },
  },
  'word-40': {
    target: 'каша',
    variants: {
      main: {
        src: 'illustrations/words-23-46/word-40-main.webp',
        alt: 'Каша.',
        width: 320,
        height: 320,
      },
      alternate: {
        src: 'illustrations/words-23-46/word-40-alternate.webp',
        alt: 'Каша.',
        width: 320,
        height: 320,
      },
      context: {
        src: 'illustrations/words-23-46/word-40-context.webp',
        alt: 'Каша в окружении.',
        width: 320,
        height: 320,
      },
    },
  },
  'word-41': {
    target: 'чашка',
    variants: {
      main: {
        src: 'illustrations/words-23-46/word-41-main.webp',
        alt: 'Чашка.',
        width: 320,
        height: 320,
      },
      alternate: {
        src: 'illustrations/words-23-46/word-41-alternate.webp',
        alt: 'Чашка.',
        width: 320,
        height: 320,
      },
      context: {
        src: 'illustrations/words-23-46/word-41-context.webp',
        alt: 'Чашка в окружении.',
        width: 320,
        height: 320,
      },
    },
  },
  'word-42': {
    target: 'ложка',
    variants: {
      main: {
        src: 'illustrations/words-23-46/word-42-main.webp',
        alt: 'Ложка.',
        width: 320,
        height: 320,
      },
      alternate: {
        src: 'illustrations/words-23-46/word-42-alternate.webp',
        alt: 'Ложка.',
        width: 320,
        height: 320,
      },
      context: {
        src: 'illustrations/words-23-46/word-42-context.webp',
        alt: 'Ложка в окружении.',
        width: 320,
        height: 320,
      },
    },
  },
  'word-43': {
    target: 'лодка',
    variants: {
      main: {
        src: 'illustrations/words-23-46/word-43-main.webp',
        alt: 'Лодка.',
        width: 320,
        height: 320,
      },
      alternate: {
        src: 'illustrations/words-23-46/word-43-alternate.webp',
        alt: 'Лодка.',
        width: 320,
        height: 320,
      },
      context: {
        src: 'illustrations/words-23-46/word-43-context.webp',
        alt: 'Лодка в окружении.',
        width: 320,
        height: 320,
      },
    },
  },
  'word-44': {
    target: 'ухо',
    variants: {
      main: {
        src: 'illustrations/words-23-46/word-44-main.webp',
        alt: 'Ухо.',
        width: 320,
        height: 320,
      },
      alternate: {
        src: 'illustrations/words-23-46/word-44-alternate.webp',
        alt: 'Ухо.',
        width: 320,
        height: 320,
      },
      context: {
        src: 'illustrations/words-23-46/word-44-context.webp',
        alt: 'Ухо в окружении.',
        width: 320,
        height: 320,
      },
    },
  },
  'word-45': {
    target: 'пол',
    variants: {
      main: {
        src: 'illustrations/words-23-46/word-45-main.webp',
        alt: 'Пол.',
        width: 320,
        height: 320,
      },
      alternate: {
        src: 'illustrations/words-23-46/word-45-alternate.webp',
        alt: 'Пол.',
        width: 320,
        height: 320,
      },
      context: {
        src: 'illustrations/words-23-46/word-45-context.webp',
        alt: 'Пол в окружении.',
        width: 320,
        height: 320,
      },
    },
  },
  'word-46': {
    target: 'роса',
    variants: {
      main: {
        src: 'illustrations/words-23-46/word-46-main.webp',
        alt: 'Роса.',
        width: 320,
        height: 320,
      },
      alternate: {
        src: 'illustrations/words-23-46/word-46-alternate.webp',
        alt: 'Роса.',
        width: 320,
        height: 320,
      },
      context: {
        src: 'illustrations/words-23-46/word-46-context.webp',
        alt: 'Роса в окружении.',
        width: 320,
        height: 320,
      },
    },
  },
} as const;
export type IllustrationId = keyof typeof illustrations;
export type IllustrationVariant = 'main' | 'alternate' | 'context';
export const wordIllustrations: Record<string, IllustrationId> = {
  ...nextWordIllustrations,
  ...pilotWordIllustrations,
  ...bankWordIllustrations,
  АУ: 'lesson-call', МУ: 'word-106', МОХ: 'lesson-moss', СОМЫ: 'lesson-catfish', ОСЫ: 'lesson-wasps',
  ЙОГУРТ: 'lesson-yogurt', ЩУКА: 'lesson-pike', ПОДЪЕЗД: 'lesson-entrance', МИР: 'lesson-globe',
  ЭКРАН: 'word-57', НОСЫ: 'lesson-noses', РАНА: 'lesson-scratch', САМА: 'lesson-alone',
  ОНА: 'lesson-girl', МАЛЫ: 'lesson-tight', МАЛА: 'lesson-small', МАЛО: 'lesson-few',
  ВОДА: 'word-23',
  СОМ: 'word-24',
  ШАР: 'word-25',
  ДУБ: 'word-26',
  СУП: 'word-27',
  МЯЧ: 'word-28',
  СНЕГ: 'word-29',
  ЛЕС: 'word-30',
  ЛИСТ: 'word-31',
  МОСТ: 'word-32',
  ЗОНТ: 'word-33',
  ХЛЕБ: 'word-34',
  МОРЕ: 'word-35',
  ГОРА: 'word-36',
  НОГА: 'word-37',
  РОЗА: 'word-38',
  ВАЗА: 'word-39',
  КАША: 'word-40',
  ЧАШКА: 'word-41',
  ЛОЖКА: 'word-42',
  ЛОДКА: 'word-43',
  УХО: 'word-44',
  ПОЛ: 'word-45',
  РОСА: 'word-46',

  ДОМ: 'picture-01',
  КОТ: 'picture-02',
  ЛУНА: 'picture-03',
  РЫБА: 'picture-04',
  СЫР: 'picture-05',
  ЛИСА: 'picture-06',
  ЛИМОН: 'picture-07',
  БАНАН: 'picture-08',
  ЯБЛОКО: 'picture-09',
  МАШИНА: 'picture-10',
  ДЕРЕВО: 'picture-11',
  СОБАКА: 'picture-12',
  МАМА: 'word-01',
  ПАПА: 'word-02',
  МУХА: 'word-03',
  ОСА: 'word-04',
  СОСНА: 'word-05',
  УСЫ: 'word-06',
  НОС: 'word-07',
  СОН: 'word-08',
  РАМА: 'word-09',
  РУКА: 'word-10',
  МАК: 'word-11',
  ЛУК: 'word-12',
  СОК: 'word-13',
  РОТ: 'word-14',
  ТОРТ: 'word-15',
  КРОТ: 'word-16',
  СТОЛ: 'word-17',
  КИТ: 'word-18',
  САНИ: 'word-19',
  НИТКИ: 'word-20',
  ПИЛА: 'word-21',
  ЛАПА: 'word-22',
  КОШКА: 'picture-02',
};
export const textIllustrations: Record<string, IllustrationId> = {
  ...pilotTextIllustrations,
  'topic-story-echo': 'word-01',
  'story-cat': 'scene-01',
  'story-boat': 'scene-02',
  'story-seed': 'scene-03',
  'poem-cat': 'scene-04',
  'poem-rain': 'scene-05',
  'poem-step': 'scene-06',
};
