import { useSyncExternalStore, type CSSProperties } from 'react';
import { ambientEngine } from '../audio/ambientEngine';
import { useRoomStore } from '../state/roomState';
import {
  ATMOSPHERES,
  ATMOSPHERE_LABEL,
  AUTO_MILESTONES,
  TIMER_MODES,
  TRACKS,
  plantStageFor,
  type Atmosphere,
  type TimerState,
} from '../types';
import { formatClock, formatFocusLong } from '../utils/format';
import {
  CloseIcon,
  MoonIcon,
  PauseIcon,
  PlayIcon,
  RainIcon,
  ResetIcon,
  SoundIcon,
  SunIcon,
  TimerIcon,
} from './Icons';

export type HudPopover = 'sound' | 'focus' | null;

const ATMO_ICON: Record<Atmosphere, typeof SunIcon> = {
  sunny: SunIcon,
  rainy: RainIcon,
  night: MoonIcon,
};

const PLANT_STAGE_TEXT: Record<1 | 2 | 3, string> = {
  1: '小芽期',
  2: '舒展新叶',
  3: '小绿荫',
};

export function AtmosphereSwitch({ compact = false }: { compact?: boolean }) {
  const atmosphere = useRoomStore((s) => s.atmosphere);
  return (
    <div className={`atmo-switch${compact ? ' atmo-switch--compact' : ''}`} role="group" aria-label="房间氛围">
      {ATMOSPHERES.map((mode) => {
        const Icon = ATMO_ICON[mode];
        const active = atmosphere === mode;
        return (
          <button
            key={mode}
            type="button"
            className={`atmo-btn${active ? ' is-active' : ''}`}
            aria-pressed={active}
            title={ATMOSPHERE_LABEL[mode].caption}
            onClick={() => {
              useRoomStore.getState().setAtmos(mode);
              if (mode === 'night') useRoomStore.getState().setLamp(true);
            }}
          >
            <Icon size={17} />
            <span>{ATMOSPHERE_LABEL[mode].label}</span>
          </button>
        );
      })}
    </div>
  );
}

async function toggleSoundscape(): Promise<void> {
  const st = useRoomStore.getState();
  if (st.audioEnabled) {
    ambientEngine.setEnabled(false);
    st.setAudioEnabled(false);
    return;
  }
  const ok = await ambientEngine.start();
  if (ok) {
    const latest = useRoomStore.getState();
    ambientEngine.setAtmosphere(latest.atmosphere);
    ambientEngine.setAllGains(latest.mix);
    st.setAudioEnabled(true);
    st.toastMsg('屋里的声音打开了。雨、风和夜都很轻，不会盖过你的呼吸。');
  } else {
    st.setAudioEnabled(false);
    st.toastMsg('这个浏览器暂时不支持现场合成声音，换一个现代浏览器试试。');
  }
}

function selectMode(mode: TimerState['mode']): void {
  const st = useRoomStore.getState();
  if (st.timer.mode === mode) return;
  st.timerPause();
  st.setTimer({
    mode,
    elapsedSec: 0,
    running: false,
    durationSec: st.timer.durationSec > 0 ? st.timer.durationSec : 25 * 60,
  });
}

function selectDuration(minutes: number): void {
  const st = useRoomStore.getState();
  st.timerPause();
  st.setTimer({ durationSec: minutes * 60, elapsedSec: 0, running: false });
}

