"""Register complete 320/640 WebP pairs. Pass --require-all to check the release set."""

import argparse
import hashlib
import json
from pathlib import Path

from PIL import Image


ROOT = Path(__file__).resolve().parents[1]
PACKAGE = Path('illustrations/words-100-138')
# IDs are permanent even when individual files arrive out of order.
WORDS = {
    100: 'ПАРК', 101: 'РЕКА', 102: 'РАДУГА', 103: 'ВОРОНА',
    104: 'УТКА', 105: 'КУРИЦА', 106: 'КОРОВА', 107: 'КОЗА',
    108: 'ЛОШАДЬ', 109: 'ЗАЯЦ', 110: 'БЕЛКА', 111: 'ЁЖ',
    112: 'ЧЕРЕПАХА', 113: 'УЛИТКА', 114: 'БАБОЧКА', 115: 'ЦВЕТОК',
    116: 'ГРИБ', 117: 'МОРКОВЬ', 118: 'ОГУРЕЦ', 119: 'ПОМИДОР',
    120: 'АРБУЗ', 121: 'ДЫНЯ', 122: 'ГРУША', 123: 'СЛИВА',
    124: 'ВИШНЯ', 125: 'КЛУБНИКА', 126: 'ЧАСЫ', 127: 'КНИГА',
    128: 'РУЧКА', 129: 'КАРАНДАШ', 130: 'ШАРФ', 131: 'БОТИНКИ',
    132: 'ПЛАТЬЕ', 133: 'ЗАМОК', 134: 'ПОЕЗД', 135: 'САМОЛЁТ',
    136: 'РАКЕТА', 137: 'ВЕЛОСИПЕД', 138: 'АВТОБУС',
}
ALTS = {
    'ПАРК': 'Парк с деревьями и скамейкой у дорожки.',
    'РЕКА': 'Река течёт между зелёными берегами.',
    'РАДУГА': 'Радуга между двумя облаками.',
    'ВОРОНА': 'Серая ворона с чёрными крыльями.',
    'УТКА': 'Утка с зелёной головой и жёлтым клювом.',
    'КУРИЦА': 'Рыжая курица с красным гребешком.',
    'КОРОВА': 'Белая корова с тёмными пятнами.',
    'ЗАЯЦ': 'Заяц с длинными ушами сидит на задних лапах.',
    'БЕЛКА': 'Рыжая белка с пушистым хвостом и кисточками на ушах.',
    'ЧЕРЕПАХА': 'Черепаха вытянула голову из-под панциря.',
    'УЛИТКА': 'Улитка с коричневой спиральной раковиной.',
    'БАБОЧКА': 'Голубая бабочка с раскрытыми крыльями.',
    'ЦВЕТОК': 'Цветок с белыми лепестками и жёлтой серединкой.',
    'ГРИБ': 'Гриб с коричневой шляпкой на толстой светлой ножке.',
    'МОРКОВЬ': 'Оранжевая морковь с зелёной ботвой.',
    'ОГУРЕЦ': 'Зелёный огурец с бугорками на кожице.',
    'ПОМИДОР': 'Красный помидор с зелёной плодоножкой.',
    'АРБУЗ': 'Полосатый арбуз и красная долька с чёрными семечками.',
    'ДЫНЯ': 'Жёлтая дыня и долька со светлой мякотью.',
    'ГРУША': 'Жёлтая груша с румяным боком и зелёным листочком.',
    'СЛИВА': 'Фиолетовая слива с листочком.',
    'ВИШНЯ': 'Вишня. Две красные ягоды на длинных черешках.',
    'КЛУБНИКА': 'Красная клубника с зелёными листочками.',
    'ЧАСЫ': 'Круглые часы со стрелками и двумя звонками сверху.',
    'КНИГА': 'Раскрытая книга с жёлтой лентой-закладкой.',
    'РУЧКА': 'Шариковая ручка с прозрачным корпусом и синим колпачком.',
    'КАРАНДАШ': 'Заточенный жёлтый карандаш с розовым ластиком.',
    'ШАРФ': 'Голубой вязаный шарф с белыми полосками и бахромой.',
    'БОТИНКИ': 'Коричневые ботинки на шнурках.',
    'ПЛАТЬЕ': 'Голубое платье в белый горошек с круглым воротником.',
    'ЗАМОК': 'Каменный замок с тремя башнями и деревянными воротами.',
    'ПОЕЗД': 'Синий поезд с вагоном на рельсах.',
    'САМОЛЁТ': 'Белый самолёт с синей полосой и двумя двигателями.',
    'РАКЕТА': 'Ракета с круглым иллюминатором взлетает, из сопла вырывается пламя.',
    'ВЕЛОСИПЕД': 'Двухколёсный велосипед с бирюзовой рамой.',
    'АВТОБУС': 'Жёлтый автобус с большими окнами и двумя дверями.',
}
GALLERIES = {
    'КОЗА': {
        'main': 'Белая коза с рогами и бородкой.',
        'alternate': 'Пятнистая коза лежит, подогнув ноги.',
        'context': 'Коза щиплет траву у изгороди.',
    },
    'ЛОШАДЬ': {
        'main': 'Рыжая лошадь с длинным хвостом.',
        'alternate': 'Серая лошадь бежит.',
        'context': 'Лошадь пасётся на лугу.',
    },
    'ЁЖ': {
        'main': 'Ёж с колючей спиной.',
        'alternate': 'Ёж свернулся клубком.',
        'context': 'Ёж идёт по осенним листьям.',
    },
}


