"""Pure data and recommendation helpers for the WEMEMBER Streamlit app.

The module intentionally has no Streamlit dependency.  It can be syntax-checked
or unit-tested without starting a web server, and it never reads local secret
files or environment variables.
"""

from __future__ import annotations

import json
import random
import re
import unicodedata
from pathlib import Path
from typing import Any, Iterable, Mapping, Sequence
from urllib.parse import quote


PROJECT_ROOT = Path(__file__).resolve().parent
DATA_DIR = PROJECT_ROOT / "public" / "data"
ASSET_DIR = PROJECT_ROOT / "public" / "assets"

TASTE_TAGS = (
    "spicy",
    "warmSoup",
    "hearty",
    "chewy",
    "crispy",
    "light",
)

TASTE_LABELS = {
    "spicy": "매콤함",
    "warmSoup": "따뜻한 국물",
    "hearty": "든든함",
    "chewy": "쫄깃한 식감",
    "crispy": "바삭함",
    "light": "담백함",
}

FOOD_FAMILIES = (
    "soup",
    "stew",
    "noodle",
    "rice",
    "grilled",
    "fried",
    "pancake",
    "dumpling",
    "riceCake",
    "porridge",
    "meat",
    "seafood",
    "vegetable",
    "fermented",
    "other",
)
RECOMMENDABLE_FAMILIES = tuple(
    family for family in FOOD_FAMILIES if family != "other"
)

FAMILY_LABELS = {
    "soup": "국·탕",
    "stew": "찌개·전골",
    "noodle": "면",
    "rice": "밥",
    "grilled": "구이",
    "fried": "튀김",
    "pancake": "전·부침",
    "dumpling": "만두",
    "riceCake": "떡",
    "porridge": "죽",
    "meat": "고기",
    "seafood": "해산물",
    "vegetable": "나물·채소",
    "fermented": "발효 음식",
    "other": "지역 음식",
}

FAMILY_IMAGE_FILES = {
    "soup": "food-soup.png",
    "stew": "food-stew.png",
    "porridge": "food-soup.png",
    "rice": "food-rice.png",
    "noodle": "food-noodle.png",
    "vegetable": "food-rice.png",
    "fermented": "food-rice.png",
    "pancake": "food-jeon.png",
    "fried": "food-fried.png",
    "dumpling": "food-dumpling.png",
    "riceCake": "food-ricecake.png",
    "grilled": "food-meat.png",
    "meat": "food-meat.png",
    "seafood": "food-jeon.png",
    "other": "food-rice.png",
}

DEFAULT_GROQ_MODEL = "openai/gpt-oss-20b"
ALLOWED_GROQ_MODELS = (
    DEFAULT_GROQ_MODEL,
    "openai/gpt-oss-120b",
)

TASTE_KEYWORDS = {
    "spicy": (
        "스트레스",
        "짜증",
        "화가",
        "화나",
        "분노",
        "답답",
        "지루",
        "매콤",
        "매운",
        "얼큰",
        "기분 전환",
    ),
    "warmSoup": (
        "피곤",
        "비 오",
        "비가",
        "장마",
        "추워",
        "추운",
        "쌀쌀",
        "위로",
        "외로",
        "우울",
        "슬프",
        "따뜻",
        "국물",
        "지쳤",
        "지친",
    ),
    "hearty": (
        "배고",
        "허기",
        "운동",
        "공부",
        "야근",
        "일을 오래",
        "에너지",
        "든든",
        "굶",
        "힘이 없",
    ),
    "chewy": (
        "심심",
        "입이 심심",
        "간식",
        "쫄깃",
        "씹",
        "출출",
    ),
    "crispy": (
        "스트레스",
        "기분 전환",
        "특별",
        "바삭",
        "신나",
        "재미",
        "색다른",
    ),
    "light": (
        "피곤",
        "속이",
        "속 불편",
        "소화",
        "건강",
        "가볍",
        "부담",
        "담백",
        "아프",
        "회복",
        "컨디션",
    ),
}

