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
import enOnline from "./en/online.json";
import enOnlineTerms from "./en/online-terms.json";
import enConnect from "./en/connect.json";
import enAccount from "./en/account.json";

import esCommon from "./es/common.json";
import esClient from "./es/client.json";
import esHome from "./es/home.json";
import esProjects from "./es/projects.json";
import esFreightFate from "./es/freight-fate.json";
import esDownloads from "./es/downloads.json";
import esClerk from "./es/clerk.json";
import esOnline from "./es/online.json";
import esOnlineTerms from "./es/online-terms.json";
import esConnect from "./es/connect.json";
import esAccount from "./es/account.json";
import frCommon from "./fr/common.json";
import frClient from "./fr/client.json";
import frHome from "./fr/home.json";
import frProjects from "./fr/projects.json";
import frFreightFate from "./fr/freight-fate.json";
import frDownloads from "./fr/downloads.json";
import frClerk from "./fr/clerk.json";
import frOnline from "./fr/online.json";
import frOnlineTerms from "./fr/online-terms.json";
import frConnect from "./fr/connect.json";
import frAccount from "./fr/account.json";
import deCommon from "./de/common.json";
import deClient from "./de/client.json";
import deHome from "./de/home.json";
import deProjects from "./de/projects.json";
import deFreightFate from "./de/freight-fate.json";
import deDownloads from "./de/downloads.json";
import deClerk from "./de/clerk.json";
import deOnline from "./de/online.json";
import deOnlineTerms from "./de/online-terms.json";
import deConnect from "./de/connect.json";
import deAccount from "./de/account.json";
import ptBrCommon from "./pt-br/common.json";
import ptBrClient from "./pt-br/client.json";
import ptBrHome from "./pt-br/home.json";
import ptBrProjects from "./pt-br/projects.json";
import ptBrFreightFate from "./pt-br/freight-fate.json";
import ptBrDownloads from "./pt-br/downloads.json";
import ptBrClerk from "./pt-br/clerk.json";
import ptBrOnline from "./pt-br/online.json";
import ptBrOnlineTerms from "./pt-br/online-terms.json";
import ptBrConnect from "./pt-br/connect.json";
import ptBrAccount from "./pt-br/account.json";
import itCommon from "./it/common.json";
import itClient from "./it/client.json";
import itHome from "./it/home.json";
import itProjects from "./it/projects.json";
import itFreightFate from "./it/freight-fate.json";
import itDownloads from "./it/downloads.json";
import itClerk from "./it/clerk.json";
import itOnline from "./it/online.json";
import itOnlineTerms from "./it/online-terms.json";
import itConnect from "./it/connect.json";
import itAccount from "./it/account.json";
import ruCommon from "./ru/common.json";
import ruClient from "./ru/client.json";
import ruHome from "./ru/home.json";
import ruProjects from "./ru/projects.json";
import ruFreightFate from "./ru/freight-fate.json";
import ruDownloads from "./ru/downloads.json";
import ruClerk from "./ru/clerk.json";
import ruOnline from "./ru/online.json";
import ruOnlineTerms from "./ru/online-terms.json";
import ruConnect from "./ru/connect.json";
import ruAccount from "./ru/account.json";
import plCommon from "./pl/common.json";
import plClient from "./pl/client.json";
import plHome from "./pl/home.json";
import plProjects from "./pl/projects.json";
import plFreightFate from "./pl/freight-fate.json";
import plDownloads from "./pl/downloads.json";
import plClerk from "./pl/clerk.json";
import plOnline from "./pl/online.json";
import plOnlineTerms from "./pl/online-terms.json";
import plConnect from "./pl/connect.json";
import plAccount from "./pl/account.json";
import zhCnCommon from "./zh-cn/common.json";
import zhCnClient from "./zh-cn/client.json";
import zhCnHome from "./zh-cn/home.json";
import zhCnProjects from "./zh-cn/projects.json";
import zhCnFreightFate from "./zh-cn/freight-fate.json";
import zhCnDownloads from "./zh-cn/downloads.json";
import zhCnClerk from "./zh-cn/clerk.json";
import zhCnOnline from "./zh-cn/online.json";
import zhCnOnlineTerms from "./zh-cn/online-terms.json";
import zhCnConnect from "./zh-cn/connect.json";
import zhCnAccount from "./zh-cn/account.json";
import jaCommon from "./ja/common.json";
import jaClient from "./ja/client.json";
import jaHome from "./ja/home.json";
import jaProjects from "./ja/projects.json";
import jaFreightFate from "./ja/freight-fate.json";
import jaDownloads from "./ja/downloads.json";
import jaClerk from "./ja/clerk.json";
import jaOnline from "./ja/online.json";
import jaOnlineTerms from "./ja/online-terms.json";
import jaConnect from "./ja/connect.json";
import jaAccount from "./ja/account.json";
import trCommon from "./tr/common.json";
import trClient from "./tr/client.json";
import trHome from "./tr/home.json";
import trProjects from "./tr/projects.json";
import trFreightFate from "./tr/freight-fate.json";
import trDownloads from "./tr/downloads.json";
import trClerk from "./tr/clerk.json";
import trOnline from "./tr/online.json";
import trOnlineTerms from "./tr/online-terms.json";
import trConnect from "./tr/connect.json";
import trAccount from "./tr/account.json";
import viCommon from "./vi/common.json";
import viClient from "./vi/client.json";
import viHome from "./vi/home.json";
import viProjects from "./vi/projects.json";
import viFreightFate from "./vi/freight-fate.json";
import viDownloads from "./vi/downloads.json";
import viClerk from "./vi/clerk.json";
import viOnline from "./vi/online.json";
import viOnlineTerms from "./vi/online-terms.json";
import viConnect from "./vi/connect.json";
import viAccount from "./vi/account.json";

