# 오늘

Even G2 대시보드 위젯입니다. 카드와 펼침 화면에서 오늘 Google Calendar 일정과 Google Tasks 할 일을 같이 보여 줍니다. 설정 화면에서 Google 계정을 연결합니다.

## 실행

```bash
npm install
npm run dev
```

- 설정 화면: `http://localhost:5173/`
- 위젯 파일: `http://localhost:5173/widget/manifest.json`
- 안경 미리보기: Even Realities 앱 → Even Hub → 프로필 → Developer hub → **Widget preview**
- QR: `npx evenhub qr --url http://<LAN-IP>:5173/`

프로토타입 모드는 설정 화면만 엽니다. 위젯을 보려면 Widget preview로 스캔한 뒤 Add to Dashboard를 누르세요. Widget preview는 Even Realities 앱 2.5.0 이상이 필요합니다.

## Google 연결

1. [Google Calendar API](https://console.cloud.google.com/apis/library/calendar-json.googleapis.com)와 [Google Tasks API](https://console.cloud.google.com/apis/library/tasks.googleapis.com)를 켭니다.
2. OAuth 동의 화면을 테스트 모드로 만들고 본인 Gmail을 테스트 사용자로 추가합니다.
3. 웹 애플리케이션 OAuth 클라이언트를 만들고 리디렉션 URI를 넣습니다.
   - `http://localhost:5173/auth/callback`
4. `.env.example`을 복사해 `.env`를 만들고 클라이언트 ID와 보안 비밀을 넣습니다.
5. 개발 서버를 다시 시작한 뒤 PC 브라우저에서 `http://localhost:5173/auth/google`을 엽니다.
6. Widget preview에서 Reload를 누르거나 안경 위젯을 다시 올립니다.

가져오는 범위는 오늘 일정, 그리고 오늘이거나 기한이 지난 미완료 할 일입니다.

## 실제 사용

Widget preview는 PC 개발 서버가 켜져 있을 때만 동작합니다. 안경에서 계속 쓰려면 HTTPS 서버와 설치된 빌드가 필요합니다.

1. Render에 웹 서비스를 올리고 `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REFRESH_TOKEN`, `HUB_TOKEN`을 넣습니다.
2. Google OAuth 클라이언트의 리디렉션 URI에 `https://<서버주소>/auth/callback`을 추가합니다.
3. 서버 주소가 정해지면 `PUBLIC_BASE_URL=https://<서버주소> VITE_API_BASE=https://<서버주소> npm run pack:release`로 패키징합니다.
4. `evenhub login` 후 `evenhub create today.ehpk --name "오늘" --tagline "오늘 일정과 할 일" --icon public/icon.png`로 올립니다.
5. 휴대폰 Even Realities 앱에서 Private builds로 설치하고, 설정 화면에 `HUB_TOKEN`을 저장한 뒤 위젯을 대시보드에 추가합니다.

무료 Render 서버는 재시작 때 파일이 사라지므로, 연결을 유지하려면 `GOOGLE_REFRESH_TOKEN`이 필요합니다.

## 패키징

```bash
npm run build
npx evenhub pack app.json dist --sdk-ver 0.0.16 -o today.ehpk
```
