import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { useRoomStore } from '../state/roomState';
import { BACKUP_LIMITS } from '../storage/roomStore';
import {
  AUTO_MILESTONES,
  CATEGORY_COLOR,
  MILESTONE_CATEGORIES,
  MILESTONE_LABEL,
  MILESTONE_PALETTE,
  SHELF_SLOTS,
  SLOT_BY_ID,
  plantStageFor,
  type Milestone,
  type MilestoneCategory,
  type Note,
  type NoteInput,
  type PanelId,
  type SlotId,
} from '../types';
import {
  formatDate,
  formatDateTime,
  formatFocusLong,
  formatRemaining,
  readFileAsDataUrl,
  readFileAsText,
  toDatetimeLocal,
} from '../utils/format';
import {
  ArrowLeftIcon,
  CapsuleIcon,
  CheckIcon,
  CloseIcon,
  DownloadIcon,
  EditIcon,
  ImageIcon,
  KeyIcon,
  LockIcon,
  PenIcon,
  PlusIcon,
  ShelfIcon,
  ShieldIcon,
  TrashIcon,
  UnlockIcon,
  UploadIcon,
} from './Icons';

export interface RoomSidePanelProps {
  panel: Exclude<PanelId, null>;
  onClose: () => void;
  onOpenPanel: (panel: PanelId) => void;
}

const PLANT_STAGE_TEXT: Record<1 | 2 | 3, string> = {
  1: '小芽期',
  2: '舒展新叶',
  3: '小绿荫',
};

const BLANK_NOTE: NoteInput = { title: '', content: '', mood: 'calm', visibility: 'private' };

