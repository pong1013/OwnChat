import { useEffect, useState } from 'react';
import { usePreferences } from './Preferences';

const endpoint = '/api/admin/presets';

async function call(path = '', payload) {
  const options = payload === undefined ? { cache: 'no-store' } : {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
  };
  const result = await fetch(endpoint + path, options);
  const data = await result.json();
  if (!result.ok) throw new Error(typeof data.detail === 'string' ? data.detail : 'Preset request failed.');
  return data;
}

export default function PresetSettings({ activeVersion, running, onPending }) {
  const { t } = usePreferences();
  const [draft, setDraft] = useState(null);
  const [published, setPublished] = useState([]);
  const [version, setVersion] = useState(null);
  const [editedAnswers, setEditedAnswers] = useState({});
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    call().then(data => {
      if (!active) return;
      setDraft(previous => previous ?? data.draft ?? []);
      setPublished(data.published || []);
      setVersion(data.active_version);
      setEditedAnswers({});
    }).catch(failure => { if (active) setError(failure.message); });
    return () => { active = false; };
  }, [activeVersion]);

  useEffect(() => {
    onPending({ dirty, busy });
  }, [dirty, busy, onPending]);

  function changeDraft(updated) {
    setDraft(updated);
    setDirty(true);
    setMessage('');
    setError('');
  }

  async function perform(action) {
    setBusy(true);
    setMessage('');
    setError('');
    try {
      await action();
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  function saveDraft(event) {
    event.preventDefault();
    perform(async () => {
      const data = await call('', { questions: draft });
      setDraft(data.draft);
      setPublished(data.published);
      setVersion(data.active_version);
      setDirty(false);
      setMessage('draft');
    });
  }

  function saveAnswer(item) {
    perform(async () => {
      const data = await call('/' + item.id + '/answer', {
        active_version: version, answer: editedAnswers[item.id] ?? item.answer,
      });
      setPublished(data.published);
      setVersion(data.active_version);
      setEditedAnswers(previous => {
        const updated = { ...previous };
        delete updated[item.id];
        return updated;
      });
      setMessage('answer');
    });
  }

  return <section className="preset-settings">
    <h2>{t('Preset questions and answers', '預設問答')}</h2>
    <p>{t('Activation generates one answer per saved question using your knowledge and AI settings. Each visitor can open each cached answer once per version without spending live-question quota.',
      '啟用 AI 時，系統會根據知識庫與 AI 設定為每道已儲存的問題產生答案並快取。每位訪客每個版本限看每題一次，不會使用即時提問額度。')}</p>
    {error && <p role="alert">{t(error, /version/i.test(error) ? '已發布版本已變更，請重新整理後再試。' : '無法處理預設問答，請檢查問題、答案和網路連線後重試。')}</p>}
    {!draft ? !error && <p role="status">{t('Loading preset questions…', '正在載入預設問答…')}</p> : <>
      <form onSubmit={saveDraft}>
        <fieldset disabled={running || busy}>
          <legend>{t('Draft questions', '問題草稿')}</legend>
          <p>{t('Save up to 20 questions. Run activation again to publish changes.', '最多可儲存 20 題。再次啟用 AI 後，變更才會公開。')}</p>
          {draft.map((item, index) => <div className="preset-editor" key={item.id ?? 'new-' + index}>
            <label>{t('Preset question ', '預設問題 ')}{index + 1}
              <input value={item.question} required maxLength={4000}
                onChange={event => changeDraft(draft.map((row, i) =>
                  i === index ? { ...row, question: event.target.value } : row))} />
            </label>
            <button type="button" className="ownchat-secondary" aria-label={t('Remove preset question ', '移除預設問題 ') + (index + 1)}
              onClick={() => changeDraft(draft.filter((_, i) => i !== index))}>{t('Remove', '移除')}</button>
          </div>)}
          <div className="preset-buttons">
            <button type="button" className="ownchat-secondary" disabled={draft.length >= 20}
              onClick={() => changeDraft([...draft, { question: '' }])}>{t('Add question', '新增問題')}</button>
            <button type="submit" disabled={!dirty}>{t('Save preset questions', '儲存預設問題')}</button>
          </div>
        </fieldset>
      </form>
      <h4>{t('Published answers', '已發布的答案')}</h4>
      {published.length ? <>
        <p>{t('Version ' + version + '. Saving an edit immediately replaces the answer and clears its source list. The next successful activation regenerates all answers.',
          '版本 ' + version + '。儲存後會立即更新答案並移除原始來源。下次成功啟用 AI 時會重新產生所有答案。')}</p>
        {published.map(item => <form key={item.id} onSubmit={event => { event.preventDefault(); saveAnswer(item); }}>
          <label>{t('Answer for ', '答案 · ')}{item.question}
            <textarea value={editedAnswers[item.id] ?? item.answer} required maxLength={16000}
              disabled={running || busy}
              onChange={event => setEditedAnswers(previous => ({ ...previous, [item.id]: event.target.value }))} />
          </label>
          {!!item.sources?.length && <small>{t('Sources · ', '來源 · ')}{item.sources.join(', ')}</small>}
          <button type="submit" disabled={running || busy || !(editedAnswers[item.id] ?? '').trim()}
            className="ownchat-secondary">{t('Save answer for ', '儲存答案 · ')}{item.question}</button>
        </form>)}
      </> : <p>{t('Setup will generate and publish the saved questions and their answers here.', '啟用 AI 後，這裡會顯示已發布的問題及答案。')}</p>}
    </>}
    {message && <p role="status">{message === 'draft'
      ? t('Preset questions saved. Run setup to publish the draft.', '已儲存預設問題。請啟用 AI 以發布草稿。')
      : t('Published answer updated.', '已更新公開答案。')}</p>}
  </section>;
}
