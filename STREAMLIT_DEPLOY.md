# WEMEMBER Streamlit 실행 및 배포

WEMEMBER의 Streamlit 버전은 기존 HTML을 프레임으로 감싼 화면이 아니라, Python과 Streamlit 위젯으로 동작하는 **네이티브 Streamlit 앱**입니다. Groq 요청은 브라우저가 아닌 Streamlit 서버에서 처리하므로 API 키가 사용자 화면이나 브라우저 소스에 노출되지 않습니다.

## 1. 로컬에서 실행하기

### 준비 사항

- Python 3.12
- 인터넷 연결
- Groq API 키(선택 사항: 키가 없거나 요청에 실패하면 규칙 기반 추천으로 동작)

프로젝트 루트에서 다음 명령을 순서대로 실행합니다.

```powershell
python -m pip install -r requirements.txt
streamlit run streamlit_app.py
```

`streamlit` 명령을 찾지 못하면 아래처럼 실행합니다.

```powershell
python -m streamlit run streamlit_app.py
```

실행 후 터미널에 표시되는 `http://localhost:8501` 주소를 모바일 크기로 열어 확인합니다. 종료할 때는 실행 중인 터미널에서 `Ctrl+C`를 누릅니다.

Streamlit의 공식 설치 안내는 [Command line으로 Streamlit 설치하기](https://docs.streamlit.io/get-started/installation/command-line)를 참고하세요.

## 2. 로컬 비밀키 설정

프로젝트 루트에 `.streamlit/secrets.toml` 파일을 만들고 아래 두 항목만 설정합니다.

```toml
GROQ_API_KEY = "<YOUR_GROQ_API_KEY>"
GROQ_MODEL = "openai/gpt-oss-20b"
```

실제 API 키가 들어간 `.streamlit/secrets.toml`, `.env` 등의 파일은 GitHub에 커밋하거나 다른 사람에게 전달하면 안 됩니다. 저장소에는 자리표시자만 포함된 `.streamlit/secrets.toml.example`만 보관합니다. 자세한 방식은 Streamlit의 [Secrets management 공식 문서](https://docs.streamlit.io/deploy/streamlit-community-cloud/deploy-your-app/secrets-management)를 참고하세요.

## 3. Streamlit Community Cloud에 배포하기

1. 프로젝트를 GitHub 저장소에 올립니다.
2. [Streamlit Community Cloud](https://share.streamlit.io/)에 GitHub 계정으로 로그인합니다.
3. `Create app`을 선택하고 저장소, 브랜치, 앱 파일을 지정합니다.
4. **Main file path(Entrypoint)**에는 `streamlit_app.py`를 입력합니다.
5. `Advanced settings`에서 Python 버전을 **3.12**로 선택합니다.
6. `Secrets` 입력란에 아래 형식으로 값을 등록합니다.

   ```toml
   GROQ_API_KEY = "<YOUR_GROQ_API_KEY>"
   GROQ_MODEL = "openai/gpt-oss-20b"
   ```

7. `Deploy`를 눌러 빌드가 끝날 때까지 기다립니다.
8. 배포된 URL에서 기분 추천, 다른 계열 추천, 랜덤, 검색, 내정보 탭을 확인합니다.

Community Cloud는 저장소 루트의 `requirements.txt`를 사용해 의존성을 설치합니다. 공식 절차는 [Deploy your app](https://docs.streamlit.io/deploy/streamlit-community-cloud/deploy-your-app/deploy)과 [App dependencies](https://docs.streamlit.io/deploy/streamlit-community-cloud/deploy-your-app/app-dependencies)에서 확인할 수 있습니다.

## 4. 배포 전 확인 목록

- `streamlit_app.py`와 `requirements.txt`가 저장소 루트에 있는지 확인합니다.
- `public/data`와 `public/assets` 폴더가 GitHub에 함께 올라갔는지 확인합니다.
- 실제 `.env`와 `.streamlit/secrets.toml`이 커밋 목록에 없는지 확인합니다.
- Community Cloud의 Main file path가 정확히 `streamlit_app.py`인지 확인합니다.
- Community Cloud의 Python 버전이 3.12인지 확인합니다.
- Secrets에는 `GROQ_API_KEY`와 `GROQ_MODEL`만 올바른 TOML 형식으로 입력합니다.

## 5. 문제 해결

### `streamlit` 명령을 찾지 못하는 경우

의존성 설치가 끝났는지 확인한 뒤 `python -m streamlit run streamlit_app.py`로 실행합니다. 그래도 실패하면 `python --version`이 3.12인지와 현재 터미널이 올바른 Python 환경을 사용하는지 확인합니다.

### `ModuleNotFoundError`가 표시되는 경우

프로젝트 루트에서 다음 명령을 다시 실행합니다.

```powershell
python -m pip install -r requirements.txt
```

### Groq 추천이 규칙 기반으로 바뀌는 경우

- 로컬에서는 `.streamlit/secrets.toml`의 `GROQ_API_KEY` 이름과 TOML 따옴표를 확인합니다.
- Community Cloud에서는 앱의 `Settings` 또는 `Advanced settings`에 저장한 Secrets를 확인합니다.
- 키를 수정한 뒤 앱을 다시 실행하거나 Community Cloud 앱을 재부팅합니다.
- 사용량 제한(429), 일시적인 서버 오류(5xx), 네트워크 오류가 발생하면 앱은 안전하게 규칙 기반 추천으로 전환될 수 있습니다.

### 데이터 또는 이미지가 보이지 않는 경우

`public/data`와 `public/assets`가 GitHub 저장소에 포함되어 있는지 확인합니다. 앱만 다른 폴더로 옮기지 말고 프로젝트 폴더 구조를 유지해야 합니다.

### Community Cloud 빌드가 실패하는 경우

앱 관리 화면의 로그에서 가장 먼저 발생한 오류를 확인합니다. `requirements.txt` 누락, 잘못된 Entrypoint, Python 버전, 데이터 파일 누락을 우선 점검합니다. 저장소 파일 배치 기준은 [File organization 공식 문서](https://docs.streamlit.io/deploy/streamlit-community-cloud/deploy-your-app/file-organization)를 참고하세요.

### 수정한 내용이 배포 화면에 반영되지 않는 경우

변경 사항이 배포에 연결된 GitHub 브랜치에 push되었는지 확인하고, Community Cloud 앱 관리 화면에서 앱을 재부팅합니다.
