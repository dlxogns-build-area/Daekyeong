# 💌 T & D House

태훈 & 대경, 우리 둘만의 작은 집.
사랑해 버튼 하나로 상대 폰에 하트 팝업이 뜨고, 쪽지를 남기고, 기념일을 세는 PWA(웹앱)입니다.
아이폰·안드로이드 모두 **홈 화면에 추가하면 앱처럼** 실행됩니다.

토스처럼 정돈된 정보 계층과 넉넉한 여백, 부드러운 모션을 가진 모바일 앱 형태입니다.
Pretendard 가변 폰트 · Lucide 벡터 아이콘 · canvas-confetti를 CDN으로 불러와 씁니다.

- 배포 주소: **https://dlxogns-build-area.github.io/Daekyeong/**
- 저장소: https://github.com/dlxogns-build-area/Daekyeong
- 390px 미리보기(개발용): https://dlxogns-build-area.github.io/Daekyeong/dev/mobile-preview.html

![우리집](docs/home.png)
![사랑해 팝업](docs/love.png)
![쪽지](docs/notes.png)
![기념일·데이트 뽑기](docs/anniv.png)

---

## 1. 폰에 설치하기

| 기기 | 방법 |
| --- | --- |
| 아이폰(사파리) | 링크 열기 → 하단 **공유** → **홈 화면에 추가** |
| 안드로이드(크롬) | 링크 열기 → 우측 상단 **⋮** → **앱 설치** / **홈 화면에 추가** |

설치하면 주소창 없이 전체 화면으로 뜨고, 홈 화면 아이콘은 `T&D.` 네이비 아이콘입니다.
아이폰은 **iOS 16.4 이상 + 홈 화면에 추가한 상태**에서만 알림(웹푸시)이 동작합니다.

---

## 2. 이런 걸 할 수 있어요

- 💗 **사랑해 보내기** — 상대가 앱을 켜 두면 하트 파티클 팝업, 꺼져 있으면 시스템 푸시 알림
- 🐰 **지금 뭐해?** — `🚗 가는 중 · 💼 일하는 중 · 🎮 게임 중 · 🥤 쉬는 중 · 💤 자는 중 · 🏠 집에 있음` 중에 골라 서로의 상태 배지로 표시
- 💪 **스위치온 응원 스탬프** — `오늘도 참았다 / 쉐이크 화이팅 / 보고싶다` 원터치 응원, 감성 팝업 + 오늘 마음 기록에 함께 카운트
- 🎲 **데이트 뽑기 룰렛** — PC방 풀코스 · 차 안 영화 데이트 · 청라 편백찜 · 포케·샐러드 · 노래타운 · 드라이브 야경 기본 코스, 직접 추가·삭제, 돌리면 오늘의 추천 팝업
- 🧸 **마일리지 방 꾸미기** — 누적 마음(사랑해+응원) 1·5·15·30번에 `커플 머그 · 무드 캔들 · 겨울 트리 · 미니 토끼 인형`이 하나씩 해금, 방 아래 **컬렉션 선반**에서 켜고 끄기
- ✉️ **쪽지함** · 🎂 **기념일(D-day·진행바)** · ⚙️ **설정** (이름·시작일·알림·Supabase)

데이트 코스 목록과 방 소품 켜고 끄기는 그 폰에 저장되고, 사랑해·응원·쪽지·상태는 Supabase를 연결하면 두 폰이 함께 씁니다.

## 3. 지금 바로 체험 (TEST 모드)

Supabase 키를 넣기 전에는 이 폰에서만 도는 **TEST 모드**로 동작합니다.

- 💗 **사랑해 보내기** → 오늘 횟수·마지막 시각이 바로 올라갑니다.
- **설정 → 테스트 팝업 미리보기** → 상대가 보냈을 때 뜨는 하트 팝업을 그대로 볼 수 있습니다.
- **쪽지** 탭에서 쪽지를 남기면 목록에 쌓입니다.
- **기념일** 탭은 시작일부터 D+ 숫자를 계산하고, 600일·700일·주년·생일을 D-day로 보여줍니다.

TEST 모드의 기록은 이 폰(localStorage)에만 저장되고, 설정에서 지울 수 있습니다.

---

## 4. LIVE 모드 켜기 (두 폰을 실제로 잇기)

두 폰이 실시간으로 이어지고, 앱이 꺼져 있어도 알림이 오게 하려면 Supabase를 한 번만 세팅하면 됩니다.
무료 플랜으로 충분합니다.

### ① Supabase 프로젝트 만들기
1. https://supabase.com 가입 → **New project**
2. 이름 `td-house`, 리전 **Northeast Asia (Seoul)**, 비밀번호 지정 → 생성

### ② 테이블 만들기
1. 좌측 **SQL Editor** → **New query**
2. 이 저장소의 [`supabase/schema.sql`](supabase/schema.sql) 내용을 통째로 붙여넣고 **Run**

