import { usePreferences } from './Preferences';

// Mirror validate_config. Empty inputs omit the option so each provider chooses its default.
export default function ModelParameters({ kind, provider, parameters, busy, onChange }) {
  const { t } = usePreferences();
  const chat = kind === 'chat';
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
    <p>{t('Leave blank for provider defaults. Individual models may have lower limits.', '留空即使用供應商預設值，個別模型的上限可能較低。')}</p>
    {provider.parameters.map(key => {
      const { label, min, max, step, help } = fields[key];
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
          <input id={name} type="number" aria-describedby={name + '-help'} placeholder={defaults}
            min={min} max={max} step={step} value={value} onChange={change} disabled={busy} />
        </div>
      </div>;
    })}
    <button className="ownchat-secondary" type="button" disabled={busy} onClick={() => onChange({})}>
      {chat ? t('Restore chat defaults', '恢復聊天預設值') : t('Restore embedding defaults', '恢復向量化預設值')}
    </button>
  </details>;
}
