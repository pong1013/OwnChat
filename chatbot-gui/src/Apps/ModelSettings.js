import { usePreferences } from './Preferences';
import ModelGuide from './ModelGuide';
import ModelParameters from './ModelParameters';
import { useEffect, useState } from 'react';

const emptyModel = { provider: '', model: '', base_url: '', api_key: '', parameters: {} };
const kinds = ['chat', 'embedding'];

function draft(config) {
  return { ...emptyModel, ...config, api_key: '', clear_key: false };
}

function ModelForm({ kind, providers, value, saved, onChange, onSave, request, busy, setBusy }) {
  const [message, setMessage] = useState('');
  const [error, setError] = useState(false);
  const { t } = usePreferences();
  const chat = kind === 'chat';
  const title = chat ? t('Chat model', '聊天模型') : t('Embedding model', '向量化模型');
  const messages = {
    testing: t('Testing connection…', '正在測試連線…'),
    saving: t('Saving model settings…', '正在儲存模型設定…'),
    success: t(title + ' connection successful.', title + '連線成功。'),
    saved: t(title + ' saved.', title + '已儲存。'),
    local: t('Connection failed. Start Ollama, pull the model and check that OwnChat can reach the server URL.',
      '連線失敗。請啟動 Ollama、下載模型，並確認 OwnChat 能連上伺服器網址。'),
    failed: t('Connection failed. Check the API key, model ID and server URL. Check your quota before retrying.',
      '連線失敗。請檢查 API 金鑰、模型 ID 和伺服器網址，確認額度足夠後重試。'),
    invalid: t('Could not save. Check the model ID, API key and URL, then try again.',
      '無法儲存。請確認模型 ID、API 金鑰和網址後重試。'),
    url: t('Use an HTTP or HTTPS URL without credentials, query or fragment.',
      '請使用 HTTP 或 HTTPS 網址，不要包含帳密、查詢參數或片段。'),
    key: t('Check the API key for spaces or missing characters.', '請確認 API 金鑰完整且不含空格。'),
    parameters: t('Unsupported setting. Restore the advanced defaults and try again.', '設定值不受支援。請恢復進階預設值後重試。'),
  };
  const provider = providers.find(item => item.id === value.provider);
  const hasStoredKey = Boolean(saved?.api_key_set && saved.provider === value.provider &&
    (saved.base_url || '') === (value.base_url || ''));
  const savedKey = hasStoredKey && !value.clear_key;

  function update(fields) {
    onChange({ ...value, ...fields });
    setMessage('');
  }

  function selectProvider(id) {
    const selected = providers.find(item => item.id === id);
    update({ ...emptyModel, provider: id, base_url: selected?.default_url || '', clear_key: false });
  }

  function modelPayload() {
    const payload = {
      kind, provider: value.provider, model: value.model, base_url: value.base_url || null,
      parameters: Object.fromEntries(Object.entries(value.parameters).filter(([, input]) => input !== '')
        .map(([key, input]) => [key, Number(input)])),
    };
    if (value.api_key || value.clear_key) payload.api_key = value.api_key;
    return payload;
  }

  async function submit(test) {
    setBusy(true);
    setMessage(test ? 'testing' : 'saving');
    setError(false);
    try {
      const result = await request(test ? '/api/admin/models/test' : '/api/admin/models', modelPayload());
      if (!test) onSave(result);
      setMessage(test ? 'success' : 'saved');
    } catch (failure) {
      const reason = failure.message || '';
      if (/base URL/.test(reason)) setMessage('url');
      else if (/API key/.test(reason)) setMessage('key');
      else if (/parameter|whole numbers/.test(reason)) setMessage('parameters');
      else if (!test) setMessage('invalid');
      else setMessage(value.provider === 'ollama' ? 'local' : 'failed');
      setError(true);
    } finally {
      setBusy(false);
    }
  }

  // A user can keep an existing credential only for its saved provider and endpoint.
  return <form className="model-form" onSubmit={event => { event.preventDefault(); if (event.currentTarget.reportValidity()) submit(false); }}>
    <header>
      <h3>{title}</h3>
      <p>{chat ? t('Writes the answer visitors see.', '撰寫訪客看到的回答。')
        : t('Finds relevant passages in your documents by meaning.', '根據問題的意思，從文件中找出相關段落。')}</p>
    </header>
    <label>{title}{t(' provider', '供應商')}
      <select required value={value.provider} onChange={event => selectProvider(event.target.value)} disabled={busy}>
        <option value="">{t('Select a provider', '請選擇供應商')}</option>
        {providers.map(item => <option key={item.id} value={item.id}>{t(item.label, {
          ollama: 'Ollama（本機）', custom: '相容 OpenAI 的 API', cohere: 'Cohere（選用）', mistralai: 'Mistral AI（選用）',
        }[item.id] || item.label)}</option>)}
      </select>
    </label>
    <label>{title} ID
      <input required value={value.model} disabled={busy} onChange={event => update({ model: event.target.value })} />
    </label>
    <label>{title}{t(' base URL', '伺服器網址')}{!provider?.url_required && t(' (optional)', '（選填）')}
      <input type="url" required={Boolean(provider?.url_required)} value={value.base_url || ''} disabled={busy}
        placeholder={t('Provider default', '供應商預設值')} onChange={event => update({ base_url: event.target.value, api_key: '', clear_key: false })} />
    </label>
    <label>{title}{t(' API key', ' API 金鑰')}{provider && !provider.key_required && t(' (optional)', '（選填）')}
      <input type="password" autoComplete="off" required={Boolean(provider?.key_required && !savedKey)}
        disabled={busy} value={value.api_key} placeholder={savedKey ? t('Saved — leave blank to keep', '已儲存，留空可保留原金鑰') : t('Enter API key', '請輸入 API 金鑰')}
        onChange={event => update({ api_key: event.target.value, clear_key: false })} />
    </label>
    {hasStoredKey && !provider?.key_required && <label className="model-clear-key">
      <input type="checkbox" disabled={busy} checked={value.clear_key} onChange={event => update({ clear_key: event.target.checked, api_key: '' })} />
      {t('Remove saved API key', '移除已儲存的 API 金鑰')}
    </label>}
    {!!provider?.parameters?.length && <ModelParameters kind={kind} provider={provider} model={value.model} busy={busy}
      parameters={value.parameters} onChange={parameters => update({ parameters })} />}
    {message && <p role={error ? 'alert' : 'status'}>{messages[message]}</p>}
    <div className="model-actions">
      <button className="ownchat-secondary" type="button" disabled={busy} onClick={event => { if (event.currentTarget.form.reportValidity()) submit(true); }}>{t('Test ' + kind + ' model', '測試' + title)}</button>
      <button type="submit" disabled={busy}>{t('Save ' + kind + ' model', '儲存' + title)}</button>
    </div>
  </form>;
}

