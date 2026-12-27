import { usePreferences } from './Preferences';

// Only narrow the server's validation bounds for verified provider/model pairs.
const modelLimits = {
  'google:gemini-embedding-001': { dimensions: { min: 128, max: 3072 } },
  'ollama:nomic-embed-text': { dimensions: { max: 768 } },
  'ollama:nomic-embed-text:latest': { dimensions: { max: 768 } },
  'groq:qwen/qwen3.8-27b': { max_tokens: { max: 16384 } },
  'google:gemini-3.5-flash-lite': { max_tokens: { max: 65536 } },
};

// Mirror validate_config. Empty inputs omit the option so each provider chooses its default.
export default function ModelParameters({ kind, provider, model, parameters, busy, onChange }) {
  const { t } = usePreferences();
  const chat = kind === 'chat';
  const limits = modelLimits[provider.id + ':' + model.trim()];
  const fields = {
    temperature: {
      label: t('Temperature', '溫度'), min: 0, max: ['anthropic', 'groq', 'mistralai'].includes(provider.id) ? 1 : 2,
      step: 'any', help: t('Lower for consistent answers, higher for more variety.', '越低越穩定，越高則回答越多變。'),
    },
    max_tokens: {
      label: t('Maximum output tokens', '回答長度上限（token）'), min: 1, max: 65536, step: 1,
      help: t('Cap each reply in tokens. Shorter replies can cost less.', '限制每次回答的 token 數，較短的回答可能更省費用。'),
    },
    timeout: {
      label: t('Timeout (seconds)', '等待時間（秒）'), min: 1, max: 120, step: 'any',
      help: t('How long to wait for the model to respond.', '等待模型回應的時間上限。'),
    },
    dimensions: {
      label: t('Embedding dimensions', '向量維度'), min: 1, max: 32768, step: 1,
      help: t('Numbers per vector. Use a size your model supports.', '每個向量包含的數字個數，請選擇模型支援的維度。'),
    },
  };
  const defaults = t('Default', '預設');
  return <details>
    <summary>{chat ? t('Advanced chat settings', '聊天進階設定') : t('Advanced embedding settings', '向量化進階設定')} · {t('Optional', '選填')}</summary>
    <p>{t('Leave blank for provider defaults.', '留空即使用供應商預設值。')}
      {!limits && t(' These are general limits. Check your model’s supported range.', ' 這裡顯示通用範圍，請確認模型實際支援的數值。')}</p>
    {provider.parameters.map(key => {
      const { label, min, max, step, help } = { ...fields[key], ...limits?.[key] };
      const value = parameters[key] ?? '';
      function change({ target }) {
        const next = target.type === 'range' && step === 'any' ? Number(target.value).toFixed(2) : target.value;
        onChange({ ...parameters, [key]: next });
      }
      const name = kind + '-' + key;
      return <div key={key} className="model-parameter">
        <label htmlFor={name}>{label}</label>
        <small id={name + '-help'}>{help} ({min}–{max})</small>
        <div>
          <input type="range" aria-label={label + t(' slider', '滑桿')} aria-describedby={name + '-help'}
            min={min} max={max} step={step} value={value === '' ? min : value} aria-valuetext={value === '' ? defaults : String(value)}
            onChange={change} disabled={busy} />
          <input id={name} type="number" onInvalid={event => { event.currentTarget.closest('details').open = true; }} aria-describedby={name + '-help'} placeholder={defaults}
            min={min} max={max} step={step} value={value} onChange={change} disabled={busy} />
        </div>
      </div>;
    })}
    <button className="ownchat-secondary" type="button" disabled={busy} onClick={() => onChange({})}>
      {chat ? t('Restore chat defaults', '恢復聊天預設值') : t('Restore embedding defaults', '恢復向量化預設值')}
    </button>
  </details>;
}