FAMILY_PREFERENCES = {
    "spicy": ("stew", "fried", "riceCake", "meat", "seafood", "rice"),
    "warmSoup": ("soup", "stew", "porridge", "noodle", "dumpling"),
    "hearty": ("rice", "meat", "grilled", "stew", "noodle", "dumpling"),
    "chewy": ("riceCake", "noodle", "dumpling", "seafood"),
    "crispy": ("fried", "pancake", "grilled"),
    "light": ("porridge", "soup", "vegetable", "fermented", "seafood"),
}

TASTE_REASONS = {
    "spicy": "매콤한 자극이 답답하거나 지루한 기분을 환기하기 좋아요.",
    "warmSoup": "따뜻한 국물이 몸과 마음을 편안하게 달래는 한 끼가 될 수 있어요.",
    "hearty": "든든한 음식이 포만감과 필요한 에너지를 채우는 데 잘 어울려요.",
    "chewy": "쫄깃한 식감이 오래 씹는 재미와 만족감을 더해 줘요.",
    "crispy": "바삭한 소리와 식감으로 한 끼의 분위기를 산뜻하게 바꿀 수 있어요.",
    "light": "자극이 적고 담백한 음식이라 편안하게 먹기 좋아요.",
}


class DataLoadError(RuntimeError):
    """Raised when bundled public data is missing or malformed."""


class ModelResponseError(RuntimeError):
    """Raised when Groq returns a result outside the strict allowlist."""


def load_app_data(
    data_dir: str | Path = DATA_DIR,
) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    """Load only the bundled, non-secret JSON files used by the public app."""

    directory = Path(data_dir)
    try:
        restaurants_value = json.loads(
            (directory / "restaurants.json").read_text(encoding="utf-8")
        )
        foods_value = json.loads(
            (directory / "foods.json").read_text(encoding="utf-8")
        )
    except (OSError, json.JSONDecodeError) as error:
        raise DataLoadError("공개 식당 데이터를 불러오지 못했습니다.") from error

    foods = foods_value.get("foods") if isinstance(foods_value, dict) else None
    if not isinstance(restaurants_value, list) or not isinstance(foods, list):
        raise DataLoadError("공개 식당 데이터 형식이 올바르지 않습니다.")
    if not restaurants_value:
        raise DataLoadError("등록된 식당 데이터가 없습니다.")

    return restaurants_value, foods


def validate_mood(value: Any) -> str:
    """Return a trimmed mood or raise a user-safe validation error."""

    mood = value.strip() if isinstance(value, str) else ""
    if not 2 <= len(mood) <= 300:
        raise ValueError("기분을 2자 이상 300자 이하로 적어 주세요.")
    return mood


def normalize_excluded_families(values: Iterable[Any] | None) -> list[str]:
    """Keep unique, recommendable food-family IDs in their input order."""

    normalized: list[str] = []
    for value in values or ():
        if (
            isinstance(value, str)
            and value in RECOMMENDABLE_FAMILIES
            and value not in normalized
        ):
            normalized.append(value)
    return normalized


def infer_taste_tags(mood: str) -> list[str]:
    """Infer broad, non-identifying taste signals locally from a mood."""

    normalized = unicodedata.normalize("NFKC", mood).casefold()
    scored: list[tuple[int, int, str]] = []
    for index, tag in enumerate(TASTE_TAGS):
        score = sum(
            1
            for keyword in TASTE_KEYWORDS[tag]
            if keyword.casefold() in normalized
        )
        if score:
            scored.append((-score, index, tag))

    if not scored:
        return ["hearty", "light"]
    scored.sort()
    return [tag for _, _, tag in scored[:2]]


def rank_food_families(
    taste_tags: Sequence[str],
    excluded_families: Iterable[str] | None = None,
) -> list[str]:
    """Rank allowlisted families using the same weighted rules as the web app."""

    excluded = set(normalize_excluded_families(excluded_families))
    scores: dict[str, int] = {}
    for tag in taste_tags:
        preferences = FAMILY_PREFERENCES.get(tag, ())
        for index, family in enumerate(preferences):
            if family not in excluded:
                scores[family] = scores.get(family, 0) + len(preferences) - index

    ranked = sorted(
        scores,
        key=lambda family: (
            -scores[family],
            RECOMMENDABLE_FAMILIES.index(family),
        ),
    )
    for family in RECOMMENDABLE_FAMILIES:
        if family not in excluded and family not in ranked:
            ranked.append(family)
        if len(ranked) >= 5:
            break
    return ranked[:5]


