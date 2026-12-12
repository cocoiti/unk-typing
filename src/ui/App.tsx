import { useState } from 'preact/hooks';
import { createPlayer, type PlayerChange, type PlayerError, type PlayersState, selectPlayer, updatePlayer } from '../domain/players';
import type { KeyValueStore } from '../storage/kv';
import { changePlayers, deletePlayer, loadPlayers, openPlayers } from '../storage/players';
import { deletePlayerRecords, loadPlayerRecords, saveStageResult } from '../storage/records';
import { loadSound, saveSound, type SoundSetting } from '../storage/sound';
import { lessonOf, type LessonNumber, nextLessonNumber } from '../data/lessons';
import { gameStageOf, type GameStageNumber, nextGameStageNumber } from '../data/stages';
import type { GameResultSummary } from '../domain/game';
import type { LessonResultSummary } from '../domain/lesson';
import { resultScene } from '../data/lines';
import { GameListScreen } from './GameListScreen';
import { GameScreen } from './GameScreen';
import { FirstScreen } from './FirstScreen';
import { HomeScreen } from './HomeScreen';
import { LessonListScreen } from './LessonListScreen';
import { LessonScreen } from './LessonScreen';
import { ResultScreen } from './ResultScreen';
import { PlayerForm } from './PlayerForm';
import { RecordsScreen } from './RecordsScreen';
import { RemoveConfirm } from './RemoveConfirm';
import { ResultRecord } from './ResultRecord';
import type { Screen } from './screen';
import { SelectScreen } from './SelectScreen';
import { playSound, setSoundEnabled } from './sound';
import { SoundSwitch } from './SoundSwitch';
import { TEXT } from './text';

interface View {
  readonly players: PlayersState;
  readonly screen: Screen;
}

/** サイトを開いたとき・遊ぶ人がいなくなったときの画面。1 人以上いればえらぶ画面、いなければつくる画面。 */
function startScreen(players: PlayersState): Screen {
  return players.players.length > 0 ? { name: 'select' } : { name: 'create' };
}

