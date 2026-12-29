'use client';
import TrainerWorkspace from '../trainers/TrainerWorkspace';
import { BookOpen, CaseUpper, Images, LayoutGrid, LetterText, TextAlignStart } from 'lucide-react';
import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import CurriculumEntry from '../onboarding/CurriculumEntry';
import TrainerEntry from '../trainers/TrainerEntry';
import type { AnswerSection } from '../answers/types';
import LessonWorkspace from '../lesson/LessonWorkspace';
import AnswerEntry from '../answers/AnswerEntry';
import AnswerSettings from '../answers/AnswerSettings';
import { isTrainerId } from '../trainers/catalog';
import SectionTrainers from '../trainers/SectionTrainers';
import { sections, navigationSections, navigationSectionId, findTrainerLink } from '../trainers/navigation';
import {
  browserStorage,
  registerCurrentProfile,
  logoutProfile,
} from '../../lib/progress/profile-storage';
import LessonHeader from '../lesson/LessonHeader';
import LessonSidebar from '../lesson/LessonSidebar';
import ParentSettings from '../lesson/ParentSettings';
import RestDialog from '../lesson/RestDialog';
import MicrophoneConsent from '../lesson/MicrophoneConsent';
import type { LessonModel } from '../lesson/use-lesson';
import { stages, type Stage } from '../lesson/config';
import { textLabels, type TextKind } from '@/content/reading-library';
import Welcome from './Welcome';
import {
  FreeExposureContext,
  type ExposureRecorder,
} from '../free-practice/use-free-exposure';
import { setFreeAudioRecorder } from '../free-practice/audio';
import Cabinet from './Cabinet';
import About from './About';
import StylePicker, { type StyleValue } from './StylePicker';
import { PortalContext } from './portal-context';
import TextLibrary from '../library/TextLibrary';
import { usePortalHistory } from './use-portal-history';
import { readActivity, rememberActivity } from './last-activity';
import { parseProfile, profileKey, type Profile } from './profile';
import { NarrationLabel, useNarrationStatus } from '@/components/narration-status';

const recordFree: ExposureRecorder = async (input) => {
  const service = await import('../free-practice/service.js');
  await service.recordFreeExposure(input);
};
const firstEntryKey = 'reading-first-entry-v1';
const trainerIcons = [CaseUpper, LayoutGrid, LetterText, Images, TextAlignStart, BookOpen];

/** Shown once to children who already had a profile before the look could be chosen. */
function StyleChoice({
  value,
  onChange,
  onDone,
}: {
  value: StyleValue;
  onChange: (next: StyleValue) => void;
  onDone: () => void;
}) {
  return (
    <section className="portal-panel style-choice">
      <p className="eyebrow">ЧИТАЕМ ПО ШАГАМ</p>
      <h1>Какой вид удобнее?</h1>
      <p>
        Появился выбор вида приложения. Выберите вместе с ребёнком. Поменять
        можно в любой момент в «Для взрослого».
      </p>
      <StylePicker value={value} onChange={onChange} name="first-style" />
      <button className="primary" onClick={onDone}>
        Продолжить →
      </button>
    </section>
  );
}