def _friendly_reason(taste_tags: Sequence[str]) -> str:
    labels = [TASTE_LABELS[tag] for tag in taste_tags if tag in TASTE_LABELS]
    reasons = [TASTE_REASONS[tag] for tag in taste_tags if tag in TASTE_REASONS]
    if reasons:
        return " ".join(reasons)
    label_text = "과 ".join(labels) or "편안한 맛"
    return f"{label_text}이 느껴지는 한 끼가 오늘 마음에 잘 어울려요."


def create_rule_profile(
    mood: str,
    excluded_families: Iterable[str] | None = None,
) -> dict[str, Any]:
    """Create a complete local fallback without any network request."""

    normalized_mood = validate_mood(mood)
    excluded = normalize_excluded_families(excluded_families)
    if len(excluded) >= len(RECOMMENDABLE_FAMILIES):
        excluded = []
    taste_tags = infer_taste_tags(normalized_mood)
    return {
        "tasteTags": taste_tags,
        "rankedFoodFamilies": rank_food_families(taste_tags, excluded),
        "reason": _friendly_reason(taste_tags),
        "source": "rule",
    }


def build_groq_json_schema(
    excluded_families: Iterable[str] | None = None,
) -> dict[str, Any]:
    """Build Groq's strict Structured Outputs schema."""

    excluded = set(normalize_excluded_families(excluded_families))
    available = [
        family
        for family in RECOMMENDABLE_FAMILIES
        if family not in excluded
    ]
    if not available:
        available = list(RECOMMENDABLE_FAMILIES)

    return {
        "name": "mood_food_recommendation",
        "strict": True,
        "schema": {
            "type": "object",
            "properties": {
                "tasteTags": {
                    "type": "array",
                    "items": {"type": "string", "enum": list(TASTE_TAGS)},
                    "minItems": 1,
                    "maxItems": 3,
                },
                "rankedFoodFamilies": {
                    "type": "array",
                    "items": {"type": "string", "enum": available},
                    "minItems": 1,
                    "maxItems": min(5, len(available)),
                },
                "reason": {
                    "type": "string",
                    "minLength": 1,
                    "maxLength": 240,
                },
            },
            "required": [
                "tasteTags",
                "rankedFoodFamilies",
                "reason",
            ],
            "additionalProperties": False,
        },
    }


def validate_model_profile(
    value: Any,
    excluded_families: Iterable[str] | None = None,
) -> dict[str, Any]:
    """Validate Groq output again after schema validation at the API boundary."""

    if not isinstance(value, dict):
        raise ModelResponseError("AI 추천 형식이 올바르지 않습니다.")
    required = {"tasteTags", "rankedFoodFamilies", "reason"}
    if set(value) != required:
        raise ModelResponseError("AI 추천 필드가 올바르지 않습니다.")

    taste_tags = value.get("tasteTags")
    ranked_families = value.get("rankedFoodFamilies")
    reason = value.get("reason")
    excluded = set(normalize_excluded_families(excluded_families))
    if (
        not isinstance(taste_tags, list)
        or not 1 <= len(taste_tags) <= 3
        or len(set(taste_tags)) != len(taste_tags)
        or any(tag not in TASTE_TAGS for tag in taste_tags)
    ):
        raise ModelResponseError("AI 맛 신호가 허용 범위를 벗어났습니다.")
    if (
        not isinstance(ranked_families, list)
        or not 1 <= len(ranked_families) <= 5
        or len(set(ranked_families)) != len(ranked_families)
        or any(
            family not in RECOMMENDABLE_FAMILIES or family in excluded
            for family in ranked_families
        )
    ):
        raise ModelResponseError("AI 음식 계열이 허용 범위를 벗어났습니다.")
    if not isinstance(reason, str) or not 1 <= len(reason.strip()) <= 240:
        raise ModelResponseError("AI 추천 이유가 올바르지 않습니다.")

    return {
        "tasteTags": list(taste_tags),
        "rankedFoodFamilies": list(ranked_families),
        "reason": reason.strip(),
        "source": "groq",
    }


