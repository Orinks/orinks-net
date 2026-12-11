// Every message file, by language and namespace. Add a line here when you
// add a file; the translation check fails while a file on disk is missing.

import type { TranslatedLocale } from "@/lib/i18n/locales";

import enCommon from "./en/common.json";
import enClient from "./en/client.json";
import enHome from "./en/home.json";
import enProjects from "./en/projects.json";
import enFreightFate from "./en/freight-fate.json";
import enDownloads from "./en/downloads.json";
import enClerk from "./en/clerk.json";
import enFfDrivers from "./en/ff-drivers.json";
import enFfBoard from "./en/ff-board.json";
import enFfGameWords from "./en/ff-game-words.json";

import esCommon from "./es/common.json";
import esClient from "./es/client.json";
import esHome from "./es/home.json";
import esProjects from "./es/projects.json";
import esFreightFate from "./es/freight-fate.json";
import esDownloads from "./es/downloads.json";
import esClerk from "./es/clerk.json";
import esFfDrivers from "./es/ff-drivers.json";
import esFfBoard from "./es/ff-board.json";
import esFfGameWords from "./es/ff-game-words.json";
import frCommon from "./fr/common.json";
import frClient from "./fr/client.json";
import frHome from "./fr/home.json";
import frProjects from "./fr/projects.json";
import frFreightFate from "./fr/freight-fate.json";
import frDownloads from "./fr/downloads.json";
import frClerk from "./fr/clerk.json";
import frFfDrivers from "./fr/ff-drivers.json";
import frFfBoard from "./fr/ff-board.json";
import frFfGameWords from "./fr/ff-game-words.json";
import deCommon from "./de/common.json";
import deClient from "./de/client.json";
import deHome from "./de/home.json";
import deProjects from "./de/projects.json";
import deFreightFate from "./de/freight-fate.json";
import deDownloads from "./de/downloads.json";
import deClerk from "./de/clerk.json";
import deFfDrivers from "./de/ff-drivers.json";
import deFfBoard from "./de/ff-board.json";
import deFfGameWords from "./de/ff-game-words.json";
import ptBrCommon from "./pt-br/common.json";
import ptBrClient from "./pt-br/client.json";
import ptBrHome from "./pt-br/home.json";
import ptBrProjects from "./pt-br/projects.json";
import ptBrFreightFate from "./pt-br/freight-fate.json";
import ptBrDownloads from "./pt-br/downloads.json";
import ptBrClerk from "./pt-br/clerk.json";
import ptBrFfDrivers from "./pt-br/ff-drivers.json";
import ptBrFfBoard from "./pt-br/ff-board.json";
import ptBrFfGameWords from "./pt-br/ff-game-words.json";
import itCommon from "./it/common.json";
import itClient from "./it/client.json";
import itHome from "./it/home.json";
import itProjects from "./it/projects.json";
import itFreightFate from "./it/freight-fate.json";
import itDownloads from "./it/downloads.json";
import itClerk from "./it/clerk.json";
import itFfDrivers from "./it/ff-drivers.json";
import itFfBoard from "./it/ff-board.json";
import itFfGameWords from "./it/ff-game-words.json";
import ruCommon from "./ru/common.json";
import ruClient from "./ru/client.json";
import ruHome from "./ru/home.json";
import ruProjects from "./ru/projects.json";
import ruFreightFate from "./ru/freight-fate.json";
import ruDownloads from "./ru/downloads.json";
import ruClerk from "./ru/clerk.json";
import ruFfDrivers from "./ru/ff-drivers.json";
import ruFfBoard from "./ru/ff-board.json";
import ruFfGameWords from "./ru/ff-game-words.json";
import plCommon from "./pl/common.json";
import plClient from "./pl/client.json";
import plHome from "./pl/home.json";
import plProjects from "./pl/projects.json";
import plFreightFate from "./pl/freight-fate.json";
import plDownloads from "./pl/downloads.json";
import plClerk from "./pl/clerk.json";
import plFfDrivers from "./pl/ff-drivers.json";
import plFfBoard from "./pl/ff-board.json";
import plFfGameWords from "./pl/ff-game-words.json";
import zhCnCommon from "./zh-cn/common.json";
import zhCnClient from "./zh-cn/client.json";
import zhCnHome from "./zh-cn/home.json";
import zhCnProjects from "./zh-cn/projects.json";
import zhCnFreightFate from "./zh-cn/freight-fate.json";
import zhCnDownloads from "./zh-cn/downloads.json";
import zhCnClerk from "./zh-cn/clerk.json";
import zhCnFfDrivers from "./zh-cn/ff-drivers.json";
import zhCnFfBoard from "./zh-cn/ff-board.json";
import zhCnFfGameWords from "./zh-cn/ff-game-words.json";
import jaCommon from "./ja/common.json";
import jaClient from "./ja/client.json";
import jaHome from "./ja/home.json";
import jaProjects from "./ja/projects.json";
import jaFreightFate from "./ja/freight-fate.json";
import jaDownloads from "./ja/downloads.json";
import jaClerk from "./ja/clerk.json";
import jaFfDrivers from "./ja/ff-drivers.json";
import jaFfBoard from "./ja/ff-board.json";
import jaFfGameWords from "./ja/ff-game-words.json";
import trCommon from "./tr/common.json";
import trClient from "./tr/client.json";
import trHome from "./tr/home.json";
import trProjects from "./tr/projects.json";
import trFreightFate from "./tr/freight-fate.json";
import trDownloads from "./tr/downloads.json";
import trClerk from "./tr/clerk.json";
import trFfDrivers from "./tr/ff-drivers.json";
import trFfBoard from "./tr/ff-board.json";
import trFfGameWords from "./tr/ff-game-words.json";
import viCommon from "./vi/common.json";
import viClient from "./vi/client.json";
import viHome from "./vi/home.json";
import viProjects from "./vi/projects.json";
import viFreightFate from "./vi/freight-fate.json";
import viDownloads from "./vi/downloads.json";
import viClerk from "./vi/clerk.json";
import viFfDrivers from "./vi/ff-drivers.json";
import viFfBoard from "./vi/ff-board.json";
import viFfGameWords from "./vi/ff-game-words.json";

