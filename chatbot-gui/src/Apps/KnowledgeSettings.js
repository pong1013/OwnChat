import { useEffect, useState } from 'react';
import { usePreferences } from './Preferences';
import PresetSettings from './PresetSettings';

const root = '/api/admin/knowledge';
function setupStage(stage, t) {
  const stages = {
    idle: t('Waiting to start', '等待開始'), connection: t('Checking model connections', '檢查模型連線'),
    parsing: t('Reading and splitting sources', '讀取並分割資料'), embedding: t('Creating embeddings', '建立向量'),
    indexing: t('Building the searchable index', '建立搜尋索引'), test: t('Testing an AI response', '測試 AI 回答'),
    presets: t('Generating preset answers', '產生預設答案'), publishing: t('Publishing the knowledge base', '發布知識庫'),
    ready: t('Setup complete', '設定完成'),
  };
  return stages[stage] || t('Preparing setup', '準備設定');
}

function explain(error, t) {
  if (/Save both/.test(error)) return t(error, '請先儲存聊天模型和向量化模型。');
  if (/too large|10 MiB|too much|full/.test(error)) return t(error, '資料量過大，請減少來源數量或縮小檔案。');
  if (/webpage|URL|HTML/.test(error)) return t(error, '請確認網址能公開存取，並提供可讀取的 HTML 網頁。');
  if (/file|document|PDF|text/.test(error)) return t(error, '請使用支援的文件格式，確認內容可讀且未加密。');
  if (/embedding|vector|dimension/i.test(error)) return t(error, '請檢查向量化模型、金鑰、額度與向量維度，再重試。');
  if (/already running/.test(error)) return t(error, '設定正在執行中，請稍後再試。');
  return t(error, '操作失敗。請檢查連線、來源和模型設定後重試。');
}

async function call(path, method = 'GET', body) {
  const options = { method, cache: 'no-store' };
  if (body instanceof FormData) options.body = body;
  else if (body !== undefined) {
    options.headers = { 'Content-Type': 'application/json' };
    options.body = JSON.stringify(body);
  }
  const result = await fetch(root + path, options);
  const data = await result.json();
  if (!result.ok) throw new Error(typeof data.detail === 'string' ? data.detail : 'The request failed. Please retry.');
  return data;
}