def resolve_groq_model(value: Any) -> str:
    """Return only a model explicitly allowlisted by this app."""

    return value if value in ALLOWED_GROQ_MODELS else DEFAULT_GROQ_MODEL


def request_groq_profile(
    mood: str,
    excluded_families: Iterable[str] | None,
    *,
    api_key: str,
    model: str = DEFAULT_GROQ_MODEL,
) -> dict[str, Any]:
    """Ask Groq to classify the mood without sending location or restaurant data.

    The mood is sent only for this request and is never cached or logged by this
    app. The UI explicitly asks users not to include identifying information.
    """

    normalized_mood = validate_mood(mood)
    excluded = normalize_excluded_families(excluded_families)
    if len(excluded) >= len(RECOMMENDABLE_FAMILIES):
        excluded = []
    # Imported lazily so the rule fallback remains usable during lightweight
    # local checks that do not install the deployment dependencies.
    from groq import Groq

    client = Groq(
        api_key=api_key,
        timeout=8.0,
        max_retries=1,
    )
    completion = client.chat.completions.create(
        model=resolve_groq_model(model),
        messages=[
            {
                "role": "system",
                "content": (
                    "당신은 한국 지역 한식의 맛 계열을 고르는 추천 도우미입니다. "
                    "사용자의 기분 문장에서 어울리는 맛 태그와 음식 계열을 고르세요. "
                    "개인 신원이나 위치는 추측하지 마세요. 식당명, 주소, 전화번호, "
                    "가격, 영업시간, 알레르기 정보를 만들지 마세요. "
                    "reason은 다정한 한국어 1~2문장, 240자 이하로 작성하세요."
                ),
            },
            {
                "role": "user",
                "content": json.dumps(
                    {
                        "mood": normalized_mood,
                        "excludedFoodFamilies": excluded,
                        "allowedTasteTags": list(TASTE_TAGS),
                        "allowedFoodFamilies": [
                            family
                            for family in RECOMMENDABLE_FAMILIES
                            if family not in excluded
                        ],
                    },
                    ensure_ascii=False,
                ),
            },
        ],
        response_format={
            "type": "json_schema",
            "json_schema": build_groq_json_schema(excluded),
        },
        temperature=0.2,
        reasoning_effort="low",
        max_completion_tokens=512,
    )

    content = completion.choices[0].message.content
    try:
        parsed = json.loads(content) if isinstance(content, str) else content
    except (TypeError, json.JSONDecodeError) as error:
        raise ModelResponseError("AI가 올바른 JSON을 반환하지 않았습니다.") from error
    return validate_model_profile(parsed, excluded)


def recommend_mood(
    mood: str,
    excluded_families: Iterable[str] | None = None,
    *,
    api_key: str | None = None,
    model: str = DEFAULT_GROQ_MODEL,
) -> dict[str, Any]:
    """Return a Groq profile when available, otherwise a local rule profile."""

    normalized_mood = validate_mood(mood)
    excluded = normalize_excluded_families(excluded_families)
    if isinstance(api_key, str) and api_key.strip():
        try:
            return request_groq_profile(
                normalized_mood,
                excluded,
                api_key=api_key.strip(),
                model=model,
            )
        except Exception:
            # Never log the key, mood, request payload, or upstream response.
            # A private, deterministic local fallback is the expected path.
            pass
    return create_rule_profile(normalized_mood, excluded)


def eligible_restaurants(
    restaurants: Sequence[Mapping[str, Any]],
) -> list[dict[str, Any]]:
    """Return restaurants with enough verified data for recommendations."""

    return [
        dict(restaurant)
        for restaurant in restaurants
        if restaurant.get("recommendationEligible") is True
        and restaurant.get("representativeFood")
        and restaurant.get("foodFamily") in RECOMMENDABLE_FAMILIES
    ]


