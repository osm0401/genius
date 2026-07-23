"""Streamlit Community Cloud entry point for WEMEMBER."""

from __future__ import annotations

import html
import os
import random
import time
from collections.abc import Mapping, Sequence
from pathlib import Path
from typing import Any

import streamlit as st

import streamlit_core as core


APP_NAME = "WEMEMBER"
SEARCH_PAGE_SIZE = 24
RANDOM_DURATION_SECONDS = 2.5
NAV_ITEMS = ("기분추천", "랜덤", "식당검색", "내정보")


APP_CSS = """
<style>
:root {
  --wm-paper: #fbf8f3;
  --wm-surface: #fffdf9;
  --wm-ink: #251b16;
  --wm-muted: #817b75;
  --wm-line: #ddd4c9;
  --wm-orange: #df571d;
  --wm-orange-soft: #fff0e8;
  --wm-green: #477448;
  --wm-green-soft: #eef5ed;
}

html, body, [class*="css"] {
  font-family: Pretendard, "Noto Sans KR", "Apple SD Gothic Neo",
    "Malgun Gothic", system-ui, sans-serif;
}

html,
body,
#root,
.stApp,
[data-testid="stAppViewContainer"],
[data-testid="stMain"] {
  min-height: 100%;
  color-scheme: light;
  background-color: var(--wm-paper) !important;
}

html,
body,
#root,
.stApp {
  min-height: 100dvh;
}

html,
body,
[data-testid="stAppViewContainer"] {
  scroll-padding-bottom: 7.5rem;
}

[data-testid="stAppViewContainer"] {
  background: var(--wm-paper);
}

[data-testid="stMain"] .block-container {
  width: 100%;
  max-width: 430px;
  min-height: 100dvh;
  padding: 1rem 1.15rem 7.25rem;
  color: var(--wm-ink);
  background:
    radial-gradient(circle at 20% 14%, rgba(120, 80, 48, .035) 0 .6px, transparent .9px),
    var(--wm-paper);
  background-size: 11px 11px;
  box-shadow: 0 0 36px rgba(50, 39, 30, .12);
}

[data-testid="stHeader"] {
  height: 0;
  background: transparent;
}

#MainMenu, footer, [data-testid="stToolbar"] {
  visibility: hidden;
}

h1 {
  margin-top: .4rem !important;
  color: var(--wm-ink) !important;
  font-size: clamp(1.85rem, 8vw, 2.25rem) !important;
  line-height: 1.18 !important;
  letter-spacing: -.045em !important;
}

h2, h3 {
  color: var(--wm-ink) !important;
  letter-spacing: -.025em !important;
}

p, li, label, button, input, textarea {
  word-break: keep-all;
}

.wm-brand {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 3.2rem;
  margin-bottom: 1rem;
  border-bottom: 1px solid var(--wm-line);
}

.wm-wordmark {
  padding-bottom: .35rem;
  border-bottom: 1px solid var(--wm-orange);
  font-size: .95rem;
  font-weight: 800;
  letter-spacing: .22em;
}

.wm-knot {
  color: var(--wm-orange);
  font-size: 1.25rem;
  letter-spacing: -.25em;
}

.wm-subtitle {
  margin: -.55rem 0 1.2rem;
  color: var(--wm-muted);
  font-size: .95rem;
}

.wm-source {
  margin: .75rem 0;
  padding: .7rem .85rem;
  border: 1px solid var(--wm-line);
  border-radius: 12px;
  color: var(--wm-muted);
  background: rgba(255, 253, 249, .7);
  font-size: .84rem;
}

.wm-source strong {
  color: var(--wm-green);
}

.wm-eyeline {
  margin: .15rem 0;
  color: var(--wm-orange);
  font-size: .78rem;
  font-weight: 750;
  letter-spacing: .08em;
}

.wm-food-title {
  margin: .15rem 0 .35rem;
  font-size: 1.7rem;
  font-weight: 850;
  letter-spacing: -.04em;
}

.wm-tag-row {
  display: flex;
  flex-wrap: wrap;
  gap: .42rem;
  margin: .7rem 0 .95rem;
}

.wm-tag {
  padding: .28rem .62rem;
  border-radius: 999px;
  color: var(--wm-orange);
  background: var(--wm-orange-soft);
  font-size: .8rem;
  font-weight: 750;
}

.wm-restaurant {
  margin: .85rem 0;
  padding: .85rem .95rem;
  border-radius: 14px;
  color: #2f5a35;
  background: var(--wm-green-soft);
}

.wm-restaurant strong {
  display: block;
  margin-bottom: .15rem;
  color: #2f5a35;
  font-size: 1.04rem;
}

.wm-restaurant span {
  color: #536c55;
  font-size: .86rem;
}

.wm-detail {
  display: grid;
  grid-template-columns: 5.1rem 1fr;
  gap: .45rem .75rem;
  margin: .25rem 0;
  font-size: .9rem;
}

.wm-detail dt {
  color: var(--wm-muted);
  font-weight: 700;
}

.wm-detail dd {
  margin: 0;
  color: var(--wm-ink);
}

.wm-reel {
  margin: 1rem 0;
  padding: .8rem 1rem;
  overflow: hidden;
  border: 1px solid var(--wm-line);
  border-radius: 18px;
  text-align: center;
  background: var(--wm-surface);
  box-shadow: 0 10px 26px rgba(57, 36, 23, .06);
}

.wm-reel span, .wm-reel strong {
  display: block;
  min-height: 1.55rem;
}

.wm-reel span {
  color: #aaa39b;
  font-size: .88rem;
}

.wm-reel strong {
  margin: .2rem 0;
  color: var(--wm-orange);
  font-size: 1.7rem;
  letter-spacing: -.04em;
}

.wm-search-meta {
  display: flex;
  justify-content: space-between;
  margin: .4rem 0 .7rem;
  color: var(--wm-muted);
  font-size: .85rem;
}

.wm-search-food {
  color: var(--wm-orange);
  font-weight: 750;
}

.wm-privacy {
  margin: .75rem 0;
  padding: 1rem;
  border: 1px solid #cfddcb;
  border-radius: 16px;
  background: var(--wm-green-soft);
}

.wm-privacy strong {
  display: block;
  margin-bottom: .35rem;
  color: #2f5a35;
}

.wm-privacy p {
  margin: 0;
  color: #536c55;
  font-size: .9rem;
}

.wm-bottom-spacer {
  height: 7.5rem;
  pointer-events: none;
}

[data-testid="stVerticalBlockBorderWrapper"] {
  border-color: var(--wm-line) !important;
  border-radius: 18px !important;
  background: rgba(255, 253, 249, .76);
}

[data-testid="stImage"] img {
  border-radius: 16px;
}

div.stButton > button,
div.stLinkButton > a {
  min-height: 2.85rem;
  border-radius: 14px;
  font-weight: 760;
  scroll-margin-bottom: 7.5rem;
}

div.stButton > button[kind="primary"] {
  border-color: var(--wm-orange);
  color: white;
  background: var(--wm-orange);
}

div.stButton > button[kind="secondary"],
div.stLinkButton > a {
  border-color: var(--wm-line);
  color: var(--wm-ink);
  background: var(--wm-surface);
}

[data-testid="stTextArea"] textarea,
[data-testid="stTextInput"] input,
[data-testid="stSelectbox"] > div > div {
  border-color: var(--wm-line);
  border-radius: 14px;
  background: var(--wm-surface);
}

.st-key-main_nav {
  position: fixed;
  z-index: 999;
  right: 50%;
  bottom: 0;
  left: 50%;
  width: min(430px, 100vw);
  padding: .65rem .75rem calc(.65rem + env(safe-area-inset-bottom, 0px));
  border-top: 1px solid var(--wm-line);
  transform: translateX(-50%);
  background: rgba(255, 253, 249, .96);
  box-shadow: 0 -8px 24px rgba(57, 36, 23, .08);
  backdrop-filter: blur(12px);
}

.st-key-main_nav [data-testid="stWidgetLabel"] {
  display: none;
}

.st-key-main_nav [data-baseweb="button-group"] {
  width: 100%;
  gap: .25rem;
}

.st-key-main_nav button {
  min-width: 0;
  min-height: 2.75rem;
  padding: .35rem .15rem;
  border: 0;
  border-radius: 12px !important;
  font-size: .78rem;
  font-weight: 760;
}

.st-key-main_nav button[aria-pressed="true"] {
  color: var(--wm-orange);
  background: var(--wm-orange-soft);
}

@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    scroll-behavior: auto !important;
    animation-duration: .01ms !important;
    transition-duration: .01ms !important;
  }
}
</style>
"""


