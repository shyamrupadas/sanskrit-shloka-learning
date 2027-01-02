import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { transliterateToIast } from "./transliterate-to-iast.js";
import {
  buildPadaUnitsFromPadas,
  derivePadasFromUnits,
  parsePadaText,
  parseSavedPadaUnits,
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
      ["н̇ н̃ т̣х д̣х м̇ м̣ х̣", "ṅ ñ ṭh ḍh ṁ ṃ ḥ"],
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
  test("saves a multiword translation as one unit and reconstructs both plain spellings", () => {
    const request = ["", " ", " ", ""].map((separator, index) => ({
      position: index + 1,
      leadingSeparator: "",
      units: [{
        position: 1,
        separator,
        transliterationRu: "ча ива",
        transliterationEn: "ca iva",
        translationRu: "и словно",
      }],
    }));

    const padas = parseSavedPadaUnits(request);
    assert.ok(padas);
    assert.deepEqual(padas[0]?.units, [{
      position: 1,
      separator: "",
      spellingRu: "ча ива",
      spellingEn: "ca iva",
      translationRu: "и словно",
    }]);
    assert.deepEqual(derivePadasFromUnits(padas), ["ча ива", "ча ива ", "ча ива ", "ча ива"]);
    assert.deepEqual(derivePadasFromUnits(padas, "en"), ["ca iva", "ca iva ", "ca iva ", "ca iva"]);

    for (const invalid of [
      { transliterationRu: "ча~ива" },
      { transliterationEn: "ca~iva" },
      { transliterationRu: "ча\nива" },
      { separator: " ~ " },
    ]) {
      assert.equal(parseSavedPadaUnits(request.map((pada) => ({
        ...pada,
        units: pada.units.map((unit) => ({ ...unit, ...invalid })),
      }))), undefined);
    }
  });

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
});