export default function ModelSettings({ request, onReady }) {
  const { t } = usePreferences();
  const cards = {
    google: ['Google Gemini', t('One key for both models. Free tier for eligible projects.', '一組金鑰設定兩個模型。符合資格的專案可用免費額度。')],
    groq: ['Groq', t('Fast cloud chat. Choose embedding separately.', '快速雲端對話，請另選向量化模型。')],
    openrouter: ['OpenRouter', t('Routes chat to free models. Choose embedding separately.', '自動分配免費聊天模型，請另選向量化模型。')],
    ollama: ['Ollama', t('Run both models locally without a cloud key.', '兩個模型都在本機執行，不需雲端金鑰。')],
    custom: ['OpenAI 相容服務', t('Bring your own server URL and model IDs.', '自行填入伺服器網址與模型 ID。')],
  };
  const [settings, setSettings] = useState(null);
  const [drafts, setDrafts] = useState({ chat: draft(null), embedding: draft(null) });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState({ chat: false, embedding: false });
  const [templateVersions, setTemplateVersions] = useState({ chat: 0, embedding: 0 });
  useEffect(() => {
    let active = true;
    request('/api/admin/models').then(data => {
      if (!active) return;
      if (!data.providers) throw new Error('Model configuration is unavailable.');
      setSettings(data);
      setDrafts({ chat: draft(data.chat), embedding: draft(data.embedding) });
    }).catch(() => { if (active) setError(true); });
    return () => { active = false; };
  }, [request]);

  useEffect(() => {
    if (settings || error) onReady?.(Boolean(settings?.chat && settings?.embedding));
  }, [settings, error, onReady]);

  function applyTemplate(template) {
    setDrafts(previous => ({
      ...previous,
      ...Object.fromEntries(kinds.filter(kind => template[kind]).map(kind => {
        const config = template[kind];
        const provider = settings.providers[kind].find(item => item.id === config.provider);
        return [kind, draft({ ...config, base_url: config.base_url || provider?.default_url || '' })];
      })),
    }));
    setTemplateVersions(previous => ({
      ...previous,
      ...Object.fromEntries(kinds.filter(kind => template[kind]).map(kind => [kind, previous[kind] + 1])),
    }));
  }

  function save(kind, updated) {
    setSettings(previous => ({ ...previous, [kind]: updated[kind] }));
    setDrafts(previous => ({ ...previous, [kind]: draft(updated[kind]) }));
  }

  return <section className="model-settings">
    <h2>{t('AI model configuration', 'AI 模型設定')}</h2>
    <p>{t('Test and save both models. Tests use provider quota. Keys stay on your server after saving.',
      '請分別測試並儲存兩個模型。測試會使用供應商額度，儲存後金鑰只保留在伺服器。')}</p>
    {!settings ? <p role={error ? 'alert' : 'status'}>{error
      ? t('Could not load models. Check your connection and reload.', '無法取得模型設定，請檢查連線後重新整理。')
      : t('Loading AI model options…', '正在載入模型選項…')}</p> : <>
      <h3>{t('Recommended configurations', '推薦配置')}</h3>
      <div className="model-templates">
        {settings.templates.map(template => {
          const [label, description] = cards[template.chat?.provider] || [template.label, template.description];
          const selected = kinds.every(kind => !template[kind] || (template[kind].provider === drafts[kind].provider &&
            template[kind].model === drafts[kind].model));
          return <button className="model-template" type="button" key={template.id} aria-pressed={selected}
            disabled={busy.chat || busy.embedding} onClick={() => applyTemplate(template)}>
            <strong>{t(template.label, label)}</strong><small>{description}</small>
          </button>;
        })}
      </div>
      <ModelGuide drafts={drafts} />
      <div className="model-configurations">{kinds.map(kind => <ModelForm key={`${kind}-${templateVersions[kind]}`} kind={kind} providers={settings.providers[kind]}
        request={request} value={drafts[kind]} saved={settings[kind]} busy={busy[kind]}
        setBusy={value => setBusy(previous => ({ ...previous, [kind]: value }))}
        onChange={value => setDrafts(previous => ({ ...previous, [kind]: value }))}
        onSave={updated => save(kind, updated)} />)}</div>
    </>}
  </section>;
}