export const english = {
  "common": enCommon,
  "client": enClient,
  "home": enHome,
  "projects": enProjects,
  "freight-fate": enFreightFate,
  "downloads": enDownloads,
  "clerk": enClerk,
  "ff-drivers": enFfDrivers,
  "ff-board": enFfBoard,
  "ff-game-words": enFfGameWords,
};

export type Namespace = keyof typeof english;

/** One translated line: the English it was made from, and the translation. */
export type TranslatedLine = { en: string; t: string };

export const translations: Record<TranslatedLocale, Record<Namespace, Record<string, TranslatedLine>>> = {
  "es": {
    "common": esCommon,
    "client": esClient,
    "home": esHome,
    "projects": esProjects,
    "freight-fate": esFreightFate,
    "downloads": esDownloads,
    "clerk": esClerk,
    "ff-drivers": esFfDrivers,
    "ff-board": esFfBoard,
    "ff-game-words": esFfGameWords,
  },
  "fr": {
    "common": frCommon,
    "client": frClient,
    "home": frHome,
    "projects": frProjects,
    "freight-fate": frFreightFate,
    "downloads": frDownloads,
    "clerk": frClerk,
    "ff-drivers": frFfDrivers,
    "ff-board": frFfBoard,
    "ff-game-words": frFfGameWords,
  },
  "de": {
    "common": deCommon,
    "client": deClient,
    "home": deHome,
    "projects": deProjects,
    "freight-fate": deFreightFate,
    "downloads": deDownloads,
    "clerk": deClerk,
    "ff-drivers": deFfDrivers,
    "ff-board": deFfBoard,
    "ff-game-words": deFfGameWords,
  },
  "pt-br": {
    "common": ptBrCommon,
    "client": ptBrClient,
    "home": ptBrHome,
    "projects": ptBrProjects,
    "freight-fate": ptBrFreightFate,
    "downloads": ptBrDownloads,
    "clerk": ptBrClerk,
    "ff-drivers": ptBrFfDrivers,
    "ff-board": ptBrFfBoard,
    "ff-game-words": ptBrFfGameWords,
  },
  "it": {
    "common": itCommon,
    "client": itClient,
    "home": itHome,
    "projects": itProjects,
    "freight-fate": itFreightFate,
    "downloads": itDownloads,
    "clerk": itClerk,
    "ff-drivers": itFfDrivers,
    "ff-board": itFfBoard,
    "ff-game-words": itFfGameWords,
  },
  "ru": {
    "common": ruCommon,
    "client": ruClient,
    "home": ruHome,
    "projects": ruProjects,
    "freight-fate": ruFreightFate,
    "downloads": ruDownloads,
    "clerk": ruClerk,
    "ff-drivers": ruFfDrivers,
    "ff-board": ruFfBoard,
    "ff-game-words": ruFfGameWords,
  },
  "pl": {
    "common": plCommon,
    "client": plClient,
    "home": plHome,
    "projects": plProjects,
    "freight-fate": plFreightFate,
    "downloads": plDownloads,
    "clerk": plClerk,
    "ff-drivers": plFfDrivers,
    "ff-board": plFfBoard,
    "ff-game-words": plFfGameWords,
  },
  "zh-cn": {
    "common": zhCnCommon,
    "client": zhCnClient,
    "home": zhCnHome,
    "projects": zhCnProjects,
    "freight-fate": zhCnFreightFate,
    "downloads": zhCnDownloads,
    "clerk": zhCnClerk,
    "ff-drivers": zhCnFfDrivers,
    "ff-board": zhCnFfBoard,
    "ff-game-words": zhCnFfGameWords,
  },
  "ja": {
    "common": jaCommon,
    "client": jaClient,
    "home": jaHome,
    "projects": jaProjects,
    "freight-fate": jaFreightFate,
    "downloads": jaDownloads,
    "clerk": jaClerk,
    "ff-drivers": jaFfDrivers,
    "ff-board": jaFfBoard,
    "ff-game-words": jaFfGameWords,
  },
  "tr": {
    "common": trCommon,
    "client": trClient,
    "home": trHome,
    "projects": trProjects,
    "freight-fate": trFreightFate,
    "downloads": trDownloads,
    "clerk": trClerk,
    "ff-drivers": trFfDrivers,
    "ff-board": trFfBoard,
    "ff-game-words": trFfGameWords,
  },
  "vi": {
    "common": viCommon,
    "client": viClient,
    "home": viHome,
    "projects": viProjects,
    "freight-fate": viFreightFate,
    "downloads": viDownloads,
    "clerk": viClerk,
    "ff-drivers": viFfDrivers,
    "ff-board": viFfBoard,
    "ff-game-words": viFfGameWords,
  },
};