function MixerPopover({ onClose }: { onClose: () => void }) {
  const mix = useRoomStore((s) => s.mix);
  const audioEnabled = useRoomStore((s) => s.audioEnabled);
  const setMix = useRoomStore((s) => s.setMix);
  const snapshot = useSyncExternalStore(ambientEngine.subscribe, ambientEngine.getSnapshot, ambientEngine.getSnapshot);
  const supported = ambientEngine.isSupported;

  const statusText = !supported
    ? '当前浏览器不支持 Web Audio'
    : audioEnabled && snapshot.status === 'running'
      ? '正在轻声播放 · 可随时单独调节'
      : audioEnabled && snapshot.status === 'unsupported'
        ? '声音未能启动 · 关掉总开关再试一次'
        : audioEnabled && snapshot.status === 'suspended'
          ? '已被系统暂停 · 轻点页面任意处继续'
      : audioEnabled
        ? '已开启 · 轻点页面任意处让浏览器放行'
        : '已静音 · 打开总开关，听听屋子里的动静';

  return (
    <div className="hud-card" role="dialog" aria-label="声景混音">
      <div className="hud-card__head">
        <div>
          <span className="hud-card__eyebrow">AMBIENCE</span>
          <h3>屋里的声音</h3>
        </div>
        <button type="button" className="icon-btn icon-btn--small" aria-label="收起混音面板" onClick={onClose}>
          <CloseIcon size={16} />
        </button>
      </div>
      <p className="hud-card__desc">四轨声音都由浏览器现场合成——不下载音频，也不需要联网。第一次需要你点一下开声，之后浏览器才会放行；把某个滑块拉到 0，就只留下你喜欢的那一层。</p>

      <div className="mixer-master">
        <div className="mixer-master__copy">
          <strong>声景总开关</strong>
          <span>{statusText}</span>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={audioEnabled}
          aria-label="声景总开关"
          className={`switch${audioEnabled ? ' is-on' : ''}`}
          disabled={!supported}
          onClick={() => void toggleSoundscape()}
        >
          <span />
        </button>
      </div>

      <div className="mixer-tracks">
        {TRACKS.map((track) => {
          const value = Math.round(mix[track.id] * 100);
          return (
            <label className="mixer-track" key={track.id}>
              <span className="mixer-track__top">
                <span className="mixer-track__name">{track.label}</span>
                <span className="mixer-track__note">{track.note}</span>
                <output className="mixer-track__value">{value}</output>
              </span>
              <input
                type="range"
                min={0}
                max={100}
                step={1}
                value={value}
                aria-label={`${track.label}音量`}
                style={{ '--val': `${value}%` } as CSSProperties}
                onChange={(e) => setMix(track.id, Number(e.target.value) / 100)}
              />
            </label>
          );
        })}
      </div>
      <p className="hud-card__hint">小提示：「小屋的声响」留着，开关灯、抽屉和书页都会有轻轻的回应。</p>
    </div>
  );
}

