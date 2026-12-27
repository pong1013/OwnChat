import { useEffect, useRef, useState } from 'react';
import { usePreferences } from './Preferences';
import { Link } from 'react-router-dom';

import './ChatPage.css';

function chatError(error, t) {
  if (/fetch|network|load failed/i.test(error)) return t('Could not connect. Reload the page and try again.', '無法連線，請重新整理頁面再試。');
  if (/already used/i.test(error)) return t(error, '這個版本的預設問題已使用過。');
  if (/sign in/i.test(error)) return t(error, '請先登入再提問。');
  if (/limit reached/i.test(error)) return t(error, '今日提問額度已用完，請在 UTC 午夜重設後再試。');
  if (/setup/i.test(error)) return t(error, '請先等待管理員完成設定。');
  if (/not found|no longer available/i.test(error)) return t(error, '找不到這個預設問題，請重新整理頁面。');
  return t(error, '無法取得回答，請稍後再試。');
}

export default function ChatPage({ request }) {
  const { t, setSiteLanguage } = usePreferences();
  const latest = useRef(null);
  const [status, setStatus] = useState(null);
  const [question, setQuestion] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [presetAnswers, setPresetAnswers] = useState([]);
  useEffect(() => {
    let active = true;
    request('/api/chat/status').then(data => { if (active) setStatus(data); })
      .catch(failure => { if (active) setError(failure.message); });
    return () => { active = false; };
  }, [request]);
  useEffect(() => {
    if (status) setSiteLanguage(status.site_language ?? null);
  }, [status, setSiteLanguage]);

  const turnCount = (status?.history?.length || 0) + presetAnswers.length;
  useEffect(() => {
    latest.current?.scrollIntoView?.({ block: 'nearest' });
  }, [turnCount]);

  async function refreshStatus() {
    try {
      const refreshed = await request('/api/chat/status');
      setStatus(refreshed);
      setPresetAnswers(previous => previous.filter(answer => refreshed.active_version == null || answer.active_version >= refreshed.active_version));
    } catch {
      // A status refresh is optional once the request outcome is known.
    }
  }
  async function ask(event) {
    event.preventDefault();
    const submitted = question.trim();
    if (!submitted || busy) return;
    setBusy(true);
    setError('');
    try {
      const result = await request('/api/chat/ask', { question: submitted });
      setStatus(previous => ({
        ...previous, remaining_user: result.remaining_user, remaining_global: result.remaining_global,
        can_ask: result.remaining_user > 0 && result.remaining_global > 0,
        history: [...(previous.history || []), { question: submitted, answer: result.answer, sources: result.sources || [] }],
      }));
      setQuestion('');
    } catch (failure) {
      setError(failure.message);
      await refreshStatus();
    } finally {
      setBusy(false);
    }
  }
  async function openPreset(preset) {
    if (busy || preset.consumed) return;
    setBusy(true);
    setError('');
    try {
      const result = await request('/api/chat/presets/' + preset.id, {});
      const versionChanged = status.active_version != null && result.active_version !== status.active_version;
      setPresetAnswers(previous => [
        ...previous.filter(answer => answer.active_version === result.active_version && answer.id !== preset.id),
        { ...result, id: preset.id, liveBefore: status.history?.length || 0 },
      ]);
      setStatus(previous => ({
        ...previous,
        remaining_user: result.remaining_user ?? previous.remaining_user,
        remaining_global: result.remaining_global ?? previous.remaining_global,
        can_ask: previous.can_ask && result.remaining_user !== 0 && result.remaining_global !== 0,
      }));
      const renewed = (status.authenticated || status.access_mode === 'public') &&
        (status.remaining_user === 0 || status.remaining_global === 0) &&
        result.remaining_user > 0 && result.remaining_global > 0;
      if (versionChanged || renewed) await refreshStatus();
    } catch (failure) {
      setError(failure.message);
      await refreshStatus();
    } finally {
      setBusy(false);
    }
  }
  if (!status) return <section className="ownchat-panel">
    {error ? <p role="alert">{chatError(error, t)}</p> : <p role="status">{t('Connecting to OwnChat…', '正在連線至 OwnChat…')}</p>}
  </section>;

  const needsLogin = !status.authenticated && status.access_mode !== 'public';
  const showPresets = (status.authenticated || status.access_mode !== 'login') && !!status.presets?.length;
  // Presets aren't in server history. Keep each answer where the visitor opened it.
  const turns = [...(status.history || [])];
  presetAnswers.forEach((answer, index) => turns.splice(answer.liveBefore + index, 0, answer));
  const started = turns.length > 0;
  return <section className={'ownchat-panel ownchat-chat-panel' + (started ? ' chat-started' : '')}>
    <header className="chat-heading">
      {status.avatar ? <img src={status.avatar} alt="" className="chat-avatar" />
        : <svg className="chat-avatar" viewBox="0 0 64 64" aria-hidden="true">
          <path fill="white" d="M29 9Q32 29 50 32Q32 35 29 55Q26 35 8 32Q26 29 29 9M48 8Q49 16 57 17Q49 18 48 26Q47 18 39 17Q47 16 48 8"/>
        </svg>}
      <h1>{status.name}</h1>
      {!started && status.description && <p>{status.description}</p>}
    </header>
    {!status.ready ? <p role="status">{t('The administrator needs to complete setup before visitors can chat.', '請等待管理員完成設定後再開始聊天。')}</p>
      : <>
        {!started && status.welcome && <p className="chat-welcome">{status.welcome}</p>}
        <div className="chat-conversation" aria-live="polite">
          {turns.map((turn, index) => <article key={index} className="chat-turn" ref={index === turns.length - 1 ? latest : null}>
            <p className="chat-question">{turn.question}</p>
            <div className="chat-answer"><p>{turn.answer}</p>
              {!!turn.sources?.length && <div className="chat-sources"><small>{t('Sources', '資料來源')}</small>
                <ul>{turn.sources.map((source, i) => <li key={i}>{source}</li>)}</ul>
              </div>}
            </div>
          </article>)}
        </div>
        {showPresets && <div className="chat-presets">
          <h2>{t('Preset questions', '預設問題')}</h2>
          <p>{t('Each saved answer opens once per version and uses no daily questions.', '每個版本每題可查看一次，不扣每日提問額度。')}</p>
          <div className="preset-buttons">
            {status.presets.map(preset => {
              const consumed = preset.consumed || presetAnswers.some(answer => answer.id === preset.id);
              return <button key={preset.id} type="button" disabled={busy || consumed}
                onClick={() => openPreset(preset)}>{preset.question}{consumed && t(' (used)', '（已使用）')}</button>;
            })}
          </div>
        </div>}
        {needsLogin ? <p className="chat-login" role="status">{status.access_mode === 'limited'
          ? t('Sign in to ask your own questions.', '登入後即可自由提問。')
          : t('This AI requires you to sign in before asking questions.', '請先登入再提問。')}
          {' '}<Link to="/login">{t('Sign in', '登入')}</Link>
          {status.signup_mode !== 'closed' && <> {t('or', '或')} <Link to="/register">{t('create an account', '建立帳號')}</Link></>}
        </p> : <>
          {status.can_ask ? <form className="chat-compose" onSubmit={ask}>
            <textarea aria-label={t('Your question', '你的問題')} placeholder={t('Your question', '你的問題')}
              rows="1" value={question} required maxLength={4000} disabled={busy} onChange={event => setQuestion(event.target.value)} />
            <button type="submit" disabled={busy || !question.trim()}>{busy ? t('Thinking…', '思考中…') : t('Ask', '提問')}</button>
          </form> : <p role="status">{t('Daily question limit reached. Try again tomorrow (UTC).', '今日提問額度已用完，請在 UTC 午夜重設後再試。')}</p>}
          <div className="chat-remaining" aria-live="polite">
            <small>{t(status.remaining_user + ' personal questions remaining', '個人剩餘 ' + status.remaining_user + ' 題')}</small>
            <small>{t(status.remaining_global + ' questions remaining for all visitors today (UTC)', '全站剩餘 ' + status.remaining_global + ' 題（UTC 午夜重設）')}</small>
          </div>
        </>}
      </>}
    {error && <p role="alert">{chatError(error, t)}</p>}
    <footer className="chat-footer">
      {!status.authenticated && !needsLogin && <Link to="/login">{t('Sign in', '登入')}</Link>}
      <Link to="/admin">{t('Administrator access', '管理員入口')}</Link>
    </footer>
  </section>;
}
