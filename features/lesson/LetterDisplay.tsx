import { names, type Settings } from './config';
import { expectsName } from './letter-practice';
export default function LetterDisplay({
  letter,
  settings,
}: {
  letter: string;
  settings: Pick<Settings, 'letterMode' | 'letterCase' | 'color'>;
}) {
  const lower = letter.toLocaleLowerCase('ru');
  const special: Record<string, string> = {
    Й: 'й’',
    Ч: 'ч’',
    Щ: 'щ’',
    Е: 'й’э',
    Ё: 'й’о',
    Ю: 'й’у',
    Я: 'й’а',
  };
  const byName = expectsName(letter, settings.letterMode);
  return (
    <div className="letter-display">
      <div
        className={
          'reading ' +
          (settings.color && !/[ЪЬ]/.test(letter)
            ? /[АЕЁИОУЫЭЮЯ]/.test(letter)
              ? 'vowel'
              : 'consonant'
            : '')
        }
      >
        {!byName
          ? `[${special[letter] ?? lower}]`
          : settings.letterCase === 'upper'
            ? letter
            : settings.letterCase === 'lower'
              ? lower
              : `${letter} ${lower}`}
      </div>
      {byName && (
        <p className="letter-name">
          {/[ЪЬЙ]/.test(letter)
            ? names[letter].toLowerCase()
            : `[${(names[letter] ?? letter).toLowerCase()}]`}
        </p>
      )}
    </div>
  );
}
