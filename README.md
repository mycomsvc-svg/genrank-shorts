# 순위 쇼츠 제작기

AI가 추천한 브랜드 순위와 AI끼리 갈린 의견을 9:16 세로 영상으로 만들어 저장하는 웹앱입니다.

- 순위 공개: 이번 주 TOP 3 또는 TOP 5를 아래 순위부터 공개한 뒤, 1위부터 차례로 브랜드 소개와 근거를 설명
- AI 의견 대결: 최근 4주 답변에서 AI마다 가장 많이 언급한 브랜드를 개표하듯 공개한 뒤, 순위표에서는 보이지 않는 차이를 찾아 근거 숫자와 함께 표시

데이터 출처: GenRank.com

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
| `GET /categories` | 카테고리 목록 | `api/genrank.js` |
| `GET /categories/{key}/rankings` | 순위와 지난 순위 | `api/genrank.js` |
| `GET /categories/{key}/matrix` | AI별 브랜드 언급 횟수 | `api/genrank.js` |
| `GET /entities/{id}/overview` | 브랜드 소개, 4주 언급 횟수, 가장 많이 추천된 질문 | `api/genrank.js` |

호출 한도를 아끼려고 목록과 브랜드 소개는 6시간, 순위와 AI별 횟수는 1시간 동안 저장해 씁니다.

## 구조

- `index.html`: 화면, 영상 그리기, 녹화
- `api/genrank.js`: 키를 숨긴 채 API를 부르는 서버 함수

영상은 사용자의 브라우저에서 만들어지며 사진과 영상은 서버로 전송되지 않습니다.
저장 형식은 브라우저에 따라 MP4 또는 WebM입니다.
녹화가 끝나면 재생 길이와 탐색 정보를 채워 저장합니다.

## 외부 자료와 AI 사용

- 글꼴: Black Han Sans (SIL Open Font License 1.1)
- 비트와 효과음: Web Audio로 직접 합성, 외부 음원 없음 (사용자가 자기 음악을 넣을 수 있음)
- 영상 길이 정보: Mediabunny (MPL-2.0)
- AI 도구: Claude로 기획과 코드 작성