def describe(path, width):
    with Image.open(path) as image:
        if image.format != 'WEBP' or image.size != (width, width) or image.n_frames != 1:
            raise ValueError(f'Expected a single {width}x{width} WebP: {path}')
        image.load()
    data = path.read_bytes()
    return dict(src=path.relative_to(ROOT / 'public').as_posix(), width=width,
                height=width, bytes=len(data), sha256=hashlib.sha256(data).hexdigest())


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--require-all', action='store_true')
    args = parser.parse_args()
    words, records, sources = {}, {}, {}
    images, missing = [], []
    folder = ROOT / 'public' / PACKAGE
    for number, word in WORDS.items():
        identifier = f'word-{number}'
        variants = GALLERIES.get(word) or {'main': ALTS[word]}
        pairs = {}
        for variant in variants:
            stem = f'{identifier}-{variant}'
            small = folder / f'{stem}.webp'
            large = folder / f'{stem}-640w.webp'
            if small.is_file() and large.is_file():
                pairs[variant] = (small, large)
            else:
                missing.append(stem)
        if len(pairs) != len(variants):
            continue
        words[word] = identifier
        records[identifier] = dict(target=word.lower())
        for variant, (small, large) in pairs.items():
            primary, retina = describe(small, 320), describe(large, 640)
            images.extend((primary, retina))
            src = primary['src']
            sources[src] = f"{src} 320w, {retina['src']} 640w"
            records[identifier][variant] = dict(src=src, alt=variants[variant])
    if args.require_all and missing:
        parser.error('Missing pairs: ' + ', '.join(missing))
    if len({item['sha256'] for item in images}) != len(images):
        parser.error('Duplicate WebP files in the word set')

    def export(name, data):
        return f'export const {name} = ' + json.dumps(data, ensure_ascii=False, indent=2) + ' as const;\n'

    catalog = ('// Generated by tools/prepare-word-illustrations.py.\n'
               + export('bankWordIllustrations', words)
               + export('bankPictures', records)
               + export('bankIllustrationSources', sources))
    audit = json.dumps(dict(words=words, images=images), ensure_ascii=False, indent=2) + '\n'
    (ROOT / 'content/word-bank-illustrations.ts').write_text(catalog, encoding='utf-8')
    (ROOT / 'docs/WORD-ILLUSTRATIONS-IMPORT.json').write_text(audit, encoding='utf-8')
    print(f'{len(words)}/{len(WORDS)} words, {len(images)} WebP files')
    if missing:
        print('Missing pairs: ' + ', '.join(missing))


if __name__ == '__main__':
    main()
