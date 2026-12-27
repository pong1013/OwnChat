import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { usePreferences } from './Preferences';

const defaults = {
  name: 'OwnChat', avatar: '', description: '', welcome: '', system_prompt: '',
  language: 'Match the visitor', tone: 'Friendly and helpful', show_sources: true,
  answer_mode: 'knowledge-only', site_language: null,
};
const accessDefaults = { access_mode: 'login', daily_user_limit: 10, daily_global_limit: 100 };

function Choices({ title, name, selected, onChange, options }) {
  return <fieldset className="registration-options"><legend>{title}</legend>
    {options.map(([value, label, description]) => <label className="registration-option" key={value}>
      <input type="radio" name={name} value={value} checked={selected === value}
        onChange={() => onChange(name, value)} />
      <span><strong>{label}</strong><small>{description}</small></span>
    </label>)}
  </fieldset>;
}

function Access({ settings, update }) {
  const { t } = usePreferences();
  return <>
    <Choices title={t('Who can ask questions?', '誰可以提問？')} name="access_mode"
      selected={settings.access_mode} onChange={update} options={[
        ['public', t('Public chat', '公開聊天'), t('Anyone can open preset answers and ask live questions within the daily limits.',
          '任何人都能查看預設答案，也能在每日額度內自由提問。')],
        ['limited', t('Limited public chat', '訪客限預設問答'), t('Visitors can open preset answers. Sign-in unlocks free-text questions.',
          '訪客只能查看預設答案，登入後才能自由提問。')],
        ['login', t('Login required', '必須登入'), t('Only signed-in visitors can use the AI, including preset answers.',
          '登入後才能使用 AI，包括查看預設答案。')],
      ]} />
    <h3>{t('Daily limits', '每日提問額度')}</h3>
    <p>{t('Only live questions count. Limits reset at midnight UTC and are independent of provider quotas. Zero blocks live questions.',
      '只計算即時提問，每天 UTC 午夜重設，與模型供應商的額度分開計算。設為 0 可停止即時提問。')}</p>
    {['daily_user_limit', 'daily_global_limit'].map(key =>
      <label key={key}>{key === 'daily_user_limit' ? t('Daily questions per visitor', '每位訪客每日上限')
        : t('Daily questions across all visitors', '全站每日上限')}
        <input type="number" required min={0} max={1000000} value={settings[key]}
          onChange={event => update(key, event.target.value === '' ? '' : Number(event.target.value))} />
      </label>)}
  </>;
}

function Personalization({ settings, update, setError, setReadingAvatar }) {
  const { t } = usePreferences();
  function avatarChange(event) {
    const file = event.target.files[0];
    if (!file) return;
    if (file.size > 256 * 1024 || !['image/png', 'image/jpeg', 'image/gif', 'image/webp'].includes(file.type)) {
      setError('image');
      return;
    }
    setReadingAvatar(true);
    const reader = new FileReader();
    reader.onload = () => update('avatar', reader.result);
    reader.onerror = () => setError('image');
    reader.onloadend = () => setReadingAvatar(false);
    reader.readAsDataURL(file);
  }
  const textInput = (key, label, maxLength) => (
    <label>{label}<input value={settings[key]} maxLength={maxLength} required={key === 'name'}
      onChange={event => update(key, event.target.value)} /></label>
  );
  const textArea = (key, label, maxLength) => (
    <label>{label}<textarea value={settings[key]} maxLength={maxLength} onChange={event => update(key, event.target.value)} /></label>
  );
  return <>
    <p>{t('Visitors see your name, introduction and welcome message when they open your chat.',
      '訪客進入聊天頁面時，會看到 AI 名稱、簡介和歡迎訊息。')}</p>
    {textInput('name', t('AI name', 'AI 名稱'), 80)}
    <label>{t('Avatar (PNG, JPEG, GIF or WebP, up to 256 KiB)', '頭像（PNG、JPEG、GIF 或 WebP，最大 256 KiB）')}
      <input type="file" accept="image/png,image/jpeg,image/gif,image/webp" onChange={avatarChange} />
    </label>
    {settings.avatar && <div className="avatar-controls">
      <img className="chat-avatar" src={settings.avatar} alt={t('AI avatar preview', 'AI 頭像預覽')} />
      <button className="ownchat-secondary" type="button" onClick={() => update('avatar', '')}>{t('Remove avatar', '移除頭像')}</button>
    </div>}
    {textArea('description', t('Introduction', '簡介'), 1000)}
    {textArea('welcome', t('Welcome message', '歡迎訊息'), 1000)}
    <label>{t('Site language', '網站預設語言')}
      <select value={settings.site_language || ''} onChange={event => update('site_language', event.target.value || null)}>
        <option value="">{t('Follow browser', '跟隨瀏覽器')}</option>
        <option value="en">English</option>
        <option value="zh-TW">繁體中文</option>
      </select>
    </label>
    <small>{t('Applies to the interface until a visitor selects a language. AI replies use the settings below.',
      '用於尚未選擇語言的訪客介面。AI 回答語言請在下方另行設定。')}</small>
    <h3>{t('Personality', 'AI 人格')}</h3>
    <p>{t('Describe the role and style you want, such as a tutor who explains with examples.',
      '描述希望 AI 扮演的角色和說話方式，例如善用例子說明的家教。')}</p>
    {textArea('system_prompt', t('AI instructions (system prompt)', 'AI 指示（系統提示詞）'), 4000)}
    {textInput('language', t('Answer language', '回答語言'), 100)}
    {textInput('tone', t('Answer tone', '回答語氣'), 100)}
    <label className="chat-checkbox"><input type="checkbox" checked={settings.show_sources}
      onChange={event => update('show_sources', event.target.checked)} />{t('Show source names with answers', '回答時顯示資料來源名稱')}</label>
    <Choices title={t('How should the AI answer?', '希望 AI 如何回答？')} name="answer_mode"
      selected={settings.answer_mode} onChange={update} options={[
        ['knowledge-only', t('Knowledge Base only', '僅限知識庫'), t('Answer from published sources and acknowledge missing information.',
          '根據已發布的資料回答，資訊不足時會告知訪客。')],
        ['mixed', t('Mixed answers', '混合回答'), t('The AI may use general knowledge to supplement your sources.',
          '允許 AI 用一般知識補充你的資料。')],
      ]} />
  </>;
}

