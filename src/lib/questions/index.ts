import hardware_pocitacu from "./hardware_pocitacu.json";
import operacni_systemy from "./operacni_systemy.json";
import periferni_zarizeni from "./periferni_zarizeni.json";
import pocitacove_site_topologie from "./pocitacove_site_topologie.json";
import sitove_prvky from "./sitove_prvky.json";
import tcpip_sitove_sluzby from "./tcpip_sitove_sluzby.json";
import navrh_jednoduche_site from "./navrh_jednoduche_site.json";
import bezdratove_technologie from "./bezdratove_technologie.json";
import souborove_systemy from "./souborove_systemy.json";
import zabezpeceni_siti_lan from "./zabezpeceni_siti_lan.json";
import serverove_os_role from "./serverove_os_role.json";
import operacni_systemy_linux from "./operacni_systemy_linux.json";
import zakladni_sprava_os_linux from "./zakladni_sprava_os_linux.json";
import cpr3_zaklady_programovani from "./cpr3_zaklady_programovani.json";
import cpr3_zaklady_oop from "./cpr3_zaklady_oop.json";
import alm3_uml from "./alm3_uml.json";
import alm3_algoritmizacni_problemy from "./alm3_algoritmizacni_problemy.json";
import www3_zaklady_webove_tvorby from "./www3_zaklady_webove_tvorby.json";
import www3_webovy_server_php from "./www3_webovy_server_php.json";
import cpr4_datove_struktury from "./cpr4_datove_struktury.json";
import cpr4_javascript from "./cpr4_javascript.json";
import psql4_rdbms_sql from "./psql4_rdbms_sql.json";
import psql4_plsql from "./psql4_plsql.json";
import nsql4_nosql1 from "./nsql4_nosql1.json";
import nsql4_nosql2 from "./nsql4_nosql2.json";

export interface Question {
  id: number;
  question: string;
  answers: string[];
  correct: number;
  explanation: string;
}

export interface TopicData {
  topic: string;
  questions: Question[];
}

export interface PreparedQuestion {
  topic: string;
  questionIndex: number;
  question: string;
  answers: string[];
  correct: number;
  explanation: string;
  uniqueId: string;
}

const allTopics: TopicData[] = [
  hardware_pocitacu,
  operacni_systemy,
  periferni_zarizeni,
  pocitacove_site_topologie,
  sitove_prvky,
  tcpip_sitove_sluzby,
  navrh_jednoduche_site,
  bezdratove_technologie,
  souborove_systemy,
  zabezpeceni_siti_lan,
  serverove_os_role,
  operacni_systemy_linux,
  zakladni_sprava_os_linux,
  cpr3_zaklady_programovani,
  cpr3_zaklady_oop,
  alm3_uml,
  alm3_algoritmizacni_problemy,
  www3_zaklady_webove_tvorby,
  www3_webovy_server_php,
  cpr4_datove_struktury,
  cpr4_javascript,
  psql4_rdbms_sql,
  psql4_plsql,
  nsql4_nosql1,
  nsql4_nosql2,
];

export function getAllTopics(): TopicData[] {
  return allTopics;
}

export function getAllPreparedQuestions(): PreparedQuestion[] {
  const result: PreparedQuestion[] = [];
  for (const topic of allTopics) {
    for (let i = 0; i < topic.questions.length; i++) {
      const q = topic.questions[i];
      result.push({
        topic: topic.topic,
        questionIndex: i,
        question: q.question,
        answers: q.answers,
        correct: q.correct,
        explanation: q.explanation,
        uniqueId: `${topic.topic}::${q.id}`,
      });
    }
  }
  return result;
}