def escaped(value: Any, fallback: str = "정보 없음") -> str:
    """Escape public data before inserting it into small HTML fragments."""

    text = str(value).strip() if value is not None else ""
    return html.escape(text or fallback)


@st.cache_data(show_spinner=False)
def cached_public_data(data_dir: str) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    """Cache bundled public JSON only; secrets are never arguments or outputs."""

    return core.load_app_data(Path(data_dir))


def safe_groq_settings() -> tuple[str | None, str]:
    """Read optional server-side secrets without exposing them to the browser."""

    try:
        api_key = st.secrets.get("GROQ_API_KEY")
        model = st.secrets.get("GROQ_MODEL")
    except Exception:
        api_key = None
        model = None

    if not api_key:
        api_key = os.environ.get("GROQ_API_KEY")
    if not model:
        model = os.environ.get("GROQ_MODEL")

    clean_key = api_key.strip() if isinstance(api_key, str) else ""
    return clean_key or None, core.resolve_groq_model(model)


def ensure_session_state(restaurants: Sequence[Mapping[str, Any]]) -> None:
    names = core.unique_food_names(restaurants)
    initial_reel = names[:3] if len(names) >= 3 else ["비빔밥", "칼국수", "돼지국밥"]
    defaults: dict[str, Any] = {
        "last_mood": "",
        "mood_profile": None,
        "mood_restaurant": None,
        "excluded_families": [],
        "random_restaurant": None,
        "random_reel": initial_reel,
        "reduce_motion": False,
        "search_limit": SEARCH_PAGE_SIZE,
        "search_signature": "",
    }
    for key, value in defaults.items():
        if key not in st.session_state:
            st.session_state[key] = value


