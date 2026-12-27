import { useState } from 'react';

export default function SetupGuide({ t }) {
  const [compose, setCompose] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const command = compose
    ? 'docker compose exec -T ownchat cat /app/data/setup-code'
    : 'docker exec ownchat cat /app/data/setup-code';

  async function copy() {
    try {
      await navigator.clipboard.writeText(command);
      setFeedback({ command, copied: true });
    } catch {
      setFeedback({ command, copied: false });
    }
  }

  return <section className="setup-guide">
    <h2>{t('Get your setup code', '取得設定碼')}</h2>
    <p>{t('Run this command in Terminal or PowerShell on the computer hosting OwnChat.',
      '在執行 OwnChat 的電腦上，開啟終端機或 PowerShell 並執行下方指令。')}</p>
    <div className="setup-method" role="group" aria-label={t('Installation method', '安裝方式')}>
      {['Docker Run', 'Docker Compose'].map((name, index) =>
        <button key={name} type="button" aria-pressed={compose === Boolean(index)}
          onClick={() => { setCompose(Boolean(index)); setFeedback(null); }}>{name}</button>)}
    </div>
    {compose && <p>{t('Run from the folder containing your Compose file.', '請在 Compose 檔案所在的資料夾執行。')}</p>}
    <div className="setup-terminal">
      <code dir="ltr">{command}</code>
      <button type="button" onClick={copy}>
        <svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
          <rect x="7" y="7" width="10" height="11" rx="2"/>
          <path d="M4 13H3a1 1 0 0 1-1-1V4a2 2 0 0 1 2-2h8a1 1 0 0 1 1 1v1"/>
        </svg>
        <span aria-live="polite">{feedback?.command === command && feedback.copied
          ? t('Copied', '已複製') : t('Copy command', '複製指令')}</span>
      </button>
    </div>
    {feedback?.command === command && !feedback.copied &&
      <p role="alert">{t('Select the command above and copy it manually.', '請選取上方指令，手動複製。')}</p>}
    <p>{t('Paste the result into the setup code field. Keep it private.', '將執行結果貼到設定碼欄位，請勿分享給他人。')}</p>
    <details>
      <summary>{t('Can’t find your code?', '找不到設定碼？')}</summary>
      <p>{t('If you set ', '若已自行設定 ')}<code>OWNCHAT_SETUP_CODE</code>
        {t(', use that value instead. No file is generated.', '，請直接使用該值。系統不會產生設定碼檔案。')}</p>
      <p>{compose
        ? t('Check that the service is running with docker compose ps.',
          '用 docker compose ps 確認服務正在執行。')
        : t('Check docker ps and replace ownchat with your container name if different.',
          '請用 docker ps 確認容器名稱。如果名稱不同，請將指令中的 ownchat 換成實際名稱。')}</p>
      <p>{t('Already created an administrator? Reload this page to sign in. The code expires after setup.',
        '已建立管理員？設定碼已失效，請重新整理頁面並登入。')}</p>
    </details>
  </section>;
}
