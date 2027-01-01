import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { transliterateToIast } from "./transliterate-to-iast.js";
import {
  assemblePadaText,
  buildPadaUnitsFromPadas,
  derivePadasFromUnits,
  parsePadaText,
  reconcilePadaUnitsFromLegacyPadas,
} from "./shloka-units.js";

describe("transliterateToIast", () => {
  test("transliterates agreed corpus spellings", () => {
    const examples = [
      ["дхр̣тара̄шт̣ра ува̄ча", "dhṛtarāṣṭra uvāca"],
      ["па̄н̣д̣ава̄ш́ чаива", "pāṇḍavāś caiva"],
      ["мамаках пандавашчаива", "mamakah pandavaṣcaiva"],
      ["юютсавах санджая", "yuyutsavah sanjaya"],
      ["тр̣н̣а̄д сунӣчена сахишн̣уна̄ харих̣", "tṛṇād sunīcena sahiṣṇunā hariḥ"],
      ["кр̣ш̣н̣а ща̄нти", "kṛṣṇa śānti"],
      ["ваишн̣ава", "vaiṣṇava"],
      ["вайшн̣ава", "vaiṣṇava"],
      ["майа̄", "mayā"],
      ["ш́аййа̄", "śayyā"],
      ["ТАМАЙ!", "TAMAI!"],
      ["ай'а ай’а айʼа", "ai'a ai’a aiʼa"],
      ["р̣̄ р̣̄ л̣̄ ӣ ӣ ӯ ӯ", "ṝ ṝ ḹ ī ī ū ū"],
      ["н̇ н̃ т̣х д̣х м̇ м̣ х̣", "ṅ ñ ṭh ḍh ṃ ṃ ḥ"],
      ["джх дж дх дх̣ д-х д’х", "jh j dh dḥ d-h d’h"],
      ["Дх ДХ Ямуна Ю̄ Ё", "Dh DH Yamuna YŪ YO"],
      ["«Дехино’смин»  ча'ива\tчаʼива\r\nа́ A\u0304, १।", "«Dehino’smin»  ca'iva\tcaʼiva\r\nа́ A\u0304, १।"],
    ] as const;

    for (const [input, expected] of examples) {
      assert.equal(transliterateToIast(input), expected, input);
    }
  });
});

describe("shloka units", () => {
  test("splits legacy padas by whitespace only and preserves exact separators", () => {
    const parsed = parsePadaText("  сарва-лока\tмахеш́варам  \n ча 'ива  ");

    assert.equal(parsed.leadingSeparator, "  ");
    assert.deepEqual(parsed.units, [
      { text: "сарва-лока", separator: "\t" },
      { text: "махеш́варам", separator: "  \n " },
      { text: "ча", separator: " " },
      { text: "'ива", separator: "  " },
    ]);
  });

  test("rebuilds the exact original pada text from migrated units", () => {
    const padas = [
      "дхр̣тара̄шт̣ра\tува̄ча ",
      " па̄н̣д̣ава̄ш́  чаива",
      "мамаках-пандавашчаива",
      "кр̣ш̣н̣а, ща̄нти!",
    ];
    const units = buildPadaUnitsFromPadas(padas);

    assert.deepEqual(derivePadasFromUnits(units), padas);
    assert.deepEqual(derivePadasFromUnits(units, "en"), [
      "dhṛtarāṣṭra\tuvāca ",
      " pāṇḍavāś  caiva",
      "mamakah-pandavaṣcaiva",
      "kṛṣṇa, śānti!",
    ]);
    assert.ok(units.every((pada) => pada.units.every((unit) => unit.translationRu === undefined)));
  });

  test("reconciles legacy writes while preserving translations and manual IAST", () => {
    const existing = buildPadaUnitsFromPadas([
      "сарва-лока чаива",
      "пада два",
      "пада три",
      "пада четыре",
    ]);
    const firstPada = existing[0];
    assert.ok(firstPada);
    firstPada.units[0]!.spellingEn = "sarva-loka-manual";
    firstPada.units[0]!.translationRu = "все миры";
    firstPada.units[1]!.translationRu = "и";

    const reconciled = reconcilePadaUnitsFromLegacyPadas(existing, [
      "сарва-лока  чаива",
      "пада два",
      "пада три",
      "пада четыре",
    ]);

    const firstReconciled = reconciled[0];
    assert.ok(firstReconciled);
    assert.equal(assemblePadaText(firstReconciled), "сарва-лока  чаива");
    assert.equal(firstReconciled.units[0]?.spellingEn, "sarva-loka-manual");
    assert.equal(firstReconciled.units[0]?.translationRu, "все миры");
    assert.equal(firstReconciled.units[1]?.translationRu, "и");
    assert.deepEqual(reconciled[1], existing[1]);
  });
});