def render_brand() -> None:
    st.markdown(
        """
        <div class="wm-brand">
          <span class="wm-wordmark">WEMEMBER</span>
          <span class="wm-knot" aria-hidden="true">● ● ●</span>
        </div>
        """,
        unsafe_allow_html=True,
    )


def create_mood_recommendation(
    restaurants: Sequence[Mapping[str, Any]],
    mood: str,
    excluded_families: Sequence[str],
) -> bool:
    """Update the persisted recommendation and return whether it succeeded."""

    api_key, model = safe_groq_settings()
    profile = core.recommend_mood(
        mood,
        excluded_families,
        api_key=api_key,
        model=model,
    )
    restaurant = core.choose_restaurant(
        restaurants,
        profile,
        excluded_families,
    )
    if restaurant is None:
        return False
    st.session_state.last_mood = mood
    st.session_state.mood_profile = profile
    st.session_state.mood_restaurant = restaurant
    st.session_state.excluded_families = list(excluded_families)
    return True


def render_detail_list(restaurant: Mapping[str, Any]) -> None:
    allergens = restaurant.get("allergens")
    allergy_text = (
        ", ".join(str(value) for value in allergens)
        if isinstance(allergens, list) and allergens
        else "알레르기 정보는 매장에 확인해 주세요."
    )
    rows = (
        ("지역 이야기", restaurant.get("culturalNote")),
        ("가격", restaurant.get("priceRange")),
        ("영업시간", restaurant.get("hours")),
        ("전화번호", restaurant.get("phone")),
        ("알레르기", allergy_text),
    )
    markup = "".join(
        f"<dt>{escaped(label)}</dt><dd>{escaped(value)}</dd>"
        for label, value in rows
    )
    st.markdown(
        f'<dl class="wm-detail">{markup}</dl>',
        unsafe_allow_html=True,
    )


