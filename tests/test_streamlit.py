from __future__ import annotations

import json
import random
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch
from urllib.parse import unquote

from streamlit.testing.v1 import AppTest

import streamlit_core as core


PROJECT_ROOT = Path(__file__).resolve().parents[1]


class StreamlitCoreTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.restaurants, cls.foods = core.load_app_data()

    def test_public_data_and_recommendation_pool(self) -> None:
        self.assertEqual(len(self.restaurants), 245)
        self.assertEqual(len(core.eligible_restaurants(self.restaurants)), 133)
        self.assertGreater(len(self.foods), 50)

    def test_rule_recommendation_respects_excluded_family(self) -> None:
        profile = core.create_rule_profile(
            "오늘은 춥고 지쳐서 따뜻한 위로가 필요해요.",
            ["soup"],
        )

        self.assertIn("warmSoup", profile["tasteTags"])
        self.assertNotIn("soup", profile["rankedFoodFamilies"])
        chosen = core.choose_restaurant(
            self.restaurants,
            profile,
            ["soup"],
            rng=random.Random(7),
        )
        self.assertIsNotNone(chosen)
        self.assertNotEqual(chosen["foodFamily"], "soup")

    def test_search_spans_food_name_description_address_and_region(self) -> None:
        self.assertTrue(
            any(
                restaurant["representativeFood"] == "추어탕"
                for restaurant in core.filter_restaurants(
                    self.restaurants,
                    query="추어탕",
                )
            )
        )
        self.assertTrue(
            all(
                restaurant["region"] == "부산광역시"
                for restaurant in core.filter_restaurants(
                    self.restaurants,
                    region="부산광역시",
                )
            )
        )

    def test_naver_map_url_searches_only_the_address(self) -> None:
        url = core.naver_map_url(
            {
                "name": "테스트 식당",
                "address": "경상남도 합천군 문화로 29",
            }
        )
        decoded_url = unquote(url)

        self.assertEqual(
            decoded_url,
            "https://map.naver.com/p/search/경상남도 합천군 문화로 29",
        )
        self.assertNotIn("테스트 식당", decoded_url)

    def test_groq_request_uses_mood_and_strict_allowlisted_schema(self) -> None:
        captured: dict[str, object] = {}

        class FakeCompletions:
            def create(self, **kwargs: object) -> SimpleNamespace:
                captured.update(kwargs)
                content = json.dumps(
                    {
                        "tasteTags": ["warmSoup"],
                        "rankedFoodFamilies": ["soup", "stew"],
                        "reason": "따뜻한 국물이 오늘 마음을 포근하게 달래 줄 거예요.",
                    },
                    ensure_ascii=False,
                )
                return SimpleNamespace(
                    choices=[
                        SimpleNamespace(
                            message=SimpleNamespace(content=content),
                        )
                    ]
                )

        class FakeGroq:
            def __init__(self, **_kwargs: object) -> None:
                self.chat = SimpleNamespace(completions=FakeCompletions())

        mood = "비 오는 날이라 따뜻한 위로가 필요해요."
        with patch("groq.Groq", FakeGroq):
            result = core.request_groq_profile(
                mood,
                [],
                api_key="test-key",
            )

        self.assertEqual(result["source"], "groq")
        self.assertEqual(captured["model"], core.DEFAULT_GROQ_MODEL)
        response_format = captured["response_format"]
        self.assertTrue(response_format["json_schema"]["strict"])
        user_payload = json.loads(captured["messages"][1]["content"])
        self.assertEqual(user_payload["mood"], mood)
        self.assertNotIn("location", user_payload)
        self.assertNotIn("restaurant", user_payload)


class StreamlitAppSmokeTests(unittest.TestCase):
    def test_app_renders_without_secrets_or_runtime_exception(self) -> None:
        app = AppTest.from_file(PROJECT_ROOT / "streamlit_app.py")
        app.run(timeout=30)

        self.assertEqual(list(app.exception), [])
        self.assertTrue(any("오늘 마음은 어떠세요?" in title.value for title in app.title))


if __name__ == "__main__":
    unittest.main()