export default function ChatSettings({ request, step }) {
  const { t, setSiteLanguage } = usePreferences();
  const [saved, setSaved] = useState(null);
  const [drafts, setDrafts] = useState({});
  const [feedback, setFeedback] = useState({});
  const [busy, setBusy] = useState(false);
  const [readingAvatar, setReadingAvatar] = useState(false);
  useEffect(() => {
    let active = true;
    request('/api/admin/chat-settings').then(data => {
      if (active) setSaved({ ...defaults, ...accessDefaults, ...data });
    }).catch(() => { if (active) setFeedback({ load: true }); });
    return () => { active = false; };
  }, [request]);
  if (!saved) return feedback.load
    ? <p role="alert">{t('Could not load settings. Reload to retry.', '無法載入設定，請重新整理頁面。')}</p>
    : <p role="status">{t('Loading AI settings…', '正在載入 AI 設定…')}</p>;
  const access = step === 'access';
  const settings = { ...saved, ...drafts[step] };
  const errors = {
    image: t('Choose a valid PNG, JPEG, GIF or WebP image up to 256 KiB.', '請選擇 256 KiB 以內的有效 PNG、JPEG、GIF 或 WebP 圖檔。'),
    save: t('Could not save. Check your fields and connection, then try again.', '無法儲存，請檢查欄位和網路連線後重試。'),
  };
  function update(key, value) {
    setDrafts(previous => ({ ...previous, [step]: { ...previous[step], [key]: value } }));
    setFeedback({});
  }
  async function save(event) {
    event.preventDefault();
    setBusy(true);
    setFeedback({});
    try {
      // The endpoint replaces the full record. Only overlay drafts from the submitted step.
      const result = await request('/api/admin/chat-settings', settings);
      setSaved(result);
      setDrafts(previous => ({ ...previous, [step]: {} }));
      setSiteLanguage(result.site_language ?? null);
      setFeedback({ step, saved: true });
    } catch {
      setFeedback({ step, error: 'save' });
    } finally {
      setBusy(false);
    }
  }
  return <section className="knowledge-settings optional-settings">
    <h2>{access ? t('Visitor access', '訪客提問權限') : t('Personalize your AI', 'AI 個人化')}</h2>
    <form onSubmit={save}>
      <fieldset disabled={busy || readingAvatar} className="chat-settings-fields">
        {access ? <Access settings={settings} update={update} />
          : <Personalization settings={settings} update={update} setReadingAvatar={setReadingAvatar}
            setError={error => setFeedback({ step, error })} />}
        <button type="submit">{busy ? t('Saving…', '儲存中…') : access ? t('Save access settings', '儲存提問權限') : t('Save AI settings', '儲存 AI 設定')}</button>
      </fieldset>
      {feedback.step === step && feedback.saved && <p role="status">
        {access ? t('Access settings saved.', '提問權限已儲存。') : t('AI settings saved.', 'AI 設定已儲存。')}
      </p>}
      {feedback.step === step && feedback.error && <p role="alert">{errors[feedback.error]}</p>}
    </form>
    {!access && <Link to="/chat">{t('Open your chat page', '開啟聊天頁面')}</Link>}
  </section>;
}
