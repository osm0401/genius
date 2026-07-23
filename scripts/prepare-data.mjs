import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_DIR = path.resolve(SCRIPT_DIR, "..");
const SOURCE_FILE_NAME = "전통 시장(우슐랭) - 시트1.csv";

export const FOOD_FAMILIES = [
  { id: "soup", label: "국·탕" },
  { id: "stew", label: "찌개·찜·전골" },
  { id: "noodle", label: "면" },
  { id: "rice", label: "밥" },
  { id: "grilled", label: "구이" },
  { id: "fried", label: "튀김" },
  { id: "pancake", label: "전" },
  { id: "dumpling", label: "만두" },
  { id: "riceCake", label: "떡" },
  { id: "porridge", label: "죽" },
  { id: "meat", label: "고기 요리" },
  { id: "seafood", label: "해산물 요리" },
  { id: "vegetable", label: "채소 요리" },
  { id: "fermented", label: "발효 음식" },
  { id: "other", label: "기타" },
];

export const TASTE_TAGS = [
  {
    id: "spicy",
    label: "매콤함",
    emoji: "🌶️",
    reason: "강한 자극이 답답하거나 지루한 기분을 전환하는 데 도움을 줄 수 있어요.",
    occasions: ["스트레스를 많이 받을 때", "화가 날 때", "기분 전환이 필요할 때"],
  },
  {
    id: "warmSoup",
    label: "따뜻한 국물",
    emoji: "🍲",
    reason: "따뜻한 온기와 국물이 편안하고 안정적인 느낌을 줄 수 있어요.",
    occasions: ["피곤할 때", "비 오거나 추운 날", "위로받고 싶을 때"],
  },
  {
    id: "hearty",
    label: "든든함",
    emoji: "🍖",
    reason: "포만감을 오래 유지하고 필요한 에너지를 채우는 데 도움을 줄 수 있어요.",
    occasions: ["배가 많이 고플 때", "운동 후", "공부나 일을 오래 했을 때"],
  },
  {
    id: "chewy",
    label: "쫄깃한 식감",
    emoji: "🍡",
    reason: "오래 씹는 재미와 식감이 식사의 만족감을 높여 줘요.",
    occasions: ["심심할 때", "입이 심심할 때", "간식처럼 즐기고 싶을 때"],
  },
  {
    id: "crispy",
    label: "바삭함",
    emoji: "🍗",
    reason: "경쾌한 소리와 식감이 먹는 즐거움과 기분 전환을 더해 줘요.",
    occasions: ["스트레스를 받을 때", "기분을 전환하고 싶을 때", "특별한 음식이 먹고 싶을 때"],
  },
  {
    id: "light",
    label: "담백함",
    emoji: "🥣",
    reason: "자극이 비교적 적어 편안하고 부담 없이 식사하기 좋아요.",
    occasions: ["몸이 피곤할 때", "속이 불편할 때", "건강하게 식사하고 싶을 때"],
  },
];

function food(id, name, foodFamily, tasteTags, culturalNote, ...patterns) {
  return { id, name, foodFamily, tasteTags, culturalNote, patterns };
}

