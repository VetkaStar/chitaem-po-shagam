'use client';
import { useState } from 'react';
import { ChevronDown, LockKeyhole, SlidersHorizontal } from 'lucide-react';
import { stages } from '../lesson/config';
import { textLabels } from '@/content/reading-library';
import StylePicker, { type StyleValue } from './StylePicker';
import type { Profile } from './profile';
export default function Welcome({
  profile,
  onSave,
  voice: savedVoice,
  style: savedStyle,
  onCancel,
}: {
  profile: Profile | null;
  voice: 'female' | 'male';
  style: StyleValue;
  onSave: (p: Profile, style: StyleValue, voice: 'female' | 'male', direct: boolean) => Promise<void>;
  onCancel?: () => void;
}) {
  const [name, setName] = useState(profile?.name || ''),
    [age, setAge] = useState(profile?.age || ''),
    [start, setStart] = useState(profile?.start || 'syllables'),
    [draftStyle, setStyle] = useState<StyleValue>(),
    [draftVoice, setVoice] = useState<'female' | 'male'>(),
    [saving, setSaving] = useState(false);
  const style = draftStyle ?? savedStyle;
  const voice = draftVoice ?? savedVoice;
  return (
    <section className={profile ? 'welcome edit-profile' : 'welcome first-visit'}>
      {!profile && (
        <div className="welcome-intro">
          <p className="eyebrow">Бесплатный тренажёр чтения</p>
          <h1>Учимся читать <em>в своём темпе</em></h1>
          <p>От первых букв до рассказов.<span> Можно слушать, читать вслух и заниматься вместе со взрослым.</span></p>
          <img src="./reading-fox.webp" width="640" height="640" alt="" fetchPriority="high" />
        </div>
      )}
      <form
        className="portal-panel"
        onSubmit={(e) => {
          e.preventDefault();
          if (saving || !name.trim() || !age) return;
          const direct = (e.nativeEvent as SubmitEvent).submitter?.getAttribute('value') === 'trainers';
          setSaving(true);
          void onSave({ name: name.trim(), age, start }, style, voice, direct)
            .finally(() => setSaving(false));
        }}
      >
        {profile ? <h1>Настроим профиль</h1> : (
          <>
            <h2>Давай знакомиться</h2>
            <p>Продолжи знакомство, чтобы подобрать задания, или сразу выбери тренажёр.</p>
          </>
        )}
        <div className="profile-fields">
          <label>
            Как тебя называть?
            <input
              required
              maxLength={30}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Имя или прозвище"
              autoComplete="off"
            />
          </label>
          <label>
            Сколько тебе лет?
            <select
              required
              value={age}
              onChange={(e) => setAge(e.target.value)}
            >
              <option value="" disabled>
                Возраст
              </option>
              {age === '12+' && <option value="12+">12+ (уточните возраст)</option>}
              {['3', '4', '5', '6', '7', '8', '9', '10', '11', '12', '13+'].map(
                (v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ),
              )}
            </select>
          </label>
        </div>
        <details className="welcome-options">
          <summary>
            <SlidersHorizontal size={18} />
            Вид, голос и тренажёр
            <ChevronDown size={18} />
          </summary>
          <fieldset>
          <legend>Какой вид удобнее?</legend>
          <StylePicker
            value={style}
            onChange={setStyle}
            name="welcome-style"
          />
        </fieldset>
        <fieldset>
          <legend>Каким голосом озвучивать?</legend>
          <div className="start-options">
            {(['female', 'male'] as const).map((value) => (
              <label key={value} className={voice === value ? 'chosen' : ''}>
                <input
                  type="radio"
                  name="voice"
                  checked={voice === value}
                  onChange={() => setVoice(value)}
                />
                {value === 'female' ? 'Женский' : 'Мужской'}
              </label>
            ))}
          </div>
          <p>При первом прослушивании загрузятся голос (около 63 МБ) и программа озвучки.</p>
        </fieldset>
        <fieldset>
          <legend>Что откроет кнопка «Начать занятие» на главной?</legend>
          <div className="start-options">
            {[
              ...stages.map((s) => ({ id: s.id, name: s.name })),
              ...Object.entries(textLabels).map(([id, name]) => ({ id, name })),
            ].map((s) => (
              <label key={s.id} className={start === s.id ? 'chosen' : ''}>
                <input
                  type="radio"
                  name="start"
                  value={s.id}
                  checked={start === s.id}
                  onChange={() => setStart(s.id)}
                />
                {s.name}
              </label>
            ))}
          </div>
        </fieldset>
        </details>
        <button type="submit" className="primary" disabled={saving || !name.trim() || !age}>
          {profile ? 'Сохранить изменения' : 'Продолжить →'}
        </button>
        {!profile && (
          <button type="submit" value="trainers" className="welcome-direct" disabled={saving || !name.trim() || !age}>
            Сразу к тренажёрам
          </button>
        )}
        {onCancel && (
          <button type="button" className="welcome-direct" disabled={saving} onClick={onCancel}>
            Отмена
          </button>
        )}
        <p className="welcome-privacy">
          <LockKeyhole size={16} />
          Имя, возраст и прогресс хранятся только в этом браузере. При очистке данных сайта они удалятся.
        </p>
      </form>
    </section>
  );
}
