'use client';
import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Gamepad2, Volume2 } from 'lucide-react';
import { breaks } from '@/lib/learning';
import { stopPiperSpeech } from '../lib/piper-speech';

function silence() {
  window.speechSynthesis?.cancel();
  stopPiperSpeech();
}

export default function RestHub({
  sound,
  onSpeak,
  onReturn,
  onEngage,
  onGames,
}: {
  sound: boolean;
  onSpeak: (text: string) => void;
  onReturn: () => void;
  onEngage: () => void;
  onGames: () => void;
}) {
  const [move, setMove] = useState(0);
  useEffect(() => silence, []);
  const exercise = moves[move];
  return (
    <div className="rest-hub">
      <div className="rest-activity">
        <section className="movement">
          <img src="./reading-fox.webp" width="144" height="144" alt="" />
          <div aria-live="polite">
            <h3>{exercise.title}</h3>
            <p>{exercise.text}</p>
          </div>
          <div className="movement-tools">
            {sound && (
              <button
                type="button"
                onClick={() => {
                  onEngage();
                  onSpeak(exercise.text);
                }}
              >
                <Volume2 size={18} /> Послушать
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                silence();
                onEngage();
                setMove((index) => (index + 1) % moves.length);
              }}
            >
              Другое движение <ArrowRight size={16} />
            </button>
          </div>
        </section>
        <button
          type="button"
          className="games-link"
          onClick={() => {
            silence();
            onEngage();
            onGames();
          }}
        >
          <Gamepad2 aria-hidden size={28} />
          <span>
            <b>Игротека лисёнка</b>
            <small>14 игр в двух подборках</small>
          </span>
          <ArrowRight size={20} />
        </button>
      </div>
      <button className="primary return-lesson" onClick={onReturn}>
        <ArrowLeft size={18} /> Вернуться назад
      </button>
    </div>
  );
}
const moves = [
  ...breaks,
  {
    title: 'Стишок с движениями',
    text: 'Руки к солнцу подними. Облачку рукой махни. Тихо плечи опусти. Улыбнись и отдохни.',
  },
];