export default function AppPortal({
  model,
  children,
}: {
  model: LessonModel;
  children: ReactNode | ((onAnswer: () => void, onSentences: () => void) => ReactNode);
}) {
  const [profile, setProfile] = useState<Profile | null>(() => {
      try {
        return parseProfile(browserStorage.getItem(profileKey));
      } catch {
        return null;
      }
    }),
    [view, setView] = useState(() => {
      try {
        return parseProfile(browserStorage.getItem(profileKey)) &&
          browserStorage.getItem(firstEntryKey) === 'pending'
          ? 'curriculum'
          : 'home';
      } catch {
        return 'home';
      }
    }),
    [menuOpen, setMenuOpen] = useState(false),
    [last, setLast] = useState(readActivity),
    [games, setGames] = useState(false),
    [warning, setWarning] = useState('');
  const trainersHeading = useRef<HTMLHeadingElement>(null);
  const returnToTrainers = useRef(false);
  useLayoutEffect(() => {
    if (view !== 'home' || !returnToTrainers.current) return;
    returnToTrainers.current = false;
    const heading = trainersHeading.current;
    heading?.focus({ preventScroll: true });
    heading?.scrollIntoView({ block: 'start', behavior: 'instant' });
  }, [view]);
  const narration = useNarrationStatus(model.speaking, model.narrationStatus);
  function showTrainers() {
    const heading = trainersHeading.current;
    if (!heading) return;
    const reduceMotion =
      !model.settings.motion ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    heading.focus({ preventScroll: true });
    heading.scrollIntoView({
      behavior: reduceMotion ? 'instant' : 'smooth',
      block: 'start',
    });
  }
  const freePractice = view === 'lesson' || view in textLabels;
  useLayoutEffect(() => {
    setFreeAudioRecorder(freePractice ? recordFree : null);
    return () => setFreeAudioRecorder(null);
  }, [freePractice]);
  const { layout, look, paper, interfaceScale } = model.settings;
  const style: StyleValue = { layout, look, paper };
  useLayoutEffect(() => {
    const root = document.documentElement;
    root.dataset.layout = layout;
    root.dataset.look = look;
    root.dataset.paper = paper;
  }, [layout, look, paper]);
  useLayoutEffect(() => {
    document.documentElement.dataset.interfaceScale = String(interfaceScale);
    return () => {
      delete document.documentElement.dataset.interfaceScale;
    };
  }, [interfaceScale]);
  useEffect(() => {
    if (!menuOpen) return;
    const narrow = window.matchMedia('(max-width: 699px)');
    const close = () => setMenuOpen(false);
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    const trigger = document.querySelector<HTMLElement>('.app-bar-menu');
    const panel = document.querySelector<HTMLElement>('.app-nav');
    panel?.querySelector<HTMLElement>('.app-nav-close')?.focus();
    window.addEventListener('keydown', escape);
    narrow.addEventListener('change', close);
    return () => {
      window.removeEventListener('keydown', escape);
      narrow.removeEventListener('change', close);
      if (!document.activeElement || document.activeElement === document.body || panel?.contains(document.activeElement))
        trigger?.focus({ preventScroll: true });
    };
  }, [menuOpen]);
  function changeStyle(next: StyleValue) {
    model.update('layout', next.layout);
    model.update('look', next.look);
    model.update('paper', next.paper);
  }
  function go(v: string) {
    try {
      if (v === 'curriculum') browserStorage.setItem(firstEntryKey, 'pending');
      else if (view === 'curriculum')
        browserStorage.setItem(firstEntryKey, 'deferred');
    } catch {
      setWarning(
        'Не удалось сохранить место настройки. Прогресс заданий остаётся в сохранении.',
      );
    }
    model.setLessonActive(v === 'lesson');
    model.setExternalActivity(v.startsWith('answer:'));
    model.stop();
    model.setLessonMic(false);
    model.setPaused(false);
    model.setRest(false);
    setGames(false);
    model.setParent(false);
    setMenuOpen(false);
    setView(v);
    window.scrollTo({ top: 0, behavior: 'instant' });
  }
  function start(id: string) {
    if (id.startsWith('section:')) {
      go('section:' + navigationSectionId(id.slice('section:'.length)));
      return;
    }
    if (/^answer:(letters|syllables|words)$/.test(id)) {
      const stage = id.split(':')[1] as Stage;
      if (model.stage !== stage) model.navigate(stage, 'read');
      go(id);
      return;
    }
    if (/^lesson:(letters|syllables|words):answer$/.test(id)) {
      const stage = id.split(':')[1] as Stage;
      if (model.stage !== stage) model.navigate(stage, 'read');
      go('answer:' + stage);
      return;
    }
    if (id.startsWith('lesson:')) {
      const [, stage, mode] = id.split(':');
      if (
        !mode &&
        model.stage === stage &&
        (view === 'lesson' || view.startsWith('answer:'))
      ) {
        setMenuOpen(false);
        return;
      }
      model.openLesson(
        stage as Stage,
        (mode || 'read') as 'read' | 'fly' | 'type',
      );
      go('lesson');
      return;
    }
    if (id.startsWith('picture:')) {
      model.update('pictureMode', id.endsWith(':letters') ? 'letters' : 'free');
      model.openLesson('pictures', 'type', id.endsWith(':letters') ? 'letters' : 'free');
      go('lesson');
      return;
    }
    if (stages.some((s) => s.id === id)) {
      model.openLesson(id as Stage, 'read');
      go('lesson');
    } else go(id);
  }
  async function save(p: Profile, nextStyle: StyleValue, voice: 'female' | 'male', direct: boolean) {
    const creating = !profile;
    try {
      if (creating) browserStorage.setItem(firstEntryKey, direct ? 'deferred' : 'pending');
      registerCurrentProfile(p);
      setProfile(p);
      changeStyle(nextStyle);
      if (voice !== model.settings.voice) {
        model.update('voice', voice);
        model.update('narrator', voice === 'male' ? 'piper-denis' : 'piper-irina');
      }
      model.update('styleChosen', true);
      setWarning('');
    } catch {
      setWarning('Браузер не разрешил сохранить профиль. Попробуйте ещё раз.');
      window.scrollTo({ top: 0, behavior: 'instant' });
      return;
    }
    if (!creating && profile?.age !== p.age) {
      try {
        const { persistProfileAge } = await import('../entry08/profile-age-storage');
        await persistProfileAge(p.age);
      } catch {
        setWarning('Профиль сохранён. Возраст дорожки обновится при следующем открытии.');
      }
    }
    go(creating ? (direct ? 'home' : 'curriculum') : 'cabinet');
  }
  function logout() {
    model.stop();
    model.setLessonMic(false);
    try {
      logoutProfile();
    } catch {
      setWarning('Не удалось выйти из профиля. Попробуйте ещё раз.');
    }
  }
  const route = view === 'lesson'
      ? model.stage === 'pictures'
        ? `picture:${model.settings.pictureMode}`
        : `lesson:${model.stage}:${model.mode}`
      : view;
  usePortalHistory(route, model.ready, start,
    model.rest || model.paused ? games ? 'games' : 'movement' : null,
    next => {
      model.stop();
      if (!next) model.schedule.returned(false);
      setMenuOpen(false);
      setGames(next === 'games');
      model.setPaused(false);
      model.setRest(!!next);
    },
  );
  const registerActivity = (id: string) => {
    const saved = rememberActivity(id);
    if (saved) setLast(prev => prev?.route === id ? prev : saved);
  };
  useEffect(() => {
    if (profile && model.ready && model.settings.styleChosen && !['program','curriculum'].includes(route))
      registerActivity(route);
  }, [route, model.ready, model.settings.styleChosen, profile]);
  const trainerId = view.startsWith('trainer:') ? view.split(':')[1] : '';
  const section = sections.find(
    (s) =>
      s.id ===
      view.split(':')[
        view.startsWith('trainer:') || view.startsWith('group:') ? 2 : 1
      ],
  );
  const selectedTrainer = findTrainerLink(view);
  const navigationSection = view.startsWith('section:')
    ? navigationSections.find(item => item.id === navigationSectionId(view.slice('section:'.length)))
    : undefined;
  const selectedItem = view.startsWith('answer:')
    ? 'lesson:' + view.split(':')[1]
    : view === 'lesson'
      ? `lesson:${model.stage}`
      : view;
  const returnToLesson = useEffectEvent(() => go('lesson'));
  useEffect(() => {
    if (view.startsWith('answer:') && model.stage !== view.split(':')[1])
      returnToLesson();
  }, [view, model.stage]);
  // Settings and progress come from storage right after the first render; wait for them before choosing a screen.
  if (!model.ready) return null;
  const askStyle =
    !!profile &&
    !model.settings.styleChosen &&
    view !== 'about' &&
    view !== 'edit';
  // «Фокус» shows a task without the app header and the section menu; the task has its own bar.
  const focusActivity =
    layout === 'focus' &&
    (view === 'lesson' ||
      view.startsWith('answer:') ||
      view.startsWith('group:parts:') ||
      view.startsWith('trainer:read_meaning:')) &&
    !!profile &&
    !askStyle;
  const firstVisit = !profile;
  const preferred = stages.find((stage) => stage.id === profile?.start)?.name ??
    textLabels[profile?.start as TextKind];
  return (
    <div
      data-vision={model.settings.colorVision}
      data-audio={model.settings.sound ? 'on' : 'off'}
      onClickCapture={narration.rememberSpeaker}
      className={'app-root ' + (model.settings.motion ? 'motion' : 'calm') + (firstVisit ? ' guest' : '')}
    >
      {!focusActivity && (
        <LessonHeader
          model={model}
          menuOpen={menuOpen}
          onAbout={() => go('about')}
          onHome={() => go('home')}
          onCabinet={() => go('cabinet')}
          onMenu={() => setMenuOpen(true)}
          active={view}
          hasProfile={!!profile}
        />
      )}
      <span className="voice-status" role="status" aria-atomic="true">{narration.message}</span>
      <NarrationLabel.Provider value={narration.label}>
      <PortalContext.Provider value={{ home: () => go('home') }}>
        <main
          className={'app-layout' + (focusActivity ? ' focus-activity' : '')}
        >
          {profile && <LessonSidebar
            model={model}
            active={view === 'lesson' ? model.stage : (navigationSection?.id ?? section?.id ?? view)}
            selectedItem={selectedItem}
            onSelect={start}
            onAbout={() => go('about')}
            onCabinet={() => go('cabinet')}
            onGames={() => {
              model.stop();
              model.setRest(true);
              setGames(true);
            }}
            onClose={() => setMenuOpen(false)}
            open={menuOpen}
          />}
          <div className="app-content" inert={menuOpen}>
            {(warning || model.storageWarning) && (
              <p role="alert" className="storage-note">
                {warning || model.storageWarning}
              </p>
            )}
            {(!profile || view === 'edit') && (
              <div hidden={view === 'about'}>
                <Welcome
                  profile={profile}
                  voice={model.settings.voice}
                  style={style}
                  onSave={save}
                  onCancel={profile ? () => go('cabinet') : undefined}
                />
              </div>
            )}
            {view === 'about' ? (
              <>
                <button className="about-return" onClick={() => go('home')}>
                  {profile ? '← На главную' : '← К знакомству'}
                </button>
                <About />
              </>
            ) : !profile || view === 'edit' ? null : askStyle ? (
              <StyleChoice
                value={style}
                onChange={changeStyle}
                onDone={() => model.update('styleChosen', true)}
              />
            ) : ['curriculum','programs','program','report'].includes(view) ? (
              <CurriculumEntry
                key={view}
                catalog={view === 'programs'}
                resume={view === 'program' || view === 'report' ? view : undefined}
                onStudy={registerActivity}
                suspended={model.parent || model.rest || model.paused}
                settings={model.settings}
                sound={model.settings.sound}
                speak={model.speak}
                onPreferences={(q) => {
                  if (q.motionAllowed !== undefined)
                    model.update('motion', q.motionAllowed);
                  if (q.audioUsable !== undefined && q.audioUsable !== null)
                    model.update('sound', q.audioUsable);
                }}
                onExit={() => {
                  returnToTrainers.current = true;
                  go('home');
                }}
              />
            ) : navigationSection ? (
              <SectionTrainers section={navigationSection} onSelect={start} />
            ) : view === 'lesson' ? (
              <FreeExposureContext.Provider value={recordFree}>
                {typeof children === 'function'
                  ? children(() => start('lesson:' + model.stage + ':answer'), () => start('sentences'))
                  : children}
              </FreeExposureContext.Provider>
            ) : view.startsWith('answer:') ? (
              <LessonWorkspace
                model={model}
                answer
                onAnswer={() => {}}
                onPractice={(mode) =>
                  start('lesson:' + model.stage + ':' + mode)
                }
                controls={<AnswerSettings model={model} />}
              >
                <AnswerEntry
                  key={view + ':' + model.settings.unit}
                  model={model}
                  section={view.split(':')[1] as AnswerSection}
                />
              </LessonWorkspace>
            ) : selectedTrainer &&
              section &&
              (selectedTrainer.modes || trainerId === 'read_meaning') ? (
              <TrainerWorkspace
                key={selectedTrainer.id}
                trainer={selectedTrainer}
                section={section.id}
                model={model}
                onExit={() => start(`section:${section.id}`)}
              />
            ) : view === 'cabinet' ? (
              <Cabinet
                profile={profile}
                stars={model.stars}
                history={model.history}
                lastTitle={last?.title}
                onContinue={() => start(last?.route ?? profile.start)}
                onPrograms={() => go('programs')}
                onResults={() => go('report')}
                onPersonal={() => go('curriculum')}
                onEdit={() => go('edit')}
                onLogout={logout}
              />
            ) : isTrainerId(trainerId) ? (
              <TrainerEntry
                key={view}
                trainerId={trainerId}
                section={section?.id}
                title={findTrainerLink(view)?.title}
                sound={model.settings.sound}
                speak={model.speak}
                exitLabel={
                  section ? `К разделу «${section.name}»` : 'Все тренажёры'
                }
                onExit={() => go(section ? 'section:' + section.id : 'home')}
              />
            ) : view in textLabels ? (
              <FreeExposureContext.Provider value={recordFree}>
                <TextLibrary key={view} kind={view as TextKind} model={model} onExit={next => next ? start(next) : go('home')} />
              </FreeExposureContext.Provider>
            ) : (
              <section className="portal-panel home-panel">
                <div className="home-greeting">
                  <div>
                    <h1>Привет, {profile.name}!</h1>
                    <p>{last ? <>Последнее занятие&nbsp;— «{last.title}».</> : <>Начнём с тренажёра «{preferred}» или выберем другой?</>}</p>
                  </div>
                  <img src="./reading-fox.webp" width="104" height="104" alt="" />
                </div>
                <div className="portal-actions home-actions">
                  <button
                    type="button"
                    className="primary"
                    onClick={() => start(last?.route ?? profile.start)}
                  >
                    {last ? 'Продолжить занятие →' : 'Начать занятие →'}
                  </button>
                  <button type="button" onClick={() => go('programs')}>
                    Учебные программы
                  </button>
                  <button
                    type="button"
                    aria-controls="home-trainers"
                    onClick={showTrainers}
                  >
                    Все тренажёры ↓
                  </button>
                </div>
                <h2 ref={trainersHeading} tabIndex={-1} className="home-trainers-heading">
                  Все тренажёры
                </h2>
                <div id="home-trainers" className="portal-grid">
                  {navigationSections.map((s, i) => {
                    const Icon = trainerIcons[i] ?? BookOpen;
                    return (
                    <button
                      className="portal-card"
                      key={s.id}
                      onClick={() => {
                        if (s.items.length === 1) start(s.items[0].id);
                        else go('section:' + s.id);
                      }}
                    >
                      <small><Icon size={22} aria-hidden="true" />ШАГ {i + 1}</small>
                      <b>{s.name}</b>
                      <span>
                        {s.description}
                      </span>
                    </button>
                    );
                  })}
                </div>
                <p className="storage-note">
                  Прогресс сохраняется в этом браузере.
                </p>
              </section>
            )}
            <footer className="portal-footer">
              <span>by Vetka_Star</span>
              <button className="footer-about" onClick={() => go('about')}>
                О проекте
              </button>
            </footer>
          </div>
        </main>
      </PortalContext.Provider>
      </NarrationLabel.Provider>
      <ParentSettings model={model} />
      <RestDialog model={model} games={games} setGames={setGames} />
      <MicrophoneConsent model={model} />
    </div>
  );
}
