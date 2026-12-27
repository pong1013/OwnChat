const translations = {
  'Registration is closed': '目前未開放註冊。',
  'Administrator setup is required': '請先完成管理員設定。',
  'Registration requires an allowed Google email or domain': '請使用獲准的 Google 電子郵件或網域註冊。',
  'Invalid setup code': '設定碼不正確，請確認執行結果或自行設定的值。',
  'Invalid email or password': '電子郵件或密碼不正確。',
  'Google sign-in failed. Try again.': 'Google 登入失敗，請再試一次。',
  'Invalid Google identity': '無法驗證 Google 身分，請重新登入。',
  'Google sign-in is not configured': '尚未設定 Google 登入。',
  'Google sign-in is temporarily unavailable': 'Google 登入暫時無法使用。',
  'An account already exists for this email': '此電子郵件已註冊。',
  'The administrator has already been registered': '管理員帳號已建立，請登入。',
  'Cross-origin authentication is not allowed': '請從 OwnChat 的原始網址登入。',
  'OwnChat could not connect to the server. Reload this page to try again.': '無法連上 OwnChat 伺服器，請重新整理頁面。',
};

export function authMessage(message, t) {
  return t(message, translations[message] || '操作失敗，請確認輸入內容及連線後再試一次。');
}
