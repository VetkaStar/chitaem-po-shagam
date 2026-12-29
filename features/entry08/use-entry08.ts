import { ageVisitBudget, syncProfileAge } from '../../lib/entry08/profile-age';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import type { CurriculumController } from '../curriculum/controller';
import type { Supply } from '../../lib/curriculum/types';
import type { Settings } from '../lesson/config';
import bank from '../../content/curriculum/lite-bank.json';
import { entry as E } from '../../lib/entry08/api';
import type { EntryState, EntryUi } from '../../lib/entry08/types';
import { migrateAnswers, questionPage } from '../../lib/entry08/migration';
import { entryHistory } from '../../lib/entry08/profile';
import { needsPrintProbe, pendingLetters, placementEntry, prepareLetters, printAnswer, startLevels, suggestedStart } from '../../lib/entry08/placement';
import * as P from '../../lib/entry08/personal';
import { createEntryMedia } from './media';
import { browserStorage } from '../../lib/progress/profile-storage';
import { parseProfile, profileKey } from '../portal/profile';

export function useEntry08(
  controller: CurriculumController,
  supply: Supply,
  settings: Settings,
  onExit: () => void,
  injectedMedia?: ReturnType<typeof createEntryMedia>,
  suspended = false,
) {
  const [state, setState] = useState(() => controller.snapshot());
  const [busy, setBusy] = useState(true),
    [error, setError] = useState(''),
    [status, setStatus] = useState(''),
    [capturing, setCapturing] = useState(false);
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const suspendedRef = useRef(suspended);
  suspendedRef.current = suspended;
  const mediaRef = useRef<ReturnType<typeof createEntryMedia> | null>(null);
  const media = (mediaRef.current ??=
    injectedMedia ?? createEntryMedia(() => settingsRef.current));
  const tail = useRef(Promise.resolve()),
    alive = useRef(true),
    generation = useRef(0);
  const snapshot = () => controller.snapshot();
  const current = () => snapshot().profile.entry08;
  const ui = () => snapshot().profile.entry08Ui!;
  const personal = () => {
    const p = snapshot().profile;
    return p.entry08 ? p.personalPath08?.[p.entry08.id] : undefined;
  };
  const save = async (update: {
    entry?: EntryState;
    ui?: EntryUi;
    personal?: P.PersonalRun;
  }) => {
    const s = snapshot();
    // Omit cleared optional fields. Saved progress accepts JSON values only.
    const ui = { ...(update.ui ?? s.profile.entry08Ui!) };
    if (ui.printProbe === undefined) delete ui.printProbe;
    if (ui.startLevel === undefined) delete ui.startLevel;
    const next = await controller.saveEntry08(s.storageRevision, {
      ...update,
      ui,
    });
    if (alive.current) setState(next);
  };
  const queue = (fn: () => Promise<void>) => {
    if (alive.current) {
      setBusy(true);
      setError('');
    }
    const result = tail.current
      .then(fn)
      .catch((e: unknown) => {
        if (!alive.current || (e instanceof Error && e.message === 'ABORTED'))
          return;
        setError(
          e instanceof Error && e.message.includes('REVISION_CONFLICT')
            ? 'Сохранение изменилось в другой вкладке. Обнови страницу, чтобы продолжить.'
            : 'Не удалось выполнить действие. Попробуй ещё раз. Прогресс сохранён.',
        );
      })
      .finally(() => {
        if (alive.current) setBusy(false);
      });
    tail.current = result;
    return result;
  };
  const halt = async () => {
    generation.current++;
    const e = current(),
      p = personal();
    try {
      if (e && (e.active?.captureId || e.active?.audio || p?.active?.captureId || p?.active?.audio))
        await save({
          entry: E.cancelCapture(E.cancelAudio(e)),
          ...(p ? { personal: P.cancelPersonalMedia(p) } : {}),
        });
    } finally {
      media.stopSpeech();
      media.stopRecognition();
      if (alive.current) setCapturing(false);
    }
  };
  const advance = async (e: EntryState) => {
    const plan = E.nextScreen(e, bank);
    if (plan.kind === 'open') e = E.openCard(e, bank, plan);
    const page =
      plan.kind === 'pause'
        ? 'pause'
        : plan.kind === 'report'
          ? 'report'
          : plan.kind === 'access'
            ? 'access'
            : 'probe';
    await save({ entry: e, ui: { ...ui(), page,
      printProbe: page === 'report' && needsPrintProbe(e) ? 'word' : undefined,
    } });
  };
  const ensureEntry = () =>
    current() ??
    E.createEntry(
      firstProbeAnswers(ui().answers),
      crypto.randomUUID(),
      entryHistory(snapshot().profile),
    );
  const simpleAudio = async (text: string) => {
    await halt();
    if (!alive.current || document.hidden || suspendedRef.current) return;
    const epoch = generation.current;
    void media.speak(text).catch((e) => {
      if (
        alive.current &&
        epoch === generation.current &&
        e.message !== 'ABORTED'
      )
        setStatus(
          'Звук не включился. Проверь звук в настройках или продолжи без озвучки.',
        );
    });
  };
  const audio = async (scope: string, optionId?: string) => {
    await halt();
    if (!alive.current || document.hidden || suspendedRef.current) return;
    const e = current();
    if (!e) return;
    const request = E.requestAudio(e, bank, {
      scope,
      optionId,
      userGesture: true,
    });
    const epoch = generation.current;
    await save({ entry: request.state });
    if (!alive.current || document.hidden || epoch !== generation.current)
      return;
    void media
      .speak(request.effect.text)
      .then(
        () => true,
        () => false,
      )
      .then((ok) =>
        queue(async () => {
          if (epoch !== generation.current || !alive.current) return;
          await save({
            entry: E.finishAudio(current()!, { ...request.effect, ok }),
          });
          if (!ok) setStatus('Звук не включился. Можно попробовать ещё раз.');
        }),
      );
  };
  const startMic = async (isPersonal = false) => {
    await halt();
    if (!alive.current || document.hidden || suspendedRef.current) return;
    const epoch = generation.current,
      trial = ui().page === 'mic_trial',
      captureId = crypto.randomUUID();
    const instanceId = isPersonal
      ? personal()?.active?.instanceId
      : current()?.active?.instanceId;
    if (!trial) {
      if (isPersonal)
        await save({
          personal: P.startPersonalCapture(personal()!, captureId),
        });
      else await save({ entry: E.startCapture(current()!, captureId) });
    }
    if (!alive.current || epoch !== generation.current) return;
    setCapturing(true);
    setStatus('Готовим микрофон…');
    void media
      .recognize({
        onReady: () => {
          if (alive.current && epoch === generation.current)
            setStatus('Говори. Когда закончишь, нажми «Готово».');
        },
      })
      .then((result) =>
        queue(async () => {
          if (epoch !== generation.current || !alive.current) return;
          setCapturing(false);
          setStatus('');
          if (trial) {
            if (result.error || !result.transcript.trim()) {
              setStatus(E.speechIssue(result.error ?? 'no_speech').message);
              return;
            }
            await advance(
              E.accessReady(ensureEntry(), {
                voiceAvailable: true,
                voiceOptIn: true,
              }),
            );
          } else if (isPersonal) {
            await save({
              personal: P.answerPersonal(personal()!, supply.curriculum, {
                kind: 'speech',
                instanceId: instanceId!,
                captureId,
                value: result.transcript,
                isFinal: result.isFinal,
                confidence: result.confidence,
                error: result.error,
              }),
            });
            if (result.error) setStatus(E.speechIssue(result.error).message);
          } else
            await save({
              entry: E.submitSpeech(current()!, bank, {
                ...result,
                instanceId,
                captureId,
              }),
            });
        }),
      )
      .catch((e) => {
        if (
          alive.current &&
          epoch === generation.current &&
          e.message !== 'ABORTED'
        ) {
          setCapturing(false);
          setStatus('Микрофон недоступен. Можно отвечать нажатием.');
        }
      });
  };
  const personalAudio = async (
    scope: 'instruction' | 'target' | 'option',
    optionId?: string,
  ) => {
    await halt();
    if (!alive.current || document.hidden || suspendedRef.current) return;
    const p = personal();
    if (!p) return;
    if (!p.active || p.paused) {
      await simpleAudio(P.personalView(p, supply.curriculum, snapshot().profile).instruction);
      return;
    }
    const request = P.requestPersonalAudio(p, supply.curriculum, {
      scope,
      optionId,
      userGesture: true,
    });
    const epoch = generation.current;
    await save({ personal: request.run });
    if (!alive.current || document.hidden || epoch !== generation.current)
      return;
    void media
      .speak(request.effect.text)
      .then(
        () => true,
        () => false,
      )
      .then((ok) =>
        queue(async () => {
          if (epoch !== generation.current || !alive.current) return;
          await save({
            personal: P.finishPersonalAudio(personal()!, {
              ...request.effect,
              ok,
            }),
          });
          if (!ok) setStatus('Звук не включился. Можно попробовать ещё раз.');
        }),
      );
  };
  const dispatch = (action: string, payload: Record<string, unknown> = {}) => {
    if (suspended) return;
    if (action === 'mic_done' || action === 'personal_mic_done') {
      media.finishRecognition();
      return;
    }
    void queue(async () => {
      if (suspendedRef.current || !alive.current) return;
      setStatus('');
      if (action === 'personal_audio')
        return personalAudio(
          payload.scope as 'instruction' | 'target' | 'option',
          payload.optionId as string | undefined,
        );
      if (action === 'personal_mic_start') return startMic(true);
      if (action === 'personal_audio_stop' || action === 'audio_stop')
        return halt();
      if (action.startsWith('personal_')) {
        await halt();
        const p = personal();
        if (!p) return;
        if (action === 'personal_change_level' && (p.paused || p.episodeComplete)) {
          return save({ ui: { ...ui(), page: 'report', adjusting: true, startLevel: undefined } });
        }
        if (action === 'personal_letter') {
          const letter = pendingLetters(p, supply.curriculum)[0];
          if (!letter || payload.target !== letter || p.letterChoice === letter) return;
          return save({ personal: { ...p, revision: p.revision + 1, letterChoice: String(payload.choice) } });
        }
        if (action === 'personal_letter_next') {
          const letter = pendingLetters(p, supply.curriculum)[0];
          if (!letter || p.letterChoice !== letter || payload.target !== letter) return;
          const next = {...p,revision:p.revision+1, familiarLetters:[...(p.familiarLetters ?? []),letter]};
          delete next.letterChoice;
          return save({personal:next});
        }
        if (action === 'personal_retry')
          return save({ personal: P.retryPersonal(p) });
        if (action === 'personal_enable_voice') {
          const entry = E.updateInputMode(current()!, bank, 'voice');
          return save({ entry, ui: { ...ui(), answers: { ...ui().answers, input: 'voice' } } });
        }
        if (action === 'personal_finish') {
          onExit();
          return;
        }
        if (action === 'personal_pause')
          return save({ personal: P.pausePersonal(p) });
        if (action === 'personal_resume')
          return save({
            personal: P.nextPersonal(p, supply.curriculum, { newVisit: true, profile: snapshot().profile, visitBudget: ageVisitBudget(current()!.config.age) }),
          });
        if (action === 'personal_next')
          return save({ personal: P.nextPersonal(p, supply.curriculum, { profile: snapshot().profile }) });
        if (action === 'personal_read_choice')
          return save({ personal: P.readPersonalChoice(p, supply.curriculum) });
        if (action === 'personal_continue' || action === 'personal_advance' || action === 'personal_practice' || action === 'personal_repeat')
          return save({
            personal: P.nextPersonal(p, supply.curriculum, {
              continueEpisode: true,
              acceptProposed: action === 'personal_advance',
              advancePractice: action === 'personal_practice',
              repeatEpisode: action === 'personal_repeat',
              profile: snapshot().profile,
            }),
          });
        if (action === 'personal_answer') {
          if (!p.active || payload.instanceId !== p.active.instanceId ||
            payload.phase !== p.active.phase || payload.questionIndex !== p.active.questionIndex) return;
          const answered = P.answerPersonal(p, supply.curriculum, {
            ...payload, instanceId: p.active.instanceId,
          } as P.PersonalAnswer);
          // A model screen has no answer to score. Its single Continue button
          // commits acknowledgement and the new screen in one transaction.
          return save({ personal: payload.kind === 'info' ||
            (payload.kind === 'unassessed' && answered.active?.phase === 'feedback' && !answered.active.transformed)
            ? P.nextPersonal(answered, supply.curriculum, { profile: snapshot().profile })
            : answered });
        }
        return;
      }
      if (action === 'mic_start') return startMic();
      if (action === 'target_audio') return audio('target');
      if (action === 'option_audio')
        return current()?.active && ui().page === 'probe'
          ? audio('option', String(payload.id))
          : simpleAudio(typeof payload.text === 'string' ? payload.text : '');
      if (action === 'feedback_audio')
        return simpleAudio(typeof payload.text === 'string' ? payload.text : '');
      if (action === 'instruction') {
        if (ui().page === 'probe') return audio('instruction');
        return simpleAudio(instructionFor(ui()));
      }
      if (action === 'how_answer')
        return simpleAudio(
          'Для ответа голосом нажми микрофон, прочитай и нажми «Готово». Можно послушать образец, попросить помощь или пропустить. На вопрос нажми подходящий ответ.',
        );
      await halt();
      if (action === 'exit') {
        onExit();
        return;
      }
      const u = ui();
      let e = current();
      if (action === 'print_check' && u.printProbe && payload.step === u.printProbe)
        return save({ui: { ...u, ...printAnswer(u.printProbe, String(payload.value)) }});
      if (action === 'choose_level' && startLevels.some(([id]) => id === payload.value))
        return save({ui:{...u, startLevel:String(payload.value), printProbe:undefined}});
      if (action === 'cancel_change' && u.adjusting)
        return save({ui:{...u,page:'lesson',adjusting:false,startLevel:undefined}});
      if (action === 'first_letters' && !e) {
        const answers = { ...u.answers, respondent: u.answers.respondent ?? 'child', startingPoint:'letters', input:'buttons' };
        const entry = E.finishNow(E.createEntry(answers,crypto.randomUUID(),entryHistory(snapshot().profile)));
        const run = P.startPersonal(placementEntry(entry,'letters'),bank,supply.curriculum,snapshot().profile as unknown as Record<string, unknown>);
        return save({entry,ui:{...u,answers,page:'lesson',startLevel:'letters'},personal:prepareLetters(run,entry,'letters')});
      }
      if (action === 'back_to_role' && !e) {
        // The child's interests stay the same if an adult takes over.
        // The new respondent gives their own assessment of the reading level.
        const { age, interests } = u.answers;
        const answers = { ...(age ? { age } : {}), ...(Array.isArray(interests) ? { interests } : {}) };
        return save({ ui: { ...u, page: 'role', answers, accessHint: false } });
      }
      if (action === 'answer') {
        const answers = { ...u.answers },
          id = String(payload.id),
          value = String(payload.value);
        if (id === 'interests') {
          const values = Array.isArray(answers.interests)
            ? (answers.interests as string[])
            : [];
          answers.interests = values.includes(value)
            ? values.filter((x) => x !== value)
            : [...values, value];
          return save({ ui: { ...u, answers } });
        }
        answers[id] = value;
        return save({
          ui: {
            ...u,
            answers,
            page: id === 'respondent' && value === 'child' && answers.age
              ? 'interests'
              : questionPage(answers),
          },
        });
      }
      if ((action === 'next' || action === 'skip') && u.page === 'interests')
        return save({
          ui: {
            ...u,
            answers: { ...u.answers, interests: u.answers.interests ?? [] },
            page: 'access',
          },
        });
      if (
        action === 'access_help' ||
        (action === 'access' && payload.shape !== 'circle')
      )
        return save({ ui: { ...u, accessHint: true } });
      if (action === 'access') {
        e = ensureEntry();
        if (e.config.input === 'buttons')
          return advance(
            E.accessReady(e, { voiceAvailable: false, voiceOptIn: false }),
          );
        return save({
          entry: e,
          ui: { ...u, page: u.answers.input ? 'mic_trial' : 'voice' },
        });
      }
      if (action === 'voice_options')
        return save({ ui: { ...u, page: 'voice' } });
      if (action === 'mic_retry')
        return save({ ui: { ...u, page: 'mic_trial' } });
      if (action === 'input' || action === 'mic_skip') {
        const input = action === 'mic_skip' ? 'buttons' : String(payload.value);
        e = E.updateInputMode(ensureEntry(), bank, input);
        const updated = { ...u, answers: { ...u.answers, input } };
        if (input === 'buttons') {
          await save({ entry: e, ui: updated });
          return advance(
            E.accessReady(e, { voiceAvailable: false, voiceOptIn: false }),
          );
        }
        return save({ entry: e, ui: { ...updated, page: 'mic_trial' } });
      }
      if (!e) return;
      if (action === 'pause')
        return save({ entry: E.pause(e), ui: { ...u, page: 'pause' } });
      if (action === 'resume') {
        const resumed = E.resume(e);
        if (resumed.visit.number !== e.visit.number) resumed.visit.budget = ageVisitBudget(resumed.config.age);
        return advance(resumed);
      }
      if (action === 'finish') {
        if (e.active && e.active.phase !== 'feedback') e = E.skip(e, bank);
        return save({ entry: E.finishNow(e), ui: { ...u, page: 'report' } });
      }
      if (action === 'next') return advance(E.next(e));
      if (action === 'help') return save({ entry: E.showHint(e, bank) });
      if (action === 'difficulty')
        return save({ entry: E.difficulty(e, bank) });
      if (action === 'skip') return save({ entry: E.skip(e, bank) });
      if (action === 'choose')
        return save({
          entry: E.submitChoice(e, bank, {
            instanceId: e.active!.instanceId,
            optionId: payload.id,
            via: 'button',
          }),
        });
      if (action === 'adult_result')
        return save({
          entry: E.submitCompanion(e, bank, {
            instanceId: e.active!.instanceId,
            correct: payload.correct,
            actor: 'adult',
          }),
        });
      if (action === 'start_lesson') {
        const run = P.startPersonal(
          placementEntry(e,u.startLevel),
          bank,
          supply.curriculum,
          snapshot().profile as unknown as Record<string, unknown>,
          !!u.adjusting,
        );
        return save({ personal: prepareLetters(run,e,u.startLevel), ui: { ...u, adjusting:false, page: 'lesson' } });
      }
    });
  };
  const mountEntry = useEffectEvent(() => {
    alive.current = true;
    void queue(async () => {
      const s = snapshot(),
        answers = migrateAnswers(
          s,
          parseProfile(browserStorage.getItem(profileKey))?.age,
        );
      let e = s.profile.entry08 ? E.upgradeEntry(s.profile.entry08) : undefined;
      let savedUi: EntryUi = s.profile.entry08Ui ?? {
        version: '0.8.1',
        answers,
        page: questionPage(answers),
      };
      const p = e ? s.profile.personalPath08?.[e.id] : undefined;
      if (e && !s.profile.entry08Ui) {
        const plan = E.nextScreen(e, bank);
        if (plan.kind === 'open') e = E.openCard(e, bank, plan);
        savedUi = {
          version: '0.8.1',
          answers: { ...e.config },
          page: p
            ? 'lesson'
            : plan.kind === 'report'
              ? 'report'
              : plan.kind === 'pause'
                ? 'pause'
                : plan.kind === 'access'
                  ? 'access'
                  : 'probe',
        };
      }
      const synced = syncProfileAge(parseProfile(browserStorage.getItem(profileKey))?.age, savedUi, e, p?.version === '0.8.1' ? p : undefined);
      savedUi = synced.ui;
      e = synced.entry;
      const recovered =
        p && e
          ? p.version === '0.8.1' && p.cursor
            ? P.cancelPersonalMedia(synced.personal ?? p)
            : P.startPersonal(
                e,
                bank,
                supply.curriculum,
                s.profile as unknown as Record<string, unknown>,
              )
          : undefined;
      await save({
        ui: savedUi,
        ...(e ? { entry: e } : {}),
        ...(recovered ? { personal: recovered } : {}),
      });
    });
    const leaving = () => {
      generation.current++;
      media.stopSpeech();
      media.stopRecognition();
      void queue(halt);
    };
    const hidden = () => {
      if (document.hidden) leaving();
    };
    document.addEventListener('visibilitychange', hidden);
    window.addEventListener('pagehide', leaving);
    return () => {
      alive.current = false;
      generation.current++;
      media.stopSpeech();
      media.stopRecognition();
      document.removeEventListener('visibilitychange', hidden);
      window.removeEventListener('pagehide', leaving);
      void queue(halt).finally(() => {
        media.stopSpeech();
        media.stopRecognition();
      });
    };
  });
  useEffect(() => mountEntry(), [controller]);
  const suspendMedia = useEffectEvent(() => {
    generation.current++;
    media.stopSpeech();
    media.stopRecognition();
    void queue(halt);
  });
  useEffect(() => {
    if (suspended) suspendMedia();
  }, [suspended]);
  const s = state.profile,
    u = s.entry08Ui,
    e = s.entry08,
    p = e ? s.personalPath08?.[e.id] : undefined;
  return {
    ui: u,
    entry: e,
    personal: p,
    view: p ? P.personalView(p, supply.curriculum, snapshot().profile) : null,
    learner: e ? E.learnerView(e, bank) : null,
    report: e ? E.report(placementEntry(e,u?.startLevel), bank) : null,
    startLevel: u?.startLevel ?? (e && !u?.adjusting ? suggestedStart(e) : undefined),
    adjusting:u?.adjusting,
    printProbe:u?.printProbe,
    attemptId:e?.id,
    letters:p ? pendingLetters(p,supply.curriculum) : [],
    question: u ? E.questionnaireFor(u.answers)[0] : null,
    busy: busy || suspended,
    error,
    status,
    capturing,
    dispatch,
  };
}

