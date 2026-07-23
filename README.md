# WEMEMBER

기분에 맞는 지역 한식과 등록 식당을 추천하는 320~430px 모바일 웹앱입니다. Streamlit Cloud용 Python 앱과 기존 Vanilla HTML·CSS·JavaScript 버전을 함께 제공합니다.

## 바로 실행하기

### Streamlit로 실행·배포하기

Python 3.12에서 프로젝트 루트의 다음 명령을 실행합니다.

```powershell
python -m pip install -r requirements.txt
python -m streamlit run streamlit_app.py
```

Groq 키가 없어도 6가지 맛 규칙을 이용한 대체 추천이 작동합니다. Streamlit Community Cloud에서는 Main file path를 `streamlit_app.py`로 지정하고, Advanced settings의 Secrets에 `GROQ_API_KEY`와 `GROQ_MODEL`을 등록합니다. 자세한 절차는 [STREAMLIT_DEPLOY.md](STREAMLIT_DEPLOY.md)를 참고하세요.

### HTML 파일만 더블클릭하기

`npm.cmd run build:standalone`로 생성되는 `outputs/WEMEMBER.html`은 CSS, JavaScript, 식당 데이터, 음식 이미지를 모두 포함한 단일 파일입니다. 파일을 더블클릭하면 서버 없이 기분 규칙 추천, 랜덤, 식당 검색을 사용할 수 있습니다.

단일 파일 실행에서는 비밀키를 안전하게 보관할 서버가 없으므로 Groq 대신 규칙 추천이 작동합니다. Groq AI 추천이 필요하면 아래 서버 실행 방식을 사용합니다.

### Groq 서버와 함께 실행하기

Node.js 18 이상에서 다음 명령을 실행합니다.

```powershell
npm.cmd start
```

브라우저에서 `http://127.0.0.1:4173`을 엽니다. `GROQ_API_KEY`가 없어도 6가지 맛 규칙을 이용한 대체 추천이 작동합니다.

전체 검증:

```powershell
npm.cmd run check
npm.cmd test
```

## 환경 변수

`.env.example`을 참고해 배포 환경에만 다음 값을 설정합니다.

- `GROQ_API_KEY`: Groq 추천 API 비밀키
- `GROQ_MODEL`: 기본값 `openai/gpt-oss-20b`
- `NAVER_MAPS_KEY_ID`, `NAVER_MAPS_CLIENT_SECRET`: 개발 단계의 일회성 좌표 변환용
- `PORT`: 로컬 서버 포트, 기본값 `4173`

비밀키를 `public/` 아래 파일이나 브라우저 코드에 넣지 마세요. 로컬 서버는 운영체제 환경 변수에서 값을 읽습니다.

## 식당 데이터 갱신

원본 CSV의 기본 위치는 `다운로드/전통 시장(우슐랭) - 시트1.csv`입니다. 다른 위치라면 첫 번째 인수로 경로를 넘깁니다.

```powershell
npm.cmd run prepare:data -- "C:\경로\전통 시장(우슐랭) - 시트1.csv"
```

주소를 네이버 좌표로 변환하려면 Geocoding을 활성화한 키를 환경 변수에 넣고 한 번 실행합니다.

```powershell
npm.cmd run geocode:data
```

좌표는 `public/data/restaurants.json`에 저장됩니다. 좌표가 없는 상태에서도 앱의 주소·지역 검색과 네이버 지도 검색 링크는 작동하며, 거리순에서는 해당 식당이 마지막에 배치됩니다.

## 구현 범위

- Streamlit Cloud용 네이티브 4탭 모바일 앱
- 자유 기분 입력, Groq Structured Output 추천, 규칙 기반 자동 대체
- 이전 추천과 다른 음식 계열 추천
- 약 2.5초 감속 랜덤 릴과 모션 감소 설정 지원
- 식당명·음식·소개·주소 통합 검색, 지역 및 거리 정렬
- 위치 권한 상태, 안전한 누락 정보 표시
- 계정 정보와 입점 신청은 추후 제공 상태

전화번호·영업시간·가격·알레르기는 제공 데이터에 없으므로 임의로 만들지 않습니다. 음식 이미지는 실제 매장 사진이 아닌 `대표 음식 예시 이미지`로 명시합니다.
