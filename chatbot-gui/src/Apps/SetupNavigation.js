import './SetupNavigation.css';
import { useEffect, useState } from 'react';
import { usePreferences } from './Preferences';

export default function SetupNavigation({ step = 'admin', onSelect, models, sources, activated }) {
  const { t } = usePreferences();
  const steps = [
    ['admin', t('Administrator', '建立管理員'), Boolean(onSelect)],
    ['models', t('AI models', '設定 AI 模型'), models],
    ['knowledge', t('Knowledge Base', '建立知識庫'), sources],
    ['activate', t('Activate AI', '啟用 AI'), activated],
    ['personalize', t('Personalization', 'AI 個人化')],
    ['presets', t('Preset questions', '預設問答')],
    ['access', t('Access & registration', '訪客及註冊權限')],
  ];
  const count = steps.filter(([, , done]) => done).length;
  const [expanded, setExpanded] = useState(() => !window.matchMedia?.('(max-width: 780px)').matches);
  useEffect(() => {
    if (activated) setExpanded(false);
  }, [activated]);

  function choose(id) {
    onSelect(id);
    if (window.matchMedia?.('(max-width: 780px)').matches) setExpanded(false);
  }

  return <nav className="setup-nav" aria-label={t('Setup steps', '設定步驟')}>
    <button type="button" className="setup-toggle" aria-expanded={expanded} aria-controls="step-links" onClick={() => setExpanded(!expanded)}>
      <strong>{t('Setup progress', '設定進度')} · {count}/4</strong>
      <span aria-hidden="true">{expanded ? '−' : '+'}</span>
    </button>
    <div className="step-meter" aria-hidden="true"><div style={{ width: count * 25 + '%' }} /></div>
    <div id="step-links" hidden={!expanded}>
      {steps.map(([id, title, done], index) => <div key={id}>
        {index === 0 && <h3>{t('Required', '必填')}</h3>}
        {index === 4 && <h3>{t('Optional', '選填')}</h3>}
        <button type="button" aria-current={step === id ? 'step' : undefined}
          disabled={!onSelect} onClick={() => choose(id)}>
          <span className={done ? 'step-done' : ''} aria-hidden="true">{done ? '✓' : index + 1}</span>
          {title}
          {index < 4 && <span className="step-status">{done ? t('Complete', '已完成') : t('Incomplete', '未完成')}</span>}
        </button>
      </div>)}
    </div>
  </nav>;
}
