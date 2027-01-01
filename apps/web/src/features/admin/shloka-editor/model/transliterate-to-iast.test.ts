import { expect, test } from "vitest";

import { transliterateToIast } from "./transliterate-to-iast";

test("transliterates agreed corpus spellings without supplying missing diacritics", () => {
  const examples = [
    ["дхр̣тара̄шт̣ра ува̄ча", "dhṛtarāṣṭra uvāca"],
    ["па̄н̣д̣ава̄ш́ чаива", "pāṇḍavāś caiva"],
    ["мамаках пандавашчаива", "mamakah pandavaṣcaiva"],
    ["юютсавах санджая", "yuyutsavah sanjaya"],
    ["тр̣н̣а̄д сунӣчена сахишн̣уна̄ харих̣", "tṛṇād sunīcena sahiṣṇunā hariḥ"],
    ["кр̣ш̣н̣а ща̄нти", "kṛṣṇa śānti"],
  ] as const;

  for (const [input, expected] of examples) {
    expect(transliterateToIast(input), input).toBe(expected);
  }
});

test("distinguishes the diphthong from the consonant й in legacy spellings", () => {
  const examples = [
    ["ваишн̣ава", "vaiṣṇava"],
    ["вайшн̣ава", "vaiṣṇava"],
    ["майа̄", "mayā"],
    ["ш́аййа̄", "śayyā"],
    ["ТАМАЙ!", "TAMAI!"],
    ["ай'а ай’а айʼа", "ai'a ai’a aiʼa"],
  ] as const;

  for (const [input, expected] of examples) {
    expect(transliterateToIast(input), input).toBe(expected);
  }
});

test("matches complete graphemes and preserves unknown spellings and punctuation", () => {
  const examples = [
    ["р̣̄ р̣̄ л̣̄ ӣ ӣ ӯ ӯ", "ṝ ṝ ḹ ī ī ū ū"],
    ["н̇ н̃ т̣х д̣х м̇ м̣ х̣", "ṅ ñ ṭh ḍh ṁ ṃ ḥ"],
    ["джх дж дх дх̣ д-х д’х", "jh j dh dḥ d-h d’h"],
    ["Дх ДХ Ямуна Ю̄ Ё", "Dh DH Yamuna YŪ YO"],
    ["Я̄ ю̄", "YĀ yū"],
    ["«Дехино’смин»  ча'ива\tчаʼива\r\nа́ A\u0304, १।", "«Dehino’smin»  ca'iva\tcaʼiva\r\nа́ A\u0304, १।"],
  ] as const;

  for (const [input, expected] of examples) {
    expect(transliterateToIast(input), input).toBe(expected);
  }
});

test("transliterates source units separately with their original separators", () => {
  const units = ["сарва-лока-махеш́варам", "ча", "ива"] as const;
  const [compound, first, second] = units.map(transliterateToIast);

  expect([compound, first, second]).toEqual(["sarva-loka-maheśvaram", "ca", "iva"]);
  expect(`${compound}\t${first}${second}`).toBe("sarva-loka-maheśvaram\tcaiva");
  expect(units).toEqual(["сарва-лока-махеш́варам", "ча", "ива"]);
  expect(units.map(transliterateToIast)).toEqual([compound, first, second]);
  expect(["дж", "х"].map(transliterateToIast)).toEqual(["j", "h"]);
});