def render_mood_result(
    restaurants: Sequence[Mapping[str, Any]],
) -> None:
    restaurant = st.session_state.mood_restaurant
    profile = st.session_state.mood_profile
    if not isinstance(restaurant, Mapping) or not isinstance(profile, Mapping):
        return

    family = restaurant.get("foodFamily")
    image_path = core.image_path_for_family(family)
    source = profile.get("source")
    source_text = (
        "Groq AI가 입력한 기분을 바탕으로 추천했어요."
        if source == "groq"
        else "Groq 연결 없이 상황별 맛 규칙으로 추천했어요."
    )

    with st.container(border=True):
        st.image(
            str(image_path),
            caption="대표 음식 예시 이미지",
            width="stretch",
        )
        st.markdown(
            (
                f'<p class="wm-eyeline">{escaped(restaurant.get("region"), "지역 한식")}</p>'
                f'<div class="wm-food-title">{escaped(restaurant.get("representativeFood"), "지역 한식")}</div>'
            ),
            unsafe_allow_html=True,
        )
        tags = [
            tag
            for tag in profile.get("tasteTags", [])
            if tag in core.TASTE_LABELS
        ]
        tag_markup = "".join(
            f'<span class="wm-tag">{escaped(core.TASTE_LABELS[tag])}</span>'
            for tag in tags
        )
        st.markdown(
            f'<div class="wm-tag-row">{tag_markup}</div>',
            unsafe_allow_html=True,
        )
        st.write(profile.get("reason") or "오늘 마음에 잘 어울리는 한 끼예요.")
        st.markdown(
            f'<div class="wm-source"><strong>추천 방식</strong> · {escaped(source_text)}</div>',
            unsafe_allow_html=True,
        )
        st.markdown(
            (
                '<div class="wm-restaurant">'
                f'<strong>{escaped(restaurant.get("name"))}</strong>'
                f'<span>{escaped(restaurant.get("address"))}</span>'
                "</div>"
            ),
            unsafe_allow_html=True,
        )
        with st.expander("음식과 매장 정보"):
            render_detail_list(restaurant)
        st.link_button(
            "네이버 지도에서 보기",
            core.naver_map_url(restaurant),
            width="stretch",
        )
        if st.button(
            "다른 계열 음식",
            key="different_family",
            width="stretch",
        ):
            current_family = restaurant.get("foodFamily")
            excluded = core.normalize_excluded_families(
                [
                    *st.session_state.excluded_families,
                    current_family,
                ]
            )
            available = {
                item.get("foodFamily")
                for item in core.eligible_restaurants(restaurants)
                if item.get("foodFamily") not in excluded
            }
            if not available:
                excluded = core.normalize_excluded_families([current_family])
            with st.spinner("새로운 음식 계열을 찾고 있어요…"):
                succeeded = create_mood_recommendation(
                    restaurants,
                    st.session_state.last_mood,
                    excluded,
                )
            if succeeded:
                st.rerun()
            st.error("다른 음식 계열을 찾지 못했어요.")