def choose_restaurant(
    restaurants: Sequence[Mapping[str, Any]],
    profile: Mapping[str, Any],
    excluded_families: Iterable[str] | None = None,
    *,
    rng: random.Random | random.SystemRandom | None = None,
) -> dict[str, Any] | None:
    """Choose one eligible restaurant from the highest-scoring small pool."""

    candidates = eligible_restaurants(restaurants)
    excluded = set(normalize_excluded_families(excluded_families))
    pool = [
        restaurant
        for restaurant in candidates
        if restaurant.get("foodFamily") not in excluded
    ]
    if not pool:
        pool = candidates
    if not pool:
        return None

    ranked_families = profile.get("rankedFoodFamilies", [])
    taste_tags = set(profile.get("tasteTags", []))
    rank_map = {
        family: index
        for index, family in enumerate(ranked_families)
        if family in RECOMMENDABLE_FAMILIES
    }

    scored: list[tuple[int, str, dict[str, Any]]] = []
    for restaurant in pool:
        family = restaurant.get("foodFamily")
        rank = rank_map.get(family, 20)
        tag_matches = len(
            taste_tags.intersection(restaurant.get("tasteTags") or [])
        )
        score = 120 - rank * 20 + tag_matches * 18
        scored.append((score, str(restaurant.get("name") or ""), restaurant))

    scored.sort(key=lambda item: (-item[0], item[1]))
    best_score = scored[0][0]
    finalists = [
        restaurant
        for score, _, restaurant in scored
        if score >= best_score - 5
    ][:4]
    chooser = rng or random.SystemRandom()
    return dict(chooser.choice(finalists))


def choose_random_restaurant(
    restaurants: Sequence[Mapping[str, Any]],
    *,
    rng: random.Random | random.SystemRandom | None = None,
) -> dict[str, Any] | None:
    """Choose a uniformly random eligible restaurant."""

    candidates = eligible_restaurants(restaurants)
    if not candidates:
        return None
    chooser = rng or random.SystemRandom()
    return dict(chooser.choice(candidates))


def unique_food_names(
    restaurants: Sequence[Mapping[str, Any]],
) -> list[str]:
    """Return unique representative-food names in source-data order."""

    names: list[str] = []
    for restaurant in eligible_restaurants(restaurants):
        name = restaurant.get("representativeFood")
        if isinstance(name, str) and name and name not in names:
            names.append(name)
    return names


_HTML_TAG_PATTERN = re.compile(r"<[^>]*>")
_WHITESPACE_PATTERN = re.compile(r"\s+")


def normalize_search(value: Any) -> str:
    """Normalize Korean search text for compact, case-insensitive matching."""

    text = unicodedata.normalize("NFKC", str(value or "")).casefold()
    text = _HTML_TAG_PATTERN.sub("", text)
    return _WHITESPACE_PATTERN.sub("", text)


def filter_restaurants(
    restaurants: Sequence[Mapping[str, Any]],
    *,
    query: str = "",
    region: str = "",
) -> list[dict[str, Any]]:
    """Filter by region and a single query spanning all public text fields."""

    needle = normalize_search(query)
    matches: list[dict[str, Any]] = []
    for restaurant in restaurants:
        if region and restaurant.get("region") != region:
            continue
        haystack = normalize_search(
            " ".join(
                str(restaurant.get(field) or "")
                for field in (
                    "name",
                    "representativeFood",
                    "description",
                    "address",
                    "region",
                )
            )
        )
        if not needle or needle in haystack:
            matches.append(dict(restaurant))

    return sorted(matches, key=lambda restaurant: str(restaurant.get("name") or ""))


def regions_for(
    restaurants: Sequence[Mapping[str, Any]],
) -> list[str]:
    """Return sorted non-empty region labels."""

    return sorted(
        {
            str(restaurant.get("region"))
            for restaurant in restaurants
            if restaurant.get("region")
        }
    )


def image_path_for_family(family: Any) -> Path:
    """Return a bundled representative image, with a safe generic fallback."""

    file_name = FAMILY_IMAGE_FILES.get(str(family), FAMILY_IMAGE_FILES["other"])
    path = ASSET_DIR / file_name
    if path.is_file():
        return path
    return ASSET_DIR / FAMILY_IMAGE_FILES["other"]


def naver_map_url(restaurant: Mapping[str, Any]) -> str:
    """Build a Naver Map search URL without sharing a user's location."""

    query = f"{restaurant.get('name') or ''} {restaurant.get('address') or ''}".strip()
    return f"https://map.naver.com/p/search/{quote(query, safe='')}"
