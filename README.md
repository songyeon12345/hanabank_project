# hanabank_project

**용돈톡톡** · [GitHub Pages에서 열기](https://songyeon12345.github.io/hanabank_project/)

**Codex에서 이 프로젝트 폴더를 열고 원하는 변경을 평소 말투로 요청하세요.** [개발 지침](AGENTS.md)에 따라 수정과 테스트를 마친 뒤 GitHub에 반영하고, 배포된 사이트와 변경 코드 링크를 안내합니다. 배포 전 화면만 보고 싶을 때는 “미리보기만 보여 줘”라고 덧붙이세요. 다른 작업 도구가 지침을 자동으로 읽지 않으면 `AGENTS.md`를 첨부하세요.

용돈 고민을 메모로 나누는 웹앱입니다. **[현재 사이트](https://songyeon12345.github.io/hanabank_project/)는 로그인 없이 누구나 글을 올리고 다른 사람의 글도 수정할 수 있는 공개 연습장입니다.** 저장하면 승인 없이 바로 공개됩니다. 가상의 사연으로만 시험하세요. 실제 어린이의 사연이나 개인정보를 올리지 마세요.

### 휴대폰과 컴퓨터로 확인하는 법

1. A가 사이트에서 **고민 남기기 → 게시판에 올리기**로 가상 사연을 작성합니다. 상단의 **주소 복사**로 같은 주소를 B에게 전달합니다.
2. B가 다른 기기에서 같은 글을 열고 **고치기 → 고친 내용 저장**을 누릅니다.
3. A가 게시판이나 글을 열어 둔 상태에서 수정된 제목과 본문이 나타나는지 확인합니다. 화면이 보일 때 약 3초마다 변경을 확인합니다. 입력 중에는 내용을 보호하고 창을 닫으면 다시 확인합니다.
4. 창을 닫고 다시 접속해도 수정한 글이 남습니다. **내가 쓴 글**에는 이 브라우저에서 처음 올린 글이 표시됩니다. 글을 처음 올린 브라우저만 글을 지울 수 있습니다. 공용 기기에서 같은 브라우저를 쓰는 사람은 같은 권한이 있습니다.

글을 고치면 이전 공감 수가 초기화됩니다. 이미 다른 사람이 먼저 고쳤다면 이전 화면에서 저장하려 할 때 안내가 표시됩니다. **이 글 숨기기**는 현재 화면에만 적용되며 새로고침하면 다시 보입니다. 신고·승인 절차는 추후 카카오 모드에서 사용합니다.

### 글이 저장되는 곳

| 여는 방법 | 동작 | 저장 위치 |
| --- | --- | --- |
| GitHub Pages의 공개 연습장 | 로그인 없이 함께 쓰고 고치기 | [공용 서버](board-api/README.md)의 Cloudflare D1 |
| PC에서 내려받은 `index.html` 직접 열기 | 예시와 내 글로 혼자 연습 | 현재 탭 안에만 저장 |
| 향후 카카오와 Supabase 연결 | 본인 글만 수정, 승인 후 공개 | 별도 Supabase 프로젝트 |

브라우저에 무작위로 만든 식별값을 저장하고 서버에서는 이를 해시한 값으로 원래 작성자와 공감을 구별합니다. 브라우저 데이터를 삭제하거나 시크릿 창을 닫으면 본인 글 표시와 삭제 권한이 사라질 수 있습니다. 이전 체험판에서 쓴 글은 공용 저장소로 옮기지 않습니다.

공개 연습장은 가상 예시 14개를 포함해 500개까지 저장합니다. 누구든 내용을 바꿀 수 있고 이전 글을 복원하는 기능이 없습니다. 실제 행사 전에 반드시 공개 연습장을 종료하고 아동 보호 절차를 준비하세요.

## 1. 도메인 없이 GitHub Pages에 올리기

1. [songyeon12345/hanabank_project](https://github.com/songyeon12345/hanabank_project)의 `main` 브랜치가 배포 대상입니다. 저장소 첫 화면에 `index.html`과 `assets/`가 바로 보여야 합니다.
2. 최초 설정 시 [Settings → Pages](https://github.com/songyeon12345/hanabank_project/settings/pages)의 `Build and deployment`에서 `Deploy from a branch`, `main`, `/(root)`를 선택하고 `Save`를 누릅니다.
3. 이후에는 변경한 파일을 `main`에 커밋하면 자동으로 배포됩니다. [Actions](https://github.com/songyeon12345/hanabank_project/actions)에서 진행 상황을 확인하세요. ZIP 파일이나 개발용 `.tools/`, `node_modules/`는 올리지 마세요.
4. 기본 주소는 `https://songyeon12345.github.io/hanabank_project/`입니다. 아래 Supabase 설정에서도 이 주소를 사용하세요.

[GitHub Pages 배포 설정](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site) · [정적 사이트의 특징](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages)

## 2. 추후 카카오 로그인과 승인 방식으로 전환하기

현재 연습장에는 이 단계가 필요 없습니다. 카카오 인증을 도입할 때 아래 설정을 별도 시험 환경에서 먼저 검증하세요. 카카오용 설정을 입력하면 공개 연습장 연결은 꺼집니다. 기존 연습장 서버의 공개 권한도 Sites에서 별도로 닫아야 합니다. 연습 글은 카카오 게시판으로 복사하지 않습니다.

### 데이터베이스와 로그인

1. [Supabase](https://supabase.com/dashboard)에서 이 게시판 전용 시험 프로젝트를 만들고 SQL Editor에서 [supabase/schema.sql](supabase/schema.sql) 전체를 실행합니다. 1단계 파일을 실행한 시험 환경에도 최신 파일을 적용해야 수정 버전 확인과 실시간 알림이 작동합니다. 기본 `public` 스키마의 Data API를 사용합니다. `board_private`는 노출 스키마에 추가하지 마세요.
2. Supabase의 `Authentication → URL Configuration`에서 **Site URL**과 **Redirect URLs**에 위에서 확인한 Pages 주소를 마지막 `/`까지 정확히 넣습니다. 다른 경로를 모두 허용하는 와일드카드는 피하세요.
3. Supabase의 `Authentication → Providers → Kakao`에서 콜백 URL을 복사합니다. 보통 `https://프로젝트ID.supabase.co/auth/v1/callback`입니다.
4. [카카오디벨로퍼스](https://developers.kakao.com/)에서 앱을 만들고 카카오 로그인을 활성화합니다. 앱의 플랫폼 키에서 REST API 키를 선택하고 카카오 로그인 Redirect URI에 **3번의 콜백 URL**을 등록합니다. 카카오 로그인용 Client Secret도 활성화합니다.
5. 카카오 로그인 동의 항목과 Supabase Kakao 제공자 설정을 [공식 연결 가이드](https://supabase.com/docs/guides/auth/social-sign-in/auth-kakao)에 맞춥니다. 현재 가이드는 `profile_nickname`, `profile_image`를 안내합니다. 이메일을 받지 않도록 `account_email`은 요청하지 않고 Supabase의 **Allow users without an email**을 켭니다. Supabase Kakao의 Client ID에 REST API 키를, Client Secret에 로그인용 시크릿을 입력하고 저장합니다. 이 프로젝트의 다른 로그인 제공자와 익명 로그인을 끕니다.
6. [config.js](config.js)에서 두 빈 문자열에 Supabase 프로젝트 URL과 `sb_publishable_`로 시작하는 [공개 키](https://supabase.com/docs/guides/getting-started/api-keys)를 입력합니다. 안내 페이지를 준비했다면 `privacyUrl`에 HTTPS 주소를 넣습니다. 바뀐 파일을 커밋하고 Pages에서 엽니다.

```js
window.BOARD_CONFIG = Object.freeze({
  supabaseUrl: 'https://프로젝트ID.supabase.co',
  publishableKey: 'sb_publishable_여기에_실제_공개키',
  privacyUrl: ''
});
```

**카카오 Client Secret, Supabase secret 또는 service_role 키, 데이터베이스 암호는 절대 GitHub에 올리지 마세요.** 설정 일부만 입력했거나 연결에 실패하면 실제 게시 요청은 중단됩니다.

### 운영자 1명 등록하기

1. 운영자 본인이 먼저 Pages 주소에서 카카오 로그인을 마칩니다. Supabase의 `Authentication → Users`에서 본인의 **User UID**를 확인합니다. 가능하면 일반에 알리기 전 첫 계정으로 설정하세요.
2. SQL Editor에서 아래의 `운영자-UID`를 해당 UUID로 바꾼 뒤 실행합니다. 실제 UID를 저장소에 기록하지 마세요.

```sql
insert into board_private.moderators (user_id)
values ('운영자-UID'::uuid)
on conflict do nothing;
```

3. 페이지를 새로고침합니다. 상단 **검토함**에서 글을 읽고 **게시 승인** 또는 **비공개**를 선택합니다. 신고된 공개 글이 먼저 표시됩니다. 개인정보, 외부 연락 유도, 광고, 괴롭힘은 공개하지 마세요. 운영자가 없으면 새 글은 계속 확인 중으로 남습니다.
4. 성인 시험 계정으로 글을 남기고 다른 기기에서 별도 계정으로 게시판을 열어 둡니다. 승인하면 친구 화면에 글이 나타나야 합니다. 글쓴이가 수정하면 다시 확인 중이 되며 기존 공감과 신고는 초기화됩니다. 친구가 읽던 글이 닫히고 재승인 후 새 제목과 본문이 표시되는지 확인합니다. 같은 글을 두 곳에서 열고 먼저 저장한 내용을 오래된 화면이 덮어쓸 수 없는지도 확인하세요.

게시판은 [Supabase의 비공개 실시간 알림](https://supabase.com/docs/guides/realtime/broadcast)으로 변경을 감지합니다. 알림에는 사연을 담지 않습니다. 알림을 받으면 각자 읽을 수 있는 글을 다시 불러옵니다. 화면이 보일 때는 15초 간격으로도 확인하고 다른 탭에서 돌아오면 다시 확인합니다. 글을 쓰고 있다면 창을 닫은 뒤 갱신합니다.

## 3. 실제 초등학생 참여 전에

- 카카오 로그인은 카카오계정 인증입니다. 초등학생 여부, 카카오톡 설치 여부, 법정대리인 동의 여부는 확인하지 않습니다. 카카오계정 이용 조건도 따로 확인하세요.
- 만 14세 미만 아동의 개인정보 처리에 법률상 동의가 필요한 경우 법정대리인 동의를 받고 동의 사실을 확인해야 합니다. [개인정보 보호법 제22조의2](https://www.law.go.kr/LSW/lsLinkCommonInfo.do?chrClsCd=010202&lsJoLnkSeq=1020398521)를 참고하세요. **이 초안에는 법정대리인 동의 수집·검증 기능이 없습니다.** 필요한 절차를 로그인 전에 별도로 마련하고 확인하기 전에는 실제 아동을 모집하지 마세요.
- 운영 주체, 문의처, 수집 항목과 목적, 공개 범위, 보유 기간과 파기, 삭제 요청 방법, 외부 서비스와 국외 처리 여부 등을 확인해 알기 쉬운 안내문을 게시하세요. 운영 설정의 `privacyUrl`에 연결하면 로그인 안내와 ‘안전하게 이용하기’에 표시됩니다.
- 게시판에는 글별 동물 별명만 표시합니다. Supabase Auth에는 로그인 식별 정보와 제공자가 전달한 프로필 정보가 저장될 수 있습니다. 게시물 소유자 식별자는 비공개 테이블에 있습니다. 운영자는 보관 기간을 정해 정리해야 합니다. Auth 사용자 삭제 시 해당 사용자의 게시물·공감·신고도 연쇄 삭제됩니다.
- 로그인한 카카오 이용자 전체가 승인 글을 볼 수 있습니다. 특정 학교나 초등학생 전용 가입 명단 제한은 없습니다. 연락처·링크·학교명 등 일부 패턴을 입력 단계와 DB에서 검사하지만 모든 개인정보를 구별하지 못하므로 반드시 내용을 확인하세요.
- 로그인 세션은 탭 저장소를 사용합니다. 공용 기기에서는 서비스에서 로그아웃하고 카카오계정의 로그인 상태도 확인하세요. 같은 GitHub Pages 호스트의 다른 프로젝트를 신뢰할 수 있는지 확인하고, 운영용 계정이나 별도 도메인으로 분리하는 것을 권장합니다.

## 동작과 유지보수

- GitHub Pages는 화면을, Sites는 [공용 게시판 서버](board-api/worker/index.js)를 제공합니다. 서버는 별도 배포가 필요합니다. 서버 주소를 변경한다면 `config.js`의 `sharedUrl`과 `index.html`의 `connect-src` 및 시험 주소를 함께 바꿉니다. 도메인 변경 시 서버에서 허용하는 사이트 주소도 바꿉니다. 웹에서 공개 연습장 사용을 중단하려면 `sharedUrl`을 빈 문자열로 바꾸고 서버 접근 권한도 닫습니다.
- `board.js`의 `rules`에서 한국어 키워드를 조정합니다. 제목에 일치하면 4점, 본문에 일치하면 1점으로 주제를 추천합니다. 글쓴이가 바꿀 수 있습니다. 고민 구름은 등록된 단어별로 사연 수를 셉니다. 같은 글에 같은 단어가 여러 번 있어도 하나로 계산합니다. 자유 입력 문구를 그대로 구름에 올리거나 외부 분석 서비스로 전송하지 않습니다.
- `app.js`는 화면과 검토함, `service.js`는 로그인과 저장, `art.js`와 `assets/`는 그림과 글꼴을 담당합니다. `supabase/schema.sql`에서 DB 권한, 소유권, 승인 상태를 검증합니다. 공개 테이블을 직접 쓰지 않습니다. 초기 소규모 행사에 맞춰 200건씩 가져온 다음 브라우저에서 전체 검색과 통계를 처리합니다.
- 도메인을 구입하면 [GitHub Pages 사용자 지정 도메인](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site)과 DNS, HTTPS를 설정하고 Supabase의 [Site URL과 Redirect URLs](https://supabase.com/docs/guides/auth/redirect-urls)를 새 주소로 갱신합니다. 이전을 마치면 예전 리디렉션 주소를 삭제합니다. 같은 Supabase 프로젝트를 사용하면 카카오에 등록한 콜백 URL과 저장한 글은 유지됩니다.
- 배포에는 npm 설치가 필요 없습니다. 개발 테스트는 Node.js 22 이상과 Chrome이 있는 환경에서 아래처럼 실행합니다. 화면 시험에서는 두 탭 체험을 확인하고, 글쓴이·친구·운영자의 브라우저를 분리해 같은 로컬 PostgreSQL에 연결합니다. 카카오 인증과 통신은 모의로 재현합니다. 데이터베이스 시험은 권한과 승인 규칙, 이전 버전 저장 차단을 확인합니다. 실제 카카오 로그인과 Supabase 알림은 연결 후 따로 검증해야 합니다.

```sh
npm install --prefix tests --no-save --package-lock=false @electric-sql/pglite@0.6.3 playwright-core@1.66.1
node board-api/scripts/build.mjs
node board-api/scripts/validate-artifact.mjs
node tests/shared.cjs
node tests/shared-ui.cjs
node tests/database.cjs
node tests/ui.cjs
```

글꼴은 [배민 주아](assets/fonts/Jua-OFL.txt)와 [Pretendard](assets/fonts/Pretendard-OFL.txt)를 사용합니다. [Supabase JS 2.120.1](assets/vendor/Supabase-LICENSE.txt)을 로컬에 포함했습니다. [패들릿의 게시 전 수동 검토 방식](https://padlet.help/l/en/article/v6iz7bhhl1-turn-on-content-moderation)을 참고했습니다.