def render_mood_page(restaurants: Sequence[Mapping[str, Any]]) -> None:
    st.title("오늘 마음은 어떠세요?")
    st.markdown(
        '<p class="wm-subtitle">마음을 적으면 어울리는 지역 한식 한 끼를 골라드려요.</p>',
        unsafe_allow_html=True,
    )
    mood = st.text_area(
        "기분을 자유롭게 적어주세요",
        key="mood_input",
        max_chars=300,
        height=132,
        placeholder="예: 오늘은 조금 지치고 따뜻한 위로가 필요해요.",
        help="이름, 전화번호, 상세 주소 같은 개인정보는 적지 마세요.",
        width="stretch",
    )
    if st.button(
        "한 끼 추천받기",
        type="primary",
        key="recommend_mood",
        width="stretch",
    ):
        try:
            normalized_mood = core.validate_mood(mood)
        except ValueError as error:
            st.error(str(error))
        else:
            with st.spinner("마음에 어울리는 지역 한 끼를 찾고 있어요…"):
                succeeded = create_mood_recommendation(
                    restaurants,
                    normalized_mood,
                    [],
                )
            if not succeeded:
                st.error("지금 추천 가능한 식당을 찾지 못했어요.")

    st.caption(
        "Groq가 연결된 경우 입력한 기분 문장은 추천을 위해 전송되지만 "
        "이 앱은 원문을 저장하거나 로그에 남기지 않습니다. "
        "이름·전화번호·상세 주소는 적지 마세요. 위치와 식당 정보는 전송하지 않습니다."
    )
    render_mood_result(restaurants)


def reel_markup(before: str, current: str, after: str) -> str:
    return (
        '<div class="wm-reel" aria-live="polite">'
        f"<span>{escaped(before)}</span>"
        f"<strong>{escaped(current)}</strong>"
        f"<span>{escaped(after)}</span>"
        "</div>"
    )


def animate_random_reel(
    placeholder: Any,
    food_names: Sequence[str],
    target_name: str,
) -> list[str]:
    """Render an accelerating/decelerating reel for a full 2.5 seconds."""

    names = list(food_names) if len(food_names) >= 3 else [
        "비빔밥",
        "칼국수",
        "돼지국밥",
    ]
    start = time.monotonic()
    deadline = start + RANDOM_DURATION_SECONDS
    index = random.SystemRandom().randrange(len(names))

    while time.monotonic() < deadline:
        index = (index + 1) % len(names)
        before = names[(index - 1) % len(names)]
        current = names[index]
        after = names[(index + 1) % len(names)]
        placeholder.markdown(
            reel_markup(before, current, after),
            unsafe_allow_html=True,
        )
        progress = min(
            1.0,
            (time.monotonic() - start) / RANDOM_DURATION_SECONDS,
        )
        delay = 0.055 + (progress**3) * 0.19
        remaining = deadline - time.monotonic()
        if remaining > 0:
            time.sleep(min(delay, remaining))

    target_index = names.index(target_name) if target_name in names else 0
    final_values = [
        names[(target_index - 1) % len(names)],
        target_name,
        names[(target_index + 1) % len(names)],
    ]
    placeholder.markdown(
        reel_markup(*final_values),
        unsafe_allow_html=True,
    )
    return final_values


def render_random_result(restaurant: Mapping[str, Any]) -> None:
    with st.container(border=True):
        st.image(
            str(core.image_path_for_family(restaurant.get("foodFamily"))),
            caption="대표 음식 예시 이미지",
            width="stretch",
        )
        st.markdown(
            (
                f'<p class="wm-eyeline">{escaped(restaurant.get("region"), "지역 한식")}</p>'
                f'<div class="wm-food-title">{escaped(restaurant.get("name"))}</div>'
                f'<p class="wm-search-food">{escaped(restaurant.get("representativeFood"))}</p>'
            ),
            unsafe_allow_html=True,
        )
        st.write(restaurant.get("description") or "지역의 한 끼를 만나보세요.")
        st.markdown(
            (
                '<div class="wm-restaurant">'
                f'<strong>{escaped(restaurant.get("address"))}</strong>'
                "<span>거리 정보 대신 선택한 지역과 주소를 안내해요.</span>"
                "</div>"
            ),
            unsafe_allow_html=True,
        )
        with st.expander("매장 정보"):
            render_detail_list(restaurant)
        st.link_button(
            "네이버 지도에서 보기",
            core.naver_map_url(restaurant),
            width="stretch",
        )