function firstProbeAnswers(answers: Record<string, unknown>) {
  if (answers.reads === 'letters' || (answers.reads === 'unknown' && answers.difficulty === 'letters'))
    return { ...answers, reads:'letters', difficulty:'letters' };
  return answers;
}

function instructionFor(ui: EntryUi) {
  const fixed: Partial<Record<EntryUi['page'], string>> = {
    role: 'Кто сейчас отвечает? Ребёнок сам, взрослый о ребёнке или я о себе. Если пока не читаешь, выбери «Начать с первых букв».',
    age: 'Выбери возраст: до восьми лет, от восьми до двенадцати, тринадцать лет и старше. Можно не указывать.',
    interests:
      'Нажми интересные картинки. Можно выбрать несколько. Затем нажми «Дальше». Можно пропустить.',
    access: 'Нажми на круг. Если нажимать неудобно, выбери «Нужна помощь».',
    voice:
      'Можно отвечать голосом или нажимать на ответы. «Попробовать голосом» — проверим микрофон. «Отвечать нажатием» — выберем ответы кнопками. Нажми подходящий вариант.',
    mic_trial:
      'Нажми кнопку с микрофоном и скажи «привет». Когда закончишь, нажми «Готово» со значком квадрата. Если не хочешь говорить, нажми «Без микрофона».',
    pause: 'Всё сохранено. Можно продолжить знакомство или начать заниматься.',
    report: 'Мы подобрали начало. Нажми «Начать занятие».',
  };
  const q = E.questionnaireFor(ui.answers)[0];
  return (
    fixed[ui.page] ??
    (q
      ? `${q.text} ${q.id === 'reads' ? 'Пока не читаю. ' : ''}${q.options.map((x) => x[1]).join('. ')}`
      : 'Нажми подходящую кнопку.')
  );
}