export function App({ store }: { readonly store: KeyValueStore }) {
  const [view, setView] = useState<View>(() => {
    const players = openPlayers(store);
    return { players, screen: startScreen(players) };
  });
  const { players, screen } = view;
  const [sound, setSound] = useState<SoundSetting>(() => {
    const initial = loadSound(store);
    setSoundEnabled(initial === 'on');
    return initial;
  });

  function toggleSound() {
    const next: SoundSetting = sound === 'on' ? 'off' : 'on';
    saveSound(store, next);
    setSoundEnabled(next === 'on');
    setSound(next);
  }

  /** ステージや練習を終えたときの効果音。新しいメダルがついた・上がったときは、ごほうびの音も鳴らす。 */
  function playFinishSounds(outcome: { readonly medalUp: boolean }) {
    playSound('finish');
    if (outcome.medalUp) playSound('reward');
  }

  /** 保存した変更を画面に出す。保存できなかったときは保存の中身を読み直し、理由を返す。 */
  function apply(change: PlayerChange, next: (state: PlayersState, playerId: number) => Screen): PlayerError | null {
    if (change.ok) {
      setView({ players: change.state, screen: next(change.state, change.player.id) });
      return null;
    }
    const reloaded = loadPlayers(store);
    setView((current) => ({
      players: reloaded,
      // 相手がもういないときは、一覧から選び直してもらう。
      screen: change.error === 'notFound' || change.error === 'full' ? startScreen(reloaded) : current.screen,
    }));
    return change.error;
  }

  function show(next: Screen) {
    setView((current) => ({ ...current, screen: next }));
  }

  const toSelect = (state: PlayersState): Screen => startScreen(state);
  const toHome = (_: PlayersState, playerId: number): Screen => ({ name: 'home', playerId });
  const hasPlayers = players.players.length > 0;
  const cancelToSelect = hasPlayers
    ? () => {
        show({ name: 'select' });
      }
    : undefined;

  /** 最後まで打ったレッスンの結果を、今の遊ぶ人の記録として保存し、結果の画面を出す。 */
  function finishLesson(playerId: number, lesson: LessonNumber, summary: LessonResultSummary) {
    const outcome = saveStageResult(store, playerId, lessonOf(lesson).stageId, {
      accuracy: summary.accuracy,
      playedAt: new Date().toISOString(),
    });
    playFinishSounds(outcome);
    show({ name: 'lessonResult', playerId, lesson, summary, outcome, saved: store.isPersistent() });
  }

  /** 最後まで打ったゲームの結果を、今の遊ぶ人の記録として保存し、結果の画面を出す。 */
  function finishGame(playerId: number, stage: GameStageNumber, summary: GameResultSummary) {
    const outcome = saveStageResult(store, playerId, gameStageOf(stage).stageId, {
      score: summary.score,
      accuracy: summary.accuracy,
      speed: summary.speed,
      playedAt: new Date().toISOString(),
    });
    playFinishSounds(outcome);
    show({ name: 'gameResult', playerId, stage, summary, outcome, saved: store.isPersistent() });
  }

  function render() {
    // 画面が指す遊ぶ人がいないときは、最初の画面にもどす。
    const target = 'playerId' in screen ? players.players.find((p) => p.id === screen.playerId) : undefined;
    const current: Screen = 'playerId' in screen && !target ? startScreen(players) : screen;

    switch (current.name) {
      case 'create':
        return (
          <FirstScreen>
            <PlayerForm
              title={TEXT.form.createTitle}
              onSubmit={(nickname, mark) => apply(changePlayers(store, (state) => createPlayer(state, nickname, mark)), toHome)}
              onCancel={cancelToSelect}
            />
          </FirstScreen>
        );
      case 'select':
        return (
          <FirstScreen>
            <SelectScreen
              state={players}
              onChoose={(id) => apply(changePlayers(store, (state) => selectPlayer(state, id)), toHome)}
              onEdit={(id) => {
                show({ name: 'edit', playerId: id });
              }}
              onRemove={(id) => {
                show({ name: 'remove', playerId: id });
              }}
              onCreate={() => {
                show({ name: 'create' });
              }}
            />
          </FirstScreen>
        );
      case 'edit':
        return target ? (
          <PlayerForm
            key={target.id}
            title={TEXT.form.editTitle}
            initialNickname={target.nickname}
            initialMark={target.mark}
            onSubmit={(nickname, mark) => apply(changePlayers(store, (state) => updatePlayer(state, target.id, nickname, mark)), toSelect)}
            onCancel={cancelToSelect}
          />
        ) : null;
      case 'remove':
        return target ? (
          <RemoveConfirm
            player={target}
            onConfirm={() => apply(deletePlayer(store, target.id), toSelect)}
            onCancel={() => {
              show({ name: 'select' });
            }}
          />
        ) : null;
      case 'lessons':
        return target ? (
          <LessonListScreen
            records={loadPlayerRecords(store, target.id)}
            onStart={(lesson) => {
              show({ name: 'lesson', playerId: target.id, lesson });
            }}
            onHome={() => {
              show({ name: 'home', playerId: target.id });
            }}
          />
        ) : null;
      case 'lesson':
        return target ? (
          <LessonScreen
            lesson={lessonOf(current.lesson)}
            onQuit={() => {
              show({ name: 'lessons', playerId: target.id });
            }}
            onFinish={(summary) => {
              finishLesson(target.id, current.lesson, summary);
            }}
          />
        ) : null;
      case 'lessonResult': {
        if (!target) return null;
        const { lesson, summary, outcome, saved } = current;
        const next = nextLessonNumber(lesson);
        const actions = [
          {
            label: TEXT.result.retry,
            onSelect: () => {
              show({ name: 'lesson', playerId: target.id, lesson });
            },
          },
          ...(next === null
            ? []
            : [
                {
                  label: TEXT.result.next,
                  onSelect: () => {
                    show({ name: 'lesson', playerId: target.id, lesson: next });
                  },
                },
              ]),
          {
            label: TEXT.result.toList,
            onSelect: () => {
              show({ name: 'lessons', playerId: target.id });
            },
          },
        ];
        return (
          <ResultScreen
            heading={`${String(lesson)}. ${TEXT.lessons.names[lesson]} ${TEXT.result.title}`}
            scene={resultScene(outcome, summary.accuracy)}
            items={[
              { label: TEXT.result.typed, value: String(summary.typed) },
              { label: TEXT.result.misses, value: String(summary.misses) },
              { label: TEXT.result.accuracy, value: `${String(summary.accuracy)}%` },
            ]}
            saved={saved}
            actions={actions}
          >
            <ResultRecord outcome={outcome} />
          </ResultScreen>
        );
      }
      case 'games':
        return target ? (
          <GameListScreen
            records={loadPlayerRecords(store, target.id)}
            onStart={(stage) => {
              show({ name: 'game', playerId: target.id, stage });
            }}
            onHome={() => {
              show({ name: 'home', playerId: target.id });
            }}
          />
        ) : null;
      case 'game':
        return target ? (
          <GameScreen
            stage={gameStageOf(current.stage)}
            onQuit={() => {
              show({ name: 'games', playerId: target.id });
            }}
            onFinish={(summary) => {
              finishGame(target.id, current.stage, summary);
            }}
          />
        ) : null;
      case 'gameResult': {
        if (!target) return null;
        const { stage, summary, outcome, saved } = current;
        const next = nextGameStageNumber(stage);
        const startGameScreen = (number: GameStageNumber) => {
          show({ name: 'game', playerId: target.id, stage: number });
        };
        const actions = [
          {
            label: TEXT.result.retry,
            onSelect: () => {
              startGameScreen(stage);
            },
          },
          ...(next === null
            ? []
            : [
                {
                  label: TEXT.result.next,
                  onSelect: () => {
                    startGameScreen(next);
                  },
                },
              ]),
          {
            label: TEXT.result.toList,
            onSelect: () => {
              show({ name: 'games', playerId: target.id });
            },
          },
        ];
        return (
          <ResultScreen
            heading={`${String(stage)}. ${gameStageOf(stage).name} ${TEXT.result.title}`}
            scene={resultScene(outcome, summary.accuracy)}
            items={[
              { label: TEXT.result.score, value: String(summary.score) },
              { label: TEXT.result.accuracy, value: `${String(summary.accuracy)}%` },
              { label: TEXT.result.speed, value: String(summary.speed) },
              { label: TEXT.result.misses, value: String(summary.misses) },
            ]}
            saved={saved}
            actions={actions}
          >
            <ResultRecord outcome={outcome} />
          </ResultScreen>
        );
      }
      case 'records':
        return target ? (
          <RecordsScreen
            player={target}
            records={loadPlayerRecords(store, target.id)}
            onHome={() => {
              show({ name: 'home', playerId: target.id });
            }}
            onClear={() => {
              deletePlayerRecords(store, target.id);
              // 消したあとの記録を読み直して出す。
              show({ name: 'records', playerId: target.id });
            }}
          />
        ) : null;
      case 'home':
        return target ? (
          <HomeScreen
            player={target}
            onOpen={(to) => {
              show({ name: to, playerId: target.id });
            }}
            onSwitchPlayer={() => {
              show({ name: 'select' });
            }}
          />
        ) : null;
    }
  }

  return (
    <main class="app">
      <h1 class="app-title">{TEXT.appName}</h1>
      {render()}
      {/* 音のスイッチは見た目では右上に置き、Tab の順では最後にする（画面の操作を先に選べるように）。 */}
      <SoundSwitch on={sound === 'on'} onToggle={toggleSound} ignoreSpace={screen.name === 'lesson' || screen.name === 'game'} />
    </main>
  );
}