def render_random_page(restaurants: Sequence[Mapping[str, Any]]) -> None:
    st.title("오늘은 뭘 먹을까?")
    st.markdown(
        '<p class="wm-subtitle">고민은 잠깐, 맛있는 우연을 만나보세요.</p>',
        unsafe_allow_html=True,
    )
    values = list(st.session_state.random_reel)
    if len(values) < 3:
        values = ["비빔밥", "칼국수", "돼지국밥"]
    reel = st.empty()
    reel.markdown(reel_markup(*values[:3]), unsafe_allow_html=True)
    reduce_motion = st.toggle(
        "움직임 줄이기",
        key="reduce_motion",
        help="켜면 음식명이 돌아가는 2.5초 효과 없이 결과를 바로 보여줘요.",
    )

    if st.button(
        "랜덤 찾기",
        type="primary",
        key="random_pick",
        width="stretch",
    ):
        target = core.choose_random_restaurant(restaurants)
        if target is None:
            st.error("랜덤 추천이 가능한 식당이 아직 없어요.")
        else:
            target_name = str(target.get("representativeFood") or "지역 한식")
            food_names = core.unique_food_names(restaurants)
            if reduce_motion:
                target_index = food_names.index(target_name)
                final_values = [
                    food_names[(target_index - 1) % len(food_names)],
                    target_name,
                    food_names[(target_index + 1) % len(food_names)],
                ]
                reel.markdown(
                    reel_markup(*final_values),
                    unsafe_allow_html=True,
                )
            else:
                final_values = animate_random_reel(
                    reel,
                    food_names,
                    target_name,
                )
            st.session_state.random_reel = final_values
            st.session_state.random_restaurant = target

    if isinstance(st.session_state.random_restaurant, Mapping):
        render_random_result(st.session_state.random_restaurant)


def render_search_result(restaurant: Mapping[str, Any]) -> None:
    label = (
        f"{restaurant.get('name') or '이름 정보 없음'}"
        f"  ·  {restaurant.get('representativeFood') or '대표 음식 정보 없음'}"
    )
    with st.expander(label):
        st.image(
            str(core.image_path_for_family(restaurant.get("foodFamily"))),
            caption="대표 음식 예시 이미지",
            width="stretch",
        )
        st.write(restaurant.get("description") or "식당 소개 정보가 없어요.")
        rows = (
            ("지역", restaurant.get("region")),
            ("주소", restaurant.get("address")),
            ("가격", restaurant.get("priceRange")),
            ("영업시간", restaurant.get("hours")),
            ("전화번호", restaurant.get("phone")),
        )
        markup = "".join(
            f"<dt>{escaped(label_text)}</dt><dd>{escaped(value)}</dd>"
            for label_text, value in rows
        )
        st.markdown(
            f'<dl class="wm-detail">{markup}</dl>',
            unsafe_allow_html=True,
        )
        st.link_button(
            "네이버 지도에서 보기",
            core.naver_map_url(restaurant),
            width="stretch",
        )


def render_search_page(restaurants: Sequence[Mapping[str, Any]]) -> None:
    st.title("식당 찾기")
    st.markdown(
        '<p class="wm-subtitle">음식·식당·소개·주소를 한 번에 검색해보세요.</p>',
        unsafe_allow_html=True,
    )
    query = st.text_input(
        "통합 검색",
        key="restaurant_query",
        placeholder="예: 추어탕, 부산, 시장",
        width="stretch",
    )
    regions = ["전체 지역", *core.regions_for(restaurants)]
    selected_region = st.selectbox(
        "지역 필터",
        regions,
        key="restaurant_region",
        width="stretch",
    )
    region = "" if selected_region == "전체 지역" else selected_region
    signature = f"{core.normalize_search(query)}|{region}"
    if signature != st.session_state.search_signature:
        st.session_state.search_signature = signature
        st.session_state.search_limit = SEARCH_PAGE_SIZE

    matches = core.filter_restaurants(
        restaurants,
        query=query,
        region=region,
    )
    visible = matches[: st.session_state.search_limit]
    st.markdown(
        (
            '<div class="wm-search-meta">'
            f"<span>식당 {len(matches):,}곳</span>"
            f"<span>{escaped(region, '전체 지역')}</span>"
            "</div>"
        ),
        unsafe_allow_html=True,
    )

    if not matches:
        st.info("검색 결과가 없어요. 다른 음식이나 지역으로 검색해 보세요.")
        return

    for restaurant in visible:
        render_search_result(restaurant)

    remaining = len(matches) - len(visible)
    if remaining > 0 and st.button(
        f"더 보기 ({remaining:,}곳 남음)",
        key="load_more",
        width="stretch",
    ):
        st.session_state.search_limit += SEARCH_PAGE_SIZE
        st.rerun()


