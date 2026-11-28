/**
 * T & D House — 기본 설정
 *
 * 여기 값을 채워 두면 앱을 처음 여는 순간부터 LIVE 모드로 동작해요.
 * 비워 두면 이 폰에서만 도는 TEST 모드로 동작합니다.
 * (앱의 [설정] 탭에서 직접 넣고 저장해도 똑같이 적용돼요. 그 값이 이 파일보다 우선합니다.)
 */
window.TD_CONFIG = {
  // 예: 'https://abcdefghijk.supabase.co'
  SUPABASE_URL: '',
  // Supabase 프로젝트의 anon public 키 (eyJ...)
  SUPABASE_ANON_KEY: '',
  // Web Push 공개키 (VAPID public key, B...)
  VAPID_PUBLIC_KEY: '',

  // 우리가 시작한 날 (이 날이 D+1)
  START_DATE: '2025-06-27',

  // 생일 (월-일). 앱은 다가오는 생일을 기념일 목록에 넣어요.
  BIRTHDAYS: {
    '태훈': '12-22'
  }
};