// This is deliberately a small, reviewed catalogue. Generic ingredients such as
// "고기" and broad phrases such as "한식 맛집" are not treated as a menu.
export const FOOD_CATALOG = [
  food(
    "yukhoe-bibimbap",
    "육회비빔밥",
    "rice",
    ["hearty", "chewy"],
    "육회비빔밥은 밥과 나물에 생고기인 육회를 올려 비벼 먹는 음식이며 진주의 향토 음식으로도 알려져 있습니다.",
    /육회\s*비빔밥/u,
  ),
  food(
    "gondre-pot-rice",
    "곤드레돌솥밥",
    "rice",
    ["hearty", "light"],
    "곤드레밥은 말린 곤드레나물을 밥과 함께 지어 먹어 온 산간 지역의 향토 음식입니다.",
    /곤드레\s*돌솥밥/u,
  ),
  food(
    "anchovy-ssambap",
    "멸치쌈밥",
    "rice",
    ["hearty", "light"],
    "멸치쌈밥은 멸치조림을 밥과 함께 잎채소에 싸 먹는 남해안 지역의 향토 음식입니다.",
    /멸치\s*쌈밥/u,
  ),
  food(
    "chungmu-gimbap",
    "충무김밥",
    "rice",
    ["hearty", "chewy"],
    "충무김밥은 통영의 옛 지명인 충무에서 유래한 음식으로, 속 없는 김밥을 반찬과 곁들여 먹습니다.",
    /충무\s*김밥/u,
  ),
  food(
    "dongnae-pajeon",
    "동래파전",
    "pancake",
    ["crispy", "hearty"],
    "동래파전은 부산 동래 지역에서 전해 온 향토 음식으로 파와 해산물을 넉넉히 넣어 부칩니다.",
    /동래(?:\s*할매)?\s*파전/u,
  ),
  food(
    "nakgopsae",
    "낙곱새",
    "stew",
    ["spicy", "hearty", "chewy"],
    "낙곱새는 낙지·곱창·새우를 매콤하게 끓여 먹는 부산 지역의 대표적인 음식입니다.",
    /낙\s*곱\s*새/u,
  ),
  food(
    "pork-rice-soup",
    "돼지국밥",
    "soup",
    ["warmSoup", "hearty", "light"],
    "돼지국밥은 돼지고기와 육수에 밥을 곁들이는 음식으로 부산·경남 지역을 대표하는 국밥으로 자리 잡았습니다.",
    /돼지\s*국밥/u,
  ),
  food(
    "bean-sprout-rice-soup",
    "콩나물국밥",
    "soup",
    ["warmSoup", "hearty", "light"],
    "콩나물국밥은 콩나물과 밥을 뜨거운 국물에 말아 먹는 서민적인 한 끼 음식입니다.",
    /콩나물\s*국밥/u,
  ),
  food(
    "sugure-rice-soup",
    "수구레국밥",
    "soup",
    ["warmSoup", "hearty", "chewy"],
    "수구레국밥은 소가죽 안쪽 부위인 수구레를 넣어 끓이는 영남 지역의 향토 음식입니다.",
    /수구레\s*국밥/u,
  ),
  food(
    "oyster-rice-soup",
    "굴국밥",
    "soup",
    ["warmSoup", "hearty", "light"],
    "굴국밥은 굴과 밥을 따뜻한 국물에 담아 먹는 겨울철 별미입니다.",
    /굴\s*국밥/u,
  ),
  food(
    "beef-rice-soup",
    "소고기국밥",
    "soup",
    ["warmSoup", "hearty"],
    "소고기국밥은 소고기와 채소를 넣어 끓인 국물에 밥을 곁들이는 든든한 음식입니다.",
    /(?:소고기|한우)\s*국밥/u,
  ),
  food(
    "kimchi-rice-soup",
    "김치국밥",
    "soup",
    ["spicy", "warmSoup", "hearty"],
    "김치국밥은 김치와 밥을 함께 끓여 먹는 소박한 가정식이며 경상도에서는 갱시기라고도 부릅니다.",
    /김치\s*국밥|갱시기/u,
  ),
  food(
    "seonji-hangover-soup",
    "선지해장국",
    "soup",
    ["warmSoup", "hearty"],
    "선지해장국은 선지와 채소를 넣어 푹 끓인 국물 음식입니다.",
    /선지\s*해장국/u,
  ),
  food(
    "beef-gomtang",
    "한우양지곰탕",
    "soup",
    ["warmSoup", "hearty", "light"],
    "곰탕은 고기와 뼈를 오래 고아 만든 맑거나 뽀얀 국물 음식입니다.",
    /(?:한우\s*)?양지\s*곰탕/u,
  ),
  food(
    "galbitang",
    "갈비탕",
    "soup",
    ["warmSoup", "hearty", "light"],
    "갈비탕은 소갈비를 오래 끓여 맑고 깊은 국물을 내는 전통적인 탕 음식입니다.",
    /(?:왕\s*)?갈비탕/u,
  ),
  food(
    "chueotang",
    "추어탕",
    "soup",
    ["warmSoup", "hearty"],
    "추어탕은 미꾸라지를 푹 끓여 먹는 전통적인 보양 음식입니다.",
    /추어탕/u,
  ),
  food(
    "gamjatang",
    "감자탕",
    "soup",
    ["spicy", "warmSoup", "hearty"],
    "감자탕은 돼지 등뼈와 채소를 푹 끓여 함께 나누어 먹는 탕 음식입니다.",
    /감자탕/u,
  ),
  food(
    "bokguk",
    "복국",
    "soup",
    ["warmSoup", "light"],
    "복국은 복어를 맑게 끓인 국물 음식으로 부산·경남 지역에서 즐겨 먹습니다.",
    /복국/u,
  ),
  food(
    "fish-soup",
    "어탕",
    "soup",
    ["warmSoup", "hearty"],
    "어탕은 민물고기 등을 푹 끓여 만든 향토 국물 음식입니다.",
    /어탕/u,
  ),
  food(
    "maeuntang",
    "매운탕",
    "soup",
    ["spicy", "warmSoup", "hearty"],
    "매운탕은 생선과 채소를 매콤한 양념에 끓여 먹는 국물 음식입니다.",
    /매운탕/u,
  ),
  food(
    "eel-soup",
    "장어탕",
    "soup",
    ["warmSoup", "hearty"],
    "장어탕은 장어와 채소를 푹 끓여 먹는 남부 지역의 보양 음식입니다.",
    /장어탕/u,
  ),
  food(
    "pollock-soup",
    "명태탕",
    "soup",
    ["spicy", "warmSoup", "hearty"],
    "명태탕은 명태와 채소를 넣어 시원하게 끓이는 생선 탕 음식입니다.",
    /명태탕/u,
  ),
  food(
    "samgyetang",
    "삼계탕",
    "soup",
    ["warmSoup", "hearty", "light"],
    "삼계탕은 어린 닭에 찹쌀과 인삼 등을 넣어 끓이는 대표적인 여름 보양 음식입니다.",
    /삼계탕/u,
  ),
  food(
    "otdak",
    "옻닭",
    "soup",
    ["warmSoup", "hearty"],
    "옻닭은 닭과 옻나무를 함께 끓이는 보양 음식이며 옻 알레르기가 있다면 섭취에 각별한 주의가 필요합니다.",
    /옻닭/u,
  ),
  food(
    "baeksuk",
    "백숙",
    "soup",
    ["warmSoup", "hearty", "light"],
    "백숙은 닭이나 오리를 양념을 많이 하지 않고 물에 푹 삶아 먹는 전통 조리법의 음식입니다.",
    /백숙/u,
  ),
  food(
    "haejangguk",
    "해장국",
    "soup",
    ["warmSoup", "hearty"],
    "해장국은 고기와 채소 등을 넣어 끓인 뜨거운 국물 음식의 한 갈래입니다.",
    /해장국/u,
  ),
  food(
    "gukbap",
    "국밥",
    "soup",
    ["warmSoup", "hearty"],
    "국밥은 국에 밥을 말거나 함께 내어 빠르고 든든하게 먹어 온 생활 음식입니다.",
    /국밥/u,
  ),
  food(
    "agu-jjim",
    "아구찜",
    "stew",
    ["spicy", "hearty", "chewy"],
    "아구찜은 아귀와 콩나물을 매콤하게 쪄 내는 음식으로 마산 지역의 대표 향토 음식으로 알려져 있습니다.",
    /(?:아구|아귀)\s*찜/u,
  ),
  food(
    "pollock-jjim",
    "명태찜",
    "stew",
    ["spicy", "hearty"],
    "명태찜은 명태에 양념을 더해 자작하게 쪄 내는 생선 음식입니다.",
    /명태\s*찜/u,
  ),
  food(
    "kodari-jjim",
    "코다리찜",
    "stew",
    ["spicy", "hearty", "chewy"],
    "코다리찜은 반건조 명태인 코다리를 양념과 함께 조려 내는 음식입니다.",
    /코다리\s*찜/u,
  ),
  food(
    "hwangtae-jjim",
    "황태찜",
    "stew",
    ["spicy", "hearty", "chewy"],
    "황태찜은 말린 명태인 황태에 양념을 더해 촉촉하게 쪄 내는 음식입니다.",
    /황태\s*찜/u,
  ),
  food(
    "galbi-jjim",
    "갈비찜",
    "stew",
    ["hearty", "chewy"],
    "갈비찜은 갈비를 간장 양념과 채소에 부드럽게 익혀 내는 잔치 음식입니다.",
    /갈비\s*찜/u,
  ),
  food(
    "dak-jjim",
    "닭찜",
    "stew",
    ["spicy", "hearty"],
    "닭찜은 닭과 채소를 양념에 푹 익혀 함께 먹는 음식입니다.",
    /(?:닭찜|매운\s*닭찜|(?<!2호점\()닭도리탕|닭볶음탕)/u,
  ),
  food(
    "doenjang-jjigae",
    "된장찌개",
    "fermented",
    ["warmSoup", "hearty", "light"],
    "된장찌개는 콩을 발효한 된장을 풀어 채소와 두부 등을 끓이는 대표적인 가정 음식입니다.",
    /된장\s*찌개/u,
  ),
  food(
    "cheonggukjang",
    "청국장",
    "fermented",
    ["warmSoup", "hearty", "light"],
    "청국장은 짧게 발효한 콩으로 끓이는 찌개이자 오랫동안 이어진 발효 음식입니다.",
    /청국장/u,
  ),
  food(
    "sundubu",
    "순두부찌개",
    "stew",
    ["warmSoup", "hearty", "light"],
    "순두부찌개는 부드러운 순두부를 국물과 함께 끓여 먹는 음식입니다.",
    /순두부(?:\s*찌개)?/u,
  ),
  food(
    "kalguksu",
    "칼국수",
    "noodle",
    ["warmSoup", "hearty"],
    "칼국수는 밀가루 반죽을 칼로 썰어 국물에 삶아 먹는 서민적인 면 음식입니다.",
    /칼국수/u,
  ),
  food(
    "milmyeon",
    "밀면",
    "noodle",
    ["chewy", "light"],
    "밀면은 밀가루 면을 차가운 육수나 양념에 먹는 부산의 대표적인 향토 음식입니다.",
    /밀면/u,
  ),
  food(
    "naengmyeon",
    "냉면",
    "noodle",
    ["chewy", "light"],
    "냉면은 메밀이나 전분으로 만든 면을 찬 육수 또는 양념에 먹는 전통 면 음식입니다.",
    /냉면/u,
  ),
  food(
    "sujebi",
    "수제비",
    "noodle",
    ["warmSoup", "hearty", "chewy"],
    "수제비는 밀가루 반죽을 손으로 떼어 국물에 익혀 먹는 소박한 가정 음식입니다.",
    /수제비/u,
  ),
  food(
    "chonguksu",
    "촌국수",
    "noodle",
    ["warmSoup", "hearty", "light"],
    "촌국수는 소박한 국물과 고명을 곁들여 먹는 지역식 국수의 한 갈래입니다.",
    /촌\s*국수/u,
  ),
  food(
    "guksu",
    "국수",
    "noodle",
    ["warmSoup", "hearty"],
    "국수는 잔치와 일상에서 폭넓게 먹어 온 대표적인 면 음식입니다.",
    /국수/u,
  ),
  food(
    "dolsotbap",
    "돌솥밥",
    "rice",
    ["hearty", "light"],
    "돌솥밥은 뜨거운 돌솥에 밥을 지어 누룽지까지 즐기는 밥상 음식입니다.",
    /돌솥밥/u,
  ),
  food(
    "boribap",
    "보리밥",
    "rice",
    ["hearty", "light"],
    "보리밥은 쌀에 보리를 섞거나 보리로 지어 나물과 함께 먹어 온 생활 음식입니다.",
    /보리밥/u,
  ),
  food(
    "bibimbap",
    "비빔밥",
    "rice",
    ["hearty", "light"],
    "비빔밥은 밥에 여러 나물과 고명을 올려 장과 함께 비벼 먹는 대표적인 한식입니다.",
    /비빔밥/u,
  ),
  food(
    "ssambap",
    "쌈밥",
    "rice",
    ["hearty", "light"],
    "쌈밥은 밥과 반찬을 잎채소에 싸 장과 함께 먹는 한식의 식사 방식입니다.",
    /쌈밥/u,
  ),
  food(
    "gimbap",
    "김밥",
    "rice",
    ["hearty"],
    "김밥은 밥과 여러 재료를 김에 말아 간편하게 먹는 대중적인 음식입니다.",
    /김밥/u,
  ),
  food(
    "baekban",
    "가정식 백반",
    "rice",
    ["hearty", "light"],
    "백반은 밥과 국, 여러 반찬을 한 상에 차려 내는 일상적인 한식 상차림입니다.",
    /가정식\s*백반|백반\s*맛집/u,
  ),
  food(
    "chalbap",
    "찰밥",
    "rice",
    ["hearty", "chewy"],
    "찰밥은 찹쌀과 잡곡 등을 섞어 찰지게 지은 밥입니다.",
    /찰밥/u,
  ),
  food(
    "jjukkumi-deopbap",
    "주꾸미덮밥",
    "rice",
    ["spicy", "hearty", "chewy"],
    "주꾸미덮밥은 매콤하게 볶은 주꾸미를 밥 위에 올려 먹는 음식입니다.",
    /(?:주꾸미|쭈꾸미)\s*덮밥/u,
  ),
  food(
    "charcoal-bulgogi",
    "석쇠불고기",
    "grilled",
    ["hearty", "chewy"],
    "석쇠불고기는 양념한 고기를 석쇠에 구워 불향을 더한 음식입니다.",
    /석쇠\s*불고기/u,
  ),
  food(
    "duck-bulgogi",
    "오리불고기",
    "grilled",
    ["hearty", "chewy"],
    "오리불고기는 얇게 손질한 오리고기를 양념해 볶거나 구워 먹는 음식입니다.",
    /오리\s*불고기/u,
  ),
  food(
    "bulgogi",
    "불고기",
    "grilled",
    ["hearty", "chewy"],
    "불고기는 얇게 썬 고기를 양념해 굽는 대표적인 한식 고기 요리입니다.",
    /불고기/u,
  ),
  food(
    "jumulleok",
    "주물럭",
    "grilled",
    ["spicy", "hearty", "chewy"],
    "주물럭은 고기를 양념에 주물러 재운 뒤 볶거나 구워 먹는 음식입니다.",
    /주물럭/u,
  ),
  food(
    "samgyeopsal",
    "삼겹살구이",
    "grilled",
    ["hearty", "chewy"],
    "삼겹살구이는 돼지 삼겹살을 불판에 구워 여러 쌈과 곁들이는 대중적인 음식입니다.",
    /삼겹살/u,
  ),
  food(
    "ogyeopsal",
    "오겹살구이",
    "grilled",
    ["hearty", "chewy"],
    "오겹살구이는 돼지고기 오겹살을 불판에 구워 먹는 음식입니다.",
    /오겹살/u,
  ),
  food(
    "galbi-gui",
    "갈비구이",
    "grilled",
    ["hearty", "chewy"],
    "갈비구이는 갈비를 양념하거나 그대로 불에 구워 먹는 대표적인 고기 음식입니다.",
    /(?:돼지|소|한우|숯불|양념|생|왕)\s*갈비(?!탕|찜)|갈비\s*구이/u,
  ),
  food(
    "makchang-gui",
    "막창구이",
    "grilled",
    ["hearty", "chewy"],
    "막창구이는 소나 돼지의 막창을 손질해 불판에 구워 먹는 음식입니다.",
    /막창/u,
  ),
  food(
    "deungalbi-gui",
    "등갈비구이",
    "grilled",
    ["hearty", "chewy"],
    "등갈비구이는 돼지 등갈비를 양념해 굽거나 익혀 먹는 음식입니다.",
    /등갈비/u,
  ),
  food(
    "fish-gui",
    "생선구이",
    "grilled",
    ["hearty", "light"],
    "생선구이는 손질한 생선을 소금 등으로 간해 구워 밥과 곁들이는 일상적인 반찬 음식입니다.",
    /생선\s*구이/u,
  ),
  food(
    "hairtail-gui",
    "갈치구이",
    "grilled",
    ["hearty", "light"],
    "갈치구이는 갈치를 토막 내어 노릇하게 구워 먹는 해안 지역의 친숙한 생선 음식입니다.",
    /갈치\s*구이/u,
  ),
  food(
    "eel-gui",
    "장어구이",
    "grilled",
    ["hearty", "chewy"],
    "장어구이는 장어를 손질해 양념하거나 소금 간으로 구워 먹는 보양 음식입니다.",
    /장어\s*구이/u,
  ),
  food(
    "shellfish-gui",
    "조개구이",
    "grilled",
    ["hearty", "chewy"],
    "조개구이는 여러 조개를 껍데기째 불에 익혀 먹는 해안 지역의 음식입니다.",
    /조개\s*구이/u,
  ),
  food(
    "pajeon",
    "파전",
    "pancake",
    ["crispy", "hearty"],
    "파전은 파를 중심으로 여러 재료를 반죽과 함께 부쳐 먹는 전통적인 전 음식입니다.",
    /파전/u,
  ),
  food(
    "yukjeon",
    "육전",
    "pancake",
    ["crispy", "hearty"],
    "육전은 얇게 썬 고기에 달걀옷을 입혀 지지는 전 음식입니다.",
    /육전/u,
  ),
  food(
    "modeumjeon",
    "모듬전",
    "pancake",
    ["crispy", "hearty"],
    "모듬전은 여러 재료로 만든 전을 한데 차려 나누어 먹는 음식입니다.",
    /모듬\s*전/u,
  ),
  food(
    "mandu",
    "만두",
    "dumpling",
    ["hearty", "chewy"],
    "만두는 밀가루 피에 고기와 채소 등의 소를 넣어 빚고 찌거나 삶아 먹는 음식입니다.",
    /만두/u,
  ),
  food(
    "abalone-porridge",
    "전복죽",
    "porridge",
    ["warmSoup", "hearty", "light"],
    "전복죽은 쌀과 전복을 오래 끓여 부드럽게 먹는 해안 지역의 보양 음식입니다.",
    /전복\s*죽/u,
  ),
  food(
    "jokbal",
    "족발",
    "meat",
    ["hearty", "chewy"],
    "족발은 돼지 족을 간장 양념 등에 오래 삶아 얇게 썰어 먹는 음식입니다.",
    /족발/u,
  ),
  food(
    "bossam",
    "보쌈",
    "meat",
    ["hearty", "light"],
    "보쌈은 삶은 돼지고기를 김치와 채소에 싸 먹는 음식입니다.",
    /보쌈/u,
  ),
  food(
    "suyuk",
    "수육",
    "meat",
    ["hearty", "light"],
    "수육은 고기를 물에 삶아 부드럽게 익힌 뒤 얇게 썰어 먹는 음식입니다.",
    /(?<!탕)수육/u,
  ),
  food(
    "yukhoe",
    "육회",
    "meat",
    ["hearty", "chewy", "light"],
    "육회는 신선한 소고기를 가늘게 썰어 양념해 날로 먹는 음식입니다.",
    /육회/u,
  ),
  food(
    "hoe",
    "생선회",
    "seafood",
    ["chewy", "light"],
    "생선회는 신선한 생선을 얇게 썰어 장과 채소를 곁들여 먹는 해안 지역의 대표 음식입니다.",
    /횟집|회\s*전문|모듬\s*회|모듬회|생선\s*회|숙성\s*회|자연산\s*회|활어\s*회|싱싱한\s*회|신선한\s*회|회\s*코스/u,
  ),
  food(
    "mulhoe",
    "물회",
    "seafood",
    ["spicy", "chewy", "light"],
    "물회는 생선회와 채소를 차갑고 새콤매콤한 국물에 말아 먹는 해안 지역 음식입니다.",
    /물회/u,
  ),
  food(
    "cockle-dish",
    "꼬막요리",
    "seafood",
    ["hearty", "chewy", "light"],
    "꼬막요리는 삶은 꼬막을 양념하거나 밥과 곁들여 먹는 남해안 지역의 음식입니다.",
    /꼬막\s*전문|꼬막\s*요리/u,
  ),
  food(
    "bori-gulbi",
    "보리굴비",
    "seafood",
    ["hearty", "chewy"],
    "보리굴비는 말린 조기를 보리 속에 보관해 숙성하던 방식에서 이름이 전해진 음식입니다.",
    /보리\s*굴비/u,
  ),
  food(
    "mushroom-dish",
    "버섯요리",
    "vegetable",
    ["hearty", "light"],
    "버섯요리는 지역에서 나는 다양한 버섯을 볶거나 끓여 맛과 향을 살린 음식입니다.",
    /버섯\s*요리/u,
  ),
];

const ADDRESS_PREFIXES = new Map([
  ["서울", "서울특별시"],
  ["부산", "부산광역시"],
  ["대구", "대구광역시"],
  ["인천", "인천광역시"],
  ["광주", "광주광역시"],
  ["대전", "대전광역시"],
  ["울산", "울산광역시"],
  ["세종", "세종특별자치시"],
  ["경기", "경기도"],
  ["강원", "강원특별자치도"],
  ["충북", "충청북도"],
  ["충남", "충청남도"],
  ["전북", "전북특별자치도"],
  ["전남", "전라남도"],
  ["경북", "경상북도"],
  ["경남", "경상남도"],
  ["제주", "제주특별자치도"],
]);

const REGIONS = new Set([
  "서울특별시",
  "부산광역시",
  "대구광역시",
  "인천광역시",
  "광주광역시",
  "대전광역시",
  "울산광역시",
  "세종특별자치시",
  "경기도",
  "강원도",
  "강원특별자치도",
  "충청북도",
  "충청남도",
  "전라북도",
  "전북특별자치도",
  "전라남도",
  "경상북도",
  "경상남도",
  "제주특별자치도",
]);

export function parseCsv(source) {
  const input = source.replace(/^\uFEFF/u, "");
  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;

  const finishField = () => {
    row.push(field);
    field = "";
  };

  const finishRow = () => {
    finishField();
    if (row.some((value) => value.trim() !== "")) {
      rows.push(row);
    }
    row = [];
  };

  for (let index = 0; index < input.length; index += 1) {
    const character = input[index];

    if (inQuotes) {
      if (character === '"') {
        if (input[index + 1] === '"') {
          field += '"';
          index += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += character;
      }
      continue;
    }

    if (character === '"' && field.length === 0) {
      inQuotes = true;
    } else if (character === ",") {
      finishField();
    } else if (character === "\n") {
      finishRow();
    } else if (character === "\r") {
      if (input[index + 1] === "\n") {
        index += 1;
      }
      finishRow();
    } else {
      field += character;
    }
  }

  if (inQuotes) {
    throw new Error("CSV parsing failed: an unterminated quoted field was found.");
  }

  if (field.length > 0 || row.length > 0) {
    finishRow();
  }

  return rows;
}

export function normalizeAddress(value) {
  let address = value.normalize("NFC").trim().replace(/\s+/gu, " ");

  for (const [shortName, fullName] of ADDRESS_PREFIXES) {
    if (new RegExp(`^${shortName}(?=\\s)`, "u").test(address)) {
      address = address.replace(new RegExp(`^${shortName}(?=\\s)`, "u"), fullName);
      break;
    }
  }

  return address;
}

export function getRegion(address) {
  const firstSegment = address.split(" ")[0];
  return REGIONS.has(firstSegment) ? firstSegment : null;
}

export function createRestaurantId(name, normalizedAddress) {
  const digest = createHash("sha256")
    .update(`${name.normalize("NFC")}\u0000${normalizedAddress.normalize("NFC")}`, "utf8")
    .digest("hex")
    .slice(0, 16);
  return `restaurant-${digest}`;
}

export function matchFood(name, description) {
  const text = `${name} ${description}`.normalize("NFC");
  let bestMatch = null;

  FOOD_CATALOG.forEach((entry, catalogueIndex) => {
    entry.patterns.forEach((pattern) => {
      const match = pattern.exec(text);
      if (
        match &&
        (bestMatch === null ||
          match.index < bestMatch.textIndex ||
          (match.index === bestMatch.textIndex && catalogueIndex < bestMatch.catalogueIndex))
      ) {
        bestMatch = { entry, textIndex: match.index, catalogueIndex };
      }
    });
  });

  return bestMatch?.entry ?? null;
}

function hasHeader(row) {
  if (!row) return false;
  const [name = "", description = "", address = ""] = row.map((value) => value.trim());
  return (
    /^(식당명|가게명|name)$/iu.test(name) &&
    /^(소개|설명|description)$/iu.test(description) &&
    /^(주소|address)$/iu.test(address)
  );
}

export function transformRows(rows) {
  const records = hasHeader(rows[0]) ? rows.slice(1) : rows;
  const ids = new Set();

  const restaurants = records.map((row, index) => {
    if (row.length !== 3) {
      throw new Error(
        `CSV row ${index + 1} has ${row.length} columns; exactly 3 columns are required.`,
      );
    }

    const [rawName, rawDescription, rawAddress] = row;
    const name = rawName.normalize("NFC").trim();
    const description = rawDescription.normalize("NFC").trim();
    const address = normalizeAddress(rawAddress);

    if (!name || !description || !address) {
      throw new Error(`CSV row ${index + 1} contains an empty required value.`);
    }

    const id = createRestaurantId(name, address);
    if (ids.has(id)) {
      throw new Error(`Duplicate name/address pair at CSV row ${index + 1}: ${name}, ${address}`);
    }
    ids.add(id);

    const matchedFood = matchFood(name, description);

    return {
      id,
      name,
      description,
      address,
      region: getRegion(address),
      lat: null,
      lng: null,
      representativeFood: matchedFood?.name ?? null,
      foodFamily: matchedFood?.foodFamily ?? null,
      tasteTags: matchedFood ? [...matchedFood.tasteTags] : null,
      culturalNote: matchedFood?.culturalNote ?? null,
      phone: null,
      hours: null,
      priceRange: null,
      allergens: null,
      recommendationEligible: matchedFood !== null,
    };
  });

  return restaurants;
}

export function serializableFoodCatalogue() {
  return {
    schemaVersion: 1,
    foodFamilies: FOOD_FAMILIES,
    tasteTags: TASTE_TAGS,
    foods: FOOD_CATALOG.map(({ patterns: _patterns, ...entry }) => entry),
  };
}

export async function prepareData(inputPath, outputDirectory) {
  const source = await readFile(inputPath, "utf8");
  const restaurants = transformRows(parseCsv(source));
  const foods = serializableFoodCatalogue();

  await mkdir(outputDirectory, { recursive: true });
  await Promise.all([
    writeFile(
      path.join(outputDirectory, "restaurants.json"),
      `${JSON.stringify(restaurants, null, 2)}\n`,
      "utf8",
    ),
    writeFile(
      path.join(outputDirectory, "foods.json"),
      `${JSON.stringify(foods, null, 2)}\n`,
      "utf8",
    ),
    writeFile(
      path.join(outputDirectory, "embedded-data.js"),
      `window.WEMEMBER_DATA=${JSON.stringify({ restaurants, foods })};\n`,
      "utf8",
    ),
  ]);

  return {
    inputPath,
    outputDirectory,
    restaurantCount: restaurants.length,
    recommendationEligibleCount: restaurants.filter(
      (restaurant) => restaurant.recommendationEligible,
    ).length,
  };
}

async function main() {
  const defaultInputPath = process.env.USERPROFILE
    ? path.join(process.env.USERPROFILE, "Downloads", SOURCE_FILE_NAME)
    : "";
  const inputPath = path.resolve(
    process.argv[2] || process.env.WEMEMBER_CSV_PATH || defaultInputPath,
  );
  const outputDirectory = path.resolve(
    process.argv[3] || path.join(PROJECT_DIR, "public", "data"),
  );

  if (!inputPath) {
    throw new Error(
      "CSV path is required. Pass it as the first argument or set WEMEMBER_CSV_PATH.",
    );
  }

  const result = await prepareData(inputPath, outputDirectory);
  console.log(
    `Prepared ${result.restaurantCount} restaurants (${result.recommendationEligibleCount} recommendation eligible).`,
  );
  console.log(`Wrote data to ${result.outputDirectory}`);
}

const isDirectExecution =
  process.argv[1] &&
  path.resolve(process.argv[1]).toLocaleLowerCase() ===
    fileURLToPath(import.meta.url).toLocaleLowerCase();

if (isDirectExecution) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  });
}