export default function KnowledgeSettings({ step, onProgress } = {}) {
  const { t } = usePreferences();
  const [sources, setSources] = useState(null);
  const [setup, setSetup] = useState(null);
  const [file, setFile] = useState(null);
  const [fileInputKey, setFileInputKey] = useState(0);
  const [url, setUrl] = useState('');
  const [replacement, setReplacement] = useState(null);
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [pollError, setPollError] = useState('');
  const [presetPending, setPresetPending] = useState({ dirty: false, busy: false });

  async function refresh() {
    const data = await call('');
    setSources(data.sources || []);
    setSetup(data.setup || null);
    setPollError('');
  }

  useEffect(() => {
    refresh().catch(failure => setError(failure.message));
  }, []);

  useEffect(() => {
    if (sources || error) onProgress?.({ sources: Boolean(sources?.length), setup });
  }, [sources, setup, error, onProgress]);

  const running = setup?.status === 'running';
  useEffect(() => {
    if (!running) return;
    let current = true;
    let timer;
    async function poll() {
      try {
        const state = await call('/setup');
        if (current) {
          setSetup(state);
          setPollError('');
          if (state.status === 'running') timer = setTimeout(poll, 750);
        }
      } catch (failure) {
        if (current) {
          setPollError(failure.message);
          timer = setTimeout(poll, 1500);
        }
      }
    }
    timer = setTimeout(poll, 750);
    return () => { current = false; clearTimeout(timer); };
  }, [running]);

  async function perform(action) {
    setError('');
    setBusy(true);
    try {
      await action();
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  function resetEditor() {
    setReplacement(null);
    setFile(null);
    setFileInputKey(previous => previous + 1);
    setUrl('');
  }

  function replace(source) {
    resetEditor();
    setReplacement(source);
    if (source.kind === 'url') setUrl(source.name);
  }

  async function submitFile(event) {
    event.preventDefault();
    if (!file) return;
    const form = new FormData();
    form.append('file', file);
    await perform(async () => {
      await call(replacement ? '/files/' + replacement.id : '/files', replacement ? 'PUT' : 'POST', form);
      resetEditor();
      await refresh();
    });
  }

  async function submitUrl(event) {
    event.preventDefault();
    await perform(async () => {
      await call(replacement ? '/urls/' + replacement.id : '/urls', replacement ? 'PUT' : 'POST', { url });
      resetEditor();
      await refresh();
    });
  }

  function remove(source) {
    perform(async () => {
      await call('/sources/' + source.id, 'DELETE');
      if (replacement?.id === source.id) resetEditor();
      await refresh();
    });
  }

  function startSetup() {
    perform(async () => {
      setSetup(await call('/setup', 'POST'));
      setPollError('');
      setAnswer(null);
    });
  }

  function testAnswer(event) {
    event.preventDefault();
    setAnswer(null);
    perform(async () => setAnswer(await call('/test', 'POST', { question })));
  }

  if (!sources) return error ? <div>
    <p role="alert">{explain(error, t)}</p>
    <button disabled={busy} onClick={() => perform(refresh)}>{t('Reload sources', '重新載入資料來源')}</button>
  </div> : <p role="status">{t('Loading the Knowledge Base…', '正在載入知識庫…')}</p>;
  return <section className="knowledge-settings">
    {error && <p role="alert">{explain(error, t)}</p>}
    <div hidden={step && step !== 'knowledge'}>
      <h2>{t('Knowledge Base', '建立知識庫')}</h2>
      <p>{t('Add documents or public webpages. Your changes stay in the draft until setup succeeds.',
        '加入文件或公開網頁。變更會保留在草稿中，直到設定成功才會發布。')}</p>
      {replacement && <div className="knowledge-replacement">
        <strong>{t('Replacing ', '正在替換 ')}{replacement.name}</strong>
        <button className="ownchat-secondary" onClick={resetEditor} disabled={busy}>{t('Cancel replacement', '取消替換')}</button>
      </div>}
      <div className="knowledge-source-options">
        <form onSubmit={submitFile}>
          <h3>{t('Document', '上傳文件')}</h3>
          <p>{t('PDF, Word (DOCX), Markdown, TXT or CSV. Maximum 10 MiB per file.',
            '支援 PDF、Word (DOCX)、Markdown、TXT 或 CSV。每個檔案上限 10 MiB。')}</p>
          <label>{t('Knowledge file', '選擇文件')}
            <input key={fileInputKey} type="file" accept=".pdf,.docx,.md,.markdown,.txt,.csv"
              onChange={event => setFile(event.target.files[0] || null)} disabled={busy || running} />
          </label>
          <button type="submit" disabled={busy || running || !file}>
            {replacement ? t('Replace with file', '替換為文件') : t('Add file', '加入文件')}
          </button>
        </form>
        <form onSubmit={submitUrl}>
          <h3>{t('Public webpage', '公開網頁')}</h3>
          <p>{t('Enter a public HTML webpage URL. OwnChat reads its text when setup runs.',
            '輸入公開 HTML 網頁的網址。OwnChat 會在啟用時讀取網頁文字。')}</p>
          <label>{t('Webpage URL', '網頁網址')}
            <input type="url" required value={url} onChange={event => setUrl(event.target.value)}
              placeholder="https://example.com/about" disabled={busy || running} />
          </label>
          <button type="submit" disabled={busy || running || !url}>
            {replacement ? t('Replace with URL', '替換為網頁') : t('Add webpage', '加入網頁')}
          </button>
        </form>
      </div>
      <h3>{t('Draft sources', '草稿來源')} ({sources.length})</h3>
      {sources.length ? <ul className="knowledge-source-list">
        {sources.map(source => <li key={source.id}>
          <div><strong>{source.name}</strong><small>{source.kind === 'url' ? t('Public webpage', '公開網頁') : t('Document', '文件')}</small></div>
          <div className="knowledge-source-actions">
            <button className="ownchat-secondary" disabled={busy || running} aria-label={t('Replace ', '替換 ') + source.name}
              onClick={() => replace(source)}>{t('Replace', '替換')}</button>
            <button className="ownchat-secondary" disabled={busy || running} aria-label={t('Delete ', '刪除 ') + source.name}
              onClick={() => remove(source)}>{t('Delete', '刪除')}</button>
          </div>
        </li>)}
      </ul> : <p>{t('No sources added yet.', '尚未加入任何來源。')}</p>}
    </div>
    <div hidden={step && step !== 'presets'}>
      <PresetSettings activeVersion={setup?.active_version} running={running} onPending={setPresetPending} />
    </div>
    <div className="knowledge-setup" hidden={step && step !== 'activate'}>
      <h2>{t('Activate AI', '啟用 AI')}</h2>
      <p>{t('Save both models and add at least one source. Setup tests your AI and regenerates preset answers using your saved settings. This uses model quota.',
        '請先儲存兩個模型並加入至少一個來源。啟用時會測試 AI，並依已儲存的設定重新產生預設答案，這會消耗模型額度。')}</p>
      {presetPending.busy && <p role="status">{t('Saving preset changes…', '正在儲存預設問答…')}</p>}
      {presetPending.dirty && <p>{t('Only saved preset questions will be published.', '只會發布已儲存的預設問題。')}</p>}
      <p>{setup?.active_version != null
        ? t('Active version ' + setup.active_version + ' is available.', '目前使用版本 ' + setup.active_version + '。')
        : t('No active Knowledge Base yet.', '尚未發布知識庫。')}</p>
      {setup && <>
        <label>{t('Setup progress', '設定進度')}
          <progress max={100} value={setup.progress} />
        </label>
        <p role="status">{setupStage(setup.stage, t)} · {setup.progress}%</p>
        {pollError && <p role="alert">{t('Connection lost. Retrying…', '連線中斷，正在重試…')}</p>}
        {setup.error && <p role="alert">{explain(setup.error, t)}</p>}
        {setup.status === 'failed' && setup.active_version != null && <p>{t('Your previous active version remains available.', '先前發布的版本仍可使用。')}</p>}
      </>}
      <button onClick={startSetup} disabled={busy || running || presetPending.busy || !sources.length}>
        {running ? t('Setup running…', '設定中…') : setup?.status === 'failed' ? t('Retry setup', '重試設定')
          : setup?.active_version != null ? t('Update Knowledge Base', '更新知識庫') : t('Start setup', '開始設定')}
      </button>
      {setup?.active_version != null && <>
        <a className="knowledge-chat" href="/chat">{t('Go to chat', '前往聊天')}</a>
        <form onSubmit={testAnswer}>
          <label>{t('Test question', '測試問題')}
            <input value={question} required maxLength={4000} disabled={busy} onChange={event => {
              setQuestion(event.target.value);
              setAnswer(null);
            }} />
          </label>
          <button type="submit" className="ownchat-secondary" disabled={busy || !question.trim()}>
            {t('Test active Knowledge Base', '測試已發布的知識庫')}
          </button>
          {answer && <div className="knowledge-answer">
            <strong>{t('Answer · version ', '回答 · 版本 ')}{answer.active_version}</strong>
            <p>{answer.answer}</p>
            {!!answer.sources?.length && <small>{t('Sources · ', '來源 · ')}{answer.sources.join(', ')}</small>}
          </div>}
        </form>
      </>}
    </div>
  </section>;
}
