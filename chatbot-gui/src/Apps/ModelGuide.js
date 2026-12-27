import { usePreferences } from './Preferences';

function guides(t) {
  return {
    google: {
      name: 'Google AI Studio', url: 'https://aistudio.google.com/apikey',
      step: t('Choose Create API key and select or create a project.', '按「建立 API 金鑰」，選擇或建立專案。'),
      limits: 'https://aistudio.google.com/docs/rate-limits',
      quota: t('Free access depends on the project and model. Daily requests reset at midnight Pacific time.',
        '免費額度依專案與模型而定，每日請求額度在美國太平洋時間午夜重設。'),
    },
    groq: {
      name: 'Groq Console', url: 'https://console.groq.com/keys',
      step: t('Choose Create API Key, name the key and confirm.', '按「Create API Key」，為金鑰命名並確認。'),
      limits: 'https://console.groq.com/docs/rate-limits',
      quota: t('Free limits vary by model. The x-ratelimit-reset-requests response header shows the request reset countdown.',
        '免費額度依模型而定。回應標頭 x-ratelimit-reset-requests 顯示請求額度重設倒數。'),
    },
    openrouter: {
      name: 'OpenRouter', url: 'https://openrouter.ai/settings/keys',
      step: t('Choose Create Key, enter a name and confirm.', '按「Create Key」，輸入名稱並確認。'),
      limits: 'https://openrouter.ai/docs/api_reference/limits',
      quota: t('Free models have per-minute and daily limits. Daily allowances renew at midnight UTC and depend on your account.',
        '免費模型有每分鐘和每日上限。每日額度依帳戶而定，於 UTC 午夜重設。'),
    },
  };
}

function ExternalLink({ href, children }) {
  return <a href={href} target="_blank" rel="noopener noreferrer">{children} <span aria-hidden="true">↗</span></a>;
}

export default function ModelGuide({ drafts }) {
  const { t } = usePreferences();
  const cloud = guides(t);
  return [...new Set([drafts.chat.provider, drafts.embedding.provider])].map(id => {
    const guide = cloud[id];
    const both = drafts.chat.provider === id && drafts.embedding.provider === id;
    const role = both ? t('Chat and embedding', '聊天與向量化')
      : drafts.chat.provider === id ? t('Chat', '聊天') : t('Embedding', '向量化');
    if (id === 'ollama') return <aside key={id} className="model-guide">
      <strong>{role} · <ExternalLink href="https://ollama.com/download">{t('Download Ollama', '下載 Ollama')}</ExternalLink></strong>
      <p>{t('Install and start Ollama. Run the commands for the recommended models in your terminal. Local inference needs no API key or cloud quota.',
        '安裝並啟動 Ollama，在終端機執行以下指令下載推薦模型。本機運算不需 API 金鑰，也不佔雲端額度。')}</p>
      {drafts.chat.provider === id && <code>ollama pull llama3.2</code>}
      {drafts.embedding.provider === id && <code>ollama pull nomic-embed-text</code>}
      <p>{t('Use a server address reachable from OwnChat. With Docker Desktop try http://host.docker.internal:11434.',
        '請填入 OwnChat 能連線的伺服器網址。使用 Docker Desktop 可試試 http://host.docker.internal:11434。')}</p>
    </aside>;
    if (!guide) return null;
    return <aside key={id} className="model-guide">
      <strong>{role} · {t('Get an API key', '取得 API 金鑰')}</strong>
      <ol>
        <li>{t('Sign in to ', '登入 ')}<ExternalLink href={guide.url}>{guide.name}</ExternalLink></li>
        <li>{guide.step}</li>
        <li>{both ? t('Copy the key into both API key fields below. Test and save each model separately.',
          '將金鑰貼到下方兩個 API 金鑰欄位，分別測試並儲存兩個模型。')
          : t('Paste the key in the corresponding field below. Test the model, then save.', '將金鑰貼到下方對應的欄位，測試成功後再儲存。')}</li>
      </ol>
      <p>{guide.quota} <ExternalLink href={guide.limits}>{t('Check limits', '查看額度限制')}</ExternalLink></p>
    </aside>;
  });
}