`love_pings`(사랑해·응원 기록, `kind` 컬럼 포함), `push_subscriptions`, `couple_status`(지금 뭐해), `couple_notes` 네 테이블과 Realtime 활성화까지 한 번에 됩니다.
이미 예전 버전으로 만들어 두었다면 같은 파일을 다시 실행하세요. `kind` 컬럼과 `couple_status` 테이블만 추가되고 기존 기록은 그대로 남습니다.

### ③ VAPID 키(푸시 서명 키) 만들기
터미널에서:

```bash
npx web-push generate-vapid-keys
```

출력된 **Public Key**(B로 시작)와 **Private Key**를 적어 둡니다.
(터미널이 없으면 https://web-push-codelab.glitch.me 에서 Generate VAPID Keys 로도 만들 수 있습니다.)

### ④ Edge Function 배포
```bash
npm i -g supabase
supabase login
supabase link --project-ref <프로젝트 REF>
supabase secrets set VAPID_PUBLIC_KEY=... VAPID_PRIVATE_KEY=... VAPID_SUBJECT=mailto:내메일@example.com
supabase functions deploy send-push
```

`index.ts`는 저장소의 [`supabase/functions/send-push/index.ts`](supabase/functions/send-push/index.ts)입니다.

### ⑤ 앱에 키 넣기
앱 → **설정 → Supabase 연결**에

| 칸 | 넣을 값 |
| --- | --- |
| Project URL | Supabase → Settings → API → **Project URL** (`https://xxxx.supabase.co`) |
| Anon public key | 같은 화면의 **anon public** 키 |
| VAPID public key | ③에서 만든 **Public Key** |

**저장하고 연결**을 누르면 우측 상단 배지가 `● LIVE`로 바뀝니다.

### ⑥ 두 폰 각각 설정
1. 앱 첫 화면에서 **내 이름**(태훈/대경) 선택
2. **설정 → 알림 권한 켜기** → 브라우저 알림 **허용**
3. 설정 → 시작일이 `2025-06-27`인지 확인

이제 한쪽에서 사랑해를 누르면:
- 상대가 앱을 열어 두었을 때 → 화면 중앙에 **하트 파티클 팝업**
- 앱이 꺼져 있을 때 → **시스템 푸시 알림** `💗 태훈님이 사랑해를 보냈어요!` (탭하면 앱이 열립니다)

---

## 5. 파일 구조

```
index.html                     앱 화면 (우리집 · 쪽지 · 기념일 · 설정)
styles.css                     디자인 시스템 (타이포 · 카드 · 리스트 로우 · 모션)
app.js                         화면 로직 · TEST/LIVE 전환 · Realtime · 팝업 · 상태/응원/룰렛/마일리지 · 푸시 구독
config.js                      기본값 (Supabase URL/키, 시작일, 생일) — 비워 두면 TEST 모드
manifest.json                  PWA 설정 (standalone, 테마 #F4F2F0)
sw.js                          Service Worker (오프라인 캐시 + push 알림)
assets/couple-room.webp|jpg    커플 룸 아이소메트릭 일러스트 (모찌 토끼 커플)
assets/icon-*.png              앱 아이콘 (로즈 그라데이션 T♥D)
supabase/schema.sql            테이블 · RLS · Realtime SQL
supabase/functions/send-push   Web Push 발송 Edge Function (Deno + web-push)
tools/make_icons.py            아이콘 생성 스크립트 (다시 만들 때)
```

`config.js`에 값을 직접 채워 두면 첫 실행부터 LIVE 모드로 뜹니다(설정 탭에서 저장한 값이 우선).

---

## 6. 수정하고 다시 배포하기

```bash
git clone https://github.com/dlxogns-build-area/Daekyeong.git
# 파일 수정 후
git add -A && git commit -m "update" && git push
```

GitHub Pages가 `main` 브랜치 루트를 서빙하므로 1~2분 뒤 자동 반영됩니다.
화면을 고쳤는데 폰에 예전 화면이 보이면 앱을 완전히 닫았다가 다시 열어 주세요(Service Worker가 새 버전을 받아옵니다).

---

## 7. 주의사항

- 이 저장소는 **공개**입니다. `service_role` 키나 VAPID **Private** 키는 절대 넣지 마세요. Edge Function 비밀값(Supabase secrets)으로만 보관합니다.
- `anon` 키는 앱에 들어가는 공개 키이지만, 이 앱은 RLS 정책상 **읽기/추가**가 열려 있어 URL과 anon 키를 아는 사람은 쪽지를 볼 수 있습니다. 둘만의 링크로만 공유하세요.
- 무료 플랜은 일정 기간 미사용 시 프로젝트가 일시정지될 수 있습니다. 대시보드에서 **Restore**하면 그대로 살아납니다.

---

made for 태훈 & 대경 🐰