export const english = {
  "common": enCommon,
  "client": enClient,
  "home": enHome,
  "projects": enProjects,
  "freight-fate": enFreightFate,
  "downloads": enDownloads,
  "clerk": enClerk,
  "online": enOnline,
  "online-terms": enOnlineTerms,
  "connect": enConnect,
  "account": enAccount,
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
    "online": esOnline,
    "online-terms": esOnlineTerms,
    "connect": esConnect,
    "account": esAccount,
  },
  "fr": {
    "common": frCommon,
    "client": frClient,
    "home": frHome,
    "projects": frProjects,
    "freight-fate": frFreightFate,
    "downloads": frDownloads,
    "clerk": frClerk,
    "online": frOnline,
    "online-terms": frOnlineTerms,
    "connect": frConnect,
    "account": frAccount,
  },
  "de": {
    "common": deCommon,
    "client": deClient,
    "home": deHome,
    "projects": deProjects,
    "freight-fate": deFreightFate,
    "downloads": deDownloads,
    "clerk": deClerk,
    "online": deOnline,
    "online-terms": deOnlineTerms,
    "connect": deConnect,
    "account": deAccount,
  },
  "pt-br": {
    "common": ptBrCommon,
    "client": ptBrClient,
    "home": ptBrHome,
    "projects": ptBrProjects,
    "freight-fate": ptBrFreightFate,
    "downloads": ptBrDownloads,
    "clerk": ptBrClerk,
    "online": ptBrOnline,
    "online-terms": ptBrOnlineTerms,
    "connect": ptBrConnect,
    "account": ptBrAccount,
  },
  "it": {
    "common": itCommon,
    "client": itClient,
    "home": itHome,
    "projects": itProjects,
    "freight-fate": itFreightFate,
    "downloads": itDownloads,
    "clerk": itClerk,
    "online": itOnline,
    "online-terms": itOnlineTerms,
    "connect": itConnect,
    "account": itAccount,
  },
  "ru": {
    "common": ruCommon,
    "client": ruClient,
    "home": ruHome,
    "projects": ruProjects,
    "freight-fate": ruFreightFate,
    "downloads": ruDownloads,
    "clerk": ruClerk,
    "online": ruOnline,
    "online-terms": ruOnlineTerms,
    "connect": ruConnect,
    "account": ruAccount,
  },
  "pl": {
    "common": plCommon,
    "client": plClient,
    "home": plHome,
    "projects": plProjects,
    "freight-fate": plFreightFate,
    "downloads": plDownloads,
    "clerk": plClerk,
    "online": plOnline,
    "online-terms": plOnlineTerms,
    "connect": plConnect,
    "account": plAccount,
  },
  "zh-cn": {
    "common": zhCnCommon,
    "client": zhCnClient,
    "home": zhCnHome,
    "projects": zhCnProjects,
    "freight-fate": zhCnFreightFate,
    "downloads": zhCnDownloads,
    "clerk": zhCnClerk,
    "online": zhCnOnline,
    "online-terms": zhCnOnlineTerms,
    "connect": zhCnConnect,
    "account": zhCnAccount,
  },
  "ja": {
    "common": jaCommon,
    "client": jaClient,
    "home": jaHome,
    "projects": jaProjects,
    "freight-fate": jaFreightFate,
    "downloads": jaDownloads,
    "clerk": jaClerk,
    "online": jaOnline,
    "online-terms": jaOnlineTerms,
    "connect": jaConnect,
    "account": jaAccount,
  },
  "tr": {
    "common": trCommon,
    "client": trClient,
    "home": trHome,
    "projects": trProjects,
    "freight-fate": trFreightFate,
    "downloads": trDownloads,
    "clerk": trClerk,
    "online": trOnline,
    "online-terms": trOnlineTerms,
    "connect": trConnect,
    "account": trAccount,
  },
  "vi": {
    "common": viCommon,
    "client": viClient,
    "home": viHome,
    "projects": viProjects,
    "freight-fate": viFreightFate,
    "downloads": viDownloads,
    "clerk": viClerk,
    "online": viOnline,
    "online-terms": viOnlineTerms,
    "connect": viConnect,
    "account": viAccount,
  },
};