def render_profile_page() -> None:
    st.title("내 정보")
    st.markdown(
        '<p class="wm-subtitle">WEMEMBER가 정보를 다루는 방식을 확인하세요.</p>',
        unsafe_allow_html=True,
    )
    st.markdown(
        """
        <div class="wm-privacy">
          <strong>정확한 위치를 수집하지 않아요</strong>
          <p>브라우저 위치 권한을 요청하지 않으며, 지역 필터는 사용자가 직접 고릅니다.
          선택한 지역과 식당 정보도 Groq에 보내지 않습니다.</p>
        </div>
        """,
        unsafe_allow_html=True,
    )

    with st.container(border=True):
        st.subheader("AI 추천에 사용하는 정보")
        st.markdown(
            """
            - Groq가 연결된 경우 입력한 기분 문장은 한 번의 추천 요청에 사용합니다.
            - 입력 원문은 이 앱이 저장하거나 로그에 남기지 않습니다.
            - 이름, 연락처, 상세 주소는 입력하지 마세요.
            - 정확한 위치와 식당 데이터는 Groq에 전달하지 않습니다.
            - API 키는 Streamlit Secrets에서 서버 측으로만 읽으며 화면에 노출하지 않습니다.
            """
        )
        api_key, _ = safe_groq_settings()
        if api_key:
            st.success("Groq AI 추천이 연결되어 있어요.", icon="✅")
        else:
            st.info(
                "Groq 키가 없어 안전한 규칙 기반 추천으로 동작 중이에요.",
                icon="ℹ️",
            )

    with st.container(border=True):
        st.subheader("계정과 입점 신청")
        st.write(
            "현재 버전은 로그인 없이 사용할 수 있어요. "
            "계정 기능과 식당 입점 신청은 추후 제공할 예정입니다."
        )


def main() -> None:
    st.set_page_config(
        page_title="WEMEMBER — 오늘의 지역 한식",
        page_icon="🍚",
        layout="centered",
        initial_sidebar_state="collapsed",
    )
    st.markdown(APP_CSS, unsafe_allow_html=True)

    try:
        restaurants, _foods = cached_public_data(str(core.DATA_DIR))
    except core.DataLoadError:
        st.error("식당 데이터를 불러오지 못했어요. 저장소의 public/data를 확인해 주세요.")
        st.stop()

    ensure_session_state(restaurants)

    with st.container(width=430):
        render_brand()
        active_page = st.pills(
            "주요 메뉴",
            NAV_ITEMS,
            default=NAV_ITEMS[0],
            selection_mode="single",
            key="main_nav",
            label_visibility="collapsed",
            width="stretch",
        )
        active_page = active_page or NAV_ITEMS[0]

        if active_page == "기분추천":
            render_mood_page(restaurants)
        elif active_page == "랜덤":
            render_random_page(restaurants)
        elif active_page == "식당검색":
            render_search_page(restaurants)
        else:
            render_profile_page()

        st.markdown(
            '<div class="wm-bottom-spacer" aria-hidden="true"></div>',
            unsafe_allow_html=True,
        )


if __name__ == "__main__":
    main()
