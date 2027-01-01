# 순위 쇼츠 제작기

AI가 추천한 브랜드 순위와 순위 정보를 9:16 세로 영상으로 만들어 저장하는 웹앱입니다.

주제를 고르고 "순위 및 AI 선택 결과 확인"을 누르면 한 영상에 차례로 나옵니다.

1. 7위부터 1위까지 차례로 공개
2. 1위부터 브랜드 소개, 전체 중 순위, 함께 자주 나온 이름, AI 답변이 참고한 곳을 표시

3. 마지막 한마디가 타자 소리와 함께 한 글자씩 등장

AI마다 가장 많이 언급한 이름은 화면의 결과 목록에서 볼 수 있습니다.
여자·남자 AI 음성 나레이션을 넣을 수 있습니다.

## 배포하기 (Vercel)

1. 이 폴더의 파일을 GitHub 공개 저장소에 올립니다. API 키는 올리지 않습니다.
2. Vercel에서 저장소를 가져옵니다. Framework Preset은 `Other`로 둡니다.
3. Environment Variables에 `GENRANK_API_KEY`를 추가하고 발급받은 키를 넣습니다.
4. Deploy를 누릅니다. 키를 나중에 넣었다면 Redeploy를 해야 적용됩니다.
5. 배포 주소를 열어 "GenRank.com의 최신 AI 추천 순위로 만들어요."가 보이면 연결된 것입니다.

키가 없거나 연결에 실패하면 샘플 데이터로 작동하며 화면과 영상에 샘플이라고 표시됩니다.

## 사용한 GenRank.com API v2

| 경로 | 쓰는 곳 | 코드 |
| --- | --- | --- |
| `GET /categories` | 카테고리 목록 | `genrank.js` |
| `GET /categories/{key}/rankings` | 순위와 지난 순위 | `genrank.js` |
| `GET /categories/{key}/matrix` | AI별 브랜드 언급 횟수 | `genrank.js` |
| `GET /entities/{id}/overview` | 브랜드 소개, 4주 언급 횟수, 카테고리 전체 수, 함께 나온 이름, AI 답변이 참고한 사이트 | `genrank.js` |

호출 한도를 아끼려고 목록과 브랜드 소개는 6시간, 순위와 AI별 횟수는 1시간 동안 저장해 씁니다.

## 구조

- `index.html`: 화면, 영상 그리기, 녹화
- `genrank.js`, `api/data.js`: 키를 숨긴 채 API를 부르는 서버 함수

영상은 사용자의 브라우저에서 만들어지며 사진과 영상은 서버로 전송되지 않습니다.
저장 형식은 브라우저에 따라 MP4 또는 WebM입니다.
녹화가 끝나면 재생 길이와 탐색 정보를 채워 저장합니다.

## 외부 자료와 AI 사용

- 글꼴: Black Han Sans (SIL Open Font License 1.1)
- 비트와 효과음: Web Audio로 직접 합성, 외부 음원 없음 (사용자가 자기 음악을 넣을 수 있음)
- 영상 길이 정보: Mediabunny (MPL-2.0)
- AI 도구: Claude로 기획과 코드 작성
- 나레이션: Supertonic-3 음성 모델 (Copyright (c) 2026 Supertone Inc., OpenRAIL-M). 사용자의 브라우저에서 실행하며 영상에 AI 음성임을 표시
- Supertonic 실행 코드 (MIT, Copyright (c) 2025 Supertone Inc.)를 브라우저용으로 옮겨 사용
- ONNX Runtime Web (MIT, Copyright (c) Microsoft Corporation)