function FocusPopover({ onClose }: { onClose: () => void }) {
  const timer = useRoomStore((s) => s.timer);
  const focusSeconds = useRoomStore((s) => s.focusSeconds);
  const pomodoroCount = useRoomStore((s) => s.pomodoroCount);
  const setTimer = useRoomStore((s) => s.setTimer);
  const stage = plantStageFor(focusSeconds);
  const nextThreshold = stage === 3 ? null : AUTO_MILESTONES[stage].thresholdSeconds;
  const floor = stage === 1 ? 0 : AUTO_MILESTONES[stage - 1].thresholdSeconds;
  const ceiling = nextThreshold ?? AUTO_MILESTONES[2].thresholdSeconds;
  const progress = nextThreshold === null ? 1 : Math.min(1, Math.max(0, (focusSeconds - floor) / (ceiling - floor)));

  return (
    <div className="hud-card hud-card--focus" role="dialog" aria-label="专注陪伴">
      <div className="hud-card__head">
        <div>
          <span className="hud-card__eyebrow">FOCUS COMPANION</span>
          <h3>留一段安静的时间</h3>
        </div>
        <button type="button" className="icon-btn icon-btn--small" aria-label="收起专注设置" onClick={onClose}>
          <CloseIcon size={16} />
        </button>
      </div>

      <div className="focus-modes" role="group" aria-label="专注模式">
        {TIMER_MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            className={`focus-mode${timer.mode === m.id ? ' is-active' : ''}`}
            aria-pressed={timer.mode === m.id}
            onClick={() => selectMode(m.id)}
          >
            <strong>{m.label}</strong>
            <span>{m.caption}</span>
          </button>
        ))}
      </div>

      {timer.mode === 'pomodoro' && (
        <div className="focus-row">
          <span className="focus-row__label">这一轮</span>
          <div className="focus-chips" role="group" aria-label="番茄钟时长">
            {[15, 25, 45, 60].map((m) => (
              <button
                key={m}
                type="button"
                className={`focus-chip${timer.durationSec === m * 60 ? ' is-active' : ''}`}
                aria-pressed={timer.durationSec === m * 60}
                onClick={() => selectDuration(m)}
              >
                {m} 分钟
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="focus-switch-row">
        <div>
          <strong>开始专注时，自动切到深夜台灯</strong>
          <span>顶灯会暗下来，只留桌上的一盏暖光。开始后也可以手动换回别的天气。</span>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={timer.autoNight}
          aria-label="开始专注时自动切到深夜台灯"
          className={`switch${timer.autoNight ? ' is-on' : ''}`}
          onClick={() => setTimer({ autoNight: !timer.autoNight })}
        >
          <span />
        </button>
      </div>

      <div className="focus-stats">
        <div>
          <span>累计专注</span>
          <strong>{formatFocusLong(focusSeconds)}</strong>
        </div>
        <div>
          <span>完成番茄</span>
          <strong>{pomodoroCount} 轮</strong>
        </div>
        <div>
          <span>桌角绿植</span>
          <strong>{PLANT_STAGE_TEXT[stage]}</strong>
        </div>
      </div>

      <div className="focus-growth">
        <div className="focus-growth__top">
          <span>桌角绿植 · 第 {stage} 阶段</span>
          <span>
            {nextThreshold === null
              ? '已经长成小绿荫'
              : `距离下一阶段还差 ${formatFocusLong(Math.max(0, nextThreshold - focusSeconds))}`}
          </span>
        </div>
        <div className="focus-growth__bar" aria-hidden="true">
          <i style={{ width: `${Math.round(progress * 100)}%` }} />
        </div>
        <p>每一段专注都会留在房间里：25 分钟、2 小时、10 小时，书架上会多一件小东西，绿植会悄悄长高。</p>
      </div>
      <p className="hud-card__hint">收起这张卡片不会中断计时；结束或重置后，已累积的专注时长会一直保留。</p>
    </div>
  );
}

export function RoomHud({ popover, onPopover }: { popover: HudPopover; onPopover: (p: HudPopover) => void }) {
  const timer = useRoomStore((s) => s.timer);
  const audioEnabled = useRoomStore((s) => s.audioEnabled);
  const audioSnapshot = useSyncExternalStore(ambientEngine.subscribe, ambientEngine.getSnapshot, ambientEngine.getSnapshot);
  const audible = audioEnabled && audioSnapshot.status === 'running';
  const remaining = timer.mode === 'pomodoro' ? Math.max(0, timer.durationSec - timer.elapsedSec) : timer.elapsedSec;
  const displaySec = timer.mode === 'pomodoro' ? remaining : timer.elapsedSec;
  const progress = timer.mode === 'pomodoro' ? Math.min(1, timer.elapsedSec / Math.max(1, timer.durationSec)) : (timer.elapsedSec % 60) / 60;

  const toggleTimer = () => {
    const st = useRoomStore.getState();
    if (st.timer.running) st.timerPause();
    else st.timerStart();
  };

  return (
    <div className="hud-wrap">
      {popover === 'sound' && <MixerPopover onClose={() => onPopover(null)} />}
      {popover === 'focus' && <FocusPopover onClose={() => onPopover(null)} />}

      <div className={`hud${timer.running ? ' is-timing' : ''}`} role="toolbar" aria-label="房间控制条">
        <AtmosphereSwitch />

        <span className="hud__divider" aria-hidden="true" />

        <button
          type="button"
          className={`hud-chip${audioEnabled ? ' is-active' : ''}${audioEnabled && !audible ? ' is-waiting' : ''}${popover === 'sound' ? ' is-open' : ''}`}
          aria-expanded={popover === 'sound'}
          aria-haspopup="dialog"
          onClick={() => onPopover(popover === 'sound' ? null : 'sound')}
        >
          <SoundIcon size={18} />
          <span className="hud-chip__copy">
            <span className="hud-chip__label">声景</span>
            <span className="hud-chip__state">{audible ? '轻声放着' : audioEnabled ? '等待放行' : '静音中'}</span>
          </span>
        </button>

        <span className="hud__divider" aria-hidden="true" />

        <div className="hud-timer">
          <button
            type="button"
            className={`hud-timer__main${popover === 'focus' ? ' is-open' : ''}`}
            aria-label="打开专注计时设置"
            aria-expanded={popover === 'focus'}
            aria-haspopup="dialog"
            onClick={() => onPopover(popover === 'focus' ? null : 'focus')}
          >
            <span className="hud-timer__label">
              <TimerIcon size={12} />
              {timer.mode === 'pomodoro' ? '番茄' : '正计时'}
              {timer.running && <i className="hud-timer__live" aria-hidden="true" />}
            </span>
            <span className="hud-timer__time">{formatClock(displaySec)}</span>
            <span className="hud-timer__track" aria-hidden="true">
              <i style={{ width: `${Math.round(progress * 100)}%` }} />
            </span>
          </button>
          <button
            type="button"
            className={`hud-play${timer.running ? ' is-running' : ''}`}
            aria-label={timer.running ? '暂停专注' : '开始专注'}
            title={timer.running ? '暂停' : '开始专注'}
            onClick={toggleTimer}
          >
            {timer.running ? <PauseIcon size={18} /> : <PlayIcon size={18} />}
          </button>
          <button
            type="button"
            className="hud-icon-btn"
            aria-label="重置计时"
            title="重置这一轮计时"
            onClick={() => useRoomStore.getState().timerReset()}
          >
            <ResetIcon size={17} />
          </button>
        </div>
      </div>
    </div>
  );
}