function PanelTop({ label, onClose }: { label: string; onClose: () => void }) {
  return (
    <div className="panel-top">
      <span className="panel-top__path">
        ROOM <i>/</i> {label}
      </span>
      <button type="button" className="icon-btn icon-btn--small" aria-label="关闭面板" onClick={onClose}>
        <CloseIcon size={17} />
      </button>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  手记                                                              */
/* ------------------------------------------------------------------ */

function NotebookPanel({ onClose, onOpenPanel }: { onClose: () => void; onOpenPanel: (p: PanelId) => void }) {
  const allNotes = useRoomStore((s) => s.notes);
  const owner = useRoomStore((s) => s.ownerUnlocked);
  const saveNote = useRoomStore((s) => s.saveNote);
  const deleteNote = useRoomStore((s) => s.deleteNote);

  const [editing, setEditing] = useState<{ id: string | null } | null>(null);
  const [form, setForm] = useState<NoteInput>(BLANK_NOTE);
  const [formError, setFormError] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

  const notes = useMemo(() => {
    const visible = owner ? allNotes : allNotes.filter((n) => n.visibility === 'public');
    return [...visible].sort((a, b) => b.updatedAt - a.updatedAt);
  }, [allNotes, owner]);

  useEffect(() => {
    if (!owner && editing) {
      setEditing(null);
      setFormError(null);
    }
  }, [owner, editing]);

  const startNew = () => {
    setEditing({ id: null });
    setForm({ ...BLANK_NOTE, visibility: owner ? 'private' : 'public' });
    setFormError(null);
    setExpandedId(null);
  };

  const startEdit = (note: Note) => {
    setEditing({ id: note.id });
    setForm({ title: note.title, content: note.content, mood: note.mood, visibility: note.visibility });
    setFormError(null);
  };

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!owner) {
      setFormError('访客模式下只能阅读公开的手记。');
      return;
    }
    if (!form.title.trim()) {
      setFormError('先给这一页起个标题吧。');
      return;
    }
    if (!form.content.trim()) {
      setFormError('这一页还空着，写几句想收好的话再保存。');
      return;
    }
    const saved = saveNote(form, editing?.id ?? undefined);
    if (!saved) {
      setFormError('这一页暂时没能收好，稍后再试一次吧。');
      return;
    }
    setEditing(null);
    setForm(BLANK_NOTE);
    setFormError(null);
    setExpandedId(saved.id);
  };

  return (
      <aside className="side-panel side-panel--notes" role="dialog" aria-modal="true" aria-label="桌上的手记" tabIndex={-1}>
      <PanelTop label="手记" onClose={onClose} />
      <div className="panel-scroll">
        <header className="panel-head">
          <span className="eyebrow">DESK NOTES · 手记</span>
          <h2>桌上的手记</h2>
          <p>纸页会替你把话收好。公开的留给路过这间房的人，私密的只属于你自己。</p>
        </header>

        {!owner && (
          <div className="panel-notice">
            <LockIcon size={16} />
            <div>
              <strong>访客正在翻看公开的手记</strong>
              <p>公开的页可以读；写手记、留私密内容和修改，只留给主人。</p>
              <button type="button" className="btn btn--ghost btn--small" onClick={() => onOpenPanel('ownerGate')}>
                <KeyIcon size={14} />
                解锁主人模式
              </button>
            </div>
          </div>
        )}

        <div className="panel-toolbar">
          <span className="panel-count">
            {owner
              ? `共 ${notes.length} 页 · 公开 ${notes.filter((n) => n.visibility === 'public').length} 页`
              : `公开 ${notes.length} 页`}
          </span>
          {owner && !editing && (
            <button type="button" className="btn btn--primary btn--small" onClick={startNew}>
              <PenIcon size={14} />
              写一页
            </button>
          )}
        </div>

        {owner && editing && (
          <form className="note-form" onSubmit={handleSubmit} noValidate>
            <div className="note-form__head">
              <strong>{editing.id ? '修改这一页' : '写一页新的手记'}</strong>
              <span>{editing.id ? '改过的纸页会留在原来的位置。' : '一句话也好，写下来就不算轻。'}</span>
            </div>

            <label className="field">
              <span className="field__label">标题</span>
              <input
                className="input"
                name="note-title"
                type="text"
                maxLength={BACKUP_LIMITS.title}
                placeholder="给这一页起个名字"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
              />
            </label>

            <label className="field">
              <span className="field__label">写下的话</span>
              <textarea
                className="textarea"
                name="note-content"
                rows={6}
                maxLength={BACKUP_LIMITS.noteContent}
                placeholder="此刻在想什么？慢慢写，纸页不会催你。"
                value={form.content}
                onChange={(e) => setForm({ ...form, content: e.target.value })}
              />
              <span className="field__hint">
                {form.content.length} / {BACKUP_LIMITS.noteContent}
              </span>
            </label>

            <div className="field">
              <span className="field__label">今天的心情</span>
              <div className="mood-picker" role="group" aria-label="手记心情">
                {(
                  [
                    { id: 'calm', label: '平静', color: '#7e9aa0' },
                    { id: 'warm', label: '温暖', color: '#c98a5a' },
                    { id: 'quiet', label: '安静', color: '#9d918b' },
                    { id: 'bright', label: '明亮', color: '#d8a94a' },
                  ] as const
                ).map((mood) => (
                  <button
                    key={mood.id}
                    type="button"
                    className={`mood-chip${form.mood === mood.id ? ' is-active' : ''}`}
                    aria-pressed={form.mood === mood.id}
                    onClick={() => setForm({ ...form, mood: mood.id })}
                  >
                    <i style={{ backgroundColor: mood.color }} aria-hidden="true" />
                    {mood.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="field">
              <span className="field__label">谁能看到这一页</span>
              <div className="view-picker" role="group" aria-label="手记可见范围">
                <button
                  type="button"
                  className={`view-chip${form.visibility === 'private' ? ' is-active' : ''}`}
                  aria-pressed={form.visibility === 'private'}
                  onClick={() => setForm({ ...form, visibility: 'private' })}
                >
                  <LockIcon size={14} />
                  仅自己可见
                </button>
                <button
                  type="button"
                  className={`view-chip${form.visibility === 'public' ? ' is-active' : ''}`}
                  aria-pressed={form.visibility === 'public'}
                  onClick={() => setForm({ ...form, visibility: 'public' })}
                >
                  <UnlockIcon size={14} />
                  公开放在桌上
                </button>
              </div>
              <span className="field__hint">
                {form.visibility === 'private'
                  ? '访客看不到这一页的标题和内容；锁上主人模式后，它也会从列表里消失。'
                  : '访客可以读这一页，但不能修改。'}
              </span>
            </div>

            {formError && (
              <p className="form-error" role="alert">
                {formError}
              </p>
            )}

            <div className="form-actions">
              <button type="submit" className="btn btn--primary btn--small">
                <CheckIcon size={15} />
                收好这一页
              </button>
              <button
                type="button"
                className="btn btn--ghost btn--small"
                onClick={() => {
                  setEditing(null);
                  setFormError(null);
                }}
              >
                先不合上笔
              </button>
            </div>
          </form>
        )}

        <div className="note-list">
          {notes.length === 0 && (
            <div className="panel-empty">
              <PenIcon size={24} />
              <strong>这本书还空着</strong>
              <p>
                {owner
                  ? '写下第一页吧——一句今天想记住的话就好。'
                  : '这里暂时没有公开的手记。公开的纸页会出现在桌上。'}
              </p>
            </div>
          )}

          {notes.map((note) => {
            const expanded = expandedId === note.id;
            return (
              <article
                key={note.id}
                className={`note-card${note.visibility === 'private' ? ' note-card--private' : ''}`}
                data-note-id={note.id}
              >
                <div className="note-card__top">
                  <span
                    className="note-card__dot"
                    style={{ backgroundColor: moodColor(note.mood) }}
                    aria-hidden="true"
                  />
                  <h3>{note.title}</h3>
                  <span className={`tag ${note.visibility === 'private' ? 'tag--private' : 'tag--public'}`}>
                    {note.visibility === 'private' ? '仅自己' : '公开'}
                  </span>
                </div>
                <div className="note-card__meta">
                  <span>{moodLabel(note.mood)}</span>
                  <span aria-hidden="true">·</span>
                  <time dateTime={new Date(note.updatedAt).toISOString()} title={formatDateTime(note.updatedAt)}>
                    {formatDate(note.updatedAt)}
                  </time>
                </div>
                <p className={`note-card__body${expanded ? '' : ' note-card__body--clamped'}`}>{note.content}</p>
                <div className="note-card__actions">
                  <button
                    type="button"
                    className="text-btn"
                    onClick={() => setExpandedId(expanded ? null : note.id)}
                  >
                    {expanded ? '收起纸页' : '展开读读'}
                  </button>
                  {owner && (
                    <button type="button" className="text-btn" onClick={() => startEdit(note)}>
                      <EditIcon size={13} />
                      修改
                    </button>
                  )}
                  {owner &&
                    (pendingDeleteId === note.id ? (
                      <span className="confirm-inline">
                        <span>真的撕掉这一页？</span>
                        <button
                          type="button"
                          className="text-btn text-btn--danger"
                          onClick={() => {
                            deleteNote(note.id);
                            setPendingDeleteId(null);
                            if (editing?.id === note.id) setEditing(null);
                          }}
                        >
                          撕掉
                        </button>
                        <button type="button" className="text-btn" onClick={() => setPendingDeleteId(null)}>
                          留着
                        </button>
                      </span>
                    ) : (
                      <button
                        type="button"
                        className="text-btn text-btn--danger"
                        onClick={() => setPendingDeleteId(note.id)}
                      >
                        <TrashIcon size={13} />
                        删除
                      </button>
                    ))}
                </div>
              </article>
            );
          })}
        </div>

        <p className="panel-footnote">
          手记存在这台设备的浏览器里。换设备时，记得从主人菜单导出备份。
        </p>
      </div>
    </aside>
  );
}

function moodLabel(mood: Note['mood']): string {
  if (mood === 'warm') return '温暖';
  if (mood === 'quiet') return '安静';
  if (mood === 'bright') return '明亮';
  return '平静';
}

function moodColor(mood: Note['mood']): string {
  if (mood === 'warm') return '#c98a5a';
  if (mood === 'quiet') return '#9d918b';
  if (mood === 'bright') return '#d8a94a';
  return '#7e9aa0';
}

/* ------------------------------------------------------------------ */
/*  时间胶囊                                                          */
/* ------------------------------------------------------------------ */

function CapsulePanel({ onClose }: { onClose: () => void }) {
  const capsules = useRoomStore((s) => s.capsules);
  const owner = useRoomStore((s) => s.ownerUnlocked);
  const addCapsule = useRoomStore((s) => s.addCapsule);
  const revealCapsule = useRoomStore((s) => s.revealCapsule);
  const deleteCapsule = useRoomStore((s) => s.deleteCapsule);

  const [now, setNow] = useState(() => Date.now());
  const [composing, setComposing] = useState(false);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [unlockInput, setUnlockInput] = useState(() => toDatetimeLocal(Date.now() + 7 * 86400000));
  const [imageDataUrl, setImageDataUrl] = useState<string | null>(null);
  const [imageBusy, setImageBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  if (!owner) return null;

  const sorted = [...capsules].sort((a, b) => a.unlockAt - b.unlockAt);
  const lockedCount = capsules.filter((c) => c.unlockAt > now).length;
  const readyCount = capsules.length - lockedCount;

  const resetForm = () => {
    setTitle('');
    setContent('');
    setUnlockInput(toDatetimeLocal(Date.now() + 7 * 86400000));
    setImageDataUrl(null);
    setFormError(null);
  };

  const openForm = () => {
    resetForm();
    setComposing(true);
  };

  const handleImage = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setFormError(null);
    setImageBusy(true);
    try {
      if (!/^image\/(png|jpeg|webp|gif)$/i.test(file.type)) {
        setFormError('只支持 PNG / JPEG / WebP / GIF 图片。');
        return;
      }
      if (file.size > 1_500_000) {
        setFormError('图片有些大（请控制在 1.5 MB 以内），换一张小一点的会更稳妥。');
        return;
      }
      const dataUrl = await readFileAsDataUrl(file);
      if (!/^data:image\/(png|jpeg|jpg|webp|gif);base64,/i.test(dataUrl)) {
        setFormError('这张图片的格式暂时不被支持，换一张试试吧。');
        return;
      }
      setImageDataUrl(dataUrl);
    } catch {
      setFormError('图片没有读出来，再试一次吧。');
    } finally {
      setImageBusy(false);
    }
  };

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError(null);
    if (!title.trim()) {
      setFormError('给这枚胶囊起个名字吧。');
      return;
    }
    if (!content.trim()) {
      setFormError('写一点想留给未来自己的话吧。');
      return;
    }
    const parsed = new Date(unlockInput);
    const unlockAt = parsed.getTime();
    if (!Number.isFinite(unlockAt) || unlockAt <= Date.now() + 5000) {
      setFormError('解锁时间要晚于现在，给未来的自己留一点等待。');
      return;
    }
    const result = addCapsule({
      title,
      content,
      unlockAt,
      ...(imageDataUrl ? { imageDataUrl } : {}),
    });
    if (!result.ok) {
      setFormError(result.error ?? '这枚胶囊暂时没能封好，稍后再试一次吧。');
      return;
    }
    useRoomStore
      .getState()
      .toastMsg('封好了。到那天，它会自己告诉你什么时候可以打开。');
    resetForm();
    setComposing(false);
  };

  const setDaysFromNow = (days: number) => {
    setUnlockInput(toDatetimeLocal(Date.now() + days * 86400000));
    setFormError(null);
  };

  return (
      <aside className="side-panel side-panel--capsules" role="dialog" aria-modal="true" aria-label="时间胶囊抽屉" tabIndex={-1}>
      <PanelTop label="时间胶囊" onClose={onClose} />
      <div className="panel-scroll">
        <header className="panel-head">
          <span className="eyebrow">TIME CAPSULES · 时间胶囊</span>
          <h2>写给未来自己的信</h2>
          <p>封好一枚胶囊，把想说的话交给时间。还没到日子的那一枚，连主人也读不到里面的字。</p>
        </header>

        <div className="panel-toolbar">
          <span className="panel-count">
            {capsules.length === 0
              ? '还没有封存胶囊'
              : `${capsules.length} 枚 · ${lockedCount} 枚封存中 · ${readyCount} 枚可开启`}
          </span>
          {!composing && (
            <button type="button" className="btn btn--primary btn--small" onClick={openForm}>
              <PlusIcon size={14} />
              封一枚新胶囊
            </button>
          )}
        </div>

        {composing && (
          <form className="capsule-form" onSubmit={handleSubmit} noValidate>
            <div className="note-form__head">
              <strong>封一枚新的时间胶囊</strong>
              <span>封好之后，正文和配图在到期前都不会出现在页面里。</span>
            </div>

            <label className="field">
              <span className="field__label">这枚胶囊的名字</span>
              <input
                className="input"
                name="capsule-title"
                type="text"
                maxLength={BACKUP_LIMITS.title}
                placeholder="例如：给一年后的自己"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </label>

            <label className="field">
              <span className="field__label">想留给未来自己的话</span>
              <textarea
                className="textarea"
                name="capsule-content"
                rows={6}
                maxLength={BACKUP_LIMITS.capsuleContent}
                placeholder="今天过得怎么样？此刻最想告诉未来的自己什么？"
                value={content}
                onChange={(e) => setContent(e.target.value)}
              />
              <span className="field__hint">
                {content.length} / {BACKUP_LIMITS.capsuleContent}
              </span>
            </label>

            <div className="field">
              <label className="field__label" htmlFor="capsule-unlock-at">
                哪一天可以打开
              </label>
              <input
                id="capsule-unlock-at"
                className="input"
                name="capsule-unlock"
                type="datetime-local"
                value={unlockInput}
                onChange={(e) => {
                  setUnlockInput(e.target.value);
                  setFormError(null);
                }}
              />
              <div className="date-presets" role="group" aria-label="快捷解锁时间">
                <button type="button" className="chip-btn" onClick={() => setDaysFromNow(7)}>
                  7 天后
                </button>
                <button type="button" className="chip-btn" onClick={() => setDaysFromNow(30)}>
                  30 天后
                </button>
                <button type="button" className="chip-btn" onClick={() => setDaysFromNow(365)}>
                  一年后
                </button>
              </div>
              <span className="field__hint">以这台设备当前的本地时间为准。倒计时结束后，封蜡才会允许拆开。</span>
            </div>

            <div className="field">
              <span className="field__label">附一张照片（可选）</span>
              <div className="image-pick">
                <input
                  ref={fileInputRef}
                  id="capsule-image"
                  className="sr-only"
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  aria-label="选择胶囊配图"
                  onChange={(e) => void handleImage(e)}
                />
                <button
                  type="button"
                  className="btn btn--ghost btn--small"
                  disabled={imageBusy}
                  onClick={() => fileInputRef.current?.click()}
                >
                  <ImageIcon size={15} />
                  {imageBusy ? '正在读图…' : imageDataUrl ? '换一张照片' : '选一张照片'}
                </button>
                {imageDataUrl && (
                  <div className="image-pick__preview">
                    <img src={imageDataUrl} alt="待封存的配图" />
                    <button
                      type="button"
                      className="icon-btn icon-btn--tiny"
                      aria-label="移除配图"
                      onClick={() => setImageDataUrl(null)}
                    >
                      <CloseIcon size={14} />
                    </button>
                  </div>
                )}
              </div>
              <span className="field__hint">支持 PNG / JPEG / WebP / GIF，原图请控制在 1.5 MB 以内。</span>
            </div>

            {formError && (
              <p className="form-error" role="alert">
                {formError}
              </p>
            )}

            <div className="form-actions">
              <button type="submit" className="btn btn--primary btn--small">
                <LockIcon size={14} />
                封存这枚胶囊
              </button>
              <button
                type="button"
                className="btn btn--ghost btn--small"
                onClick={() => {
                  setComposing(false);
                  resetForm();
                }}
              >
                再想想
              </button>
            </div>
          </form>
        )}

        <div className="capsule-list">
          {sorted.length === 0 && !composing && (
            <div className="panel-empty">
              <CapsuleIcon size={26} />
              <strong>抽屉里还没有胶囊</strong>
              <p>写给未来的自己一封信吧。封好后，它会安静地等在抽屉里，直到约定的那一天。</p>
            </div>
          )}

          {sorted.map((capsule) => {
            const locked = now < capsule.unlockAt;
            const revealed = !locked && typeof capsule.openedAt === 'number' && capsule.openedAt > 0;
            const deleteControl = (label: string) =>
              pendingDeleteId === capsule.id ? (
                <span className="confirm-inline">
                  <span>删除后这枚胶囊和里面的字都会消失，确定吗？</span>
                  <button
                    type="button"
                    className="text-btn text-btn--danger"
                    onClick={() => {
                      deleteCapsule(capsule.id);
                      setPendingDeleteId(null);
                    }}
                  >
                    确认删除
                  </button>
                  <button type="button" className="text-btn" onClick={() => setPendingDeleteId(null)}>
                    留着
                  </button>
                </span>
              ) : (
                <button
                  type="button"
                  className="text-btn text-btn--danger"
                  aria-label={label}
                  onClick={() => setPendingDeleteId(capsule.id)}
                >
                  <TrashIcon size={13} />
                  删除
                </button>
              );

            if (locked) {
              // A sealed capsule renders ONLY its countdown. Title, body and image stay out of the DOM.
              return (
                <article key={capsule.id} className="capsule-card capsule-card--sealed" data-capsule-state="sealed">
                  <div className="capsule-seal" aria-hidden="true">
                    <span className="capsule-seal__ring" />
                    <LockIcon size={22} />
                  </div>
                  <span className="capsule-sealed__eyebrow">SEALED · 封存中的时间胶囊</span>
                  <p className="capsule-sealed__count">
                    还有 <strong>{formatRemaining(capsule.unlockAt - now)}</strong>
                  </p>
                  <p className="capsule-sealed__hint">到时间，封蜡会自己化开。现在连主人也要等。</p>
                  <div className="capsule-card__foot">
                    <span>封存于 {formatDate(capsule.createdAt)}</span>
                    {deleteControl('删除一枚封存中的胶囊')}
                  </div>
                </article>
              );
            }

            if (!revealed) {
              return (
                <article key={capsule.id} className="capsule-card capsule-card--ready" data-capsule-state="ready">
                  <div className="capsule-ready__top">
                    <span className="capsule-ready__eyebrow">
                      <UnlockIcon size={14} />
                      到期了 · 可以拆封
                    </span>
                    <h3>{capsule.title}</h3>
                    <p>
                      封存于 {formatDate(capsule.createdAt)} · 约定的日子是 {formatDateTime(capsule.unlockAt)}
                    </p>
                  </div>
                  <div className="capsule-ready__actions">
                    <button
                      type="button"
                      className="btn btn--primary btn--small"
                      onClick={() => revealCapsule(capsule.id)}
                    >
                      <UnlockIcon size={15} />
                      拆开封蜡，读一读
                    </button>
                  </div>
                  <div className="capsule-card__foot">
                    <span>到期的胶囊需要你亲手拆开</span>
                    {deleteControl('删除一枚已到期但尚未拆封的胶囊')}
                  </div>
                </article>
              );
            }

            return (
              <article
                key={capsule.id}
                className="capsule-card capsule-card--revealed"
                data-capsule-state="revealed"
                data-capsule-id={capsule.id}
              >
                <header className="capsule-letter__head">
                  <span className="capsule-sealed__eyebrow">OPENED · 启封</span>
                  <h3>{capsule.title}</h3>
                  <p>
                    封存于 {formatDate(capsule.createdAt)} · 启封于 {formatDateTime(capsule.openedAt ?? now)}
                  </p>
                </header>
                <div className="capsule-letter__body">
                  <p className="capsule-letter__text">{capsule.content}</p>
                  {capsule.imageDataUrl && (
                    <figure className="capsule-letter__figure">
                      <img src={capsule.imageDataUrl} alt={`胶囊「${capsule.title}」里的照片`} loading="lazy" />
                    </figure>
                  )}
                </div>
                <div className="capsule-card__foot">
                  <span>这封来自过去的信，已经好好交到你手里。</span>
                  {deleteControl('删除一枚已拆封的胶囊')}
                </div>
              </article>
            );
          })}
        </div>

        <p className="panel-footnote">
          未到期的胶囊不会显示标题、正文或图片。删除胶囊是永久操作，备份里也不会再保留它。
        </p>
      </div>
    </aside>
  );
}

/* ------------------------------------------------------------------ */
/*  书架与成长                                                        */
/* ------------------------------------------------------------------ */

function MilestoneGlyph({ color }: { color: string }) {
  return (
    <span className="milestone-glyph" style={{ backgroundColor: color }} aria-hidden="true">
      <i />
    </span>
  );
}

function BookshelfPanel({ onClose, onOpenPanel }: { onClose: () => void; onOpenPanel: (p: PanelId) => void }) {
  const milestones = useRoomStore((s) => s.milestones);
  const focusSeconds = useRoomStore((s) => s.focusSeconds);
  const pomodoroCount = useRoomStore((s) => s.pomodoroCount);
  const owner = useRoomStore((s) => s.ownerUnlocked);
  const addMilestone = useRoomStore((s) => s.addMilestone);
  const deleteMilestone = useRoomStore((s) => s.deleteMilestone);

  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<MilestoneCategory>('book');
  const [color, setColor] = useState<string>(CATEGORY_COLOR.book);
  const [formError, setFormError] = useState<string | null>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

  const stage = plantStageFor(focusSeconds);
  const nextThreshold = stage === 3 ? null : AUTO_MILESTONES[stage].thresholdSeconds;
  const floor = stage === 1 ? 0 : AUTO_MILESTONES[stage - 1].thresholdSeconds;
  const ceiling = nextThreshold ?? AUTO_MILESTONES[2].thresholdSeconds;
  const growthProgress =
    nextThreshold === null ? 1 : Math.min(1, Math.max(0, (focusSeconds - floor) / (ceiling - floor)));

  const unshelved = milestones.filter((m) => !m.slotId || !SLOT_BY_ID.has(m.slotId as SlotId));
  const usedCount = milestones.length - unshelved.length;

  const openForm = () => {
    setTitle('');
    setCategory('book');
    setColor(CATEGORY_COLOR.book);
    setFormError(null);
    setAdding(true);
  };

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError(null);
    if (!title.trim()) {
      setFormError('给这段成长写个名字吧。');
      return;
    }
    const created = addMilestone({ title, category, color });
    if (!created) {
      setFormError('这一笔暂时没能记下，稍后再试一次吧。');
      return;
    }
    setTitle('');
    setAdding(false);
  };

  const deleteButton = (m: Milestone) =>
    !owner ? null : pendingDeleteId === m.id ? (
      <span className="confirm-inline">
        <span>取下这枚成长记录？</span>
        <button
          type="button"
          className="text-btn text-btn--danger"
          onClick={() => {
            deleteMilestone(m.id);
            setPendingDeleteId(null);
          }}
        >
          确认
        </button>
        <button type="button" className="text-btn" onClick={() => setPendingDeleteId(null)}>
          取消
        </button>
      </span>
    ) : (
      <button
        type="button"
        className="icon-btn icon-btn--tiny"
        aria-label={`取下成长记录：${m.title}`}
        title="取下这枚记录"
        onClick={() => setPendingDeleteId(m.id)}
      >
        <TrashIcon size={14} />
      </button>
    );

  return (
      <aside className="side-panel side-panel--shelf" role="dialog" aria-modal="true" aria-label="书架与成长记录" tabIndex={-1}>
      <PanelTop label="书架与成长" onClose={onClose} />
      <div className="panel-scroll">
        <header className="panel-head">
          <span className="eyebrow">SHELF &amp; GROWTH · 成长</span>
          <h2>书架上的成长</h2>
          <p>专注的时间会浇灌桌角的绿植；做成的每一件小事，都可以在这里留下一枚小摆件。</p>
        </header>

        <section className="growth-overview" aria-label="成长概览">
          <div className="growth-stat">
            <span>累计专注</span>
            <strong>{formatFocusLong(focusSeconds)}</strong>
          </div>
          <div className="growth-stat">
            <span>完成番茄</span>
            <strong>{pomodoroCount} 轮</strong>
          </div>
          <div className="growth-stat">
            <span>书架摆件</span>
            <strong>
              {usedCount} / {SHELF_SLOTS.length}
            </strong>
          </div>
          <div className="growth-plant">
            <div className="growth-plant__top">
              <span className="growth-plant__stage">桌角绿植 · 第 {stage} 阶段</span>
              <strong>{PLANT_STAGE_TEXT[stage]}</strong>
            </div>
            <div className="growth-plant__bar" aria-hidden="true">
              <i style={{ width: `${Math.round(growthProgress * 100)}%` }} />
            </div>
            <p>
              {nextThreshold === null
                ? '它已经长成一小片绿荫了。谢谢你愿意在这里安静地坐这么久。'
                : `再专注 ${formatFocusLong(Math.max(0, nextThreshold - focusSeconds))}，它就会再长大一点。`}
            </p>
          </div>
        </section>

        <section className="growth-section" aria-label="专注里程碑">
          <h3 className="section-title">
            <span>专注里程碑</span>
            <em>达到累计时长后自动摆在书架上</em>
          </h3>
          <div className="growth-steps">
            {AUTO_MILESTONES.map((def) => {
              const reached = focusSeconds >= def.thresholdSeconds;
              return (
                <div key={def.title} className={`growth-step${reached ? ' is-reached' : ''}`}>
                  <span className="growth-step__mark" aria-hidden="true">
                    {reached ? <CheckIcon size={14} /> : <span />}
                  </span>
                  <div className="growth-step__copy">
                    <strong>{def.title}</strong>
                    <span>{def.detail}</span>
                  </div>
                  <span className="growth-step__state">
                    {reached ? '已达成' : `还差 ${formatFocusLong(def.thresholdSeconds - focusSeconds)}`}
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        <section className="growth-section" aria-label="书架摆件">
          <h3 className="section-title">
            <span>书架六格</span>
            <em>每枚摆件都对应一段真实的成长</em>
          </h3>
          <div className="shelf-grid">
            {SHELF_SLOTS.map((slot) => {
              const m = milestones.find((item) => item.slotId === slot.id);
              return (
                <div
                  key={slot.id}
                  className={`shelf-slot${m ? ' is-filled' : ''}`}
                  data-shelf-slot={slot.id}
                >
                  <span className="shelf-slot__label">{slot.label}</span>
                  {m ? (
                    <>
                      <div className="shelf-slot__item">
                        <MilestoneGlyph color={m.color} />
                        <div>
                          <strong>{m.title}</strong>
                          <span>
                            {MILESTONE_LABEL[m.category]} · {formatDate(m.unlockedAt)}
                          </span>
                        </div>
                      </div>
                      <div className="shelf-slot__actions">{deleteButton(m)}</div>
                    </>
                  ) : (
                    <div className="shelf-slot__empty">
                      <PlusIcon size={17} />
                      <span>空格 · 留给下一段成长</span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {unshelved.length > 0 && (
            <div className="unshelved">
              <h4>留在成长清单里 · 六个格位都满了</h4>
              <div className="unshelved__list">
                {unshelved.map((m) => (
                  <div key={m.id} className="unshelved__item">
                    <MilestoneGlyph color={m.color} />
                    <div>
                      <strong>{m.title}</strong>
                      <span>
                        {MILESTONE_LABEL[m.category]} · {formatDate(m.unlockedAt)}
                      </span>
                    </div>
                    {deleteButton(m)}
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        <section className="growth-section" aria-label="手动记一笔">
          <div className="panel-toolbar panel-toolbar--flush">
            <h3 className="section-title section-title--inline">
              <span>记一笔自己的成长</span>
            </h3>
            {owner && !adding && (
              <button type="button" className="btn btn--primary btn--small" onClick={openForm}>
                <PlusIcon size={14} />
                记一笔
              </button>
            )}
          </div>

          {!owner && (
            <div className="panel-notice panel-notice--compact">
              <LockIcon size={16} />
              <div>
                <strong>访客可以看书架，但添摆件是主人的事</strong>
                <p>读过一本书、做成一件小事、记下一个生活注脚——解锁主人模式后，把它们摆上书架。</p>
                <button type="button" className="btn btn--ghost btn--small" onClick={() => onOpenPanel('ownerGate')}>
                  <KeyIcon size={14} />
                  解锁主人模式
                </button>
              </div>
            </div>
          )}

          {owner && adding && (
            <form className="milestone-form" onSubmit={handleSubmit} noValidate>
              <label className="field">
                <span className="field__label">这段成长的名字</span>
                <input
                  className="input"
                  name="milestone-title"
                  type="text"
                  maxLength={80}
                  placeholder="例如：读完了《小王子》"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </label>

              <div className="field">
                <span className="field__label">它属于哪一类</span>
                <div className="category-picker" role="group" aria-label="成长类别">
                  {MILESTONE_CATEGORIES.map((c) => (
                    <button
                      key={c}
                      type="button"
                      className={`mood-chip${category === c ? ' is-active' : ''}`}
                      aria-pressed={category === c}
                      onClick={() => {
                        setCategory(c);
                        setColor(CATEGORY_COLOR[c]);
                      }}
                    >
                      {MILESTONE_LABEL[c]}
                    </button>
                  ))}
                </div>
              </div>

              <div className="field">
                <span className="field__label">摆件的颜色</span>
                <div className="color-picker" role="group" aria-label="摆件颜色">
                  {MILESTONE_PALETTE.map((c) => (
                    <button
                      key={c}
                      type="button"
                      className={`color-dot${color === c ? ' is-active' : ''}`}
                      style={{ backgroundColor: c }}
                      aria-label={`颜色 ${c}`}
                      aria-pressed={color === c}
                      onClick={() => setColor(c)}
                    >
                      {color === c && <CheckIcon size={13} />}
                    </button>
                  ))}
                </div>
              </div>

              {formError && (
                <p className="form-error" role="alert">
                  {formError}
                </p>
              )}

              <div className="form-actions">
                <button type="submit" className="btn btn--primary btn--small">
                  <CheckIcon size={15} />
                  摆上书架
                </button>
                <button
                  type="button"
                  className="btn btn--ghost btn--small"
                  onClick={() => {
                    setAdding(false);
                    setFormError(null);
                  }}
                >
                  先不添了
                </button>
              </div>
            </form>
          )}

          <p className="panel-footnote">每枚手动摆件会占用六格中的一个空位；格子满了以后，新记录仍会留在成长清单里。</p>
        </section>
      </div>
    </aside>
  );
}

/* ------------------------------------------------------------------ */
/*  主人抽屉 / 口令 / 备份                                             */
/* ------------------------------------------------------------------ */

function backupFileName(): string {
  const d = new Date();
  const p = (n: number) => (n < 10 ? `0${n}` : String(n));
  return `room-backup-${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}.json`;
}

function OwnerPanel({ onClose, onOpenPanel }: { onClose: () => void; onOpenPanel: (p: PanelId) => void }) {
  const ownerAuth = useRoomStore((s) => s.ownerAuth);
  const ownerUnlocked = useRoomStore((s) => s.ownerUnlocked);
  const notes = useRoomStore((s) => s.notes);
  const capsules = useRoomStore((s) => s.capsules);
  const milestones = useRoomStore((s) => s.milestones);
  const focusSeconds = useRoomStore((s) => s.focusSeconds);

  const [pass, setPass] = useState('');
  const [pass2, setPass2] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [importBusy, setImportBusy] = useState(false);
  const [importFeedback, setImportFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [importConfirm, setImportConfirm] = useState<{ raw: unknown; summary: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const mode: 'setup' | 'unlock' | 'menu' = ownerUnlocked ? 'menu' : ownerAuth ? 'unlock' : 'setup';

  const handleGateSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    const normalized = pass.normalize('NFC');
    if (mode === 'setup') {
      if (normalized.trim().length < 4) {
        setError('口令至少需要 4 个字符。');
        return;
      }
      if (normalized.length > 64) {
        setError('口令最长 64 个字符。');
        return;
      }
      if (normalized !== pass2.normalize('NFC')) {
        setError('两次输入的口令不一样，再核对一下。');
        return;
      }
      setBusy(true);
      const res = await useRoomStore.getState().setupOwner(normalized);
      setBusy(false);
      if (!res.ok) {
        setError(res.error ?? '设置口令失败，换个口令再试试。');
        return;
      }
      setPass('');
      setPass2('');
      useRoomStore.getState().toastMsg('主人模式已开启。口令只以加盐哈希留在本机，请自己记牢。');
    } else if (mode === 'unlock') {
      if (!normalized) {
        setError('请输入口令。');
        return;
      }
      setBusy(true);
      const res = await useRoomStore.getState().unlockOwner(normalized);
      setBusy(false);
      if (!res.ok) {
        setError(res.error ?? '口令校验失败，请再试一次。');
        return;
      }
      setPass('');
      onOpenPanel('ownerMenu');
    }
  };

  const handleLock = () => {
    useRoomStore.getState().lockOwner();
    setPass('');
    setPass2('');
    setError(null);
    onClose();
  };

  const handleExport = () => {
    const backup = useRoomStore.getState().exportBackup();
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = backupFileName();
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    useRoomStore.getState().toastMsg('备份已经整理成一份 JSON 文件，收在你常用的下载位置。');
  };

  const handleImportFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setImportFeedback(null);
    try {
      const text = await readFileAsText(file);
      let parsed: unknown;
      try {
        parsed = JSON.parse(text) as unknown;
      } catch {
        setImportFeedback({ ok: false, text: '这个文件不是有效的 JSON，没有做任何改动。' });
        return;
      }
      const candidate = parsed as Partial<{ notes: unknown[]; capsules: unknown[]; milestones: unknown[] }> | null;
      if (
        !parsed ||
        typeof parsed !== 'object' ||
        !Array.isArray(candidate?.notes) ||
        !Array.isArray(candidate?.capsules) ||
        !Array.isArray(candidate?.milestones)
      ) {
        setImportFeedback({ ok: false, text: '这份文件看起来不是房间备份，没有做任何改动。' });
        return;
      }
      setImportConfirm({
        raw: parsed,
        summary: `手记 ${candidate.notes.length} 页 · 胶囊 ${candidate.capsules.length} 枚 · 成长记录 ${candidate.milestones.length} 条`,
      });
    } catch {
      setImportFeedback({ ok: false, text: '备份文件没有读出来，没有做任何改动。' });
    }
  };

  const handleConfirmImport = async () => {
    if (!importConfirm) return;
    setImportBusy(true);
    const res = await useRoomStore.getState().importBackup(importConfirm.raw);
    setImportBusy(false);
    setImportConfirm(null);
    if (res.ok) {
      setImportFeedback({ ok: true, text: '导入完成。房间已经换成了备份里的样子。' });
      useRoomStore.getState().toastMsg('备份已经搬回房间，所有内容都替换好了。');
    } else {
      setImportFeedback({ ok: false, text: res.error ?? '导入失败，当前数据没有改动。' });
    }
  };

  if (mode === 'menu') {
    const sealedCount = capsules.filter((c) => c.unlockAt > Date.now()).length;
    return (
      <aside className="side-panel side-panel--owner" role="dialog" aria-modal="true" aria-label="主人菜单" tabIndex={-1}>
        <PanelTop label="主人菜单" onClose={onClose} />
        <div className="panel-scroll">
          <header className="panel-head">
            <span className="eyebrow">HOST MENU · 已解锁</span>
            <h2>主人的小抽屉</h2>
            <p>写手记、封存时间胶囊、记下成长，或者把整套房间数据收进一份备份文件。</p>
          </header>

          <div className="owner-banner">
            <span className="owner-banner__badge">
              <ShieldIcon size={15} />
              主人模式 · 已解锁
            </span>
            <button type="button" className="btn btn--ghost btn--small" onClick={handleLock}>
              <LockIcon size={14} />
              锁上，回到访客
            </button>
          </div>

          <div className="owner-stats">
            <div>
              <span>手记</span>
              <strong>{notes.length} 页</strong>
            </div>
            <div>
              <span>时间胶囊</span>
              <strong>
                {capsules.length} 枚 · {sealedCount} 封存中
              </strong>
            </div>
            <div>
              <span>成长记录</span>
              <strong>{milestones.length} 条</strong>
            </div>
            <div>
              <span>累计专注</span>
              <strong>{formatFocusLong(focusSeconds)}</strong>
            </div>
          </div>

          <nav className="owner-actions" aria-label="主人内容入口">
            <button type="button" className="owner-action" onClick={() => onOpenPanel('notebook')}>
              <PenIcon size={19} />
              <span>
                <strong>手记</strong>
                <em>写一页，读一读</em>
              </span>
            </button>
            <button type="button" className="owner-action" onClick={() => onOpenPanel('capsules')}>
              <CapsuleIcon size={19} />
              <span>
                <strong>时间胶囊</strong>
                <em>封存、等待、启封</em>
              </span>
            </button>
            <button type="button" className="owner-action" onClick={() => onOpenPanel('bookshelf')}>
              <ShelfIcon size={19} />
              <span>
                <strong>书架与成长</strong>
                <em>添一枚摆件</em>
              </span>
            </button>
          </nav>

          <section className="backup-section" aria-label="备份与迁移">
            <h3 className="section-title">
              <span>备份与迁移</span>
              <em>所有数据只存在这台设备的浏览器里</em>
            </h3>
            <p className="backup-section__desc">
              导出会把全部手记、时间胶囊、成长记录与设置整理成一份 JSON；导入会整体替换这间房现在的内容，操作无法撤销。
            </p>
            <div className="backup-actions">
              <button type="button" className="btn btn--ink btn--small" onClick={handleExport}>
                <DownloadIcon size={15} />
                导出备份
              </button>
              <button
                type="button"
                className="btn btn--ghost btn--small"
                disabled={importBusy}
                onClick={() => fileInputRef.current?.click()}
              >
                <UploadIcon size={15} />
                导入备份…
              </button>
              <input
                ref={fileInputRef}
                className="sr-only"
                type="file"
                accept="application/json,.json"
                aria-label="选择房间备份 JSON 文件"
                onChange={(e) => void handleImportFile(e)}
              />
            </div>

            {importConfirm && (
              <div className="import-confirm" role="alertdialog" aria-label="确认导入备份">
                <strong>导入后将替换当前房间的全部内容，且无法撤销。</strong>
                <p>备份里包含：{importConfirm.summary}</p>
                <div className="form-actions">
                  <button
                    type="button"
                    className="btn btn--primary btn--small"
                    disabled={importBusy}
                    onClick={() => void handleConfirmImport()}
                  >
                    {importBusy ? '正在导入…' : '确认导入'}
                  </button>
                  <button
                    type="button"
                    className="btn btn--ghost btn--small"
                    disabled={importBusy}
                    onClick={() => setImportConfirm(null)}
                  >
                    取消
                  </button>
                </div>
              </div>
            )}

            {importFeedback && (
              <p
                className={`backup-feedback ${importFeedback.ok ? 'is-ok' : 'is-error'}`}
                role={importFeedback.ok ? 'status' : 'alert'}
              >
                {importFeedback.text}
              </p>
            )}

            <p className="backup-section__privacy">
              备份包含所有私密手记、时间胶囊的正文与图片，以及口令的加盐哈希（不是明文）。请只收在你自己信任的地方，不要随手发到公开的群里。
            </p>
          </section>

          <p className="panel-footnote">
            口令是这间房用来区分主人和访客的本地小锁，不是账户系统；清掉站点数据后无法找回旧口令，但可以用备份把内容搬回来。
          </p>
        </div>
      </aside>
    );
  }

  const isSetup = mode === 'setup';
  return (
      <aside className="side-panel side-panel--gate" role="dialog" aria-modal="true" aria-label={isSetup ? '设置主人口令' : '解锁主人模式'} tabIndex={-1}>
      <PanelTop label={isSetup ? '设置主人口令' : '解锁主人模式'} onClose={onClose} />
      <div className="panel-scroll">
        <header className="panel-head">
          <span className="eyebrow">{isSetup ? 'HOST KEY · 第一次设置' : 'HOST KEY · 欢迎回来'}</span>
          <h2>{isSetup ? '给主人留一把钥匙' : '把抽屉的钥匙转一下'}</h2>
          <p>
            {isSetup
              ? '访客可以读公开的手记、看书架上的成长；写手记、封存胶囊、整理记录和备份只留给主人。'
              : '输入你为这间房设的口令。私密手记、时间胶囊和备份只在主人模式下出现。'}
          </p>
        </header>

        <form className="gate-form" onSubmit={(e) => void handleGateSubmit(e)} noValidate>
          <label className="field">
            <span className="field__label">{isSetup ? '设置新口令' : '口令'}</span>
            <div className="input-with-btn">
              <input
                className="input"
                name={isSetup ? 'new-passphrase' : 'passphrase'}
                type={showPass ? 'text' : 'password'}
                autoComplete={isSetup ? 'new-password' : 'current-password'}
                maxLength={64}
                placeholder={isSetup ? '至少 4 个字符，自己记得住就好' : '悄悄输入你的口令'}
                value={pass}
                onChange={(e) => {
                  setPass(e.target.value);
                  setError(null);
                }}
              />
              <button
                type="button"
                className="btn btn--ghost btn--small"
                aria-label={showPass ? '隐藏口令' : '显示口令'}
                onClick={() => setShowPass((v) => !v)}
              >
                {showPass ? '隐藏' : '显示'}
              </button>
            </div>
          </label>

          {isSetup && (
            <label className="field">
              <span className="field__label">再输入一次口令</span>
              <input
                className="input"
                name="confirm-passphrase"
                type={showPass ? 'text' : 'password'}
                autoComplete="new-password"
                maxLength={64}
                placeholder="确认没有输错"
                value={pass2}
                onChange={(e) => {
                  setPass2(e.target.value);
                  setError(null);
                }}
              />
            </label>
          )}

          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}

          <div className="form-actions">
            <button type="submit" className="btn btn--primary btn--small" disabled={busy}>
              <KeyIcon size={15} />
              {busy ? '核对中…' : isSetup ? '设好口令并进入主人模式' : '解锁主人模式'}
            </button>
            <button type="button" className="btn btn--ghost btn--small" onClick={onClose}>
              先做访客，回房间看看
            </button>
          </div>
        </form>

        <div className="gate-notes">
          {isSetup ? (
            <>
              <p>
                口令会经过随机盐 + SHA-256 哈希后存进本机 IndexedDB，不保存明文，也不会上传。至少 4 个字符，最长 64 个字符。
              </p>
              <p>
                忘记口令无法找回。清除本站数据会同时清掉手记与胶囊；如果在意，之后记得在主人菜单里导出备份。
              </p>
            </>
          ) : (
            <>
              <p>口令对不上没关系，可以慢慢再想一下。访客始终可以看房间和公开的手记。</p>
              <p>忘了口令？清除本站数据会连同手记与胶囊一起清空，请谨慎操作。</p>
            </>
          )}
          <p className="gate-notes__hint">
            小提示：也可以在房间里连点台灯 5 次，或按 Ctrl / Cmd + Shift + K 呼出这扇门。
          </p>
        </div>
      </div>
    </aside>
  );
}

/* ------------------------------------------------------------------ */
/*  使用说明                                                          */
/* ------------------------------------------------------------------ */

function HelpPanel({ onClose }: { onClose: () => void }) {
  return (
      <aside className="side-panel side-panel--help" role="dialog" aria-modal="true" aria-label="四号房使用说明" tabIndex={-1}>
      <PanelTop label="使用说明" onClose={onClose} />
      <div className="panel-scroll">
        <header className="panel-head">
          <span className="eyebrow">GUIDE · 慢慢住下来</span>
          <h2>四号房的小小说明书</h2>
          <p>这是一间放在浏览器里的 3D 宿舍房间，也是一张可以留字、等一朵时间开花的小书桌。</p>
        </header>

        <section className="help-section">
          <h3>先四处走走</h3>
          <ul>
            <li>按住左键拖动旋转视角，滚轮或双指缩放；触屏上单指拖动即可。拖拽会立即接过镜头。</li>
            <li>点底部机位切换，或按键盘 1–4：全景轴测、书桌特写、走廊漫游、俯视平面（键 1、2、3、4）。</li>
            <li>
              切到书桌、走廊或俯视时，屋顶与挡住视线的外墙会淡出；按 <kbd>Esc</kbd> 回到全景并关上打开的面板。
            </li>
            <li>在房间里悬停台灯、手记、绿植、抽屉、北窗或书架，会出现细描边和名称；轻点即可互动。</li>
          </ul>
        </section>

        <section className="help-section">
          <h3>三样会陪你的东西</h3>
          <ul>
            <li>
              <strong>桌上的手记</strong>：点书桌上的本子，视角会推近书桌并打开手记。公开的纸页访客也能读，私密的只属于主人。
            </li>
            <li>
              <strong>抽屉里的时间胶囊</strong>：先点抽屉把它滑出来，再点底部的“打开时间胶囊抽屉”。未到期的胶囊只显示倒计时，不显示标题、正文或图片；到时间后，需要你亲手拆封。
            </li>
            <li>
              <strong>书架上的成长</strong>：点书架翻看成长记录。累计专注达到 25 分钟、2 小时、10 小时，会自动长出一件小礼物，桌角绿植也会经历小芽、舒展新叶、小绿荫三个阶段。
            </li>
          </ul>
        </section>

        <section className="help-section">
          <h3>天气、声音与专注</h3>
          <ul>
            <li>点北窗或底部“晴日 / 阴雨 / 深夜”切换天气。阴雨时窗外会落下 3D 雨丝，桌角绿植会随微风轻摇；深夜只剩台灯，记得给自己留一点暖光。</li>
            <li>底部右侧是专注计时：番茄钟默认 25 分钟，可切 15 / 25 / 45 / 60 分钟，也可以正计时。开启“自动深夜台灯”后，开始专注时房间会切到深夜。</li>
            <li>声音全部由浏览器现场合成，不需要下载音频。第一次打开声景时，请轻点页面任意处，让浏览器放行声音。</li>
          </ul>
        </section>

        <section className="help-section">
          <h3>访客和主人</h3>
          <ul>
            <li>默认是访客视角：可以四处逛、切换天气、使用计时和声景、读公开手记，但看不到私密手记，也不能写手记、封存胶囊或给书架添摆件。</li>
            <li>
              解锁主人模式的两种方式：在房间里连续轻点台灯 5 次；或按 <kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>K</kbd>（Mac 上为 <kbd>⌘</kbd> + <kbd>Shift</kbd> + <kbd>K</kbd>）。第一次会请你设置口令，之后每次输入口令解锁。
            </li>
            <li>口令只以随机盐 + SHA-256 哈希存在本地，不保存明文。主人模式只保留在本次页面会话，刷新后回到访客。</li>
          </ul>
        </section>

        <section className="help-section">
          <h3>数据、备份与小夜灯</h3>
          <ul>
            <li>手记、胶囊、成长记录与设置都保存在这台设备的浏览器 IndexedDB 里，不会上传到任何服务器。清除站点数据会清空它们。</li>
            <li>主人菜单里可以导出或导入 JSON 备份。导入会整体替换当前房间内容，请先想好再确认。</li>
            <li>本地时间 00:30–05:00 打开房间，桌旁会多一张只给还没睡的人看的微光便签。</li>
          </ul>
        </section>

        <section className="help-section">
          <h3>给维护这间房的人</h3>
          <ul>
            <li>
              房间的三维模型放在 <code>public/models/dorm.glb</code>，缺失或加载失败时会自动换成一个完整可用的程序化白模。
            </li>
            <li>
              在网址后面加 <code>?debug=1</code>，右上角会出现一块轻量调试浮层：列出 GLB 的节点，以及六个交互物体的精确 / 模糊绑定状态。换成新模型后，可以用它核对节点命名。
            </li>
          </ul>
        </section>

        <div className="help-footer">
          <button type="button" className="btn btn--ghost btn--small" onClick={onClose}>
            <ArrowLeftIcon size={15} />
            回到房间
          </button>
        </div>
      </div>
    </aside>
  );
}

/* ------------------------------------------------------------------ */

export function RoomSidePanel({ panel, onClose, onOpenPanel }: RoomSidePanelProps) {
  switch (panel) {
    case 'notebook':
      return <NotebookPanel onClose={onClose} onOpenPanel={onOpenPanel} />;
    case 'bookshelf':
      return <BookshelfPanel onClose={onClose} onOpenPanel={onOpenPanel} />;
    case 'capsules':
      return <CapsulePanel onClose={onClose} />;
    case 'ownerGate':
    case 'ownerMenu':
      return <OwnerPanel onClose={onClose} onOpenPanel={onOpenPanel} />;
    case 'help':
      return <HelpPanel onClose={onClose} />;
    default:
      return null;
  }
}
